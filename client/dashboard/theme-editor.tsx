// The Theme page's editor: theme tiles, colors with contrast checks, typography and the syntax theme.
import type { PluginTheme } from "@getpaseo/plugin";
import { TextInput } from "@getpaseo/plugin/client/ui";
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { MessageKey } from "../../shared/i18n";
import { bubbleColor, contrast, extractDraft, isHex, makeCustomId, matchingPreset, nextCustomName, OVERRIDE_TOKENS, PASEO_STATUS_COLORS, PLUGIN_COLOR_TOKENS, PRESETS, presetToDraft, THEME_CATALOG_PREFIX, type AnyToken, type OverrideToken, type PluginColorToken, type SavedTheme, type ThemeDraft, type ThemeSettings, type Token } from "../../shared/theme";
import { PLAIN_SYNTAX, SYNTAX_THEMES } from "../highlight";
import { useT } from "../i18n";
import { Icon } from "../icons";
import { alpha, ruleColor, PMONO, useStyles } from "../views";
import { canPickColor, canSetAppTheme, closeColorPicker, DEFAULTS, openColorPicker, PASEO_FONT_STACKS } from "../web";
import { Grid, Notice, SectionHead, Segmented, SQUIRCLE_CARD } from "./controls";
import { PASEO_DARK, PASEO_LIGHT, PASEO_THEMES, type PaseoTheme } from "./paseo-themes";

/** Fonts and sizes as Paseo's Settings → Appearance keeps them (empty fonts are the system default), and the plugin's letter spacing
 * (hundredths of an em, kept in its prefs). */
export interface Typography {
  uiFont: string;
  contentSize: number;
  monoFont: string;
  codeSize: number;
  uiTracking: number;
  codeTracking: number;
}

type OptionalToken = OverrideToken | PluginColorToken;

const isOptionalToken = (k: AnyToken): k is OptionalToken =>
  (OVERRIDE_TOKENS as readonly string[]).includes(k) || (PLUGIN_COLOR_TOKENS as readonly string[]).includes(k);

const tokenValue = (d: ThemeDraft, k: AnyToken) => (isOptionalToken(k) ? d[k] : d.colors[k]);

const fallbackColor = (d: ThemeDraft, k: OptionalToken) => {
  switch (k) {
    case "sidebar":
      return d.appearance === "light" ? d.colors.control : d.colors.background;
    case "sidebarHover":
      return d.colors.raised;
    case "surface3":
      return bubbleColor(d);
    case "sidebarSelected":
    case "surface4":
      return d.colors.control;
    case "foregroundExtraMuted":
      return d.colors.mutedForeground;
    case "inlineCode":
      return d.colors.foreground;
    case "statusDanger":
      return PASEO_STATUS_COLORS[d.appearance].statusDanger;
    case "statusSuccess":
      return PASEO_STATUS_COLORS[d.appearance].statusSuccess;
  }
};

/** A theme: "Aa" and an accent dot on its background (two halves for System), the name under it, a check when it is the app theme. */
function ThemeTile({ theme, name, halves, selected, active, onPress }: { theme: PluginTheme; name: string; halves: Array<[string, string, string]>; selected: boolean; active: boolean; onPress(): void }) {
  const s = useStyles(theme);
  const c = theme.colors;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{ selected }}
      onPress={onPress}
      {...SQUIRCLE_CARD}
      style={{ flex: 1, borderRadius: 8, overflow: "hidden", backgroundColor: c.surface1, borderWidth: selected ? 1.5 : StyleSheet.hairlineWidth, borderColor: selected ? c.accent : ruleColor(c) }}
    >
      <View style={{ flexDirection: "row", height: 42 }}>
        {halves.map(([bg, fg, accent], i) => (
          <View key={i} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, backgroundColor: bg }}>
            <Text style={[s.verb, { fontSize: 13, color: fg }]}>Aa</Text>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: accent }} />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingVertical: 7 }}>
        <Text style={[s.small, { flex: 1, fontSize: 12, color: selected ? c.foreground : c.foregroundMuted }]} numberOfLines={1}>
          {name}
        </Text>
        {active ? <Icon name="Check" size={12} color={c.accent} /> : null}
      </View>
    </Pressable>
  );
}

/** Height shared by the typography inputs, steppers and sample boxes so their rows line up; the size column has a fixed width so both font inputs match. */
const FIELD = 34;

const STEPPER = 104;

const input = (s: ReturnType<typeof useStyles>, c: PluginTheme["colors"]) => ({ ...s.target, color: c.foreground, backgroundColor: c.surface0, borderWidth: StyleSheet.hairlineWidth, borderColor: ruleColor(c), borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 });

/** − and + by `step`, or a number typed in the middle (kept to `decimals` places and the range once it loses focus or Enter is pressed). */
function Stepper({ theme, value, label, onChange, min = 8, max = 32, step: by = 1, decimals = 0, format = String }: { theme: PluginTheme; value: number; label: string; onChange(v: number): void; min?: number; max?: number; step?: number; decimals?: number; format?(v: number): string }) {
  const s = useStyles(theme);
  const c = theme.colors;
  const t = useT();
  // What's typed, while the field has focus.
  const [typed, setTyped] = useState<string | undefined>();
  const fit = (v: number) => Math.min(max, Math.max(min, Number(v.toFixed(decimals))));
  const commit = () => {
    const n = Number((typed ?? "").replace(",", ".").replace("%", "").trim());
    if (typed?.trim() && Number.isFinite(n)) onChange(fit(n));
    setTyped(undefined);
  };
  const step = (icon: string, sign: number) => (
    <Pressable accessibilityRole="button" accessibilityLabel={t(sign < 0 ? "themeEditor.decrease" : "themeEditor.increase", { label })} onPress={() => onChange(fit(value + sign * by))} style={{ width: 28, height: FIELD - 2, alignItems: "center", justifyContent: "center" }}>
      <Icon name={icon} size={13} color={c.foregroundMuted} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: "row", alignItems: "center", width: "100%", height: FIELD, borderRadius: 8, borderWidth: 1, borderColor: ruleColor(c), backgroundColor: c.surface0 }}>
      {step("Minus", -1)}
      <TextInput
        accessibilityLabel={label}
        value={typed ?? format(value)}
        onFocus={() => setTyped(String(value))}
        onChangeText={setTyped}
        onBlur={commit}
        onSubmitEditing={commit}
        selectTextOnFocus
        keyboardType="numbers-and-punctuation"
        style={[s.target, { flex: 1, minWidth: 0, height: FIELD - 2, padding: 0, borderWidth: 0, backgroundColor: "transparent", textAlign: "center", color: c.foreground, fontVariant: ["tabular-nums"] }, { outlineStyle: "none" } as object]}
      />
      {step("Plus", 1)}
    </View>
  );
}

/** Paseo's Settings → Appearance fonts and sizes, free text like Paseo's own (empty is the system default). The dot marks Paseo's size. */
function TypographySection({ theme, typo, setTypo }: { theme: PluginTheme; typo: Typography; setTypo(t: Typography): void }) {
  const s = useStyles(theme);
  const c = theme.colors;
  const t = useT();
  const field = (label: string, key: "uiFont" | "monoFont", mono: boolean) => (
    <View style={{ gap: 4 }}>
      <Text style={[s.small, { fontSize: 12 }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={typo[key]}
        onChangeText={(v) => setTypo({ ...typo, [key]: v })}
        placeholder={t("themeEditor.systemDefault")}
        placeholderTextColor={c.foregroundMuted}
        autoCapitalize="none"
        autoCorrect={false}
        {...(mono ? PMONO : null)}
        style={[input(s, c), mono ? s.code : null, { color: c.foreground, height: FIELD, paddingVertical: 0 }]}
      />
    </View>
  );
  // The size and spacing share a line under the font, each as wide as it may be up to a stepper's comfortable width.
  const cell = { flex: 1, minWidth: STEPPER, maxWidth: 200, gap: 4 } as const;
  const size = (label: string, key: "contentSize" | "codeSize") => (
    <View style={cell}>
      <Text style={[s.small, { fontSize: 12 }]} numberOfLines={1}>
        {label}
      </Text>
      <Stepper theme={theme} value={typo[key]} label={label} onChange={(v) => setTypo({ ...typo, [key]: v })} />
    </View>
  );
  // Hundredths of an em, shown as a percent of the font size.
  const tracking = (key: "uiTracking" | "codeTracking") => (
    <View style={cell}>
      <Text style={[s.small, { fontSize: 12 }]} numberOfLines={1}>
        {t("themeEditor.letterSpacing")}
      </Text>
      <Stepper theme={theme} value={typo[key]} label={t("themeEditor.letterSpacing")} min={-5} max={10} step={0.5} decimals={1} format={(v) => (v > 0 ? `+${v}%` : `${v}%`)} onChange={(v) => setTypo({ ...typo, [key]: v })} />
    </View>
  );
  // Level with the font field, under its label.
  const box = (children: ReactNode) => (
    <View style={{ width: FIELD, height: FIELD, marginTop: 20, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: c.surface2 }}>{children}</View>
  );
  // A font on its own line, the full width (font names run long); its size and letter spacing on the line under it.
  const row = (sample: ReactNode, font: ReactNode, sizes: ReactNode, first: boolean) => (
    <View style={[{ flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 14 }, first ? null : { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: ruleColor(c) }]}>
      {box(sample)}
      <View style={{ flex: 1, minWidth: 0, gap: 12 }}>
        {font}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>{sizes}</View>
      </View>
    </View>
  );
  return (
    <View style={{ gap: 10 }}>
      <SectionHead theme={theme} title={t("themeEditor.section.typography")} hint={t("themeEditor.typographyHint")} />
      <View {...SQUIRCLE_CARD} style={{ borderRadius: 10, backgroundColor: c.surface1, borderWidth: StyleSheet.hairlineWidth, borderColor: ruleColor(c) }}>
        {row(
          <Text style={[s.title, { fontSize: 15 }, { "--paseo-ui-font": typo.uiFont || PASEO_FONT_STACKS.ui } as object]}>Ag</Text>,
          field(t("themeEditor.interfaceFont"), "uiFont", false),
          <>
            {size(t("themeEditor.contentSize"), "contentSize")}
            {tracking("uiTracking")}
          </>,
          true,
        )}
        {row(
          <Text {...PMONO} style={[s.code, { fontSize: 15, color: c.foreground }, { fontFamily: typo.monoFont || PASEO_FONT_STACKS.mono }]}>{"{}"}</Text>,
          field(t("themeEditor.codeFont"), "monoFont", true),
          <>
            {size(t("themeEditor.codeSize"), "codeSize")}
            {tracking("codeTracking")}
          </>,
          false,
        )}
      </View>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
        <View style={{ height: 17, justifyContent: "center" }}>
          <Icon name="RotateCw" size={13} color={c.foregroundMuted} />
        </View>
        <Text style={[s.small, { flex: 1, fontSize: 12, lineHeight: 17 }]}>{t("themeEditor.typographyNote", { content: DEFAULTS.contentSize, code: DEFAULTS.codeSize })}</Text>
      </View>
    </View>
  );
}

const TOKEN_ROLE_KEYS: Record<AnyToken, MessageKey> = {
  background: "theme.role.background",
  foreground: "theme.role.foreground",
  raised: "theme.role.raised",
  control: "theme.role.control",
  border: "theme.role.border",
  accent: "theme.role.accent",
  mutedForeground: "theme.role.mutedForeground",
  ring: "theme.role.ring",
  sidebar: "theme.role.sidebar",
  sidebarHover: "theme.role.sidebarHover",
  sidebarSelected: "theme.role.sidebarSelected",
  surface3: "theme.role.surface3",
  surface4: "theme.role.surface4",
  foregroundExtraMuted: "theme.role.foregroundExtraMuted",
  inlineCode: "theme.role.inlineCode",
  statusDanger: "theme.role.statusDanger",
  statusSuccess: "theme.role.statusSuccess",
};

const SURFACES: Token[] = ["background", "raised", "control", "border"];

const TEXTS: Token[] = ["foreground", "mutedForeground", "ring", "accent"];

const OVERRIDES: OverrideToken[] = [...OVERRIDE_TOKENS];

const PLUGIN_COLORS: PluginColorToken[] = [...PLUGIN_COLOR_TOKENS];

/** A color card: clickable swatch (opens HSV color palette board), token role, and inline hex input that updates the live preview immediately. */
function ColorTile({
  theme,
  token,
  draft,
  locked,
  onChange,
}: {
  theme: PluginTheme;
  token: AnyToken;
  draft: ThemeDraft;
  locked: boolean;
  onChange(value: string): void;
}) {
  const s = useStyles(theme);
  const c = theme.colors;
  const t = useT();
  const raw = tokenValue(draft, token);
  const isOverride = isOptionalToken(token);
  const isAuto = isOverride && !raw;
  const color = isOverride ? raw || fallbackColor(draft, token) : raw;
  const isText = TEXTS.includes(token as Token) || token === "foregroundExtraMuted" || token === "inlineCode" || token === "statusDanger" || token === "statusSuccess";
  const textBg = token === "inlineCode" ? draft.colors.control : draft.colors.background;
  const ratio = contrast(color, textBg);
  const isFaint = token === "ring" || token === "foregroundExtraMuted";
  const tone = isFaint ? undefined : ratio >= 4.5 ? c.statusSuccess : c.statusWarning;

  const [typing, setTyping] = useState<string | undefined>(undefined);
  const [focused, setFocused] = useState(false);
  useEffect(() => setTyping(undefined), [raw]);

  const text = typing ?? raw;
  const trimmed = text.trim();
  const bad = typing !== undefined && (isOverride ? !!trimmed && !isHex(normalize(trimmed)) : !isHex(normalize(text)));

  const handleText = (v: string) => {
    setTyping(v);
    if (isOverride) {
      const clean = v.trim();
      if (!clean) return onChange("");
      const next = normalize(clean);
      if (isHex(next)) onChange(next.toLowerCase());
    } else {
      const next = normalize(v);
      if (isHex(next)) onChange(next.toLowerCase());
    }
  };

  const swatchBg = isText ? textBg : color;
  const badgeBg = isText ? (tone ? alpha(tone, 0.16) : alpha(c.foregroundMuted, 0.18)) : alpha(draft.colors.background, 0.72);
  const pickerFg = isText ? draft.colors.mutedForeground : contrast(draft.colors.foreground, color) >= contrast(draft.colors.background, color) ? draft.colors.foreground : draft.colors.background;
  const pickerSupported = !locked && canPickColor;

  return (
    <View
      {...SQUIRCLE_CARD}
      style={{
        flex: 1,
        borderRadius: 8,
        overflow: "hidden",
        backgroundColor: c.surface1,
        borderWidth: focused || bad ? 1.5 : StyleSheet.hairlineWidth,
        borderColor: bad ? c.statusDanger : focused ? c.accent : ruleColor(c),
      }}
    >
      <Pressable
        accessibilityRole={pickerSupported ? "button" : undefined}
        accessibilityLabel={pickerSupported ? t("themeEditor.pickColor", { name: token }) : undefined}
        disabled={!pickerSupported}
        onPress={(e) => {
          const ne = e.nativeEvent as { pageX?: number; pageY?: number; clientX?: number; clientY?: number };
          openColorPicker(color, onChange, { x: ne.clientX ?? ne.pageX, y: ne.clientY ?? ne.pageY, key: token });
        }}
        style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 42, paddingHorizontal: 10, backgroundColor: swatchBg, opacity: isAuto ? 0.72 : 1 }}
      >
        {isText ? (
          <>
            <Text {...(token === "inlineCode" ? PMONO : null)} style={[token === "inlineCode" ? s.code : s.verb, { fontSize: token === "inlineCode" ? 13 : 15, color }]}>
              {token === "inlineCode" ? "`code`" : "Aa"}
            </Text>
            <View style={{ flex: 1 }} />
            <View style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999, backgroundColor: badgeBg }}>
              <Text style={[s.small, { fontSize: 10, lineHeight: 14, color: tone ?? c.foregroundMuted }]}>
                {isAuto ? t("themeEditor.auto") : `${ratio.toFixed(1)} ${isFaint ? t("themeEditor.contrast.faint") : ratio >= 4.5 ? t("themeEditor.contrast.aa") : t("themeEditor.contrast.low")}`}
              </Text>
            </View>
          </>
        ) : (
          <>
            {isAuto ? (
              <View style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999, backgroundColor: badgeBg }}>
                <Text style={[s.small, { fontSize: 10, lineHeight: 14, color: draft.colors.mutedForeground }]}>{t("themeEditor.auto")}</Text>
              </View>
            ) : null}
            <View style={{ flex: 1 }} />
          </>
        )}
        {pickerSupported ? <Icon name="Palette" size={13} color={alpha(pickerFg, 0.72)} /> : null}
      </Pressable>

      <View style={{ paddingHorizontal: 9, paddingVertical: 8, gap: 6 }}>
        <View style={{ gap: 1 }}>
          <Text {...PMONO} numberOfLines={1} style={[s.code, { fontSize: 11, color: c.foreground }]}>
            {token}
          </Text>
          <Text numberOfLines={1} style={[s.small, { fontSize: 11 }]}>
            {t(TOKEN_ROLE_KEYS[token])}
          </Text>
        </View>
        {locked ? (
          <Text {...PMONO} numberOfLines={1} style={[s.code, { fontSize: 11, color: c.foregroundMuted }]}>
            {raw || t("themeEditor.auto")}
          </Text>
        ) : (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <TextInput
              accessibilityLabel={t("themeEditor.hexLabel", { name: token })}
              value={text}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder={isOverride ? t("themeEditor.auto") : "#rrggbb"}
              placeholderTextColor={c.foregroundMuted}
              onFocus={() => setFocused(true)}
              onBlur={() => {
                setFocused(false);
                setTyping(undefined);
              }}
              onChangeText={handleText}
              {...PMONO}
              style={[
                input(s, c),
                s.code,
                {
                  flex: 1,
                  minWidth: 0,
                  height: 28,
                  paddingHorizontal: 8,
                  paddingVertical: 0,
                  fontSize: 11,
                  borderRadius: 6,
                  color: c.foreground,
                  borderColor: bad ? c.statusDanger : focused ? c.accent : ruleColor(c),
                },
              ]}
            />
            {isOverride && raw ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("themeEditor.clearOverride")}
                onPress={() => {
                  setTyping(undefined);
                  onChange("");
                }}
                style={{ width: 26, height: 28, borderRadius: 6, alignItems: "center", justifyContent: "center", borderWidth: StyleSheet.hairlineWidth, borderColor: ruleColor(c), backgroundColor: c.surface0 }}
              >
                <Icon name="X" size={12} color={c.foregroundMuted} />
              </Pressable>
            ) : null}
          </View>
        )}
      </View>
    </View>
  );
}

const normalize = (v: string) => (v.trim().startsWith("#") ? v.trim() : `#${v.trim()}`);

interface EditorProps {
  theme: PluginTheme;
  draft: ThemeSettings;
  /** What the tiles and preview show: the active draft, or the Paseo theme being looked at. */
  shown: ThemeDraft;
  view: string | undefined;
  /** The app theme in use: a Paseo theme id, a Chat Polish catalog id (`paseo-chat-polish/theme/...`), or "other". */
  appId: string;
  /** The plugin theme settings as saved. */
  saved: ThemeSettings | undefined;
  typo: Typography;
  setDraft(d: ThemeSettings | ((prev: ThemeSettings) => ThemeSettings)): void;
  setView(id: string | undefined): void;
  setTypo(t: Typography): void;
}

export function Editor({ theme, draft, shown, view, appId, saved, typo, setDraft, setView, setTypo }: EditorProps) {
  const s = useStyles(theme);
  const c = theme.colors;
  const t = useT();
  const locked = !!view;
  useEffect(() => () => closeColorPicker(), []);

  const activeCustom = !locked && draft.activeId ? draft.customThemes.find((ct) => ct.id === draft.activeId) : undefined;
  const selectedPreset = locked || activeCustom ? undefined : matchingPreset(draft)?.id;

  // Which Chat Polish tile is currently active in Paseo.
  const usedPluginThemeId = appId.startsWith(THEME_CATALOG_PREFIX) ? appId.slice(THEME_CATALOG_PREFIX.length) : undefined;
  const inUseCustomId = usedPluginThemeId && saved?.customThemes.some((ct) => ct.id === usedPluginThemeId) ? usedPluginThemeId : undefined;
  const inUsePresetId = usedPluginThemeId && !inUseCustomId && saved ? matchingPreset(saved)?.id : undefined;

  const updateCurrent = (patch: Partial<ThemeDraft> | ((prev: ThemeDraft) => Partial<ThemeDraft>)) => {
    setDraft((prev) => {
      const prevEntry = extractDraft(prev);
      const nextEntry: ThemeDraft = { ...prevEntry, ...(typeof patch === "function" ? patch(prevEntry) : patch) };
      const nextCustomThemes = prev.activeId
        ? prev.customThemes.map((ct) => (ct.id === prev.activeId ? { ...nextEntry, id: ct.id } : ct))
        : prev.customThemes;
      return { ...prev, ...nextEntry, customThemes: nextCustomThemes };
    });
  };

  const updateToken = (tk: AnyToken, value: string) => {
    if (isOptionalToken(tk)) {
      updateCurrent({ [tk]: value } as Partial<ThemeDraft>);
    } else {
      updateCurrent((prev) => ({ colors: { ...prev.colors, [tk]: value } }));
    }
  };

  const addNewTheme = () => {
    const id = makeCustomId(draft.customThemes);
    const name = nextCustomName(t("theme.customTheme"), draft.customThemes);
    const created: SavedTheme = { ...extractDraft(shown), id, name };
    setView(undefined);
    setDraft({
      ...draft,
      ...extractDraft(created),
      activeId: id,
      customThemes: [...draft.customThemes, created],
    });
  };

  const deleteActiveCustom = () => {
    if (!activeCustom) return;
    const remaining = draft.customThemes.filter((ct) => ct.id !== activeCustom.id);
    const next = remaining[0];
    if (next) {
      setDraft({ ...draft, ...extractDraft(next), activeId: next.id, customThemes: remaining });
    } else {
      const fallback = presetToDraft(PRESETS[0]!);
      setDraft({ ...draft, ...fallback, activeId: "", customThemes: [] });
    }
  };

  const sub = (title: string, hint: string) => (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
      <Text style={[s.verb, { fontSize: 13 }]}>{title}</Text>
      <Text style={[s.small, { fontSize: 12 }]}>{hint}</Text>
    </View>
  );
  const grid = (tokens: AnyToken[]) => (
    <Grid n={2}>
      {tokens.map((tk) => (
        <ColorTile key={tk} theme={theme} token={tk} draft={shown} locked={locked} onChange={(value) => updateToken(tk, value)} />
      ))}
    </Grid>
  );
  return (
    <View style={{ gap: 28 }}>
      <View style={{ gap: 12 }}>
        <SectionHead theme={theme} title={t("themeEditor.section.appTheme")} />
        <View style={{ gap: 8 }}>
          {sub("Paseo", t("themeEditor.paseoHint"))}
          <Grid n={4}>
            {PASEO_THEMES.map((pt) => {
              const half = (p: PaseoTheme): [string, string, string] => [p.colors.background, p.colors.foreground, p.colors.accent];
              return <ThemeTile key={pt.id} theme={theme} name={pt.name} halves={pt.id === "auto" ? [half(PASEO_LIGHT), half(PASEO_DARK)] : [half(pt)]} selected={view === pt.id} active={appId === pt.id} onPress={() => setView(pt.id)} />;
            })}
          </Grid>
        </View>
        <View style={{ gap: 8 }}>
          {sub("Chat Polish", t("themeEditor.chatPolishHint"))}
          <Grid n={4}>
            {[
              ...PRESETS.map((p) => (
                <ThemeTile
                  key={p.id}
                  theme={theme}
                  name={p.name.replace("One Dark Darker ", "")}
                  halves={[[p.colors.background, p.colors.foreground, p.colors.accent]]}
                  selected={p.id === selectedPreset}
                  active={p.id === inUsePresetId}
                  onPress={() => {
                    setView(undefined);
                    setDraft({ ...draft, ...presetToDraft(p), activeId: "" });
                  }}
                />
              )),
              ...draft.customThemes.map((ct) => (
                <ThemeTile
                  key={ct.id}
                  theme={theme}
                  name={ct.name}
                  halves={[[ct.colors.background, ct.colors.foreground, ct.colors.accent]]}
                  selected={!locked && draft.activeId === ct.id}
                  active={ct.id === inUseCustomId}
                  onPress={() => {
                    setView(undefined);
                    setDraft({ ...draft, ...extractDraft(ct), activeId: ct.id });
                  }}
                />
              )),
              <Pressable
                key="new"
                accessibilityRole="button"
                accessibilityLabel={t("themeEditor.newThemeLabel")}
                onPress={addNewTheme}
                style={{ flex: 1, minHeight: 72, borderRadius: 8, borderWidth: StyleSheet.hairlineWidth, borderColor: ruleColor(c), alignItems: "center", justifyContent: "center", gap: 4 }}
              >
                <Icon name="Plus" size={15} color={c.foregroundMuted} />
                <Text style={[s.small, { fontSize: 12 }]}>{t("themeEditor.newTheme")}</Text>
              </Pressable>,
            ]}
          </Grid>
        </View>
        {locked ? null : (
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
            <TextInput accessibilityLabel={t("themeEditor.themeName")} value={draft.name} onChangeText={(name) => updateCurrent({ name: name || " " })} style={[input(s, c), { flex: 1, backgroundColor: c.surface1, fontSize: 14, color: c.foreground }]} />
            <Segmented
              theme={theme}
              value={draft.appearance}
              onChange={(appearance) => updateCurrent({ appearance })}
              options={[
                ["light", "Sun", t("themeEditor.light")],
                ["dark", "Moon", t("themeEditor.dark")],
              ]}
            />
            {activeCustom ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("theme.deleteTheme")}
                onPress={deleteActiveCustom}
                style={{ width: 34, height: 34, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: c.surface1, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border }}
              >
                <Icon name="Trash2" size={14} color={c.statusDanger} />
              </Pressable>
            ) : null}
          </View>
        )}
      </View>

      {canSetAppTheme ? <TypographySection theme={theme} typo={typo} setTypo={setTypo} /> : null}

      {locked ? (
        <Notice theme={theme} icon="Lock">
          {t("themeEditor.locked")}
        </Notice>
      ) : null}

      <View style={{ gap: 10 }}>
        <SectionHead theme={theme} title={t("themeEditor.section.surfaces")} hint={t("themeEditor.surfacesHint")} />
        {grid(SURFACES)}
      </View>
      <View style={{ gap: 10 }}>
        <SectionHead theme={theme} title={t("themeEditor.section.textAccent")} hint={t("themeEditor.textAccentHint")} />
        {grid(TEXTS)}
      </View>
      <View style={{ gap: 10 }}>
        <SectionHead theme={theme} title={t("themeEditor.section.overrides")} hint={t("themeEditor.overridesHint")} />
        {grid(OVERRIDES)}
      </View>
      <View style={{ gap: 10 }}>
        <SectionHead theme={theme} title={t("themeEditor.section.pluginColors")} hint={t("themeEditor.pluginColorsHint")} />
        {grid(PLUGIN_COLORS)}
      </View>

      <HighlightTheme theme={theme} draft={draft} shown={shown} onSyntax={(syntax) => updateCurrent({ syntax })} />
    </View>
  );
}

/** Highlight theme for code the plugin draws, as a grid of cards with five of its colors; ones for the other appearance are dimmed. */
function HighlightTheme({ theme, draft, shown, onSyntax }: { theme: PluginTheme; draft: ThemeDraft; shown: ThemeDraft; onSyntax(syntax: string): void }) {
  const s = useStyles(theme);
  const c = theme.colors;
  const t = useT();
  const options = [...SYNTAX_THEMES, { id: PLAIN_SYNTAX, name: t("themeEditor.plain"), appearance: shown.appearance, colors: undefined }];
  return (
    <View style={{ gap: 10 }}>
      <SectionHead theme={theme} title={t("themeEditor.section.highlight")} hint={t("themeEditor.highlightHint")} />
      <Grid n={4}>
        {options.map((st) => {
          const on = st.id === draft.syntax;
          const dots = st.colors ? [st.colors.keyword, st.colors.string, st.colors.number, st.colors.function, st.colors.punctuation] : Array(5).fill(c.foregroundMuted);
          return (
            <Pressable
              key={st.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => onSyntax(st.id)}
              style={{ flex: 1, gap: 8, paddingHorizontal: 10, paddingVertical: 9, borderRadius: 8, backgroundColor: on ? c.surface1 : undefined, borderWidth: on ? 1.5 : StyleSheet.hairlineWidth, borderColor: on ? c.accent : ruleColor(c), opacity: st.appearance === shown.appearance ? 1 : 0.45 }}
            >
              <View style={{ flexDirection: "row", gap: 4 }}>
                {dots.map((d, i) => (
                  <View key={i} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: d, opacity: st.colors ? 1 : 0.4 }} />
                ))}
              </View>
              <Text style={[s.small, { fontSize: 12, color: on ? c.foreground : c.foregroundMuted }]} numberOfLines={1}>
                {st.name.replace("One Dark Darker ", "")}
              </Text>
            </Pressable>
          );
        })}
      </Grid>
    </View>
  );
}
