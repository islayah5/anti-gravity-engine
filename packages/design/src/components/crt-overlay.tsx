import { forwardRef, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";

export interface CrtOverlayProps extends HTMLAttributes<HTMLDivElement> {
  /** Content rendered beneath the CRT effect */
  children?: ReactNode;
  /** Show horizontal scanlines @default true */
  scanlines?: boolean;
  /** Show vignette darkened corners @default true */
  vignette?: boolean;
  /** Show animated scrolling scanline bar @default false */
  scrollBar?: boolean;
  /** Scanline opacity (0–1) @default 0.08 */
  scanlineOpacity?: number;
}

/**
 * `<CrtOverlay>` — Retro CRT monitor effect layer.
 *
 * Scanlines via repeating `linear-gradient`, vignette via `radial-gradient`,
 * optional scrolling bright bar across the screen.
 * Also exports `.ag-phosphor-glow` class for phosphor text styling.
 */
export const CrtOverlay = forwardRef<HTMLDivElement, CrtOverlayProps>(
  (
    {
      children,
      scanlines = true,
      vignette = true,
      scrollBar = false,
      scanlineOpacity = 0.08,
      className,
      style,
      ...rest
    },
    ref,
  ) => {
    const overlayStyle: CSSProperties = {
      "--crt-scanline-opacity": scanlineOpacity,
      ...style,
    } as CSSProperties;

    const classes = ["ag-crt-overlay", className].filter(Boolean).join(" ");

    return (
      <div ref={ref} className={classes} style={overlayStyle} {...rest}>
        {children}
        {scanlines && <div className="ag-crt-overlay__scanlines" aria-hidden="true" />}
        {vignette && <div className="ag-crt-overlay__vignette" aria-hidden="true" />}
        {scrollBar && <div className="ag-crt-overlay__scrollbar" aria-hidden="true" />}
      </div>
    );
  },
);

CrtOverlay.displayName = "CrtOverlay";

/*  ━━━━ Embedded Styles ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
export const crtOverlayCSS = /* css */ `
.ag-crt-overlay {
  position: relative;
  overflow: hidden;
}

/* ── Scanlines ───────────────────────────────────────────────────────── */
.ag-crt-overlay__scanlines {
  position: absolute;
  inset: 0;
  z-index: 10;
  pointer-events: none;
  background: repeating-linear-gradient(
    0deg,
    oklch(0 0 0 / var(--crt-scanline-opacity, 0.08)) 0px,
    oklch(0 0 0 / var(--crt-scanline-opacity, 0.08)) 1px,
    transparent 1px,
    transparent 3px
  );
}

/* ── Vignette ────────────────────────────────────────────────────────── */
.ag-crt-overlay__vignette {
  position: absolute;
  inset: 0;
  z-index: 11;
  pointer-events: none;
  background: radial-gradient(
    ellipse at center,
    transparent 55%,
    oklch(0 0 0 / 0.35) 85%,
    oklch(0 0 0 / 0.65) 100%
  );
}

/* ── Scrolling bar ───────────────────────────────────────────────────── */
@keyframes ag-crt-scroll {
  0%   { transform: translateY(-100%); }
  100% { transform: translateY(100vh); }
}

.ag-crt-overlay__scrollbar {
  position: absolute;
  left: 0;
  right: 0;
  height: 80px;
  z-index: 12;
  pointer-events: none;
  background: linear-gradient(
    to bottom,
    transparent,
    oklch(1 0 0 / 0.03) 40%,
    oklch(1 0 0 / 0.04) 50%,
    oklch(1 0 0 / 0.03) 60%,
    transparent
  );
  animation: ag-crt-scroll 8s linear infinite;
}

/* ── Phosphor glow text class ────────────────────────────────────────── */
.ag-phosphor-glow {
  color: oklch(0.85 0.18 145);
  text-shadow:
    0 0 4px  oklch(0.85 0.18 145 / 0.6),
    0 0 12px oklch(0.85 0.18 145 / 0.3),
    0 0 24px oklch(0.85 0.18 145 / 0.15);
  font-family: var(--font-mono, monospace);
}

@media (prefers-reduced-motion: reduce) {
  .ag-crt-overlay__scrollbar {
    animation: none;
    display: none;
  }
}
`;
