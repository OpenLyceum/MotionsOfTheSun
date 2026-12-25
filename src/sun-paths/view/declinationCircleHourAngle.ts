/**
 * declinationCircleHourAngle.ts
 *
 * Finds the point of the Sun's daily path (its declination circle) closest to a
 * screen pointer. Used when dragging the Sun changes the time of day. Searching
 * the projected circle, rather than unprojecting the pointer, also works on the
 * far side of the dome, where the Sun is for much of the afternoon.
 */

import type { Vector2 } from "scenerystack/dot";
import { equatorialToHorizonVector } from "../../common/SkyCoordinates.js";
import type { SkyProjection } from "../../common/SkyProjection.js";

const COARSE_STEP_HOURS = 0.1;
const REFINEMENT_ITERATIONS = 25;

/**
 * Cost (px² per h²) of moving away from the current hour angle. It only decides
 * between the near and far halves of the circle where they overlap on screen.
 */
const CONTINUITY_WEIGHT = 0.5;

/**
 * Signed change in hour angle (hours, within ±12) that carries the Sun from
 * `currentHourAngle` to the point of its declination circle nearest `pointer`
 * (projection parent coordinates).
 */
export const findHourAngleChange = (
  pointer: Vector2,
  projection: SkyProjection,
  latitudeDeg: number,
  declinationDeg: number,
  currentHourAngle: number,
): number => {
  const score = (change: number): number => {
    // With RA = 0 the sidereal time is the hour angle.
    const world = equatorialToHorizonVector(0, declinationDeg, latitudeDeg, currentHourAngle + change);
    return projection.project(world).distanceSquared(pointer) + CONTINUITY_WEIGHT * change * change;
  };

  let best = 0;
  let bestScore = score(0);
  const steps = 12 / COARSE_STEP_HOURS;
  for (let i = -steps; i <= steps; i++) {
    const change = i * COARSE_STEP_HOURS;
    const candidate = score(change);
    if (candidate < bestScore) {
      best = change;
      bestScore = candidate;
    }
  }

  // Ternary search inside the bracket around the best coarse sample.
  let low = best - COARSE_STEP_HOURS;
  let high = best + COARSE_STEP_HOURS;
  for (let i = 0; i < REFINEMENT_ITERATIONS; i++) {
    const third = (high - low) / 3;
    if (score(low + third) < score(high - third)) {
      high -= third;
    } else {
      low += third;
    }
  }
  return (low + high) / 2;
};
