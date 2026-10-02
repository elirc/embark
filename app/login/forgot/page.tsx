import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Ask for a link to choose a new password for your Hoist account.",
};

export default function Page() {
  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-16">
      <h1 className="text-3xl font-bold sm:text-4xl">Forgot your password?</h1>
      <p className="mt-2 text-muted">
        Enter the email you signed up with and we will send a link to choose a new password.
      </p>
      <ForgotPasswordForm />
    </div>
  );
}
