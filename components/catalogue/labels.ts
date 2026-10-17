/** One label for a track everywhere in the catalogues: "Track 1: First steps". */
export function trackLabel(track: { order: number; title: string }): string {
  return track.order === Number.MAX_SAFE_INTEGER
    ? track.title
    : `Track ${track.order}: ${track.title}`;
}
