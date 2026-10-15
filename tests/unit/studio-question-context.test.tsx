import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { foundations } from "@/content/studio/foundations";
import { ChoiceActivity, PredictActivity } from "@/components/studio/activities/Practice";

describe("question context and answer evidence", () => {
  it("shows optional code before a quiz choice is made", () => {
    const concept = {
      ...foundations[0],
      question: { ...foundations[0].question, code: "console.log(3 * 4);" },
    };
    render(<ChoiceActivity concept={concept} onResult={vi.fn()} />);
    expect(screen.getByRole("figure")).toHaveTextContent("console.log(3 * 4);");
    expect(screen.getByRole("button", { name: "Check answer" })).toBeDisabled();
  });
  it("cannot turn a revealed prediction into checked success by hiding its answer", () => {
    const record = vi.fn();
    render(<PredictActivity concept={foundations[0]} onResult={record} />);
    fireEvent.click(screen.getByRole("button", { name: "Reveal answer" }));
    fireEvent.click(screen.getByRole("button", { name: "Hide answer" }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: foundations[0].output } });
    expect(screen.getByRole("button", { name: "Check prediction" })).toBeDisabled();
    expect(record).not.toHaveBeenCalled();
  });
});
