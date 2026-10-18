/**
 * The address learners can write to about their plan (`HOIST_CONTACT_EMAIL`). Optional: without
 * it, the pricing FAQ and the terms point at the export and deletion tools in Settings instead of
 * a "contact us" that has nowhere to go. Read when a page renders, so for the static pricing and
 * terms pages it is the value at build time.
 */
type Env = Record<string, string | undefined>;

/**
 * A plain address: letters, digits and `.`, `_`, `+`, `-` before the `@`, dot-separated labels
 * after it. Deliberately narrower than RFC 5322 so nothing can reach the `mailto:` href that a
 * mail client would read as more than an address (`?cc=`, `&body=`, `%0A`, `#`, `,`).
 */
const ADDRESS = /^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;

/** The configured contact address, or null when it is unset or not a plain email address. */
export function contactEmail(env: Env = process.env): string | null {
  const value = env.HOIST_CONTACT_EMAIL?.trim();
  return value && ADDRESS.test(value) ? value : null;
}

/** Where Settings keeps the export and the account deletion tools. */
export const SETTINGS_DATA_HREF = "/settings#settings-data";
