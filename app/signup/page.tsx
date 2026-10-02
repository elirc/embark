import type { Metadata } from "next";
import { Suspense } from "react";
import { SignupForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = {
  title: "Sign up",
  description:
    "Create a free Hoist account to keep your progress, streak and code safe and in sync across devices.",
};

export default function Page() {
  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-16">
      <h1 className="text-3xl font-bold sm:text-4xl">Create your account</h1>
      <p className="mt-2 text-muted">
        Free, and nothing changes about how you learn: it just keeps your work safe.
      </p>
      <Suspense>
        <SignupForm />
      </Suspense>
    </div>
  );
}
