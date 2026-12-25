/**
 * ZodiacKeyboardHelpContent.ts
 *
 * Content for the keyboard-help dialog (the "?" button in the navigation bar).
 *
 * Two columns:
 *  - Left:  celestial-sphere camera keys + SliderControlsKeyboardHelpSection (day-of-year slider)
 *  - Right: TimeControlsKeyboardHelpSection (play/pause/step) + BasicActionsKeyboardHelpSection
 */

import {
  BasicActionsKeyboardHelpSection,
  KeyboardHelpSection,
  KeyboardHelpSectionRow,
  SliderControlsKeyboardHelpSection,
  TimeControlsKeyboardHelpSection,
  TwoColumnKeyboardHelpContent,
} from "scenerystack/scenery-phet";
import MotionsOfTheSunHotkeyData from "../../common/MotionsOfTheSunHotkeyData.js";
import { StringManager } from "../../i18n/StringManager.js";

export class ZodiacKeyboardHelpContent extends TwoColumnKeyboardHelpContent {
  public constructor() {
    const kb = StringManager.getInstance().getKeyboardHelpStrings();
    const sphereSection = new KeyboardHelpSection(kb.celestialSphereStringProperty, [
      KeyboardHelpSectionRow.fromHotkeyData(MotionsOfTheSunHotkeyData.ROTATE_SKY, {
        labelStringProperty: kb.rotateSphereStringProperty,
        pdomLabelStringProperty: kb.rotateSphereDescriptionStringProperty,
      }),
      KeyboardHelpSectionRow.fromHotkeyData(MotionsOfTheSunHotkeyData.ROTATE_ABOUT_ZENITH, {
        labelStringProperty: kb.rotateAboutPolesStringProperty,
        pdomLabelStringProperty: kb.rotateAboutPolesDescriptionStringProperty,
      }),
    ]);
    const sliderSection = new SliderControlsKeyboardHelpSection();
    const timeControlsSection = new TimeControlsKeyboardHelpSection();
    const basicSection = new BasicActionsKeyboardHelpSection();
    super([sphereSection, sliderSection], [timeControlsSection, basicSection]);
  }
}
