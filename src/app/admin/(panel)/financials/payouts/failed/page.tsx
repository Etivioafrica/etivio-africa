import { PageHead } from "@/components/dash/ui";
import { PayoutList } from "../PayoutList";

export const metadata = { title: "Failed payouts" };

export default function PayoutsFailed() {
  return (
    <div className="et-page">
      <PageHead title="Failed payouts" sub="Transfers that didn't go through. The money stays reserved until you retry, pay by hand or cancel." />
      <section className="et-card">
        <PayoutList view="failed" />
      </section>
    </div>
  );
}
