/**
 * @module scroll-trigger
 * @description Helper functions for creating GSAP ScrollTrigger-driven
 * timelines with sane defaults. Returns cleanup functions for React useEffect.
 */

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

// We reference GSAP types via the global `gsap` namespace.
// The consumer must have gsap + ScrollTrigger registered.

/** Options for {@link createScrollTimeline}. */
export interface ScrollTimelineOptions {
  /** ScrollTrigger `start` value. @default "top bottom" */
  start?: string;
  /** ScrollTrigger `end` value. @default "bottom top" */
  end?: string;
  /** Scrub value — `true`, `false`, or a number (seconds of inertia). @default true */
  scrub?: boolean | number;
  /** Pin the trigger element while the timeline plays. @default false */
  pin?: boolean;
  /** Anticipate pin-spacing in layout. @default true */
  pinSpacing?: boolean;
  /** Markers for debugging. @default false */
  markers?: boolean;
  /** Snap to progress values. */
  snap?: number | number[] | ((value: number) => number);
  /** Callbacks. */
  onEnter?: () => void;
  onLeave?: () => void;
  onEnterBack?: () => void;
  onLeaveBack?: () => void;
}

/** Options for {@link createHorizontalScroll}. */
export interface HorizontalScrollOptions {
  /** Scrub smoothness (seconds). @default 1 */
  scrub?: number;
  /** Pin the container. @default true */
  pin?: boolean;
  /** GSAP ease. @default "none" */
  ease?: string;
  /** Show markers for debugging. @default false */
  markers?: boolean;
  /** Snap to panel boundaries. @default false */
  snap?: boolean;
}

/* ------------------------------------------------------------------ */
/*  Utilities                                                          */
/* ------------------------------------------------------------------ */

/**
 * Dynamically imports GSAP and registers ScrollTrigger.
 * Throws if GSAP is not available.
 */
function getGsap(): {
  gsap: typeof import('gsap')['default'];
  ScrollTrigger: typeof import('gsap/ScrollTrigger')['default'];
} {
  // GSAP is a peer dep and expected to be on the global or importable.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const g = (globalThis as any).gsap;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ST = (globalThis as any).ScrollTrigger ?? g?.ScrollTrigger;

  if (!g) {
    throw new Error(
      '[@ag/motion] GSAP is required but not found. ' +
        'Make sure gsap is installed and imported before using scroll helpers.',
    );
  }
  if (!ST) {
    throw new Error(
      '[@ag/motion] GSAP ScrollTrigger plugin not found. ' +
        'Register it via gsap.registerPlugin(ScrollTrigger).',
    );
  }
  return { gsap: g, ScrollTrigger: ST };
}

/* ------------------------------------------------------------------ */
/*  createScrollTimeline                                               */
/* ------------------------------------------------------------------ */

/**
 * Creates a GSAP timeline attached to a ScrollTrigger.
 *
 * Returns `{ timeline, cleanup }`. Call `cleanup()` in your React
 * `useEffect` return or equivalent to kill the timeline + ScrollTrigger.
 *
 * @param trigger - The trigger element (HTMLElement or CSS selector).
 * @param options - ScrollTrigger configuration.
 *
 * @example
 * ```ts
 * useEffect(() => {
 *   const { timeline, cleanup } = createScrollTimeline(ref.current!, {
 *     start: 'top center',
 *     end: 'bottom center',
 *     scrub: 1,
 *     pin: true,
 *   });
 *   timeline.fromTo('.box', { opacity: 0 }, { opacity: 1 });
 *   return cleanup;
 * }, []);
 * ```
 */
export function createScrollTimeline(
  trigger: HTMLElement | string,
  options: ScrollTimelineOptions = {},
) {
  const { gsap, ScrollTrigger } = getGsap();

  const {
    start = 'top bottom',
    end = 'bottom top',
    scrub = true,
    pin = false,
    pinSpacing = true,
    markers = false,
    snap,
    onEnter,
    onLeave,
    onEnterBack,
    onLeaveBack,
  } = options;

  const timeline = gsap.timeline({
    scrollTrigger: {
      trigger,
      start,
      end,
      scrub,
      pin,
      pinSpacing,
      markers,
      snap,
      invalidateOnRefresh: true,
      onEnter,
      onLeave,
      onEnterBack,
      onLeaveBack,
    },
  });

  function cleanup() {
    const st = timeline.scrollTrigger;
    if (st) st.kill();
    timeline.kill();
    ScrollTrigger.refresh();
  }

  return { timeline, cleanup };
}

/* ------------------------------------------------------------------ */
/*  createHorizontalScroll                                             */
/* ------------------------------------------------------------------ */

/**
 * Sets up a horizontal-scrolling section driven by vertical scroll.
 *
 * @param container - The wrapper element containing the panels.
 * @param panels    - NodeList / array of panel elements, or CSS selector.
 * @param options   - Configuration.
 *
 * @returns `{ timeline, scrollTrigger, cleanup }`.
 *
 * @example
 * ```ts
 * useEffect(() => {
 *   const { cleanup } = createHorizontalScroll(
 *     containerRef.current!,
 *     '.panel',
 *     { scrub: 1, snap: true },
 *   );
 *   return cleanup;
 * }, []);
 * ```
 */
export function createHorizontalScroll(
  container: HTMLElement,
  panels: HTMLElement[] | NodeListOf<HTMLElement> | string,
  options: HorizontalScrollOptions = {},
) {
  const { gsap, ScrollTrigger } = getGsap();

  const {
    scrub = 1,
    pin = true,
    ease = 'none',
    markers = false,
    snap: enableSnap = false,
  } = options;

  const panelEls =
    typeof panels === 'string'
      ? container.querySelectorAll<HTMLElement>(panels)
      : panels;

  const panelCount = panelEls.length;

  const timeline = gsap.to(panelEls, {
    xPercent: -100 * (panelCount - 1),
    ease,
    scrollTrigger: {
      trigger: container,
      pin,
      scrub,
      markers,
      invalidateOnRefresh: true,
      snap: enableSnap ? 1 / (panelCount - 1) : undefined,
      end: () => `+=${container.offsetWidth}`,
    },
  });

  const scrollTrigger = timeline.scrollTrigger;

  function cleanup() {
    if (scrollTrigger) scrollTrigger.kill();
    timeline.kill();
    ScrollTrigger.refresh();
  }

  return { timeline, scrollTrigger, cleanup };
}

/**
 * Convenience: refresh all ScrollTriggers (call after layout changes).
 */
export function refreshScrollTriggers() {
  const { ScrollTrigger } = getGsap();
  ScrollTrigger.refresh();
}
