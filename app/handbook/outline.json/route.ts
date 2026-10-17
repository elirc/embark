/**
 * `/handbook/outline.json`: every handbook page in reading order (slug, title, href, kind), for
 * client features that count or link pages without the server-only loader: the dashboard's
 * handbook card ("n of 140 chapters read, continue with ..."). Static: it changes only when
 * docs/ does (per build; development re-reads docs/).
 */
import { getHandbook } from "@/lib/handbook/loader";
import type { HandbookOutlineEntry } from "@/lib/handbook/progress-data";

export const dynamic = "force-static";

export function GET() {
  const chapters: HandbookOutlineEntry[] = getHandbook().order.map((e) => ({
    slug: e.slug,
    title: e.title,
    href: e.href,
    kind: e.kind,
  }));
  return Response.json({ chapters });
}
