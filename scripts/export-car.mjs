import { createServer } from "vite";
import { writeFile } from "node:fs/promises";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Box3, Vector3 } from "three";
import assert from "node:assert/strict";
// Three uses the browser FileReader API to assemble binary buffers.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
try {
  const { carModel } = await server.ssrLoadModule("/src/vehicle/car.ts");
  const { root } = carModel();
  root.position.y = 0.46;
  root.updateMatrixWorld(true);
  const glb = await new GLTFExporter().parseAsync(root, { binary: true });
  const { scene } = await new GLTFLoader().parseAsync(glb, "");
  const bounds = new Box3().setFromObject(scene, true);
  const size = bounds.getSize(new Vector3());
  console.log("Dimensions in metres", size.toArray());
  assert(Math.abs(bounds.min.y) < 0.005 && size.z > 4 && size.x > 2);
  let meshes = 0;
  scene.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    for (const attr of Object.values(o.geometry.attributes))
      assert(attr.array.every(Number.isFinite));
  });
  console.log("Meshes", meshes);
  await writeFile(process.argv[2] ?? "Solstice-GT.glb", new Uint8Array(glb));
} finally {
  await server.close();
}
