/**
 * The landing track list's meta line: zero counts are left out, and each item stays on one line
 * so a narrow card breaks only between items ("about / 19 h" never happens).
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TrackList, trackMeta } from "@/components/landing/Sections";

describe("trackMeta", () => {
  it("lists lessons, projects, challenges and the estimate", () => {
    expect(trackMeta({ lessons: 8, projects: 3, challenges: 30, minutes: 1140 })).toEqual([
      "8 lessons",
      "3 projects",
      "30 challenges",
      "about 19 h",
    ]);
  });

  it("leaves out zero counts (the capstones track has projects only)", () => {
    expect(trackMeta({ lessons: 0, projects: 4, challenges: 0, minutes: 855 })).toEqual([
      "4 projects",
      "about 14 h 15 min",
    ]);
    expect(trackMeta({ lessons: 1, projects: 0, challenges: 0, minutes: 0 })).toEqual(["1 lesson"]);
  });
});

describe("TrackList", () => {
  it("keeps each meta item, with its separator, in one unbreakable span", () => {
    render(
      <TrackList
        tracks={[
          {
            slug: "capstones",
            title: "Capstones",
            order: 11,
            summary: "Build four complete applications.",
            counts: { lessons: 0, projects: 4, challenges: 0, minutes: 855 },
          },
        ]}
      />,
    );
    const meta = screen.getByTestId("track-counts");
    expect(meta).toHaveTextContent(/^4 projects · about 14 h 15 min$/);
    const items = [...meta.querySelectorAll("span.whitespace-nowrap")].map((s) => s.textContent);
    expect(items).toEqual(["4 projects ·", "about 14 h 15 min"]);
  });
});
