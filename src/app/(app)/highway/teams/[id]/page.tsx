import { redirect } from "next/navigation";

// Team pages moved to /workspace/[id] when teams became projects. Old links and notifications land here.
export default async function OldTeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/workspace/${id}`);
}
