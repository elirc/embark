import Link from "next/link";
import type { HandbookSection } from "@/lib/handbook/types";
import { ReadMark } from "./ReadingProgress";
import { SearchBox } from "./SearchBox";
import { SidebarToggle } from "./SidebarToggle";

const ROW =
  "block rounded-control px-2 py-1.5 text-sm leading-snug hover:bg-surface hover:text-foreground";
const CURRENT = "bg-surface font-medium text-foreground shadow-[inset_3px_0_0_var(--hoist-accent)]";

/**
 * The handbook's section and chapter list. Each section is a native disclosure (no script),
 * open for the section being read; the current page is marked with aria-current, and pages
 * marked as read carry a check mark (with "(read)" for screen readers). Links do not prefetch:
 * the list holds every page of the handbook.
 */
export function HandbookSidebar({
  sections,
  currentSlug,
  currentSection,
  search = true,
}: {
  sections: HandbookSection[];
  currentSlug: string;
  currentSection: string;
  /** The sidebar's search box; off on /handbook/search, which has its own field. */
  search?: boolean;
}) {
  return (
    <div>
      {search ? <SearchBox className="mb-3" /> : null}
      <SidebarToggle key={currentSlug}>
        <nav aria-label="Handbook" data-testid="handbook-sidebar">
          <Link
            href="/handbook"
            prefetch={false}
            className={`${ROW} mb-2 font-medium text-foreground`}
          >
            Handbook home
          </Link>
          <ul className="space-y-1">
            {sections.map((section) => (
              <li key={section.id}>
                <details open={section.id === currentSection} className="group">
                  <summary className="flex min-h-8 cursor-pointer items-center justify-between gap-2 rounded-control px-2 py-1 text-sm font-semibold hover:bg-surface">
                    <span>{section.title}</span>
                    <span className="text-xs font-normal text-muted">
                      {section.chapters.length}
                    </span>
                  </summary>
                  <ul className="mt-1 mb-2 space-y-0.5 border-l border-border pl-2">
                    <li>
                      <Link
                        href={section.href}
                        prefetch={false}
                        aria-current={currentSlug === section.id ? "page" : undefined}
                        className={`${ROW} ${currentSlug === section.id ? CURRENT : "text-muted"}`}
                      >
                        Overview
                      </Link>
                    </li>
                    {section.chapters.map((chapter) => {
                      const current = chapter.slug === currentSlug;
                      return (
                        <li key={chapter.slug}>
                          <Link
                            href={chapter.href}
                            prefetch={false}
                            aria-current={current ? "page" : undefined}
                            className={`${ROW} ${current ? CURRENT : "text-muted"}`}
                          >
                            {chapter.title}
                            <ReadMark slug={chapter.slug} />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </details>
              </li>
            ))}
          </ul>
        </nav>
      </SidebarToggle>
    </div>
  );
}
