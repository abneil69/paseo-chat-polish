import { Platform } from "react-native";
import { watchDom, within, type DomElement, type WebDocument } from "./dom";

declare const document: WebDocument;

const ROOT_ATTR = "data-cp-rainbow-folders";
const ROW_ATTR = "data-cp-rainbow";
const PROJECT_PREFIX = "sidebar-project-row-";
const PROJECT_SELECTOR = `[data-testid^="${PROJECT_PREFIX}"]`;

/** Twelve distinct, balanced hues for sidebar workspace project folder headers (light and dark mixed via color-mix). */
export const RAINBOW_PALETTE = [
  "#f43f5e", // rose
  "#f97316", // orange
  "#eab308", // amber
  "#84cc16", // lime
  "#10b981", // emerald
  "#14b8a6", // teal
  "#06b6d4", // cyan
  "#3b82f6", // blue
  "#6366f1", // indigo
  "#8b5cf6", // violet
  "#a855f7", // purple
  "#ec4899", // pink
] as const;

/** Deterministic FNV-1a hash mapping a project key to a stable palette index (0..PALETTE.length-1). */
export function rainbowIndex(key: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % RAINBOW_PALETTE.length;
}

const PALETTE_RULES = RAINBOW_PALETTE.map((hex, i) => `[${ROW_ATTR}="${i}"] { --cp-rf: ${hex}; }`).join("\n");

const RAINBOW_CSS = `
${PALETTE_RULES}
:root[${ROOT_ATTR}="on"] [${ROW_ATTR}] {
  background-color: color-mix(in srgb, var(--cp-rf) 15%, var(--colors-surface-sidebar, transparent)) !important;
  transition: background-color 120ms ease-out;
}
:root[${ROOT_ATTR}="on"] [${ROW_ATTR}]:hover {
  background-color: color-mix(in srgb, var(--cp-rf) 23%, var(--colors-surface-sidebar, transparent)) !important;
}
:root[${ROOT_ATTR}="on"]:is(.light, .pluginLight) [${ROW_ATTR}] {
  background-color: color-mix(in srgb, var(--cp-rf) 13%, var(--colors-surface-sidebar, transparent)) !important;
}
:root[${ROOT_ATTR}="on"]:is(.light, .pluginLight) [${ROW_ATTR}]:hover {
  background-color: color-mix(in srgb, var(--cp-rf) 20%, var(--colors-surface-sidebar, transparent)) !important;
}
@media (prefers-reduced-motion: reduce) {
  :root[${ROOT_ATTR}="on"] [${ROW_ATTR}] { transition: none; }
}
`;

function tagRows(roots: DomElement[]) {
  for (const row of within(roots, PROJECT_SELECTOR)) {
    const testId = row.getAttribute("data-testid");
    if (!testId || !testId.startsWith(PROJECT_PREFIX)) continue;
    const key = testId.slice(PROJECT_PREFIX.length);
    if (!key) continue;
    const idx = String(rainbowIndex(key));
    if (row.getAttribute(ROW_ATTR) !== idx) row.setAttribute(ROW_ATTR, idx);
  }
}

/**
 * Colors each sidebar workspace project folder header row (`data-testid="sidebar-project-row-*"`) with a deterministic
 * pastel/dark tint derived from its project key. Independent of `nativeStyle`. Returns cleanup.
 */
export function rainbowFolders(on: () => boolean, subscribe: (listener: () => void) => () => void) {
  if (Platform.OS !== "web" || typeof document === "undefined") return () => {};
  const style = document.createElement("style");
  style.textContent = RAINBOW_CSS;
  document.head.appendChild(style);

  const sync = () => {
    if (on()) {
      if (document.documentElement.getAttribute(ROOT_ATTR) !== "on") {
        document.documentElement.setAttribute(ROOT_ATTR, "on");
      }
      tagRows([document.body as DomElement]);
    } else {
      document.documentElement.removeAttribute(ROOT_ATTR);
    }
  };

  sync();
  const unsubscribe = subscribe(sync);
  return watchDom(
    {
      added: (roots) => {
        if (on()) tagRows(roots);
      },
    },
    () => {
      unsubscribe();
      document.documentElement.removeAttribute(ROOT_ATTR);
      for (const el of Array.from(document.querySelectorAll(`[${ROW_ATTR}]`))) {
        el.removeAttribute(ROW_ATTR);
      }
      style.remove();
    },
  );
}
