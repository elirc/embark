"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { applyTheme, readStoredTheme, THEME_INIT_SCRIPT } from "@/lib/theme/theme";

const subscribeNothing = () => () => {};

/**
 * The theme's inline <head> script (no flash of the wrong theme before first paint).
 *
 * The server and hydration render the <script>, so it runs before the page paints. React never
 * runs a script it creates on the client and warns about one, which happened when the root
 * layout was rendered again in the browser (a missing certificate's not-found page): React then
 * also resets <html>'s attributes, dropping the theme. So outside hydration this renders nothing
 * and applies the stored theme itself.
 */
export function ThemeScript() {
  const fromServer = useSyncExternalStore(
    subscribeNothing,
    () => false,
    () => true,
  );
  useLayoutEffect(() => {
    applyTheme(readStoredTheme());
  }, []);
  return fromServer ? <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} /> : null;
}
