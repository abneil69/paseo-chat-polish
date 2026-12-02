import type { ToolCallDetail } from "@getpaseo/protocol/agent-types";

export type DiffLine = { sign: " " | "+" | "-"; text: string; n?: number };

const CONTEXT = 3;
const MAX_MYERS_D = 1000;

const splitLines = (s: string | undefined) => (s ? s.replace(/\r\n/g, "\n").split("\n") : []);

/** Within each contiguous changed hunk, place deletions before insertions (standard unified diff order). */
function groupHunkOps(ops: readonly DiffLine[]): DiffLine[] {
  const out: DiffLine[] = [];
  let dels: DiffLine[] = [];
  let adds: DiffLine[] = [];
  const flush = () => {
    if (dels.length) out.push(...dels);
    if (adds.length) out.push(...adds);
    dels = [];
    adds = [];
  };
  for (const op of ops) {
    if (op.sign === "-") dels.push(op);
    else if (op.sign === "+") adds.push(op);
    else {
      flush();
      out.push(op);
    }
  }
  flush();
  return out;
}

/** Keeps changed lines plus up to `context` unchanged lines around each change. */
function withContext(ops: readonly DiffLine[], context = CONTEXT): DiffLine[] {
  const keep = new Uint8Array(ops.length);
  for (let i = 0; i < ops.length; i++) {
    if (ops[i]!.sign === " ") continue;
    const lo = Math.max(0, i - context);
    const hi = Math.min(ops.length - 1, i + context);
    for (let j = lo; j <= hi; j++) keep[j] = 1;
  }
  return ops.filter((_, i) => keep[i] === 1);
}

/** Shortest-edit-script line diff (Myers) on trimmed middle slices; falls back cleanly if edit distance exceeds `MAX_MYERS_D`. */
function myersDiff(a: readonly string[], b: readonly string[]): DiffLine[] {
  const n = a.length;
  const m = b.length;
  if (!n) return b.map((text) => ({ sign: "+", text }));
  if (!m) return a.map((text) => ({ sign: "-", text }));

  const limit = Math.min(n + m, MAX_MYERS_D);
  const offset = limit;
  const v = new Int32Array(2 * limit + 1);
  const trace: Int32Array[] = [];
  let foundD = -1;

  for (let d = 0; d <= limit; d++) {
    trace.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[offset + k - 1]! < v[offset + k + 1]!) ? v[offset + k + 1]! : v[offset + k - 1]! + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) {
        x++;
        y++;
      }
      v[offset + k] = x;
      if (x >= n && y >= m) {
        foundD = d;
        break;
      }
    }
    if (foundD !== -1) break;
  }

  if (foundD === -1) {
    return [...a.map((text) => ({ sign: "-" as const, text })), ...b.map((text) => ({ sign: "+" as const, text }))];
  }

  const rev: DiffLine[] = [];
  let x = n;
  let y = m;
  for (let d = foundD; d > 0; d--) {
    const prev = trace[d]!;
    const k = x - y;
    const prevK = k === -d || (k !== d && prev[offset + k - 1]! < prev[offset + k + 1]!) ? k + 1 : k - 1;
    const prevX = prev[offset + prevK]!;
    const prevY = prevX - prevK;
    while (x > prevX && y > prevY) {
      x--;
      y--;
      rev.push({ sign: " ", text: a[x]! });
    }
    if (x === prevX) {
      y--;
      rev.push({ sign: "+", text: b[y]! });
    } else {
      x--;
      rev.push({ sign: "-", text: a[x]! });
    }
  }
  while (x > 0 && y > 0) {
    x--;
    y--;
    rev.push({ sign: " ", text: a[x]! });
  }
  rev.reverse();
  return groupHunkOps(rev);
}

/** Line-level diff between `oldString` and `newString` when the provider omits `unifiedDiff` (e.g. ACP full-file diffs). */
function diffOldNew(oldString: string | undefined, newString: string | undefined): DiffLine[] {
  const oldLines = splitLines(oldString);
  const newLines = splitLines(newString);
  if (!oldLines.length) return newLines.map((text) => ({ sign: "+", text }));
  if (!newLines.length) return oldLines.map((text) => ({ sign: "-", text }));

  let prefix = 0;
  const maxPrefix = Math.min(oldLines.length, newLines.length);
  while (prefix < maxPrefix && oldLines[prefix] === newLines[prefix]) prefix++;

  let suffix = 0;
  const maxSuffix = Math.min(oldLines.length - prefix, newLines.length - prefix);
  while (suffix < maxSuffix && oldLines[oldLines.length - 1 - suffix] === newLines[newLines.length - 1 - suffix]) suffix++;

  if (prefix + suffix === oldLines.length && prefix + suffix === newLines.length) return [];

  const oldMid = oldLines.slice(prefix, oldLines.length - suffix);
  const newMid = newLines.slice(prefix, newLines.length - suffix);
  const lead = oldLines.slice(Math.max(0, prefix - CONTEXT), prefix).map((text) => ({ sign: " " as const, text }));
  const tail = oldLines.slice(oldLines.length - suffix, Math.min(oldLines.length, oldLines.length - suffix + CONTEXT)).map((text) => ({ sign: " " as const, text }));
  return withContext([...lead, ...myersDiff(oldMid, newMid), ...tail], CONTEXT);
}

/** Diff rows with the new-file line number (old-file number for deletions) taken from `@@` hunk headers. */
export function diffLines(d: Extract<ToolCallDetail, { type: "edit" }>): DiffLine[] {
  if (!d.unifiedDiff) return diffOldNew(d.oldString, d.newString);
  const out: DiffLine[] = [];
  let oldNo = 0;
  let newNo = 0;
  for (const l of d.unifiedDiff.split("\n")) {
    const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(l);
    if (hunk) {
      oldNo = Number(hunk[1]);
      newNo = Number(hunk[2]);
      continue;
    }
    if (l.startsWith("+++") || l.startsWith("---") || l.startsWith("\\")) continue;
    const sign = l[0] === "+" || l[0] === "-" ? l[0] : " ";
    const n = sign === "-" ? oldNo++ : sign === "+" ? newNo++ : (oldNo++, newNo++);
    out.push({ sign, text: l.slice(1), n: n || undefined });
  }
  return out;
}
