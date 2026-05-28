/**
 * @module verlet
 * @description Point-based Verlet integration system for cloth, rope, and
 * soft-body simulation. Pure math — feed resulting positions to WebGL/Canvas.
 */

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

/** A 2D point in the Verlet system. */
export interface VerletPoint {
  x: number;
  y: number;
  /** Previous x (used to derive velocity). */
  prevX: number;
  /** Previous y. */
  prevY: number;
  /** If true, point does not move (pinned). */
  pinned: boolean;
  /** Inverse mass — 0 for pinned points. */
  invMass: number;
}

/** A distance constraint between two points. */
export interface DistanceConstraint {
  type: 'distance';
  /** Index of first point. */
  a: number;
  /** Index of second point. */
  b: number;
  /** Rest length. */
  restLength: number;
  /** Stiffness (0–1). @default 1 */
  stiffness: number;
}

/** A pin constraint — keeps a point at a fixed position. */
export interface PinConstraint {
  type: 'pin';
  /** Index of the pinned point. */
  index: number;
  /** Fixed x. */
  x: number;
  /** Fixed y. */
  y: number;
}

/** All constraint types. */
export type Constraint = DistanceConstraint | PinConstraint;

/** Runtime handle for the Verlet simulation. */
export interface VerletSystem {
  /** Advance the simulation by `dt` seconds. */
  step(dt: number): void;
  /** Get a shallow copy of all current positions as [x, y] pairs. */
  getPositions(): Array<[number, number]>;
  /** Direct access to points array for mutation. */
  readonly points: VerletPoint[];
  /** Move a pinned point (e.g. for mouse interaction). */
  movePin(constraintIndex: number, x: number, y: number): void;
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

/**
 * Create a VerletPoint at the given position.
 */
export function createPoint(
  x: number,
  y: number,
  pinned = false,
): VerletPoint {
  return {
    x,
    y,
    prevX: x,
    prevY: y,
    pinned,
    invMass: pinned ? 0 : 1,
  };
}

/**
 * Create a distance constraint between two point indices.
 */
export function createDistanceConstraint(
  a: number,
  b: number,
  restLength: number,
  stiffness = 1,
): DistanceConstraint {
  return { type: 'distance', a, b, restLength, stiffness };
}

/**
 * Create a pin constraint at the specified position.
 */
export function createPinConstraint(
  index: number,
  x: number,
  y: number,
): PinConstraint {
  return { type: 'pin', index, x, y };
}

/* ------------------------------------------------------------------ */
/*  Cloth helper                                                       */
/* ------------------------------------------------------------------ */

/** Options for generating a rectangular cloth mesh. */
export interface ClothOptions {
  /** Number of columns. */
  cols: number;
  /** Number of rows. */
  rows: number;
  /** Horizontal spacing between points. */
  spacingX: number;
  /** Vertical spacing between points. */
  spacingY: number;
  /** Origin x. @default 0 */
  originX?: number;
  /** Origin y. @default 0 */
  originY?: number;
  /** Pin the entire top row. @default true */
  pinTopRow?: boolean;
}

/**
 * Generates points and constraints for a rectangular cloth mesh.
 *
 * Creates structural (horizontal + vertical), shear (diagonal),
 * and flexion (skip-one) springs.
 *
 * @example
 * ```ts
 * const { points, constraints } = createClothMesh({
 *   cols: 20, rows: 15, spacingX: 10, spacingY: 10,
 * });
 * const system = createVerletSystem(points, constraints);
 * ```
 */
export function createClothMesh(opts: ClothOptions): {
  points: VerletPoint[];
  constraints: Constraint[];
} {
  const {
    cols,
    rows,
    spacingX,
    spacingY,
    originX = 0,
    originY = 0,
    pinTopRow = true,
  } = opts;

  const points: VerletPoint[] = [];
  const constraints: Constraint[] = [];

  // Create points
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const pinned = pinTopRow && r === 0;
      points.push(
        createPoint(originX + c * spacingX, originY + r * spacingY, pinned),
      );
    }
  }

  const idx = (r: number, c: number) => r * cols + c;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Structural — right
      if (c < cols - 1) {
        constraints.push(
          createDistanceConstraint(idx(r, c), idx(r, c + 1), spacingX),
        );
      }
      // Structural — down
      if (r < rows - 1) {
        constraints.push(
          createDistanceConstraint(idx(r, c), idx(r + 1, c), spacingY),
        );
      }
      // Shear — diagonal right-down
      if (c < cols - 1 && r < rows - 1) {
        const diag = Math.sqrt(spacingX * spacingX + spacingY * spacingY);
        constraints.push(
          createDistanceConstraint(idx(r, c), idx(r + 1, c + 1), diag, 0.5),
        );
      }
      // Shear — diagonal left-down
      if (c > 0 && r < rows - 1) {
        const diag = Math.sqrt(spacingX * spacingX + spacingY * spacingY);
        constraints.push(
          createDistanceConstraint(idx(r, c), idx(r + 1, c - 1), diag, 0.5),
        );
      }
      // Flexion — skip-one right
      if (c < cols - 2) {
        constraints.push(
          createDistanceConstraint(
            idx(r, c),
            idx(r, c + 2),
            spacingX * 2,
            0.3,
          ),
        );
      }
      // Flexion — skip-one down
      if (r < rows - 2) {
        constraints.push(
          createDistanceConstraint(
            idx(r, c),
            idx(r + 2, c),
            spacingY * 2,
            0.3,
          ),
        );
      }
    }
  }

  // Pin constraints for top row
  if (pinTopRow) {
    for (let c = 0; c < cols; c++) {
      constraints.push(
        createPinConstraint(idx(0, c), originX + c * spacingX, originY),
      );
    }
  }

  return { points, constraints };
}

/* ------------------------------------------------------------------ */
/*  System factory                                                     */
/* ------------------------------------------------------------------ */

/** Gravity constant (pixels/s²). */
const GRAVITY = 980;
/** Number of constraint-solving iterations per step. */
const CONSTRAINT_ITERATIONS = 5;

/**
 * Creates a Verlet physics system.
 *
 * @param initialPoints  - Array of points.
 * @param constraints    - Array of constraints (distance / pin).
 * @param gravity        - Gravity in px/s² (default 980).
 * @param iterations     - Constraint solver iterations per step (default 5).
 *
 * @example
 * ```ts
 * const sys = createVerletSystem(points, constraints);
 * function loop() {
 *   sys.step(1 / 60);
 *   const positions = sys.getPositions();
 *   // Feed positions to a GPU renderer.
 *   requestAnimationFrame(loop);
 * }
 * ```
 */
export function createVerletSystem(
  initialPoints: VerletPoint[],
  constraints: Constraint[],
  gravity: number = GRAVITY,
  iterations: number = CONSTRAINT_ITERATIONS,
): VerletSystem {
  // Clone points so caller retains original array.
  const pts: VerletPoint[] = initialPoints.map((p) => ({ ...p }));

  function step(dt: number) {
    const dtSq = dt * dt;

    // --- Verlet integration + gravity ---
    for (const p of pts) {
      if (p.pinned) continue;

      const vx = p.x - p.prevX;
      const vy = p.y - p.prevY;

      p.prevX = p.x;
      p.prevY = p.y;

      // Simple velocity damping (air resistance).
      p.x += vx * 0.99;
      p.y += vy * 0.99 + gravity * dtSq;
    }

    // --- Constraint satisfaction (Jakobsen relaxation) ---
    for (let i = 0; i < iterations; i++) {
      for (const c of constraints) {
        if (c.type === 'distance') {
          solveDistance(pts, c);
        } else {
          solvePin(pts, c);
        }
      }
    }
  }

  function getPositions(): Array<[number, number]> {
    return pts.map((p) => [p.x, p.y]);
  }

  function movePin(constraintIndex: number, x: number, y: number) {
    const c = constraints[constraintIndex];
    if (c && c.type === 'pin') {
      (c as PinConstraint).x = x;
      (c as PinConstraint).y = y;
    }
  }

  return {
    step,
    getPositions,
    get points() {
      return pts;
    },
    movePin,
  };
}

/* ------------------------------------------------------------------ */
/*  Constraint solvers                                                 */
/* ------------------------------------------------------------------ */

function solveDistance(pts: VerletPoint[], c: DistanceConstraint) {
  const a = pts[c.a];
  const b = pts[c.b];

  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.sqrt(dx * dx + dy * dy) || 0.0001;
  const diff = (c.restLength - dist) / dist;

  const totalInvMass = a.invMass + b.invMass;
  if (totalInvMass === 0) return;

  const offsetX = dx * diff * c.stiffness;
  const offsetY = dy * diff * c.stiffness;

  if (!a.pinned) {
    a.x -= offsetX * (a.invMass / totalInvMass);
    a.y -= offsetY * (a.invMass / totalInvMass);
  }
  if (!b.pinned) {
    b.x += offsetX * (b.invMass / totalInvMass);
    b.y += offsetY * (b.invMass / totalInvMass);
  }
}

function solvePin(pts: VerletPoint[], c: PinConstraint) {
  const p = pts[c.index];
  p.x = c.x;
  p.y = c.y;
}
