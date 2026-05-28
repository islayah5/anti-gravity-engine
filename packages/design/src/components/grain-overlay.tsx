import { forwardRef, type CSSProperties, type HTMLAttributes } from "react";

export interface GrainOverlayProps extends HTMLAttributes<HTMLDivElement> {
  /** Grain intensity from 0 to 1 @default 0.05 */
  intensity?: number;
  /** Whether the grain texture should animate @default false */
  animated?: boolean;
  /** Blend mode for compositing @default "overlay" */
  blendMode?: "overlay" | "soft-light";
}

/**
 * `<GrainOverlay>` — Full-viewport film grain via SVG `feTurbulence`.
 *
 * No external image assets required — the texture is generated inline
 * with an SVG filter. Fixed position, full viewport, pointer-events: none.
 * Animated variant uses CSS transform stepping to simulate grain flicker.
 */
export const GrainOverlay = forwardRef<HTMLDivElement, GrainOverlayProps>(
  ({ intensity = 0.05, animated = false, blendMode = "overlay", className, style, ...rest }, ref) => {
    const overlayStyle: CSSProperties = {
      "--grain-intensity": intensity,
      "--grain-blend": blendMode,
      ...style,
    } as CSSProperties;

    const classes = [
      "ag-grain-overlay",
      animated && "ag-grain-overlay--animated",
      className,
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <div ref={ref} className={classes} style={overlayStyle} {...rest}>
        <svg aria-hidden="true" className="ag-grain-overlay__svg">
          <filter id="ag-grain-filter">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.80"
              numOctaves="4"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="100%" height="100%" filter="url(#ag-grain-filter)" />
        </svg>
      </div>
    );
  },
);

GrainOverlay.displayName = "GrainOverlay";

/*  ━━━━ Embedded Styles ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
export const grainOverlayCSS = /* css */ `
.ag-grain-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  pointer-events: none;
  opacity: var(--grain-intensity, 0.05);
  mix-blend-mode: var(--grain-blend, overlay);
  overflow: hidden;
}

.ag-grain-overlay__svg {
  position: absolute;
  width: 200%;
  height: 200%;
  top: -50%;
  left: -50%;
}

/* Animated variant: step through transform offsets to flicker grain */
@keyframes ag-grain-shift {
  0%, 100% { transform: translate(0, 0); }
  10%      { transform: translate(-5%, -10%); }
  20%      { transform: translate(-15%, 5%); }
  30%      { transform: translate(7%, -25%); }
  40%      { transform: translate(-5%, 25%); }
  50%      { transform: translate(-15%, 10%); }
  60%      { transform: translate(15%, 0%); }
  70%      { transform: translate(0%, 15%); }
  80%      { transform: translate(3%, 35%); }
  90%      { transform: translate(-10%, 10%); }
}

.ag-grain-overlay--animated .ag-grain-overlay__svg {
  animation: ag-grain-shift 0.8s steps(1) infinite;
}

@media (prefers-reduced-motion: reduce) {
  .ag-grain-overlay--animated .ag-grain-overlay__svg {
    animation: none;
  }
}
`;
