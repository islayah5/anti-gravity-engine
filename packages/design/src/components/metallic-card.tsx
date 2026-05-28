import { forwardRef, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";

export type MetallicVariant = "silver" | "gold" | "copper";

export interface MetallicCardProps extends HTMLAttributes<HTMLDivElement> {
  /** Card content */
  children?: ReactNode;
  /** Metal finish variant @default "silver" */
  variant?: MetallicVariant;
}

const METAL_GRADIENTS: Record<MetallicVariant, string> = {
  silver: `linear-gradient(
    135deg,
    oklch(0.82 0.005 264) 0%,
    oklch(0.92 0.003 264) 25%,
    oklch(0.78 0.008 264) 50%,
    oklch(0.88 0.004 264) 75%,
    oklch(0.80 0.006 264) 100%
  )`,
  gold: `linear-gradient(
    135deg,
    oklch(0.72 0.10 85) 0%,
    oklch(0.82 0.12 80) 25%,
    oklch(0.68 0.08 90) 50%,
    oklch(0.78 0.11 82) 75%,
    oklch(0.70 0.09 88) 100%
  )`,
  copper: `linear-gradient(
    135deg,
    oklch(0.62 0.10 45) 0%,
    oklch(0.72 0.12 40) 25%,
    oklch(0.58 0.08 50) 50%,
    oklch(0.68 0.11 42) 75%,
    oklch(0.60 0.09 48) 100%
  )`,
};

const SHINE_COLORS: Record<MetallicVariant, string> = {
  silver: "oklch(1 0 0 / 0.35)",
  gold:   "oklch(0.95 0.06 80 / 0.40)",
  copper: "oklch(0.90 0.05 45 / 0.35)",
};

/**
 * `<MetallicCard>` — Brushed-metal card with hover-triggered shine sweep.
 *
 * Background uses a multi-stop linear gradient to simulate brushed metal.
 * On hover, a diagonal shine sweeps from left to right via `translateX`.
 */
export const MetallicCard = forwardRef<HTMLDivElement, MetallicCardProps>(
  ({ children, variant = "silver", className, style, ...rest }, ref) => {
    const cardStyle: CSSProperties = {
      "--metal-gradient": METAL_GRADIENTS[variant],
      "--metal-shine-color": SHINE_COLORS[variant],
      ...style,
    } as CSSProperties;

    const classes = [
      "ag-metallic-card",
      `ag-metallic-card--${variant}`,
      className,
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <div ref={ref} className={classes} style={cardStyle} {...rest}>
        <div className="ag-metallic-card__shine" aria-hidden="true" />
        <div className="ag-metallic-card__content">{children}</div>
      </div>
    );
  },
);

MetallicCard.displayName = "MetallicCard";

/*  ━━━━ Embedded Styles ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
export const metallicCardCSS = /* css */ `
.ag-metallic-card {
  position: relative;
  overflow: hidden;
  background: var(--metal-gradient);
  border-radius: var(--radius-xl, 21px);
  padding: var(--space-lg, 21px);
  box-shadow: var(--shadow-md);
  border: 1px solid oklch(1 0 0 / 0.12);
  transition: box-shadow var(--duration-normal, 250ms) var(--ease-out);
}

.ag-metallic-card:hover {
  box-shadow: var(--shadow-lg);
}

.ag-metallic-card__content {
  position: relative;
  z-index: 1;
}

/* Shine sweep layer */
.ag-metallic-card__shine {
  position: absolute;
  inset: 0;
  z-index: 0;
  background: linear-gradient(
    105deg,
    transparent 30%,
    var(--metal-shine-color, oklch(1 0 0 / 0.35)) 45%,
    var(--metal-shine-color, oklch(1 0 0 / 0.35)) 55%,
    transparent 70%
  );
  transform: translateX(-100%);
  transition: transform var(--duration-slow, 450ms) var(--ease-out);
  pointer-events: none;
}

.ag-metallic-card:hover .ag-metallic-card__shine {
  transform: translateX(100%);
}

/* Dark mode: slightly desaturate the metal */
@media (prefers-color-scheme: dark) {
  .ag-metallic-card {
    border-color: oklch(1 0 0 / 0.06);
  }
}

[data-theme="dark"] .ag-metallic-card {
  border-color: oklch(1 0 0 / 0.06);
}

@media (prefers-reduced-motion: reduce) {
  .ag-metallic-card__shine {
    display: none;
  }
}
`;
