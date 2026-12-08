// The Theme page: the editor beside a live preview, saving themes and switching Paseo's app theme to any of them.
import { useSettings, type PluginScreenProps } from "@getpaseo/plugin/client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { catalogIdFor, extractDraft, listContributions, makeCustomId, nextCustomName, normalizeThemeSettings, targetIdFor, THEME_CATALOG_PREFIX, themeSettings, type SavedTheme, type ThemeSettings } from "../../shared/theme";
import { useT } from "../i18n";
import { Icon } from "../icons";
import { currentPrefs, savePrefs, usePrefs } from "../prefs";
import { registerTheme } from "../theme-registry";
import { useStyles } from "../views";
import { canSetAppTheme, readHostAppearance, setAppTheme, setLetterSpacing, updateAppSettings } from "../web";
import { Button, Columns, TopBar } from "./controls";
import { PASEO_THEMES, paseoDraft } from "./paseo-themes";
import { Preview } from "./preview";
import { Editor, type Typography } from "./theme-editor";

export function ThemePage({ theme, layout }: Pick<PluginScreenProps, "theme" | "layout">) {
  const s = useStyles(theme);
  const c = theme.colors;
  const prefs = usePrefs();
  const t = useT();
  const settings = useSettings(themeSettings);
  const host = readHostAppearance();
  const hostTypo: Typography = { uiFont: host.uiFont ?? "", contentSize: host.contentSize, monoFont: host.monoFont ?? "", codeSize: host.codeSize, uiTracking: prefs.uiTracking, codeTracking: prefs.codeTracking };
  // The app theme in use: a Chat Polish catalog id (`paseo-chat-polish/theme/...`), a Paseo theme id, or "other".
  const appId = !canSetAppTheme
    ? "unknown"
    : host.pluginThemeId
      ? host.pluginThemeId.startsWith(THEME_CATALOG_PREFIX)
        ? host.pluginThemeId
        : "other"
      : (host.theme ?? "auto");

  const saved = useMemo(() => {
    if (settings.status !== "ready") return undefined;
    const normalized = normalizeThemeSettings(settings.values);
    // Align initial selection with whichever Chat Polish custom theme Paseo is currently using.
    if (host.pluginThemeId?.startsWith(THEME_CATALOG_PREFIX)) {
      const usedId = host.pluginThemeId.slice(THEME_CATALOG_PREFIX.length);
      const match = normalized.customThemes.find((ct) => ct.id === usedId);
      if (match && normalized.activeId !== match.id) {
        return { ...normalized, ...extractDraft(match), activeId: match.id };
      }
    }
    return normalized;
  }, [settings.status, settings.status === "ready" ? settings.values : undefined, host.pluginThemeId]);

  const [draft, setDraft] = useState<ThemeSettings | undefined>();
  const [typo, setTypo] = useState(hostTypo);
  // The saved letter spacing can land after the page opens (prefs load from the daemon), or change elsewhere: follow it unless edited.
  const savedTracking = useRef([hostTypo.uiTracking, hostTypo.codeTracking]);
  useEffect(() => {
    const [ui, code] = savedTracking.current;
    setTypo((current) => (current.uiTracking === ui && current.codeTracking === code ? { ...current, uiTracking: prefs.uiTracking, codeTracking: prefs.codeTracking } : current));
    savedTracking.current = [prefs.uiTracking, prefs.codeTracking];
  }, [prefs.uiTracking, prefs.codeTracking]);
  // The Paseo theme on show (read only); a Paseo theme in use starts out shown.
  const [view, setView] = useState<string | undefined>(PASEO_THEMES.some((pt) => pt.id === appId) ? appId : undefined);
  useEffect(() => {
    if (saved && !draft) setDraft(saved);
  }, [saved, draft]);

  const themeDirty = !!saved && !!draft && JSON.stringify(saved) !== JSON.stringify(draft);
  const trackingDirty = typo.uiTracking !== hostTypo.uiTracking || typo.codeTracking !== hostTypo.codeTracking;
  const fontsDirty = typo.uiFont !== hostTypo.uiFont || typo.contentSize !== hostTypo.contentSize || typo.monoFont !== hostTypo.monoFont || typo.codeSize !== hostTypo.codeSize;
  const typoDirty = fontsDirty || trackingDirty;
  // Letter spacing shows app-wide as it changes; leaving without applying puts the saved one back.
  useEffect(() => {
    setLetterSpacing(typo.uiTracking, typo.codeTracking);
    return () => setLetterSpacing(currentPrefs().uiTracking, currentPrefs().codeTracking);
  }, [typo.uiTracking, typo.codeTracking]);
  // Kept in the plugin's prefs, which apply at once; Paseo's settings (fonts and sizes) reload the app, so they go last.
  const saveTracking = () => (trackingDirty ? savePrefs({ ...currentPrefs(), uiTracking: typo.uiTracking, codeTracking: typo.codeTracking }) : Promise.resolve(true));
  const dirty = themeDirty || typoDirty;
  const selectedCatalogId = draft ? catalogIdFor(targetIdFor(draft)) : "";
  const active = !!selectedCatalogId && appId === selectedCatalogId;
  const paseo = PASEO_THEMES.find((pt) => pt.id === view);
  const shown = draft && paseo ? paseoDraft(paseo, draft.syntax) : draft;
  const fonts = { uiFontFamily: typo.uiFont, contentFontSize: typo.contentSize, monoFontFamily: typo.monoFont, codeFontSize: typo.codeSize };

  // Saves the theme list and writes fonts (and `app` settings) into Paseo's settings, which reloads the app when needed.
  const apply = async (useAsAppTheme = false) => {
    if (!draft || settings.status !== "ready") return;
    const normalized = normalizeThemeSettings(draft);
    const nextCatalogId = catalogIdFor(targetIdFor(normalized));
    if (themeDirty || JSON.stringify(normalized) !== JSON.stringify(settings.values)) {
      if (!(await settings.save(normalized, settings.revision))) return;
      setDraft(normalized);
      registerTheme(normalized);
    }
    if (!(await saveTracking())) return;
    const typoPatch = fontsDirty ? fonts : {};
    const deletedActivePluginTheme =
      canSetAppTheme &&
      !!host.pluginThemeId?.startsWith(THEME_CATALOG_PREFIX) &&
      !listContributions(normalized).some((entry) => entry.catalogId === host.pluginThemeId);
    if (useAsAppTheme || deletedActivePluginTheme) setAppTheme(nextCatalogId, typoPatch);
    else if (fontsDirty) updateAppSettings(typoPatch);
  };
  const reset = () => {
    if (saved) setDraft(saved);
    setTypo(hostTypo);
  };

  let body: ReactNode;
  if (settings.status === "invalid" || settings.status === "error") {
    body = (
      <View style={{ padding: 28, gap: 12 }}>
        <Text style={[s.verb, { color: c.statusDanger }]}>{t("theme.error.load")}</Text>
        <Button theme={theme} label={t("theme.restore")} icon="RotateCcw" onPress={() => void settings.reset()} />
      </View>
    );
  } else if (!draft || !shown) {
    body = <Text style={[s.small, { padding: 28 }]}>{t("theme.loading")}</Text>;
  } else {
    body = (
      <Columns
        theme={theme}
        layout={layout}
        editor={<Editor theme={theme} draft={draft} shown={shown} view={view} appId={appId} saved={saved} typo={typo} setDraft={(next) => setDraft((prev) => (typeof next === "function" ? (prev ? next(prev) : prev) : next))} setView={setView} setTypo={setTypo} />}
        preview={<Preview theme={theme} draft={shown} prefs={prefs} layout={layout} theming={canSetAppTheme ? typo : undefined} showThemeChrome />}
      />
    );
  }

  const subtitle = paseo
    ? t("theme.subtitle.paseo", { name: paseo.name })
    : active
      ? t("theme.subtitle.active")
      : canSetAppTheme
        ? t("theme.subtitle.useAsApp")
        : t("theme.subtitle.pickInSettings", { name: draft?.name ?? saved?.name ?? t("theme.customTheme") });
  return (
    <>
      <TopBar theme={theme} layout={layout} title={t("theme.title")} subtitle={subtitle + (settings.saveError ? t("theme.saveFailed", { error: String(settings.saveError) }) : "")}>
        {paseo && shown ? (
          <>
            {dirty ? <Button theme={theme} label={t("theme.reset")} icon="RotateCcw" onPress={reset} /> : null}
            {dirty && appId === paseo.id ? <Button theme={theme} label={settings.saving ? t("theme.applying") : t("theme.apply")} icon="Check" primary disabled={settings.saving} onPress={() => void apply()} /> : null}
            {appId === paseo.id ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Icon name="Check" size={14} color={c.foregroundMuted} />
                <Text style={[s.small, { fontSize: 13 }]}>{t("theme.inUse")}</Text>
              </View>
            ) : !canSetAppTheme ? null : (
              <Button theme={theme} label={t("theme.use", { name: paseo.name })} icon="Paintbrush" primary onPress={() => void saveTracking().then(() => updateAppSettings({ theme: paseo.id, ...(fontsDirty ? fonts : null) }))} />
            )}
            <Button
              theme={theme}
              label={t("theme.customizeCopy")}
              icon="Copy"
              primary={appId === paseo.id && !dirty}
              disabled={!draft}
              onPress={() => {
                if (!draft) return;
                const id = makeCustomId(draft.customThemes);
                const name = nextCustomName(t("theme.copySuffix", { name: paseo.name }), draft.customThemes);
                const created: SavedTheme = { ...extractDraft(shown), id, name };
                setDraft({ ...draft, ...extractDraft(created), activeId: id, customThemes: [...draft.customThemes, created] });
                setView(undefined);
              }}
            />
          </>
        ) : (
          <>
            <Button theme={theme} label={t("theme.reset")} icon="RotateCcw" disabled={!dirty} onPress={reset} />
            {active || !canSetAppTheme ? (
              <Button theme={theme} label={settings.saving ? t("theme.applying") : t("theme.applyTheme")} icon="Check" primary disabled={!dirty || settings.saving} onPress={() => void apply()} />
            ) : (
              <>
                {dirty ? <Button theme={theme} label={settings.saving ? t("theme.applying") : t("theme.save")} icon="Check" disabled={settings.saving} onPress={() => void apply(false)} /> : null}
                <Button theme={theme} label={t("theme.useAsAppTheme")} icon="Paintbrush" primary disabled={settings.saving || !draft} onPress={() => void apply(true)} />
              </>
            )}
          </>
        )}
      </TopBar>
      {body}
    </>
  );
}
