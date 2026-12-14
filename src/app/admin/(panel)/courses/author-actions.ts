"use server";
import { after } from "next/server";
import { audit, requireAdmin } from "@/lib/admin";
import { accountIdByEmail, isEmail, temporaryPassword } from "@/lib/data/guest";
import { emailAuthorAccess } from "@/lib/email/notify";

export type AddAuthorResult = { error?: string; author?: { id: string; label: string }; created?: boolean };

// Makes someone an author from the course wizard: their existing account gets the tutor role, or Etivio creates one
// (confirmed, with a temporary password they replace at first sign-in) and emails them how to get in.
export async function addAuthor(name: string, email: string): Promise<AddAuthorResult> {
  const { admin, db } = await requireAdmin("courses");
  const fullName = name.trim().slice(0, 120);
  const address = email.trim().toLowerCase();
  if (fullName.length < 2) return { error: "Add the author's full name." };
  if (!isEmail(address)) return { error: "That email address doesn't look right." };

  let userId = await accountIdByEmail(address);
  let password: string | null = null;
  if (!userId) {
    password = temporaryPassword();
    const { data, error } = await db.auth.admin.createUser({
      email: address,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
      app_metadata: { must_set_password: true, created_by: "author_invite" },
    });
    if (!data?.user) return { error: error?.message?.includes("already") ? "That email already has an account. Try again." : "Could not create the account." };
    userId = data.user.id;
  }

  const { data: profile } = await db.from("profiles").select("full_name, deleted_at").eq("id", userId).maybeSingle();
  if (profile?.deleted_at) return { error: "That account was deleted. Restore it in Users first." };
  const { error: roleError } = await db.from("user_roles").upsert({ user_id: userId, role: "tutor", granted_by: admin.id }, { onConflict: "user_id,role", ignoreDuplicates: true });
  if (roleError) return { error: "Could not make them an author." };

  await audit(admin.id, password ? "author.create" : "author.grant", { type: "user", id: userId }, { email: address });
  if (password) {
    const id = userId;
    const pw = password;
    after(() => emailAuthorAccess(id, pw));
  }
  return { author: { id: userId, label: profile?.full_name || fullName }, created: !!password };
}
