import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs, HandbookShell } from "@/components/handbook/HandbookParts";
import { HandbookSidebar } from "@/components/handbook/HandbookSidebar";
import { SearchResults } from "@/components/handbook/SearchResults";
import { getHandbookTree } from "@/lib/handbook/loader";

export const metadata: Metadata = {
  title: "Search the handbook",
  description:
    "Search every chapter, exercise and template of the Hoist engineering handbook by title, heading and text, and jump straight to the matching section.",
};

/**
 * Handbook search results. The page is static; the query lives in the URL and is read by the
 * client island (SearchResults, inside Suspense as useSearchParams requires), which loads the
 * handbook's own index (/handbook-index.json) on first use.
 */
export default function HandbookSearchPage() {
  const { sections } = getHandbookTree();
  return (
    <HandbookShell
      sidebar={
        <HandbookSidebar
          sections={sections}
          currentSlug="search"
          currentSection=""
          search={false}
        />
      }
    >
      <div className="max-w-3xl space-y-6" data-testid="handbook-search-page">
        <Breadcrumbs trail={[{ label: "Handbook", href: "/handbook" }, { label: "Search" }]} />
        <h1 className="text-3xl font-bold sm:text-4xl">Search the handbook</h1>
        <Suspense
          fallback={
            <div
              aria-hidden
              className="h-12 animate-pulse rounded-control border border-border bg-surface"
            />
          }
        >
          <SearchResults sections={sections.map(({ id, title }) => ({ id, title }))} />
        </Suspense>
      </div>
    </HandbookShell>
  );
}
