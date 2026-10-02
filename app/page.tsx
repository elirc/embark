import type { Metadata } from "next";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: { absolute: "Hoist: learn JavaScript by building" },
  description:
    "Write real JavaScript in your browser within seconds. Build visible things one small, checked task at a time. No account needed.",
};

export default function HomePage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:py-20">
      <h1 className="text-3xl font-bold sm:text-4xl">Learn JavaScript by building</h1>
      <p className="mt-4 text-lg text-muted">
        Write code, see it draw, check it, move on. Every task changes something on screen, and
        nothing needs an account.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/learn" className={buttonClasses("primary", "md")}>
          Start learning
        </Link>
        <Link href="/playground" className={buttonClasses("secondary", "md")}>
          Open the playground
        </Link>
      </div>
      <p className="mt-10 text-muted">
        The live editor and mini tutorial on this page are coming in milestone 5.
      </p>
    </div>
  );
}
