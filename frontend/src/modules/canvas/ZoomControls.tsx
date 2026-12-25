import { Map as MapIcon, Minus, Plus, Redo2, Undo2 } from "lucide-react";
import { cn } from "cn";
import { Button } from "../../components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "../../components/ui/tooltip";

interface ZoomControlsProps {
  zoom: number;
  canUndo: boolean;
  canRedo: boolean;
  readOnly?: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  showMinimap: boolean;
  onToggleMinimap: () => void;
}

/**
 * Floating bottom-left pill containing Undo, Redo, Zoom Out, clickable Zoom %, Zoom In, and Minimap toggle.
 */
export function ZoomControls({
  zoom,
  canUndo,
  canRedo,
  readOnly = false,
  onUndo,
  onRedo,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  showMinimap,
  onToggleMinimap,
}: ZoomControlsProps) {
  const zoomPercent = Math.round(zoom * 100);

  return (
    <div
      role="group"
      aria-label="History and zoom controls"
      className="absolute bottom-4 left-4 z-20 flex items-center gap-1 rounded-2xl border border-border bg-background/80 p-1.5 backdrop-blur-md shadow-[0_1px_2px_color-mix(in_oklch,var(--foreground)_6%,transparent),0_8px_24px_-4px_color-mix(in_oklch,var(--foreground)_10%,transparent)]"
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={readOnly || !canUndo}
              aria-label="Undo"
              onClick={onUndo}
              className="size-8 rounded-xl text-muted-foreground transition-colors duration-150 hover:text-foreground motion-reduce:transition-none"
            >
              <Undo2 className="size-4" />
            </Button>
          }
        />
        <TooltipContent side="top">
          <span>Undo</span>
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted-foreground">
            Ctrl+Z
          </kbd>
        </TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={readOnly || !canRedo}
              aria-label="Redo"
              onClick={onRedo}
              className="size-8 rounded-xl text-muted-foreground transition-colors duration-150 hover:text-foreground motion-reduce:transition-none"
            >
              <Redo2 className="size-4" />
            </Button>
          }
        />
        <TooltipContent side="top">
          <span>Redo</span>
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted-foreground">
            Ctrl+Shift+Z
          </kbd>
        </TooltipContent>
      </Tooltip>

      <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-border" />

      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Zoom out"
              onClick={onZoomOut}
              className="size-8 rounded-xl text-muted-foreground transition-colors duration-150 hover:text-foreground motion-reduce:transition-none"
            >
              <Minus className="size-4" />
            </Button>
          }
        />
        <TooltipContent side="top">Zoom out</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`Zoom ${zoomPercent}%, click to reset`}
              onClick={onResetZoom}
              className="h-8 min-w-13 rounded-xl px-2 tabular-nums text-xs font-medium text-foreground transition-colors duration-150 motion-reduce:transition-none"
            >
              {zoomPercent}%
            </Button>
          }
        />
        <TooltipContent side="top">Reset zoom (100%)</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Zoom in"
              onClick={onZoomIn}
              className="size-8 rounded-xl text-muted-foreground transition-colors duration-150 hover:text-foreground motion-reduce:transition-none"
            >
              <Plus className="size-4" />
            </Button>
          }
        />
        <TooltipContent side="top">Zoom in</TooltipContent>
      </Tooltip>

      <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-border" />

      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={showMinimap ? "Hide minimap" : "Show minimap"}
              aria-pressed={showMinimap}
              onClick={onToggleMinimap}
              className={cn(
                "size-8 rounded-xl transition-colors duration-150 motion-reduce:transition-none",
                showMinimap
                  ? "bg-primary/12 text-foreground ring-1 ring-primary/25 hover:bg-primary/16 dark:bg-primary/18 dark:hover:bg-primary/22"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <MapIcon className="size-4" />
            </Button>
          }
        />
        <TooltipContent side="top">
          {showMinimap ? "Hide minimap" : "Show minimap"}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
