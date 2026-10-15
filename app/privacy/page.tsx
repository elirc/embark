import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Hoist stores about you, where, and how to delete it.",
};

const link = "font-medium underline underline-offset-4";

export default function Page() {
  return (
    <LegalPage
      title="Privacy"
      updated="2 October 2026"
      intro={
        <p>
          Hoist keeps as little as it can. Without an account, everything stays in your browser.
          With an account, Hoist stores what it needs to keep your progress and code in step across
          devices, and nothing for advertising or tracking.
        </p>
      }
    >
      <LegalSection title="Learning without an account">
        <p>
          As a guest, your progress, saved code, review cards and achievements are kept in your
          browser&apos;s own storage (IndexedDB), and your settings, theme, playground draft, recent
          searches and placement quiz result in its local storage. None of it is sent to Hoist.
          Clearing this site&apos;s data in your browser removes it.
        </p>
        <p>
          The code you write runs in a sandbox inside your browser. It is not sent to Hoist&apos;s
          server unless you are signed in, and then only to save it to your account.
        </p>
      </LegalSection>

      <LegalSection title="What an account stores">
        <ul>
          <li>
            <strong>Account:</strong> your email address, your display name and a hash of your
            password (argon2id; the password itself is never stored), your plan (Free or Pro) and
            when you signed up.
          </li>
          <li>
            <strong>Learning data:</strong> what you have completed and when, the XP for it, minutes
            and items per day (for streaks and the daily goal), solutions you revealed, review
            cards, achievements and certificates.
          </li>
          <li>
            <strong>Saved code:</strong> the files of your projects, exercises and challenges, with
            when each was last edited.
          </li>
          <li>
            <strong>Settings:</strong> theme, editor font size, tab width, key bindings, reduced
            motion and daily goal.
          </li>
        </ul>
        <p>
          When you sign up or log in, the progress already on your device is merged into your
          account, and from then on changes sync between your devices.
        </p>
      </LegalSection>

      <LegalSection title="Cookies and sessions">
        <p>
          Hoist sets one cookie, <code>hoist_session</code>, when you log in. It holds a random
          token that keeps you signed in for up to 30 days; it is httpOnly, so page scripts cannot
          read it. The server keeps only a hash of the token. Logging out, changing or resetting
          your password, or deleting your account ends your sessions.
        </p>
        <p>
          A password reset creates a single-use token, stored as a hash, that expires after one
          hour. On a development server the reset link is printed to the server console instead of
          being emailed; a public deployment sends it by email through its mail provider.
        </p>
        <p>
          To slow down password guessing, account requests (sign-up, log-in, password changes and
          resets) are counted per IP address in the server&apos;s memory, for minutes at most. These
          counts are never written to the database.
        </p>
      </LegalSection>

      <LegalSection title="What Hoist does not do">
        <ul>
          <li>No analytics, advertising or third-party trackers.</li>
          <li>
            No requests to other sites: fonts and every script are served by Hoist itself, and
            learner code cannot make network requests.
          </li>
          <li>No selling or sharing of your data.</li>
          <li>
            No card details: if paid plans start, checkout happens on the payment provider&apos;s
            page and Hoist stores only your plan.
          </li>
        </ul>
        <p>
          The server that hosts Hoist may keep ordinary request logs (such as IP addresses and pages
          requested) for a short time to keep the service running.
        </p>
      </LegalSection>

      <LegalSection title="What others can see">
        <p>
          A certificate has a public page that shows your display name, the track, the date and the
          certificate&apos;s id, so you can share it. Nothing else about you is public. A playground
          share link carries its code inside the link itself: anyone you give the link to can read
          that code.
        </p>
      </LegalSection>

      <LegalSection title="Your choices">
        <ul>
          <li>
            <strong>Export:</strong>{" "}
            <Link href="/settings" className={link}>
              Settings
            </Link>{" "}
            downloads your progress, saved code, review cards, achievements and settings as one JSON
            file.
          </li>
          <li>
            <strong>Correct:</strong> change your display name and password in Settings.
          </li>
          <li>
            <strong>Delete:</strong> &ldquo;Delete account&rdquo; in Settings removes your account
            and every row that belongs to it (progress, saved code, sessions and certificates) at
            once, and clears the copy on that device.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Changes and questions">
        <p>
          If this page changes, the date at the top changes with it. Questions about your data go to
          the operator of this Hoist server. See also the{" "}
          <Link href="/terms" className={link}>
            terms
          </Link>
          .
        </p>
      </LegalSection>
    </LegalPage>
  );
}
