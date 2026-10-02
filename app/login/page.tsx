import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to Hoist to keep your progress and code in sync across devices.",
};

export default function Page() {
  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-16">
      <h1 className="text-3xl font-bold sm:text-4xl">Log in</h1>
      <p className="mt-2 text-muted">
        Your progress and code follow you to every device you log in on.
      </p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  );
}
