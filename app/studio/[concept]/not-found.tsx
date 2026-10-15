import Link from "next/link";
import { Button } from "@/components/ui/Button";

export default function ConceptNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20">
      <p className="mb-3 text-sm text-muted">Learning studio</p>
      <h1 className="font-heading text-3xl">That concept is not in the studio.</h1>
      <p className="my-5 leading-relaxed text-muted">
        Explore the library to find a concept and a learning mode to try.
      </p>
      <Button asChild>
        <Link href="/studio">Explore the studio</Link>
      </Button>
    </div>
  );
}
