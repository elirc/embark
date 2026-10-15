import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";

export default function CertificateNotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:py-20" data-testid="certificate-not-found">
      <h1 className="text-3xl font-bold sm:text-4xl">Certificate not found</h1>
      <p className="mt-4 max-w-prose text-muted">
        There is no Hoist certificate with this id. Check that the link was copied in full: a
        certificate id is ten letters and digits. A certificate also disappears when its owner
        deletes their account.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/learn" className={buttonClasses("primary", "md")}>
          Browse tracks
        </Link>
        <Link href="/dashboard" className={buttonClasses("secondary", "md")}>
          Your dashboard
        </Link>
      </div>
    </div>
  );
}
