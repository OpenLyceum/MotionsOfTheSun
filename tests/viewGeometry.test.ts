/**
 * viewGeometry.test.ts
 *
 * View geometry that a student reads directly: which season label Earth sits by,
 * whether the Sun is shown and can be grabbed, and where dragging it leads.
 */

import { Vector2 } from "scenerystack/dot";
import { type Node, Text } from "scenerystack/scenery";
import { describe, expect, it } from "vitest";
import { HORIZON_FRAME_MATRIX, SkyProjection } from "../src/common/SkyProjection.js";
import { StringManager } from "../src/i18n/StringManager.js";
import { EARTH_GLOBE_RADIUS, ORBIT_RADIUS } from "../src/MotionsOfTheSunConstants.js";
import { SiderealSolarTimeModel } from "../src/sidereal-solar-time/model/SiderealSolarTimeModel.js";
import { OrbitViewNode } from "../src/sidereal-solar-time/view/OrbitViewNode.js";
import { SunPathsModel } from "../src/sun-paths/model/SunPathsModel.js";
import { AnalemmaNode } from "../src/sun-paths/view/AnalemmaNode.js";
import { findHourAngleChange } from "../src/sun-paths/view/declinationCircleHourAngle.js";
import { SunNode } from "../src/sun-paths/view/SunNode.js";
import { constellationCenterX } from "../src/zodiac/view/ZodiacSunStrip.js";

const descendants = (node: Node): Node[] => [node, ...node.children.flatMap(descendants)];

describe("orbit view", () => {
  const strings = StringManager.getInstance().getSiderealSolarTimeStrings();
  const seasons = [
    { fraction: 0, label: strings.vernalEquinoxStringProperty.value },
    { fraction: 0.25, label: strings.summerSolsticeStringProperty.value },
    { fraction: 0.5, label: strings.autumnalEquinoxStringProperty.value },
    { fraction: 0.75, label: strings.winterSolsticeStringProperty.value },
  ];

  for (const { fraction, label } of seasons) {
    it(`Earth is beside, and clear of, "${label}" at year fraction ${fraction}`, () => {
      const model = new SiderealSolarTimeModel();
      const orbitView = new OrbitViewNode(model);
      model.timeMaster.setSolarTime(0.5 + fraction * model.timeMaster.tropicalYear);

      const earth = orbitView.earthNode.translation;
      expect(earth.magnitude).toBeCloseTo(ORBIT_RADIUS, 6);

      const labels = descendants(orbitView).filter((node): node is Text => node instanceof Text);
      expect(labels).toHaveLength(4);
      const distanceToEarth = (text: Text): number => text.bounds.minimumDistanceToPointSquared(earth);
      const nearest = labels.reduce((a, b) => (distanceToEarth(b) < distanceToEarth(a) ? b : a));
      expect(nearest.string).toBe(label);
      expect(Math.sqrt(distanceToEarth(nearest))).toBeGreaterThan(EARTH_GLOBE_RADIUS);
    });
  }
});

describe("Sun on the horizon dome", () => {
  const createScene = () => {
    const model = new SunPathsModel();
    const projection = new SkyProjection({
      center: new Vector2(200, 200),
      radius: 170,
      azimuth: (215 * Math.PI) / 180,
      elevation: (-35 * Math.PI) / 180,
      frameMatrix: HORIZON_FRAME_MATRIX,
    });
    return { model, projection, sunNode: new SunNode(projection, model) };
  };

  it("with the underside off, is shown exactly while it is above the horizon", () => {
    const { model, sunNode } = createScene();
    model.showUndersideProperty.value = false;
    for (const day of [171, 354]) {
      for (let hour = 0; hour < 24; hour += 0.5) {
        model.dayOfYearProperty.value = day + hour / 24;
        expect(sunNode.visible, `day ${day}, ${hour} h`).toBe(model.sunAltDegProperty.value >= 0);
      }
    }
  });

  it("can be hit by the pointer", () => {
    const { sunNode } = createScene();
    expect(sunNode.hitTest(sunNode.center)).not.toBeNull();
  });

  it("follows a drag along the daily path in either direction, on both sides of the dome", () => {
    const { model, projection, sunNode } = createScene();
    const day = 146;
    const pathPoint = (hour: number): Vector2 => {
      model.dayOfYearProperty.value = day + hour / 24;
      return sunNode.center;
    };
    for (const [fromHour, toHour] of [
      [12, 13],
      [13, 9],
      [9, 18],
      [18, 14],
    ] as const) {
      let hour: number = fromHour;
      const steps = 40;
      for (let i = 1; i <= steps; i++) {
        const target = pathPoint(fromHour + ((toHour - fromHour) * i) / steps);
        model.dayOfYearProperty.value = day + hour / 24;
        hour += findHourAngleChange(
          target,
          projection,
          model.latitudeProperty.value,
          model.sunDecDegProperty.value,
          model.hourAngleHoursProperty.value,
        );
      }
      expect(hour).toBeCloseTo(toHour, 1);
    }
  });
});

describe("analemma", () => {
  it("is not computed while hidden, and is current when shown", () => {
    const model = new SunPathsModel();
    const analemma = new AnalemmaNode(new SkyProjection({ frameMatrix: HORIZON_FRAME_MATRIX }), model);
    model.dayOfYearProperty.value = 10.25;
    expect(analemma.hoverTarget.shape).toBeNull();
    model.showAnalemmaProperty.value = true;
    expect(analemma.visible).toBe(true);
    expect(analemma.hoverTarget.shape).not.toBeNull();
  });
});

describe("zodiac strip", () => {
  it("places Pisces, which wraps around the ends, near an end", () => {
    // Pisces is centred at ecliptic longitude ~12°, just inside the east-to-west wrap.
    expect(constellationCenterX("pisces")).toBeGreaterThan(560);
    expect(constellationCenterX("virgo")).toBeCloseTo(271, 0);
  });
});
