const clamp01 = value => Math.max(0, Math.min(1, value));
const ramp = (low, high, value) => {
  const t = clamp01((value - low) / (high - low));
  return t * t * (3 - 2 * t);
};
const triangle = phase => 1 - Math.abs((phase - Math.floor(phase)) * 2 - 1);

/**
 * Erosion only, in the positive-solid field's units. Pass the original,
 * unweathered sampler (including any floor override), never this wrapper.
 * The band and cuts are measured in world meters, not raw field units.
 * An optional conservative gradient bound lets callers skip distant samples
 * before evaluating neighbors; omit it when no such bound is available.
 * A reusable seventh argument [gx, gy, gz, length?] may provide the unweathered
 * gradient only where the caller knows which field branch controls the surface.
 */
export function weatherRockDensity(x, y, z, value, sample, gradientBound = Infinity, gradient) {
  if (Math.abs(value) >= 6 * gradientBound) return value;
  let gx, gy, gz;
  if (gradient) {
    gx = gradient[0]; gy = gradient[1]; gz = gradient[2];
  } else {
    const h = .75, scale = 1 / (2 * h);
    gx = (sample(x + h, y, z) - sample(x - h, y, z)) * scale;
    gy = (sample(x, y + h, z) - sample(x, y - h, z)) * scale;
    gz = (sample(x, y, z + h) - sample(x, y, z - h)) * scale;
  }
  if (gx * gx + gz * gz <= gy * gy * (1 / (.83 * .83) - 1)) return value;
  const length = gradient?.[3] ?? Math.hypot(gx, gy, gz);
  if (length < 1e-8) return value;
  const band = 1 - ramp(2.6, 6, Math.abs(value) / length);
  if (!band) return value;
  const steep = 1 - ramp(.5, .83, Math.abs(gy) / length);
  if (!steep) return value;

  // An inward probe suppresses cuts through thin shells and unsupported fins.
  const reach = 4.5 / length;
  const backing = sample(x + gx * reach, y + gy * reach, z + gz * reach);
  const support = ramp(1.2, 3.8, backing / length);
  if (!support) return value;
  const warp = Math.sin(x * .037 + z * .051) * .85
    + Math.sin(z * .083 - y * .025) * .38;
  const u = x * .81 + z * .59, v = z * .81 - x * .59;
  const fault = triangle(u / 17 + y * .018 + warp * .12);
  const bed = triangle((y + u * .085 - v * .045 + warp) / 8.5);
  const ledge = ramp(.16, .69, bed);
  const joint = 1 - ramp(.04, .29, fault);
  const crossJoint = 1 - ramp(.025, .24, triangle(v / 23 - y * .027 + fault * .23));
  const gully = (1 - ramp(.07, .42, triangle(u / 31 + v * .018 + warp * .08)))
    * ramp(.12, .8, bed);
  const cut = Math.min(2.4, .12 + ledge * 1.15 + joint * .85 + crossJoint * .65 + gully * .8);
  // Sample a bounded world-space offset, rather than assuming linear density:
  // even a sharply curved heightfield cannot lose rock farther than this cut.
  const offset = cut * band * steep * support / length;
  return Math.min(value, sample(x - gx * offset, y - gy * offset, z - gz * offset));
}
