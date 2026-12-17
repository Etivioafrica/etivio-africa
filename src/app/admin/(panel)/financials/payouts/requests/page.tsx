import { PageHead } from "@/components/dash/ui";
import { PayoutList } from "../PayoutList";

export const metadata = { title: "Payout requests" };

export default function PayoutsRequests() {
  return (
    <div className="et-page">
      <PageHead title="Payout requests" sub="Waiting to be paid: tutor withdrawals and payouts scheduled by admins." />
      <section className="et-card">
        <PayoutList view="requests" />
      </section>
    </div>
  );
}
