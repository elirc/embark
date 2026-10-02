import type { Metadata } from "next";
import { Playground } from "@/components/playground/Playground";

export const metadata: Metadata = {
  title: "Playground",
  description:
    "A free-form JavaScript editor with console, page and canvas modes, shareable by link.",
};

export default function Page() {
  return <Playground />;
}
