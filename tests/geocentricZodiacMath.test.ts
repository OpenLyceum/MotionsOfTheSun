/**
 * geocentricZodiacMath.test.ts
 *
 * Parity checks for Flash ZodiacViewer day → ecliptic formulas.
 */

import { describe, expect, it } from "vitest";
import { VE_DOY_OFFSET } from "../src/MotionsOfTheSunConstants.js";
import {
  calendarDayOfYearFromDaysSinceVE,
  eclipticLongitudeToVector3,
  eclipticToVector3,
  geocentricGlobeRotationRad,
  ZODIAC_AXIS_EXTENT,
  ZODIAC_BAND_HALF_ANGLE_DEG,
} from "../src/zodiac/model/geocentricZodiacMath.js";

describe("geocentricZodiacMath", () => {
  it("ecliptic lon 0 → unit vector near +X (RA 0h, Dec 0°)", () => {
    const v = eclipticLongitudeToVector3(0);
    expect(v.x).toBeCloseTo(1, 5);
    expect(v.y).toBeCloseTo(0, 5);
    expect(v.z).toBeCloseTo(0, 5);
  });

  it("ecliptic lon 90° → Dec ≈ +obliquity", () => {
    const v = eclipticLongitudeToVector3(Math.PI / 2);
    const dec = (Math.asin(v.z) * 180) / Math.PI;
    expect(dec).toBeCloseTo(23.44, 1);
  });

  it("eclipticToVector3(λ, ±24°) differs in signed ecliptic latitude", () => {
    const half = (ZODIAC_BAND_HALF_ANGLE_DEG * Math.PI) / 180;
    const n = eclipticToVector3(0, half);
    const s = eclipticToVector3(0, -half);
    expect(n.x).toBeCloseTo(Math.cos(half), 5);
    expect(s.x).toBeCloseTo(Math.cos(half), 5);
    expect(n.z).toBeGreaterThan(s.z);
  });

  it("axis extent matches Flash GlobeComponent", () => {
    expect(ZODIAC_AXIS_EXTENT).toBe(1.5);
  });

  it("globe rotation wraps to [0, 2π)", () => {
    const r = geocentricGlobeRotationRad(10.5);
    expect(r).toBeGreaterThanOrEqual(0);
    expect(r).toBeLessThan(2 * Math.PI);
  });

  it("the vernal-equinox epoch is noon on its calendar day", () => {
    expect(calendarDayOfYearFromDaysSinceVE(0)).toBeCloseTo(VE_DOY_OFFSET + 0.5, 10);
  });
});
