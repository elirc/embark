import type { Metadata } from "next";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Page not found",
  description: "This page does not exist on Hoist.",
};

export default function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:py-20">
      <h1 className="text-3xl font-bold sm:text-4xl">Page not found</h1>
      <p className="mt-4 text-muted">
        The address may be mistyped, or the page may have moved. Your progress is safe on this
        device.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/" className={buttonClasses("primary", "md")}>
          Go home
        </Link>
        <Link href="/learn" className={buttonClasses("secondary", "md")}>
          Browse tracks
        </Link>
      </div>
    </div>
  );
}
