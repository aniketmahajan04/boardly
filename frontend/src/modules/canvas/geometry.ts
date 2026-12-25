import type { Bounds, ElementDto, HandleId, Pt } from "./types";

/** Visual size (in screen CSS pixels) of each resize handle square. */
export const HANDLE_SCREEN_SIZE = 8;

/** Extra hit radius (in screen CSS pixels) around handles for comfortable grabbing. */
const HANDLE_HIT_PADDING = 5;

/** One resize handle's position and bounds in world coordinates. */
export interface HandleInfo {
  id: HandleId;
  /** Center position of the handle in world space. */
  cx: number;
  cy: number;
}

/**
 * Returns the normalized axis-aligned bounding box { x, y, w, h } for any element.
 * Always guarantees non-negative width and height.
 */
export function getElementBounds(el: ElementDto): Bounds {
  if (el.type === "rect" || el.type === "ellipse" || el.type === "triangle" || el.type === "text" || el.type === "sticky") {
    const x = el.w < 0 ? el.x + el.w : el.x;
    const y = el.h < 0 ? el.y + el.h : el.y;
    return { x, y, w: Math.abs(el.w), h: Math.abs(el.h) };
  }

  // Lines and freehand pencil strokes derive their bounds from all stored points.
  if (el.points.length === 0) {
    return { x: el.x, y: el.y, w: 0, h: 0 };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const [px, py] of el.points) {
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  }

  return {
    x: minX,
    y: minY,
    w: maxX - minX,
    h: maxY - minY,
  };
}

/**
 * Computes the 8 resize handle center coordinates (4 corners + 4 sides)
 * around a bounding box.
 */
export function getResizeHandles(bounds: Bounds): HandleInfo[] {
  const { x, y, w, h } = bounds;
  const mx = x + w / 2;
  const my = y + h / 2;
  const right = x + w;
  const bottom = y + h;

  return [
    { id: "nw", cx: x, cy: y },
    { id: "n", cx: mx, cy: y },
    { id: "ne", cx: right, cy: y },
    { id: "e", cx: right, cy: my },
    { id: "se", cx: right, cy: bottom },
    { id: "s", cx: mx, cy: bottom },
    { id: "sw", cx: x, cy: bottom },
    { id: "w", cx: x, cy: my },
  ];
}

/**
 * Checks whether a world-space point is hovering over one of the 8 resize handles.
 * Uses zoom so the clickable handle area stays consistent in screen pixels.
 */
export function hitTestHandle(
  bounds: Bounds,
  point: Pt,
  zoom: number,
): HandleId | null {
  const halfWorld = (HANDLE_SCREEN_SIZE / 2 + HANDLE_HIT_PADDING) / zoom;
  const handles = getResizeHandles(bounds);

  for (const handle of handles) {
    if (
      Math.abs(point[0] - handle.cx) <= halfWorld &&
      Math.abs(point[1] - handle.cy) <= halfWorld
    ) {
      return handle.id;
    }
  }

  return null;
}

/** Maps each resize handle to the standard CSS resize cursor name. */
export function getCursorForHandle(handle: HandleId): string {
  switch (handle) {
    case "nw":
    case "se":
      return "nwse-resize";
    case "ne":
    case "sw":
      return "nesw-resize";
    case "n":
    case "s":
      return "ns-resize";
    case "e":
    case "w":
      return "ew-resize";
  }
}

/** Shortest Euclidean distance from point `p` to line segment `[a, b]`. */
function distanceToSegment(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;

  if (lenSq === 0) {
    return Math.hypot(p[0] - a[0], p[1] - a[1]);
  }

  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq));
  const projX = a[0] + t * dx;
  const projY = a[1] + t * dy;

  return Math.hypot(p[0] - projX, p[1] - projY);
}

/**
 * Tests whether a world-space pointer position hits a single element.
 * Deleted elements are never selectable or erasable.
 */
export function hitTestElement(
  el: ElementDto,
  point: Pt,
  zoom: number,
): boolean {
  if (el.deleted) return false;

  // Keep thin strokes easy to click regardless of current zoom level.
  const tolerance = Math.max(8 / zoom, el.style.strokeWidth / 2 + 4 / zoom);
  const [px, py] = point;

  if (el.type === "rect") {
    const b = getElementBounds(el);
    const inOuter =
      px >= b.x - tolerance &&
      px <= b.x + b.w + tolerance &&
      py >= b.y - tolerance &&
      py <= b.y + b.h + tolerance;

    if (!inOuter) return false;

    // Filled rectangles can be clicked anywhere inside; unfilled ones only along edges.
    if (el.style.fill !== null) return true;

    const nearEdge =
      b.w <= tolerance * 2 ||
      b.h <= tolerance * 2 ||
      px <= b.x + tolerance ||
      px >= b.x + b.w - tolerance ||
      py <= b.y + tolerance ||
      py >= b.y + b.h - tolerance;

    return nearEdge;
  }

  if (el.type === "ellipse") {
    const b = getElementBounds(el);
    const rx = b.w / 2;
    const ry = b.h / 2;

    if (rx < 1 || ry < 1) {
      return (
        px >= b.x - tolerance &&
        px <= b.x + b.w + tolerance &&
        py >= b.y - tolerance &&
        py <= b.y + b.h + tolerance
      );
    }

    const cx = b.x + rx;
    const cy = b.y + ry;
    const dx = px - cx;
    const dy = py - cy;

    const outerRx = rx + tolerance;
    const outerRy = ry + tolerance;
    const inOuter = (dx * dx) / (outerRx * outerRx) + (dy * dy) / (outerRy * outerRy) <= 1;

    if (!inOuter) return false;
    if (el.style.fill !== null) return true;

    // For hollow ellipses, ignore clicks strictly inside the empty center.
    if (rx <= tolerance || ry <= tolerance) return true;
    const innerRx = rx - tolerance;
    const innerRy = ry - tolerance;
    const outsideInner =
      (dx * dx) / (innerRx * innerRx) + (dy * dy) / (innerRy * innerRy) >= 1;

    return outsideInner;
  }

  if (el.type === "triangle") {
    const b = getElementBounds(el);
    const a: Pt = [b.x + b.w / 2, b.y];
    const c: Pt = [b.x + b.w, b.y + b.h];
    const d: Pt = [b.x, b.y + b.h];

    const nearEdge =
      distanceToSegment(point, a, c) <= tolerance ||
      distanceToSegment(point, c, d) <= tolerance ||
      distanceToSegment(point, d, a) <= tolerance;

    if (nearEdge) return true;
    if (el.style.fill === null) return false;

    // Barycentric / cross-product sign test for clicks inside a filled triangle.
    const sign = (p1: Pt, p2: Pt, p3: Pt) =>
      (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1]);
    const s1 = sign(point, a, c);
    const s2 = sign(point, c, d);
    const s3 = sign(point, d, a);
    const hasNeg = s1 < 0 || s2 < 0 || s3 < 0;
    const hasPos = s1 > 0 || s2 > 0 || s3 > 0;
    return !(hasNeg && hasPos);
  }

  if (el.type === "text" || el.type === "sticky") {
    const b = getElementBounds(el);
    return px >= b.x - tolerance && px <= b.x + b.w + tolerance &&
      py >= b.y - tolerance && py <= b.y + b.h + tolerance;
  }

  // "line" and "pencil" test distance against every polyline segment.
  if (el.points.length === 0) return false;

  const b = getElementBounds(el);
  if (
    px < b.x - tolerance ||
    px > b.x + b.w + tolerance ||
    py < b.y - tolerance ||
    py > b.y + b.h + tolerance
  ) {
    return false;
  }

  if (el.points.length === 1) {
    return Math.hypot(px - el.points[0][0], py - el.points[0][1]) <= tolerance;
  }

  for (let i = 0; i < el.points.length - 1; i++) {
    if (distanceToSegment(point, el.points[i], el.points[i + 1]) <= tolerance) {
      return true;
    }
  }

  return false;
}

/**
 * Finds the topmost visible element under a world-space point (last drawn = top).
 */
export function findTopElementAt(
  elements: readonly ElementDto[],
  point: Pt,
  zoom: number,
): ElementDto | null {
  for (let i = elements.length - 1; i >= 0; i--) {
    if (hitTestElement(elements[i], point, zoom)) {
      return elements[i];
    }
  }
  return null;
}

/**
 * Moves an element by `(dx, dy)` in world coordinates without mutating the input.
 */
export function translateElement(
  el: ElementDto,
  dx: number,
  dy: number,
): ElementDto {
  if (el.type === "rect" || el.type === "ellipse" || el.type === "triangle" || el.type === "text" || el.type === "sticky") {
    return {
      ...el,
      x: el.x + dx,
      y: el.y + dy,
    };
  }

  return {
    ...el,
    points: el.points.map(([px, py]): Pt => [px + dx, py + dy]),
  };
}

/**
 * Resizes an element relative to its initial snapshot (`startEl` and `startBounds`)
 * when dragging one of the 8 handles.
 * Supports flipping smoothly past the opposite side and scales line/pencil points.
 */
export function resizeElement(
  startEl: ElementDto,
  startBounds: Bounds,
  handle: HandleId,
  pointerWorld: Pt,
): ElementDto {
  const left = startBounds.x;
  const right = startBounds.x + startBounds.w;
  const top = startBounds.y;
  const bottom = startBounds.y + startBounds.h;

  const hasW = handle.includes("w");
  const hasE = handle.includes("e");
  const hasN = handle.includes("n");
  const hasS = handle.includes("s");

  // Raw edges before normalizing; if right < left or bottom < top, the shape flipped.
  const rawLeft = hasW ? pointerWorld[0] : left;
  const rawRight = hasE ? pointerWorld[0] : right;
  const rawTop = hasN ? pointerWorld[1] : top;
  const rawBottom = hasS ? pointerWorld[1] : bottom;

  const flipX = (hasW || hasE) && rawRight < rawLeft;
  const flipY = (hasN || hasS) && rawBottom < rawTop;

  const minBoxSize =
    startEl.type === "rect" ||
    startEl.type === "ellipse" ||
    startEl.type === "triangle"
      ? 1
      : 0;
  const newX = Math.min(rawLeft, rawRight);
  const newY = Math.min(rawTop, rawBottom);
  const newW = Math.max(minBoxSize, Math.abs(rawRight - rawLeft));
  const newH = Math.max(minBoxSize, Math.abs(rawBottom - rawTop));

  if (startEl.type === "text") {
    // Keep text aspect ratio proportional so every handle cleanly scales font size.
    const startW = Math.max(1, startBounds.w);
    const startH = Math.max(1, startBounds.h);
    const aspect = startW / startH;
    const minH = Math.max(10, (startEl.text ?? "").split("\n").length * 8 * 1.25);

    const scaleFromW = Math.abs(rawRight - rawLeft) / startW;
    const scaleFromH = Math.abs(rawBottom - rawTop) / startH;
    const scale =
      (hasW || hasE) && (hasN || hasS)
        ? Math.max(scaleFromW, scaleFromH)
        : hasW || hasE
          ? scaleFromW
          : scaleFromH;

    const scaledH = Math.max(minH, startH * scale);
    const scaledW = scaledH * aspect;

    // Anchor the edge opposite the dragged handle so the text stays pinned in place.
    const anchoredX = hasW
      ? right - scaledW
      : hasE
        ? left
        : left + (startW - scaledW) / 2;
    const anchoredY = hasN
      ? bottom - scaledH
      : hasS
        ? top
        : top + (startH - scaledH) / 2;

    return {
      ...startEl,
      x: anchoredX,
      y: anchoredY,
      w: scaledW,
      h: scaledH,
    };
  }

  if (startEl.type === "sticky") {
    return {
      ...startEl,
      x: newX,
      y: newY,
      w: Math.max(100, newW),
      h: Math.max(80, newH),
    };
  }

  if (startEl.type === "rect" || startEl.type === "ellipse" || startEl.type === "triangle") {
    return {
      ...startEl,
      x: newX,
      y: newY,
      w: newW,
      h: newH,
    };
  }

  // Scale every point proportionally into the new bounding box (mirroring if flipped).
  const scaledPoints = startEl.points.map(([px, py]): Pt => {
    let nx: number;
    if (startBounds.w > 0) {
      const u = (px - startBounds.x) / startBounds.w;
      nx = newX + (flipX ? 1 - u : u) * newW;
    } else {
      nx = hasW || hasE ? newX + newW / 2 : newX;
    }

    let ny: number;
    if (startBounds.h > 0) {
      const v = (py - startBounds.y) / startBounds.h;
      ny = newY + (flipY ? 1 - v : v) * newH;
    } else {
      ny = hasN || hasS ? newY + newH / 2 : newY;
    }

    return [nx, ny];
  });

  return {
    ...startEl,
    points: scaledPoints,
  };
}
