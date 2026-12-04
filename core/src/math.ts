/**
 * Mathematical, astronomical, calendar and unit constants.
 * These are not commercial assumptions. Business figures live in assumptions.json.
 *
 * Daylight shape uses Cooper's declination approximation
 * (declination = 23.45° × sin(2π × (284 + n) / 365)).
 * It only shapes a typical day. It does not change the PVGIS total.
 */

export const ZERO = 0;
export const ONE = 1;
export const TWO = 2;
export const NEG_ONE = -1;
export const PI = Math.PI;
export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;
export const HALF_TURN_DEG = 180;
export const FULL_TURN_DEG = 360;
export const RIGHT_ANGLE_DEG = 90;
export const EARTH_RADIUS_WGS84_M = 6378137;
export const HOURS_PER_DAY = 24;
export const MONTHS_PER_YEAR = 12;
export const DAYS_PER_WEEK = 7;
export const PERCENT = 100;
export const MM_PER_M = 1000;
export const W_PER_KW = 1000;
export const MIN_VERTEX_COUNT = 3;
export const COOPER_DECLINATION_DEG = 23.45;
export const COOPER_DAY_OFFSET = 284;
export const DAYS_IN_YEAR_NON_LEAP = 365;
export const DAYS_IN_MONTH_NON_LEAP = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;
export const MONTH_INDEX_JUNE = 5;
export const MONTH_INDEX_DECEMBER = 11;
export const SOLAR_NOON_HOUR = 12;
export const EPSILON = 1e-6;
export const BOUNDARY_EPS_M = 1e-3;
export const MAX_TRIM_STEPS = 100000;
export const CELL_HEIGHT_INDEX = 3;
