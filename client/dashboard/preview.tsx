// The live preview: a mock chat (or code view) drawn with the plugin's own rows in the draft theme.
import type { PluginTheme } from "@getpaseo/plugin";
import type { PluginScreenProps } from "@getpaseo/plugin/client";
import { useMemo, useState, type ComponentProps, type ReactNode } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { onAccent, PASEO_STATUS_COLORS, type ThemeDraft } from "../../shared/theme";
import type { Prefs } from "../../shared/timeline";
import { useLanguage, useT } from "../i18n";
import { Icon } from "../icons";
import { hideableKind, todoData, toolData } from "../model";
import { PrefsOverride } from "../prefs";
import { alpha, ruleColor, AppearanceOverride, CodeLine, HtmlItem, ImagesItem, MergedSteps, PMONO, StatusOverride, SyntaxOverride, ThoughtItem, TodoItem, ToolItem, useStyles } from "../views";
import { PASEO_FONT_STACKS } from "../web";
import { mix } from "../web/color";
import { Badge, Segmented, SQUIRCLE_CARD } from "./controls";
import { CODE_CALLS, CODE_REPLY, LONG_MESSAGE, PREVIEW_CALLS, PREVIEW_TRACE, PREVIEW_IMAGE, PREVIEW_TODO, SAMPLE_PAGE } from "./samples";
import type { Typography } from "./theme-editor";

/** Plugin theme tokens for a draft, matching Paseo's status colors for `d.appearance` (never inheriting the host's opposite appearance). */
export function previewTheme(d: ThemeDraft, host: PluginTheme): PluginTheme {
  const c = d.colors;
  const status = PASEO_STATUS_COLORS[d.appearance];
  return {
    colors: {
      ...host.colors,
      surface0: c.background,
      surface1: c.raised,
      surface2: c.control,
      border: c.border,
      foreground: c.foreground,
      foregroundMuted: c.mutedForeground,
      accent: c.accent,
      accentForeground: onAccent(c.accent, c.background, c.foreground),
      statusSuccess: d.statusSuccess || status.statusSuccess,
      statusWarning: status.statusWarning,
      statusDanger: d.statusDanger || status.statusDanger,
    },
  };
}

/** A sample page in the theme being edited, drawn by the same row the chat uses. */
export function HtmlPreview({ theme, draft, layout }: { theme: PluginTheme; draft: ThemeDraft; prefs: Prefs; layout: PluginScreenProps["layout"] }) {
  const pt = previewTheme(draft, theme);
  const s = useStyles(pt);
  const t = useT();
  return (
    <View style={{ gap: 12, padding: 24, borderRadius: 12, backgroundColor: pt.colors.surface0 }}>
      <Text style={[s.small, { fontSize: 12 }]}>{t("preview.html.prompt")}</Text>
      <HtmlItem agentId="preview" timestamp={new Date(0)} theme={pt} host={{ id: "preview", label: t("preview.head") }} layout={layout} item={{ type: "plugin", kind: "preview", version: 1, data: { title: t("preview.html.title"), html: SAMPLE_PAGE } }} />
    </View>
  );
}

/** The user bubble as Paseo draws it; the clamp is shortened to three lines to fit the mock. */
function PreviewBubble({ theme, clamp, bubbleBg }: { theme: PluginTheme; clamp: boolean; bubbleBg?: string }) {
  const s = useStyles(theme);
  const c = theme.colors;
  const t = useT();
  const [open, setOpen] = useState(false);
  const clamped = clamp && !open;
  return (
    <View style={{ alignItems: "flex-end", paddingBottom: 8 }}>
      <Pressable
        {...SQUIRCLE_CARD}
        disabled={!clamp}
        onPress={() => setOpen(!open)}
        accessibilityRole={clamp ? "button" : undefined}
        accessibilityState={clamp ? { expanded: open } : undefined}
        style={{ maxWidth: "80%", paddingHorizontal: 14, paddingVertical: 10, gap: 6, borderRadius: 16, backgroundColor: bubbleBg || c.border }}
      >
        <Text style={[s.prose, { color: c.foreground }]} numberOfLines={clamped ? 3 : undefined}>
          {LONG_MESSAGE}
        </Text>
        {clamp ? <Text style={[s.small, { fontSize: 12 }]}>{open ? t("preview.showLess") : t("preview.showFullMessage")}</Text> : null}
      </Pressable>
    </View>
  );
}

/** A follow-up prompt with code: drawn as code with "Format code" on (web/user-markdown.ts does it in the chat), raw backticks off. */
function PreviewCodeBubble({ theme, on, bubbleBg, inlineCode }: { theme: PluginTheme; on: boolean; bubbleBg?: string; inlineCode?: string }) {
  const s = useStyles(theme);
  const c = theme.colors;
  const well = alpha(c.foreground, 0.08);
  // The chat sizes an inline chip at 0.88em of the prose around it.
  const chip = Math.round((StyleSheet.flatten(s.prose).fontSize ?? 14) * 0.88 * 2) / 2;
  const inline = (code: string) => (on ? <Text {...PMONO} style={[s.mono, { fontSize: chip, color: inlineCode || c.foreground, backgroundColor: well, borderRadius: 5, paddingHorizontal: 4 }]}>{code}</Text> : `\`${code}\``);
  return (
    <View style={{ alignItems: "flex-end", paddingTop: 4, paddingBottom: 8 }}>
      <View {...SQUIRCLE_CARD} style={{ maxWidth: "80%", paddingHorizontal: 14, paddingVertical: 10, gap: 8, borderRadius: 16, backgroundColor: bubbleBg || c.border }}>
        <Text style={[s.prose, { color: c.foreground }]}>
          {"Billing still fails after "}
          {inline("requireAuth")}
          {":"}
        </Text>
        {on ? (
          <View style={{ backgroundColor: well, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 }}>
            <Text {...PMONO} style={[s.mono, { fontSize: 12.5, lineHeight: 19, color: c.foreground }]}>{PREVIEW_TRACE}</Text>
          </View>
        ) : (
          <Text style={[s.prose, { color: c.foreground }]}>{"```\n" + PREVIEW_TRACE + "\n```"}</Text>
        )}
      </View>
    </View>
  );
}

/** The turn footer while the agent works, with a box the restyle draws the chosen loader in (Paseo's 2 × 3 grid at size 14 underneath). */
function PreviewWorking({ theme }: { theme: PluginTheme }) {
  const s = useStyles(theme);
  const c = theme.colors;
  const dot = 10 / 3;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
      <View {...({ dataSet: { cpPart: "loader" } } as object)} style={{ width: 14, height: 14, alignItems: "center", justifyContent: "center" }}>
        <View style={{ width: dot * 2 + 2, height: 14 }}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <View key={i} style={{ position: "absolute", left: (i % 2) * (dot + 2), top: Math.floor(i / 2) * (dot + 2), width: dot, height: dot, borderRadius: dot / 2, backgroundColor: c.foreground, opacity: 0.6 }} />
          ))}
        </View>
      </View>
      <Icon name="Split" size={14} color={c.foregroundMuted} />
      <Text style={[s.small, { fontSize: 12 }]}>12s</Text>
    </View>
  );
}

export type Viewport = "desktop" | "phone";

type PreviewMode = "chat" | "code";

export function PreviewHead({ theme, layout, viewport, setViewport, hint, mode }: { theme: PluginTheme; layout: PluginScreenProps["layout"]; viewport: Viewport; setViewport(v: Viewport): void; hint?: string; mode?: { value: PreviewMode; set(m: PreviewMode): void } }) {
  const s = useStyles(theme);
  const t = useT();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Text style={[s.title, { fontSize: 13 }]}>{t("preview.head")}</Text>
      <Badge theme={theme} label={t("preview.live")} tone={theme.colors.statusSuccess} />
      <Text style={[s.small, { flex: 1, fontSize: 12 }]} numberOfLines={1}>
        {hint ?? t("preview.hint.settings")}
      </Text>
      {mode ? (
        <Segmented<PreviewMode>
          theme={theme}
          value={mode.value}
          onChange={mode.set}
          options={[
            ["chat", "MessageSquare", t("preview.mode.chat")],
            ["code", "Code", t("preview.mode.code")],
          ]}
        />
      ) : null}
      {layout.compact ? null : (
        <Segmented<Viewport>
          theme={theme}
          value={viewport}
          onChange={setViewport}
          options={[
            ["desktop", "Monitor", t("preview.viewport.desktop")],
            ["phone", "Smartphone", t("preview.viewport.phone")],
          ]}
        />
      )}
    </View>
  );
}

/** Resolves Paseo 0.16+ optional override colors (and `ring`) with Paseo-like auto derivation when unset. */
function resolvePreviewExtra(d: ThemeDraft) {
  const c = d.colors;
  const dark = d.appearance === "dark";
  const sidebar = d.sidebar || (dark ? c.background : c.control);
  return {
    sidebar,
    sidebarHover: d.sidebarHover || mix(sidebar, c.foreground, dark ? 0.06 : 0.05),
    sidebarSelected: d.sidebarSelected || mix(sidebar, c.foreground, dark ? 0.12 : 0.1),
    surface3: d.surface3 || mix(c.background, c.foreground, dark ? 0.11 : 0.08),
    surface4: d.surface4 || mix(c.background, c.foreground, dark ? 0.2 : 0.15),
    foregroundExtraMuted: d.foregroundExtraMuted || mix(c.mutedForeground, c.background, 0.35),
    ring: c.ring,
  };
}

type PreviewExtra = ReturnType<typeof resolvePreviewExtra>;

/** Compact simulated Paseo sidebar showing `sidebar`, `sidebarSelected`, `sidebarHover`, and `foregroundExtraMuted`. */
function MockSidebar({ theme, extra }: { theme: PluginTheme; extra: PreviewExtra }) {
  const s = useStyles(theme);
  const c = theme.colors;
  const t = useT();
  const row = (label: string, time: string, bg: string | undefined, active: boolean, badge?: string) => (
    <View style={{ paddingHorizontal: 8, paddingVertical: 7, borderRadius: 7, backgroundColor: bg, gap: 2 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: active ? c.accent : extra.foregroundExtraMuted }} />
        <Text style={[s.small, { flex: 1, fontSize: 11, fontWeight: active ? "500" : "400", color: active ? c.foreground : c.foregroundMuted }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingLeft: 11 }}>
        <Text style={[s.small, { fontSize: 10, color: extra.foregroundExtraMuted }]} numberOfLines={1}>
          {time}
        </Text>
        {badge ? (
          <Text style={[s.small, { fontSize: 9, color: extra.foregroundExtraMuted }]} numberOfLines={1}>
            {badge}
          </Text>
        ) : null}
      </View>
    </View>
  );
  return (
    <View style={{ width: 152, backgroundColor: extra.sidebar, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: c.border, padding: 10, gap: 4 }}>
      <Text style={[s.label, { fontSize: 10, marginBottom: 4, paddingHorizontal: 8, color: extra.foregroundExtraMuted }]}>{t("preview.mock.workspaces").toUpperCase()}</Text>
      {row(t("preview.mock.title"), "2m", extra.sidebarSelected, true)}
      {row(t("preview.mock.wsHover"), "14m", extra.sidebarHover, false, t("preview.mock.hoverTag"))}
      {row(t("preview.mock.wsIdle"), "1h", undefined, false)}
    </View>
  );
}

/** A chat as Paseo shows it: optional simulated sidebar, title bar, the timeline, and the composer. `theme` is the previewed theme. */
export function MockChat({
  theme,
  layout,
  viewport,
  extra,
  children,
}: {
  theme: PluginTheme;
  layout: PluginScreenProps["layout"];
  viewport: Viewport;
  extra?: PreviewExtra;
  children: ReactNode;
}) {
  const s = useStyles(theme);
  const c = theme.colors;
  const t = useT();
  const chip = (icon: string, label?: string, focused?: boolean) => (
    <View
      key={icon}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: label ? 7 : 4,
        height: 26,
        borderRadius: 7,
        ...(focused && extra ? { borderWidth: 1.5, borderColor: extra.ring, backgroundColor: alpha(extra.ring, 0.1) } : null),
      }}
    >
      <Icon name={icon} size={14} color={focused ? c.foreground : c.foregroundMuted} />
      {label ? <Text style={[s.small, { fontSize: 13, color: focused ? c.foreground : c.foregroundMuted }]}>{label}</Text> : null}
      {label ? <Icon name="ChevronDown" size={12} color={c.foregroundMuted} /> : null}
    </View>
  );
  const narrow = layout.compact || viewport === "phone";
  const showSidebar = !!extra && !narrow;
  return (
    <View {...SQUIRCLE_CARD} style={{ width: viewport === "phone" ? 390 : "100%", alignSelf: "center", flexDirection: "row", borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: ruleColor(c), backgroundColor: c.surface0, overflow: "hidden" }}>
      {showSidebar ? <MockSidebar theme={theme} extra={extra} /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 18, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ruleColor(c) }}>
          <Text style={[s.target, { color: c.foreground, fontSize: 13, fontWeight: "500" }]} numberOfLines={1}>
            {t("preview.mock.title")}
          </Text>
          <Text style={[s.target, { fontSize: 12 }]} numberOfLines={1}>
            paseo-api
          </Text>
          {extra ? (
            <Text style={[s.small, { fontSize: 11, color: extra.foregroundExtraMuted, marginLeft: "auto" }]} numberOfLines={1}>
              2m
            </Text>
          ) : null}
        </View>
        {extra && narrow ? (
          <View style={{ flexDirection: "row", gap: 6, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: extra.sidebar, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ruleColor(c) }}>
            <View style={{ flex: 1, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: extra.sidebarSelected }}>
              <Text style={[s.small, { fontSize: 11, color: c.foreground }]} numberOfLines={1}>{t("preview.mock.title")}</Text>
            </View>
            <View style={{ flex: 1, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: extra.sidebarHover }}>
              <Text style={[s.small, { fontSize: 11, color: c.foregroundMuted }]} numberOfLines={1}>{t("preview.mock.wsHover")}</Text>
            </View>
          </View>
        ) : null}
        <View style={{ paddingHorizontal: narrow ? 16 : showSidebar ? 24 : 40, paddingVertical: 22, gap: 16 }}>{children}</View>
        <View {...SQUIRCLE_CARD} style={{ margin: showSidebar ? 16 : 20, marginTop: 4, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 10, gap: 12, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: ruleColor(c), backgroundColor: c.surface1 }}>
          <Text style={[s.prose, { fontSize: 14 }]} numberOfLines={1}>
            {t("preview.mock.placeholder")}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {chip("Plus")}
            {chip("Bot", "Opus 5.5", true)}
            {narrow || showSidebar ? null : chip("Brain", "High")}
            {narrow || showSidebar ? null : chip("ShieldOff", "Bypass")}
            <View style={{ flex: 1 }} />
            {extra ? (
              <View style={{ width: 42, height: 6, borderRadius: 999, backgroundColor: extra.surface4, overflow: "hidden" }}>
                <View style={{ width: "62%", height: "100%", borderRadius: 999, backgroundColor: c.accent }} />
              </View>
            ) : null}
            <Icon name="Mic" size={15} color={c.foregroundMuted} />
            <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: c.accent, alignItems: "center", justifyContent: "center" }}>
              <Icon name="ArrowUp" size={15} color={c.accentForeground} />
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

/** The code a chat shows, drawn by the same rows as the Chat view: an open merged row of sample calls, then a reply with a code block. */
function CodeView({ theme, layout, viewport, props }: { theme: PluginTheme; layout: PluginScreenProps["layout"]; viewport: Viewport; props: ComponentProps<typeof MergedSteps> }) {
  const s = useStyles(theme);
  const c = theme.colors;
  const t = useT();
  return (
    <View {...SQUIRCLE_CARD} style={{ width: viewport === "phone" ? 390 : "100%", alignSelf: "center", gap: 16, padding: layout.compact || viewport === "phone" ? 12 : 20, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: ruleColor(c), backgroundColor: c.surface0 }}>
      <MergedSteps {...props} defaultOpen />
      <Text style={[s.prose, { color: c.foreground }]}>{t("preview.code.reply")}</Text>
      <View style={s.block}>
        <View style={[s.blockHead, { alignItems: "center", justifyContent: "space-between" }]}>
          <Text {...PMONO} style={[s.code, { color: c.foregroundMuted }]}>ts</Text>
          <Icon name="Copy" size={13} color={c.foregroundMuted} />
        </View>
        <View style={s.blockBody}>
          {CODE_REPLY.map((l, i) => (
            <CodeLine key={i} text={l} theme={theme} style={s.code} />
          ))}
        </View>
      </View>
    </View>
  );
}

/** The Chat view (or Code view, on the Theme page) of a sample conversation. `theming` previews unapplied fonts. */
export function Preview({ theme, draft, prefs, layout, theming, showThemeChrome }: { theme: PluginTheme; draft: ThemeDraft; prefs: Prefs; layout: PluginScreenProps["layout"]; theming?: Typography; showThemeChrome?: boolean }) {
  const [viewport, setViewport] = useState<Viewport>("desktop");
  const [mode, setMode] = useState<PreviewMode>("chat");
  const t = useT();
  const lang = useLanguage();
  const pt = previewTheme(draft, theme);
  const extra = resolvePreviewExtra(draft);
  const ps = useStyles(pt);
  const pc = pt.colors;
  const host = { id: "preview", label: t("preview.head") };
  const props = { agentId: "preview", timestamp: new Date(0), theme: pt, host, layout };
  const item = <T,>(data: T) => ({ type: "plugin" as const, kind: "preview", version: 1, data });
  // Rows read their open state once; remount them when a pref that sets it changes.
  const remount = `${prefs.reasoning}-${prefs.toolDetails}`;
  const calls = PREVIEW_CALLS.filter((t) => !prefs.hidden.includes(hideableKind(t)!));
  const todos = prefs.hidden.includes("todo") ? [] : [PREVIEW_TODO];
  const tools = calls.map((call) => toolData(call, lang));
  const thought = "Handlers in routes/ each call verifyToken(); one middleware removes the duplicates.";
  const { uiFont, monoFont, contentSize, codeSize } = theming ?? {};
  const fonts = useMemo(() => (theming ? { uiFont: uiFont || undefined, monoFont: monoFont || undefined, contentSize, codeSize } : undefined), [!!theming, uiFont, monoFont, contentSize, codeSize]);
  const statusOverride = useMemo(() => ({ statusDanger: draft.statusDanger, statusSuccess: draft.statusSuccess }), [draft.statusDanger, draft.statusSuccess]);
  const okCalls = calls.filter((c) => c.status !== "failed");

  return (
    <PrefsOverride.Provider value={prefs}>
      <StatusOverride.Provider value={statusOverride}>
        <SyntaxOverride.Provider value={draft.syntax}>
          <View style={{ gap: 14 }}>
            <PreviewHead theme={theme} layout={layout} viewport={viewport} setViewport={setViewport} hint={theming ? t("preview.hint.theme") : undefined} mode={theming ? { value: mode, set: setMode } : undefined} />
            <AppearanceOverride.Provider value={fonts}>
              {/* Paseo sets its UI font from this variable on #root; set here, only the preview picks the font up. */}
              <View style={theming ? ({ "--paseo-ui-font": theming.uiFont || PASEO_FONT_STACKS.ui } as object) : null}>
                {mode === "code" ? (
                  <PrefsOverride.Provider value={{ ...prefs, toolDetails: "expanded" }}>
                    <CodeView theme={pt} layout={layout} viewport={viewport} props={{ ...props, item: item(null), steps: CODE_CALLS.map((item) => ({ item, phase: "complete" as const })), ms: 9000, growing: false }} />
                  </PrefsOverride.Provider>
                ) : (
                  <MockChat theme={pt} layout={layout} viewport={viewport} extra={showThemeChrome ? extra : undefined}>
                    <PreviewBubble theme={pt} clamp={prefs.userMessages === "clamp"} bubbleBg={extra.surface3} />
                    {prefs.merge === "on" ? (
                      <>
                        {showThemeChrome && okCalls.length >= 2 ? (
                          <MergedSteps
                            key={`steps-ok-${remount}`}
                            {...props}
                            item={item(null)}
                            steps={okCalls.slice(0, 2).map((item) => ({ item, phase: "complete" as const }))}
                            ms={6000}
                            growing={false}
                          />
                        ) : null}
                        <MergedSteps
                          key={`steps-${remount}`}
                          {...props}
                          item={item(null)}
                          steps={[{ type: "reasoning" as const, text: thought }, ...calls, ...todos].map((item) => ({ item, phase: "complete" as const }))}
                          ms={41000}
                          growing={false}
                        />
                      </>
                    ) : (
                      <>
                        <ThoughtItem key={`thought-${remount}`} {...props} item={item({ text: thought, phase: "complete" as const })} />
                        {tools.map((d) => (
                          <ToolItem key={`${d.verb}-${d.target}-${remount}`} {...props} item={item(d)} />
                        ))}
                        {todos.map((t) => (
                          <TodoItem key="todo" {...props} item={item(todoData(t))} />
                        ))}
                      </>
                    )}
                    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 5, paddingTop: 8 }}>
                      <Text style={[ps.prose, { color: pc.foreground }]}>Done. Auth now lives in</Text>
                      <InlineCode theme={pt} variant={prefs.richText.inline} color={draft.inlineCode || undefined}>
                        requireAuth
                      </InlineCode>
                      <Text style={[ps.prose, { color: pc.foreground }]}>and all 24 tests pass.</Text>
                    </View>
                    <PreviewCodeBubble theme={pt} on={prefs.userMarkdown === "on"} bubbleBg={extra.surface3} inlineCode={draft.inlineCode || undefined} />
                    <PreviewWorking theme={pt} />
                    {prefs.images === "native" ? (
                      <Image source={{ uri: PREVIEW_IMAGE }} style={{ width: "100%", aspectRatio: 16 / 10, borderRadius: 8 }} resizeMode="cover" />
                    ) : (
                      <ImagesItem {...props} item={item({ images: [{ alt: t("preview.image.login"), url: PREVIEW_IMAGE }, { alt: t("preview.image.settings"), url: PREVIEW_IMAGE }] })} />
                    )}
                  </MockChat>
                )}
              </View>
            </AppearanceOverride.Provider>
          </View>
        </SyntaxOverride.Provider>
      </StatusOverride.Provider>
    </PrefsOverride.Provider>
  );
}

type Variant = "a" | "b" | "c";

export function InlineCode({ theme, variant, color, children }: { theme: PluginTheme; variant: Variant; color?: string; children: string }) {
  const s = useStyles(theme);
  const c = theme.colors;
  const box = { a: { backgroundColor: c.surface2 }, b: {}, c: { borderWidth: 1, borderColor: ruleColor(c) } }[variant];
  return (
    <View style={[{ paddingHorizontal: variant === "b" ? 0 : 5, paddingVertical: 1, borderRadius: 4 }, box]}>
      <Text {...PMONO} style={[s.code, { color: color || (variant === "b" ? c.statusWarning : c.foreground) }]}>{children}</Text>
    </View>
  );
}
