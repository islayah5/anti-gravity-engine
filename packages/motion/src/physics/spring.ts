/**
 * @module spring
 * @description Damped spring simulation and Zeno (duration-free) easing.
 * Pure math — no DOM, no rendering.
 */

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

/** Configuration for a damped spring. */
export interface SpringConfig {
  /** Spring stiffness (tension). Higher = snappier. @default 0.15 */
  stiffness: number;
  /** Damping ratio (0–1). Higher = less oscillation. @default 0.75 */
  damping: number;
  /** Point mass. Higher = more inertia. @default 1 */
  mass: number;
  /** Velocity below which the spring is considered "at rest". @default 0.001 */
  precision: number;
}

/** Runtime state of a spring. */
export interface SpringInstance {
  /** Step the spring toward a target. Returns the new value. */
  update(target: number): number;
  /** Current interpolated value. */
  readonly value: number;
  /** Current velocity. */
  readonly velocity: number;
  /** `true` when the spring has settled (within precision). */
  readonly atRest: boolean;
  /** Hard-set value + velocity (e.g. on gesture start). */
  set(value: number, velocity?: number): void;
}

/* ------------------------------------------------------------------ */
/*  Presets                                                            */
/* ------------------------------------------------------------------ */

/** Gentle spring — slow, cushioned arrival. */
export const SPRING_GENTLE: SpringConfig = {
  stiffness: 0.08,
  damping: 0.7,
  mass: 1,
  precision: 0.001,
};

/** Snappy spring — quick, decisive movement. */
export const SPRING_SNAPPY: SpringConfig = {
  stiffness: 0.3,
  damping: 0.6,
  mass: 1,
  precision: 0.001,
};

/** Smooth spring — balanced, polished feel. */
export const SPRING_SMOOTH: SpringConfig = {
  stiffness: 0.15,
  damping: 0.85,
  mass: 1,
  precision: 0.001,
};

/* ------------------------------------------------------------------ */
/*  Factory                                                            */
/* ------------------------------------------------------------------ */

/**
 * Creates a stateful damped-spring simulation.
 *
 * Uses a semi-implicit Euler integrator per frame.
 *
 * @example
 * ```ts
 * const s = createSpring({ ...SPRING_SNAPPY });
 * function loop() {
 *   const v = s.update(mouseX);
 *   element.style.transform = `translateX(${v}px)`;
 *   if (!s.atRest) requestAnimationFrame(loop);
 * }
 * ```
 */
export function createSpring(config: Partial<SpringConfig> = {}): SpringInstance {
  const cfg: SpringConfig = {
    stiffness: config.stiffness ?? 0.15,
    damping: config.damping ?? 0.75,
    mass: config.mass ?? 1,
    precision: config.precision ?? 0.001,
  };

  let _value = 0;
  let _velocity = 0;
  let _atRest = true;

  function update(target: number): number {
    // Force (Hooke's law)
    const displacement = _value - target;
    const springForce = -cfg.stiffness * displacement;
    const dampingForce = -cfg.damping * _velocity;
    const acceleration = (springForce + dampingForce) / cfg.mass;

    _velocity += acceleration;
    _value += _velocity;

    // Rest check
    if (
      Math.abs(_velocity) < cfg.precision &&
      Math.abs(displacement) < cfg.precision
    ) {
      _value = target;
      _velocity = 0;
      _atRest = true;
    } else {
      _atRest = false;
    }

    return _value;
  }

  function set(value: number, velocity = 0) {
    _value = value;
    _velocity = velocity;
    _atRest = false;
  }

  return {
    update,
    get value() {
      return _value;
    },
    get velocity() {
      return _velocity;
    },
    get atRest() {
      return _atRest;
    },
    set,
  };
}

/* ------------------------------------------------------------------ */
/*  Zeno easing                                                        */
/* ------------------------------------------------------------------ */

/**
 * Classic Flash-era "Zeno" easing — duration-free exponential decay.
 *
 * Each frame, the value moves a fraction (`ease`) of the remaining distance.
 * Perfect for cursor smoothing, camera follow, etc.
 *
 * @param current - Current value.
 * @param target  - Target value.
 * @param ease    - Fraction to close per frame (0–1). Lower = smoother. @default 0.1
 * @returns New value after one step.
 *
 * @example
 * ```ts
 * let x = 0;
 * function loop() {
 *   x = zeno(x, mouseX, 0.08);
 *   dot.style.left = `${x}px`;
 *   requestAnimationFrame(loop);
 * }
 * ```
 */
export function zeno(current: number, target: number, ease = 0.1): number {
  return current + (target - current) * ease;
}
