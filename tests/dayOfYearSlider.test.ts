/**
 * dayOfYearSlider.test.ts
 *
 * Moving a day-of-year slider changes the date and keeps the time of day.
 */

import { enableAssert } from "scenerystack/assert";
import { describe, expect, it } from "vitest";
import { TimeMaster } from "../src/common/model/TimeMaster.js";
import { createDayOfYearSliderProperty } from "../src/common/view/createDayOfYearSliderProperty.js";

enableAssert();

const fraction = (solarTime: number): number => ((solarTime % 1) + 1) % 1;

describe("createDayOfYearSliderProperty", () => {
  for (const [name, timeOfDay] of [
    ["midnight", 0],
    ["06:00", 0.25],
    ["noon", 0.5],
  ] as const) {
    it(`keeps ${name} while the slider moves over its whole range`, () => {
      const timeMaster = new TimeMaster();
      timeMaster.setSolarTime(50 + timeOfDay);
      const slider = createDayOfYearSliderProperty(timeMaster);
      for (const value of [100.3, 213.8, 364.9, 1.2, 0, 180]) {
        slider.property.value = slider.constrainValue(value);
        expect(Math.abs(slider.property.value - value)).toBeLessThanOrEqual(1);
        expect(fraction(timeMaster.solarTimeProperty.value)).toBeCloseTo(timeOfDay, 8);
      }
      slider.property.value = slider.constrainValue(365);
      expect(timeMaster.solarTimeProperty.value % 1).toBeCloseTo(timeOfDay, 8);
    });
  }

  it("moves from the displayed time when it interrupts a jump", () => {
    const timeMaster = new TimeMaster();
    const slider = createDayOfYearSliderProperty(timeMaster);
    timeMaster.incrementSolarTime(10, 2);
    timeMaster.step(1);
    slider.property.value = 100;
    expect(timeMaster.solarDaysSinceVernalEquinoxProperty.value).toBeCloseTo(100, 10);
    expect(timeMaster.isAnimatingProperty.value).toBe(false);
  });
});
