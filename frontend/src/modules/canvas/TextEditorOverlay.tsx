import { useLayoutEffect, useRef } from "react";
import {
  STICKY_PADDING,
  TEXT_LINE_HEIGHT,
  getTextFontFamily,
  getTextFontSize,
} from "./render/drawElement";
import type { ElementDto, Viewport } from "./types";

interface TextEditorOverlayProps {
  element: ElementDto;
  viewport: Viewport;
  onChange: (text: string) => void;
  onFinish: (commit: boolean) => void;
}

/**
 * Inline `<textarea>` positioned over the active text element or sticky note.
 */
export function TextEditorOverlay({
  element,
  viewport,
  onChange,
  onFinish,
}: TextEditorOverlayProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const isSticky = element.type === "sticky";

  useLayoutEffect(() => {
    inputRef.current?.focus();
  }, [element.id]);

  const padding = isSticky ? STICKY_PADDING : 0;
  const fontSize = isSticky
    ? Math.max(16, element.style.strokeWidth * 4)
    : getTextFontSize(element);

  return (
    <textarea
      ref={inputRef}
      aria-label={isSticky ? "Sticky note text" : "Text element"}
      onPointerDown={(event) => event.stopPropagation()}
      value={element.text ?? ""}
      onChange={(event) => onChange(event.target.value)}
      onBlur={() => onFinish(true)}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          onFinish(false);
        }
      }}
      className={
        isSticky
          ? "absolute z-10 resize-none overflow-hidden border-0 bg-transparent p-0 outline-none"
          : "absolute z-10 resize-none overflow-hidden border border-primary/50 bg-transparent p-0 outline-none"
      }
      style={{
        left: viewport.x + (element.x + padding) * viewport.zoom,
        top: viewport.y + (element.y + padding) * viewport.zoom,
        width: isSticky
          ? Math.max(24, (element.w - padding * 2) * viewport.zoom)
          : Math.max(80, element.w * viewport.zoom + 4),
        height: isSticky
          ? Math.max(24, (element.h - padding * 2) * viewport.zoom)
          : Math.max(32, element.h * viewport.zoom + 4),
        color: element.style.stroke,
        caretColor: element.style.stroke,
        fontSize: `${fontSize * viewport.zoom}px`,
        lineHeight: TEXT_LINE_HEIGHT,
        fontFamily: getTextFontFamily(element.style.sketchy),
        whiteSpace: isSticky ? "pre-wrap" : "pre",
        overflowWrap: isSticky ? "break-word" : "normal",
      }}
    />
  );
}
