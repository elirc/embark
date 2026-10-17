/**
 * The highlighted item of a dropdown menu (Radix sets `data-highlighted` for both the keyboard
 * and the pointer). The items drop the global focus outline, so the highlight is the focus
 * indicator: a fill alone was about 1.1:1 against the menu, the inset ring in the focus colour
 * meets 3:1 (WCAG 2.4.7, 1.4.11) in both themes.
 */
export const MENU_ITEM_HIGHLIGHT =
  "data-[highlighted]:bg-background data-[highlighted]:ring-2 data-[highlighted]:ring-focus data-[highlighted]:ring-inset";
