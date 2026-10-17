/**
 * Follow-up pass: the pricing FAQ and the terms told Pro learners to "contact us" with no way to
 * do so. `HOIST_CONTACT_EMAIL` turns that into a mailto link; without it the copy points at the
 * export and deletion tools in Settings instead.
 */
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { contactEmail, SETTINGS_DATA_HREF } from "@/lib/contact";

vi.mock("@/lib/access/server", () => ({ billingEnabled: async () => false }));

describe("contactEmail", () => {
  it("is null when unset, blank or not a plain address", () => {
    expect(contactEmail({})).toBeNull();
    expect(contactEmail({ HOIST_CONTACT_EMAIL: "" })).toBeNull();
    expect(contactEmail({ HOIST_CONTACT_EMAIL: "   " })).toBeNull();
    expect(contactEmail({ HOIST_CONTACT_EMAIL: "help" })).toBeNull();
    expect(contactEmail({ HOIST_CONTACT_EMAIL: "help@localhost" })).toBeNull();
    expect(contactEmail({ HOIST_CONTACT_EMAIL: "a b@example.com" })).toBeNull();
    expect(contactEmail({ HOIST_CONTACT_EMAIL: "<help@example.com>" })).toBeNull();
    expect(contactEmail({ HOIST_CONTACT_EMAIL: "help@example.com?subject=x y" })).toBeNull();
  });

  it("returns the trimmed address when it is one", () => {
    expect(contactEmail({ HOIST_CONTACT_EMAIL: " help@hoist.example " })).toBe(
      "help@hoist.example",
    );
  });
});

async function renderPage(path: "pricing" | "terms") {
  vi.resetModules();
  const mod =
    path === "pricing" ? await import("@/app/pricing/page") : await import("@/app/terms/page");
  render(await mod.default());
}

describe("cancelling copy on the pricing and terms pages", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("with HOIST_CONTACT_EMAIL: a mailto link in the FAQ and in the terms", async () => {
    vi.stubEnv("HOIST_CONTACT_EMAIL", "help@hoist.example");
    await renderPage("pricing");
    const faq = screen.getByText("How do I cancel?").nextElementSibling as HTMLElement;
    expect(faq.querySelector("a[href='mailto:help@hoist.example']")).toHaveTextContent(
      "help@hoist.example",
    );
    expect(faq).not.toHaveTextContent(/contact us/i);
    expect(faq).not.toHaveTextContent("delete your account");

    await renderPage("terms");
    const terms = screen.getByTestId("terms-cancel");
    expect(terms.querySelector("a[href='mailto:help@hoist.example']")).not.toBeNull();
    expect(terms).toHaveTextContent(
      "You can cancel at any time from the Plan section of Settings (Manage subscription), or by emailing help@hoist.example if that option is not yet available. Pro then stays on",
    );
  });

  it("without it: no dead 'contact us', the Settings tools instead", async () => {
    vi.stubEnv("HOIST_CONTACT_EMAIL", "");
    await renderPage("pricing");
    const faq = screen.getByText("How do I cancel?").nextElementSibling as HTMLElement;
    expect(faq.querySelector("a[href^='mailto:']")).toBeNull();
    expect(faq).not.toHaveTextContent(/contact us/i);
    expect(faq).toHaveTextContent("export your data, then delete your account");
    expect(faq.querySelector(`a[href='${SETTINGS_DATA_HREF}']`)).toHaveTextContent("Settings");

    await renderPage("terms");
    const terms = screen.getByTestId("terms-cancel");
    expect(terms.querySelector("a[href^='mailto:']")).toBeNull();
    expect(terms).not.toHaveTextContent(/contact/i);
    expect(terms).toHaveTextContent(
      "You can cancel at any time from the Plan section of Settings (Manage subscription). Pro then stays on",
    );
    expect(terms.querySelector(`a[href='${SETTINGS_DATA_HREF}']`)).not.toBeNull();
  });
});
