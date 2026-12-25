/**
 * Decorative animated dashed curve rendered behind the landing page hero.
 * Uses a single SVG path with a CSS stroke-dashoffset animation so it stays
 * smooth across screen sizes and respects prefers-reduced-motion.
 */
export const MovingLine = () => {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <svg
        viewBox="0 0 2100 650"
        fill="none"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        className="h-full w-full text-foreground"
      >
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeDasharray="10 14"
          strokeLinecap="round"
          className="animate-dash-flow motion-reduce:animate-none"
          d="
            M-40 90
            C60 190 120 320 420 370
            C615 402 780 295 676 158
            C572 22 348 278 672 478
            C740 520 855 568 1060 568
            C1230 568 1405 538 1580 486
            C1765 428 1940 442 2140 456
          "
        />
      </svg>
    </div>
  );
};
