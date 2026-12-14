import { Suspense } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { sessionUser } from "@/lib/supabase/session";
import { FeedbackForm } from "@/components/feedback/FeedbackForm";

export const metadata: Metadata = {
  title: "Feedback | Etivio",
  description: "Tell us what you experienced on Etivio, or what you'd like it to do.",
  alternates: { canonical: "/feedback" },
};

// The page itself is static; only the form needs to know whether someone is signed in (to skip the email field), so
// that part loads on its own.
export default function FeedbackPage() {
  return (
    <div className="et-mkt">
      <section className="et-mkt-hero is-tight">
        <h1>Help us improve Etivio</h1>
        <p>Tell us what worked, what didn&apos;t, or what you&apos;d like to see. It works offline too: if your connection drops, we keep your message and send it when you&apos;re back.</p>
      </section>
      <div style={{ maxWidth: 640, margin: "0 auto", padding: "0 16px 48px" }}>
        <Suspense fallback={<div className="et-skel" style={{ height: 360 }} />}>
          <Form />
        </Suspense>
      </div>
    </div>
  );
}

async function Form() {
  const user = await sessionUser(await createClient());
  return <FeedbackForm signedIn={!!user} />;
}
