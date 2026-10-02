import type { Metadata } from "next";
import { PageStub } from "@/components/layout/PageStub";

export const metadata: Metadata = {
  title: "Review",
  description: "A short spaced-review session of questions from lessons you have finished.",
};

export default function Page() {
  return <PageStub title="Review" milestone={8} />;
}
