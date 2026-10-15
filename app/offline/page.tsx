import type { Metadata } from "next";
import Link from "next/link";
import { CachedPages } from "@/components/offline/CachedPages";
import { buttonClasses } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "You're offline",
  description:
    "This page is not available without a connection yet. Lessons you have already opened on this device still work.",
};

/**
 * Points "Try again" at the page the learner wanted (`?from=/lessons/...`, set by the service
 * worker's redirect). Inline so it works even when the page's scripts could not load offline.
 * Only same-origin paths are accepted.
 */
const RETRY_SCRIPT = `(function(){try{var f=new URLSearchParams(location.search).get("from");var a=document.getElementById("offline-retry");if(a&&f&&f.charAt(0)==="/"&&f.charAt(1)!=="/"){a.setAttribute("href",f);}}catch(e){}})();`;

export default function OfflinePage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:py-20" data-testid="offline-page">
      <h1 className="text-3xl font-bold sm:text-4xl">You&apos;re offline</h1>
      <p className="mt-4 text-muted">
        This page has not been loaded on this device yet, so it is not available without a
        connection. Lessons, projects and challenges you have already opened still work, and the
        progress you make is saved here until you are back online.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <a id="offline-retry" href="" className={buttonClasses("primary", "md")}>
          Try again
        </a>
        <Link href="/" className={buttonClasses("secondary", "md")}>
          Go home
        </Link>
      </div>
      <script dangerouslySetInnerHTML={{ __html: RETRY_SCRIPT }} />
      <CachedPages />
    </div>
  );
}
