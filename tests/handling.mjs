import R from "@dimforge/rapier3d-compat";
import { Vector3, Quaternion } from "three";
import { createServer } from "vite";
import assert from "node:assert/strict";
await R.init();
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
const { Controller } = await server.ssrLoadModule("/src/vehicle/controller.ts");
const { loop, drivingRate } = await server.ssrLoadModule("/src/core/loop.ts");
const { Speedometer } = await server.ssrLoadModule("/src/ui/speed.ts");
const { restore, defaults } = await server.ssrLoadModule(
  "/src/core/preferences.ts",
);
await server.close();
assert.deepEqual(restore("invalid"), defaults);
assert.deepEqual(restore('{"mouse":999,"master":-1,"musicOn":false}'), {
  ...defaults,
  mouse: 250,
  master: 0,
  musicOn: false,
});
// Simulate slow visible frames without needing a GPU.
let frame,
  ticks = 0;
globalThis.document = { hidden: false, addEventListener() {} };
globalThis.requestAnimationFrame = (callback) => {
  frame = callback;
};
loop(
  () => ticks++,
  () => {},
);
const now = performance.now();
for (let i = 1; i <= 4; i++) frame(now + i * 500);
assert(Math.abs(ticks - 240) <= 1);
function flat() {
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  world.createCollider(
    R.ColliderDesc.cuboid(8000, 1, 8000).setTranslation(0, -1, 0),
  );
  world.step();
  return new Controller(world, {
    position: new Vector3(0, 0.49, 0),
    rotation: new Quaternion(),
  });
}
function steeringResponse(sensitivity) {
  const test = flat();
  test.step({ drive: 0, steer: 1, hand: false }, sensitivity);
  const angle = Math.abs(test.steer);
  test.world.free();
  return angle;
}
const normal = steeringResponse(1);
assert(steeringResponse(0.5) < normal && normal < steeringResponse(1.5));

// Balance drag with throttle to hold 90 km/h on a level straight.
const cruise = flat();
const target = 90 / 3.6;
cruise.body.setLinvel({ x: 0, y: 0, z: -target }, true);
let distance = 0;
const meter = new Speedometer();
for (let i = 0; i < 120; i++) {
  const before = cruise.body.translation();
  const drive = 0.1714 + (target + cruise.body.linvel().z) * 0.3;
  cruise.step({ drive, steer: 0, hand: false });
  const after = cruise.body.translation();
  distance += before.z - after.z;
  meter.advance(before.x, before.z, after.x, after.z);
  if (i % 2 === 1)
    assert.equal(Math.round(meter.sample(1, drivingRate / 60) * 3.6), 90);
  assert.equal(Math.round(cruise.speed * 3.6), 90);
}
console.log({ metresInOneRealSecond: distance });
assert(Math.abs(distance - 50) < 0.2);
cruise.world.free();
// At 240 Hz two rendered frames share one physics segment.
const fast = new Speedometer();
fast.advance(0, 0, 0, -target / 60);
for (const alpha of [0.5, 1])
  assert.equal(Math.round(fast.sample(alpha, 1 / 120) * 3.6), 90);
// Two seconds elapsed but only one second of movement survived the stall cap.
const stalled = new Speedometer();
stalled.advance(0, 0, 0, target);
assert.equal(Math.round(stalled.sample(1, 2) * 3.6), 45);
const car = flat();
const dash = new Speedometer();
let sprint = 0,
  display = 0;
for (let i = 1; i <= 5400; i++) {
  const start = car.body.translation();
  car.step({ drive: 1, steer: 0, hand: false });
  const end = car.body.translation();
  dash.advance(start.x, start.z, end.x, end.z);
  if (i % 2 === 0) {
    display = dash.sample(0, drivingRate / 60) * 3.6;
    if (!sprint && display >= 100) sprint = i / (60 * drivingRate);
  }
}
console.log({ sprint, top: car.speed * 3.6 });
assert(Math.abs(sprint - 8) < 0.1);
assert(car.speed * 3.6 > 180);
car.world.free();
for (const speed of [40, 80, 120, 185]) {
  const car = flat();
  for (let i = 0; i < 30; i++) car.step({ drive: 0, steer: 0, hand: false });
  car.body.setLinvel({ x: 0, y: 0, z: -speed / 3.6 }, true);
  let radius = 0,
    minUp = 1;
  for (let i = 0; i < 300; i++) {
    car.step({
      drive: 0.14,
      steer: i < 120 ? 1 : i < 240 ? -1 : 0,
      hand: false,
    });
    const q = car.body.rotation();
    minUp = Math.min(minUp, 1 - 2 * (q.x * q.x + q.z * q.z));
    if (i === 59) radius = car.speed / Math.abs(car.body.angvel().y);
  }
  console.log({ speed, radius, minUp });
  if (speed === 80) assert(radius > 25 && radius < 35);
  assert(minUp > 0.9);
  assert(Math.abs(car.steer) < 0.001);
  car.world.free();
}
