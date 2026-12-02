import { Platform } from "react-native";
import type { DomElement, KeyEvent } from "./dom";

interface ComposerInput extends DomElement {
  value: string;
  selectionStart: number;
  selectionEnd: number;
  selectionDirection: "forward" | "backward" | "none";
  setSelectionRange(start: number, end: number, direction?: ComposerInput["selectionDirection"]): void;
}

interface EditEvent {
  target: DomElement | null;
  defaultPrevented: boolean;
  isComposing: boolean;
  preventDefault(): void;
}

type InputEvent = EditEvent & { inputType: string };
type TabEvent = EditEvent & KeyEvent & { keyCode: number; stopImmediatePropagation(): void };

declare const document: {
  addEventListener(type: "beforeinput", cb: (event: InputEvent) => void): void;
  removeEventListener(type: "beforeinput", cb: (event: InputEvent) => void): void;
  querySelectorAll(selector: string): ArrayLike<DomElement>;
  execCommand(command: string, showUI: boolean, text: string): boolean;
};

declare const window: {
  addEventListener(type: "keydown", cb: (event: TabEvent) => void, capture: boolean): void;
  removeEventListener(type: "keydown", cb: (event: TabEvent) => void, capture: boolean): void;
};

const marker = /^([ \t]*)([-*+]|\d{1,9}\.|\d+(?:\.\d+)+\.?)([ \t]+)/;
const indent = "    ";

function nextMarker(bullet: string) {
  return bullet.replace(/(\d+)(\.?)$/, (_, last: string, dot: string) => String(Number(last) + 1) + dot);
}

const fenceLine = /^[ \t]*(`{3,}|~{3,})(.*)$/;

function touchesFence(value: string, lineStart: number, end: number) {
  let open = "";
  for (const line of value.slice(0, lineStart).split("\n")) {
    const fence = fenceLine.exec(line);
    if (!fence) continue;
    const [, run, info] = fence;
    if (!open) {
      if (run[0] === "~" || !info.includes("`")) open = run;
    } else if (run.startsWith(open) && !info.trim()) {
      open = "";
    }
  }
  return !!open || value.slice(lineStart, end).split("\n").some(line => fenceLine.test(line));
}

function followingItems(value: string, lineEnd: number) {
  const lines: string[] = [];
  let end = lineEnd;
  while (end < value.length) {
    const newline = value.indexOf("\n", end + 1);
    const nextEnd = newline < 0 ? value.length : newline;
    const line = value.slice(end + 1, nextEnd);
    if (!marker.test(line)) break;
    lines.push(line);
    end = nextEnd;
  }
  return { lines, end };
}

function indentWidth(line: string) {
  return line.match(/^[ \t]*/)![0].replace(/\t/g, indent).length;
}

// Keep the nearest preceding item at each indentation level, including unordered parents.
function numberLines(before: string, lines: string[]) {
  const levels: { width: number; path: number[] }[] = [];
  function visit(line: string, renumber: boolean) {
    const match = marker.exec(line);
    if (!match) {
      levels.length = 0;
      return line;
    }

    const [, spaces, bullet] = match;
    const width = indentWidth(spaces);
    while (levels.length && levels[levels.length - 1].width > width) levels.pop();
    const sibling = levels[levels.length - 1]?.width === width ? levels.pop() : undefined;
    const parent = levels[levels.length - 1];
    let path = /^\d/.test(bullet) ? bullet.split(".").filter(Boolean).map(Number) : [];
    if (renumber && path.length) {
      const prefix = parent?.path ?? [];
      const previous = sibling?.path.at(-1);
      const number = previous !== undefined ? previous + 1 : parent ? 1 : path[0];
      path = [...prefix, number];
      const label = path.join(".") + (path.length === 1 ? "." : "");
      line = spaces + label + line.slice(spaces.length + bullet.length);
    }
    levels.push({ width, path });
    return line;
  }

  for (const line of before.split("\n")) visit(line, false);
  return lines.map(line => visit(line, true));
}

function isComposer(target: DomElement | null): target is ComposerInput {
  return !!target?.matches?.('[data-testid="message-input-root"] textarea[data-composer-input]:read-write');
}

// A native edit updates Paseo's draft and participates in the textarea's undo history.
function replace(input: ComposerInput, start: number, end: number, text: string) {
  const { selectionStart, selectionEnd, selectionDirection } = input;
  input.setSelectionRange(start, end);
  if (document.execCommand(text ? "insertText" : "delete", false, text)) return true;

  input.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
  return false;
}

function continueList(event: InputEvent) {
  // Only a line break that Paseo actually allows reaches beforeinput. Send shortcuts never get here.
  if (event.inputType !== "insertLineBreak" && event.inputType !== "insertParagraph") return;
  const input = event.target;
  if (event.defaultPrevented || event.isComposing || !isComposer(input)) return;

  const { value, selectionStart: start, selectionEnd: end } = input;
  const lineStart = value.slice(0, start).lastIndexOf("\n") + 1;
  const lineEnd = value.indexOf("\n", start);
  const line = value.slice(lineStart, lineEnd < 0 ? value.length : lineEnd);
  const match = marker.exec(line);
  if (!match || start < lineStart + match[0].length || touchesFence(value, lineStart, end)) return;

  const [, spaces, bullet] = match;
  const nextBullet = nextMarker(bullet);
  const empty = start === end && !line.slice(match[0].length).trim();
  if (empty) {
    if (replace(input, lineStart, lineStart + line.length, "")) event.preventDefault();
    return;
  }

  const prefix = "\n" + spaces + nextBullet + " ";
  let text = prefix;
  let replaceEnd = end;
  if (/^\d/.test(bullet)) {
    const newline = value.indexOf("\n", end);
    const tailStart = newline < 0 ? value.length : newline;
    const following = followingItems(value, tailStart);
    if (following.lines.length) {
      const restOfLine = value.slice(end, tailStart);
      const before = value.slice(0, start) + prefix + restOfLine;
      const numbered = numberLines(before, following.lines);
      text += restOfLine + "\n" + numbered.join("\n");
      replaceEnd = following.end;
    }
  }
  if (!replace(input, start, replaceEnd, text)) return;
  input.setSelectionRange(start + prefix.length, start + prefix.length);
  event.preventDefault();
}

function indentList(event: TabEvent) {
  if (event.key !== "Tab" || event.metaKey || event.ctrlKey || event.altKey || event.isComposing || event.keyCode === 229 || event.defaultPrevented) return;
  const input = event.target;
  if (!isComposer(input)) return;

  const { value, selectionStart: start, selectionEnd: end, selectionDirection } = input;
  const lineStart = value.slice(0, start).lastIndexOf("\n") + 1;
  // A selection ending at the next line's first column excludes that line.
  const newline = value.indexOf("\n", end > start ? end - 1 : end);
  const lineEnd = newline < 0 ? value.length : newline;
  const lines = value.slice(lineStart, lineEnd).split("\n");
  if (!lines.some(line => marker.test(line)) || touchesFence(value, lineStart, lineEnd)) return;
  if (Array.from(document.querySelectorAll('[data-testid="composer-autocomplete-popover"], [data-cp-mention-group]')).some(el => el.getBoundingClientRect().height > 0)) return;

  const shiftLine = (line: string) => {
    if (event.shiftKey) return line.replace(/^(?:\t| {1,4})/, "");
    return line ? indent + line : line;
  };
  const edited = lines.map(shiftLine);
  if (edited.every((line, i) => line === lines[i])) return;

  // The selection may end inside a subtree. Include remaining descendants of its selected parents.
  let parentWidth = Infinity;
  for (const line of lines) {
    if (!marker.test(line)) parentWidth = Infinity;
    else parentWidth = Math.min(parentWidth, indentWidth(line));
  }
  const following = followingItems(value, lineEnd);
  let movedCount = lines.length;
  let movingChildren = true;
  for (const line of following.lines) {
    if (indentWidth(line) <= parentWidth) movingChildren = false;
    if (movingChildren) movedCount++;
    edited.push(movingChildren ? shiftLine(line) : line);
  }

  const movesOrderedItem = edited.slice(0, movedCount).some(line => /^\d/.test(marker.exec(line)?.[2] ?? ""));
  const numbered = movesOrderedItem ? numberLines(value.slice(0, Math.max(0, lineStart - 1)), edited) : edited;
  if (!replace(input, lineStart, following.end, numbered.join("\n"))) return;
  const selected = numbered.slice(0, lines.length);
  const firstDelta = selected[0].length - lines[0].length;
  const selectedEnd = lineStart + selected.join("\n").length;
  const lastLineStart = selectedEnd - selected[selected.length - 1].length;
  input.setSelectionRange(Math.max(lineStart, start + firstDelta), Math.max(lastLineStart, end + selectedEnd - lineEnd), selectionDirection);
  event.preventDefault();
  event.stopImmediatePropagation();
}

export function bindComposerLists() {
  if (Platform.OS !== "web") return () => {};
  document.addEventListener("beforeinput", continueList);
  window.addEventListener("keydown", indentList, true);
  return () => {
    document.removeEventListener("beforeinput", continueList);
    window.removeEventListener("keydown", indentList, true);
  };
}
