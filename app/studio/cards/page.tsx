import type { Metadata } from "next";
import { STUDIO_CONCEPTS, STUDIO_TRACKS } from "@/content/studio";
import { FlashcardDeck, type FlashCard } from "@/components/studio/FlashcardDeck";

export const metadata: Metadata = {
  title: "Flashcard decks",
  description:
    "Build a recall deck from concepts, code outputs, and debugging prompts, then revisit difficult cards.",
};
export default function CardsPage() {
  // Every concept ships in this page's payload, so send only what a card displays.
  const cards: FlashCard[] = STUDIO_CONCEPTS.map(
    ({ id, title, track, recall, code, output, bug }) => ({
      id,
      title,
      track,
      recall,
      code,
      output,
      bug: { code: bug.code, prompt: bug.prompt, explanation: bug.explanation },
    }),
  );
  return <FlashcardDeck concepts={cards} tracks={STUDIO_TRACKS} />;
}
