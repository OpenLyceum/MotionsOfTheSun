/**
 * calendar.ts
 *
 * Day-of-year → calendar date for the sim's 365-day year (Flash convention:
 * Jan 1 00:00 = 0.0, Dec 31 = [364, 365)).
 */

import { MONTH_START_DOY } from "../MotionsOfTheSunConstants.js";

/** A calendar date: 0-based month index (0 = January) and 1-based day of the month. */
export type MonthDay = { monthIndex: number; day: number };

/** Calendar date containing the decimal day-of-year `dayOfYear` in [0, 365). */
export const monthDayFromDayOfYear = (dayOfYear: number): MonthDay => {
  const wholeDay = Math.floor(dayOfYear);
  let monthIndex = 11;
  while (monthIndex > 0 && wholeDay < (MONTH_START_DOY[monthIndex] ?? 0)) {
    monthIndex--;
  }
  return { monthIndex, day: wholeDay - (MONTH_START_DOY[monthIndex] ?? 0) + 1 };
};
