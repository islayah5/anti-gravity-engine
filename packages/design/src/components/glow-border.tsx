import { forwardRef, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";

export interface GlowBorderProps extends HTMLAttributes<HTMLDivElement> {
  /** Content inside the glow-bordered container */
  children?: ReactNode;
  /** Gradient colors for the animated border @default rainbow OKLCH stops */
  colors?: string[];
  /** Full rotation cycle duration @default "3s" */
  speed?: string;
  /** Radius of the outer glow effect in pixels @default 15 */
  glowRadius?: number;
  /** Border thickness in pixels @default 2 */
  borderWidth?: number;
  /** Border radius of the container @default "16px" */
  borderRadius?: string;
}

const DEFAULT_COLORS = [
  "oklch(0.70 0.20 0)",
  "oklch(0.70 0.20 60)",
  "oklch(0.70 0.20 120)",
  "oklch(0.70 0.20 180)",
  "oklch(0.70 0.20 240)",
  "oklch(0.70 0.20 300)",
  "oklch(0.70 0.20 360)",
];

/**
 * `<GlowBorder>` — Animated conic-gradient border with a blurred glow layer.
 *
 * Uses `@property --angle` to animate a `conic-gradient` rotation.
 * Two pseudo-elements: `::before` renders the sharp gradient border,
 * `::after` renders the blurred glow halo behind it.
 */
export const GlowBorder = forwardRef<HTMLDivElement, GlowBorderProps>(
  (
    {
      children,
      colors = DEFAULT_COLORS,
      speed = "3s",
      glowRadius = 15,
      borderWidth = 2,
      borderRadius = "16px",
      className,
      style,
      ...rest
    },
    ref,
  ) => {
    const gradient = `conic-gradient(from var(--glow-angle, 0deg), ${colors.join(", ")})`;

    const containerStyle: CSSProperties = {
      "--glow-gradient": gradient,
      "--glow-speed": speed,
      "--glow-radius": `${glowRadius}px`,
      "--glow-border-width": `${borderWidth}px`,
      "--glow-border-radius": borderRadius,
      ...style,
    } as CSSProperties;

    const classes = ["ag-glow-border", className].filter(Boolean).join(" ");

    return (
      <div ref={ref} className={classes} style={containerStyle} {...rest}>
        <div className="ag-glow-border__content">{children}</div>
      </div>
    );
  },
);

GlowBorder.displayName = "GlowBorder";

/*  ━━━━ Embedded Styles ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
export const glowBorderCSS = /* css */ `
/* Register the custom property for animation */
@property --glow-angle {
  syntax: "<angle>";
  initial-value: 0deg;
  inherits: false;
}

@keyframes ag-glow-rotate {
  to {
    --glow-angle: 360deg;
  }
}

.ag-glow-border {
  --glow-gradient: conic-gradient(from 0deg, oklch(0.70 0.20 0), oklch(0.70 0.20 120), oklch(0.70 0.20 240), oklch(0.70 0.20 360));
  --glow-speed: 3s;
  --glow-radius: 15px;
  --glow-border-width: 2px;
  --glow-border-radius: 16px;

  position: relative;
  border-radius: var(--glow-border-radius);
  padding: var(--glow-border-width);
  background: var(--glow-gradient);
  animation: ag-glow-rotate var(--glow-speed) linear infinite;
}

/* Blurred glow layer behind */
.ag-glow-border::after {
  content: "";
  position: absolute;
  inset: calc(var(--glow-border-width) * -0.5);
  border-radius: var(--glow-border-radius);
  background: var(--glow-gradient);
  animation: ag-glow-rotate var(--glow-speed) linear infinite;
  filter: blur(var(--glow-radius));
  opacity: 0.6;
  z-index: -1;
}

/* Inner content clipped to dark background */
.ag-glow-border__content {
  background: var(--surface-lowest, oklch(0.10 0.008 264));
  border-radius: calc(var(--glow-border-radius) - var(--glow-border-width));
  padding: var(--space-lg, 21px);
  position: relative;
  z-index: 1;
}

@media (prefers-reduced-motion: reduce) {
  .ag-glow-border,
  .ag-glow-border::after {
    animation: none;
  }
}
`;
