/**
 * createDayOfYearSliderProperty.ts
 *
 * The value behind a day-of-year slider that drives a {@link TimeMaster}: solar
 * days since the vernal equinox, kept in sync with the model in both directions.
 * Shared by the Sidereal & Solar Time and Zodiac screens.
 */

import { NumberProperty } from "scenerystack/axon";
import { Range, roundSymmetric } from "scenerystack/dot";
import { SIMPLE_TROPICAL_YEAR } from "../../MotionsOfTheSunConstants.js";
import type { TimeMaster } from "../model/TimeMaster.js";

type DayOfYearSliderProperty = {
  property: NumberProperty;
  range: Range;
  /**
   * Slider `constrainValue`: snaps to whole-day steps from the current time, so
   * moving the slider changes the date and keeps the time of day.
   */
  constrainValue: (value: number) => number;
};

export const createDayOfYearSliderProperty = (timeMaster: TimeMaster): DayOfYearSliderProperty => {
  const daysProperty = timeMaster.solarDaysSinceVernalEquinoxProperty;
  const range = new Range(0, SIMPLE_TROPICAL_YEAR);
  const property = new NumberProperty(range.constrainValue(daysProperty.value), { range });

  // Guard both directions so slider → model → slider cannot re-enter `property`
  // while it is still notifying (axon asserts on that).
  let syncing = false;
  property.lazyLink((days) => {
    if (syncing) {
      return;
    }
    syncing = true;
    // Measured from the displayed time, so this also interrupts a jump in progress.
    timeMaster.setSolarTime(timeMaster.solarTimeProperty.value + days - daysProperty.value);
    syncing = false;
  });
  daysProperty.link((days) => {
    if (syncing) {
      return;
    }
    syncing = true;
    property.value = range.constrainValue(days);
    syncing = false;
  });

  const constrainValue = (value: number): number => {
    const current = daysProperty.value;
    const stepped = current + roundSymmetric(value - current);
    if (stepped > range.max) {
      return stepped - 1;
    }
    return stepped < range.min ? stepped + 1 : stepped;
  };

  return { property, range, constrainValue };
};
