import { Suspense } from "react";
import { AuthForm } from "../AuthForm";
import { AuthShowcase } from "../AuthShowcase";
import { inviterFromCookie } from "@/lib/data/referrals";

export const metadata = { title: "Create account | Etivio" };

// The form shows straight away; who sent the invite (from the cookie) streams in a moment later.
export default function SignupPage() {
  return (
    <div className="et-auth-stack">
      <Suspense fallback={<AuthForm mode="signup" />}>
        <WithInvite />
      </Suspense>
      <Suspense fallback={null}>
        <AuthShowcase />
      </Suspense>
    </div>
  );
}

async function WithInvite() {
  return <AuthForm mode="signup" invite={await inviterFromCookie()} />;
}
