/**
 * First focusable element on every page; jumps past the header to <main id="main">.
 *
 * While unfocused it sits off-screen as well as visually hidden: the link lives outside every
 * landmark, and axe's `region` rule only exempts a skip link it can see is off-screen
 * (milestone 12).
 *
 * The padding is set with `focus:` after `focus:not-sr-only`, which resets padding to 0 (a plain
 * `px-4 py-2` would lose to it). Focused, the pill is taller than the header's wordmark and has a
 * shadow, so it covers the wordmark instead of half-overlapping it.
 */
export function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only not-focus:-left-[200vw] rounded-control bg-accent font-medium text-on-accent focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:px-4 focus:py-2.5 focus:shadow-lg"
    >
      Skip to content
    </a>
  );
}
