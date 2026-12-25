/** A 2D point stored as a [x, y] tuple in world coordinates. */
export type Pt = [number, number];

/** The shape kinds supported by the whiteboard data model. */
export type ElementType = "rect" | "ellipse" | "triangle" | "line" | "pencil" | "text" | "sticky";

/** Visual style properties stored on every whiteboard element. */
export interface ElementStyle {
  /** Stroke color (CSS variable token like "var(--foreground)" or any valid CSS color). */
  stroke: string;
  /** Line thickness in world pixels. */
  strokeWidth: number;
  /** Fill color string, or null when fill is set to "none". */
  fill: string | null;
  /** Element opacity from 0 (transparent) to 1 (opaque). */
  opacity: number;
  /** When true, shapes are rendered with a hand-drawn look via roughjs. */
  sketchy: boolean;
  /** Fixed random seed so sketchy wobble stays identical across redraws. */
  seed: number;
}

/** Canonical element data shape compatible with backend persistence and sync. */
export interface ElementDto {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  w: number;
  h: number;
  points: Pt[];
  /** Text content for text and sticky note elements; omitted for all other element types. */
  text?: string;
  style: ElementStyle;
  version: number;
  updatedAt: number;
  deleted: boolean;
}

/** Active tool selected in the floating top toolbar. */
export type ToolType = "select" | "rect" | "ellipse" | "triangle" | "line" | "pencil" | "text" | "eraser";

/** Fill modes exposed in the properties panel. */
export type FillMode = "none" | "solid" | "soft";

/** The 8 resize handle positions around a selected element's bounding box. */
export type HandleId = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

/** Axis-aligned rectangle in world coordinates. */
export interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Pan offset and zoom scale converting world coordinates to screen CSS pixels. */
export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

/** Theme-derived stroke swatch displayed in the properties panel. */
export interface ThemeSwatch {
  label: string;
  /** CSS variable token string (never a hardcoded hex color). */
  token: string;
}

/** Public props for the controlled <Canvas /> component. */
export interface CanvasProps {
  /** Full controlled element list, including deleted tombstones. */
  elements: ElementDto[];
  /**
   * Called ~every 50ms while drawing/dragging with done=false,
   * and once on completion/commit with done=true.
   */
  onElementCommit: (el: ElementDto, done: boolean) => void;
  /** When true, disables editing tools and interactions (pan & zoom remain active). */
  readOnly?: boolean;
  /** Optional external undo callback (falls back to built-in history if omitted). */
  onUndo?: () => void;
  /** Optional external redo callback (falls back to built-in history if omitted). */
  onRedo?: () => void;
  /** Optional flag indicating whether external undo is available. */
  canUndo?: boolean;
  /** Optional flag indicating whether external redo is available. */
  canRedo?: boolean;
}
