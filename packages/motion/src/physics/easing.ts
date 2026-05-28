/**
 * @module easing
 * @description Complete set of 30 Robert Penner easing functions.
 * Each function takes `t` (normalised time, 0–1) and returns the eased value.
 *
 * These are pure JS-only — many (Elastic, Bounce) cannot be expressed in CSS.
 */

/* ------------------------------------------------------------------ */
/*  Type                                                               */
/* ------------------------------------------------------------------ */

/** An easing function mapping normalised time [0,1] → eased value. */
export type EasingFn = (t: number) => number;

/* ------------------------------------------------------------------ */
/*  Quad                                                               */
/* ------------------------------------------------------------------ */

/** Quadratic ease-in. */
export const easeInQuad: EasingFn = (t) => t * t;

/** Quadratic ease-out. */
export const easeOutQuad: EasingFn = (t) => t * (2 - t);

/** Quadratic ease-in-out. */
export const easeInOutQuad: EasingFn = (t) =>
  t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;

/* ------------------------------------------------------------------ */
/*  Cubic                                                              */
/* ------------------------------------------------------------------ */

/** Cubic ease-in. */
export const easeInCubic: EasingFn = (t) => t * t * t;

/** Cubic ease-out. */
export const easeOutCubic: EasingFn = (t) => --t * t * t + 1;

/** Cubic ease-in-out. */
export const easeInOutCubic: EasingFn = (t) =>
  t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1;

/* ------------------------------------------------------------------ */
/*  Quart                                                              */
/* ------------------------------------------------------------------ */

/** Quartic ease-in. */
export const easeInQuart: EasingFn = (t) => t * t * t * t;

/** Quartic ease-out. */
export const easeOutQuart: EasingFn = (t) => 1 - --t * t * t * t;

/** Quartic ease-in-out. */
export const easeInOutQuart: EasingFn = (t) =>
  t < 0.5 ? 8 * t * t * t * t : 1 - 8 * --t * t * t * t;

/* ------------------------------------------------------------------ */
/*  Quint                                                              */
/* ------------------------------------------------------------------ */

/** Quintic ease-in. */
export const easeInQuint: EasingFn = (t) => t * t * t * t * t;

/** Quintic ease-out. */
export const easeOutQuint: EasingFn = (t) => 1 + --t * t * t * t * t;

/** Quintic ease-in-out. */
export const easeInOutQuint: EasingFn = (t) =>
  t < 0.5 ? 16 * t * t * t * t * t : 1 + 16 * --t * t * t * t * t;

/* ------------------------------------------------------------------ */
/*  Sine                                                               */
/* ------------------------------------------------------------------ */

/** Sinusoidal ease-in. */
export const easeInSine: EasingFn = (t) => 1 - Math.cos((t * Math.PI) / 2);

/** Sinusoidal ease-out. */
export const easeOutSine: EasingFn = (t) => Math.sin((t * Math.PI) / 2);

/** Sinusoidal ease-in-out. */
export const easeInOutSine: EasingFn = (t) => -(Math.cos(Math.PI * t) - 1) / 2;

/* ------------------------------------------------------------------ */
/*  Expo                                                               */
/* ------------------------------------------------------------------ */

/** Exponential ease-in. */
export const easeInExpo: EasingFn = (t) =>
  t === 0 ? 0 : Math.pow(2, 10 * t - 10);

/** Exponential ease-out. */
export const easeOutExpo: EasingFn = (t) =>
  t === 1 ? 1 : 1 - Math.pow(2, -10 * t);

/** Exponential ease-in-out. */
export const easeInOutExpo: EasingFn = (t) =>
  t === 0
    ? 0
    : t === 1
      ? 1
      : t < 0.5
        ? Math.pow(2, 20 * t - 10) / 2
        : (2 - Math.pow(2, -20 * t + 10)) / 2;

/* ------------------------------------------------------------------ */
/*  Circ                                                               */
/* ------------------------------------------------------------------ */

/** Circular ease-in. */
export const easeInCirc: EasingFn = (t) => 1 - Math.sqrt(1 - t * t);

/** Circular ease-out. */
export const easeOutCirc: EasingFn = (t) => Math.sqrt(1 - --t * t);

/** Circular ease-in-out. */
export const easeInOutCirc: EasingFn = (t) =>
  t < 0.5
    ? (1 - Math.sqrt(1 - Math.pow(2 * t, 2))) / 2
    : (Math.sqrt(1 - Math.pow(-2 * t + 2, 2)) + 1) / 2;

/* ------------------------------------------------------------------ */
/*  Back                                                               */
/* ------------------------------------------------------------------ */

const c1 = 1.70158;
const c2 = c1 * 1.525;
const c3 = c1 + 1;

/** Back ease-in — slight overshoot at start. */
export const easeInBack: EasingFn = (t) => c3 * t * t * t - c1 * t * t;

/** Back ease-out — slight overshoot at end. */
export const easeOutBack: EasingFn = (t) =>
  1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);

/** Back ease-in-out. */
export const easeInOutBack: EasingFn = (t) =>
  t < 0.5
    ? (Math.pow(2 * t, 2) * ((c2 + 1) * 2 * t - c2)) / 2
    : (Math.pow(2 * t - 2, 2) * ((c2 + 1) * (t * 2 - 2) + c2) + 2) / 2;

/* ------------------------------------------------------------------ */
/*  Elastic                                                            */
/* ------------------------------------------------------------------ */

const c4 = (2 * Math.PI) / 3;
const c5 = (2 * Math.PI) / 4.5;

/** Elastic ease-in — spring-like windup. */
export const easeInElastic: EasingFn = (t) =>
  t === 0
    ? 0
    : t === 1
      ? 1
      : -Math.pow(2, 10 * t - 10) * Math.sin((t * 10 - 10.75) * c4);

/** Elastic ease-out — spring-like release. */
export const easeOutElastic: EasingFn = (t) =>
  t === 0
    ? 0
    : t === 1
      ? 1
      : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;

/** Elastic ease-in-out. */
export const easeInOutElastic: EasingFn = (t) =>
  t === 0
    ? 0
    : t === 1
      ? 1
      : t < 0.5
        ? -(Math.pow(2, 20 * t - 10) * Math.sin((20 * t - 11.125) * c5)) / 2
        : (Math.pow(2, -20 * t + 10) * Math.sin((20 * t - 11.125) * c5)) / 2 + 1;

/* ------------------------------------------------------------------ */
/*  Bounce                                                             */
/* ------------------------------------------------------------------ */

/** Bounce ease-out — bouncing ball effect. */
export const easeOutBounce: EasingFn = (t) => {
  const n1 = 7.5625;
  const d1 = 2.75;

  if (t < 1 / d1) {
    return n1 * t * t;
  } else if (t < 2 / d1) {
    return n1 * (t -= 1.5 / d1) * t + 0.75;
  } else if (t < 2.5 / d1) {
    return n1 * (t -= 2.25 / d1) * t + 0.9375;
  } else {
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  }
};

/** Bounce ease-in. */
export const easeInBounce: EasingFn = (t) => 1 - easeOutBounce(1 - t);

/** Bounce ease-in-out. */
export const easeInOutBounce: EasingFn = (t) =>
  t < 0.5
    ? (1 - easeOutBounce(1 - 2 * t)) / 2
    : (1 + easeOutBounce(2 * t - 1)) / 2;

/* ------------------------------------------------------------------ */
/*  Linear (identity)                                                  */
/* ------------------------------------------------------------------ */

/** Linear (no easing). */
export const linear: EasingFn = (t) => t;
