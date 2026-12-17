import { PageHead } from "@/components/dash/ui";
import { PayoutList } from "../PayoutList";

export const metadata = { title: "Paid payouts" };

export default function PayoutsPaid() {
  return (
    <div className="et-page">
      <PageHead title="Paid payouts" sub="Every payout that reached the tutor, how it was sent and who approved it." />
      <section className="et-card">
        <PayoutList view="paid" />
      </section>
    </div>
  );
}
