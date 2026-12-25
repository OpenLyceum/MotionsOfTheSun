/**
 * orbitGeometry.ts
 *
 * The one mapping from time of year to a place on the top-down orbit diagram,
 * used for Earth, the season ticks and the season labels alike.
 */

import { Vector2 } from "scenerystack/dot";

/**
 * Screen point (Sun at the origin, y down) at `yearFraction` of the way around
 * the orbit from the vernal equinox. The equinox is at the bottom, and Earth
 * moves counterclockwise, as seen from above the North Pole.
 */
export const orbitPoint = (yearFraction: number, radius: number): Vector2 => {
  const angle = yearFraction * 2 * Math.PI;
  return new Vector2(radius * Math.sin(angle), radius * Math.cos(angle));
};
