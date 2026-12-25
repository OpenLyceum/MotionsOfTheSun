# Implementation Notes — Motions of the Sun

Developer companion to [model.md](./model.md).

## Architecture

```
src/main.ts
  ├─ SunPathsScreen            Screen<SunPathsModel, SunPathsScreenView>
  ├─ SiderealSolarTimeScreen   Screen<SiderealSolarTimeModel, SiderealSolarTimeScreenView>
  └─ ZodiacScreen              Screen<ZodiacModel, ZodiacScreenView>
```

Each screen folder contains:

```
<Prefix>Screen.ts
model/<Prefix>Model.ts
view/<Prefix>ScreenView.ts              layout + pdomOrder
view/<Prefix>ScreenSummaryContent.ts   PDOM accessible overview
view/<Prefix>KeyboardHelpContent.ts    keyboard-help dialog
view/...                               per-screen visual nodes
```

Shared infrastructure lives in `src/common/`, colours in `src/MotionsOfTheSunColors.ts`, numeric constants in `src/MotionsOfTheSunConstants.ts`, strings in `src/i18n/`.

Data flows Model → View through AXON `Property` objects; the view observes via `.link()` / `Multilink.multilink()`.

---

## Donor-file provenance map

### From RotatingSky

All files were copied with global renames:
`RotatingSky*` → `MotionsOfTheSun*`, `rotating-sky` → `motions-of-the-sun`, `ROTATING_SKY_` → `MOTIONS_OF_THE_SUN_`.

| This repo (`src/`) | Donor file (RS `src/`) | Adaptations |
|---|---|---|
| `common/SkyCoordinates.ts` | `common/SkyCoordinates.ts` | verbatim copy |
| `common/SkyProjection.ts` | `common/SkyProjection.ts` | rename only |
| `common/view/skyGraphics.ts` | `common/view/skyGraphics.ts` | rename only |
| `common/view/HorizonDomeNode.ts` | `common/view/HorizonDomeNode.ts` | rename only |
| `common/view/HorizonGroundNode.ts` | `common/view/HorizonGroundNode.ts` | rename only |
| `common/view/CelestialPoleAxisNode.ts` | `common/view/CelestialPoleAxisNode.ts` | rename; colors → MotionsOfTheSun; AXIS_EXTENSION 0.2 (Flash 1.2×) |
| `common/view/CelestialEquatorOnHorizonNode.ts` | `common/view/CelestialEquatorOnHorizonNode.ts` | rename only |
| `common/view/HourCircleOnHorizonNode.ts` | `common/view/HourCircleOnHorizonNode.ts` | rename only |
| `common/view/attachSkyCameraInteraction.ts` | `common/view/attachSkyCameraInteraction.ts` | D9: `sky` param narrowed to `{ advanceSiderealTime(hours): void }` (drops `onAddStarAt`/Shift-click) |
| `common/MotionsOfTheSunControlOptions.ts` | `common/RotatingSkyControlOptions.ts` | rename; exports renamed `MOTIONS_OF_THE_SUN_*` |
| `common/MotionsOfTheSunHotkeyData.ts` | `common/RotatingSkyHotkeyData.ts` | rename; removed star-specific keys (`ADD_STAR_AT_CENTER_KEYS`, `MOVE_STAR_KEYS`, `MOVE_GUIDE_STAR`) |

**Not copied from `RotatingSky` (D5/D6):** upstream `RotatingSky` modules (`Star`, `SkyModel`, `StarPatterns`, `EarthGlobeNode`, `FlatEarthMapNode`). Previously copied `RotatingSky` helpers (`skyMorph`, `ViewDirection`, `starGraphics`, `skyViewLayout`) were later removed during unused-code cleanup.

**Ported separately:** `common/EarthShoreData.ts` — upstream Flash `Globe.as` `_shoreData` coastline polygons; used by `WorldMapNode`, `GeocentricZodiacNode`, `OrbitViewNode`.

### From SolarSystemModels

| This repo (`src/`) | Donor file (SSM `src/`) | Adaptations |
|---|---|---|
| `common/ZodiacConstellationsData.ts` | `common/ZodiacConstellationsData.ts` | verbatim; namespace rename |

**Cherry-picked (not copied):** `lonToX` formula and sign order from upstream `SolarSystemModels` (`ptolemaic/view/PtolemaicZodiacStrip.ts` lines 1–90). The class itself was not copied because it couples to `PtolemaicModel`. (`ZodiacStripBackground`, originally copied from `SolarSystemModels`, was later removed during unused-code cleanup.)

**Strip constellation art:** `ZodiacSunStrip` projects `ECLIPTIC_CONSTELLATIONS` with the Flash configurations strip mapping (upstream `Zodiac Strip.as`: `x = −λ·W/2π`, `y = −β·W/2π` about the midline) — same NAAP data as the configs simulator starfield, without vendoring the bitmap or upstream `ConfigurationsZodiacStrip`.

**Not used (upstream `SolarSystemModels`):** `ConfigurationsZodiacStrip`, `ZodiacConstellationNode`. These hardcode `STAR_RADIUS = 235` and `LAT_SCALE = 120` magic radii designed for a Ptolemaic orbital layout. The optional Lambert sky mode uses the **Lambert azimuthal equal-area projection** from upstream `zodiacSimulator/ZodiacSkyView.as` (see `doc/model.md`). The default geocentric view uses Flash stick figures (`zodiac/model/ZodiacFlashConstellationsData.ts`) on `SkyProjection`.

### New files (no donor)

| File | Purpose |
|---|---|
| `common/SunEphemeris.ts` | Closed-form solar RA/dec/EoT/GMST from upstream CCNMTL `sun-motion-simulator/src/utils.js` (D1) |
| `common/model/TimeMaster.ts` | Port of upstream NAAP `siderealSolarTime/TimeMaster.as` |
| `common/calendar.ts` | Day-of-year → month and day |
| `common/view/createDateStringProperty.ts` | Localized date text, live over date and locale |
| `common/view/createDayOfYearSliderProperty.ts` | Day-of-year slider value for `TimeMaster` screens; keeps the time of day |
| `common/TimeModel.ts` | Template-owned play/pause + speed timer (`timer` owns `timeSpeedProperty`; configured via `TIME_SPEED_MULTIPLIERS` in `MotionsOfTheSunConstants.ts`) |
| `common/MotionsOfTheSunScreenIcons.ts` | Canvas-drawn home-screen / nav-bar icons for all three screens |
| `sun-paths/view/SunNode.ts` | Draggable Sun disc (D6 pattern inspired by upstream `RotatingSky` `SkyStarsNode`) |
| `sun-paths/view/AnalemmaNode.ts` | Figure-eight analemma overlay (with nearest-day lookup in `sun-paths/view/analemmaClosestDay.ts`) |
| `sun-paths/view/declinationCircleHourAngle.ts` | Nearest point on the Sun's daily path, for time-of-day Sun drags |
| `sun-paths/view/sunReadoutFormatters.ts` | Readout number formats |
| `sun-paths/view/attachDayTimeMirrors.ts` | Synchronizes calendar-day and time-of-day mirror Properties for Sun Paths controls |
| `sun-paths/view/ObserverFigureNode.ts` | Stick figure + shadow |
| `sun-paths/view/EclipticOnHorizonNode.ts` | Ecliptic + optional month labels |
| `sun-paths/view/SunDeclinationCircleNode.ts` | Sun's daily path small circle |
| `sidereal-solar-time/view/OrbitViewNode.ts` | Top-down orbit; draggable Earth (globe seen from above the North Pole + figure on its rim) |
| `sidereal-solar-time/view/orbitGeometry.ts` | Year fraction → point on the orbit diagram (Earth, ticks, labels) |
| `sidereal-solar-time/view/TimeJumpPanel.ts` | Four themed control sections with active-state highlighting |
| `sidereal-solar-time/view/AnalogClockNode.ts` | Draggable analog solar/sidereal clocks (Phase 7.1) |
| `sun-paths/view/CalendarStripNode.ts` | 12-month calendar strip with wrap-around drag (Phase 7.2) |
| `common/view/WorldMapNode.ts` | Flat equirectangular latitude picker (Phase 7.3; replaced stylized globe) |
| `sun-paths/view/SunClockNode.ts` | 24-hour clock with hour + minute hands (Flash Time Of Day Clock) |
| `sun-paths/view/CircleHoverBalloonNode.ts` | Roll-over balloons for celestial circles |
| `sun-paths/view/SkyBowlShadingNode.ts` | Flash altitude-linked day/night sky bowl |
| `sun-paths/view/HorizonShadeNode.ts` | Flash `horizonShade` ground darkening |
| `common/EarthShoreData.ts` | Flash coastline polygons for WorldMap / geocentric / orbit views |
| `common/view/ClockNode.ts`, `clockGeometry.ts` | Shared analog clock drawing |
| `common/MotionsOfTheSunButtonOptions.ts` | Flat button bundles |
| `preferences/*` | Default latitude query param, Preferences node |
| `common/view/CelestialPoleAxisNode.ts` | NCP/SCP axis stubs (from RS; Flash `ncpAxis`/`scpAxis`) |
| `zodiac/view/lambertProjection.ts` | Pure projection functions (verbatim from ZodiacSkyView.as) |
| `zodiac/view/ZodiacSkyNode.ts` | Optional Lambert sky: gradient + grid + equator + ecliptic + Sun |
| `zodiac/view/ZodiacConstellationsNode.ts` | Lambert-projected constellation polylines + labels |
| `zodiac/view/ZodiacSunStrip.ts` | Configurations-style strip: constellation starfield + Sun tick (D8; Flash lab lacked it) |
| `zodiac/model/geocentricZodiacMath.ts` | Ecliptic → equatorial vectors, calendar day and globe-spin helpers |
| `zodiac/model/ZodiacFlashConstellationsData.ts` | Stick-figure star polylines from ZodiacViewer.as |
| `zodiac/view/GeocentricZodiacNode.ts` | Lab geocentric Zodiac Explorer (`zodiac.swf` / zodiac016) |
| `zodiac/view/zodiacBandGraphics.ts` | ±24° ecliptic band day/night gradient masks + axis helpers |

---

## Per-screen node trees

### Screen 1 — Sun Paths

```
SunPathsScreenView (ScreenView)
  ├─ backgroundRect (Rectangle)
  ├─ SunPathsControlPanel (MotionsOfTheSunPanel) — three titled sub-panels:
  │    ├─ timeAndLocationPanel: latitude, WorldMapNode, day, calendar strip, time, SunClock
  │    ├─ animationControlsPanel: continuous vs step-by-day radio, loop-day checkbox
  │    └─ generalSettingsPanel: six display checkboxes + sun-drag mode radio (timeOfDay | dayOfYear)
  ├─ SunReadoutPanel (MotionsOfTheSunPanel)
  │    └─ 7 Text rows — altitude, azimuth, RA, dec, hour angle, sidereal time, EoT
  ├─ SunPathsSkyNode (Node)
  │    ├─ hitRect (Rectangle) — camera drag + keyboard target
  │    ├─ SkyBowlShadingNode — altitude-linked day/night bowl
  │    ├─ HorizonGroundNode
  │    ├─ HorizonShadeNode — Flash horizonShade
  │    ├─ HorizonDomeNode
  │    ├─ CelestialPoleAxisNode — NCP/SCP stubs
  │    ├─ CelestialEquatorOnHorizonNode
  │    ├─ HourCircleOnHorizonNode
  │    ├─ EclipticOnHorizonNode
  │    ├─ SunDeclinationCircleNode
  │    ├─ AnalemmaNode
  │    ├─ ObserverFigureNode
  │    ├─ SunNode (draggable; time-of-day or day-of-year mode)
  │    └─ CircleHoverBalloonNode
  ├─ TimeControlNode
  └─ ResetAllButton

pdomPlayAreaNode.pdomOrder  = [hitRect, sunNode]
pdomControlAreaNode.pdomOrder = [timeAndLocationPanel, animationControlsPanel, generalSettingsPanel,
                                  readoutPanel, timeControl, resetAllButton]
```

### Screen 2 — Sidereal & Solar Time

```
SiderealSolarTimeScreenView (ScreenView)
  ├─ backgroundRect (Rectangle)
  ├─ OrbitViewNode (Node, focusable)
  │    ├─ seasonLayer (orbit ticks + labels)
  │    ├─ orbitCircle (Circle)
  │    ├─ sunDisc (Circle)
  │    └─ earthGroup (globe + meridian + figure, draggable)
  ├─ dayOfYearPanel (VBox): label + dayOfYearSlider + TimeJumpPanel.seasonButtons
  ├─ TimeJumpPanel (Node)
  │    ├─ solarPanel / siderealPanel (AnalogClockNode ×2 inside jump panel)
  │    ├─ timeOfDaySection / seasonSection
  ├─ yearModeBox (VBox): SIMPLE/JULIAN year-length radio
  ├─ TimeControlNode
  └─ ResetAllButton

pdomPlayAreaNode.pdomOrder  = [orbitNode, solarClock, siderealClock]
pdomControlAreaNode.pdomOrder = [yearModeRadioGroup, dayOfYearSlider, ...jumpButtons(20),
                                  timeControl, resetAllButton]
```

### Screen 3 — Zodiac

```
ZodiacScreenView (ScreenView)
  ├─ backgroundRect (Rectangle)
  ├─ GeocentricZodiacNode — default when viewMode === "earthCentered" (lab zodiac.swf)
  ├─ ZodiacSkyNode (Node, clipped) — visible when viewMode === "sky"
  ├─ ZodiacConstellationsNode — visible when viewMode === "sky"
  ├─ ZodiacSunStrip (constellation starfield + sun tick; configs-sim style)
  ├─ rightColumn (VBox)
  │    ├─ viewModeRadioGroup (RectangularRadioButtonGroup: earthCentered | sky)
  │    ├─ time buttons (−2h/+2h/−6h/+6h/−1mo/+1mo)
  │    ├─ day-of-year slider + label + month-day readout
  │    ├─ constellationCheckbox / eclipticCheckbox / equatorCheckbox
  │    └─ latitudeNoteText (Lambert mode only)
  ├─ TimeControlNode
  └─ ResetAllButton

pdomPlayAreaNode.pdomOrder  = [GeocentricZodiacNode hit target, ZodiacSkyNode (a description only; it has no controls)]
pdomControlAreaNode.pdomOrder = [viewModeRadioGroup, time buttons ×6, slider, checkboxes ×3,
                                  timeControl, resetAllButton]
```

---

## Porting map (NAAP → screens)

| Screen | Lab SWF (published) | Flash identity | Port primary source |
|---|---|---|---|
| Sun Paths | `sunmotions.swf` | = `sunMotions068.swf` (decompile default `068-C` is a close sibling) | CCNMTL `sun-motion-simulator/` + Flash |
| Sidereal & Solar Time | `siderealSolarTime.swf` | = `flashdev2/siderealSolarTime/siderealSolarTime.swf` | AS3 in `flashdev2/siderealSolarTime/` |
| Zodiac | `zodiac.swf` | ZodiacViewer family (`zodiac016` / `zodiac017`); **not** `zodiacSimulator` | Decompiled ZodiacViewer + `GeocentricZodiacNode` |

Optional Zodiac mode: Lambert sky from `flashdev2/zodiacSimulator/` (`ZodiacSkyNode`).

---

## Key design decisions

These are fixed and must not be re-derived:

| # | Decision |
|---|---|
| D1 | All Sun Paths math uses CCNMTL/Flash closed forms; **day arg is Flash 0-based** (not CCNMTL 1-based Date DOY); npm `solar-calculator` is not used |
| D2 | One obliquity 23.44° for all three screens; zodiacSimulator's 23.5° normalized to it |
| D3 | Lambert sky constellation art = polylines from SSM `ZodiacConstellationsData.ts`. Geocentric view uses Flash stick figures from `ZodiacFlashConstellationsData.ts` |
| D4 | Animated jumps = cubic ease-in-out inside `step(dt)`; no Flash Timer/twixt |
| D5 | Sun Paths uses horizon-frame `SkyProjection` (not RS `CelestialSphereNode`/`SkyModel` or WebGL). Flash-faithful sky/horizon shade + NCP/SCP axes live in `SkyBowlShadingNode` / `HorizonShadeNode` / `CelestialPoleAxisNode`. Geocentric Zodiac reuses `SkyProjection` + camera drag |
| D6 | Draggable Sun: default `timeOfDay` mode on declination circle; optional `dayOfYear` drags along analemma |
| D7 | ~~Screen 2 exposes SIMPLE mode only~~ — **superseded:** Screen 2 now shows a SIMPLE/JULIAN year-length radio bound to `timeMaster.modeProperty`; the day-of-year slider hides in JULIAN mode (matches Flash). |
| D8 | Zodiac screen adds `ZodiacSunStrip` (configurations-sim starfield + Sun) even though Flash lacked it |
| D9 | `attachSkyCameraInteraction`'s `sky` param narrowed to `{ advanceSiderealTime(hours): void }` |

**Zodiac screen provenance (supersedes early plan D1 for Zodiac):** the lab embed is the **geocentric** ZodiacViewer (`zodiac.swf` ≈ `zodiac016`; decompile default `zodiac017` is the same family without the rotational axis). Default `viewModeProperty = "earthCentered"` → `GeocentricZodiacNode`. Optional `"sky"` → Lambert `zodiacSimulator` view.

---

## Timing, localization, and accessibility

- **Template-owned `TimeModel`:** `src/common/TimeModel.ts` matches `SceneryStackTemplate` and is configured through constructor options rather than forked. `TIME_SPEED_MULTIPLIERS` (`FAST` = 4×, `NORMAL` = 1×, `SLOW` = 0.25×) lives in `src/MotionsOfTheSunConstants.ts`. `SunPathsModel` and `SiderealSolarTimeModel` pass `timeSpeedMultipliers`, alias `timeSpeedProperty` to `timer.timeSpeedProperty` (their views pass `timer.timeSpeeds` to `TimeControlNode`), and read `timer.speedMultiplier` during `step(dt)`; `ZodiacModel` uses `TimeModel` for play/pause.
- **Typed zodiac keys:** `ZodiacModel` exports `SIGN_KEYS` (constellations, in the order the Sun meets them), and `ZodiacScreenView` / `ZodiacScreenSummaryContent` resolve localized zodiac names via typed zodiac keys rather than untyped string indexing.
- **Clock and time-control accessibility:** Each screen registers a `*ScreenSummaryContent` (live over model state) and `*KeyboardHelpContent` with explicit `pdomPlayAreaNode` / `pdomControlAreaNode` ordering. `SunClockNode` and `AnalogClockNode` give both the clock face and its focusable hour and minute hands localized `accessibleName`s wired from `SunPathsControlPanel` and `TimeJumpPanel`.

---

## Colour scheme

`src/MotionsOfTheSunColors.ts` defines `ProfileColorProperty` instances for "default" (dark) and "projector" (light) profiles. SceneryStack switches profiles automatically when the user toggles Projector Mode in Preferences. All colour references go through these properties — never hardcoded hex strings in view code. Zodiac band / axis colours: `zodiacBandDayColorProperty`, `zodiacBandNightColorProperty`, `earthAxisColorProperty`.

---

## Lab Zodiac Explorer findings (`zodiac.swf` / ZodiacViewer)

Sources: lab `astroUNL/naap/motion3/animations/zodiac.swf` (ZodiacViewer family); AIR/`flashdev2` ships `zodiac016.swf` (with rotational axis); decompile default `zodiac017` is the same scene without that axis. Ported as `GeocentricZodiacNode` (+ `geocentricZodiacMath.ts`, `zodiacBandGraphics.ts`).

### Scene layout

- **Geocentric celestial sphere**: diameter `initZodiacSize = 600` px; drag camera, `maxViewerAltitude = 50°`, default `theta = 206°`, `phi = 30°`.
- **Earth at center**: globe scaled from `initEarthDiskSize = 35`.
- **Sun on the ecliptic rim**: opposite Earth on Flash's ecliptic/horizon plane (lat 66.5° + LST 18h so NEP is at zenith).
- **Zodiac band**: ±24° ecliptic-latitude band with day/night linear gradient (`#aecdff` / `#474747`, ~60% opacity); terminator ±15°.
- **Rotational axis** (`zodiac016`): NCP–SCP through Earth, extent 1.5× Earth radius, `#ef5050`; front solid / back dashed.
- **Constellations**: 12 Flash stick figures + labels; front/back depth split. Pure sphere (no horizon mask).

### Math (`setDayOfYear` → `updateGlobe`)

```
az = -0.9863013698630136 * (dayOfYear + 10.8);   // −360/365 °/day; Flash DOY Jan 1 = 0
globe.setPosition({az: az, alt: 0, r: 0.001});
sunDisk.setPosition({az: az + 180, alt: 0, r: 0.9999});
siderealDay = dayOfYear * 1.0027397260273974;
globe.setRotationAngle((siderealDay % 1) * 360);
```

In Flash the Sun's ecliptic longitude is `λ_deg = −earthAz − 90`, whose phase is about 2° from the equinox. The port places the Sun at `ZodiacModel.sunLongitudeRadProperty` instead, so the sphere agrees with the zodiac strip and the date. Obliquity normalized to 23.44° (D2).

### vs. `zodiacSimulator` (optional Lambert sky)

| | **ZodiacViewer / lab `zodiac.swf`** | **`zodiacSimulator`** |
|---|---|---|
| Viewpoint | Geocentric; Earth at sphere center | Observer on Earth (lat 41°N) |
| Projection | 3D celestial sphere (`SkyProjection`) | Lambert azimuthal equal-area |
| Horizon | None | Masked; twilight sky gradient |
| Sun position | Flash: calendar DOY via az → λ; port: `solarDaysSinceVE` → λ | From `solarDaysSinceVE` → λ |
| Port node | `GeocentricZodiacNode` (default) | `ZodiacSkyNode` (optional mode) |

### Horizon-frame handedness

The horizon frame (+X north, +Y east, +Z zenith) is **left-handed**, and `SkyProjection`'s camera is
a pure rotation, so a projection that draws horizon-frame vectors must pass
`frameMatrix: HORIZON_FRAME_MATRIX` (negates Y) — as `SunPathsSkyNode` does. Without it the Sun Paths
dome is a mirror image. `tests/HorizonHandedness.test.ts` guards this (same fix as RotatingSky).

---

## Testing

- `npm test` (Vitest, `--expose-gc`): unit suites covering `SunEphemeris`, `SunPathsModel`,
  `SiderealSolarTimeModel`, `TimeMaster`, `ZodiacModel`, `TimeModel`, `SkyCoordinates`,
  `skyGraphics`, `HorizonHandedness`, `analemmaClosestDay`, `attachDayTimeMirrors`,
  `geocentricZodiacMath`, `zodiacBandGraphics`, `lambertProjection`, `calendarText`, `dayOfYearSlider`,
  `viewGeometry` (orbit labels, Sun visibility and dragging), and WeakRef/GC disposal on
  `SkyProjection` and `TimeModel` (`tests/memory-leak.test.ts`).
- `npx playwright test tests/browser`: Sun drag, world-map and clock clicks, and a live language change in Chromium.

---

## Known gaps

- Screen-lifetime view nodes link to external Properties without individual `dispose()` teardown
  (`tests/memory-leak.test.ts` currently covers `SkyProjection` and `TimeModel`).
- Projector-mode visual QA pass for analog clocks, calendar strip and hover balloons.
