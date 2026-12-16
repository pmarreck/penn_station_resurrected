// Solar position from the NOAA spreadsheet algorithm (Meeus, Astronomical
// Algorithms). Accurate to a small fraction of a degree for any date in the
// station's lifetime or ours, which is far finer than a visitor can see.

export const STATION_LATITUDE = 40.7506;   // Seventh Avenue at 32nd Street
export const STATION_LONGITUDE = -73.9935;

// The Manhattan street grid is rotated clockwise from true north. "Uptown"
// along the avenues points about 29 degrees east of true north (Commissioners'
// Plan of 1811). The model's +z axis is uptown and +x is toward Eighth Avenue.
export const GRID_ROTATION_DEG = 28.9;

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

export function solarPosition(date, lat = STATION_LATITUDE, lon = STATION_LONGITUDE) {
  const ms = date.getTime();
  const jd = ms / 86400000 + 2440587.5;
  const T = (jd - 2451545.0) / 36525;
  const L0 = (((280.46646 + T * (36000.76983 + T * 0.0003032)) % 360) + 360) % 360;
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const Mr = M * RAD;
  const C =
    Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T)) +
    Math.sin(2 * Mr) * (0.019993 - 0.000101 * T) +
    Math.sin(3 * Mr) * 0.000289;
  const trueLong = L0 + C;
  const omega = 125.04 - 1934.136 * T;
  const lambda = trueLong - 0.00569 - 0.00478 * Math.sin(omega * RAD);
  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(omega * RAD);
  const decl = Math.asin(Math.sin(eps * RAD) * Math.sin(lambda * RAD));

  const y = Math.tan((eps / 2) * RAD) ** 2;
  const L0r = L0 * RAD;
  const eqTime =
    4 * DEG *
    (y * Math.sin(2 * L0r) -
      2 * e * Math.sin(Mr) +
      4 * e * y * Math.sin(Mr) * Math.cos(2 * L0r) -
      0.5 * y * y * Math.sin(4 * L0r) -
      1.25 * e * e * Math.sin(2 * Mr));

  const dayMs = ((ms % 86400000) + 86400000) % 86400000;
  const minutesUtc = dayMs / 60000;
  const trueSolar = (((minutesUtc + eqTime + 4 * lon) % 1440) + 1440) % 1440;
  const hourAngle = trueSolar / 4 < 0 ? trueSolar / 4 + 180 : trueSolar / 4 - 180;

  const latR = lat * RAD;
  const haR = hourAngle * RAD;
  const cosZen = Math.min(1, Math.max(-1,
    Math.sin(latR) * Math.sin(decl) + Math.cos(latR) * Math.cos(decl) * Math.cos(haR)));
  const zenith = Math.acos(cosZen);
  let azimuth;
  const denom = Math.cos(latR) * Math.sin(zenith);
  if (Math.abs(denom) < 1e-9) {
    azimuth = 180;
  } else {
    const a = Math.acos(Math.min(1, Math.max(-1, (Math.sin(latR) * Math.cos(zenith) - Math.sin(decl)) / denom))) * DEG;
    azimuth = hourAngle > 0 ? (a + 180) % 360 : (540 - a) % 360;
  }
  const elevation = 90 - zenith * DEG;
  return {
    elevation,          // degrees above the horizon, geometric (no refraction)
    azimuth,            // degrees clockwise from true north
    declination: decl * DEG,
    equationOfTime: eqTime,
  };
}

// Unit vector toward a body at the given true azimuth and elevation, in model
// axes (x toward Eighth Avenue, y up, z uptown).
export function directionToModel(azimuthDeg, elevationDeg) {
  const rel = (azimuthDeg - GRID_ROTATION_DEG) * RAD;
  const el = elevationDeg * RAD;
  const horiz = Math.cos(el);
  return {
    x: -Math.sin(rel) * horiz,  // street-grid east is -x
    y: Math.sin(el),
    z: Math.cos(rel) * horiz,
  };
}
