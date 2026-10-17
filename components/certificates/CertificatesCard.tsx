"use client";

/**
 * Dashboard card listing the signed-in learner's certificates (SPEC 5.15). Guests see nothing:
 * certificates are issued to accounts only, and the dashboard already invites guests to sign up.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { SkeletonBar } from "@/components/dashboard/Skeleton";
import { Card } from "@/components/dashboard/Widgets";
import { api, useAuth } from "@/lib/auth/client";
import { formatIssueDate } from "./format";

interface CertificateRow {
  id: string;
  track: string;
  trackTitle: string;
  issuedAt: number;
}

type State =
  { status: "loading" } | { status: "ready"; rows: CertificateRow[] } | { status: "error" };

export function CertificatesCard() {
  const { status, user } = useAuth();
  const [state, setState] = useState<State>({ status: "loading" });
  const userId = user?.id;

  useEffect(() => {
    if (status !== "user") return;
    let cancelled = false;
    api<{ certificates: CertificateRow[] }>("/api/certificates").then(
      (body) => {
        if (!cancelled) setState({ status: "ready", rows: body.certificates });
      },
      () => {
        if (!cancelled) setState({ status: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [status, userId]);

  if (status !== "user") return null;
  return (
    // Full width at lg: the dashboard's last row (audit progress-2), so it never sits alone in
    // half a row.
    <Card title="Certificates" testId="certificates-card" className="sm:col-span-2 lg:col-span-4">
      {state.status === "loading" ? (
        // One row in the shape of a certificate line (audit progress-21), same height as the text.
        <div aria-busy="true" className="flex h-5 items-center gap-2">
          <span className="sr-only">Loading your certificates…</span>
          <SkeletonBar className="h-4 w-40" />
          <SkeletonBar className="h-4 w-28" />
        </div>
      ) : state.status === "error" ? (
        <p className="text-sm text-muted">Your certificates could not be loaded. Try a reload.</p>
      ) : state.rows.length === 0 ? (
        <p className="text-sm text-muted">
          None yet. Finish every lesson and project in a track and its certificate appears here,
          ready to print or share.
        </p>
      ) : (
        <ul className="space-y-2">
          {state.rows.map((c) => (
            <li key={c.id} className="text-sm" data-certificate={c.id}>
              <Link
                href={`/certificates/${c.id}`}
                className="font-medium text-foreground underline underline-offset-4"
              >
                {c.trackTitle}
              </Link>
              <span className="text-muted"> · issued {formatIssueDate(c.issuedAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
