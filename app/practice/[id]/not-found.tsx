import Link from "next/link";

export default function PracticeNotFound() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-16">
      <h1 className="text-3xl font-bold">Practice variant not found</h1>
      <p className="text-muted">
        This practice link does not match a current family and variant. Choose a family to start a
        new drill.
      </p>
      <Link href="/practice" className="font-medium underline underline-offset-2">
        Browse the practice bank
      </Link>
    </div>
  );
}
