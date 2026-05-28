import { forwardRef, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";

export interface AuroraBgProps extends HTMLAttributes<HTMLDivElement> {
  /** Content rendered on top of the aurora effect */
  children?: ReactNode;
  /** Three OKLCH colors for the animated blobs @default brand-derived */
  colors?: [string, string, string];
  /** Full animation cycle duration @default "20s" */
  speed?: string;
  /** Blob opacity (0–1) @default 0.5 */
  intensity?: number;
}

const DEFAULT_COLORS: [string, string, string] = [
  "oklch(0.55 0.25 264)",   /* brand */
  "oklch(0.55 0.22 294)",   /* analogous +30 */
  "oklch(0.50 0.20 234)",   /* analogous -30 */
];

/**
 * `<AuroraBg>` — Animated aurora/gradient background with 3 floating blobs.
 *
 * Each blob is a large circle with `filter: blur(120px)` and
 * `mix-blend-mode: screen`, animated on different delays for organic motion.
 * Requires a dark background base to look correct.
 */
export const AuroraBg = forwardRef<HTMLDivElement, AuroraBgProps>(
  (
    {
      children,
      colors = DEFAULT_COLORS,
      speed = "20s",
      intensity = 0.5,
      className,
      style,
      ...rest
    },
    ref,
  ) => {
    const containerStyle: CSSProperties = {
      "--aurora-color-1": colors[0],
      "--aurora-color-2": colors[1],
      "--aurora-color-3": colors[2],
      "--aurora-speed": speed,
      "--aurora-intensity": intensity,
      ...style,
    } as CSSProperties;

    const classes = ["ag-aurora-bg", className].filter(Boolean).join(" ");

    return (
      <div ref={ref} className={classes} style={containerStyle} {...rest}>
        <div className="ag-aurora-bg__blobs" aria-hidden="true">
          <div className="ag-aurora-bg__blob ag-aurora-bg__blob--1" />
          <div className="ag-aurora-bg__blob ag-aurora-bg__blob--2" />
          <div className="ag-aurora-bg__blob ag-aurora-bg__blob--3" />
        </div>
        {children && <div className="ag-aurora-bg__content">{children}</div>}
      </div>
    );
  },
);

AuroraBg.displayName = "AuroraBg";

/*  ━━━━ Embedded Styles ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
export const auroraBgCSS = /* css */ `
.ag-aurora-bg {
  position: relative;
  overflow: hidden;
  background: oklch(0.08 0.012 264);
  isolation: isolate;
}

.ag-aurora-bg__blobs {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
}

.ag-aurora-bg__blob {
  position: absolute;
  width: 50%;
  aspect-ratio: 1;
  border-radius: 50%;
  filter: blur(120px);
  mix-blend-mode: screen;
  opacity: var(--aurora-intensity, 0.5);
  will-change: transform;
}

.ag-aurora-bg__blob--1 {
  background: var(--aurora-color-1, oklch(0.55 0.25 264));
  top: -10%;
  left: -5%;
  animation: ag-aurora-float-1 var(--aurora-speed, 20s) ease-in-out infinite;
}

.ag-aurora-bg__blob--2 {
  background: var(--aurora-color-2, oklch(0.55 0.22 294));
  top: 20%;
  right: -10%;
  animation: ag-aurora-float-2 var(--aurora-speed, 20s) ease-in-out infinite;
  animation-delay: calc(var(--aurora-speed, 20s) * -0.33);
}

.ag-aurora-bg__blob--3 {
  background: var(--aurora-color-3, oklch(0.50 0.20 234));
  bottom: -15%;
  left: 25%;
  animation: ag-aurora-float-3 var(--aurora-speed, 20s) ease-in-out infinite;
  animation-delay: calc(var(--aurora-speed, 20s) * -0.66);
}

@keyframes ag-aurora-float-1 {
  0%, 100% { transform: translate(0, 0) scale(1); }
  25%      { transform: translate(15%, 20%) scale(1.1); }
  50%      { transform: translate(5%, 35%) scale(0.95); }
  75%      { transform: translate(-10%, 15%) scale(1.05); }
}

@keyframes ag-aurora-float-2 {
  0%, 100% { transform: translate(0, 0) scale(1); }
  25%      { transform: translate(-20%, 10%) scale(1.08); }
  50%      { transform: translate(-10%, -15%) scale(1.12); }
  75%      { transform: translate(10%, -5%) scale(0.92); }
}

@keyframes ag-aurora-float-3 {
  0%, 100% { transform: translate(0, 0) scale(1); }
  25%      { transform: translate(20%, -10%) scale(1.05); }
  50%      { transform: translate(-5%, -20%) scale(1.1); }
  75%      { transform: translate(-15%, 5%) scale(0.95); }
}

.ag-aurora-bg__content {
  position: relative;
  z-index: 1;
}

@media (prefers-reduced-motion: reduce) {
  .ag-aurora-bg__blob {
    animation: none !important;
  }
}
`;
