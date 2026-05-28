/**
 * @module reduced-motion
 * @description Context and hook for detecting `prefers-reduced-motion`.
 * All animation components in @ag/motion gate their behaviour on this value.
 */

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

/* ------------------------------------------------------------------ */
/*  Context                                                            */
/* ------------------------------------------------------------------ */

const ReducedMotionContext = createContext<boolean>(false);

/* ------------------------------------------------------------------ */
/*  Provider                                                           */
/* ------------------------------------------------------------------ */

/** Props for {@link ReducedMotionProvider}. */
export interface ReducedMotionProviderProps {
  /** React children. */
  children: ReactNode;
  /**
   * Force a specific value — useful for testing or user-level toggle.
   * When set, the media query is ignored.
   */
  forceReducedMotion?: boolean;
}

/**
 * Provides `prefers-reduced-motion` state to the component tree.
 *
 * @example
 * ```tsx
 * <ReducedMotionProvider>
 *   <App />
 * </ReducedMotionProvider>
 * ```
 */
export function ReducedMotionProvider({
  children,
  forceReducedMotion,
}: ReducedMotionProviderProps) {
  const [prefersReduced, setPrefersReduced] = useState<boolean>(() => {
    if (forceReducedMotion !== undefined) return forceReducedMotion;
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (forceReducedMotion !== undefined) {
      setPrefersReduced(forceReducedMotion);
      return;
    }

    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handler = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);

    // Set initial value (SSR hydration guard).
    setPrefersReduced(mql.matches);

    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, [forceReducedMotion]);

  return (
    <ReducedMotionContext.Provider value={prefersReduced}>
      {children}
    </ReducedMotionContext.Provider>
  );
}

/* ------------------------------------------------------------------ */
/*  Hook                                                               */
/* ------------------------------------------------------------------ */

/**
 * Returns `true` when the user prefers reduced motion.
 *
 * @example
 * ```ts
 * const reduced = useReducedMotion();
 * if (reduced) return <StaticFallback />;
 * ```
 */
export function useReducedMotion(): boolean {
  return useContext(ReducedMotionContext);
}
