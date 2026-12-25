/**
 * calendarText.test.ts
 *
 * Day-of-year → date, localized date text, and the Sun Paths readout formats.
 */

import { Property } from "scenerystack/axon";
import { localeProperty } from "scenerystack/joist";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { type MonthDay, monthDayFromDayOfYear } from "../src/common/calendar.js";
import { createDateStringProperty } from "../src/common/view/createDateStringProperty.js";
import { formatAzimuth, formatEoT } from "../src/sun-paths/view/sunReadoutFormatters.js";

// The shared setup registers only English; without the others, locale validation falls back to it.
const originalStrings = window.phet["chipper"].strings;
beforeAll(() => {
  window.phet["chipper"].strings = { ...originalStrings, fr: {}, es: {} };
});
afterAll(() => {
  window.phet["chipper"].strings = originalStrings;
});

afterEach(() => {
  localeProperty.value = "en";
});

describe("monthDayFromDayOfYear", () => {
  it("handles month boundaries and both ends of the year", () => {
    expect(monthDayFromDayOfYear(0)).toEqual({ monthIndex: 0, day: 1 });
    expect(monthDayFromDayOfYear(30.99)).toEqual({ monthIndex: 0, day: 31 });
    expect(monthDayFromDayOfYear(31)).toEqual({ monthIndex: 1, day: 1 });
    expect(monthDayFromDayOfYear(146.5)).toEqual({ monthIndex: 4, day: 27 });
    expect(monthDayFromDayOfYear(364.99)).toEqual({ monthIndex: 11, day: 31 });
  });
});

describe("createDateStringProperty", () => {
  it("follows the locale without a date change", () => {
    const dateStringProperty = createDateStringProperty(new Property<MonthDay>({ monthIndex: 4, day: 27 }));
    expect(dateStringProperty.value).toBe("May 27");
    localeProperty.value = "fr";
    expect(dateStringProperty.value).toBe("27 mai");
    localeProperty.value = "es";
    expect(dateStringProperty.value).toBe("27 de mayo");
  });
});

describe("Sun Paths readout formats", () => {
  it("carries rounded seconds into the minutes", () => {
    expect(formatEoT(3.9999)).toBe("+4:00");
    expect(formatEoT(-3.9999)).toBe("−4:00");
    expect(formatEoT(-14.25)).toBe("−14:15");
    expect(formatEoT(-0.001)).toBe("+0:00");
  });

  it("wraps an azimuth that rounds up to 360", () => {
    expect(formatAzimuth(359.96)).toBe("0.0°");
    expect(formatAzimuth(359.94)).toBe("359.9°");
    expect(formatAzimuth(180.04)).toBe("180.0°");
  });
});
