/** The content index on the server (route handlers, server components). */
import "server-only";
import { getContent } from "@/lib/content/loader";
import { buildContentIndex, EMPTY_CONTENT_INDEX, type ContentIndex } from "./content-index";
import { practiceFamilyIndex } from "./practice-index";

let cached: ContentIndex | undefined;

export function getContentIndex(): ContentIndex {
  if (cached) return cached;
  let index: ContentIndex;
  try {
    index = { ...buildContentIndex(getContent()), practiceFamilies: practiceFamilyIndex() };
  } catch (error) {
    // Content that fails its schemas must not take accounts down with it.
    console.error("[progress] content index unavailable:", error);
    return { ...EMPTY_CONTENT_INDEX, practiceFamilies: practiceFamilyIndex() };
  }
  if (process.env.NODE_ENV === "production") cached = index;
  return index;
}
