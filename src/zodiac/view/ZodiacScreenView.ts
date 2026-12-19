/**
 * ZodiacScreenView.ts
 *
 * Screen 3 — Zodiac.
 *
 * Default view is the lab geocentric Zodiac Explorer (`zodiac.swf`): Earth at
 * the center of a celestial sphere, Sun on the ecliptic rim, Flash stick-figure
 * constellations, drag-to-rotate camera, day-of-year slider.
 *
 * Optional "Sky View" keeps the Lambert observer sky from zodiacSimulator.
 *
 * Layout (1024 × 618 virtual canvas):
 *  - GeocentricZodiacNode (default) or ZodiacSkyNode + constellations
 *  - ZodiacSunStrip below the view (configurations-sim starfield + Sun tick)
 *  - Right-column controls (view mode, time jumps, day slider, labels)
 *  - TimeControlNode + ResetAllButton
 */

import type { TReadOnlyProperty } from "scenerystack/axon";
import { DerivedProperty, Property } from "scenerystack/axon";
import { Range, roundSymmetric } from "scenerystack/dot";
import { type EmptySelfOptions, optionize } from "scenerystack/phet-core";
import { StringUtils } from "scenerystack/phetcommon";
import { HBox, type Node, Rectangle, Text, VBox } from "scenerystack/scenery";
import { PhetFont, ResetAllButton, TimeControlNode } from "scenerystack/scenery-phet";
import { ScreenView, type ScreenViewOptions } from "scenerystack/sim";
import { Checkbox, HSlider, RectangularPushButton, RectangularRadioButtonGroup } from "scenerystack/sun";
import { Utterance } from "scenerystack/utterance-queue";
import {
  FLAT_PLAY_PAUSE_STEP_BUTTON_OPTIONS,
  FLAT_RECTANGULAR_BUTTON_OPTIONS,
  FLAT_RECTANGULAR_RADIO_BUTTON_OPTIONS,
  FLAT_RESET_ALL_BUTTON_OPTIONS,
  LIGHT_SURFACE_TEXT_FILL,
  TIME_CONTROL_SPEED_RADIO_OPTIONS,
} from "../../common/MotionsOfTheSunButtonOptions.js";
import {
  MOTIONS_OF_THE_SUN_CHECKBOX_OPTIONS,
  MOTIONS_OF_THE_SUN_SLIDER_OPTIONS,
} from "../../common/MotionsOfTheSunControlOptions.js";
import { StringManager } from "../../i18n/StringManager.js";
import MotionsOfTheSunColors from "../../MotionsOfTheSunColors.js";
import {
  CONTROL_FONT_SIZE,
  SCREEN_VIEW_MARGIN,
  SIMPLE_TROPICAL_YEAR,
  ZODIAC_STRIP_WIDTH,
} from "../../MotionsOfTheSunConstants.js";
import type { ZodiacModel } from "../model/ZodiacModel.js";
import { MONTH_NAMES, SIGN_KEYS } from "../model/ZodiacModel.js";
import { GeocentricZodiacNode } from "./GeocentricZodiacNode.js";
import { ZodiacConstellationsNode } from "./ZodiacConstellationsNode.js";
import { ZodiacScreenSummaryContent } from "./ZodiacScreenSummaryContent.js";
import { ZodiacSkyNode } from "./ZodiacSkyNode.js";
import { ZodiacSunStrip } from "./ZodiacSunStrip.js";

const GEO_DIAMETER = 450;
const GEO_LEFT = 24;
/** Horizontal gap between the zodiac strip and the time control. */
const TIME_CONTROL_STRIP_GAP = 16;
const GEO_TOP = 8;

const SKY_WIDTH = 450;
const SKY_LEFT = GEO_LEFT;
const SKY_TOP = GEO_TOP;

export type ZodiacScreenViewOptions = ScreenViewOptions;

export class ZodiacScreenView extends ScreenView {
  private readonly geocentricNode: GeocentricZodiacNode;

  public constructor(model: ZodiacModel, providedOptions?: ZodiacScreenViewOptions) {
    const options = optionize<ZodiacScreenViewOptions, EmptySelfOptions, ScreenViewOptions>()(
      {
        screenSummaryContent: new ZodiacScreenSummaryContent(model),
      },
      providedOptions,
    );
    super(options);

    const strings = StringManager.getInstance().getZodiacScreenStrings();
    const a11y = StringManager.getInstance().getZodiacA11yStrings();
    const zodiacStrings = StringManager.getInstance().getZodiacStrings();
    const controlStrings = StringManager.getInstance().getControlStrings();

    const backgroundRect = new Rectangle(0, 0, this.layoutBounds.width, this.layoutBounds.height, {
      fill: MotionsOfTheSunColors.backgroundColorProperty,
      pickable: false,
    });
    this.addChild(backgroundRect);

    // The constellation art uses the alternate spelling Capricornus.
    const signLabelMap = new Map<string, TReadOnlyProperty<string>>(
      SIGN_KEYS.map((key) => [key, zodiacStrings[`${key}StringProperty`]]),
    );
    signLabelMap.set("capricornus", zodiacStrings.capricornStringProperty);

    // ── Geocentric lab view (default) ─────────────────────────────────────
    this.geocentricNode = new GeocentricZodiacNode(model, signLabelMap, { diameter: GEO_DIAMETER });
    this.geocentricNode.x = GEO_LEFT;
    this.geocentricNode.y = GEO_TOP;
    this.addChild(this.geocentricNode);

    // ── Lambert sky view (optional) ───────────────────────────────────────
    const skyNode = new ZodiacSkyNode(model, SKY_WIDTH);
    skyNode.x = SKY_LEFT;
    skyNode.y = SKY_TOP;
    skyNode.setLabelStrings(
      strings.eclipticLabelStringProperty.value,
      strings.celestialEquatorLabelStringProperty.value,
    );
    this.addChild(skyNode);

    const constellationLabelStrings = Object.fromEntries(
      [...signLabelMap].map(([key, property]) => [key, property.value]),
    );

    const constellationsNode = new ZodiacConstellationsNode(model, SKY_WIDTH, constellationLabelStrings);
    constellationsNode.x = SKY_LEFT;
    constellationsNode.y = SKY_TOP;
    // Same origin as skyNode, so share its clip: unclipped, the zodiac stick figures
    // below the horizon spilled across the screen under the sky panel.
    constellationsNode.clipArea = skyNode.clipArea;
    this.addChild(constellationsNode);

    model.viewModeProperty.link((mode) => {
      const isGeocentric = mode === "earthCentered";
      this.geocentricNode.visible = isGeocentric;
      skyNode.visible = !isGeocentric;
      constellationsNode.visible = !isGeocentric;
    });

    // ── Zodiac strip (configurations-simulator style starfield) ───────────
    const signLabelMapForStrip = new Map<string, TReadOnlyProperty<string>>();
    for (const key of SIGN_KEYS) {
      const prop = signLabelMap.get(key);
      if (prop) {
        signLabelMapForStrip.set(key, prop);
      }
    }

    const zodiacStrip = new ZodiacSunStrip(
      model.sunLongitudeRadProperty,
      model.sunSignIndexProperty,
      signLabelMapForStrip,
      strings.eastDirectionStringProperty,
      strings.westDirectionStringProperty,
      strings.sunMarkerLabelStringProperty,
    );
    // Centered under the sphere but never past the screen edge: the 600 px strip
    // under the 450 px sphere started at x ≈ −51, hiding its "east" end.
    zodiacStrip.x = Math.max(SCREEN_VIEW_MARGIN, GEO_LEFT + (GEO_DIAMETER - ZODIAC_STRIP_WIDTH) / 2);
    // Position by translation (not `.top`) so the sun tick label above y=0 does not shift the band.
    zodiacStrip.y = GEO_TOP + GEO_DIAMETER + 28;
    this.addChild(zodiacStrip);

    // ── Right-column controls ─────────────────────────────────────────────
    const controlsLeft = GEO_LEFT + GEO_DIAMETER + 16;
    const controlsWidth = this.layoutBounds.maxX - controlsLeft - SCREEN_VIEW_MARGIN;
    const textFill = MotionsOfTheSunColors.textColorProperty;
    const font = new PhetFont(CONTROL_FONT_SIZE);

    const makeTimeButton = (labelProperty: TReadOnlyProperty<string>, listener: () => void): RectangularPushButton =>
      new RectangularPushButton({
        ...FLAT_RECTANGULAR_BUTTON_OPTIONS,
        baseColor: MotionsOfTheSunColors.controlSurfaceColorProperty,
        content: new Text(labelProperty, { font, fill: LIGHT_SURFACE_TEXT_FILL, maxWidth: 80 }),
        listener,
        accessibleName: labelProperty,
      });

    const minus2hButton = makeTimeButton(strings.minusTwoHoursStringProperty, () =>
      model.timeMaster.incrementSolarTime(-2 / 24, 0.7),
    );
    const plus2hButton = makeTimeButton(strings.plusTwoHoursStringProperty, () =>
      model.timeMaster.incrementSolarTime(2 / 24, 0.7),
    );
    const minus6hButton = makeTimeButton(strings.minusSixHoursStringProperty, () =>
      model.timeMaster.incrementSolarTime(-0.25, 1.0),
    );
    const plus6hButton = makeTimeButton(strings.plusSixHoursStringProperty, () =>
      model.timeMaster.incrementSolarTime(0.25, 1.0),
    );
    const minus1monthButton = makeTimeButton(strings.minusOneMonthStringProperty, () =>
      model.timeMaster.incrementSolarTime(-30, 0),
    );
    const plus1monthButton = makeTimeButton(strings.plusOneMonthStringProperty, () =>
      model.timeMaster.incrementSolarTime(30, 0),
    );

    const timeButtonsBox = new VBox({
      spacing: 6,
      align: "center",
      children: [
        new HBox({ spacing: 4, children: [minus2hButton, plus2hButton] }),
        new HBox({ spacing: 4, children: [minus6hButton, plus6hButton] }),
        new HBox({ spacing: 4, children: [minus1monthButton, plus1monthButton] }),
      ],
    });

    const dayOfYearRange = new Range(0, SIMPLE_TROPICAL_YEAR);
    const sliderProperty = new Property(model.timeMaster.solarDaysSinceVernalEquinoxProperty.value);

    let syncing = false;
    sliderProperty.lazyLink((newValue: number) => {
      if (syncing) {
        return;
      }
      syncing = true;
      const delta = newValue - model.timeMaster.solarDaysSinceVernalEquinoxProperty.value;
      model.timeMaster.incrementSolarTime(delta, 0);
      syncing = false;
    });
    model.timeMaster.solarDaysSinceVernalEquinoxProperty.link((d) => {
      if (syncing) {
        return;
      }
      const clamped = Math.min(Math.max(d, 0), SIMPLE_TROPICAL_YEAR);
      if (sliderProperty.value === clamped) {
        return;
      }
      syncing = true;
      sliderProperty.value = clamped;
      syncing = false;
    });

    const dayOfYearSlider = new HSlider(sliderProperty, dayOfYearRange, {
      ...MOTIONS_OF_THE_SUN_SLIDER_OPTIONS,
      trackSize: { width: Math.min(controlsWidth - 8, 180), height: 4 } as never,
      constrainValue: (v: number) => roundSymmetric(v),
      accessibleName: a11y.controls.dayOfYearSliderStringProperty,
    });

    const monthNameProperties: TReadOnlyProperty<string>[] = [
      controlStrings.months.januaryStringProperty,
      controlStrings.months.februaryStringProperty,
      controlStrings.months.marchStringProperty,
      controlStrings.months.aprilStringProperty,
      controlStrings.months.mayStringProperty,
      controlStrings.months.juneStringProperty,
      controlStrings.months.julyStringProperty,
      controlStrings.months.augustStringProperty,
      controlStrings.months.septemberStringProperty,
      controlStrings.months.octoberStringProperty,
      controlStrings.months.novemberStringProperty,
      controlStrings.months.decemberStringProperty,
    ];

    const monthDayStringProperty = new DerivedProperty([model.monthDayProperty], ({ monthIndex, day }) => {
      const monthName = monthNameProperties[monthIndex]?.value ?? MONTH_NAMES[monthIndex] ?? "";
      return `${monthName} ${day}`;
    });

    const monthDayText = new Text(monthDayStringProperty, {
      font: new PhetFont({ size: 14, weight: "bold" }),
      fill: textFill,
      maxWidth: controlsWidth,
    });

    const makeCheckbox = (
      booleanProperty: (typeof model)["constellationLabelsVisibleProperty"],
      labelProperty: TReadOnlyProperty<string>,
    ): Checkbox =>
      new Checkbox(booleanProperty, new Text(labelProperty, { font, fill: textFill, maxWidth: controlsWidth - 28 }), {
        ...MOTIONS_OF_THE_SUN_CHECKBOX_OPTIONS,
        accessibleName: labelProperty,
      });

    const constellationCheckbox = makeCheckbox(
      model.constellationLabelsVisibleProperty,
      strings.showConstellationLabelsStringProperty,
    );
    const eclipticCheckbox = makeCheckbox(model.eclipticLabelVisibleProperty, strings.showEclipticLabelStringProperty);
    const equatorCheckbox = makeCheckbox(
      model.celestialEquatorLabelVisibleProperty,
      strings.showCelestialEquatorLabelStringProperty,
    );

    const latitudeNoteText = new Text(strings.latitudeNoteStringProperty, {
      font: new PhetFont({ size: 10, style: "italic" }),
      fill: textFill,
      maxWidth: controlsWidth,
    });

    const radioLabel = (labelProperty: TReadOnlyProperty<string>): Text =>
      // Dark text on the white radio-button surface (textFill is near-white).
      new Text(labelProperty, { font, fill: MotionsOfTheSunColors.controlSurfaceTextColorProperty, maxWidth: 120 });

    const viewModeRadioGroup = new RectangularRadioButtonGroup(
      model.viewModeProperty,
      [
        {
          value: "earthCentered" as const,
          createNode: () => radioLabel(strings.earthCenteredViewModeStringProperty),
          options: { accessibleName: strings.earthCenteredViewModeStringProperty },
        },
        {
          value: "sky" as const,
          createNode: () => radioLabel(strings.skyViewModeStringProperty),
          options: { accessibleName: strings.skyViewModeStringProperty },
        },
      ],
      {
        orientation: "vertical",
        spacing: 4,
        radioButtonOptions: {
          ...FLAT_RECTANGULAR_RADIO_BUTTON_OPTIONS,
          baseColor: MotionsOfTheSunColors.controlSurfaceColorProperty,
          xMargin: 8,
          yMargin: 4,
        },
        accessibleName: a11y.controls.viewModeStringProperty,
      },
    );

    const rightColumn = new VBox({
      spacing: 10,
      align: "left",
      children: [
        new Text(strings.viewModeStringProperty, {
          font: new PhetFont({ size: CONTROL_FONT_SIZE, weight: "bold" }),
          fill: textFill,
        }),
        viewModeRadioGroup,
        timeButtonsBox,
        new VBox({
          spacing: 4,
          align: "left",
          children: [
            new Text(controlStrings.dayOfYearStringProperty, { font, fill: textFill }),
            dayOfYearSlider,
            monthDayText,
          ],
        }),
        constellationCheckbox,
        eclipticCheckbox,
        equatorCheckbox,
        latitudeNoteText,
      ],
    });
    rightColumn.left = controlsLeft;
    rightColumn.top = GEO_TOP + 8;
    this.addChild(rightColumn);

    // Hide Lambert-only chrome in geocentric mode.
    model.viewModeProperty.link((mode) => {
      const isSky = mode === "sky";
      latitudeNoteText.visible = isSky;
      eclipticCheckbox.visible = isSky;
      // Equator toggle still useful on the geocentric sphere.
    });

    const viewModeUtterance = new Utterance();
    model.viewModeProperty.lazyLink((mode) => {
      viewModeUtterance.alert =
        mode === "earthCentered" ? a11y.responses.geocentricViewStringProperty : a11y.responses.skyViewStringProperty;
      this.addAccessibleContextResponse(viewModeUtterance);
    });

    const sunSignUtterance = new Utterance();
    model.sunSignIndexProperty.lazyLink((signIndex) => {
      const signKey = SIGN_KEYS[signIndex];
      const signName = (signKey ? signLabelMap.get(signKey)?.value : undefined) ?? "";
      if (signName) {
        sunSignUtterance.alert = StringUtils.fillIn(a11y.responses.sunInSignPatternStringProperty.value, {
          sign: signName,
        });
        this.addAccessibleContextResponse(sunSignUtterance);
      }
    });

    const timeControl = new TimeControlNode(model.timer.isPlayingProperty, {
      ...TIME_CONTROL_SPEED_RADIO_OPTIONS,
      playPauseStepButtonOptions: {
        ...FLAT_PLAY_PAUSE_STEP_BUTTON_OPTIONS,
        stepForwardButtonOptions: {
          ...FLAT_PLAY_PAUSE_STEP_BUTTON_OPTIONS.stepForwardButtonOptions,
          listener: () => model.stepForward(),
        },
      },
      tagName: "div",
      accessibleName: a11y.controls.timeControlStringProperty,
    });
    // Beside the strip (centered on the screen it overlapped the strip's right end).
    timeControl.left = zodiacStrip.right + TIME_CONTROL_STRIP_GAP;
    timeControl.bottom = this.layoutBounds.maxY - SCREEN_VIEW_MARGIN;
    this.addChild(timeControl);

    const resetAllButton = new ResetAllButton({
      ...FLAT_RESET_ALL_BUTTON_OPTIONS,
      listener: () => {
        model.reset();
        this.reset();
      },
      right: this.layoutBounds.maxX - SCREEN_VIEW_MARGIN,
      bottom: this.layoutBounds.maxY - SCREEN_VIEW_MARGIN,
    });
    this.addChild(resetAllButton);

    this.pdomPlayAreaNode.pdomOrder = [hitTargetForPdom(this.geocentricNode)];
    this.pdomControlAreaNode.pdomOrder = [
      viewModeRadioGroup,
      minus2hButton,
      plus2hButton,
      minus6hButton,
      plus6hButton,
      minus1monthButton,
      plus1monthButton,
      dayOfYearSlider,
      constellationCheckbox,
      eclipticCheckbox,
      equatorCheckbox,
      timeControl,
      resetAllButton,
    ];
  }

  public reset(): void {
    this.geocentricNode.reset();
  }

  public override step(_dt: number): void {
    // Model is stepped by the Joist sim loop via model.step(dt)
  }
}

/** First focusable child of the geocentric node (camera hit target). */
function hitTargetForPdom(node: GeocentricZodiacNode): Node {
  return node.children[0] ?? node;
}
