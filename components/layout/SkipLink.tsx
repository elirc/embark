/**
 * First focusable element on every page; jumps past the header to <main id="main">.
 *
 * While unfocused it sits off-screen as well as visually hidden: the link lives outside every
 * landmark, and axe's `region` rule only exempts a skip link it can see is off-screen
 * (milestone 12).
 */
export function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only not-focus:-left-[200vw] rounded-control bg-accent px-4 py-2 font-medium text-on-accent focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60]"
    >
      Skip to content
    </a>
  );
}
