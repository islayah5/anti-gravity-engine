/**
 * @module lenis-provider
 * @description React Context that initialises and provides a Lenis smooth-scroll
 * instance. Syncs with GSAP ScrollTrigger when present and respects
 * `prefers-reduced-motion`.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import Lenis from 'lenis';
import { useReducedMotion } from './reduced-motion.js';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

/** Scroll data emitted on each Lenis tick. */
export interface LenisScrollData {
  /** Current scroll position in pixels. */
  scroll: number;
  /** Instantaneous scroll velocity. */
  velocity: number;
  /** Normalised progress 0 → 1. */
  progress: number;
  /** Scroll direction: 1 = down / right, -1 = up / left. */
  direction: number;
}

/** Configuration props for {@link LenisProvider}. */
export interface LenisProviderProps {
  children: ReactNode;
  /** Lerp factor (0–1). Lower = smoother. @default 0.1 */
  lerp?: number;
  /** Animation duration in seconds (alternative to lerp). @default 1.2 */
  duration?: number;
  /** Scroll orientation. @default 'vertical' */
  orientation?: 'vertical' | 'horizontal';
  /** Enable smooth wheel scrolling. @default true */
  smoothWheel?: boolean;
  /** Sync with GSAP ScrollTrigger via scrollerProxy. @default true */
  syncScrollTrigger?: boolean;
  /** The wrapper element — defaults to `window`. */
  wrapper?: HTMLElement | Window;
  /** The content element — auto-detected if omitted. */
  content?: HTMLElement;
}

/* ------------------------------------------------------------------ */
/*  Context                                                            */
/* ------------------------------------------------------------------ */

interface LenisContextValue {
  /** The Lenis instance (null until mounted / if reduced-motion). */
  lenis: Lenis | null;
  /** Latest scroll data. */
  scrollData: LenisScrollData;
}

const LenisContext = createContext<LenisContextValue>({
  lenis: null,
  scrollData: { scroll: 0, velocity: 0, progress: 0, direction: 1 },
});

/* ------------------------------------------------------------------ */
/*  Provider                                                           */
/* ------------------------------------------------------------------ */

/**
 * Initialises Lenis smooth scrolling and provides the instance via context.
 *
 * @example
 * ```tsx
 * <ReducedMotionProvider>
 *   <LenisProvider lerp={0.08}>
 *     <App />
 *   </LenisProvider>
 * </ReducedMotionProvider>
 * ```
 */
export function LenisProvider({
  children,
  lerp = 0.1,
  duration = 1.2,
  orientation = 'vertical',
  smoothWheel = true,
  syncScrollTrigger = true,
  wrapper,
  content,
}: LenisProviderProps) {
  const reduced = useReducedMotion();
  const lenisRef = useRef<Lenis | null>(null);
  const rafRef = useRef<number>(0);

  const [scrollData, setScrollData] = useState<LenisScrollData>({
    scroll: 0,
    velocity: 0,
    progress: 0,
    direction: 1,
  });

  // Stable callback to avoid re-attaching listener every render.
  const onScroll = useCallback((data: Lenis) => {
    setScrollData({
      scroll: data.scroll,
      velocity: data.velocity,
      progress: data.progress,
      direction: data.direction,
    });
  }, []);

  useEffect(() => {
    // Skip smooth scroll entirely when reduced motion is preferred.
    if (reduced) return;

    const lenis = new Lenis({
      lerp,
      duration,
      orientation,
      smoothWheel,
      ...(wrapper && wrapper !== window ? { wrapper: wrapper as HTMLElement } : {}),
      ...(content ? { content } : {}),
    });

    lenisRef.current = lenis;

    lenis.on('scroll', onScroll);

    // ---- GSAP ScrollTrigger sync ----------------------------------
    if (syncScrollTrigger) {
      try {
        // Dynamic import avoids hard crash if GSAP isn't loaded yet.
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const gsapModule = (globalThis as Record<string, unknown>)['gsap'] as
          | { ScrollTrigger?: { scrollerProxy?: Function; update?: Function; defaults?: Function } }
          | undefined;

        const ST = gsapModule?.ScrollTrigger;
        if (ST?.scrollerProxy) {
          ST.scrollerProxy(document.documentElement, {
            scrollTop(value?: number) {
              if (value !== undefined) {
                lenis.scrollTo(value, { immediate: true });
              }
              return lenis.scroll;
            },
            getBoundingClientRect() {
              return {
                top: 0,
                left: 0,
                width: window.innerWidth,
                height: window.innerHeight,
              };
            },
          });

          lenis.on('scroll', () => ST.update?.());
        }
      } catch {
        // ScrollTrigger not available — that's fine.
      }
    }

    // ---- rAF loop -------------------------------------------------
    function tick(time: number) {
      lenis.raf(time);
      rafRef.current = requestAnimationFrame(tick);
    }
    rafRef.current = requestAnimationFrame(tick);

    // ---- Cleanup --------------------------------------------------
    return () => {
      cancelAnimationFrame(rafRef.current);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [reduced, lerp, duration, orientation, smoothWheel, syncScrollTrigger, wrapper, content, onScroll]);

  return (
    <LenisContext.Provider value={{ lenis: lenisRef.current, scrollData }}>
      {children}
    </LenisContext.Provider>
  );
}

/* ------------------------------------------------------------------ */
/*  Hook                                                               */
/* ------------------------------------------------------------------ */

/**
 * Access the Lenis instance and current scroll data.
 *
 * @example
 * ```ts
 * const { lenis, scrollData } = useLenis();
 * console.log(scrollData.velocity);
 * ```
 */
export function useLenis() {
  return useContext(LenisContext);
}
