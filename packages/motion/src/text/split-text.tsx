/**
 * @module split-text
 * @description React wrapper around GSAP SplitText for character / word / line
 * splitting with scroll-triggered animation.
 */

import {
  useEffect,
  useRef,
  forwardRef,
  type ReactNode,
  type CSSProperties,
} from 'react';
import { useReducedMotion } from '../providers/reduced-motion.js';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

/** Split granularity. */
export type SplitType = 'chars' | 'words' | 'lines';

/** Animation config applied to each split element. */
export interface SplitAnimation {
  /** GSAP `from` vars (initial state). */
  from: gsap.TweenVars;
  /** GSAP `to` vars (final state). If omitted, uses `.from()` instead. */
  to?: gsap.TweenVars;
  /** Stagger between elements. @default 0.03 */
  stagger?: number;
  /** Duration per element. @default 0.6 */
  duration?: number;
  /** GSAP ease. @default "power2.out" */
  ease?: string;
}

/** ScrollTrigger configuration for the animation. */
export interface SplitScrollTrigger {
  /** Start position. @default "top 85%" */
  start?: string;
  /** End position. @default "bottom 20%" */
  end?: string;
  /** Scrub. @default false */
  scrub?: boolean | number;
  /** Toggle actions. @default "play none none none" */
  toggleActions?: string;
}

/** Props for {@link SplitText}. */
export interface SplitTextProps {
  /** The text content (or children) to split. */
  children: ReactNode;
  /** How to split the text. @default 'chars' */
  type?: SplitType | SplitType[];
  /** Animation configuration. */
  animation?: SplitAnimation;
  /** ScrollTrigger options. If omitted, animation plays on mount. */
  trigger?: SplitScrollTrigger;
  /** HTML tag for the container. @default 'div' */
  as?: keyof JSX.IntrinsicElements;
  /** Additional class name. */
  className?: string;
  /** Additional styles. */
  style?: CSSProperties;
  /** ARIA label — set on container before splitting to preserve accessibility. */
  ariaLabel?: string;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

/**
 * React wrapper for GSAP SplitText with optional scroll-triggered animation.
 *
 * Sets `aria-label` on the container before splitting so screen readers
 * receive the original text. Calls `split.revert()` on unmount.
 *
 * @example
 * ```tsx
 * <SplitText
 *   type="chars"
 *   animation={{
 *     from: { opacity: 0, y: 50 },
 *     stagger: 0.02,
 *   }}
 *   trigger={{ start: 'top 80%' }}
 * >
 *   Hello World
 * </SplitText>
 * ```
 */
export const SplitText = forwardRef<HTMLElement, SplitTextProps>(
  function SplitText(
    {
      children,
      type = 'chars',
      animation,
      trigger,
      as: Tag = 'div',
      className,
      style,
      ariaLabel,
    },
    ref,
  ) {
    const innerRef = useRef<HTMLElement>(null);
    const reduced = useReducedMotion();

    // Merge forwarded ref with inner ref.
    const setRef = (node: HTMLElement | null) => {
      (innerRef as React.MutableRefObject<HTMLElement | null>).current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) (ref as React.MutableRefObject<HTMLElement | null>).current = node;
    };

    useEffect(() => {
      if (reduced) return;

      const el = innerRef.current;
      if (!el) return;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const gsap = (globalThis as any).gsap;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const GSAPSplitText = (globalThis as any).SplitText ?? gsap?.SplitText;

      if (!gsap || !GSAPSplitText) {
        console.warn(
          '[@ag/motion] SplitText requires GSAP + SplitText plugin.',
        );
        return;
      }

      // Set aria-label before we mangle the DOM.
      if (!el.getAttribute('aria-label')) {
        el.setAttribute('aria-label', el.textContent ?? '');
      }

      const splitTypes = Array.isArray(type) ? type.join(',') : type;
      const split = new GSAPSplitText(el, { type: splitTypes });

      // Determine which elements to animate.
      const targets =
        split.chars?.length > 0
          ? split.chars
          : split.words?.length > 0
            ? split.words
            : split.lines;

      if (animation && targets?.length) {
        const {
          from,
          to,
          stagger = 0.03,
          duration = 0.6,
          ease = 'power2.out',
        } = animation;

        const scrollTriggerConfig = trigger
          ? {
              scrollTrigger: {
                trigger: el,
                start: trigger.start ?? 'top 85%',
                end: trigger.end ?? 'bottom 20%',
                scrub: trigger.scrub ?? false,
                toggleActions:
                  trigger.toggleActions ?? 'play none none none',
              },
            }
          : {};

        if (to) {
          gsap.fromTo(targets, from, {
            ...to,
            stagger,
            duration,
            ease,
            ...scrollTriggerConfig,
          });
        } else {
          gsap.from(targets, {
            ...from,
            stagger,
            duration,
            ease,
            ...scrollTriggerConfig,
          });
        }
      }

      // Cleanup: revert the split.
      return () => {
        split.revert();
      };
    }, [reduced, type, animation, trigger]);

    // Cast Tag for JSX.
    const Component = Tag as React.ElementType;

    return (
      <Component
        ref={setRef}
        className={className}
        style={style}
        aria-label={ariaLabel}
      >
        {children}
      </Component>
    );
  },
);
