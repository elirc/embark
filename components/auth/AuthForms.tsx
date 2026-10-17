"use client";

/**
 * Log in, sign up, forgot password and reset password forms (SPEC 5.16). After logging in or
 * signing up, the guest's progress on this device is merged into the account
 * (`signInMerge`) before going to `?redirect=` (same-origin paths only) or the dashboard.
 */
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSyncExternalStore, useState, type FormEvent, type ReactNode } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { STANDALONE_TEXT_LINK, TEXT_LINK } from "@/components/ui/text-link";
import { api, ApiError, useAuth, type ClientUser } from "@/lib/auth/client";
import { safeRedirect } from "@/lib/auth/request";
import { signInMerge, startSync } from "@/lib/progress/sync";
import { Field, FormMessage } from "./Field";

const MIN_PASSWORD = 10;

type Errors = Record<string, string>;

function useFormState() {
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const focusFirstError = (fields: Errors) => {
    const first = Object.keys(fields)[0];
    if (!first) return;
    document.querySelector<HTMLInputElement>(`form [name="${first}"]`)?.focus();
  };
  const fail = (error: unknown) => {
    if (error instanceof ApiError) {
      setErrors(error.fields);
      const hasFields = Object.keys(error.fields).length > 0;
      // Field messages sit next to their fields; only field-less errors go on top.
      setFormError(hasFields ? null : error.message);
      focusFirstError(error.fields);
    } else {
      setFormError("Something went wrong. Try again.");
    }
  };
  return { errors, setErrors, formError, setFormError, busy, setBusy, focusFirstError, fail };
}

/** After a successful log-in or sign-up: merge, then go where the learner was heading. */
async function finishSignIn(user: ClientUser, go: (path: string) => void, redirect: string) {
  useAuth.getState().setUser(user);
  try {
    await signInMerge(user);
  } catch {
    // The account exists and the session is set; sync retries in the background.
    startSync(user.id);
  }
  go(redirect);
}

function useRedirect() {
  const params = useSearchParams();
  const raw = params.get("redirect");
  return { redirect: safeRedirect(raw), raw: raw && safeRedirect(raw, "") ? raw : null };
}

const withRedirect = (path: string, raw: string | null) =>
  raw ? `${path}?redirect=${encodeURIComponent(raw)}` : path;

const noop = () => () => {};

/** True once React has hydrated (tests wait for `data-hydrated` before typing). */
function useHydrated(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

function FormShell({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const hydrated = useHydrated();
  return (
    <div
      className="mt-6 rounded-card border border-border bg-surface p-5 sm:p-6"
      data-testid="auth-form"
      data-hydrated={hydrated ? "true" : "false"}
    >
      {children}
      {footer ? <div className="mt-5 border-t border-border pt-4 text-sm">{footer}</div> : null}
    </div>
  );
}

export function LoginForm() {
  const router = useRouter();
  const { redirect, raw } = useRedirect();
  const f = useFormState();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const fields: Errors = {};
    if (!email.trim()) fields.email = "Enter your email address.";
    if (!password) fields.password = "Enter your password.";
    f.setErrors(fields);
    f.setFormError(null);
    if (Object.keys(fields).length > 0) return f.focusFirstError(fields);
    f.setBusy(true);
    try {
      const { user } = await api<{ user: ClientUser }>("/api/auth/login", {
        body: { email, password },
      });
      await finishSignIn(user, (path) => router.replace(path), redirect);
    } catch (error) {
      f.fail(error);
      f.setBusy(false);
    }
  };

  return (
    <FormShell
      footer={
        <p className="text-muted">
          New to Hoist?{" "}
          <Link href={withRedirect("/signup", raw)} className={TEXT_LINK}>
            Create a free account
          </Link>
        </p>
      }
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        {f.formError ? <FormMessage tone="error">{f.formError}</FormMessage> : null}
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={f.errors.email}
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={f.errors.password}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button type="submit" disabled={f.busy}>
            {f.busy ? "Logging in…" : "Log in"}
          </Button>
          <Link href="/login/forgot" className={`${STANDALONE_TEXT_LINK} text-sm`}>
            Forgot your password?
          </Link>
        </div>
      </form>
    </FormShell>
  );
}

export function SignupForm() {
  const router = useRouter();
  const { redirect, raw } = useRedirect();
  const f = useFormState();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const fields: Errors = {};
    if (!displayName.trim()) fields.displayName = "Enter a display name.";
    if (!email.trim()) fields.email = "Enter your email address.";
    if (password.length < MIN_PASSWORD)
      fields.password = `Use at least ${MIN_PASSWORD} characters.`;
    f.setErrors(fields);
    f.setFormError(null);
    if (Object.keys(fields).length > 0) return f.focusFirstError(fields);
    f.setBusy(true);
    try {
      const { user } = await api<{ user: ClientUser }>("/api/auth/signup", {
        body: { displayName, email, password },
      });
      await finishSignIn(user, (path) => router.replace(path), redirect);
    } catch (error) {
      f.fail(error);
      f.setBusy(false);
    }
  };

  return (
    <FormShell
      footer={
        <p className="text-muted">
          Already have an account?{" "}
          <Link href={withRedirect("/login", raw)} className={TEXT_LINK}>
            Log in
          </Link>
        </p>
      }
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        {f.formError ? <FormMessage tone="error">{f.formError}</FormMessage> : null}
        <Field
          label="Display name"
          name="displayName"
          autoComplete="nickname"
          hint="Shown on your dashboard and certificates."
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          error={f.errors.displayName}
        />
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={f.errors.email}
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          hint={`At least ${MIN_PASSWORD} characters. A few unrelated words make a strong one.`}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={f.errors.password}
        />
        <p className="text-sm text-muted">
          Anything you have already done on this device moves into your new account.
        </p>
        <div>
          <Button type="submit" disabled={f.busy}>
            {f.busy ? "Creating your account…" : "Create account"}
          </Button>
        </div>
      </form>
    </FormShell>
  );
}

export function ForgotPasswordForm() {
  const f = useFormState();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim()) {
      const fields = { email: "Enter your email address." };
      f.setErrors(fields);
      return f.focusFirstError(fields);
    }
    f.setErrors({});
    f.setFormError(null);
    f.setBusy(true);
    try {
      const result = await api<{ message: string }>("/api/auth/reset-request", { body: { email } });
      setSent(result.message);
    } catch (error) {
      f.fail(error);
    } finally {
      f.setBusy(false);
    }
  };

  return (
    <FormShell
      footer={
        <Link href="/login" className={STANDALONE_TEXT_LINK}>
          Back to log in
        </Link>
      }
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        {f.formError ? <FormMessage tone="error">{f.formError}</FormMessage> : null}
        {sent ? (
          <FormMessage tone="success">{sent} The link works for one hour.</FormMessage>
        ) : null}
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={f.errors.email}
        />
        <div>
          <Button type="submit" disabled={f.busy}>
            {f.busy ? "Sending…" : "Send reset link"}
          </Button>
        </div>
      </form>
    </FormShell>
  );
}

export function ResetPasswordForm() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const f = useFormState();
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);

  // Nothing to fill in without a token: the notice and a way forward, no empty form card.
  if (!token) {
    return (
      <div className="mt-6 flex flex-col items-start gap-4" data-testid="reset-missing-token">
        <FormMessage tone="error">
          This reset link is incomplete. Open the link from the email again, or ask for a new one.
        </FormMessage>
        <Link href="/login/forgot" className={buttonClasses("primary", "md")}>
          Ask for a new link
        </Link>
      </div>
    );
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (password.length < MIN_PASSWORD) {
      const fields = { password: `Use at least ${MIN_PASSWORD} characters.` };
      f.setErrors(fields);
      return f.focusFirstError(fields);
    }
    f.setErrors({});
    f.setFormError(null);
    f.setBusy(true);
    try {
      await api("/api/auth/reset-confirm", { body: { token, password } });
      setDone(true);
    } catch (error) {
      f.fail(error);
    } finally {
      f.setBusy(false);
    }
  };

  if (done) {
    return (
      <FormShell>
        <FormMessage tone="success">
          Your password is changed and every device was logged out.{" "}
          <Link href="/login" className="font-medium underline underline-offset-4">
            Log in with your new password
          </Link>
          .
        </FormMessage>
      </FormShell>
    );
  }

  return (
    <FormShell>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        {f.formError ? <FormMessage tone="error">{f.formError}</FormMessage> : null}
        <Field
          label="New password"
          name="password"
          type="password"
          autoComplete="new-password"
          hint={`At least ${MIN_PASSWORD} characters.`}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={f.errors.password}
        />
        <div>
          <Button type="submit" disabled={f.busy}>
            {f.busy ? "Saving…" : "Set new password"}
          </Button>
        </div>
      </form>
    </FormShell>
  );
}
