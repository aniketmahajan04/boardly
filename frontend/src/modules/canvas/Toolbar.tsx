import { useRef } from "react";
import {
  Circle,
  Eraser,
  MousePointer2,
  Pencil,
  StickyNote,
  Type,
  Signature,
  Slash,
  Square,
  Triangle,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "../../components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "../../components/ui/tooltip";
import type { ToolType } from "./types";

interface ToolItem {
  id: ToolType;
  label: string;
  shortcut: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SELECT_TOOLS: readonly ToolItem[] = [
  { id: "select", label: "Select", shortcut: "V", icon: MousePointer2 },
];

const SHAPE_TOOLS: readonly ToolItem[] = [
  { id: "rect", label: "Rectangle", shortcut: "R", icon: Square },
  { id: "ellipse", label: "Ellipse", shortcut: "O", icon: Circle },
  { id: "triangle", label: "Triangle", shortcut: "G", icon: Triangle },
  { id: "line", label: "Line", shortcut: "L", icon: Slash },
];

const FREEHAND_TOOLS: readonly ToolItem[] = [
  { id: "pencil", label: "Pencil", shortcut: "P", icon: Pencil },
  { id: "text", label: "Text", shortcut: "T", icon: Type },
  { id: "eraser", label: "Eraser", shortcut: "E", icon: Eraser },
];

export const TOOL_CURSOR_CLASS: Record<ToolType, string> = {
  select: "cursor-default",
  rect: "cursor-crosshair",
  ellipse: "cursor-crosshair",
  triangle: "cursor-crosshair",
  line: "cursor-crosshair",
  pencil: "cursor-crosshair",
  text: "cursor-text",
  eraser: "cursor-eraser",
};

interface ToolbarProps {
  tool: ToolType;
  onToolChange: (tool: ToolType) => void;
  onAddStickyNote: () => void;
  sketchy: boolean;
  onToggleSketchy: () => void;
  readOnly?: boolean;
}

/**
 * Floating top-center pill toolbar with 40px icon buttons, tooltips with shortcuts,
 * Clean/Sketchy style toggle, and arrow-key keyboard navigation.
 */
export function Toolbar({
  tool,
  onToolChange,
  onAddStickyNote,
  sketchy,
  onToggleSketchy,
  readOnly = false,
}: ToolbarProps) {
  const toolbarRef = useRef<HTMLDivElement>(null);

  // Supports ArrowLeft / ArrowRight / Home / End focus movement inside the toolbar.
  const handleToolbarKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
    if (!keys.includes(e.key)) return;

    const buttons = Array.from(
      toolbarRef.current?.querySelectorAll<HTMLButtonElement>(
        "button:not(:disabled)",
      ) ?? [],
    );
    if (buttons.length === 0) return;

    const currentIndex = buttons.findIndex(
      (btn) => btn === document.activeElement,
    );
    if (currentIndex === -1) return;

    e.preventDefault();
    let nextIndex = currentIndex;
    if (e.key === "ArrowRight") nextIndex = (currentIndex + 1) % buttons.length;
    if (e.key === "ArrowLeft")
      nextIndex = (currentIndex - 1 + buttons.length) % buttons.length;
    if (e.key === "Home") nextIndex = 0;
    if (e.key === "End") nextIndex = buttons.length - 1;

    buttons[nextIndex]?.focus();
  };

  const renderToolButton = (item: ToolItem) => {
    const Icon = item.icon;
    const isActive = tool === item.id;
    const isDisabled = readOnly && item.id !== "select";

    return (
      <Tooltip key={item.id}>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={isDisabled}
              aria-label={`${item.label} (${item.shortcut})`}
              aria-pressed={isActive}
              onClick={() => onToolChange(item.id)}
              className={cn(
                "size-10 shrink-0 rounded-xl transition-all duration-150 active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100",
                isActive
                  ? "bg-primary/12 text-foreground ring-1 ring-primary/25 hover:bg-primary/16 dark:bg-primary/18 dark:hover:bg-primary/22"
                  : "text-muted-foreground hover:bg-muted/80 hover:text-foreground",
              )}
            >
              <Icon className="size-4.5" />
            </Button>
          }
        />
        <TooltipContent side="bottom">
          <span>{item.label}</span>
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted-foreground">
            {item.shortcut}
          </kbd>
        </TooltipContent>
      </Tooltip>
    );
  };

  return (
    <div className="pointer-events-none absolute top-4 left-1/2 z-20 max-w-[calc(100vw-2rem)] -translate-x-1/2">
      <div
        ref={toolbarRef}
        role="toolbar"
        aria-label="Whiteboard tools"
        onKeyDown={handleToolbarKeyDown}
        className="pointer-events-auto flex items-center gap-2 overflow-x-auto rounded-2xl border border-border bg-background/80 p-1.5 backdrop-blur-md shadow-[0_1px_2px_color-mix(in_oklch,var(--foreground)_6%,transparent),0_8px_24px_-4px_color-mix(in_oklch,var(--foreground)_10%,transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className="flex items-center gap-2">
          {SELECT_TOOLS.map(renderToolButton)}
        </div>

        <span aria-hidden="true" className="h-6 w-px shrink-0 bg-border" />

        <div className="flex items-center gap-2">
          {SHAPE_TOOLS.map(renderToolButton)}
        </div>

        <span aria-hidden="true" className="h-6 w-px shrink-0 bg-border" />

        <div className="flex items-center gap-2">
          {FREEHAND_TOOLS.map(renderToolButton)}
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={readOnly}
                  aria-label="Sticky note (N)"
                  onClick={onAddStickyNote}
                  className="size-10 shrink-0 rounded-xl text-muted-foreground transition-all duration-150 hover:bg-muted/80 hover:text-foreground active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100"
                >
                  <StickyNote className="size-4.5" />
                </Button>
              }
            />
            <TooltipContent side="bottom">
              <span>Sticky note</span>
              <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted-foreground">
                N
              </kbd>
            </TooltipContent>
          </Tooltip>
        </div>

        <span aria-hidden="true" className="h-6 w-px shrink-0 bg-border" />

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={readOnly}
                aria-label={
                  sketchy
                    ? "Style: Sketchy — switch to Clean"
                    : "Style: Clean — switch to Sketchy"
                }
                aria-pressed={sketchy}
                onClick={onToggleSketchy}
                className={cn(
                  "relative size-10 shrink-0 rounded-xl transition-all duration-150 active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100",
                  sketchy
                    ? "bg-primary/12 text-foreground ring-1 ring-primary/25 hover:bg-primary/16 dark:bg-primary/18 dark:hover:bg-primary/22"
                    : "text-muted-foreground hover:bg-muted/80 hover:text-foreground",
                )}
              >
                <Signature className="size-4.5" />
                {sketchy && (
                  <span
                    aria-hidden="true"
                    className="absolute right-1.5 bottom-1.5 size-1.5 rounded-full bg-primary"
                  />
                )}
              </Button>
            }
          />
          <TooltipContent side="bottom">
            <span>{sketchy ? "Style: Sketchy" : "Style: Clean"}</span>
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}
