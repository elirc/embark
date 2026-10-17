/**
 * Theme preference: "light", "dark" or "system" (follow the OS, the default).
 *
 * The stored value lives in localStorage under THEME_STORAGE_KEY. The root layout inlines
 * THEME_INIT_SCRIPT in <head> so the right theme applies before first paint (no flash).
 * "system" removes the data-theme attribute and lets the CSS media query decide.
 *
 * `data-theme-pref` on <html> always names the preference ("system" included), so CSS can show
 * the matching icon in the theme menu's button before React hydrates (app/globals.css).
 */
export const THEME_STORAGE_KEY = "hoist-theme";
export const THEME_PREFERENCES = ["light", "dark", "system"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === "string" && (THEME_PREFERENCES as readonly string[]).includes(value);
}

/** Apply a preference to <html>. Safe to call before React hydrates. */
export function applyTheme(
  preference: ThemePreference,
  root: HTMLElement = document.documentElement,
): void {
  if (preference === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", preference);
  root.setAttribute("data-theme-pref", preference);
}

export function readStoredTheme(): ThemePreference {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemePreference(value) ? value : "system";
  } catch {
    return "system";
  }
}

export function storeTheme(preference: ThemePreference): void {
  try {
    if (preference === "system") window.localStorage.removeItem(THEME_STORAGE_KEY);
    else window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Storage can be unavailable (private mode, blocked site data). The theme still applies
    // for this page view.
  }
}

/** Inline, dependency-free version of readStoredTheme + applyTheme for <head>. */
export const THEME_INIT_SCRIPT = `(function(){var d=document.documentElement,p="system";try{var t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});if(t==="light"||t==="dark"){d.setAttribute("data-theme",t);p=t}}catch(e){}d.setAttribute("data-theme-pref",p)})();`;

// A tiny external store so components can read the preference with useSyncExternalStore.
const listeners = new Set<() => void>();

export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY) {
      applyTheme(readStoredTheme());
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Store, apply and broadcast a new preference. */
export function setThemePreference(preference: ThemePreference): void {
  storeTheme(preference);
  applyTheme(preference);
  for (const listener of listeners) listener();
}
