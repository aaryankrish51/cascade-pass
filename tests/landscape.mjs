import { createServer } from "vite";
import assert from "node:assert/strict";
import * as T from "three";
import R from "@dimforge/rapier3d-compat";
await R.init();
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
try {
  T.TextureLoader.prototype.load = () => new T.Texture();
  const { config } = await server.ssrLoadModule("/src/world/config.ts");
  const { terrain, terrainBands } = await server.ssrLoadModule(
    "/src/world/terrain.ts",
  );
  const { worldRadius, driveRadius, viewDistance } = config;
  // Allow for camera zoom beyond the vehicle's position.
  assert(worldRadius > driveRadius + viewDistance + 20);
  const bands = terrainBands();
  assert.equal(bands[0].start, -worldRadius);
  assert.equal(bands.at(-1).end, worldRadius);
  for (let i = 1; i < bands.length; i++)
    assert(bands[i - 1].end === bands[i].start);
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  const root = new T.Group();
  const update = terrain(root, world);
  world.step();
  for (let x = -975; x <= 975; x += 25)
    for (let z = -975; z <= 975; z += 25) {
      const hit = world.castRay(
        new R.Ray({ x, y: 1000, z }, { x: 0, y: -1, z: 0 }),
        1500,
        true,
      );
      assert(hit, "Missing ground at " + x + "," + z);
    }
  for (const x of [-995, 0, 995])
    for (const z of [-995, 0, 995]) {
      const p = new T.Vector3(x, 100, z);
      update(p);
      for (const mesh of root.children) {
        if (!mesh.visible)
          assert(
            mesh.geometry.boundingSphere.distanceToPoint(p) > viewDistance + 20,
          );
      }
    }
  console.log("Terrain bounds, culling and 6241 ground probes passed");
  world.free();
} finally {
  await server.close();
}
