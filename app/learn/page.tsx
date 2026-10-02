import type { Metadata } from "next";
import Link from "next/link";
import { PageStub } from "@/components/layout/PageStub";
import { getTracks } from "@/lib/content/loader";

export const metadata: Metadata = {
  title: "Learn",
  description: "The skill map: every Hoist track in recommended order, with your progress on each.",
};

export default function Page() {
  const tracks = getTracks();
  return (
    <PageStub title="Skill map" milestone={5}>
      {tracks.length > 0 && (
        <ol className="mt-6 list-decimal space-y-1 pl-6">
          {tracks.map((track) => (
            <li key={track.slug}>
              <Link href={`/tracks/${track.slug}`} className="underline underline-offset-4">
                {track.title}
              </Link>
            </li>
          ))}
        </ol>
      )}
    </PageStub>
  );
}
