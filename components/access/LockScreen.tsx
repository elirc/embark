import Link from "next/link";
import { AccessBadge } from "@/components/catalogue/AccessBadge";
import { UpgradeCard, type LockedKind } from "./UpgradeCard";

/**
 * The page a learner without Pro sees instead of a Pro lesson, project workspace or challenge
 * while billing is on (SPEC 5.17). It shows only the item's metadata (title, summary, numbers);
 * the server never renders the sections, steps, tests or solutions, so nothing of the item
 * reaches the browser.
 */
export function LockScreen({
  kind,
  title,
  summary,
  details,
  back,
  path,
  user,
}: {
  kind: LockedKind;
  title: string;
  summary?: string;
  /** Short facts such as "Track 2: Decisions and loops", "25 min", "6 sections". */
  details: string[];
  back: { href: string; label: string };
  /** This page's path, for the log-in redirect. */
  path: string;
  user: { displayName: string } | null;
}) {
  return (
    <div
      className="mx-auto max-w-3xl px-4 py-10 sm:py-14"
      data-testid="lock-screen"
      data-kind={kind}
    >
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href={back.href} className="underline underline-offset-4 hover:text-foreground">
          {back.label}
        </Link>
      </nav>
      <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted">
        <span className="capitalize">{kind}</span>
        <AccessBadge access="pro" billing />
      </p>
      <h1 className="mt-1 text-3xl font-bold sm:text-4xl">{title}</h1>
      {summary ? <p className="mt-3 max-w-prose text-lg">{summary}</p> : null}
      {details.length > 0 ? (
        <ul
          className="mt-4 flex flex-wrap gap-2 text-sm"
          aria-label={`About this ${kind}`}
          data-testid="lock-details"
        >
          {details.map((d) => (
            <li key={d} className="rounded-pill border border-border bg-surface px-3 py-1">
              {d}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-8">
        <UpgradeCard kind={kind} path={path} user={user} />
      </div>
    </div>
  );
}
