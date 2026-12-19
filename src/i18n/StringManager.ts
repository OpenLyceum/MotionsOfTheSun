/**
 * StringManager.ts
 *
 * Centralizes all localized string access for the simulation.
 *
 * Strings are loaded from JSON files per locale and wrapped in reactive
 * Property objects by SceneryStack. When the user switches language in the
 * Preferences dialog, all StringProperties update automatically.
 *
 * ── How to add a locale ───────────────────────────────────────────────────────
 * 1. Create src/i18n/strings_XX.json with the same keys as strings_en.json
 * 2. Import it below and add `XX: stringsXX` to the locale map
 * 3. Add "XX" to `availableLocales` in src/init.ts
 *
 * ── How to add a string ───────────────────────────────────────────────────────
 * 1. Add the key + English value to strings_en.json
 * 2. Add the same key + translated value to ALL other locale files
 *    (TypeScript will show an error here if any locale is missing a key)
 * 3. Expose the new StringProperty via a new getter method below
 */

import type { ReadOnlyProperty } from "scenerystack/axon";
import { LocalizedString } from "scenerystack/chipper";
import stringsEn from "./strings_en.json";
import stringsEs from "./strings_es.json";
import stringsFr from "./strings_fr.json";

// ── Compile-time key-parity checks ────────────────────────────────────────────
// TypeScript errors here if any locale file is missing a key from another.
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsEn satisfies typeof stringsFr);
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsFr satisfies typeof stringsEn);
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsEn satisfies typeof stringsEs);
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsEs satisfies typeof stringsEn);

// ── Build the reactive string property tree ───────────────────────────────────
const stringProperties = LocalizedString.getNestedStringProperties({
  en: stringsEn,
  fr: stringsFr,
  es: stringsEs,
});

/**
 * StringManager is a singleton that provides typed access to all localized
 * strings. Use `StringManager.getInstance()` everywhere — never construct it
 * directly.
 */
export class StringManager {
  private static instance: StringManager | null = null;

  private constructor() {
    // Private — obtain via getInstance()
  }

  public static getInstance(): StringManager {
    if (StringManager.instance === null) {
      StringManager.instance = new StringManager();
    }
    return StringManager.instance;
  }

  /**
   * The simulation title shown in the navigation bar and browser tab.
   * Updates automatically when the locale changes.
   */
  public getTitleStringProperty(): ReadOnlyProperty<string> {
    return stringProperties.titleStringProperty;
  }

  /**
   * Screen name StringProperties used when constructing Screen instances.
   * Each property updates automatically when the locale changes.
   */
  public getScreenNames(): {
    readonly sunPathsStringProperty: ReadOnlyProperty<string>;
    readonly siderealSolarTimeStringProperty: ReadOnlyProperty<string>;
    readonly zodiacStringProperty: ReadOnlyProperty<string>;
  } {
    return {
      sunPathsStringProperty: stringProperties.screens.sunPathsStringProperty,
      siderealSolarTimeStringProperty: stringProperties.screens.siderealSolarTimeStringProperty,
      zodiacStringProperty: stringProperties.screens.zodiacStringProperty,
    };
  }

  /**
   * Accessibility (Interactive Description) StringProperties.
   *
   * Returns the reactive `a11y` string tree used by the parallel DOM:
   *   - `screenSummary.*` — play-area / control-area overview and an interaction
   *     hint, read by each screen's `*ScreenSummaryContent`.
   *   - `currentDetails` — a paragraph describing the simulation's current state.
   *
   * Add `accessibleName` / `accessibleHelpText` strings for individual controls
   * to the `a11y` group too, then read them through this same nested tree.
   */
  public getSunPathsA11yStrings() {
    return stringProperties.a11y.sunPaths;
  }

  public getSiderealSolarTimeA11yStrings() {
    return stringProperties.a11y.siderealSolarTime;
  }

  public getZodiacA11yStrings() {
    return stringProperties.a11y.zodiac;
  }

  /**
   * Visible string properties for the Sun Paths screen (Screen 1):
   * display-toggle labels, readout headings, and accessibility names for
   * every interactive node on the screen. All update when the locale changes.
   */
  public getSunPathsStrings() {
    return stringProperties.sunPaths;
  }

  /**
   * Zodiac sign name StringProperties (Aries … Pisces).
   * Sourced from the `zodiac` top-level group (SSM donor verbatim).
   */
  public getZodiacStrings() {
    return stringProperties.zodiac;
  }

  /**
   * Shared control label StringProperties: latitude, dayOfYear, timeOfDay,
   * and the 12 localized month names.
   */
  public getControlStrings() {
    return stringProperties.controls;
  }

  /**
   * Keyboard help StringProperties: sky-rotate arrows, rotate-about-zenith,
   * advance-sidereal-time, and slider/sky-view summaries.
   * (Star-specific entries were dropped per D5.)
   */
  public getKeyboardHelpStrings() {
    return stringProperties.keyboardHelp;
  }

  /**
   * Visible string properties for the Sidereal & Solar Time screen (Screen 2):
   * button labels, readout headings, time-of-day and season names, and AM/PM
   * abbreviations. All update when the locale changes.
   */
  public getSiderealSolarTimeStrings() {
    return stringProperties.siderealSolarTime;
  }

  /**
   * Visible string properties for the Zodiac screen (Screen 3):
   * time-button labels, checkbox labels, direction labels, and the latitude note.
   * Sign names are in `getZodiacStrings()`.
   */
  public getZodiacScreenStrings() {
    return stringProperties.zodiacScreen;
  }

  /** Accessibility strings for every screen, one group per screen key. */
  public getA11yStrings() {
    return stringProperties.a11y;
  }

  /**
   * Simulation-specific preference labels shown in Preferences → Simulation.
   */
  public getPreferences() {
    return stringProperties.preferences;
  }
}
