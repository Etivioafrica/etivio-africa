import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHead } from "@/components/dash/ui";
import { getCurrentUser } from "@/lib/auth";
import { getCase } from "@/lib/data/case-studies";
import { CaseForm } from "../../CaseForm";
import "../../playbook.css";

export const metadata = { title: "Edit case study" };

type Props = { params: Promise<{ id: string }> };

export default function EditCasePage({ params }: Props) {
  return (
    <div className="et-page">
      <Suspense fallback={<div className="et-skel" style={{ height: 520 }} />}>
        <Edit params={params} />
      </Suspense>
    </div>
  );
}

async function Edit({ params }: Props) {
  const [{ id }, user] = await Promise.all([params, getCurrentUser()]);
  const c = await getCase(id, { id: user.id, staff: false });
  if (!c || c.authorId !== user.id) notFound();
  return (
    <>
      <Link href={`/highway/playbook/${c.id}`} className="et-back">
        <ArrowLeft size={14} />
        Back to the case study
      </Link>
      <PageHead title="Edit case study" />
      <CaseForm c={c} />
    </>
  );
}
