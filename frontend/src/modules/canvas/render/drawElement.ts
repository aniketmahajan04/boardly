import getStroke from "perfect-freehand";
import type { RoughCanvas } from "roughjs/bin/canvas";
import type { Options as RoughOptions } from "roughjs/bin/core";
import {
  getElementBounds,
  getResizeHandles,
  HANDLE_SCREEN_SIZE,
} from "../geometry";
import type {
  ElementDto,
  FillMode,
  Pt,
  ThemeSwatch,
  Viewport,
} from "../types";

/** Clean sans-serif font stack used for standard text elements. */
export const CLEAN_FONT_FAMILY = '"Geist Variable", sans-serif';

/** Handwritten font stack used when a text element has sketchy style enabled. */
export const HAND_FONT_FAMILY = '"Caveat", "Segoe Print", "Bradley Hand", cursive';

/** Text size presets mapped onto `style.strokeWidth` (fontSize = strokeWidth * 4). */
export const TEXT_SIZE_PRESETS = [
  { label: "SM", ariaLabel: "Small text", strokeWidth: 4, fontSize: 16 },
  { label: "MD", ariaLabel: "Medium text", strokeWidth: 6, fontSize: 24 },
  { label: "XL", ariaLabel: "Extra large text", strokeWidth: 10, fontSize: 40 },
] as const;

/** Line height multiplier shared between canvas text rendering and the textarea editor. */
export const TEXT_LINE_HEIGHT = 1.25;

/** Computes the rendered font size of a text element from its box height or strokeWidth. */
export function getTextFontSize(el: ElementDto): number {
  const lineCount = Math.max(1, (el.text ?? "").split("\n").length);
  if (el.h > 0) {
    return Math.max(8, el.h / (lineCount * TEXT_LINE_HEIGHT));
  }
  return Math.max(16, el.style.strokeWidth * 4);
}

/** Returns the font family string for a text element based on its style. */
export function getTextFontFamily(sketchy: boolean): string {
  return sketchy ? HAND_FONT_FAMILY : CLEAN_FONT_FAMILY;
}

/** Default theme-aware background token for newly placed sticky notes. */
export const DEFAULT_STICKY_FILL = "var(--card)";

/** Sticky note background swatches derived purely from the app's CSS theme variables. */
export const STICKY_SWATCHES: readonly ThemeSwatch[] = [
  { label: "Card", token: "var(--card)" },
  { label: "Muted", token: "var(--muted)" },
  { label: "Stone", token: "color-mix(in oklch, var(--chart-1) 35%, var(--card))" },
  { label: "Slate", token: "color-mix(in oklch, var(--chart-3) 22%, var(--card))" },
  { label: "Accent", token: "color-mix(in oklch, var(--sidebar-primary) 20%, var(--card))" },
  { label: "Rose", token: "color-mix(in oklch, var(--destructive) 18%, var(--card))" },
];

/** Default padding inside a sticky note card in world pixels. */
export const STICKY_PADDING = 14;

/** Default width and height of a newly created sticky note in world pixels. */
export const STICKY_DEFAULT_SIZE = { w: 180, h: 180 } as const;

/** Default stroke token: automatically resolves to dark ink in light mode and light ink in dark mode. */
export const DEFAULT_STROKE_TOKEN = "var(--foreground)";

/** Built-in stroke color swatches strictly mapped to the app's CSS theme variables. */
export const THEME_SWATCHES: readonly ThemeSwatch[] = [
  { label: "Ink (theme)", token: "var(--foreground)" },
  { label: "Muted", token: "var(--muted-foreground)" },
  { label: "Subtle", token: "var(--chart-1)" },
  { label: "Mid", token: "var(--chart-3)" },
  { label: "Accent", token: "var(--sidebar-primary)" },
  { label: "Destructive", token: "var(--destructive)" },
];

/** Builds a theme-aware translucent "soft" fill string from any stroke token/color. */
export function buildSoftFill(strokeColor: string): string {
  return `color-mix(in oklch, ${strokeColor} 18%, transparent)`;
}

/** Infers whether an element's `style.fill` represents none, solid, or soft fill. */
export function getFillMode(fill: string | null): FillMode {
  if (!fill) return "none";
  if (fill.startsWith("color-mix(")) return "soft";
  return "solid";
}

/** Derives the next `fill` value when switching fill mode or stroke color. */
export function resolveFillForMode(mode: FillMode, strokeColor: string): string | null {
  if (mode === "none") return null;
  if (mode === "soft") return buildSoftFill(strokeColor);
  return strokeColor;
}

/** Resolved theme colors read via getComputedStyle for Canvas 2D drawing. */
export interface ThemeCanvasColors {
  background: string;
  foreground: string;
  dotGrid: string;
  selectionStroke: string;
  handleFill: string;
  handleStroke: string;
}

/** Cached CSS color resolver backed by a hidden probe node and getComputedStyle. */
export interface ColorResolver {
  resolve: (cssColor: string) => string;
  invalidate: () => void;
}

/**
 * Creates a color resolver that turns CSS variables (e.g. "var(--foreground)")
 * and CSS functions (e.g. "color-mix(...)") into concrete colors using getComputedStyle.
 */
export function createColorResolver(host: HTMLElement | null): ColorResolver {
  const cache = new Map<string, string>();
  let probe: HTMLSpanElement | null = null;

  const ensureProbe = (): HTMLSpanElement | null => {
    if (probe && probe.isConnected) return probe;
    if (typeof document === "undefined") return null;
    const parent = host ?? document.body;
    if (!parent) return null;

    const el = document.createElement("span");
    el.setAttribute("aria-hidden", "true");
    el.style.position = "absolute";
    el.style.width = "0";
    el.style.height = "0";
    el.style.overflow = "hidden";
    el.style.pointerEvents = "none";
    el.style.visibility = "hidden";
    parent.appendChild(el);
    probe = el;
    return el;
  };

  const resolve = (cssColor: string): string => {
    const cached = cache.get(cssColor);
    if (cached !== undefined) return cached;

    if (typeof window === "undefined") return cssColor;

    // Fast path when a token like "var(--foreground)" can be resolved via probe style.
    const probeEl = ensureProbe();
    if (probeEl) {
      probeEl.style.color = "";
      probeEl.style.color = cssColor;
      if (probeEl.style.color) {
        const computed = window.getComputedStyle(probeEl).color;
        if (computed) {
          cache.set(cssColor, computed);
          return computed;
        }
      }
    }

    // Fallback: directly inspect CSS custom property on documentElement.
    const varMatch = /^var\(\s*(--[^,\s)]+)\s*\)$/.exec(cssColor.trim());
    if (varMatch) {
      const value = window
        .getComputedStyle(document.documentElement)
        .getPropertyValue(varMatch[1])
        .trim();
      if (value) {
        cache.set(cssColor, value);
        return value;
      }
    }

    return cssColor;
  };

  return {
    resolve,
    invalidate: () => {
      cache.clear();
    },
  };
}

/** Reads all canvas chrome/grid/selection colors from the active CSS theme tokens. */
export function readThemeCanvasColors(resolver: ColorResolver): ThemeCanvasColors {
  return {
    background: resolver.resolve("var(--background)"),
    foreground: resolver.resolve("var(--foreground)"),
    dotGrid: resolver.resolve(
      "color-mix(in oklch, var(--muted-foreground) 30%, transparent)",
    ),
    selectionStroke: resolver.resolve("var(--ring)"),
    handleFill: resolver.resolve("var(--background)"),
    handleStroke: resolver.resolve("var(--primary)"),
  };
}

/**
 * Draws the subtle world-space dot grid across the visible viewport.
 * Automatically doubles grid spacing when zoomed far out so dots never clutter.
 */
export function drawDotGrid(
  ctx: CanvasRenderingContext2D,
  widthCss: number,
  heightCss: number,
  viewport: Viewport,
  dotColor: string,
): void {
  let spacing = 24;
  while (spacing * viewport.zoom < 12) {
    spacing *= 2;
  }

  const worldLeft = -viewport.x / viewport.zoom;
  const worldTop = -viewport.y / viewport.zoom;
  const worldRight = worldLeft + widthCss / viewport.zoom;
  const worldBottom = worldTop + heightCss / viewport.zoom;

  const startX = Math.floor(worldLeft / spacing) * spacing;
  const startY = Math.floor(worldTop / spacing) * spacing;
  const dotRadius = Math.max(0.85, Math.min(1.4, 1.15 * Math.sqrt(viewport.zoom)));

  ctx.save();
  ctx.translate(viewport.x, viewport.y);
  ctx.scale(viewport.zoom, viewport.zoom);
  ctx.fillStyle = dotColor;

  const worldDotR = dotRadius / viewport.zoom;
  ctx.beginPath();
  for (let gx = startX; gx <= worldRight; gx += spacing) {
    for (let gy = startY; gy <= worldBottom; gy += spacing) {
      ctx.moveTo(gx + worldDotR, gy);
      ctx.arc(gx, gy, worldDotR, 0, Math.PI * 2);
    }
  }
  ctx.fill();
  ctx.restore();
}

/** Draws a smooth freehand stroke polygon generated by perfect-freehand. */
function drawPencilStroke(
  ctx: CanvasRenderingContext2D,
  points: readonly Pt[],
  strokeColor: string,
  strokeWidth: number,
  sketchy: boolean,
): void {
  if (points.length === 0) return;

  ctx.fillStyle = strokeColor;

  if (points.length === 1) {
    ctx.beginPath();
    ctx.arc(points[0][0], points[0][1], Math.max(1, strokeWidth / 2), 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  const outline = getStroke(
    points.map(([x, y]) => [x, y]),
    {
      size: Math.max(2, strokeWidth * 2),
      thinning: sketchy ? 0.45 : 0.15,
      smoothing: sketchy ? 0.45 : 0.65,
      streamline: sketchy ? 0.4 : 0.55,
      simulatePressure: true,
      last: true,
    },
  );

  if (outline.length < 3) {
    ctx.beginPath();
    ctx.arc(points[0][0], points[0][1], Math.max(1, strokeWidth / 2), 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Trace smooth quadratic curves through midpoints of the outline polygon.
  ctx.beginPath();
  ctx.moveTo(outline[0][0], outline[0][1]);
  for (let i = 0; i < outline.length; i++) {
    const [x0, y0] = outline[i];
    const [x1, y1] = outline[(i + 1) % outline.length];
    ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
  }
  ctx.closePath();
  ctx.fill();
}

/** Draws a clean (crisp geometric) rectangle, ellipse, or line on Canvas 2D. */
function drawCleanShape(
  ctx: CanvasRenderingContext2D,
  el: ElementDto,
  stroke: string,
  fill: string | null,
): void {
  const b = getElementBounds(el);

  ctx.strokeStyle = stroke;
  ctx.lineWidth = el.style.strokeWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (el.type === "rect") {
    if (b.w < 0.2 && b.h < 0.2) return;
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    return;
  }

  if (el.type === "ellipse") {
    if (b.w < 0.2 && b.h < 0.2) return;
    ctx.beginPath();
    ctx.ellipse(
      b.x + b.w / 2,
      b.y + b.h / 2,
      Math.max(0.5, b.w / 2),
      Math.max(0.5, b.h / 2),
      0,
      0,
      Math.PI * 2,
    );
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.stroke();
    return;
  }

  if (el.type === "triangle") {
    if (b.w < 0.2 && b.h < 0.2) return;
    ctx.beginPath();
    ctx.moveTo(b.x + b.w / 2, b.y);
    ctx.lineTo(b.x + b.w, b.y + b.h);
    ctx.lineTo(b.x, b.y + b.h);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.stroke();
    return;
  }

  if (el.type === "line" && el.points.length >= 2) {
    ctx.beginPath();
    ctx.moveTo(el.points[0][0], el.points[0][1]);
    for (let i = 1; i < el.points.length; i++) {
      ctx.lineTo(el.points[i][0], el.points[i][1]);
    }
    ctx.stroke();
  }
}

/** Draws a hand-drawn (sketchy) rectangle, ellipse, or line using roughjs + fixed seed. */
function drawSketchyShape(
  rc: RoughCanvas,
  el: ElementDto,
  stroke: string,
  fill: string | null,
): void {
  const b = getElementBounds(el);
  const options: RoughOptions = {
    seed: el.style.seed,
    stroke,
    strokeWidth: el.style.strokeWidth,
    roughness: 1.35,
    bowing: 1.1,
    ...(fill ? { fill, fillStyle: "solid" } : {}),
  };

  if (el.type === "rect") {
    if (b.w < 0.5 && b.h < 0.5) return;
    rc.rectangle(b.x, b.y, Math.max(1, b.w), Math.max(1, b.h), options);
    return;
  }

  if (el.type === "ellipse") {
    if (b.w < 0.5 && b.h < 0.5) return;
    rc.ellipse(
      b.x + b.w / 2,
      b.y + b.h / 2,
      Math.max(1, b.w),
      Math.max(1, b.h),
      options,
    );
    return;
  }

  if (el.type === "triangle") {
    if (b.w < 0.5 && b.h < 0.5) return;
    rc.polygon(
      [
        [b.x + b.w / 2, b.y],
        [b.x + b.w, b.y + b.h],
        [b.x, b.y + b.h],
      ],
      options,
    );
    return;
  }

  if (el.type === "line" && el.points.length >= 2) {
    if (el.points.length === 2) {
      const [p0, p1] = el.points;
      rc.line(p0[0], p0[1], p1[0], p1[1], options);
    } else {
      rc.linearPath(
        el.points.map(([x, y]) => [x, y]),
        options,
      );
    }
  }
}

/** Wraps text into lines that fit within `maxWidth` on the given canvas context. */
function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const result: string[] = [];
  for (const paragraph of text.split("\n")) {
    if (!paragraph) {
      result.push("");
      continue;
    }
    const words = paragraph.split(" ");
    let currentLine = "";
    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth || !currentLine) {
        currentLine = candidate;
      } else {
        result.push(currentLine);
        currentLine = word;
      }
    }
    if (currentLine) result.push(currentLine);
  }
  return result;
}

/** Draws a sticky note card with theme-matched surface, border, shadow, and wrapped text. */
function drawStickyNote(
  ctx: CanvasRenderingContext2D,
  rc: RoughCanvas,
  el: ElementDto,
  stroke: string,
  fill: string,
  resolveColor: (cssColor: string) => string,
  hideText: boolean,
): void {
  const b = getElementBounds(el);
  const borderColor = resolveColor(
    "color-mix(in oklch, var(--foreground) 14%, transparent)",
  );
  const shadowColor = resolveColor(
    "color-mix(in oklch, var(--foreground) 12%, transparent)",
  );
  const placeholderColor = resolveColor("var(--muted-foreground)");

  ctx.save();
  ctx.shadowColor = shadowColor;
  ctx.shadowBlur = 12;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 4;

  if (el.style.sketchy) {
    rc.rectangle(b.x, b.y, Math.max(1, b.w), Math.max(1, b.h), {
      seed: el.style.seed,
      fill,
      fillStyle: "solid",
      stroke: borderColor,
      strokeWidth: 1.5,
      roughness: 1.1,
      bowing: 0.9,
    });
  } else {
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 12);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();

  if (hideText) return;

  const fontSize = Math.max(16, el.style.strokeWidth * 4);
  const content = el.text ?? "";
  const isEmpty = content.trim().length === 0;
  const displayText = isEmpty ? "Double-click to write..." : content;
  const maxWidth = Math.max(24, b.w - STICKY_PADDING * 2);

  ctx.save();
  ctx.beginPath();
  ctx.rect(b.x + STICKY_PADDING, b.y + STICKY_PADDING, maxWidth, Math.max(0, b.h - STICKY_PADDING * 2));
  ctx.clip();

  ctx.font = `${fontSize}px ${getTextFontFamily(el.style.sketchy)}`;
  ctx.textBaseline = "top";
  ctx.fillStyle = isEmpty ? placeholderColor : stroke;
  if (isEmpty) ctx.globalAlpha *= 0.65;

  const lines = wrapTextLines(ctx, displayText, maxWidth);
  lines.forEach((line, index) => {
    ctx.fillText(
      line,
      b.x + STICKY_PADDING,
      b.y + STICKY_PADDING + index * fontSize * TEXT_LINE_HEIGHT,
    );
  });
  ctx.restore();
}

/**
 * Pure renderer for a single element (skips deleted tombstones).
 * Assumes the caller has already applied the world-space viewport transform on `ctx`.
 */
export function drawElement(
  ctx: CanvasRenderingContext2D,
  rc: RoughCanvas,
  el: ElementDto,
  resolveColor: (cssColor: string) => string,
  dimmedForEraser = false,
  hideText = false,
): void {
  if (el.deleted) return;

  const stroke = resolveColor(el.style.stroke);
  const fill = el.style.fill ? resolveColor(el.style.fill) : null;

  ctx.save();
  ctx.globalAlpha *= Math.max(0, Math.min(1, el.style.opacity)) * (dimmedForEraser ? 0.35 : 1);

  if (el.type === "sticky") {
    drawStickyNote(
      ctx,
      rc,
      el,
      stroke,
      fill ?? resolveColor(DEFAULT_STICKY_FILL),
      resolveColor,
      hideText,
    );
  } else if (el.type === "text") {
    const lines = (el.text ?? "").split("\n");
    const fontSize = getTextFontSize(el);
    ctx.fillStyle = stroke;
    ctx.font = `${fontSize}px ${getTextFontFamily(el.style.sketchy)}`;
    ctx.textBaseline = "top";
    lines.forEach((line, index) => {
      ctx.fillText(line, el.x, el.y + index * fontSize * TEXT_LINE_HEIGHT);
    });
  } else if (el.type === "pencil") {
    drawPencilStroke(ctx, el.points, stroke, el.style.strokeWidth, el.style.sketchy);
  } else if (el.style.sketchy) {
    drawSketchyShape(rc, el, stroke, fill);
  } else {
    drawCleanShape(ctx, el, stroke, fill);
  }

  ctx.restore();
}

/**
 * Draws the dashed/solid selection outline and 8 resize handles around the active element.
 */
export function drawSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  el: ElementDto,
  zoom: number,
  colors: ThemeCanvasColors,
): void {
  if (el.deleted) return;

  const bounds = getElementBounds(el);
  const lineWidth = 1.25 / zoom;
  const handleWorldSize = HANDLE_SCREEN_SIZE / zoom;
  const halfHandle = handleWorldSize / 2;
  const handles = getResizeHandles(bounds);

  ctx.save();
  ctx.strokeStyle = colors.selectionStroke;
  ctx.lineWidth = lineWidth;
  ctx.setLineDash([4 / zoom, 3 / zoom]);
  ctx.strokeRect(bounds.x, bounds.y, bounds.w, bounds.h);
  ctx.setLineDash([]);

  // Draw crisp square handles with a rounded look at constant screen pixel size.
  ctx.fillStyle = colors.handleFill;
  ctx.strokeStyle = colors.handleStroke;
  ctx.lineWidth = 1.5 / zoom;

  for (const h of handles) {
    ctx.beginPath();
    ctx.roundRect(
      h.cx - halfHandle,
      h.cy - halfHandle,
      handleWorldSize,
      handleWorldSize,
      2 / zoom,
    );
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Full frame render: clears canvas, paints dot grid, draws all active elements,
 * and paints selection handles if an element is selected.
 */
export function renderCanvasScene(params: {
  ctx: CanvasRenderingContext2D;
  rc: RoughCanvas;
  widthCss: number;
  heightCss: number;
  dpr: number;
  viewport: Viewport;
  elements: readonly ElementDto[];
  selectedId: string | null;
  editingElementId?: string | null;
  eraserHoverId: string | null;
  themeColors: ThemeCanvasColors;
  resolveColor: (cssColor: string) => string;
}): void {
  const {
    ctx,
    rc,
    widthCss,
    heightCss,
    dpr,
    viewport,
    elements,
    selectedId,
    editingElementId = null,
    eraserHoverId,
    themeColors,
    resolveColor,
  } = params;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = themeColors.background;
  ctx.fillRect(0, 0, widthCss, heightCss);

  drawDotGrid(ctx, widthCss, heightCss, viewport, themeColors.dotGrid);

  ctx.save();
  ctx.translate(viewport.x, viewport.y);
  ctx.scale(viewport.zoom, viewport.zoom);

  let selectedElement: ElementDto | null = null;

  for (const el of elements) {
    if (el.deleted) continue;
    drawElement(
      ctx,
      rc,
      el,
      resolveColor,
      el.id === eraserHoverId,
      el.id === editingElementId,
    );
    if (el.id === selectedId) {
      selectedElement = el;
    }
  }

  if (selectedElement) {
    drawSelectionOverlay(ctx, selectedElement, viewport.zoom, themeColors);
  }

  ctx.restore();
}
