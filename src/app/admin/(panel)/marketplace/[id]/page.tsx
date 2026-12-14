import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ProductEditor } from "@/components/market/ProductEditor";
import { requireAdmin } from "@/lib/admin";
import { canAccess } from "@/lib/roles";
import { getCategories } from "@/lib/data/marketplace";
import { toFormValues } from "@/lib/data/product-form";
import { bundleOptions, loadProductForEdit } from "@/lib/data/products-admin";
import { adminSaveProduct } from "../actions";
import { ProductReview } from "./ProductReview";
import { PreorderPanel } from "./PreorderPanel";
import { preorderRefunds } from "@/lib/data/preorder-refunds";
import { canCancelPreorder } from "@/lib/preorder";
import { featureOn } from "@/lib/data/features";

export const metadata = { title: "Edit product" };

type Props = { params: Promise<{ id: string }> };

export default function EditProductPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="et-skel" style={{ height: 600 }} />}>
      <Edit params={params} />
    </Suspense>
  );
}

async function Edit({ params }: Props) {
  const { id } = await params;
  const { admin, db } = await requireAdmin(["marketplace", "content"]);
  const contentEditor = !canAccess(admin.roles, "marketplace");
  const loaded = /^[0-9a-f-]{36}$/i.test(id) ? await loadProductForEdit(id) : null;
  if (!loaded) notFound();
  const [categories, options, { data: creator }] = await Promise.all([
    getCategories(),
    bundleOptions({ id: admin.id, isAdmin: true }, id),
    db.from("profiles").select("full_name").eq("id", loaded.product.creator_id).maybeSingle(),
  ]);
  const preorder = loaded.product.release_at && !contentEditor ? { refunds: await preorderRefunds(id), can: canCancelPreorder({ releaseAt: loaded.product.release_at, kind: loaded.product.kind, fileCount: loaded.files.length }) } : null;
  const cancelled = !!preorder && loaded.product.status === "archived" && preorder.refunds.length > 0;
  return (
    <>
      {!contentEditor && (
      <ProductReview
        id={id}
        status={loaded.product.status}
        creator={creator?.full_name || "Unknown"}
        owners={loaded.owners}
        downloads={loaded.downloads}
        isOwn={loaded.product.creator_id === admin.id}
      />
      )}
      {preorder && <PreorderPanel id={id} title={loaded.product.title} canCancel={preorder.can.ok && !cancelled} cannotWhy={cancelled ? "This pre-order was cancelled." : preorder.can.reason} buyers={loaded.owners} refunds={preorder.refunds} />}
      <ProductEditor
        ai={await featureOn("ai_course_tools")}
        key={loaded.product.updated_at}
        mode="admin"
        contentEditor={contentEditor}
        initial={toFormValues(loaded)}
        status={loaded.product.status}
        reviewNote={loaded.product.review_note}
        categories={categories.filter((c) => !c.parent_id)}
        bundleOptions={options}
        backHref="/admin/marketplace"
        onSave={adminSaveProduct}
      />
    </>
  );
}
