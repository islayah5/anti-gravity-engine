import { forwardRef, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";

/** Variant styles for the glass effect */
export type GlassVariant = "glass" | "liquid-glass";

export interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  /** Content inside the glass card */
  children?: ReactNode;
  /** Backdrop blur radius in pixels @default 15 */
  blur?: number;
  /** Background opacity (0–1) @default 0.15 */
  opacity?: number;
  /** Visual variant — 'glass' for standard, 'liquid-glass' for Apple 2025-style @default "glass" */
  variant?: GlassVariant;
}

/**
 * `<GlassCard>` — Frosted-glass container with backdrop-filter effects.
 *
 * The `liquid-glass` variant applies higher blur, elevated saturation,
 * and an inset shadow to approximate the Apple 2025 liquid-glass aesthetic.
 */
export const GlassCard = forwardRef<HTMLDivElement, GlassCardProps>(
  ({ children, blur = 15, opacity = 0.15, variant = "glass", className, style, ...rest }, ref) => {
    const isLiquid = variant === "liquid-glass";
    const effectiveBlur = isLiquid ? Math.max(blur, 40) : blur;
    const saturate = isLiquid ? 2.2 : 1.6;

    const cardStyle: CSSProperties = {
      "--glass-blur": `${effectiveBlur}px`,
      "--glass-bg-opacity": opacity,
      "--glass-saturate": saturate,
      "--glass-border-opacity": isLiquid ? 0.25 : 0.15,
      ...style,
    } as CSSProperties;

    const classes = [
      "ag-glass-card",
      isLiquid && "ag-glass-card--liquid",
      className,
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <div ref={ref} className={classes} style={cardStyle} {...rest}>
        {children}
      </div>
    );
  },
);

GlassCard.displayName = "GlassCard";

/*  ━━━━ Embedded Styles (import glass-card.css or include in global) ━━━━━━ */
export const glassCardCSS = /* css */ `
.ag-glass-card {
  position: relative;
  background: oklch(1 0 0 / var(--glass-bg-opacity, 0.15));
  backdrop-filter: blur(var(--glass-blur, 15px)) saturate(var(--glass-saturate, 1.6));
  -webkit-backdrop-filter: blur(var(--glass-blur, 15px)) saturate(var(--glass-saturate, 1.6));
  border: 1px solid oklch(1 0 0 / var(--glass-border-opacity, 0.15));
  border-radius: var(--radius-xl, 21px);
  padding: var(--space-lg, 21px);
  box-shadow: var(--shadow-sm);
  transition: box-shadow var(--duration-normal, 250ms) var(--ease-out);
}

.ag-glass-card:hover {
  box-shadow: var(--shadow-md);
}

.ag-glass-card--liquid {
  background: oklch(1 0 0 / var(--glass-bg-opacity, 0.08));
  box-shadow:
    var(--shadow-md),
    inset 0 1px 0 0 oklch(1 0 0 / 0.20),
    inset 0 -1px 0 0 oklch(0 0 0 / 0.05);
}

.ag-glass-card--liquid:hover {
  box-shadow:
    var(--shadow-lg),
    inset 0 1px 0 0 oklch(1 0 0 / 0.25),
    inset 0 -1px 0 0 oklch(0 0 0 / 0.08);
}

@media (prefers-color-scheme: dark) {
  .ag-glass-card {
    background: oklch(0 0 0 / var(--glass-bg-opacity, 0.25));
    border-color: oklch(1 0 0 / var(--glass-border-opacity, 0.08));
  }

  .ag-glass-card--liquid {
    background: oklch(0 0 0 / var(--glass-bg-opacity, 0.15));
  }
}

[data-theme="dark"] .ag-glass-card {
  background: oklch(0 0 0 / var(--glass-bg-opacity, 0.25));
  border-color: oklch(1 0 0 / var(--glass-border-opacity, 0.08));
}

[data-theme="dark"] .ag-glass-card--liquid {
  background: oklch(0 0 0 / var(--glass-bg-opacity, 0.15));
}
`;
