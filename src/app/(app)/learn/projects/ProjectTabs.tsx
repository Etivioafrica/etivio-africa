import Link from "next/link";
import { Hammer, Users } from "lucide-react";

// Projects holds both tutor briefs and open projects (learner teams).
export function ProjectTabs({ on }: { on: "briefs" | "teams" }) {
  return (
    <nav className="et-tabs" style={{ marginBottom: 14 }}>
      <Link href="/learn/projects" className={on === "briefs" ? "is-on" : undefined}>
        <Hammer size={14} /> Briefs
      </Link>
      <Link href="/highway/teams" className={on === "teams" ? "is-on" : undefined}>
        <Users size={14} /> Open projects
      </Link>
    </nav>
  );
}
