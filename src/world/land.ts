import * as T from "three";
import { config as c } from "./config";
const guides = new T.CatmullRomCurve3(
  c.points.map((a) => new T.Vector3(...a)),
  true,
);
// Smooth the control polygon twice to limit curvature spikes at hairpins.
guides.arcLengthDivisions = 4096;
let samples = guides.getSpacedPoints(320).slice(0, -1);
for (let pass = 0; pass < 2; pass++)
  samples = samples.map((_, i) => {
    const center = new T.Vector3();
    for (let j = -3; j <= 3; j++) center.add(samples[(i + j + 320) % 320]);
    return center.divideScalar(7);
  });
export const route = new T.CatmullRomCurve3(samples, true);
route.arcLengthDivisions = 4096;
export const length = route.getLength();
const N = c.roadSamples;
export const path = route.getSpacedPoints(N).map((p, i) => {
  const dir = route.getTangentAt(i / N);
  const side = new T.Vector3(-dir.z, 0, dir.x).normalize();
  return {
    p,
    dir,
    side,
    at: (offset: number, h = 0) =>
      p
        .clone()
        .addScaledVector(side, offset)
        .add(new T.Vector3(0, h, 0)),
  };
});
// Spatial buckets bound the nearest-road search used to grade the terrain.
const buckets = new Map<number, number[]>();
const key = (x: number, z: number) =>
  Math.floor(x / 32) * 4096 + Math.floor(z / 32);
path.forEach(({ p }, i) => {
  for (let dx = -96; dx <= 96; dx += 32)
    for (let dz = -96; dz <= 96; dz += 32) {
      const k = key(p.x + dx, p.z + dz);
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k)!.push(i);
    }
});
export function nearest(x: number, z: number) {
  let d = 1e9,
    index = 0;
  for (const i of buckets.get(key(x, z)) ?? []) {
    const p = path[i].p,
      q = (x - p.x) ** 2 + (z - p.z) ** 2;
    if (q < d) {
      d = q;
      index = i;
    }
  }
  const { p, dir } = path[index];
  return {
    distance: Math.sqrt(d),
    y: p.y + dir.y * ((x - p.x) * dir.x + (z - p.z) * dir.z),
    index,
  };
}
export function stream(z: number) {
  return 17 * Math.sin((z * Math.PI) / 150) * Math.sin((z * Math.PI) / 300);
}
export function level(z: number) {
  return 30 - c.drop * c.falls.filter((f) => z >= f).length;
}
export const smooth = T.MathUtils.smoothstep;
export function ground(x: number, z: number, near = nearest(x, z)) {
  const bank = Math.abs(x - stream(z));
  const { distance: d, y } = near;
  const rough =
    Math.sin(x * 0.041 + z * 0.023) +
    0.5 * Math.cos(z * 0.076 - x * 0.052) +
    0.19 * Math.sin(x * 0.19 + z * 0.16);
  const radius = Math.hypot(x, z);
  // Layer long ridgelines behind the wooded foothills. The low-frequency
  // profile remains readable on the sparse outer grid.
  const ridge =
    1 - Math.abs(Math.sin(0.007 * x + 0.004 * z + Math.sin(0.009 * z)));
  const mountains =
    110 +
    ridge * 165 +
    68 * Math.cos(0.009 * z - 0.006 * x) +
    40 * Math.sin(0.017 * x + 0.012 * z) +
    rough * 16;
  const hills =
    33 +
    22 * Math.sin(x * 0.018) * Math.cos(z * 0.016) +
    rough * 13 +
    smooth(radius, 470, 800) * (65 + rough * 8);
  const elevation = T.MathUtils.lerp(
    hills,
    mountains,
    smooth(radius, 640, 1110),
  );
  const slope = T.MathUtils.lerp(
    y + rough * 5 + 4,
    elevation,
    smooth(d, 15, 85),
  );
  // Leave the channel open under both bridges.
  const river = level(z) - 3 + smooth(bank, 7, 40) * (32 + rough * 5);
  // Clear the two sight lines from the approaches to the falls.
  const overlook =
    (1 - smooth(Math.abs(x), 35, 92)) *
    (1 - smooth(Math.abs(Math.abs(z) - 300), 32, 40));
  const natural = T.MathUtils.lerp(
    T.MathUtils.lerp(river, slope, smooth(bank, 30, 80)),
    Math.min(river, y - 2.5),
    overlook,
  );
  const shoulder = T.MathUtils.lerp(y - 0.16, natural, smooth(d, 11, 32));
  return T.MathUtils.lerp(
    Math.min(shoulder, natural),
    shoulder,
    smooth(bank, 15, 31),
  );
}
export const spawnPose = {
  position: path[0].at(2.4, 0.49),
  rotation: new T.Quaternion().setFromAxisAngle(
    new T.Vector3(0, 1, 0),
    Math.atan2(-path[0].dir.x, -path[0].dir.z),
  ),
};
