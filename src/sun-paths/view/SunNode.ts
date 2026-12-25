/**
 * SunNode.ts
 *
 * The draggable Sun disc on the horizon dome.
 *
 * Position
 * ────────
 * Projected from `equatorialToHorizonVector(sunRa, sunDec, lat, lst)`. Hidden
 * when the Sun is below the horizon AND underside is not shown; dimmed when it is
 * on the hemisphere facing away from the camera.
 *
 * Drag interaction
 * ────────────────
 * Mode is selected by `model.sunDragModeProperty` (Flash `sunDragMode`):
 *
 *  - "timeOfDay" (D6 default): drag along the declination circle → changes the
 *    fractional part of dayOfYear (time of day), integer day fixed.
 *  - "dayOfYear": drag along the analemma → sets the closest calendar day at
 *    the current mean clock time (Flash `analemmaMC.setClosestDay`).
 *
 * Keyboard
 * ────────
 * timeOfDay: Left/Right = ±15 min.
 * dayOfYear: Left/Right = ∓/+ 1 day (time of day held fixed).
 */

import { Multilink } from "scenerystack/axon";
import { Vector2 } from "scenerystack/dot";
import { Shape } from "scenerystack/kite";
import { Circle, DragListener, KeyboardListener, Node } from "scenerystack/scenery";
import { equatorialToHorizonVector } from "../../common/SkyCoordinates.js";
import type { SkyProjection } from "../../common/SkyProjection.js";
import { StringManager } from "../../i18n/StringManager.js";
import MotionsOfTheSunColors from "../../MotionsOfTheSunColors.js";
import { DAY_OF_YEAR_RANGE } from "../../MotionsOfTheSunConstants.js";
import type { SunPathsModel } from "../model/SunPathsModel.js";
import { findClosestAnalemmaDay } from "./analemmaClosestDay.js";
import { findHourAngleChange } from "./declinationCircleHourAngle.js";

const SUN_RADIUS = 8;
const GLOW_RADIUS = 14;
const TOUCH_RADIUS = 22;
const KEYBOARD_STEP_HOURS = 0.25; // 15 minutes

const YEAR_SPAN = DAY_OF_YEAR_RANGE.max - DAY_OF_YEAR_RANGE.min;
const wrapDay = (day: number): number =>
  ((((day - DAY_OF_YEAR_RANGE.min) % YEAR_SPAN) + YEAR_SPAN) % YEAR_SPAN) + DAY_OF_YEAR_RANGE.min;

export class SunNode extends Node {
  public constructor(projection: SkyProjection, model: SunPathsModel) {
    super({
      tagName: "div",
      focusable: true,
      focusHighlight: Shape.circle(0, 0, GLOW_RADIUS + 3),
      cursor: "pointer",
    });

    const a11y = StringManager.getInstance().getSunPathsA11yStrings();
    this.accessibleName = a11y.controls.sunDiscStringProperty;

    // Help text switches with drag mode.
    Multilink.multilink([model.sunDragModeProperty], (mode) => {
      this.accessibleHelpText =
        mode === "dayOfYear"
          ? a11y.controls.sunDiscDayOfYearHelpStringProperty
          : a11y.controls.sunDiscHelpStringProperty;
    });

    // Glow
    const glow = new Circle(GLOW_RADIUS, {
      fill: MotionsOfTheSunColors.sunColorProperty,
      opacity: 0.3,
    });

    // Sun disc
    const disc = new Circle(SUN_RADIUS, {
      fill: MotionsOfTheSunColors.sunColorProperty,
      stroke: MotionsOfTheSunColors.sunRimColorProperty,
      lineWidth: 1,
    });

    this.children = [glow, disc];
    this.touchArea = Shape.circle(0, 0, TOUCH_RADIUS);

    // ── Position update ─────────────────────────────────────────────────────
    Multilink.multilink(
      [
        projection.viewMatrixProperty,
        model.sunRaHoursProperty,
        model.sunDecDegProperty,
        model.latitudeProperty,
        model.siderealTimeHoursProperty,
        model.showUndersideProperty,
      ],
      (_m, ra, dec, lat, lst, showUnderside) => {
        // Use the horizon-vector form (NaN-free at the poles, where the alt/az
        // azimuth is undefined) — matches every other overlay on this dome.
        const worldV = equatorialToHorizonVector(ra, dec, lat, lst);
        const { point, depth } = projection.projectWithDepth(worldV);
        const isFront = depth >= 0;
        this.visible = worldV.z >= 0 || showUnderside;
        this.center = point;
        this.opacity = isFront ? 1 : 0.4;
      },
    );

    // ── Drag interaction ─────────────────────────────────────────────────────
    // Where the pointer grabbed the Sun, so that it does not jump on press.
    let grabOffset = Vector2.ZERO;

    this.addInputListener(
      new DragListener({
        start: (event) => {
          grabOffset = this.center.minus(this.globalToParentPoint(event.pointer.point));
        },
        drag: (event) => {
          const parentPoint = this.globalToParentPoint(event.pointer.point).plus(grabOffset);

          if (model.sunDragModeProperty.value === "dayOfYear") {
            const frac = ((model.dayOfYearProperty.value % 1) + 1) % 1;
            const dayInt = findClosestAnalemmaDay(parentPoint, projection, model.latitudeProperty.value, frac);
            const next = dayInt + frac;
            if (Math.abs(model.dayOfYearProperty.value - next) > 1e-9) {
              model.dayOfYearProperty.value = next;
            }
            return;
          }

          // timeOfDay: nearest point of the daily path → hour angle change → time.
          // The hour angle grows by one hour per hour of clock time.
          const deltaFrac =
            findHourAngleChange(
              parentPoint,
              projection,
              model.latitudeProperty.value,
              model.sunDecDegProperty.value,
              model.hourAngleHoursProperty.value,
            ) / 24;

          const intDay = Math.floor(model.dayOfYearProperty.value);
          let newFrac = (model.dayOfYearProperty.value - intDay + deltaFrac) % 1;
          if (newFrac < 0) {
            newFrac += 1;
          }
          model.dayOfYearProperty.value = intDay + newFrac;
        },
      }),
    );

    // ── Keyboard interaction ─────────────────────────────────────────────────
    this.addInputListener(
      new KeyboardListener({
        keys: ["arrowLeft", "arrowRight"],
        fireOnHold: true,
        fire: (_event, keysPressed) => {
          if (model.sunDragModeProperty.value === "dayOfYear") {
            const delta = keysPressed === "arrowRight" ? 1 : -1;
            const frac = ((model.dayOfYearProperty.value % 1) + 1) % 1;
            const intDay = Math.floor(model.dayOfYearProperty.value);
            const nextInt = (((intDay + delta) % 365) + 365) % 365;
            model.dayOfYearProperty.value = nextInt + frac;
            return;
          }

          const sign = keysPressed === "arrowLeft" ? 1 : -1;
          const delta = (sign * KEYBOARD_STEP_HOURS) / 24;
          model.dayOfYearProperty.value = wrapDay(model.dayOfYearProperty.value + delta);
        },
      }),
    );
  }
}
