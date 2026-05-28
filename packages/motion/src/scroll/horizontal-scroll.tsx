/**
 * @module horizontal-scroll
 * @description React component that wraps panels in a horizontal scroll
 * section driven by vertical scrolling via GSAP ScrollTrigger.
 */

import {
  useEffect,
  useRef,
  forwardRef,
  useImperativeHandle,
  type ReactNode,
  type CSSProperties,
} from 'react';
import { useReducedMotion } from '../providers/reduced-motion.js';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

/** Props for {@link HorizontalScroll}. */
export interface HorizontalScrollProps {
  /** Panel elements to scroll horizontally. */
  children: ReactNode;
  /** Scrub value — seconds of smoothing. @default 1 */
  speed?: number;
  /** Additional class name on the outer wrapper. */
  className?: string;
  /** Additional styles on the outer wrapper. */
  style?: CSSProperties;
  /** Snap to panel boundaries. @default false */
  snap?: boolean;
  /** Show ScrollTrigger markers. @default false */
  markers?: boolean;
}

/** Imperative handle for HorizontalScroll. */
export interface HorizontalScrollHandle {
  /** The container element. */
  container: HTMLDivElement | null;
  /** The inner scrolling wrapper. */
  wrapper: HTMLDivElement | null;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

/**
 * Horizontal scroll section driven by vertical scrolling.
 *
 * Panels are laid out in a flex row and translated via `xPercent`.
 * Uses `containerAnimation` internally so nested ScrollTrigger animations
 * inside panels can reference the horizontal scroll progress.
 *
 * @example
 * ```tsx
 * <HorizontalScroll speed={1.5}>
 *   <section className="panel" style={{ width: '100vw' }}>Panel 1</section>
 *   <section className="panel" style={{ width: '100vw' }}>Panel 2</section>
 *   <section className="panel" style={{ width: '100vw' }}>Panel 3</section>
 * </HorizontalScroll>
 * ```
 */
export const HorizontalScroll = forwardRef<HorizontalScrollHandle, HorizontalScrollProps>(
  function HorizontalScroll(
    { children, speed = 1, snap = false, markers = false, className, style },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement>(null);
    const wrapperRef = useRef<HTMLDivElement>(null);
    const reduced = useReducedMotion();

    useImperativeHandle(ref, () => ({
      container: containerRef.current,
      wrapper: wrapperRef.current,
    }));

    useEffect(() => {
      if (reduced) return;

      const container = containerRef.current;
      const wrapper = wrapperRef.current;
      if (!container || !wrapper) return;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const gsap = (globalThis as any).gsap;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const ScrollTrigger = (globalThis as any).ScrollTrigger ?? gsap?.ScrollTrigger;

      if (!gsap || !ScrollTrigger) {
        console.warn(
          '[@ag/motion] HorizontalScroll requires GSAP + ScrollTrigger.',
        );
        return;
      }

      const panels = wrapper.children;
      const panelCount = panels.length;
      if (panelCount === 0) return;

      const tween = gsap.to(panels, {
        xPercent: -100 * (panelCount - 1),
        ease: 'none',
        scrollTrigger: {
          trigger: container,
          pin: true,
          scrub: speed,
          markers,
          snap: snap ? 1 / (panelCount - 1) : undefined,
          invalidateOnRefresh: true,
          end: () => `+=${wrapper.scrollWidth - wrapper.offsetWidth}`,
        },
      });

      return () => {
        tween.scrollTrigger?.kill();
        tween.kill();
        ScrollTrigger.refresh();
      };
    }, [reduced, speed, snap, markers]);

    // When reduced motion is on, just show panels in normal flow.
    if (reduced) {
      return (
        <div className={className} style={style}>
          {children}
        </div>
      );
    }

    return (
      <div
        ref={containerRef}
        className={className}
        style={{
          overflow: 'hidden',
          ...style,
        }}
      >
        <div
          ref={wrapperRef}
          style={{
            display: 'flex',
            flexWrap: 'nowrap',
            width: 'max-content',
          }}
        >
          {children}
        </div>
      </div>
    );
  },
);
