import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { canTeach } from "@/lib/roles";
import { CouponForm } from "@/app/admin/(panel)/coupons/CouponForm";
import { saveTutorCoupon } from "../actions";
import { myPickableItems } from "../data";

export const metadata = { title: "New coupon" };

export default async function NewTutorCoupon() {
  const user = await getCurrentUser();
  if (!canTeach(user.roles)) redirect("/teach");
  return (
    <div className="et-page">
      <Link href="/teach/coupons" className="et-back">
        <ArrowLeft size={15} /> Coupons
      </Link>
      <div className="et-page-head">
        <div>
          <h1>New coupon</h1>
          <p>A discount code for your own courses and products. Keep it open to anyone, or only to the people you list.</p>
        </div>
      </div>
      <CouponForm coupon={null} items={await myPickableItems(user.id)} save={saveTutorCoupon} mine />
    </div>
  );
}
