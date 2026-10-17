import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPasswordForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = {
  title: "Choose a new password",
  description: "Choose a new password for your Hoist account with the link from your email.",
  robots: { index: false, follow: false },
  // The reset token is in the URL: never send it to other sites.
  referrer: "no-referrer",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  // Without a token there is nothing to do here, so the form's notice stands alone.
  const { token } = await searchParams;
  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-16">
      <h1 className="text-3xl font-bold sm:text-4xl">Choose a new password</h1>
      {token ? (
        <p className="mt-2 text-balance text-muted">
          After this, every device signed in to your account is logged out.
        </p>
      ) : null}
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
