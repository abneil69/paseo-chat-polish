import type { PluginCleanup } from "@getpaseo/plugin";
import type { PluginClientContext } from "@getpaseo/plugin/client";
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";
import { extractDraft, listContributions, normalizeThemeSettings, toContribution, type ThemeDraft, type ThemeSettings } from "../shared/theme";
import { readHostAppearance } from "./web";

// All contributed themes (saved custom themes + active preset slot) are re-registered whenever the dashboard saves.
let client: PluginClientContext | undefined;
let removers: PluginCleanup[] = [];
let current: ThemeDraft | undefined;
const byCatalogId = new Map<string, ThemeDraft>();
const listeners = new Set<() => void>();

/** Looks up any registered Chat Polish theme by its Paseo catalog id (`paseo-chat-polish/theme/<id>`). */
export const themeByCatalogId = (catalogId: string | undefined) => (catalogId ? byCatalogId.get(catalogId) : undefined);

/** The active Chat Polish theme (matching Paseo's selected plugin theme when known), for code highlighting. */
export const currentTheme = () => themeByCatalogId(readHostAppearance().pluginThemeId) ?? current;

/** Only returns the Chat Polish theme when one of this plugin's themes is actively selected in Paseo (web/desktop), or saved on native. */
export const activePluginTheme = () => (Platform.OS === "web" ? themeByCatalogId(readHostAppearance().pluginThemeId) : current);

/** Calls `l` whenever themes are registered; returns unsubscribe. */
export const subscribeTheme = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));

export function useCurrentTheme() {
  return useSyncExternalStore(subscribeTheme, currentTheme);
}

export function useActivePluginTheme() {
  return useSyncExternalStore(subscribeTheme, activePluginTheme);
}

export function registerTheme(settings: ThemeSettings) {
  if (!client) return;
  const normalized = normalizeThemeSettings(settings);
  const contributions = listContributions(normalized);
  for (const r of removers) void r();
  removers = [];
  byCatalogId.clear();
  for (const entry of contributions) {
    byCatalogId.set(entry.catalogId, entry.theme);
    removers.push(client.addTheme(toContribution(entry.theme, entry.id)));
  }
  current = extractDraft(normalized);
  listeners.forEach((l) => l());
}

export function bindThemeRegistry(c: PluginClientContext) {
  client = c;
  return () => {
    for (const r of removers) void r();
    removers = [];
    byCatalogId.clear();
    client = current = undefined;
  };
}
