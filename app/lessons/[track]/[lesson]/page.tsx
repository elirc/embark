import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LockScreen } from "@/components/access/LockScreen";
import { LessonPlayer, type PlayerSection } from "@/components/lessons/LessonPlayer";
import { checkAccess } from "@/lib/access/server";
import {
  getContent,
  getLesson,
  getProject,
  getTerm,
  getTrack,
  getTrackLessons,
  getTracks,
} from "@/lib/content/loader";
import { conceptLabel, formatMinutes, plural } from "@/lib/content/queries";
import type { GlossaryTerm, Lesson } from "@/lib/content/schemas";
import { createMdxRenderer } from "@/lib/mdx/render";

interface Params {
  track: string;
  lesson: string;
}

export function generateStaticParams(): Params[] {
  return getContent().lessons.map((l) => ({ track: l.track, lesson: l.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { track, lesson: slug } = await params;
  const lesson = getLesson(track, slug);
  if (!lesson) return { title: "Lesson not found", description: "This lesson does not exist." };
  return {
    title: lesson.title,
    description: lesson.summary,
    openGraph: { title: `${lesson.title} · Hoist`, description: lesson.summary, type: "article" },
  };
}

/** Glossary slugs linked from a lesson's prose (`/reference/<slug>`). */
function linkedTermSlugs(lesson: Lesson): string[] {
  const texts = [
    ...lesson.sections.flatMap((s) =>
      s.kind === "explain"
        ? [s.body]
        : [
            s.exercise.prompt,
            ...(s.exercise.type === "choice" ? [s.exercise.question.prompt] : []),
          ],
    ),
    ...lesson.quiz.map((q) => q.prompt),
  ];
  const found = new Set<string>();
  for (const text of texts) {
    for (const m of text.matchAll(/\(\/reference\/([a-z0-9-]+)\)|slug="([a-z0-9-]+)"/g)) {
      found.add(m[1] ?? m[2]!);
    }
  }
  return [...found];
}

/** The first project (in track order) whose prerequisites include this lesson. */
function matchingProject(ref: string) {
  for (const track of [...getTracks()].sort((a, b) => a.order - b.order)) {
    for (const slug of track.projects) {
      const project = getProject(slug);
      if (project?.prerequisites.includes(ref)) return project;
    }
  }
  return undefined;
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const { track: trackSlug, lesson: slug } = await params;
  const lesson = getLesson(trackSlug, slug);
  const track = getTrack(trackSlug);
  if (!lesson || !track) notFound();

  // SPEC 5.17: a locked Pro lesson renders its metadata only; no section reaches the browser.
  const access = await checkAccess(lesson);
  if (!access.allowed) {
    return (
      <LockScreen
        kind="lesson"
        title={lesson.title}
        summary={lesson.summary}
        details={[
          `Track ${track.order}: ${track.title}`,
          formatMinutes(lesson.minutes),
          plural(lesson.sections.length, "section"),
        ]}
        back={{ href: `/tracks/${track.slug}`, label: `Back to ${track.title}` }}
        path={`/lessons/${track.slug}/${lesson.slug}`}
        user={access.user}
      />
    );
  }

  const ref = `${lesson.track}/${lesson.slug}`;
  const slugs = new Set([...lesson.glossary, ...linkedTermSlugs(lesson)]);
  const glossary = [...slugs].map((s) => getTerm(s)).filter((t): t is GlossaryTerm => !!t);
  const mdx = await createMdxRenderer({ glossary, autoLink: lesson.glossary });

  // Render in reading order: each glossary term is linked at its first mention.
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

  const lessons = getTrackLessons(trackSlug);
  const nextLesson = lessons[lessons.findIndex((l) => l.slug === lesson.slug) + 1];
  const project = matchingProject(ref);

  return (
    <LessonPlayer
      lesson={{
        ref,
        title: lesson.title,
        summary: lesson.summary,
        minutes: lesson.minutes,
        concepts: lesson.concepts,
        // A concept that is also a glossary term shows the term's title ("console.log", not
        // "console log"); the others fall back to the readable slug.
        conceptTitles: Object.fromEntries(
          lesson.concepts.map((slug) => [slug, getTerm(slug)?.title ?? conceptLabel(slug)]),
        ),
        terms: lesson.glossary
          .map((s) => getTerm(s))
          .filter((t): t is GlossaryTerm => !!t)
          .map((t) => ({ slug: t.slug, title: t.title })),
      }}
      track={{ href: `/tracks/${track.slug}`, title: track.title }}
      sections={sections}
      quiz={quiz}
      next={
        nextLesson
          ? { href: `/lessons/${trackSlug}/${nextLesson.slug}`, title: nextLesson.title }
          : null
      }
      project={project ? { href: `/projects/${project.slug}`, title: project.title } : null}
    />
  );
}
