/**
 * The one style for secondary text links ("Forgot your password?", "Log in", "terms"): body
 * colour, medium weight, underlined, the underline turning accent on hover.
 */
export const TEXT_LINK =
  "font-medium text-foreground underline underline-offset-4 hover:decoration-accent";

/** A text link on its own line or beside a button: the same look with a 24 px tall target. */
export const STANDALONE_TEXT_LINK = `${TEXT_LINK} inline-flex min-h-6 items-center rounded-control`;
