import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { signedDownloadUrl } from "@/lib/r2";
import { isUpcoming, showRelease } from "@/lib/preorder";

// GET /api/download/<file id>: checks the person owns the product (or made it, or is staff), logs the download, then
// redirects to a five-minute signed R2 link. Product files are never linked directly.
//
// Buyers (not the creator, not staff) are held to the product's rules: a pre-order can't be downloaded before its
// release date, and each file can be downloaded only as many times as the seller allowed.
export async function GET(request: NextRequest, { params }: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(fileId)) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent("/learn/library")}`, request.url));

  const db = createAdminClient();
  const { data: file } = await db.from("product_files").select("id, product_id, file_key, file_name, product:products(creator_id, release_at, download_limit)").eq("id", fileId).maybeSingle();
  if (!file) return NextResponse.json({ error: "That file no longer exists." }, { status: 404 });

  const [{ data: access }, { data: roles }] = await Promise.all([
    db.from("product_access").select("product_id").eq("user_id", user.id).eq("product_id", file.product_id).maybeSingle(),
    db.from("user_roles").select("role").eq("user_id", user.id).eq("role", "super_admin"),
  ]);
  const isCreator = file.product?.creator_id === user.id;
  const isStaff = !!roles?.length;
  const allowed = !!access || isCreator || isStaff;
  if (!allowed) return NextResponse.json({ error: "You don't have access to this file." }, { status: 403 });

  const buyer = !isCreator && !isStaff;
  if (buyer && file.product && isUpcoming(file.product.release_at)) {
    return NextResponse.json({ error: `This is a pre-order. You can download it from ${showRelease(file.product.release_at!)}.` }, { status: 403 });
  }

  const limit = buyer ? (file.product?.download_limit ?? null) : null;
  const { data: logged, error } = await db.from("product_downloads").insert({ user_id: user.id, product_id: file.product_id, file_id: file.id }).select("id").single();
  if (limit) {
    // The download is counted first and checked after, so two clicks at the same moment can't both slip under the
    // limit: if the count has gone over, this one is taken back. (At worst both are turned away and one retries.)
    if (error || !logged) return NextResponse.json({ error: "Couldn't start the download. Try again." }, { status: 503 });
    const { count } = await db.from("product_downloads").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("file_id", file.id);
    if ((count ?? 0) > limit) {
      await db.from("product_downloads").delete().eq("id", logged.id);
      return NextResponse.json({ error: `You've used all ${limit} downloads of this file. Contact the seller if you need it again.` }, { status: 403 });
    }
  }
  return NextResponse.redirect(await signedDownloadUrl(file.file_key, file.file_name));
}
