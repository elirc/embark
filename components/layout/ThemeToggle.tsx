"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useSyncExternalStore } from "react";
import { MENU_ITEM_HIGHLIGHT } from "@/components/ui/menu";
import {
  isThemePreference,
  readStoredTheme,
  setThemePreference,
  subscribeTheme,
  THEME_PREFERENCES,
  type ThemePreference,
} from "@/lib/theme/theme";

const LABELS: Record<ThemePreference, string> = {
  light: "Light",
  dark: "Dark",
  system: "Match system",
};

function ThemeIcon({ theme, marked = false }: { theme: ThemePreference; marked?: boolean }) {
  const common = {
    // In the button, all three icons render and CSS shows the stored preference's one.
    "data-theme-icon": marked ? theme : undefined,
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (theme === "light") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
    );
  }
  if (theme === "dark") {
    return (
      <svg {...common}>
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </svg>
  );
}

/** Light / dark / system menu. Persists to localStorage; the head script applies it on load. */
export function ThemeToggle() {
  // The server renders "system"; the client reads localStorage. The page itself is already
  // themed by the inline head script, and the icon follows its data-theme-pref attribute from the
  // first paint; only the label waits for hydration.
  const theme = useSyncExternalStore(subscribeTheme, readStoredTheme, () => "system" as const);

  const choose = (value: string) => {
    if (isThemePreference(value)) setThemePreference(value);
  };

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className="inline-flex h-10 w-10 items-center justify-center rounded-control text-foreground hover:bg-surface"
        aria-label={`Theme: ${LABELS[theme]}. Change theme`}
      >
        {THEME_PREFERENCES.map((value) => (
          <ThemeIcon key={value} theme={value} marked />
        ))}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-50 min-w-44 rounded-card border border-border bg-surface p-1 text-foreground shadow-lg"
        >
          <DropdownMenu.Label className="px-2 py-1 text-xs text-muted">Theme</DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={theme} onValueChange={choose}>
            {(Object.keys(LABELS) as ThemePreference[]).map((value) => (
              <DropdownMenu.RadioItem
                key={value}
                value={value}
                className={`flex cursor-pointer items-center gap-2 rounded-control px-2 py-2 text-sm outline-none select-none ${MENU_ITEM_HIGHLIGHT}`}
              >
                <ThemeIcon theme={value} />
                <span className="flex-1">{LABELS[value]}</span>
                <DropdownMenu.ItemIndicator aria-hidden>✓</DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
