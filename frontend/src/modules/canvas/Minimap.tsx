import { useCallback, useEffect, useRef } from "react";
import { getElementBounds } from "./geometry";
import {
  DEFAULT_STICKY_FILL,
  createColorResolver,
  readThemeCanvasColors,
} from "./render/drawElement";
import type { ElementDto, Viewport } from "./types";

const MAP_WIDTH = 196;
const MAP_HEIGHT = 122;
const MAP_PADDING = 12;

interface MinimapProps {
  elements: readonly ElementDto[];
  viewport: Viewport;
  canvasSize: { width: number; height: number };
  onPanTo: (worldX: number, worldY: number) => void;
}

interface MapTransform {
  minX: number;
  minY: number;
  scale: number;
  offsetX: number;
  offsetY: number;
}

/**
 * Floating bottom-right minimap styled to match the app theme's glass panels,
 * dot grid, and rounded shapes. Click or drag anywhere to pan the canvas.
 */
export function Minimap({
  elements,
  viewport,
  canvasSize,
  onPanTo,
}: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const draggingRef = useRef(false);
  const transformRef = useRef<MapTransform>({
    minX: 0,
    minY: 0,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  });

  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const dpr = Math.max(1, window.devicePixelRatio || 1);
    canvas.width = Math.floor(MAP_WIDTH * dpr);
    canvas.height = Math.floor(MAP_HEIGHT * dpr);
    canvas.style.width = `${MAP_WIDTH}px`;
    canvas.style.height = `${MAP_HEIGHT}px`;

    const resolver = createColorResolver(canvas.parentElement);
    const theme = readThemeCanvasColors(resolver);
    const dotColor = resolver.resolve(
      "color-mix(in oklch, var(--muted-foreground) 22%, transparent)",
    );
    const stickyBorder = resolver.resolve(
      "color-mix(in oklch, var(--foreground) 18%, transparent)",
    );
    const textLineColor = resolver.resolve(
      "color-mix(in oklch, var(--foreground) 28%, transparent)",
    );
    const viewFill = resolver.resolve(
      "color-mix(in oklch, var(--primary) 10%, transparent)",
    );
    const viewStroke = resolver.resolve(
      "color-mix(in oklch, var(--primary) 70%, transparent)",
    );
    const viewGlow = resolver.resolve(
      "color-mix(in oklch, var(--background) 80%, transparent)",
    );

    const viewLeft = -viewport.x / viewport.zoom;
    const viewTop = -viewport.y / viewport.zoom;
    const viewW = canvasSize.width / viewport.zoom;
    const viewH = canvasSize.height / viewport.zoom;

    let minX = viewLeft;
    let minY = viewTop;
    let maxX = viewLeft + Math.max(1, viewW);
    let maxY = viewTop + Math.max(1, viewH);

    const visibleElements = elements.filter((el) => !el.deleted);
    for (const el of visibleElements) {
      const b = getElementBounds(el);
      if (b.x < minX) minX = b.x;
      if (b.y < minY) minY = b.y;
      if (b.x + b.w > maxX) maxX = b.x + b.w;
      if (b.y + b.h > maxY) maxY = b.y + b.h;
    }

    const worldW = Math.max(1, maxX - minX);
    const worldH = Math.max(1, maxY - minY);
    const innerW = MAP_WIDTH - MAP_PADDING * 2;
    const innerH = MAP_HEIGHT - MAP_PADDING * 2;
    const scale = Math.min(innerW / worldW, innerH / worldH);
    const offsetX = MAP_PADDING + (innerW - worldW * scale) / 2;
    const offsetY = MAP_PADDING + (innerH - worldH * scale) / 2;

    transformRef.current = { minX, minY, scale, offsetX, offsetY };

    const toMapX = (wx: number) => offsetX + (wx - minX) * scale;
    const toMapY = (wy: number) => offsetY + (wy - minY) * scale;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

    // Subtle dot grid mirroring the main whiteboard surface.
    ctx.fillStyle = dotColor;
    ctx.beginPath();
    for (let gx = 10; gx < MAP_WIDTH; gx += 12) {
      for (let gy = 10; gy < MAP_HEIGHT; gy += 12) {
        ctx.moveTo(gx + 0.7, gy);
        ctx.arc(gx, gy, 0.7, 0, Math.PI * 2);
      }
    }
    ctx.fill();

    // Draw polished simplified shapes for each canvas element.
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (const el of visibleElements) {
      const b = getElementBounds(el);
      const x = toMapX(b.x);
      const y = toMapY(b.y);
      const w = Math.max(2.5, b.w * scale);
      const h = Math.max(2.5, b.h * scale);

      ctx.save();
      ctx.globalAlpha = Math.max(0.3, el.style.opacity);

      if (el.type === "sticky") {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, Math.min(4, Math.min(w, h) * 0.2));
        ctx.fillStyle = resolver.resolve(el.style.fill ?? DEFAULT_STICKY_FILL);
        ctx.fill();
        ctx.strokeStyle = stickyBorder;
        ctx.lineWidth = 0.85;
        ctx.stroke();

        // Add subtle miniature text bars inside larger sticky notes.
        if (w >= 12 && h >= 12) {
          const pad = Math.min(3, w * 0.2);
          ctx.fillStyle = textLineColor;
          ctx.fillRect(x + pad, y + pad, (w - pad * 2) * 0.75, 1.25);
          if (h >= 18) {
            ctx.fillRect(x + pad, y + pad + 3.2, (w - pad * 2) * 0.5, 1.25);
          }
        }
      } else if (el.type === "ellipse") {
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        if (el.style.fill) {
          ctx.fillStyle = resolver.resolve(el.style.fill);
          ctx.fill();
        }
        ctx.strokeStyle = resolver.resolve(el.style.stroke);
        ctx.lineWidth = 1.1;
        ctx.stroke();
      } else if (el.type === "triangle") {
        ctx.beginPath();
        ctx.moveTo(x + w / 2, y);
        ctx.lineTo(x + w, y + h);
        ctx.lineTo(x, y + h);
        ctx.closePath();
        if (el.style.fill) {
          ctx.fillStyle = resolver.resolve(el.style.fill);
          ctx.fill();
        }
        ctx.strokeStyle = resolver.resolve(el.style.stroke);
        ctx.lineWidth = 1.1;
        ctx.stroke();
      } else if (el.type === "line" || el.type === "pencil") {
        if (el.points.length >= 2) {
          ctx.beginPath();
          ctx.moveTo(toMapX(el.points[0][0]), toMapY(el.points[0][1]));
          for (let i = 1; i < el.points.length; i++) {
            ctx.lineTo(toMapX(el.points[i][0]), toMapY(el.points[i][1]));
          }
          ctx.strokeStyle = resolver.resolve(el.style.stroke);
          ctx.lineWidth = Math.max(1, el.style.strokeWidth * scale * 0.8);
          ctx.stroke();
        }
      } else if (el.type === "text") {
        ctx.beginPath();
        ctx.roundRect(x, y + h * 0.15, w, Math.max(2.2, h * 0.45), 1.5);
        ctx.fillStyle = resolver.resolve(el.style.stroke);
        ctx.globalAlpha *= 0.65;
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, Math.min(3, Math.min(w, h) * 0.15));
        if (el.style.fill) {
          ctx.fillStyle = resolver.resolve(el.style.fill);
          ctx.fill();
        }
        ctx.strokeStyle = resolver.resolve(el.style.stroke);
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      ctx.restore();
    }

    // Draw the active viewport indicator frame with a subtle crisp ring.
    const vx = Math.max(2, toMapX(viewLeft));
    const vy = Math.max(2, toMapY(viewTop));
    const vw = Math.min(MAP_WIDTH - 4, Math.max(10, viewW * scale));
    const vh = Math.min(MAP_HEIGHT - 4, Math.max(8, viewH * scale));
    const radius = Math.min(6, Math.min(vw, vh) * 0.25);

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(vx, vy, vw, vh, radius);
    ctx.fillStyle = viewFill;
    ctx.fill();
    ctx.strokeStyle = viewGlow;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = viewStroke;
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();

    // Suppress unused warning while keeping theme palette hook intact.
    void theme;
  }, [canvasSize.height, canvasSize.width, elements, viewport]);

  useEffect(() => {
    paint();
    const mo = new MutationObserver(paint);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style"],
    });
    return () => mo.disconnect();
  }, [paint]);

  const panFromPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const { minX, minY, scale, offsetX, offsetY } = transformRef.current;
    const worldX = minX + (mx - offsetX) / scale;
    const worldY = minY + (my - offsetY) / scale;
    onPanTo(worldX, worldY);
  };

  return (
    <div
      aria-label="Canvas minimap"
      className="absolute right-4 bottom-4 z-20 overflow-hidden rounded-2xl border border-border bg-card/85 backdrop-blur-md shadow-[0_1px_2px_color-mix(in_oklch,var(--foreground)_6%,transparent),0_12px_32px_-6px_color-mix(in_oklch,var(--foreground)_12%,transparent)] transition-colors duration-150 hover:border-foreground/20 animate-in fade-in-0 zoom-in-95 motion-reduce:animate-none motion-reduce:transition-none"
    >
      <div className="flex items-center justify-between border-b border-border/60 px-2.5 py-1.5 text-[10px] font-medium text-muted-foreground">
        <span className="tracking-wide uppercase">Overview</span>
        <span className="tabular-nums">{Math.round(viewport.zoom * 100)}%</span>
      </div>
      <canvas
        ref={canvasRef}
        className="block cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={(e) => {
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          draggingRef.current = true;
          panFromPointer(e);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          e.stopPropagation();
          panFromPointer(e);
        }}
        onPointerUp={(e) => {
          draggingRef.current = false;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
      />
    </div>
  );
}
