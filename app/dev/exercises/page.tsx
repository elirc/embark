import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LessonPlayer, type PlayerSection } from "@/components/lessons/LessonPlayer";
import { createMdxRenderer } from "@/lib/mdx/render";
import { practiceLesson } from "./fixture";

export const metadata: Metadata = {
  title: "Exercise harness",
  description:
    "Development page that plays a small lesson with the ordering and multiple-choice exercises.",
  robots: { index: false, follow: false },
};

/** Rendered per request so HOIST_DEV_HARNESS is read at run time. */
export const dynamic = "force-dynamic";

/**
 * Dev harness for the lesson player's end-to-end tests (milestone 4): the real player with a
 * fixture lesson holding the exercise types the sample lesson does not use yet. Not available
 * in production unless HOIST_DEV_HARNESS=1.
 */
export default async function Page() {
  if (process.env.NODE_ENV === "production" && process.env.HOIST_DEV_HARNESS !== "1") notFound();
  const lesson = practiceLesson;
  const mdx = await createMdxRenderer({ glossary: [] });
  const sections: PlayerSection[] = [];
  for (const section of lesson.sections) {
    if (section.kind === "explain") {
      sections.push({
        kind: "explain",
        body: await mdx.render(section.body),
        example: section.example,
      });
    } else {
      const exercise = section.exercise;
      sections.push({
        kind: "exercise",
        exercise,
        prompt: await mdx.render(exercise.prompt),
        questionPrompt:
          exercise.type === "choice" ? await mdx.render(exercise.question.prompt) : undefined,
      });
    }
  }
  const quiz = [];
  for (const question of lesson.quiz)
    quiz.push({ question, prompt: await mdx.render(question.prompt) });
  return (
    <LessonPlayer
      lesson={{
        ref: `${lesson.track}/${lesson.slug}`,
        title: lesson.title,
        summary: lesson.summary,
        minutes: lesson.minutes,
        concepts: lesson.concepts,
        terms: [],
      }}
      track={{ href: "/learn", title: "Learn" }}
      sections={sections}
      quiz={quiz}
      next={null}
      project={null}
    />
  );
}
