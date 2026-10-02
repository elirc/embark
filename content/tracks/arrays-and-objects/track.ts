import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "arrays-and-objects",
  title: "Arrays and objects",
  order: 4,
  summary:
    "Hold many values at once, transform lists with map, filter and reduce, and model things with objects.",
  outcomes: [
    "Create, index, add to and change arrays",
    "Transform and summarise lists with map, filter, find, reduce and sort",
    "Model real things with objects, nested data and references",
    "Pull data apart with destructuring and move it around as JSON",
  ],
  lessons: [
    "creating-arrays",
    "changing-arrays",
    "for-of",
    "map-filter-find",
    "reduce",
    "sorting-and-searching",
    "objects",
    "nested-data",
    "destructuring-and-spread",
    "map-and-set",
    "json",
  ],
  projects: ["playlist-manager", "stock-room-report", "rainfall-chart"],
  draft: true,
});
