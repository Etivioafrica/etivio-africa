import { Suspense } from "react";
import { AuthForm } from "../AuthForm";
import { AuthShowcase } from "../AuthShowcase";

export const metadata = { title: "Sign in | Etivio" };

export default function LoginPage() {
  return (
    <div className="et-auth-stack">
      <AuthForm mode="login" />
      <Suspense fallback={null}>
        <AuthShowcase />
      </Suspense>
    </div>
  );
}
