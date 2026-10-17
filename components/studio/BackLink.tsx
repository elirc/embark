import Link from "next/link";
import type { ReactNode } from "react";

/** The one back link for Studio sub-pages: muted text that turns foreground and underlines on hover. */
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-6 items-center text-sm font-medium text-muted underline-offset-4 hover:text-foreground hover:underline"
    >
      ← {children}
    </Link>
  );
}
