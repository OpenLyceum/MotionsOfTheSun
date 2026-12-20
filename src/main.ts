/**
 * main.ts
 *
 * Entry point for the simulation. Initializes SceneryStack, creates the
 * screens, and starts the main event loop.
 *
 * !! CRITICAL IMPORT ORDER !!
 * brand.js MUST be the first import. Each module imports the next, so the import nesting is
 *
 *   main → brand → splash → assert → init
 *
 * and therefore the actual EXECUTION order (deepest import runs first) is the reverse:
 *
 *   init → assert → splash → brand → main
 *
 * SceneryStack requires this exact load order. Never reorder these imports.
 */

// brand.js MUST be first; importing it runs the whole chain (init→assert→splash→brand) before main.
import "./brand.js";

import { onReadyToLaunch, PreferencesModel, Sim } from "scenerystack/sim";
import { Tandem } from "scenerystack/tandem";
import { StringManager } from "./i18n/StringManager.js";
import MotionsOfTheSunColors from "./MotionsOfTheSunColors.js";
import { MotionsOfTheSunPreferencesModel } from "./preferences/MotionsOfTheSunPreferencesModel.js";
import { MotionsOfTheSunPreferencesNode } from "./preferences/MotionsOfTheSunPreferencesNode.js";
import { SiderealSolarTimeScreen } from "./sidereal-solar-time/SiderealSolarTimeScreen.js";
import { SunPathsScreen } from "./sun-paths/SunPathsScreen.js";
import { ZodiacScreen } from "./zodiac/ZodiacScreen.js";

onReadyToLaunch(() => {
  const stringManager = StringManager.getInstance();
  const screenNames = stringManager.getScreenNames();

  // Simulation-specific preferences; initial values come from motionsOfTheSunQueryParameters.
  const simPreferences = new MotionsOfTheSunPreferencesModel(Tandem.ROOT.createTandem("preferences"));

  const screens = [
    new SunPathsScreen({
      // The screen name Property updates automatically when the locale changes
      name: screenNames.sunPathsStringProperty,
      tandem: Tandem.ROOT.createTandem("sunPathsScreen"),
      backgroundColorProperty: MotionsOfTheSunColors.backgroundColorProperty,
      defaultLatitudeProperty: simPreferences.defaultLatitudeProperty,
    }),
    new SiderealSolarTimeScreen({
      // The screen name Property updates automatically when the locale changes
      name: screenNames.siderealSolarTimeStringProperty,
      tandem: Tandem.ROOT.createTandem("siderealSolarTimeScreen"),
      backgroundColorProperty: MotionsOfTheSunColors.backgroundColorProperty,
    }),
    new ZodiacScreen({
      // The screen name Property updates automatically when the locale changes
      name: screenNames.zodiacStringProperty,
      tandem: Tandem.ROOT.createTandem("zodiacScreen"),
      backgroundColorProperty: MotionsOfTheSunColors.backgroundColorProperty,
    }),
  ];

  const sim = new Sim(stringManager.getTitleStringProperty(), screens, {
    preferencesModel: new PreferencesModel({
      visualOptions: {
        // Adds a "Projector Mode" toggle in Preferences → Visual
        supportsProjectorMode: true,
        // Adds the Preferences → Visual toggle for mouse/touch hover highlights.
        // Keyboard focus highlights are always on. See Baton ACCESSIBILITY.md → Feature flags.
        supportsInteractiveHighlights: true,
      },
      simulationOptions: {
        customPreferences: [
          {
            createContent: (tandem: Tandem) => new MotionsOfTheSunPreferencesNode(simPreferences, tandem),
          },
        ],
      },
      localizationOptions: {
        // Adds a language picker in Preferences → Language
        supportsDynamicLocale: true,
      },
    }),

    // Optional: fill in credits shown in Help → About
    credits: {
      leadDesign: "NAAP / OpenLyceum",
      softwareDevelopment: "OpenLyceum",
      team: "OpenLyceum",
      qualityAssurance: "OpenLyceum",
    },
  });

  sim.start();
});
