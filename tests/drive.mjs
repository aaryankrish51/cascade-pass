// Headless full-lap regression check. Stub only texture/canvas creation.
import { createServer } from "vite";
import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import assert from "node:assert/strict";
await R.init();
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
try {
  T.TextureLoader.prototype.load = () => new T.Texture();
  globalThis.document = {
    createElement: () => ({
      getContext: () => new Proxy({}, { get: () => () => {} }),
    }),
  };
  const load = (name) => server.ssrLoadModule("/src/" + name + ".ts");
  const { path, nearest, spawnPose, length } = await load("world/land");
  const { Controller } = await load("vehicle/controller");
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  const root = new T.Group();
  for (const name of ["road", "terrain", "forest"])
    (await load("world/" + name))[name](root, world);
  world.step();
  const car = new Controller(world, spawnPose);
  let maxError = 0,
    air = 0,
    passed = false;
  for (let i = 0; i < 20000; i++) {
    const p = car.body.translation(),
      { index, distance } = nearest(p.x, p.z);
    const delta = path[(index + 5) % (path.length - 1)].p.clone().sub(p);
    const local = delta.applyQuaternion(
      new T.Quaternion().copy(car.body.rotation()).invert(),
    );
    const steer = T.MathUtils.clamp(Math.atan2(local.x, -local.z) * 1.9, -1, 1);
    car.step({
      drive: T.MathUtils.clamp((11 - car.speed) * 0.55, -1, 1),
      steer,
      hand: false,
    });
    if (i > 300 && index < 3 && passed) {
      console.log({ length, maxError, air, seconds: i / 60 });
      break;
    }
    if (index > path.length - 6) passed = true;
    maxError = Math.max(maxError, distance);
    if (i > 60 && ![0, 1, 2, 3].some((j) => car.vehicle.wheelIsInContact(j)))
      air++;
    assert(distance < 4.6, "Off road at " + index + " distance " + distance);
    assert(i < 19999, "Lap timed out at " + index);
  }
  assert.equal(air, 0);
  world.free();
} finally {
  await server.close();
}
