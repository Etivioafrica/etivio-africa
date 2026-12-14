import { ProductEditor } from "@/components/market/ProductEditor";
import { requireAdmin } from "@/lib/admin";
import { canAccess } from "@/lib/roles";
import { getInstructorOptions } from "../../courses/instructors";
import { getCategories } from "@/lib/data/marketplace";
import { bundleOptions } from "@/lib/data/products-admin";
import { adminSaveProduct } from "../actions";
import { featureOn } from "@/lib/data/features";

export const metadata = { title: "New product" };

export default async function NewProduct() {
  const { admin, db } = await requireAdmin(["marketplace", "content"]);
  const contentEditor = !canAccess(admin.roles, "marketplace");
  const [categories, options, owners] = await Promise.all([getCategories(), bundleOptions({ id: admin.id, isAdmin: true }), getInstructorOptions(db)]);
  return <ProductEditor ai={await featureOn("ai_course_tools")} mode="admin" contentEditor={contentEditor} owners={owners} categories={categories.filter((c) => !c.parent_id)} bundleOptions={options} backHref="/admin/marketplace" onSave={adminSaveProduct} />;
}
