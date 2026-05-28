import { forwardRef, type CSSProperties, type HTMLAttributes } from "react";

export interface Skeleton3dProps extends HTMLAttributes<HTMLDivElement> {
  /** Aspect ratio of the skeleton placeholder @default "16/9" */
  aspectRatio?: string;
  /** Border radius @default "16px" */
  borderRadius?: string;
  /** Whether to animate the shimmer @default true */
  animated?: boolean;
}

/**
 * `<Skeleton3d>` — Shimmer-animated content placeholder.
 *
 * Uses an animated `linear-gradient` via `background-position`
 * to create a smooth shimmer sweep. Sizes itself via `aspect-ratio`.
 */
export const Skeleton3d = forwardRef<HTMLDivElement, Skeleton3dProps>(
  (
    {
      aspectRatio = "16/9",
      borderRadius = "16px",
      animated = true,
      className,
      style,
      ...rest
    },
    ref,
  ) => {
    const skeletonStyle: CSSProperties = {
      "--skeleton-ratio": aspectRatio,
      "--skeleton-radius": borderRadius,
      ...style,
    } as CSSProperties;

    const classes = [
      "ag-skeleton-3d",
      animated && "ag-skeleton-3d--animated",
      className,
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <div
        ref={ref}
        className={classes}
        style={skeletonStyle}
        role="status"
        aria-label="Loading…"
        {...rest}
      />
    );
  },
);

Skeleton3d.displayName = "Skeleton3d";

/*  ━━━━ Embedded Styles ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
export const skeleton3dCSS = /* css */ `
@keyframes ag-shimmer {
  0%   { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}

.ag-skeleton-3d {
  aspect-ratio: var(--skeleton-ratio, 16/9);
  border-radius: var(--skeleton-radius, 16px);
  width: 100%;
  background-color: var(--surface-mid, oklch(0.92 0.006 264));
  background-image: linear-gradient(
    90deg,
    var(--surface-mid, oklch(0.92 0.006 264)) 25%,
    var(--surface-high, oklch(0.88 0.008 264)) 37%,
    var(--surface-mid, oklch(0.92 0.006 264)) 63%
  );
  background-size: 200% 100%;
  overflow: hidden;
  position: relative;
}

.ag-skeleton-3d--animated {
  animation: ag-shimmer 1.8s var(--ease-in-out, ease-in-out) infinite;
}

/* Subtle 3D depth: inset shadow + subtle border */
.ag-skeleton-3d::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  box-shadow: inset 0 2px 4px oklch(0 0 0 / 0.04);
  border: 1px solid oklch(0 0 0 / 0.04);
  pointer-events: none;
}

/* ── Dark mode ───────────────────────────────────────────────────────── */
@media (prefers-color-scheme: dark) {
  .ag-skeleton-3d {
    background-color: var(--surface-mid, oklch(0.16 0.012 264));
    background-image: linear-gradient(
      90deg,
      var(--surface-mid, oklch(0.16 0.012 264)) 25%,
      var(--surface-high, oklch(0.22 0.016 264)) 37%,
      var(--surface-mid, oklch(0.16 0.012 264)) 63%
    );
  }

  .ag-skeleton-3d::after {
    box-shadow: inset 0 2px 4px oklch(0 0 0 / 0.12);
    border-color: oklch(1 0 0 / 0.04);
  }
}

[data-theme="dark"] .ag-skeleton-3d {
  background-color: var(--surface-mid, oklch(0.16 0.012 264));
  background-image: linear-gradient(
    90deg,
    var(--surface-mid, oklch(0.16 0.012 264)) 25%,
    var(--surface-high, oklch(0.22 0.016 264)) 37%,
    var(--surface-mid, oklch(0.16 0.012 264)) 63%
  );
}

[data-theme="dark"] .ag-skeleton-3d::after {
  box-shadow: inset 0 2px 4px oklch(0 0 0 / 0.12);
  border-color: oklch(1 0 0 / 0.04);
}

@media (prefers-reduced-motion: reduce) {
  .ag-skeleton-3d--animated {
    animation: none;
  }
}
`;
