import type { Metadata } from "next";
import { PageStub } from "@/components/layout/PageStub";

export const metadata: Metadata = {
  title: "Lesson",
  description:
    "An interactive JavaScript lesson: short sections of prose, runnable examples and checked exercises.",
};

export default function Page() {
  return <PageStub title="Lesson" milestone={4} />;
}
