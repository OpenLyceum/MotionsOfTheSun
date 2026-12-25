/**
 * ZodiacScreenSummaryContent.ts
 *
 * Accessible screen summary for the Zodiac screen (Screen 3).
 *
 * `currentDetailsContent` is a live `PatternStringProperty` that fills the
 * localized pattern from `a11y.zodiac.currentDetails`:
 *   "The Sun is in {{sign}} on {{date}}. It is {{clockTime}} local solar time."
 *
 * All tokens are updated whenever the model state changes so that a screen-
 * reader user always hears the current date and solar time.
 */

import { DerivedProperty, PatternStringProperty } from "scenerystack/axon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { createDateStringProperty } from "../../common/view/createDateStringProperty.js";
import { StringManager } from "../../i18n/StringManager.js";
import type { ZodiacModel } from "../model/ZodiacModel.js";
import { SIGN_KEYS } from "../model/ZodiacModel.js";

export class ZodiacScreenSummaryContent extends ScreenSummaryContent {
  public constructor(model: ZodiacModel) {
    const a11y = StringManager.getInstance().getZodiacA11yStrings();
    const zodiacStrings = StringManager.getInstance().getZodiacStrings();

    // ── Live constellation name ───────────────────────────────────────────
    const signValueProperties = SIGN_KEYS.map((key) => zodiacStrings[`${key}StringProperty`]);
    const signStringProperty = DerivedProperty.deriveAny(
      [model.sunConstellationIndexProperty, ...signValueProperties],
      () => signValueProperties[model.sunConstellationIndexProperty.value]?.value ?? "",
    );

    // ── Play-area overview follows the view mode ──────────────────────────
    const playAreaProperty = new DerivedProperty(
      [model.viewModeProperty, a11y.screenSummary.playAreaStringProperty, a11y.screenSummary.playAreaSkyStringProperty],
      (mode, geocentric, sky) => (mode === "sky" ? sky : geocentric),
    );

    // ── Live PatternStringProperty ────────────────────────────────────────
    const currentDetails = new PatternStringProperty(a11y.currentDetailsStringProperty, {
      sign: signStringProperty,
      date: createDateStringProperty(model.monthDayProperty),
      clockTime: model.solarClockStringProperty,
    });

    super({
      playAreaContent: playAreaProperty,
      controlAreaContent: a11y.screenSummary.controlAreaStringProperty,
      currentDetailsContent: currentDetails,
      interactionHintContent: a11y.screenSummary.interactionHintStringProperty,
    });
  }
}
