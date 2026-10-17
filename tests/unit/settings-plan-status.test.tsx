/**
 * Milestone 12: the Plan section of Settings. "Manage subscription" exists only with billing on,
 * a Pro account and a provider that has a management page; otherwise the copy says so.
 */
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MANAGE_NOT_CONFIGURED, PlanStatus } from "@/app/settings/PlanStatus";
import { ApiError } from "@/lib/auth/client";

describe("PlanStatus", () => {
  it("billing off: keeps the everything-is-open copy and offers nothing to buy or manage", () => {
    render(<PlanStatus plan="free" billingEnabled={false} manageAvailable />);
    expect(screen.getByTestId("plan-status")).toHaveTextContent(
      "Free: every lesson, project and challenge is open to everyone right now.",
    );
    expect(screen.queryByRole("link", { name: "See plans" })).toBeNull();
    expect(screen.queryByTestId("manage-subscription")).toBeNull();
    expect(screen.queryByTestId("manage-not-configured")).toBeNull();
  });

  it("billing off, Pro: unlocked, no manage button", () => {
    render(<PlanStatus plan="pro" billingEnabled={false} manageAvailable />);
    expect(screen.getByTestId("plan-status")).toHaveTextContent("Pro: everything is unlocked.");
    expect(screen.queryByTestId("manage-subscription")).toBeNull();
  });

  it("billing on, Free or guest: See plans, no manage button", () => {
    for (const plan of ["free", null] as const) {
      const { unmount } = render(<PlanStatus plan={plan} billingEnabled manageAvailable />);
      expect(screen.getByTestId("plan-status")).toHaveTextContent(
        "Free: free lessons, projects and challenges.",
      );
      expect(screen.getByRole("link", { name: "See plans" })).toHaveAttribute("href", "/pricing");
      expect(screen.queryByTestId("manage-subscription")).toBeNull();
      unmount();
    }
  });

  it("billing on, Pro, no provider page: says how to change or cancel, in user-facing words", () => {
    render(<PlanStatus plan="pro" billingEnabled manageAvailable={false} />);
    expect(screen.getByTestId("manage-not-configured")).toHaveTextContent(MANAGE_NOT_CONFIGURED);
    expect(MANAGE_NOT_CONFIGURED).not.toMatch(/configured/);
    expect(screen.getByRole("link", { name: "Read the terms" })).toHaveAttribute("href", "/terms");
    expect(screen.queryByRole("button", { name: "Manage subscription" })).toBeNull();
    expect(screen.queryByRole("link", { name: "See plans" })).toBeNull();
  });

  it("billing on, Pro, provider page: the button goes to the provider's URL", async () => {
    const navigate = vi.fn();
    const requestManageUrl = vi.fn().mockResolvedValue("https://billing.example/portal/abc");
    render(
      <PlanStatus
        plan="pro"
        billingEnabled
        manageAvailable
        requestManageUrl={requestManageUrl}
        navigate={navigate}
      />,
    );
    const button = screen.getByRole("button", { name: "Manage subscription" });
    expect(button).toHaveAccessibleDescription(/cancel on the payment provider's page/);
    await act(async () => {
      fireEvent.click(button);
    });
    expect(requestManageUrl).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith("https://billing.example/portal/abc");
  });

  it("shows the server's message when the provider has no page for this account", async () => {
    const navigate = vi.fn();
    const requestManageUrl = vi
      .fn()
      .mockRejectedValue(new ApiError(503, "manage_not_configured", MANAGE_NOT_CONFIGURED));
    render(
      <PlanStatus
        plan="pro"
        billingEnabled
        manageAvailable
        requestManageUrl={requestManageUrl}
        navigate={navigate}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Manage subscription" }));
    });
    expect(navigate).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent(MANAGE_NOT_CONFIGURED);
    expect(screen.getByRole("button", { name: "Manage subscription" })).toBeEnabled();
  });
});
