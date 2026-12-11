export function headingFromDirection(x, z) {
  return ((Math.atan2(x, -z) * 180 / Math.PI) % 360 + 360) % 360;
}

export function relativeBearing(bearing, heading) {
  return ((bearing - heading + 180) % 360 + 360) % 360 - 180;
}

export function chartProjection(width, height) {
  const scale = Math.min((width - 70) / 960, (height - 70) / 730);
  return {
    point: (x, z) => [width / 2 + x * scale, 35 + (z + 480) * scale],
    coordinates(px, py) {
      const x = (px - width / 2) / scale, z = (py - 35) / scale - 480;
      if (x < -480 - 1e-6 || x > 480 + 1e-6 || z < -480 - 1e-6 || z > 250 + 1e-6) return null;
      return [Math.max(-480, Math.min(480, x)), Math.max(-480, Math.min(250, z))];
    },
  };
}
