import Link from "next/link";
import { authShowcase } from "@/lib/data/projects";

// "Made by learners": featured project work under the sign-in and sign-up forms. Each card leads to the project's
// page (open to everyone); signing up only comes up when they try to do it. Shows nothing until work is featured.
export async function AuthShowcase() {
  const items = await authShowcase(3);
  if (!items.length) return null;
  return (
    <section className="et-auth-showcase" aria-label="Work made by learners">
      <b>Made by learners like you</b>
      <ul>
        {items.map((i) => (
          <li key={i.projectId}>
            <span>
              <b>{i.title}</b>
              <small>
                by {i.by} · {i.project}
              </small>
            </span>
            <Link href={`/projects/${i.projectId}`}>Do this project</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
