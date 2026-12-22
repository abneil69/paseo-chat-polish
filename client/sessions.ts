import type { PluginPaseoApi } from "@getpaseo/plugin/client";
import { z } from "zod";

export interface Session {
  id: string;
  title: string;
  provider: string;
  model: string;
  projectKey: string;
  projectName: string;
  archived: boolean;
  updatedAt: string;
}

export async function readSessions(agents: PluginPaseoApi["agents"]) {
  const sessions: Session[] = [];
  let cursor: string | undefined;
  do {
    // As in paseo ls, page by creation time so a running session cannot move past the cursor.
    const page = await agents.list({
      filter: { includeArchived: true, includeBackground: true },
      sort: [{ key: "created_at", direction: "desc" }],
      page: { limit: 200, cursor },
    });
    for (const { agent, project } of page.entries) {
      const saved = agent.model?.trim();
      sessions.push({
        id: agent.id,
        title: agent.title?.trim() || agent.id.slice(0, 8),
        provider: agent.provider,
        model: agent.runtimeInfo?.model?.trim() || (saved && saved.toLowerCase() !== "default" ? saved : ""),
        projectKey: project?.projectKey ?? "",
        projectName: project?.projectName ?? "",
        archived: !!agent.archivedAt,
        updatedAt: agent.updatedAt,
      });
    }
    cursor = page.pageInfo.nextCursor ?? undefined;
  } while (cursor);
  return sessions.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

const filterSchema = z.object({
  query: z.string(),
  provider: z.string(),
  model: z.string(),
  project: z.string(),
  status: z.enum(["all", "active", "archived"]),
});

export type SessionFilters = z.infer<typeof filterSchema>;
export type ArchiveFilter = SessionFilters["status"];
export const defaultSessionFilters: SessionFilters = { query: "", provider: "*", model: "*", project: "*", status: "active" };

// Keep search text on this client. Native clients have no localStorage.
const memoryFilters = new Map<string, SessionFilters>();
const filterKey = (hostId: string) => `chat-polish.sessionFilters.${hostId}`;

export function readSessionFilters(hostId: string): SessionFilters {
  const cached = memoryFilters.get(hostId);
  if (cached) return cached;

  try {
    const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(filterKey(hostId));
    return raw ? filterSchema.parse(JSON.parse(raw)) : defaultSessionFilters;
  } catch {
    return defaultSessionFilters;
  }
}

export function saveSessionFilters(hostId: string, filters: SessionFilters | null) {
  memoryFilters.set(hostId, filters ?? defaultSessionFilters);
  try {
    if (typeof localStorage === "undefined") return;
    if (filters) localStorage.setItem(filterKey(hostId), JSON.stringify(filters));
    else localStorage.removeItem(filterKey(hostId));
    memoryFilters.delete(hostId);
  } catch {
    // Storage blocked or full. Retain this window's selection in memory.
  }
}

export function filterSessions(sessions: Session[], query: string, provider: string, model: string, project: string, status: ArchiveFilter) {
  const search = query.trim().toLowerCase();
  const matches = sessions.filter((row) =>
    (provider === "*" || row.provider === provider) &&
    (model === "*" || row.model === model) &&
    (project === "*" || row.projectKey === project) &&
    row.title.toLowerCase().includes(search)
  );
  const archived = matches.filter((row) => row.archived).length;
  return {
    rows: status === "all" ? matches : matches.filter((row) => row.archived === (status === "archived")),
    counts: { all: matches.length, active: matches.length - archived, archived },
  };
}
