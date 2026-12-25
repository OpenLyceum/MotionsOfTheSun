/**
 * ZodiacModel.ts
 *
 * Top-level model for the Zodiac screen (Screen 3).
 *
 * Composes:
 *  - `timeMaster` — manages solar/sidereal time with eased jumps (TimeMaster)
 *  - `timer`      — play/pause + elapsed time (TimeModel)
 *
 * Continuous play advances solarTime at `SOLAR_DAYS_PER_SECOND` solar days per
 * real second (same as Screen 2, D7 / D8).
 *
 * The Lambert azimuthal projection is fixed at lat 41° N looking south (D8).
 * All derived astronomical quantities are DerivedProperties over TimeMaster's
 * solarDaysSinceVernalEquinoxProperty and siderealTimeProperty.
 *
 * Physics source: ../Baseline/Astronomy/flash-animations/flashdev2/zodiacSimulator/Main.as (lines
 * 171–185 for month/day algorithm) and ZodiacSkyView.as (lines 658–686 for sun
 * from longitude, twilight).
 */

import type { TReadOnlyProperty } from "scenerystack/axon";
import { BooleanProperty, DerivedProperty, StringUnionProperty } from "scenerystack/axon";
import type { TModel } from "scenerystack/joist";
import { type MonthDay, monthDayFromDayOfYear } from "../../common/calendar.js";
import { TimeMaster } from "../../common/model/TimeMaster.js";
import { TimeModel } from "../../common/TimeModel.js";
import {
  JULIAN_TROPICAL_YEAR,
  OBLIQUITY_DEG,
  SIMPLE_TROPICAL_YEAR,
  SOLAR_DAYS_PER_SECOND,
  ZODIAC_LATITUDE_DEG,
  ZODIAC_TWILIGHT_RANGE_DEG,
} from "../../MotionsOfTheSunConstants.js";
import MotionsOfTheSunNamespace from "../../MotionsOfTheSunNamespace.js";
import { calendarDayOfYearFromDaysSinceVE } from "./geocentricZodiacMath.js";

/** Zodiac screen view mode: Lambert sky vs lab geocentric celestial sphere. */
export type ZodiacViewMode = "sky" | "earthCentered";

const TWO_PI = 2 * Math.PI;
const OBLIQUITY_RAD = OBLIQUITY_DEG * (Math.PI / 180);
const SIN_OBLIQUITY = Math.sin(OBLIQUITY_RAD);
const COS_OBLIQUITY = Math.cos(OBLIQUITY_RAD);
const LATITUDE_RAD = ZODIAC_LATITUDE_DEG * (Math.PI / 180);
const SIN_LATITUDE = Math.sin(LATITUDE_RAD);
const COS_LATITUDE = Math.cos(LATITUDE_RAD);
const TWILIGHT_RAD = ZODIAC_TWILIGHT_RANGE_DEG * (Math.PI / 180);

/** Zodiac constellation keys, in the order the Sun passes through them after the vernal equinox point. */
export const SIGN_KEYS = [
  "aries",
  "taurus",
  "gemini",
  "cancer",
  "leo",
  "virgo",
  "libra",
  "scorpius",
  "sagittarius",
  "capricorn",
  "aquarius",
  "pisces",
] as const;

/**
 * Ecliptic longitude (degrees, J2000) at which the Sun enters each constellation
 * of {@link SIGN_KEYS}, from the IAU boundaries. These are the constellations on
 * the sky, not the 30° astrological signs: precession has moved the two about one
 * constellation apart, so the vernal equinox point (0°) lies in Pisces.
 *
 * The Sun also crosses Ophiuchus (247.6°–266.2°), which is not one of the twelve
 * traditional figures. That stretch counts as Scorpius, whose stick figure spans it.
 */
const CONSTELLATION_START_DEG = [28.7, 53.4, 90.1, 118.0, 138.0, 173.9, 217.8, 241.0, 266.2, 299.7, 327.5, 351.6];

/** Index into {@link SIGN_KEYS} of the constellation containing ecliptic longitude `lonRad` in [0, 2π). */
function constellationIndexAtLongitude(lonRad: number): number {
  const lonDeg = lonRad * (180 / Math.PI);
  const index = CONSTELLATION_START_DEG.findLastIndex((start) => start <= lonDeg);
  return index >= 0 ? index : SIGN_KEYS.length - 1; // before Aries: still in Pisces
}

/**
 * Compute ecliptic longitude (radians, [0, 2π)) from solar days since vernal equinox
 * and tropical year length.
 */
function sunLongitude(daysSinceVE: number, tropicalYear: number): number {
  return ((daysSinceVE / tropicalYear) * TWO_PI + TWO_PI) % TWO_PI;
}

export class ZodiacModel implements TModel {
  /** Manages solar/sidereal time, eased jumps, and isAt* derived properties. */
  public readonly timeMaster: TimeMaster;

  /** Play/pause + elapsed time; bind to TimeControlNode. */
  public readonly timer: TimeModel;

  // ── Label visibility toggles (default false, per Flash reset) ────────────────

  /** Whether constellation name labels are visible. */
  public readonly constellationLabelsVisibleProperty: BooleanProperty;

  /** Whether the "Ecliptic" label is visible. */
  public readonly eclipticLabelVisibleProperty: BooleanProperty;

  /** Whether the "Celestial Equator" label is visible. */
  public readonly celestialEquatorLabelVisibleProperty: BooleanProperty;

  /**
   * View mode toggle:
   *  - `"earthCentered"` — lab geocentric Zodiac Explorer (`zodiac.swf`) sphere (default)
   *  - `"sky"` — Lambert observer sky view (zodiacSimulator)
   */
  public readonly viewModeProperty: StringUnionProperty<ZodiacViewMode>;

  // ── Derived astronomical quantities ──────────────────────────────────────────

  /**
   * Ecliptic longitude of the Sun in radians [0, 2π).
   * λ = (solarDaysSinceVE / tropicalYear) × 2π.
   */
  public readonly sunLongitudeRadProperty: TReadOnlyProperty<number>;

  /** Sun declination in radians: asin(sin λ · sin ε). */
  public readonly sunDecRadProperty: TReadOnlyProperty<number>;

  /** Sun right ascension in radians: atan2(sin λ · cos ε, cos λ). */
  public readonly sunRaRadProperty: TReadOnlyProperty<number>;

  /**
   * Local Sidereal Time in radians [0, 2π):
   * frac(siderealTimeDays) × 2π.
   */
  public readonly siderealTimeRadProperty: TReadOnlyProperty<number>;

  /**
   * Sun altitude in radians at the fixed observer latitude (41° N).
   * asin(sin dec · sin φ + cos dec · cos(LST − ra) · cos φ).
   */
  public readonly sunAltitudeRadProperty: TReadOnlyProperty<number>;

  /**
   * Twilight intensity: 0 = full night, 1 = full day.
   * clamp((twilightRange + sunAlt) / twilightRange, 0, 1)
   * with twilightRange = 7° in radians.
   */
  public readonly twilightIntensityProperty: TReadOnlyProperty<number>;

  /** Calendar date, from the solar days since the vernal equinox (noon on March 20). */
  public readonly monthDayProperty: TReadOnlyProperty<MonthDay>;

  /** Index into SIGN_KEYS of the zodiac constellation the Sun is currently in. */
  public readonly sunConstellationIndexProperty: TReadOnlyProperty<number>;

  /** Human-readable solar time string "h:mm AM/PM" from timeMaster.solarTimeProperty. */
  public readonly solarClockStringProperty: TReadOnlyProperty<string>;

  // ── Private: prefers-reduced-motion guard ───────────────────────────────────

  public constructor() {
    this.timeMaster = new TimeMaster();
    this.timer = new TimeModel(); // starts paused

    // When an eased jump starts, pause continuous playback.
    this.timeMaster.isAnimatingProperty.lazyLink((isAnimating) => {
      if (isAnimating) {
        this.timer.isPlayingProperty.value = false;
      }
    });

    // ── Toggles ────────────────────────────────────────────────────────────
    this.constellationLabelsVisibleProperty = new BooleanProperty(false);
    this.eclipticLabelVisibleProperty = new BooleanProperty(false);
    this.celestialEquatorLabelVisibleProperty = new BooleanProperty(false);
    this.viewModeProperty = new StringUnionProperty<ZodiacViewMode>("earthCentered", {
      validValues: ["sky", "earthCentered"],
    });

    // ── Derived: sun longitude ──────────────────────────────────────────────
    this.sunLongitudeRadProperty = new DerivedProperty(
      [this.timeMaster.solarDaysSinceVernalEquinoxProperty, this.timeMaster.modeProperty],
      (daysSinceVE, mode) => {
        const Y = mode === "simple" ? SIMPLE_TROPICAL_YEAR : JULIAN_TROPICAL_YEAR;
        return sunLongitude(daysSinceVE, Y);
      },
    );

    // ── Derived: sun RA and Dec ─────────────────────────────────────────────
    this.sunDecRadProperty = new DerivedProperty([this.sunLongitudeRadProperty], (lon) => {
      return Math.asin(Math.sin(lon) * SIN_OBLIQUITY);
    });

    this.sunRaRadProperty = new DerivedProperty([this.sunLongitudeRadProperty], (lon) => {
      return Math.atan2(Math.sin(lon) * COS_OBLIQUITY, Math.cos(lon));
    });

    // ── Derived: LST in radians ─────────────────────────────────────────────
    this.siderealTimeRadProperty = new DerivedProperty([this.timeMaster.siderealTimeProperty], (sidDays) => {
      const frac = ((sidDays % 1) + 1) % 1;
      return frac * TWO_PI;
    });

    // ── Derived: sun altitude ───────────────────────────────────────────────
    this.sunAltitudeRadProperty = new DerivedProperty(
      [this.sunDecRadProperty, this.sunRaRadProperty, this.siderealTimeRadProperty],
      (dec, ra, lst) => {
        return Math.asin(Math.sin(dec) * SIN_LATITUDE + Math.cos(dec) * Math.cos(lst - ra) * COS_LATITUDE);
      },
    );

    // ── Derived: twilight intensity ─────────────────────────────────────────
    this.twilightIntensityProperty = new DerivedProperty([this.sunAltitudeRadProperty], (alt) => {
      const raw = (TWILIGHT_RAD + alt) / TWILIGHT_RAD;
      return Math.max(0, Math.min(1, raw));
    });

    // ── Derived: month + day ────────────────────────────────────────────────
    this.monthDayProperty = new DerivedProperty([this.timeMaster.solarDaysSinceVernalEquinoxProperty], (daysSinceVE) =>
      monthDayFromDayOfYear(calendarDayOfYearFromDaysSinceVE(daysSinceVE)),
    );

    // ── Derived: constellation behind the Sun ───────────────────────────────
    this.sunConstellationIndexProperty = new DerivedProperty(
      [this.sunLongitudeRadProperty],
      constellationIndexAtLongitude,
    );

    // ── Derived: solar clock string ─────────────────────────────────────────
    this.solarClockStringProperty = new DerivedProperty([this.timeMaster.solarTimeProperty], (solar) => {
      const frac = ((solar % 1) + 1) % 1;
      const totalHours = frac * 24;
      const h24 = Math.floor(totalHours);
      const m = Math.floor((totalHours - h24) * 60);
      const isPm = h24 >= 12;
      const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
      const mm = String(m).padStart(2, "0");
      return `${h12}:${mm} ${isPm ? "PM" : "AM"}`;
    });
  }

  /**
   * Advance the simulation by one solar hour as an instant jump.
   * Bound to the TimeControlNode's step-forward button.
   */
  public stepForward(): void {
    this.timeMaster.incrementSolarTime(1 / 24, 0);
  }

  /**
   * Steps the model forward by dt seconds.
   */
  public step(dt: number): void {
    this.timer.step(dt);
    this.timeMaster.step(dt);

    if (this.timer.isPlayingProperty.value && !this.timeMaster.isAnimatingProperty.value) {
      this.timeMaster.incrementSolarTime(dt * SOLAR_DAYS_PER_SECOND);
    }
  }

  /**
   * Resets all model state to initial values.
   */
  public reset(): void {
    this.timeMaster.reset();
    this.timer.reset();
    this.constellationLabelsVisibleProperty.reset();
    this.eclipticLabelVisibleProperty.reset();
    this.celestialEquatorLabelVisibleProperty.reset();
    this.viewModeProperty.reset();
  }
}

MotionsOfTheSunNamespace.register("ZodiacModel", ZodiacModel);
