/**
 * ZodiacSkyNode.ts
 *
 * Lambert azimuthal equal-area sky view for the Zodiac screen. Renders:
 *  - Sky gradient (night ↔ day interpolated by twilightIntensity)
 *  - Ground gradient below the horizon polygon
 *  - Az/Alt grid (24 semi-meridians, 5 altitude parallels) — static in horizon frame
 *  - Celestial equator (dynamic; depends on siderealTimeRad)
 *  - Ecliptic (dynamic; depends on siderealTimeRad)
 *  - Sun disc at (sunRa, sunDec) projected via lambertProjection
 *  - S / E / W direction labels at fixed horizon positions
 *  - Optional "Ecliptic" and "Celestial Equator" labels near those curves
 *
 * Coordinate note: the projection origin is at (width/2, viewOffset(width)) within
 * the clipped rectangle. All lambertProjection.ts functions return (x, y) relative
 * to that origin. We translate children by (width/2, viewOffset(width)) so the
 * origin maps to the correct screen position.
 *
 * Source: ../Baseline/Astronomy/flash-animations/flashdev2/zodiacSimulator/ZodiacSkyView.as
 *   lines 324–593 (drawing routines) and 638–686 (sun/twilight).
 */

import { DerivedProperty, Multilink, PatternStringProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { roundSymmetric } from "scenerystack/dot";
import { Shape } from "scenerystack/kite";
import { Circle, Color, LinearGradient, Node, Path, Rectangle, Text } from "scenerystack/scenery";
import { PhetFont } from "scenerystack/scenery-phet";
import { radToDeg } from "../../common/SkyCoordinates.js";
import { StringManager } from "../../i18n/StringManager.js";
import MotionsOfTheSunColors from "../../MotionsOfTheSunColors.js";
import type { ZodiacModel } from "../model/ZodiacModel.js";
import {
  getAltitudeFromCelestial,
  projectCelestial,
  projectHorizon,
  viewHeight,
  viewOffset,
  ySouth,
} from "./lambertProjection.js";

// ── Drawing constants from ZodiacSkyView.as ──────────────────────────────────

const OBLIQUITY_RAD: number = 23.44 * (Math.PI / 180);
const SIN_OBLIQUITY: number = Math.sin(OBLIQUITY_RAD);
const COS_OBLIQUITY: number = Math.cos(OBLIQUITY_RAD);

const GRID_ALPHA_NORMAL: number = 0.09;
const EQUATOR_ALPHA: number = 0.5;
const ECLIPTIC_ALPHA: number = 0.5;
const ECLIPTIC_THICKNESS: number = 2;
const EQUATOR_THICKNESS: number = 2;
const GRID_THICKNESS: number = 1;

// ── Color helpers ─────────────────────────────────────────────────────────────

/**
 * Interpolate between two colors by twilight factor u ∈ [0,1].
 * Transcribed from ZodiacSkyView.getInterpolatedColor. Returns a Color so it can
 * feed LinearGradient.addColorStop directly (and keeps hex out of view code).
 */
function interpolateColor(c0: string | Color, c1: string | Color, u: number): Color {
  const a = Color.toColor(c0);
  const b = Color.toColor(c1);
  return new Color(
    roundSymmetric(a.r + u * (b.r - a.r)),
    roundSymmetric(a.g + u * (b.g - a.g)),
    roundSymmetric(a.b + u * (b.b - a.b)),
  );
}

// Faint horizon outline alpha (drawn over the sky/ground separator).
const HORIZON_OUTLINE_OPACITY: number = 0.15;

/** Minimum gap between a horizon cardinal label and the bottom of the sky panel. */
const CARDINAL_LABEL_BOTTOM_INSET = 3;

export class ZodiacSkyNode extends Node {
  /** x offset of projection origin from left edge of clip area. */
  public readonly originX: number;
  /** y offset of projection origin from top edge of clip area. */
  public readonly originY: number;

  // ── Layers (z-order bottom to top) ─────────────────────────────────────────
  private readonly skyRect: Rectangle;
  private readonly groundRect: Rectangle;
  private readonly gridPath: Path;
  private readonly equatorPath: Path;
  private readonly eclipticPath: Path;
  private readonly horizonPath: Path;
  private readonly sunDisc: Circle;
  private readonly eclipticLabel: Text;
  private readonly celestialEquatorLabel: Text;
  private readonly directionLabels: Node;

  public constructor(model: ZodiacModel, widthPx: number) {
    super();

    // The view has no controls of its own, so describe it to screen readers in words.
    this.accessibleParagraph = new PatternStringProperty(
      StringManager.getInstance().getZodiacA11yStrings().skyViewDescriptionStringProperty,
      { altitude: new DerivedProperty([model.sunAltitudeRadProperty], radToDeg) },
      { decimalPlaces: 0 },
    );

    const W = widthPx;
    const H = viewHeight(W);
    const offset = viewOffset(W);

    this.originX = W / 2;
    this.originY = offset;

    // ── Clip area ───────────────────────────────────────────────────────────
    this.clipArea = Shape.rectangle(0, 0, W, H);

    // ── Sky gradient background ─────────────────────────────────────────────
    this.skyRect = new Rectangle(0, 0, W, H, { pickable: false });
    this.addChild(this.skyRect);

    // ── Ground gradient (below ySouth) ──────────────────────────────────────
    const yS = ySouth(W);
    const groundY = this.originY + yS; // canvas y of south horizon
    const groundH = H - groundY;
    this.groundRect = new Rectangle(0, groundY, W, Math.max(0, groundH), { pickable: false });
    this.addChild(this.groundRect);

    // ── Static horizon outline for visual separation ────────────────────────
    this.horizonPath = new Path(this._buildHorizonShape(W, yS), {
      fill: "rgba(0,0,0,0)",
      stroke: MotionsOfTheSunColors.zodiacGridColorProperty,
      lineWidth: 1,
      opacity: HORIZON_OUTLINE_OPACITY,
      pickable: false,
    });
    this.addChild(this.horizonPath);

    // ── Grid (static in horizon frame — drawn once) ─────────────────────────
    this.gridPath = new Path(this._buildGridShape(W, offset), {
      stroke: MotionsOfTheSunColors.zodiacGridColorProperty,
      lineWidth: GRID_THICKNESS,
      opacity: GRID_ALPHA_NORMAL,
      pickable: false,
    });
    this.addChild(this.gridPath);

    // ── Celestial equator (dynamic) ─────────────────────────────────────────
    this.equatorPath = new Path(null, {
      stroke: MotionsOfTheSunColors.zodiacCelestialEquatorColorProperty,
      lineWidth: EQUATOR_THICKNESS,
      opacity: EQUATOR_ALPHA,
      pickable: false,
    });
    this.addChild(this.equatorPath);

    // ── Ecliptic (dynamic) ──────────────────────────────────────────────────
    this.eclipticPath = new Path(null, {
      stroke: MotionsOfTheSunColors.zodiacEclipticColorProperty,
      lineWidth: ECLIPTIC_THICKNESS,
      opacity: ECLIPTIC_ALPHA,
      pickable: false,
    });
    this.addChild(this.eclipticPath);

    // ── Sun disc ─────────────────────────────────────────────────────────────
    this.sunDisc = new Circle(10, {
      fill: MotionsOfTheSunColors.sunColorProperty,
      pickable: false,
    });
    this.addChild(this.sunDisc);

    // ── Optional curve labels ────────────────────────────────────────────────
    const strings = StringManager.getInstance().getZodiacScreenStrings();
    this.eclipticLabel = new Text(strings.eclipticLabelStringProperty, {
      font: new PhetFont({ size: 11, style: "italic" }),
      fill: MotionsOfTheSunColors.zodiacEclipticColorProperty,
      pickable: false,
    });
    this.celestialEquatorLabel = new Text(strings.celestialEquatorLabelStringProperty, {
      font: new PhetFont({ size: 11, style: "italic" }),
      fill: MotionsOfTheSunColors.zodiacCelestialEquatorColorProperty,
      pickable: false,
    });
    this.addChild(this.eclipticLabel);
    this.addChild(this.celestialEquatorLabel);

    // ── S / E / W direction labels ───────────────────────────────────────────
    this.directionLabels = this._buildDirectionLabels(W, offset);
    this.addChild(this.directionLabels);

    // ── Reactivity: update on model changes ─────────────────────────────────
    model.twilightIntensityProperty.link((intensity) => {
      this._updateSky(W, H, intensity);
      this._updateGround(W, groundY, Math.max(0, groundH), intensity);
    });

    Multilink.multilink(
      [model.siderealTimeRadProperty, model.sunLongitudeRadProperty, model.sunRaRadProperty, model.sunDecRadProperty],
      (lst, _sunLon, sunRa, sunDec) => {
        this._updateEquator(W, offset, lst);
        this._updateEcliptic(W, offset, lst);
        this._updateSun(W, offset, sunRa, sunDec, lst);
        this._updateCurveLabels(W, offset, lst);
      },
    );

    // Bind label visibility to model toggle properties
    model.eclipticLabelVisibleProperty.link((v) => {
      this.eclipticLabel.visible = v;
    });
    model.celestialEquatorLabelVisibleProperty.link((v) => {
      this.celestialEquatorLabel.visible = v;
    });
  }

  // ── Private drawing helpers ────────────────────────────────────────────────

  /** Build the static horizon outline shape in canvas coords. */
  private _buildHorizonShape(W: number, _yS: number): Shape {
    const shape = new Shape();
    const N = 128;
    let first = true;
    for (let i = 0; i <= N; i++) {
      const az = (i / N) * 2 * Math.PI;
      const pt = projectHorizon(az, 0, W);
      if (!pt) {
        continue;
      }
      const cx = this.originX + pt.x;
      const cy = this.originY + pt.y;
      if (first) {
        shape.moveTo(cx, cy);
        first = false;
      } else {
        shape.lineTo(cx, cy);
      }
    }
    shape.close();
    return shape;
  }

  /** Build the static az/alt grid shape in canvas coords. */
  private _buildGridShape(W: number, offset: number): Shape {
    const shape = new Shape();
    const N_MERIDIANS = 24;
    const N_AZ_SAMPLES = 128;
    const N_PARALLELS = 5;
    const N_ALT_SAMPLES = 128;

    // ── Azimuth semi-meridians (alt = −π/2 → π/2) ────────────────────────
    for (let i = 0; i < N_MERIDIANS; i++) {
      const az = (i / N_MERIDIANS) * 2 * Math.PI;
      // Central meridian (i === N_MERIDIANS/2) would ideally be drawn at a higher
      // opacity (GRID_ALPHA_CENTRAL), but since all meridians share one Path, we use
      // a single alpha (GRID_ALPHA_NORMAL) for simplicity.
      let first = true;
      for (let j = 0; j <= N_AZ_SAMPLES; j++) {
        const alt = -Math.PI / 2 + (j / N_AZ_SAMPLES) * Math.PI;
        const pt = projectHorizon(az, alt, W);
        if (!pt) {
          first = true;
          continue;
        }
        const cx = this.originX + pt.x;
        const cy = offset + pt.y;
        if (first) {
          shape.moveTo(cx, cy);
          first = false;
        } else {
          shape.lineTo(cx, cy);
        }
      }
    }

    // ── Altitude parallels (az = 0 → 2π) ─────────────────────────────────
    const altStep = Math.PI / (N_PARALLELS + 1); // 5 parallels between 0 and 90°
    for (let i = 1; i <= N_PARALLELS; i++) {
      const alt = i * altStep; // positive altitudes only (above horizon)
      let first = true;
      for (let j = 0; j <= N_ALT_SAMPLES; j++) {
        const az = (j / N_ALT_SAMPLES) * 2 * Math.PI;
        const pt = projectHorizon(az, alt, W);
        if (!pt) {
          first = true;
          continue;
        }
        const cx = this.originX + pt.x;
        const cy = offset + pt.y;
        if (first) {
          shape.moveTo(cx, cy);
          first = false;
        } else {
          shape.lineTo(cx, cy);
        }
      }
    }

    return shape;
  }

  private _updateSky(_W: number, H: number, u: number): void {
    const topColor = interpolateColor(
      MotionsOfTheSunColors.zodiacSkyNightTopColorProperty.value,
      MotionsOfTheSunColors.zodiacSkyDayTopColorProperty.value,
      u,
    );
    const bottomColor = interpolateColor(
      MotionsOfTheSunColors.zodiacSkyNightBottomColorProperty.value,
      MotionsOfTheSunColors.zodiacSkyDayBottomColorProperty.value,
      u,
    );
    this.skyRect.fill = new LinearGradient(0, 0, 0, H).addColorStop(0, topColor).addColorStop(1, bottomColor);
  }

  private _updateGround(_W: number, groundY: number, groundH: number, u: number): void {
    if (groundH <= 0) {
      return;
    }
    const topColor = interpolateColor(
      MotionsOfTheSunColors.zodiacHorizonNightTopColorProperty.value,
      MotionsOfTheSunColors.zodiacHorizonDayTopColorProperty.value,
      u,
    );
    const bottomColor = interpolateColor(
      MotionsOfTheSunColors.zodiacHorizonNightBottomColorProperty.value,
      MotionsOfTheSunColors.zodiacHorizonDayBottomColorProperty.value,
      u,
    );
    this.groundRect.fill = new LinearGradient(0, groundY, 0, groundY + groundH)
      .addColorStop(0, topColor)
      .addColorStop(1, bottomColor);
  }

  private _updateEquator(W: number, offset: number, lst: number): void {
    const shape = new Shape();
    const N = 200;
    let first = true;
    for (let i = 0; i <= N; i++) {
      const ra = (i / N) * 2 * Math.PI;
      const pt = projectCelestial(ra, 0, lst, W);
      if (!pt) {
        first = true;
        continue;
      }
      const cx = this.originX + pt.x;
      const cy = offset + pt.y;
      if (first) {
        shape.moveTo(cx, cy);
        first = false;
      } else {
        shape.lineTo(cx, cy);
      }
    }
    this.equatorPath.shape = shape;
  }

  private _updateEcliptic(W: number, offset: number, lst: number): void {
    const shape = new Shape();
    const N = 200;
    let first = true;
    for (let i = 0; i <= N; i++) {
      const lon = (i / N) * 2 * Math.PI;
      const sl = Math.sin(lon);
      const cl = Math.cos(lon);
      const dec = Math.asin(sl * SIN_OBLIQUITY);
      const ra = Math.atan2(sl * COS_OBLIQUITY, cl);
      const pt = projectCelestial(ra, dec, lst, W);
      if (!pt) {
        first = true;
        continue;
      }
      const cx = this.originX + pt.x;
      const cy = offset + pt.y;
      if (first) {
        shape.moveTo(cx, cy);
        first = false;
      } else {
        shape.lineTo(cx, cy);
      }
    }
    this.eclipticPath.shape = shape;
  }

  private _updateSun(W: number, offset: number, sunRa: number, sunDec: number, lst: number): void {
    const pt = projectCelestial(sunRa, sunDec, lst, W);
    if (pt) {
      this.sunDisc.visible = true;
      this.sunDisc.centerX = this.originX + pt.x;
      this.sunDisc.centerY = offset + pt.y;
    } else {
      this.sunDisc.visible = false;
    }
  }

  private _updateCurveLabels(W: number, offset: number, lst: number): void {
    // Celestial equator label: near ra = lst - 0.6, dec ≈ 0.04
    const eqRa = lst - 0.6;
    const eqPt = projectCelestial(eqRa, 0.04, lst, W);
    if (eqPt && this.eclipticLabel.visible === false) {
      // don't bother updating if not visible
    }
    if (eqPt) {
      this.celestialEquatorLabel.x = this.originX + eqPt.x;
      this.celestialEquatorLabel.y = offset + eqPt.y;
    }

    // Ecliptic label: near ra = lst + 0.6, dec ≈ 0.06 + sin(ecliptic inclination) approx
    const eclRa = lst + 0.6;
    const eclDec = 0.06 + ((23.5 * Math.PI) / 180) * Math.sin(lst + 0.6);
    const eclPt = projectCelestial(eclRa, eclDec, lst, W);
    if (eclPt) {
      this.eclipticLabel.x = this.originX + eclPt.x;
      this.eclipticLabel.y = offset + eclPt.y;
    }
  }

  /** Build the S / E / W direction labels at fixed horizon positions. */
  private _buildDirectionLabels(W: number, offset: number): Node {
    const container = new Node({ pickable: false });
    const font = new PhetFont({ size: 13, weight: "bold" });

    const strings = StringManager.getInstance().getZodiacScreenStrings();

    const addLabel = (text: TReadOnlyProperty<string>, az: number, altExtraY: number): void => {
      const alt = 5 * (Math.PI / 180); // 5° above horizon
      const pt = projectHorizon(az, alt, W);
      if (!pt) {
        return;
      }
      const label = new Text(text, {
        font,
        fill: MotionsOfTheSunColors.cardinalLabelColorProperty,
      });
      // Re-center when the locale changes the label width.
      label.localBoundsProperty.link(() => {
        label.centerX = this.originX + pt.x;
        label.centerY = offset + pt.y + altExtraY;
        // Keep the nudged label inside the clipped panel (E/W were cut off at the bottom edge).
        const panelBottom = this.clipArea?.bounds.maxY ?? Number.POSITIVE_INFINITY;
        label.bottom = Math.min(label.bottom, panelBottom - CARDINAL_LABEL_BOTTOM_INSET);
      });
      container.addChild(label);
    };

    addLabel(strings.southStringProperty, Math.PI, 30); // south horizon, nudged down like Flash
    addLabel(strings.eastStringProperty, Math.PI / 2, 40); // east horizon, nudged down
    addLabel(strings.westStringProperty, (3 * Math.PI) / 2, 40); // west horizon, nudged down

    return container;
  }

  /**
   * Sun altitude at the projection's fixed latitude (41° N), computed from
   * the Flash formula for determining visibility/twilight.
   */
  public getSunAltitude(sunRa: number, sunDec: number, lst: number): number {
    return getAltitudeFromCelestial(sunRa, sunDec, lst);
  }
}
