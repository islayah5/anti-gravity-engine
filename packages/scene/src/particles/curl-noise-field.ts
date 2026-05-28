/**
 * @module curl-noise-field
 *
 * Divergence-free velocity field derived from 3D noise via finite differences.
 * Ideal for smoke, vapor, ambient particle drift, and fluid-like motion.
 *
 * The curl of a potential field is inherently divergence-free, ensuring
 * particles neither accumulate nor disperse — they simply *flow*.
 *
 * @example
 * ```ts
 * import { CurlNoiseField } from '@ag/scene';
 *
 * const field = new CurlNoiseField({ scale: 0.3, speed: 0.5 });
 *
 * // In your update loop:
 * const velocity = field.sample(particlePosition, elapsedTime);
 * particle.position.addScaledVector(velocity, deltaTime);
 * ```
 */

import { Vector3 } from 'three';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CurlNoiseFieldConfig {
  /** Spatial frequency of the noise. Smaller = larger vortices. Default `0.5`. */
  scale?: number;
  /** Time evolution speed. Default `0.4`. */
  speed?: number;
  /** Finite-difference epsilon for gradient estimation. Default `0.001`. */
  epsilon?: number;
  /** Number of FBM octaves for richer detail. Default `3`. */
  octaves?: number;
  /** Lacunarity (frequency multiplier per octave). Default `2.0`. */
  lacunarity?: number;
  /** Gain (amplitude multiplier per octave). Default `0.5`. */
  gain?: number;
  /** Output amplitude multiplier. Default `1.0`. */
  amplitude?: number;
}

// ---------------------------------------------------------------------------
// Noise primitives (CPU-side implementation)
// ---------------------------------------------------------------------------

/**
 * High-quality 3D value noise based on permutation + smoothstep.
 * Not cryptographic — designed for visual quality and speed.
 */
function hash3(x: number, y: number, z: number): number {
  // Integer hash inspired by PCG.
  let h = Math.imul(Math.floor(x * 1597334677) ^ Math.floor(y * 3812015801) ^ Math.floor(z * 2798796415), 1103515245);
  h = ((h >>> 16) ^ h) * 0x45d9f3b;
  h = ((h >>> 16) ^ h);
  return (h & 0x7fffffff) / 0x7fffffff;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * 3D value noise with smooth interpolation.
 */
function valueNoise3D(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);

  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);
  const fz = smoothstep(z - iz);

  // 8 corners of the unit cube.
  const c000 = hash3(ix, iy, iz);
  const c100 = hash3(ix + 1, iy, iz);
  const c010 = hash3(ix, iy + 1, iz);
  const c110 = hash3(ix + 1, iy + 1, iz);
  const c001 = hash3(ix, iy, iz + 1);
  const c101 = hash3(ix + 1, iy, iz + 1);
  const c011 = hash3(ix, iy + 1, iz + 1);
  const c111 = hash3(ix + 1, iy + 1, iz + 1);

  return lerp(
    lerp(lerp(c000, c100, fx), lerp(c010, c110, fx), fy),
    lerp(lerp(c001, c101, fx), lerp(c011, c111, fx), fy),
    fz,
  );
}

/**
 * Fractal Brownian Motion — layered value noise for multi-scale detail.
 */
function fbm3D(
  x: number,
  y: number,
  z: number,
  octaves: number,
  lacunarity: number,
  gain: number,
): number {
  let value = 0;
  let amplitude = 1;
  let frequency = 1;
  let normalization = 0;

  for (let i = 0; i < octaves; i++) {
    value += amplitude * valueNoise3D(x * frequency, y * frequency, z * frequency);
    normalization += amplitude;
    amplitude *= gain;
    frequency *= lacunarity;
  }

  return value / normalization;
}

// ---------------------------------------------------------------------------
// Curl Noise Field
// ---------------------------------------------------------------------------

/**
 * A 3D divergence-free velocity field computed as the curl of a
 * 3-component potential field, where each component is FBM noise.
 *
 * ```
 * curl(F) = (dFz/dy − dFy/dz, dFx/dz − dFz/dx, dFy/dx − dFx/dy)
 * ```
 *
 * Time-varying via the `time` parameter, producing continuously
 * evolving fluid-like motion.
 */
export class CurlNoiseField {
  private readonly scale: number;
  private readonly speed: number;
  private readonly epsilon: number;
  private readonly octaves: number;
  private readonly lacunarity: number;
  private readonly gain: number;
  private readonly amplitude: number;

  constructor(config: CurlNoiseFieldConfig = {}) {
    this.scale = config.scale ?? 0.5;
    this.speed = config.speed ?? 0.4;
    this.epsilon = config.epsilon ?? 0.001;
    this.octaves = config.octaves ?? 3;
    this.lacunarity = config.lacunarity ?? 2.0;
    this.gain = config.gain ?? 0.5;
    this.amplitude = config.amplitude ?? 1.0;
  }

  /**
   * Evaluate the 3-component potential field at a point.
   * Each component uses a different spatial offset to decorrelate axes.
   */
  private potential(x: number, y: number, z: number, t: number): [number, number, number] {
    const s = this.scale;
    const spd = this.speed;

    const px = fbm3D(
      x * s, y * s, z * s + t * spd,
      this.octaves, this.lacunarity, this.gain,
    );
    const py = fbm3D(
      x * s + 31.416, y * s + 47.853, z * s + t * spd + 12.345,
      this.octaves, this.lacunarity, this.gain,
    );
    const pz = fbm3D(
      x * s + 113.28, y * s + 67.19, z * s + t * spd + 74.962,
      this.octaves, this.lacunarity, this.gain,
    );

    return [px, py, pz];
  }

  /**
   * Sample the curl noise velocity at a given position and time.
   *
   * @param position - World-space position to evaluate.
   * @param time - Elapsed time for temporal evolution.
   * @returns Divergence-free velocity vector.
   */
  sample(position: Vector3, time: number): Vector3 {
    const { x, y, z } = position;
    const e = this.epsilon;

    // Partial derivatives via central finite differences.
    const [, pyPz, pzPz] = this.potential(x, y, z + e, time);
    const [, pyMz, pzMz] = this.potential(x, y, z - e, time);
    const [pxPy, , pzPy] = this.potential(x, y + e, z, time);
    const [pxMy, , pzMy] = this.potential(x, y - e, z, time);
    const [pxPx, pyPx] = this.potential(x + e, y, z, time);
    const [pxMx, pyMx] = this.potential(x - e, y, z, time);

    const inv2e = 1 / (2 * e);

    // curl = ∇ × F
    const curlX = (pzPy - pzMy) * inv2e - (pyPz - pyMz) * inv2e;
    const curlY = (pxPz - pxMz) * inv2e - (pzPx - pzMx) * inv2e;
    const curlZ = (pyPx - pyMx) * inv2e - (pxPy - pxMy) * inv2e;

    return new Vector3(
      curlX * this.amplitude,
      curlY * this.amplitude,
      curlZ * this.amplitude,
    );
  }

  /**
   * Sample curl noise for an array of positions (batch processing).
   * Useful for updating many particles in a single call.
   *
   * @param positions - Flat Float32Array of `[x, y, z, x, y, z, ...]`.
   * @param velocities - Output Float32Array (same layout) to write into.
   * @param time - Elapsed time.
   * @param count - Number of particles.
   */
  sampleBatch(
    positions: Float32Array,
    velocities: Float32Array,
    time: number,
    count: number,
  ): void {
    const pos = new Vector3();
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      pos.set(positions[i3]!, positions[i3 + 1]!, positions[i3 + 2]!);
      const v = this.sample(pos, time);
      velocities[i3] = v.x;
      velocities[i3 + 1] = v.y;
      velocities[i3 + 2] = v.z;
    }
  }
}

export default CurlNoiseField;
