"use client";

/**
 * `/settings` (SPEC 5.16): profile, password, theme, editor font size, tab width, key bindings,
 * reduced motion, daily goal, data export, plan status and account deletion.
 *
 * Preferences apply and save at once (localStorage for everyone; signed-in learners' changes
 * also sync to `users.settings` through lib/progress/sync.ts).
 */
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { Field, FormMessage } from "@/components/auth/Field";
import { SkeletonBar, SkeletonCard } from "@/components/dashboard/Skeleton";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Notice } from "@/components/ui/Notice";
import { api, ApiError, useAuth, type ClientUser } from "@/lib/auth/client";
import { exportSnapshot, localDay } from "@/lib/progress/local";
import { localSettingsPayload, signOutLocal } from "@/lib/progress/sync";
import {
  EDITOR_FONT_SIZE_MAX,
  EDITOR_FONT_SIZE_MIN,
  writeSettings,
  type Settings,
} from "@/lib/settings/schema";
import { useSettings } from "@/lib/settings/use-settings";
import { readStoredTheme, setThemePreference, subscribeTheme } from "@/lib/theme/theme";
import { PlanStatus } from "./PlanStatus";

function Section({ title, children, id }: { title: string; children: ReactNode; id: string }) {
  return (
    <section aria-labelledby={id} className="rounded-card border border-border bg-surface p-5">
      <h2 id={id} className="font-heading text-xl font-bold">
        {title}
      </h2>
      <div className="mt-4 flex flex-col gap-5">{children}</div>
    </section>
  );
}

function Choice<T extends string | number>({
  legend,
  name,
  value,
  options,
  onChange,
  hint,
}: {
  legend: string;
  name: string;
  value: T;
  options: { value: T; label: string }[];
  onChange(value: T): void;
  hint?: string;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-medium">{legend}</legend>
      {hint ? <p className="text-sm text-muted">{hint}</p> : null}
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={String(option.value)}
            className="flex cursor-pointer items-center gap-2 rounded-control border border-control-border bg-background px-3 py-2 text-sm has-[:checked]:border-accent has-[:checked]:font-medium"
          >
            <input
              type="radio"
              name={name}
              value={String(option.value)}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="accent-[var(--hoist-accent)]"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function ProfileForm({ user }: { user: ClientUser }) {
  const [name, setName] = useState(user.displayName);
  const [error, setError] = useState<string | undefined>();
  const [message, setMessage] = useState<{ text: string; key: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const result = await api<{ user: ClientUser }>("/api/account", {
        method: "PATCH",
        body: { displayName: name },
      });
      useAuth.getState().setUser(result.user);
      setMessage({ text: "Display name saved.", key: Date.now() });
    } catch (e) {
      setError(e instanceof ApiError ? (e.fields.displayName ?? e.message) : "Could not save.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <p className="text-sm text-muted">
        Signed in as <span className="font-medium text-foreground">{user.email}</span>
      </p>
      <Field
        label="Display name"
        name="displayName"
        autoComplete="nickname"
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={error}
        hint="Shown on your dashboard and certificates."
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="secondary" disabled={busy}>
          Save name
        </Button>
        <Notice message={message} tone="success" />
      </div>
    </form>
  );
}

function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<{ text: string; key: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (next.length < 10) {
      setErrors({ newPassword: "Use at least 10 characters." });
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      await api("/api/auth/password", { body: { currentPassword: current, newPassword: next } });
      setCurrent("");
      setNext("");
      setDone({ text: "Password changed. Other devices were logged out.", key: Date.now() });
    } catch (e) {
      setErrors(
        e instanceof ApiError
          ? Object.keys(e.fields).length > 0
            ? e.fields
            : { form: e.message }
          : { form: "Could not change the password." },
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3 border-t border-border pt-5">
      <h3 className="font-heading text-lg font-bold">Change password</h3>
      {errors.form ? <FormMessage tone="error">{errors.form}</FormMessage> : null}
      <Field
        label="Current password"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        value={current}
        onChange={(e) => setCurrent(e.target.value)}
        error={errors.currentPassword}
      />
      <Field
        label="New password"
        name="newPassword"
        type="password"
        autoComplete="new-password"
        hint="At least 10 characters."
        value={next}
        onChange={(e) => setNext(e.target.value)}
        error={errors.newPassword}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="secondary" disabled={busy}>
          Change password
        </Button>
        <Notice message={done} tone="success" timeoutMs={8000} />
      </div>
    </form>
  );
}

function DeleteAccount() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!password) {
      setError("Enter your password to confirm.");
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      await api("/api/account", { method: "DELETE", body: { password } });
      await signOutLocal();
      useAuth.getState().setUser(null);
      setOpen(false);
      router.push("/");
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? (e.fields.password ?? e.message) : "Could not delete.");
      setBusy(false);
    }
  };
  return (
    <>
      <p className="text-sm text-muted">
        Deletes your account, progress, saved code, achievements and certificates from Hoist, and
        logs you out everywhere. This cannot be undone. Export your data first if you want a copy.
      </p>
      <div>
        <Button
          variant="secondary"
          className="border-error text-error"
          onClick={() => setOpen(true)}
        >
          Delete account…
        </Button>
      </div>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          setOpen(value);
          if (!value) {
            setPassword("");
            setError(undefined);
          }
        }}
        title="Delete your account?"
        description="Everything stored for your account is removed for good. Enter your password to confirm."
      >
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <Field
            label="Password"
            name="deletePassword"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={error}
          />
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Deleting…" : "Delete my account"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

async function downloadExport(user: ClientUser | null) {
  const snapshot = await exportSnapshot();
  const payload = {
    app: "hoist",
    format: 1,
    exportedAt: new Date().toISOString(),
    account: user ? { email: user.email, displayName: user.displayName, plan: user.plan } : null,
    settings: localSettingsPayload(),
    progress: snapshot,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `hoist-data-${localDay()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SettingsView({
  billingEnabled,
  manageSubscription = false,
  contact = null,
}: {
  billingEnabled: boolean;
  /** Milestone 12: whether the BillingProvider has a subscription management page. */
  manageSubscription?: boolean;
  /** `HOIST_CONTACT_EMAIL` as read by the server page (lib/contact.ts), or null. */
  contact?: string | null;
}) {
  const settings = useSettings();
  const theme = useSyncExternalStore(subscribeTheme, readStoredTheme, () => "system" as const);
  const { status, user } = useAuth();
  const [saved, setSaved] = useState<{ text: string; key: number } | null>(null);

  const update = (patch: Partial<Settings>) => {
    writeSettings(patch);
    setSaved({ text: "Saved.", key: Date.now() });
  };

  // Until the session check settles, a skeleton taller than the screen: the Profile section only
  // exists for a signed-in learner, so drawing the form first made it jump in above everything
  // (CLS 0.55 at 360 px), and the theme radios showed the server's "Match system" until
  // hydration (audit progress-3).
  if (status === "loading") {
    return (
      <div className="mt-6 flex flex-col gap-6" data-testid="settings" data-auth={status}>
        <p role="status" className="sr-only">
          Loading your settings…
        </p>
        {[5, 1, 2].map((rows, i) => (
          <SkeletonCard key={i} className="sm:p-5">
            <div className="mt-1 flex flex-col gap-5">
              {Array.from({ length: rows }, (_, row) => (
                <div key={row}>
                  <SkeletonBar className="h-5 w-28" />
                  <SkeletonBar className="mt-2 h-10 w-full max-w-sm" />
                </div>
              ))}
            </div>
          </SkeletonCard>
        ))}
      </div>
    );
  }

  return (
    <div className="mt-6 flex flex-col gap-6" data-testid="settings" data-auth={status}>
      {/* One "Saved." for every preference, pinned to the bottom of the screen so it shows
          whichever control changed (audit progress-4). Out of the flow, so the gaps between
          sections stay even; transparent while empty, but still a live region. */}
      <Notice
        message={saved}
        tone="success"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-40 mx-auto w-fit rounded-pill border border-border bg-surface px-4 py-2 font-medium shadow-lg empty:opacity-0"
      />
      {status === "guest" ? (
        <p className="text-sm text-muted">
          These settings are saved on this device.{" "}
          <Link href="/signup?redirect=/settings" className="font-medium text-foreground underline">
            Create a free account
          </Link>{" "}
          or{" "}
          <Link href="/login?redirect=/settings" className="font-medium text-foreground underline">
            log in
          </Link>{" "}
          to keep them, and your progress, on every device.
        </p>
      ) : null}

      {user ? (
        <Section title="Profile and password" id="settings-account">
          <ProfileForm key={user.id} user={user} />
          <PasswordForm />
        </Section>
      ) : null}

      <Section title="Appearance and editor" id="settings-editor">
        <Choice
          legend="Theme"
          name="theme"
          value={theme}
          options={[
            { value: "system", label: "Match system" },
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
          onChange={(value) => {
            setThemePreference(value);
            update({ theme: value });
          }}
        />
        <div className="flex flex-col gap-1">
          <label htmlFor="editor-font-size" className="text-sm font-medium">
            Editor font size
          </label>
          <select
            id="editor-font-size"
            value={settings.editorFontSize}
            onChange={(e) => update({ editorFontSize: Number(e.target.value) })}
            className="h-11 w-40 rounded-control border border-control-border bg-surface px-3 text-body"
          >
            {Array.from(
              { length: EDITOR_FONT_SIZE_MAX - EDITOR_FONT_SIZE_MIN + 1 },
              (_, i) => EDITOR_FONT_SIZE_MIN + i,
            ).map((size) => (
              <option key={size} value={size}>
                {size} px
              </option>
            ))}
          </select>
        </div>
        <Choice
          legend="Tab width"
          name="tabWidth"
          value={settings.tabWidth}
          options={[
            { value: 2, label: "2 spaces" },
            { value: 4, label: "4 spaces" },
          ]}
          onChange={(value) => update({ tabWidth: value })}
        />
        <Choice
          legend="Key bindings"
          name="keymap"
          value={settings.keymap}
          hint="Vim adds modal editing to the code editor. Escape then Tab still leaves the editor."
          options={[
            { value: "default", label: "Default" },
            { value: "vim", label: "Vim" },
          ]}
          onChange={(value) => update({ keymap: value })}
        />
        <Choice
          legend="Reduce motion"
          name="reducedMotion"
          value={settings.reducedMotion}
          hint="Turns off animations, including the pen's drawing animation."
          options={[
            { value: "system", label: "Match system" },
            { value: "on", label: "On" },
            { value: "off", label: "Off" },
          ]}
          onChange={(value) => update({ reducedMotion: value })}
        />
      </Section>

      <Section title="Learning" id="settings-learning">
        <Choice
          legend="Daily goal"
          name="dailyGoalMinutes"
          value={settings.dailyGoalMinutes}
          hint="Active minutes a day in lessons and projects. Shown as a ring on your dashboard."
          options={[
            { value: 10, label: "10 minutes" },
            { value: 20, label: "20 minutes" },
            { value: 40, label: "40 minutes" },
          ]}
          onChange={(value) => update({ dailyGoalMinutes: value })}
        />
      </Section>

      <Section title="Your data" id="settings-data">
        <p className="text-sm text-muted">
          Download your course progress, saved code, review cards, achievements and settings from
          this device as one JSON file.
        </p>
        <p className="text-sm text-muted">
          Studio notes, bookmarks and activity have a separate export in{" "}
          <Link href="/studio?tab=notebook" className="underline underline-offset-2">
            My notebook
          </Link>
          , and handbook reading progress and worksheets in{" "}
          <Link href="/handbook#handbook-data" className="underline underline-offset-2">
            Your handbook data
          </Link>
          .
        </p>
        <div>
          <Button variant="secondary" onClick={() => void downloadExport(user)}>
            Export data (JSON)
          </Button>
        </div>
      </Section>

      <Section title="Plan" id="settings-plan">
        <PlanStatus
          plan={user?.plan ?? null}
          billingEnabled={billingEnabled}
          manageAvailable={manageSubscription}
          contact={contact}
        />
      </Section>

      {user ? (
        <Section title="Delete account" id="settings-delete">
          <DeleteAccount />
        </Section>
      ) : null}
    </div>
  );
}
