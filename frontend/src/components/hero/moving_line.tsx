const TEXT =
  "- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -";

export const MovingLine = () => {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      <div className="absolute left-0 top-1/2 w-full -translate-y-[40%]">
        <svg
          viewBox="0 0 2100 650"
          fill="none"
          className="h-auto w-[1800px] scale-150 text-foreground"
        >
          <path
            id="combined-curve"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray="8 10"
            strokeLinecap="round"
            d="
      M0.597656 50.924805
      C17.4612 143.2965 61.94 299.86 398.60 360.27
      C594.00 395.31 772.77 285.92 668.74 149.27
      C564.71 12.62 340.74 270.96 667.04 470.42
      C719.69 506.55 817.468 561.26 1046.43 565.235

      C1200 565 1380 540 1562 490.064
      C1747 431.323 1919 444.531 2066 453.220
    "
          >
            <animate
              attributeName="stroke-dashoffset"
              from="0"
              to="-18"
              dur="1s"
              repeatCount="indefinite"
            />
          </path>
          <text className="text-[15px]">
            <textPath
              id="marquee-text-first"
              href="#combined-curve"
              startOffset="100%"
              className="fill-current font-normal opacity-40 [baseline-shift:-20%]"
            >
              {TEXT}

              <animate
                attributeName="startOffset"
                from="100%"
                to="-100%"
                dur="30s"
                repeatCount="indefinite"
              />
            </textPath>
          </text>
        </svg>
      </div>
    </div>
  );
};
