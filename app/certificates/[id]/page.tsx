import type { Metadata } from "next";
import type { ReactNode } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { formatIssueDate } from "@/components/certificates/format";
import { PrintButton } from "@/components/certificates/PrintButton";
import { getPublicCertificate, type PublicCertificate } from "@/lib/progress/certificates";
import { getContentIndex } from "@/lib/progress/server-index";

interface Params {
  id: string;
}

// Read from the database on every request: a certificate disappears with its account.
export const dynamic = "force-dynamic";

function lookup(id: string): PublicCertificate | null {
  try {
    return getPublicCertificate(id, getContentIndex());
  } catch (error) {
    console.error("[certificates] lookup failed:", error);
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { id } = await params;
  const certificate = lookup(id);
  if (!certificate) {
    return {
      title: "Certificate not found",
      description: "There is no Hoist certificate with this id. Check the link you were given.",
    };
  }
  const description = `${certificate.displayName} completed every lesson and project in the ${certificate.trackTitle} track on Hoist (${formatIssueDate(certificate.issuedAt)}).`;
  return {
    title: `${certificate.trackTitle} certificate: ${certificate.displayName}`,
    description,
    openGraph: { title: `${certificate.trackTitle} certificate · Hoist`, description },
  };
}

/** The public URL of this page, for the verification line. */
async function pageUrl(id: string): Promise<string> {
  const path = `/certificates/${id}`;
  const configured = process.env.HOIST_PUBLIC_URL;
  if (configured) {
    try {
      return new URL(path, configured).toString();
    } catch {
      // Fall back to the request's host.
    }
  }
  const h = await headers();
  const host = h.get("host");
  if (!host) return path;
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  const proto = local ? "http" : "https";
  return `${proto}://${host}${path}`;
}

/**
 * Print rules for this page only: drop the site chrome (globals.css hides the header, footer and
 * skip link under `@media print`), let the certificate size itself to the page instead of the
 * screen, and keep it in one piece so it prints on exactly one A4 or Letter page.
 */
const PRINT_CSS = `
@media print {
  body { min-height: 0 !important; }
  main { flex: none !important; }
  /* Fill the sheet and centre the certificate on it (audit progress-12); a hair under the page
     height so rounding never spills onto a second page. */
  .hoist-certificate-page {
    padding: 0 !important;
    margin: 0 !important;
    max-width: none !important;
    min-height: calc(100vh - 2px);
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .hoist-certificate {
    break-inside: avoid;
    page-break-inside: avoid;
    margin: 0 auto !important;
    max-width: 100% !important;
    box-shadow: none !important;
    border-color: #000000 !important;
  }
  .hoist-certificate-inner { border-color: #3d4654 !important; }
}
`;

/**
 * JetBrains Mono draws "//" as a ligature, which left a gap on screen and came out of the PDF's
 * text layer as "http: /" (audit progress-11): ids and URLs are typed back, so no ligatures.
 */
const NO_LIGATURES = "[font-variant-ligatures:none]";

/**
 * The URL with line-break opportunities after "//" and each later "/", so a narrow screen
 * wraps it between path parts instead of inside the host or port (audit progress-11).
 */
function breakableUrl(url: string): ReactNode[] {
  return url
    .split(/(?<=\/)(?!\/)/)
    .flatMap((part, i) => (i === 0 ? [part] : [<wbr key={i} />, part]));
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const { id } = await params;
  const certificate = lookup(id);
  if (!certificate) notFound();
  const url = await pageUrl(certificate.id);
  const issued = new Date(certificate.issuedAt);

  return (
    <div className="hoist-certificate-page mx-auto max-w-4xl px-4 py-8 sm:py-12" data-print-root>
      <style>{PRINT_CSS}</style>
      <div
        className="mb-6 flex flex-wrap items-center justify-between gap-3 text-sm text-muted"
        data-print-hide
      >
        <p className="max-w-prose">
          This page is public: anyone with the link can see and verify this certificate.
        </p>
        <PrintButton />
      </div>

      <article
        className="hoist-certificate rounded-card border-4 border-double border-control-border bg-surface p-2 sm:p-3"
        aria-labelledby="certificate-heading"
        data-testid="certificate"
        data-certificate-id={certificate.id}
      >
        <div className="hoist-certificate-inner rounded-card border border-border px-5 py-8 text-center sm:px-12 sm:py-12">
          <p className="font-heading text-xl font-bold tracking-wide">Hoist</p>
          <h1
            id="certificate-heading"
            className="mt-4 font-heading text-sm font-medium tracking-[0.2em] text-accent-text uppercase"
          >
            Certificate of completion
          </h1>
          <p className="mt-8 text-muted">This certifies that</p>
          <p
            className="mt-2 font-heading text-3xl font-bold break-words sm:text-5xl"
            data-testid="certificate-name"
          >
            {certificate.displayName}
          </p>
          <p className="mt-6 text-muted">completed every lesson and project in the track</p>
          <p
            className="mt-2 font-heading text-2xl font-bold break-words sm:text-3xl"
            data-testid="certificate-track"
          >
            {certificate.trackTitle}
          </p>
          <p className="mt-2 text-muted">on Hoist, a course in JavaScript built by doing.</p>

          <dl className="mx-auto mt-10 grid max-w-lg gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">Issued</dt>
              <dd className="font-medium">
                <time dateTime={issued.toISOString()} data-testid="certificate-date">
                  {formatIssueDate(certificate.issuedAt)}
                </time>
              </dd>
            </div>
            <div>
              <dt className="text-muted">Certificate id</dt>
              <dd className={`font-mono font-medium ${NO_LIGATURES}`} data-testid="certificate-id">
                {certificate.id}
              </dd>
            </div>
          </dl>
          <p
            className="mt-8 text-xs [overflow-wrap:anywhere] text-muted"
            data-testid="certificate-verify"
          >
            Verify this certificate at{" "}
            <span className={`font-mono text-foreground ${NO_LIGATURES}`}>{breakableUrl(url)}</span>
          </p>
        </div>
      </article>
    </div>
  );
}
