// Floating HSV color palette board for the Theme page; desktop/web only (zero lib.dom dependency).
import { Platform } from "react-native";
import { hexToHsv, hsvToHex } from "./color";

interface PointerLikeEvent {
  clientX: number;
  clientY: number;
  target: unknown;
  preventDefault(): void;
  stopPropagation(): void;
}

interface KeyLikeEvent {
  key: string;
  preventDefault(): void;
}

interface PanelElement {
  style: Record<string, string>;
  textContent: string | null;
  title: string;
  appendChild(child: PanelElement): void;
  remove(): void;
  contains(target: unknown): boolean;
  getBoundingClientRect(): { left: number; top: number; width: number; height: number };
  addEventListener(type: "pointerdown" | "click", listener: (e: PointerLikeEvent) => void): void;
}

interface PanelDocument {
  createElement(tag: "div" | "button" | "span"): PanelElement;
  body: { appendChild(el: PanelElement): void } | null;
  addEventListener(type: "pointerdown" | "pointermove" | "pointerup", listener: (e: PointerLikeEvent) => void, capture?: boolean): void;
  removeEventListener(type: "pointerdown" | "pointermove" | "pointerup", listener: (e: PointerLikeEvent) => void, capture?: boolean): void;
  addEventListener(type: "keydown", listener: (e: KeyLikeEvent) => void, capture?: boolean): void;
  removeEventListener(type: "keydown", listener: (e: KeyLikeEvent) => void, capture?: boolean): void;
}

interface PanelWindow {
  innerWidth: number;
  innerHeight: number;
}

declare const document: PanelDocument | undefined;
declare const window: PanelWindow | undefined;
declare function setTimeout(cb: () => void, ms: number): number;
declare function clearTimeout(id: number): void;

export const canPickColor = Platform.OS === "web";

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

const SWATCHES = [
  "#ffffff",
  "#efeee9",
  "#d6d3ca",
  "#71717a",
  "#23272e",
  "#18181b",
  "#e85d04",
  "#d97757",
  "#20744a",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
];

let activeClose: (() => void) | undefined;
let activeKey: string | undefined;

export function closeColorPicker() {
  activeClose?.();
}

/**
 * Opens an anchored floating HSV color palette board and streams every click/drag update to `onPick` in real time.
 */
export function openColorPicker(
  initialHex: string,
  onPick: (hex: string) => void,
  anchor?: { x?: number; y?: number; key?: string },
) {
  if (Platform.OS !== "web" || typeof document === "undefined" || !document.body) return;
  const sameKey = anchor?.key && anchor.key === activeKey;
  activeClose?.();
  if (sameKey) return;

  let [h, s, v] = hexToHsv(initialHex);

  const PANEL_W = 236;
  const PANEL_H = 264;
  const vw = window?.innerWidth ?? 1200;
  const vh = window?.innerHeight ?? 800;
  const left = clamp(Math.round((anchor?.x ?? 24) - 24), 12, Math.max(12, vw - PANEL_W - 12));
  const rawTop = Math.round((anchor?.y ?? 24) + 14);
  const top = rawTop + PANEL_H + 12 <= vh ? rawTop : clamp(Math.round((anchor?.y ?? 24) - PANEL_H - 14), 12, Math.max(12, vh - PANEL_H - 12));

  const panel = document.createElement("div");
  Object.assign(panel.style, {
    position: "fixed",
    left: `${left}px`,
    top: `${top}px`,
    width: `${PANEL_W}px`,
    padding: "10px",
    boxSizing: "border-box",
    borderRadius: "12px",
    backgroundColor: "var(--colors-surface1, #1e2120)",
    border: "1px solid var(--colors-border, #3a3d3c)",
    boxShadow: "0 12px 32px rgba(0, 0, 0, 0.32)",
    zIndex: "2147483000",
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    userSelect: "none",
    fontFamily: "var(--paseo-ui-font, system-ui, sans-serif)",
  });

  // 2D Saturation × Brightness board.
  const svBox = document.createElement("div");
  Object.assign(svBox.style, {
    position: "relative",
    width: "100%",
    height: "144px",
    borderRadius: "8px",
    overflow: "hidden",
    cursor: "crosshair",
    border: "1px solid rgba(128, 128, 128, 0.25)",
  });
  const svWhite = document.createElement("div");
  Object.assign(svWhite.style, {
    position: "absolute",
    inset: "0",
    background: "linear-gradient(to right, #ffffff, rgba(255, 255, 255, 0))",
    pointerEvents: "none",
  });
  const svBlack = document.createElement("div");
  Object.assign(svBlack.style, {
    position: "absolute",
    inset: "0",
    background: "linear-gradient(to top, #000000, rgba(0, 0, 0, 0))",
    pointerEvents: "none",
  });
  const svThumb = document.createElement("div");
  Object.assign(svThumb.style, {
    position: "absolute",
    width: "14px",
    height: "14px",
    borderRadius: "999px",
    border: "2px solid #ffffff",
    boxShadow: "0 0 0 1px rgba(0, 0, 0, 0.45), 0 1px 4px rgba(0, 0, 0, 0.35)",
    transform: "translate(-50%, -50%)",
    pointerEvents: "none",
  });
  svBox.appendChild(svWhite);
  svBox.appendChild(svBlack);
  svBox.appendChild(svThumb);

  // Horizontal Hue slider.
  const hueBar = document.createElement("div");
  Object.assign(hueBar.style, {
    position: "relative",
    width: "100%",
    height: "14px",
    borderRadius: "999px",
    cursor: "ew-resize",
    background: "linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)",
    border: "1px solid rgba(128, 128, 128, 0.25)",
  });
  const hueThumb = document.createElement("div");
  Object.assign(hueThumb.style, {
    position: "absolute",
    top: "50%",
    width: "14px",
    height: "14px",
    borderRadius: "999px",
    border: "2px solid #ffffff",
    boxShadow: "0 0 0 1px rgba(0, 0, 0, 0.45)",
    transform: "translate(-50%, -50%)",
    pointerEvents: "none",
  });
  hueBar.appendChild(hueThumb);

  // Quick preset swatches row.
  const swatchRow = document.createElement("div");
  Object.assign(swatchRow.style, {
    display: "grid",
    gridTemplateColumns: "repeat(6, 1fr)",
    gap: "6px",
  });

  // Live preview + hex readout footer.
  const footer = document.createElement("div");
  Object.assign(footer.style, {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  });
  const previewDot = document.createElement("div");
  Object.assign(previewDot.style, {
    width: "20px",
    height: "20px",
    borderRadius: "6px",
    border: "1px solid var(--colors-border, #3a3d3c)",
    flexShrink: "0",
  });
  const hexLabel = document.createElement("span");
  Object.assign(hexLabel.style, {
    fontSize: "12px",
    fontFamily: "var(--cp-mono, ui-monospace, SFMono-Regular, Menlo, monospace)",
    color: "var(--colors-foreground, #fafafa)",
    flex: "1",
  });
  footer.appendChild(previewDot);
  footer.appendChild(hexLabel);

  const render = (emit: boolean) => {
    const pureHue = hsvToHex(h, 1, 1);
    const currentHex = hsvToHex(h, s, v);
    svBox.style.backgroundColor = pureHue;
    svThumb.style.left = `${s * 100}%`;
    svThumb.style.top = `${(1 - v) * 100}%`;
    svThumb.style.backgroundColor = currentHex;
    hueThumb.style.left = `${(h / 360) * 100}%`;
    hueThumb.style.backgroundColor = pureHue;
    previewDot.style.backgroundColor = currentHex;
    hexLabel.textContent = currentHex;
    if (emit) onPick(currentHex);
  };

  for (const sw of SWATCHES) {
    const btn = document.createElement("button");
    btn.title = sw;
    Object.assign(btn.style, {
      height: "18px",
      borderRadius: "5px",
      backgroundColor: sw,
      border: "1px solid rgba(128, 128, 128, 0.35)",
      cursor: "pointer",
      padding: "0",
    });
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      [h, s, v] = hexToHsv(sw);
      render(true);
    });
    swatchRow.appendChild(btn);
  }

  let dragMode: "sv" | "hue" | undefined;
  const updateFromPointer = (e: PointerLikeEvent) => {
    if (dragMode === "sv") {
      const rect = svBox.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      s = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      v = clamp(1 - (e.clientY - rect.top) / rect.height, 0, 1);
      render(true);
    } else if (dragMode === "hue") {
      const rect = hueBar.getBoundingClientRect();
      if (rect.width <= 0) return;
      h = clamp((e.clientX - rect.left) / rect.width, 0, 1) * 360;
      render(true);
    }
  };

  svBox.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragMode = "sv";
    updateFromPointer(e);
  });
  hueBar.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragMode = "hue";
    updateFromPointer(e);
  });

  const onMove = (e: PointerLikeEvent) => {
    if (!dragMode) return;
    e.preventDefault();
    updateFromPointer(e);
  };
  const onUp = () => {
    dragMode = undefined;
  };
  const onOutside = (e: PointerLikeEvent) => {
    if (!panel.contains(e.target)) close();
  };
  const onKey = (e: KeyLikeEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  };

  let outsideTimer: number | undefined;
  let outsideBound = false;
  const close = () => {
    if (outsideTimer !== undefined) clearTimeout(outsideTimer);
    document.removeEventListener("pointermove", onMove, true);
    document.removeEventListener("pointerup", onUp, true);
    if (outsideBound) document.removeEventListener("pointerdown", onOutside, true);
    document.removeEventListener("keydown", onKey, true);
    panel.remove();
    if (activeClose === close) {
      activeClose = undefined;
      activeKey = undefined;
    }
  };

  panel.appendChild(svBox);
  panel.appendChild(hueBar);
  panel.appendChild(swatchRow);
  panel.appendChild(footer);
  document.body.appendChild(panel);
  render(false);

  document.addEventListener("pointermove", onMove, true);
  document.addEventListener("pointerup", onUp, true);
  document.addEventListener("keydown", onKey, true);
  outsideTimer = setTimeout(() => {
    outsideTimer = undefined;
    outsideBound = true;
    document.addEventListener("pointerdown", onOutside, true);
  }, 0);

  activeClose = close;
  activeKey = anchor?.key;
}
