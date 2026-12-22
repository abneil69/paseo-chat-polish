import { defineRpc, defineSettings, type PluginThemeContribution } from "@getpaseo/plugin";
import { z } from "zod";

export interface Preset {
  id: string;
  name: string;
  appearance: "light" | "dark";
  colors: Record<Token, string>;
  /** Desktop sidebar color the plugin paints itself; Paseo's dark themes reuse the background. */
  sidebar?: string;
  /** Highlight theme that suits the palette. */
  syntax: string;
}

/** The first preset is the default: One Dark Pro Darker - Mariana (myaaghubi.onedarkpro-mariana-vscode), mapped to Paseo's color roles. */
export const PRESETS: Preset[] = [
  {
    id: "one-dark-darker-mariana",
    name: "One Dark Darker Mariana",
    appearance: "dark",
    colors: {
      background: "#23272e", // editor.background of the Darker variant
      foreground: "#abb2bf",
      raised: "#2c313a",
      control: "#323842",
      border: "#3e4452",
      accent: "#6699cc",
      mutedForeground: "#959aa1", // Mariana comment #ffffff70 is 3.8:1 here, lifted to pass AA
      ring: "#84868a", // Mariana comment #ffffff70 as rendered on the Darker background
    },
    sidebar: "#1e2227", // sideBar.background
    syntax: "one-dark-darker-mariana",
  },
  {
    // Ink on ivory with one burnt-orange accent, after HEX's AgentMail work (hex.inc/work/agentmail); the accent is darkened from
    // their #ff6600 to keep 3:1 on the background.
    id: "ivory",
    name: "Ivory",
    appearance: "light",
    colors: {
      background: "#efeee9",
      foreground: "#151314",
      raised: "#f8f7f3",
      control: "#e4e2db",
      border: "#d6d3ca",
      accent: "#e85d04",
      mutedForeground: "#5c5850",
      ring: "#8c887f",
    },
    sidebar: "#e5e4de",
    syntax: "github-light",
  },
  {
    // Ivory a shade darker: cream paper and ink from HEX's AgentMail poster; the accent is darkened from #ff6600 to keep 3:1 on the background.
    id: "parchment",
    name: "Parchment",
    appearance: "light",
    colors: {
      background: "#dedbd1",
      foreground: "#141113",
      raised: "#e8e6df",
      control: "#d2cfc4",
      border: "#c4c0b4",
      accent: "#c84b00",
      mutedForeground: "#524e47",
      ring: "#77736a",
    },
    sidebar: "#d5d2c7",
    syntax: "github-light",
  },
  {
    // Apple's own light palette (apple.com and the system apps): white canvas, #f5f5f7 panels, #1d1d1f ink rather than black, #6e6e73
    // secondary text and the system blue, so the window sits with Finder, Notes and Safari. The sidebar is the grouped background.
    id: "macos",
    name: "macOS",
    appearance: "light",
    colors: {
      background: "#ffffff",
      foreground: "#1d1d1f",
      raised: "#f5f5f7",
      control: "#ececf0",
      border: "#e5e5ea", // systemGray5; #d2d2d7 read heavy
      accent: "#0071e3",
      mutedForeground: "#6e6e73",
      ring: "#a1a1a6",
    },
    sidebar: "#f2f2f7",
    syntax: "github-light",
  },
  {
    // T3 Code's Iris (pingdotgg/t3code packages/shared/src/themePalettes.ts, oklch converted to hex): violet-tinted greys, plum ink.
    // Its placeholder matches its muted text; ring is lighter so Paseo's faint text and placeholders stay a step below muted.
    // T3's magenta send button (#a82c87) is left out: Paseo has one accent.
    id: "iris",
    name: "Iris",
    appearance: "light",
    colors: {
      background: "#f8f7f9", // canvas
      foreground: "#241523", // text
      raised: "#f0eff2", // surfaceRaised
      control: "#edeaf4", // secondary
      border: "#d6d1de", // border
      accent: "#7253b9", // accent
      mutedForeground: "#726874", // mutedForeground
      ring: "#9d94a0",
    },
    sidebar: "#edeaf4", // sidebar
    syntax: "github-light",
  },
  {
    // Zed's Delta: the app's own light theme as zed.dev embeds it (data-app-theme="delta"), warm green-tinted greys.
    // Its accent (#5c78e2) gives white text 4.0:1, so the same hue a step darker is used.
    id: "delta",
    name: "Delta",
    appearance: "light",
    colors: {
      background: "#f7f7f4", // editor background
      foreground: "#242529", // text
      raised: "#f0f1ee", // surface background
      control: "#e7e8e5", // window background
      border: "#ced1cb", // border
      accent: "#5068c8",
      mutedForeground: "#58585a", // text muted
      ring: "#7e8086", // text placeholder
    },
    sidebar: "#ecedea", // panel background
    syntax: "github-light",
  },
  {
    id: "dusk",
    name: "Dusk",
    appearance: "dark",
    colors: {
      background: "#1b1a26",
      foreground: "#e4e0f0",
      raised: "#252335",
      control: "#2e2b40",
      border: "#3a3650",
      accent: "#c792ea",
      mutedForeground: "#9a94b0",
      ring: "#6e6a85",
    },
    syntax: "tokyo-night",
  },
];

export const TOKENS = ["background", "foreground", "raised", "control", "border", "accent", "mutedForeground", "ring"] as const;
export type Token = (typeof TOKENS)[number];

/** Optional Paseo 0.16+ color overrides; empty string lets Paseo derive them from the base palette. */
export const OVERRIDE_TOKENS = ["sidebar", "sidebarHover", "sidebarSelected", "surface3", "surface4", "foregroundExtraMuted"] as const;
export type OverrideToken = (typeof OVERRIDE_TOKENS)[number];

/** Plugin-only optional colors painted via Chat Polish CSS & views (never forwarded to Paseo's strict `addTheme` schema). */
export const PLUGIN_COLOR_TOKENS = ["inlineCode", "statusDanger", "statusSuccess"] as const;
export type PluginColorToken = (typeof PLUGIN_COLOR_TOKENS)[number];

/** Paseo's built-in status colors per appearance (from Paseo's `styles/theme.ts`). */
export const PASEO_STATUS_COLORS = {
  dark: { statusSuccess: "#6cb17b", statusWarning: "#c09664", statusDanger: "#d8847b" },
  light: { statusSuccess: "#3e704a", statusWarning: "#7b5d39", statusDanger: "#9d433b" },
} as const;

export type AnyToken = Token | OverrideToken | PluginColorToken;

/** What Paseo paints with each color. */
export const TOKEN_ROLES: Record<AnyToken, string> = {
  background: "App canvas",
  foreground: "Primary text",
  raised: "Cards, hovered rows",
  control: "Inputs, chips",
  border: "Dividers, outlines",
  accent: "Highlights",
  mutedForeground: "Secondary text",
  ring: "Focus outline, terminal bright black",
  sidebar: "Sidebar background",
  sidebarHover: "Hovered sidebar row",
  sidebarSelected: "Selected sidebar row",
  surface3: "Message bubbles, chips, secondary fills",
  surface4: "Tracks and stronger neutral fills",
  foregroundExtraMuted: "Tertiary text, sidebar timestamps",
  inlineCode: "Inline code text",
  statusDanger: "Failed steps, errors, diff deletions",
  statusSuccess: "Succeeded steps icon, completed tasks, diff additions",
};

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const optionalHex = hex.or(z.literal(""));
const mariana = PRESETS[0]!;

const colorsSchema = z.object(Object.fromEntries(TOKENS.map((t) => [t, hex])) as Record<Token, typeof hex>);

const overrideDefaults = {
  sidebar: optionalHex.default(""),
  sidebarHover: optionalHex.default(""),
  sidebarSelected: optionalHex.default(""),
  surface3: optionalHex.default(""),
  surface4: optionalHex.default(""),
  foregroundExtraMuted: optionalHex.default(""),
  inlineCode: optionalHex.default(""),
  statusDanger: optionalHex.default(""),
  statusSuccess: optionalHex.default(""),
};

export const themeEntrySchema = z.object({
  name: z.string().min(1),
  appearance: z.enum(["light", "dark"]),
  colors: colorsSchema,
  ...overrideDefaults,
  /** Highlight theme for code the plugin draws (commands, diffs, JSON); "plain" turns it off. */
  syntax: z.string().default("one-dark-darker-mariana"),
});
export type ThemeDraft = z.output<typeof themeEntrySchema>;

export const savedThemeSchema = themeEntrySchema.extend({
  id: z.string().min(1),
});
export type SavedTheme = z.output<typeof savedThemeSchema>;

export const themeSchema = z.object({
  name: z.string().min(1).default(mariana.name),
  appearance: z.enum(["light", "dark"]).default(mariana.appearance),
  colors: colorsSchema.default(mariana.colors),
  /** Empty: leave Paseo's sidebar alone. */
  sidebar: optionalHex.default(mariana.sidebar ?? ""),
  sidebarHover: optionalHex.default(""),
  sidebarSelected: optionalHex.default(""),
  surface3: optionalHex.default(""),
  surface4: optionalHex.default(""),
  foregroundExtraMuted: optionalHex.default(""),
  inlineCode: optionalHex.default(""),
  statusDanger: optionalHex.default(""),
  statusSuccess: optionalHex.default(""),
  /** Highlight theme for code the plugin draws (commands, diffs, JSON); "plain" turns it off. */
  syntax: z.string().default("one-dark-darker-mariana"),
  /** Selected custom theme id from `customThemes`; empty when using a preset or legacy single slot. */
  activeId: z.string().default(""),
  /** User-created custom themes, each registered with Paseo and shown as a tile in the dashboard. */
  customThemes: z.array(savedThemeSchema).default([]),
});
export type ThemeSettings = z.output<typeof themeSchema>;

/** The theme settings this plugin stores, edited from the dashboard. */
export const themeSettings = defineSettings({ id: "theme", scope: "host", version: 1, schema: themeSchema });

/** Lets the client entry fetch the saved theme before any screen mounts. */
export const getTheme = defineRpc({ name: "theme.get", input: z.object({}), output: themeSchema });

export const THEME_ID = "chat-polish";
export const THEME_CATALOG_PREFIX = "paseo-chat-polish/theme/";
export const catalogIdFor = (id: string) => `${THEME_CATALOG_PREFIX}${id}`;
/** Paseo's catalog id for the default slot: `<plugin id>/theme/<theme id>`, assuming the manifest's plugin id. */
export const THEME_CATALOG_ID = catalogIdFor(THEME_ID);

export const extractDraft = (t: ThemeDraft): ThemeDraft => ({
  name: t.name,
  appearance: t.appearance,
  colors: { ...t.colors },
  sidebar: t.sidebar,
  sidebarHover: t.sidebarHover,
  sidebarSelected: t.sidebarSelected,
  surface3: t.surface3,
  surface4: t.surface4,
  foregroundExtraMuted: t.foregroundExtraMuted,
  inlineCode: t.inlineCode,
  statusDanger: t.statusDanger,
  statusSuccess: t.statusSuccess,
  syntax: t.syntax,
});

export const presetToDraft = (p: Preset): ThemeDraft => ({
  name: p.name,
  appearance: p.appearance,
  colors: { ...p.colors },
  sidebar: p.sidebar ?? "",
  sidebarHover: "",
  sidebarSelected: "",
  surface3: "",
  surface4: "",
  foregroundExtraMuted: "",
  inlineCode: "",
  statusDanger: "",
  statusSuccess: "",
  syntax: p.syntax,
});

export const sameTheme = (a: ThemeDraft, b: ThemeDraft) =>
  a.appearance === b.appearance &&
  TOKENS.every((k) => a.colors[k].toLowerCase() === b.colors[k].toLowerCase()) &&
  OVERRIDE_TOKENS.every((k) => a[k].toLowerCase() === b[k].toLowerCase()) &&
  PLUGIN_COLOR_TOKENS.every((k) => a[k].toLowerCase() === b[k].toLowerCase()) &&
  a.syntax === b.syntax;

export const matchingPreset = (t: ThemeDraft) => PRESETS.find((p) => sameTheme(presetToDraft(p), t));

/**
 * Promotes a legacy single-slot custom theme (saved before `customThemes` existed) into `customThemes`
 * under `THEME_ID` so it appears as a card and keeps Paseo's existing `pluginThemeId` intact.
 */
export function normalizeThemeSettings(s: ThemeSettings): ThemeSettings {
  if (s.customThemes.length === 0) {
    const preset = matchingPreset(s);
    if (!preset || preset.name !== s.name) {
      const legacy: SavedTheme = { ...extractDraft(s), id: THEME_ID };
      return { ...s, activeId: THEME_ID, customThemes: [legacy] };
    }
  }
  if (s.activeId && !s.customThemes.some((c) => c.id === s.activeId)) {
    return { ...s, activeId: "" };
  }
  return s;
}

/** Paseo theme id that the currently active theme in `s` registers under. */
export function targetIdFor(s: ThemeSettings): string {
  if (s.activeId && s.customThemes.some((c) => c.id === s.activeId)) return s.activeId;
  if (!s.customThemes.some((c) => c.id === THEME_ID)) return THEME_ID;
  const preset = matchingPreset(s);
  if (preset && !s.customThemes.some((c) => c.id === preset.id)) return preset.id;
  return "preset";
}

/** All unique Paseo theme contributions to register for `s`. */
export function listContributions(s: ThemeSettings): Array<{ id: string; catalogId: string; theme: ThemeDraft }> {
  const normalized = normalizeThemeSettings(s);
  const out: Array<{ id: string; catalogId: string; theme: ThemeDraft }> = normalized.customThemes.map((ct) => ({
    id: ct.id,
    catalogId: catalogIdFor(ct.id),
    theme: extractDraft(ct),
  }));
  const seen = new Set(out.map((e) => e.id));
  const activeId = targetIdFor(normalized);
  if (!seen.has(activeId)) {
    out.push({ id: activeId, catalogId: catalogIdFor(activeId), theme: extractDraft(normalized) });
  }
  return out;
}

export function makeCustomId(existing: readonly { id: string }[]): string {
  const used = new Set(existing.map((e) => e.id));
  for (let i = 1; ; i++) {
    const candidate = `custom-${i}`;
    if (!used.has(candidate)) return candidate;
  }
}

export function nextCustomName(base: string, existing: readonly { name: string }[]): string {
  const used = new Set(existing.map((e) => e.name.trim().toLowerCase()));
  if (!used.has(base.trim().toLowerCase())) return base;
  for (let i = 2; ; i++) {
    const candidate = `${base} ${i}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
}

// Paseo 0.16 accepts `sidebar`, `sidebarHover`, `sidebarSelected`, `surface3`, `surface4`, and `foregroundExtraMuted`; empty values leave Paseo's derivation intact.
export const toContribution = (t: ThemeDraft, id = THEME_ID): PluginThemeContribution => {
  const overrides: Partial<Record<OverrideToken, string>> = {};
  for (const k of OVERRIDE_TOKENS) if (t[k]) overrides[k] = t[k];
  return {
    id,
    name: t.name.trim() || "Custom theme",
    appearance: t.appearance,
    colors: { ...t.colors, ...overrides },
  };
};

/** Matches the fill Paseo uses for the user's messages, including automatic theme colors. */
export const bubbleColor = (t: Pick<ThemeDraft, "appearance" | "surface3" | "colors">) => t.surface3 || deriveBubble(t.colors.background, t.colors.foreground, t.appearance);

export const isHex = (v: string) => hex.safeParse(v).success;

/**
 * Text color for an accent fill: Paseo uses the page color (`onPage`), which on a light theme's bright accent can sit near 3:1, so the
 * theme's text color or white is taken when it reads better. Dark themes keep the page color.
 */
export const onAccent = (accent: string, onPage: string, text: string) =>
  [text, "#ffffff"].reduce((best, c) => (contrast(c, accent) > contrast(best, accent) ? c : best), onPage);

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const channels = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const luminance = (h: string) => {
  const [r, g, b] = channels(h).map(toLinear);
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

/** WCAG contrast ratio between two #rrggbb colors. */
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

/**
 * Paseo's surface3 for a plugin theme (`deriveNeutralFills`, Paseo 0.20-0.21): the background stepped toward the text, in linear light,
 * until they read 1.8:1 (dark) or 1.27:1 (light), capped so text keeps 3.05:1 on it but never under 1.25:1.
 */
export function deriveBubble(background: string, foreground: string, appearance: "light" | "dark") {
  const ratio = Math.max(1.25, Math.min(appearance === "dark" ? 1.8 : 1.27, contrast(background, foreground) / 3.05));
  const from = luminance(background);
  const goal = luminance(foreground);
  if (from === goal) return background;
  const target = goal > from ? ratio * (from + 0.05) - 0.05 : (from + 0.05) / ratio - 0.05;
  const amount = Math.min(1, Math.max(0, (target - from) / (goal - from)));
  const fg = channels(foreground).map(toLinear);
  return `#${channels(background)
    .map(toLinear)
    .map((c, i) => {
      const l = c + (fg[i]! - c) * amount;
      const srgb = l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055;
      return Math.min(255, Math.max(0, Math.round(srgb * 255))).toString(16).padStart(2, "0");
    })
    .join("")}`;
}
