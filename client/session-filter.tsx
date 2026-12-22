import type { PluginTheme } from "@getpaseo/plugin";
import { usePaseo, type PluginScreenProps } from "@getpaseo/plugin/client";
import { FlatList, Modal, SettingsSelect, TextInput, useToast } from "@getpaseo/plugin/client/ui";
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { Button, Segmented } from "./dashboard/controls";
import { useT } from "./i18n";
import { Icon } from "./icons";
import {
  defaultSessionFilters, filterSessions, readSessionFilters, readSessions, saveSessionFilters,
  type ArchiveFilter, type Session, type SessionFilters,
} from "./sessions";
import { ruleColor, useStyles } from "./views";
import type { DomElement } from "./web/dom";

const time = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

export function SessionFilterButton({ theme, active, onPress }: { theme: PluginTheme; active: boolean; onPress(): void }) {
  const t = useT();
  const label = t("sessions.title");
  const c = theme.colors;
  return (
    <Pressable
      ref={(node) => {
        if (Platform.OS === "web" && node) (node as unknown as DomElement).setAttribute("title", label);
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      hitSlop={4}
      onPress={onPress}
      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => ({
        width: 28, height: 28, borderRadius: 6, alignItems: "center", justifyContent: "center",
        backgroundColor: hovered || pressed || active ? c.surface2 : undefined,
      })}
    >
      <Icon name="Funnel" size={16} color={active ? c.accent : c.foregroundMuted} />
    </Pressable>
  );
}

export function SessionFilter({ theme, layout, navigation, host }: PluginScreenProps) {
  const { agents } = usePaseo();
  const toast = useToast();
  const t = useT();
  const s = useStyles(theme);
  const c = theme.colors;
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [focused, setFocused] = useState(false);
  const screen = useRef<View>(null);
  const [filters, setFilters] = useState(() => readSessionFilters(host.id));
  const { query, provider, model, project, status } = filters;
  const [archiveTarget, setArchiveTarget] = useState<Session | null>(null);
  const [archiving, setArchiving] = useState(false);

  function changeFilters(next: SessionFilters | null) {
    setFilters(next ?? defaultSessionFilters);
    saveSessionFilters(host.id, next);
  }

  function goBack() {
    // Use this screen's own close action so Paseo handles both history and direct links.
    const root = screen.current as unknown as DomElement;
    root.closest('[data-testid="plugin-surface-body"]')?.parentElement?.querySelector('[data-testid="plugin-surface-close"]')?.click();
  }

  async function archiveSession(id: string) {
    setArchiving(true);
    try {
      await agents.ref(id).archive();
    } catch {
      toast.error(t("sessions.archiveFailed"));
    }
    setArchiveTarget(null);
    setArchiving(false);
    // Paseo can archive child sessions along with their parent.
    setAttempt((value) => value + 1);
  }

  useEffect(() => {
    let current = true;
    setFailed(false);
    setSessions(null);
    readSessions(agents).then(
      (rows) => current && setSessions(rows),
      () => current && setFailed(true),
    );
    return () => { current = false; };
  }, [agents, attempt]);

  if (!sessions) return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 12 }}>
      <Text style={s.small}>{failed ? t("sessions.error") : t("common.loading")}</Text>
      {failed && <Button theme={theme} label={t("prefs.button.retry")} icon="RotateCw" onPress={() => setAttempt(attempt + 1)} />}
    </View>
  );

  const all = { value: "*", label: t("prefs.option.all") };
  const providers = new Set<string>();
  const models = new Set<string>();
  const projects = new Map<string, string>();
  for (const row of sessions) {
    providers.add(row.provider);
    if (provider === "*" || row.provider === provider) models.add(row.model);
    projects.set(row.projectKey, row.projectName || t("sessions.noProject"));
  }

  const { rows, counts } = filterSessions(sessions, query, provider, model, project, status);
  const compact = layout.compact;
  const borderColor = ruleColor(c);
  const field = { flexGrow: 1, flexBasis: compact ? "100%" : 200, minWidth: 0 } as const;
  const projectColumn = { width: "25%" as const };
  const actionWidth = compact ? 44 : 84;
  const timeColumn = { width: compact ? 112 : 154, textAlign: "right" as const };

  return (
    <View ref={screen} style={{ flex: 1, backgroundColor: c.surface0 }}>
      <View style={{ flex: 1, width: "100%", maxWidth: 1080, alignSelf: "center", paddingHorizontal: compact ? 14 : 28 }}>
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 16, gap: 8 }}>
          {!compact && Platform.OS === "web" && (
            <Button theme={theme} label={t("sessions.back")} icon="ArrowLeft" onPress={goBack} />
          )}
          <View style={{ flexDirection: "row", alignItems: "center", flex: 1, minWidth: 0, borderWidth: 1, borderColor: focused ? c.accent : borderColor, borderRadius: 9, gap: 8, paddingHorizontal: 12, backgroundColor: c.surface1 }}>
            <Icon name="Search" size={16} color={c.foregroundMuted} />
            <TextInput
              accessibilityLabel={t("sessions.search")}
              placeholder={t("sessions.search")}
              placeholderTextColor={c.foregroundMuted}
              value={query}
              onChangeText={(query) => changeFilters({ ...filters, query })}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              autoCapitalize="none"
              style={[s.verb, { flex: 1, minWidth: 0, paddingVertical: 10, fontWeight: "400" }, { outlineStyle: "none" } as object]}
            />
          </View>
          <Button theme={theme} label={t("theme.reset")} icon="RotateCcw" onPress={() => changeFilters(null)} />
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", marginVertical: 10, borderRadius: 9, backgroundColor: c.surface1 }}>
          <View style={field}>
            <SettingsSelect
              label={t("sessions.provider")}
              value={provider}
              options={[all, ...Array.from(providers).sort().map((value) => ({ value, label: value }))]}
              onValueChange={(provider) => changeFilters({ ...filters, provider, model: "*" })}
            />
          </View>
          <View style={field}>
            <SettingsSelect
              label={t("sessions.model")}
              value={model}
              options={[all, ...Array.from(models).sort().map((value) => ({ value, label: value || t("sessions.unknown") }))]}
              onValueChange={(model) => changeFilters({ ...filters, model })}
            />
          </View>
          <View style={field}>
            <SettingsSelect
              label={t("sessions.project")}
              value={project}
              options={[all, ...Array.from(projects, ([value, label]) => ({ value, label }))]}
              onValueChange={(project) => changeFilters({ ...filters, project })}
            />
          </View>
        </View>
        <View style={{ alignItems: "flex-start", marginBottom: 12 }}>
          <Segmented<ArchiveFilter> theme={theme} value={status} onChange={(status) => changeFilters({ ...filters, status })} options={[
            ["all", "", `${all.label} ${counts.all}`],
            ["active", "", `${t("sessions.active")} ${counts.active}`],
            ["archived", "", `${t("sessions.archived")} ${counts.archived}`],
          ]} />
        </View>
        <View style={{ flexDirection: "row", paddingLeft: 10, paddingRight: status === "archived" ? 10 : 10 + actionWidth, gap: 10, paddingBottom: 6 }}>
          <Text style={[s.small, { flex: 1 }]}>{t("sessions.name")}</Text>
          {!compact && <Text style={[s.small, projectColumn]}>{t("sessions.project")}</Text>}
          <Text style={[s.small, timeColumn]}>{t("sessions.updated")}</Text>
        </View>
        <FlatList
          style={{ flex: 1 }}
          data={rows}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Text style={[s.small, { textAlign: "center", paddingVertical: 32 }]}>{t("sessions.empty")}</Text>}
          renderItem={({ item }) => (
            <View style={{ flexDirection: "row", alignItems: "center", borderTopWidth: 1, borderColor }}>
              <Pressable
                accessibilityRole="button"
                onPress={() => navigation?.openAgent({ agentId: item.id })}
                style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => ({
                  flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 10, padding: 10,
                  backgroundColor: pressed || hovered ? c.surface1 : undefined,
                })}
              >
                <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    {item.archived && <Icon name="Archive" size={14} color={c.foregroundMuted} />}
                    <Text numberOfLines={1} style={[s.verb, { flexShrink: 1 }]}>{item.title}</Text>
                  </View>
                  <Text numberOfLines={1} style={s.small}>{[item.provider, item.model, compact && projects.get(item.projectKey)].filter(Boolean).join(" · ")}</Text>
                </View>
                {!compact && <Text numberOfLines={1} style={[s.small, projectColumn]}>{projects.get(item.projectKey)}</Text>}
                <Text style={[s.small, timeColumn]}>{time.format(new Date(item.updatedAt))}</Text>
              </Pressable>
              {status !== "archived" && (
                <View style={{ width: actionWidth }}>
                  {!item.archived && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t("sessions.archive")}
                      onPress={() => setArchiveTarget(item)}
                      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => ({
                        height: 44, borderRadius: 8, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5,
                        backgroundColor: hovered || pressed ? c.surface2 : undefined,
                      })}
                    >
                      <Icon name="Archive" size={16} color={c.foregroundMuted} />
                      {!compact && <Text style={s.small}>{t("sessions.archive")}</Text>}
                    </Pressable>
                  )}
                </View>
              )}
            </View>
          )}
        />
      </View>
      <Modal title={t("sessions.archive")} open={!!archiveTarget} onOpenChange={(open) => {
        if (!open && !archiving) setArchiveTarget(null);
      }}>
        <Modal.Content>
          {archiveTarget && (
            <>
              <Text style={s.verb}>{t("sessions.archiveConfirm", { name: archiveTarget.title })}</Text>
              <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
                <Button theme={theme} label={t("sessions.cancel")} icon="X" disabled={archiving} onPress={() => setArchiveTarget(null)} />
                <Button theme={theme} label={t("sessions.archive")} icon="Archive" primary disabled={archiving} onPress={() => archiveSession(archiveTarget.id)} />
              </View>
            </>
          )}
        </Modal.Content>
      </Modal>
    </View>
  );
}
