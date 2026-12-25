import { cn } from "cn";
import { Button } from "../../components/ui/button";
import { Slider } from "../../components/ui/slider";
import {
  CLEAN_FONT_FAMILY,
  DEFAULT_STICKY_FILL,
  HAND_FONT_FAMILY,
  STICKY_SWATCHES,
  TEXT_SIZE_PRESETS,
  getFillMode,
  resolveFillForMode,
  THEME_SWATCHES,
} from "./render/drawElement";
import type { ElementStyle, FillMode } from "./types";

const STROKE_WIDTH_OPTIONS = [
  { value: 2, label: "Thin stroke", barHeightClass: "h-[1.5px]" },
  { value: 4, label: "Medium stroke", barHeightClass: "h-[3px]" },
  { value: 6, label: "Thick stroke", barHeightClass: "h-[4.5px]" },
] as const;

const FILL_OPTIONS: readonly { value: FillMode; label: string }[] = [
  { value: "none", label: "None" },
  { value: "solid", label: "Solid" },
  { value: "soft", label: "Soft" },
];

interface PropertiesPanelProps {
  visible: boolean;
  style: Omit<ElementStyle, "seed">;
  supportsFill: boolean;
  isTextTarget: boolean;
  isStickyTarget: boolean;
  activeTextFontSize?: number;
  onStyleChange: (patch: Partial<ElementStyle>, done: boolean) => void;
}

/**
 * Floating left-side style inspector that slides in when a shape is selected
 * or a drawing tool is active. All colors reuse the app's CSS theme palette.
 */
export function PropertiesPanel({
  visible,
  style,
  supportsFill,
  isTextTarget,
  isStickyTarget,
  activeTextFontSize,
  onStyleChange,
}: PropertiesPanelProps) {
  const fillMode = getFillMode(style.fill);
  const opacityPercent = Math.round(style.opacity * 100);
  const isFontTarget = isTextTarget || isStickyTarget;

  const handleStrokeSelect = (nextStroke: string) => {
    const nextFill =
      supportsFill && !isStickyTarget
        ? resolveFillForMode(fillMode, nextStroke)
        : style.fill;
    onStyleChange({ stroke: nextStroke, fill: nextFill }, true);
  };

  const handleFillSelect = (mode: FillMode) => {
    if (!supportsFill) return;
    onStyleChange({ fill: resolveFillForMode(mode, style.stroke) }, true);
  };

  return (
    <aside
      aria-label="Shape properties"
      aria-hidden={!visible}
      inert={!visible}
      className={cn(
        "absolute left-4 top-20 z-20 w-56 max-h-[calc(100dvh-10rem)] overflow-y-auto rounded-2xl border border-border bg-card/85 p-3.5 text-card-foreground backdrop-blur-md shadow-[0_1px_2px_color-mix(in_oklch,var(--foreground)_6%,transparent),0_10px_28px_-4px_color-mix(in_oklch,var(--foreground)_10%,transparent)] transition-all duration-200 ease-out sm:top-1/2 sm:-translate-y-1/2 motion-reduce:transition-none",
        visible
          ? "pointer-events-auto translate-x-0 opacity-100"
          : "pointer-events-none -translate-x-4 opacity-0",
      )}
    >
      <div className="space-y-4">
        {/* Sticky note background color swatches */}
        {isStickyTarget && (
          <section className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Note color</p>
            <div className="grid grid-cols-6 gap-1.5" role="group" aria-label="Sticky note color">
              {STICKY_SWATCHES.map((swatch) => {
                const currentFill = style.fill ?? DEFAULT_STICKY_FILL;
                const isSelected = currentFill === swatch.token;
                return (
                  <button
                    key={swatch.token}
                    type="button"
                    aria-label={`Note color: ${swatch.label}`}
                    aria-pressed={isSelected}
                    onClick={() => onStyleChange({ fill: swatch.token }, true)}
                    style={{ backgroundColor: swatch.token }}
                    className={cn(
                      "size-7 rounded-full border border-border transition-transform duration-150 hover:scale-110 active:scale-95 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/60 motion-reduce:transition-none motion-reduce:hover:scale-100",
                      isSelected &&
                        "ring-2 ring-ring ring-offset-2 ring-offset-card",
                    )}
                  />
                );
              })}
            </div>
          </section>
        )}

        {/* Stroke / text color swatches from the app theme */}
        <section className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            {isStickyTarget ? "Text color" : "Stroke"}
          </p>
          <div className="grid grid-cols-6 gap-1.5" role="group" aria-label="Stroke color">
            {THEME_SWATCHES.map((swatch) => {
              const isSelected = style.stroke === swatch.token;
              return (
                <button
                  key={swatch.token}
                  type="button"
                  aria-label={swatch.label}
                  aria-pressed={isSelected}
                  onClick={() => handleStrokeSelect(swatch.token)}
                  style={{ backgroundColor: swatch.token }}
                  className={cn(
                    "size-7 rounded-full border border-border/80 transition-transform duration-150 hover:scale-110 active:scale-95 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/60 motion-reduce:transition-none motion-reduce:hover:scale-100",
                    isSelected &&
                      "ring-2 ring-ring ring-offset-2 ring-offset-card",
                  )}
                />
              );
            })}
          </div>
        </section>

        {/* Text size presets & font family (for text tool / selected text / sticky note) */}
        {isFontTarget && (
          <>
            <section className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Size</p>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Text size">
                {TEXT_SIZE_PRESETS.map((preset) => {
                  const currentSize = isStickyTarget
                    ? Math.max(16, style.strokeWidth * 4)
                    : (activeTextFontSize ?? Math.max(16, style.strokeWidth * 4));
                  const isSelected = Math.abs(currentSize - preset.fontSize) < 1;
                  return (
                    <Button
                      key={preset.label}
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={preset.ariaLabel}
                      aria-pressed={isSelected}
                      onClick={() =>
                        onStyleChange({ strokeWidth: preset.strokeWidth }, true)
                      }
                      className={cn(
                        "h-8 rounded-lg border text-xs font-semibold transition-all duration-150 motion-reduce:transition-none",
                        isSelected
                          ? "border-primary/30 bg-primary/12 text-foreground hover:bg-primary/16"
                          : "border-border/70 bg-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                      )}
                    >
                      {preset.label}
                    </Button>
                  );
                })}
              </div>
            </section>

            <section className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Font</p>
              <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Text font">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label="Clean font"
                  aria-pressed={!style.sketchy}
                  onClick={() => onStyleChange({ sketchy: false }, true)}
                  style={{ fontFamily: CLEAN_FONT_FAMILY }}
                  className={cn(
                    "h-8 rounded-lg border text-xs font-medium transition-all duration-150 motion-reduce:transition-none",
                    !style.sketchy
                      ? "border-primary/30 bg-primary/12 text-foreground hover:bg-primary/16"
                      : "border-border/70 bg-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                  )}
                >
                  Clean
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label="Handwritten font"
                  aria-pressed={style.sketchy}
                  onClick={() => onStyleChange({ sketchy: true }, true)}
                  style={{ fontFamily: HAND_FONT_FAMILY }}
                  className={cn(
                    "h-8 rounded-lg border text-base font-medium leading-none transition-all duration-150 motion-reduce:transition-none",
                    style.sketchy
                      ? "border-primary/30 bg-primary/12 text-foreground hover:bg-primary/16"
                      : "border-border/70 bg-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                  )}
                >
                  Hand
                </Button>
              </div>
            </section>
          </>
        )}

        {/* Stroke thickness presets */}
        {!isFontTarget && (
          <section className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Width</p>
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Stroke width">
              {STROKE_WIDTH_OPTIONS.map((opt) => {
                const isSelected = style.strokeWidth === opt.value;
                return (
                  <Button
                    key={opt.value}
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={opt.label}
                    aria-pressed={isSelected}
                    onClick={() => onStyleChange({ strokeWidth: opt.value }, true)}
                    className={cn(
                      "h-8 rounded-lg border transition-all duration-150 motion-reduce:transition-none",
                      isSelected
                        ? "border-primary/30 bg-primary/12 text-foreground hover:bg-primary/16"
                        : "border-border/70 bg-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn("w-5 rounded-full bg-current", opt.barHeightClass)}
                    />
                  </Button>
                );
              })}
            </div>
          </section>
        )}

        {/* Fill mode (none / solid / soft) */}
        {!isStickyTarget && (
          <section className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Fill</p>
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Fill style">
              {FILL_OPTIONS.map((opt) => {
                const isSelected = fillMode === opt.value;
                return (
                  <Button
                    key={opt.value}
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={!supportsFill}
                    aria-label={`Fill: ${opt.label}`}
                    aria-pressed={supportsFill && isSelected}
                    onClick={() => handleFillSelect(opt.value)}
                    className={cn(
                      "h-8 gap-1.5 rounded-lg border px-2 text-xs font-medium transition-all duration-150 motion-reduce:transition-none",
                      supportsFill && isSelected
                        ? "border-primary/30 bg-primary/12 text-foreground hover:bg-primary/16"
                        : "border-border/70 bg-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="size-3 shrink-0 rounded-sm border border-current"
                      style={
                        opt.value === "none"
                          ? undefined
                          : {
                              backgroundColor: resolveFillForMode(
                                opt.value,
                                style.stroke,
                              ) ?? undefined,
                            }
                      }
                    />
                    <span>{opt.label}</span>
                  </Button>
                );
              })}
            </div>
          </section>
        )}

        {/* Opacity slider */}
        <section className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-muted-foreground">Opacity</span>
            <span className="tabular-nums font-medium text-foreground">
              {opacityPercent}%
            </span>
          </div>
          <Slider
            aria-label="Opacity"
            min={10}
            max={100}
            step={5}
            value={[opacityPercent]}
            onValueChange={(vals) => {
              const next = Array.isArray(vals) ? vals[0] : vals;
              if (typeof next === "number") {
                onStyleChange({ opacity: next / 100 }, false);
              }
            }}
            onValueCommitted={(vals) => {
              const next = Array.isArray(vals) ? vals[0] : vals;
              if (typeof next === "number") {
                onStyleChange({ opacity: next / 100 }, true);
              }
            }}
          />
        </section>
      </div>
    </aside>
  );
}
