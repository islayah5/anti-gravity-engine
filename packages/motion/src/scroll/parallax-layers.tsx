/**
 * @module parallax-layers
 * @description CSS `perspective` + `translateZ` based parallax system.
 * No JavaScript scroll handlers required — pure GPU-composited CSS.
 */

import { forwardRef, type CSSProperties, type ReactNode } from 'react';
import { useReducedMotion } from '../providers/reduced-motion.js';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

/** A single parallax layer definition. */
export interface ParallaxLayer {
  /** React content for this layer. */
  children: ReactNode;
  /**
   * Depth value — how far "into" the screen this layer sits.
   * Negative values bring the layer closer; positive push it further.
   * Range roughly -300 to 300 for a default perspective of 1000px.
   * @default 0
   */
  depth: number;
  /** Additional styles on the layer div. */
  style?: CSSProperties;
  /** Additional class name. */
  className?: string;
}

/** Props for {@link ParallaxLayers}. */
export interface ParallaxLayersProps {
  /**
   * Array of layer definitions. Maximum 4 layers enforced for 60fps.
   */
  layers: ParallaxLayer[];
  /**
   * CSS perspective value in pixels. Higher = subtler effect.
   * @default 1000
   */
  perspective?: number;
  /** Additional styles on the container. */
  style?: CSSProperties;
  /** Additional class name on the container. */
  className?: string;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

/**
 * CSS-only parallax using `perspective` and `translateZ`.
 *
 * Each layer is offset on the Z axis and counter-scaled so content
 * appears at its natural size but scrolls at a different rate.
 *
 * @remarks
 * - Max 4 layers enforced (additional layers are clipped with a warning).
 * - When `prefers-reduced-motion` is active, all layers render at z=0.
 *
 * @example
 * ```tsx
 * <ParallaxLayers
 *   perspective={800}
 *   layers={[
 *     { depth: -200, children: <img src="/bg.jpg" /> },
 *     { depth: 0,    children: <h1>Hello</h1> },
 *     { depth: 100,  children: <div className="foreground" /> },
 *   ]}
 * />
 * ```
 */
export const ParallaxLayers = forwardRef<HTMLDivElement, ParallaxLayersProps>(
  function ParallaxLayers(
    { layers: rawLayers, perspective = 1000, style, className },
    ref,
  ) {
    const reduced = useReducedMotion();

    // Enforce max 4 layers.
    const layers = rawLayers.slice(0, 4);
    if (rawLayers.length > 4) {
      console.warn(
        `[@ag/motion] ParallaxLayers: max 4 layers for 60fps. Got ${rawLayers.length}, using first 4.`,
      );
    }

    return (
      <div
        ref={ref}
        className={className}
        style={{
          perspective: reduced ? 'none' : `${perspective}px`,
          perspectiveOrigin: '50% 50%',
          overflowX: 'hidden',
          overflowY: 'auto',
          position: 'relative',
          transformStyle: 'preserve-3d',
          height: '100%',
          ...style,
        }}
      >
        {layers.map((layer, i) => {
          const z = reduced ? 0 : layer.depth;
          // Counter-scale so content appears at natural size despite translateZ.
          const scale = reduced ? 1 : (perspective - z) / perspective;

          return (
            <div
              key={i}
              className={layer.className}
              style={{
                position: 'absolute',
                inset: 0,
                transform: `translateZ(${z}px) scale(${scale})`,
                transformOrigin: '50% 50%',
                zIndex: i,
                // Prevent blurring from sub-pixel rendering.
                willChange: 'transform',
                ...layer.style,
              }}
            >
              {layer.children}
            </div>
          );
        })}
      </div>
    );
  },
);
