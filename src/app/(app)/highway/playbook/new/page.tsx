import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHead } from "@/components/dash/ui";
import { CaseForm } from "../CaseForm";
import "../playbook.css";

export const metadata = { title: "Write a case study" };

export default function NewCasePage() {
  return (
    <div className="et-page">
      <Link href="/highway/playbook" className="et-back">
        <ArrowLeft size={14} />
        Business Playbook
      </Link>
      <PageHead title="Write a case study" sub="Share the real numbers and the mistakes. Ranges are fine, and you can post anonymously." />
      <CaseForm />
    </div>
  );
}
