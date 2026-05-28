/**
 * @module attractor-particles
 *
 * Strange attractor force field implementations for particle systems.
 * Each attractor exports a force function compatible with the
 * `compute-particles` force pipeline.
 *
 * @example
 * ```ts
 * import { lorenzAttractor, rosslerAttractor } from '@ag/scene';
 *
 * const force = lorenzAttractor({ sigma: 10, rho: 28, beta: 8/3 });
 * const v = force(new Vector3(1, 1, 1), 0.016);
 * ```
 */

import { Vector3 } from 'three';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * A force function that, given a position and timestep,
 * returns the velocity delta to apply.
 */
export type AttractorForce = (position: Vector3, dt: number) => Vector3;

// ---------------------------------------------------------------------------
// Lorenz Attractor
// ---------------------------------------------------------------------------

export interface LorenzParams {
  /** Default `10`. */
  sigma?: number;
  /** Default `28`. */
  rho?: number;
  /** Default `8/3`. */
  beta?: number;
  /** Scale factor applied to the output velocity. Default `0.01`. */
  scale?: number;
}

/**
 * Classic Lorenz attractor (1963).
 * Produces chaotic butterfly-shaped trajectories.
 *
 * Equations:
 * ```
 * dx/dt = σ(y − x)
 * dy/dt = x(ρ − z) − y
 * dz/dt = xy − βz
 * ```
 */
export function lorenzAttractor(params: LorenzParams = {}): AttractorForce {
  const { sigma = 10, rho = 28, beta = 8 / 3, scale = 0.01 } = params;

  return (position: Vector3, dt: number): Vector3 => {
    const { x, y, z } = position;
    const dx = sigma * (y - x);
    const dy = x * (rho - z) - y;
    const dz = x * y - beta * z;
    return new Vector3(dx * dt * scale, dy * dt * scale, dz * dt * scale);
  };
}

// ---------------------------------------------------------------------------
// Rössler Attractor
// ---------------------------------------------------------------------------

export interface RosslerParams {
  /** Default `0.2`. */
  a?: number;
  /** Default `0.2`. */
  b?: number;
  /** Default `5.7`. */
  c?: number;
  /** Scale factor. Default `0.01`. */
  scale?: number;
}

/**
 * Rössler attractor (1976).
 * Simpler than Lorenz — produces a single-scroll band structure.
 *
 * Equations:
 * ```
 * dx/dt = −(y + z)
 * dy/dt = x + ay
 * dz/dt = b + z(x − c)
 * ```
 */
export function rosslerAttractor(params: RosslerParams = {}): AttractorForce {
  const { a = 0.2, b = 0.2, c = 5.7, scale = 0.01 } = params;

  return (position: Vector3, dt: number): Vector3 => {
    const { x, y, z } = position;
    const dx = -(y + z);
    const dy = x + a * y;
    const dz = b + z * (x - c);
    return new Vector3(dx * dt * scale, dy * dt * scale, dz * dt * scale);
  };
}

// ---------------------------------------------------------------------------
// Chen Attractor
// ---------------------------------------------------------------------------

export interface ChenParams {
  /** Default `35`. */
  a?: number;
  /** Default `3`. */
  b?: number;
  /** Default `28`. */
  c?: number;
  /** Scale factor. Default `0.005`. */
  scale?: number;
}

/**
 * Chen attractor (1999).
 * Double-scroll structure — a "dual" of the Lorenz system.
 *
 * Equations:
 * ```
 * dx/dt = a(y − x)
 * dy/dt = (c − a)x − xz + cy
 * dz/dt = xy − bz
 * ```
 */
export function chenAttractor(params: ChenParams = {}): AttractorForce {
  const { a = 35, b = 3, c = 28, scale = 0.005 } = params;

  return (position: Vector3, dt: number): Vector3 => {
    const { x, y, z } = position;
    const dx = a * (y - x);
    const dy = (c - a) * x - x * z + c * y;
    const dz = x * y - b * z;
    return new Vector3(dx * dt * scale, dy * dt * scale, dz * dt * scale);
  };
}

// ---------------------------------------------------------------------------
// Aizawa Attractor
// ---------------------------------------------------------------------------

export interface AizawaParams {
  a?: number; /** Default `0.95`. */
  b?: number; /** Default `0.7`. */
  c?: number; /** Default `0.6`. */
  d?: number; /** Default `3.5`. */
  e?: number; /** Default `0.25`. */
  f?: number; /** Default `0.1`. */
  /** Scale factor. Default `0.01`. */
  scale?: number;
}

/**
 * Aizawa attractor.
 * Produces a torus-like chaotic structure with a "mushroom" top.
 *
 * Equations:
 * ```
 * dx/dt = (z − b)x − dy
 * dy/dt = dx + (z − b)y
 * dz/dt = c + az − z³/3 − (x² + y²)(1 + ez) + fzx³
 * ```
 */
export function aizawaAttractor(params: AizawaParams = {}): AttractorForce {
  const {
    a = 0.95,
    b = 0.7,
    c = 0.6,
    d = 3.5,
    e = 0.25,
    f = 0.1,
    scale = 0.01,
  } = params;

  return (position: Vector3, dt: number): Vector3 => {
    const { x, y, z } = position;
    const dx = (z - b) * x - d * y;
    const dy = d * x + (z - b) * y;
    const dz =
      c +
      a * z -
      (z * z * z) / 3 -
      (x * x + y * y) * (1 + e * z) +
      f * z * x * x * x;
    return new Vector3(dx * dt * scale, dy * dt * scale, dz * dt * scale);
  };
}

// ---------------------------------------------------------------------------
// Dadras Attractor
// ---------------------------------------------------------------------------

export interface DadrasParams {
  p?: number; /** Default `3`. */
  q?: number; /** Default `2.7`. */
  r?: number; /** Default `1.7`. */
  s?: number; /** Default `2`. */
  e?: number; /** Default `9`. */
  /** Scale factor. Default `0.005`. */
  scale?: number;
}

/**
 * Dadras attractor (2010).
 * Four-wing chaotic attractor.
 */
export function dadrasAttractor(params: DadrasParams = {}): AttractorForce {
  const { p = 3, q = 2.7, r = 1.7, s = 2, e = 9, scale = 0.005 } = params;

  return (position: Vector3, dt: number): Vector3 => {
    const { x, y, z } = position;
    const dx = y - p * x + q * y * z;
    const dy = r * y - x * z + z;
    const dz = s * x * y - e * z;
    return new Vector3(dx * dt * scale, dy * dt * scale, dz * dt * scale);
  };
}

// ---------------------------------------------------------------------------
// Utility: compose multiple attractors
// ---------------------------------------------------------------------------

/**
 * Combine multiple attractor forces with optional weights.
 *
 * @example
 * ```ts
 * const combined = composeAttractors([
 *   [lorenzAttractor(), 0.6],
 *   [aizawaAttractor(), 0.4],
 * ]);
 * ```
 */
export function composeAttractors(
  attractors: [AttractorForce, number][],
): AttractorForce {
  return (position: Vector3, dt: number): Vector3 => {
    const result = new Vector3();
    for (const [fn, weight] of attractors) {
      result.addScaledVector(fn(position, dt), weight);
    }
    return result;
  };
}
