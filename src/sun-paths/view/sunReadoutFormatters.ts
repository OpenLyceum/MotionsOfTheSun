/**
 * sunReadoutFormatters.ts
 *
 * Number → text helpers for the Sun Paths readouts. Values are rounded to the
 * displayed precision before they are split or wrapped, so a readout never shows
 * "3:60" or "360.0°".
 */

import { roundSymmetric, toFixed } from "scenerystack/dot";

export const formatDeg = (deg: number, decimals = 1): string => {
  const sign = deg < 0 ? "−" : "";
  return `${sign}${toFixed(Math.abs(deg), decimals)}°`;
};

/** Azimuth rounded to a tenth of a degree, in [0, 360). */
export const roundAzimuthDeg = (deg: number): number => (roundSymmetric(deg * 10) % 3600) / 10;

export const formatAzimuth = (deg: number): string => `${toFixed(roundAzimuthDeg(deg), 1)}°`;

export const formatRa = (hours: number): string => {
  const normalized = ((hours % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const m = Math.floor((normalized - h) * 60);
  return `${h}h ${m.toString().padStart(2, "0")}m`;
};

export const formatHoursMinutesSigned = (hours: number): string => {
  const sign = hours < 0 ? "−" : "+";
  const absH = Math.abs(hours);
  const h = Math.floor(absH);
  const m = Math.floor((absH - h) * 60);
  return `${sign}${h}h ${m.toString().padStart(2, "0")}m`;
};

export const formatSiderealTime = (hours: number): string => {
  const normalized = ((hours % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const m = Math.floor((normalized - h) * 60);
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
};

/** Equation of time as a signed "m:ss". */
export const formatEoT = (minutes: number): string => {
  const totalSeconds = roundSymmetric(Math.abs(minutes) * 60);
  const sign = minutes < 0 && totalSeconds > 0 ? "−" : "+";
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${sign}${m}:${s.toString().padStart(2, "0")}`;
};
