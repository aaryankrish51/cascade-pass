import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import { path } from "./land";
import { pavement, shoulders, onBridge } from "./pavement";
import { barrier } from "./rails";
import { instances, item } from "./assets";
import { config as c } from "./config";
export function road(scene: T.Group, physics: R.World) {
  const half = c.roadWidth / 2;
  const roadMesh = pavement(half),
    g = roadMesh.geometry;
  const shoulder = shoulders(half);
  scene.add(roadMesh, shoulder);
  const rails = barrier(scene, half);
  // Keep the gravel transition flush with the outer edge of the asphalt.
  physics.createCollider(
    R.ColliderDesc.trimesh(
      shoulder.geometry.attributes.position.array as Float32Array,
      new Uint32Array(shoulder.geometry.index!.array),
      R.TriMeshFlags.FIX_INTERNAL_EDGES,
    ),
  );
  // The same continuous triangle strip carries the tires across both bridges.
  physics.createCollider(
    R.ColliderDesc.trimesh(
      g.attributes.position.array as Float32Array,
      new Uint32Array(g.index!.array),
      R.TriMeshFlags.FIX_INTERNAL_EDGES,
    ),
  );
  const curb: T.Object3D[] = [],
    studs: T.Object3D[] = [],
    bands: T.Object3D[] = [],
    joints: T.Object3D[] = [],
    poles: T.Object3D[] = [],
    posts: T.Object3D[] = [],
    red: T.Object3D[] = [],
    decks: T.Object3D[] = [],
    piers: T.Object3D[] = [],
    signs: T.Object3D[] = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < c.roadSamples; i++) {
      const a = path[i],
        b = path[i + 1],
        bridge = onBridge(i);
      const yaw = Math.atan2(a.dir.x, a.dir.z);
      const bend = path[(i + 12) % c.roadSamples].dir.dot(a.side);
      const guard = bridge || s * bend < -0.16;
      if (s === 1 && i % 4 === 0)
        studs.push(item(a.at(0, 0.009), 0.083, 0.018, 0.106, yaw));
      if (bridge) {
        const p = a.at(s * (half - 0.045), 0.082),
          q = b.at(s * (half - 0.045), 0.082);
        const kerb = item(
          p.clone().lerp(q, 0.5),
          0.2,
          0.17,
          p.distanceTo(q) + 0.018,
        );
        kerb.lookAt(q);
        curb.push(kerb);
      }
      if (
        s === 1 &&
        bridge !== onBridge((i + c.roadSamples - 1) % c.roadSamples)
      ) {
        for (const dz of [-0.045, 0.045])
          joints.push(
            item(
              a.at(0, 0.004).addScaledVector(a.dir, dz),
              half * 2,
              0.008,
              0.048,
              yaw,
            ),
          );
      }
      if (bridge && s === 1) {
        decks.push(item(a.at(0, -0.58), half * 2 + 0.6, 1.1, 2.6, yaw));
        if (i % 10 === 0) piers.push(item(a.at(0, -9), 8, 16, 1.65, yaw));
      }
      if (!guard && i % 8 === 0) {
        bands.push(
          item(a.at(s * (half - 0.08), 0.73), 0.137, 0.24, 0.168, yaw),
        );
        posts.push(item(a.at(s * (half - 0.08), 0.4), 0.13, 0.94, 0.16, yaw));
        red.push(item(a.at(s * (half - 0.08), 0.76), 0.09, 0.092, 0.176, yaw));
      }
      if (!guard) continue;
      const start = a.at(s * (half - 0.18), 0.53),
        end = b.at(s * (half - 0.18), 0.53);
      const rail = item(
        start.clone().lerp(end, 0.5),
        0.15,
        0.3,
        start.distanceTo(end) + 0.08,
      );
      rail.lookAt(end);
      rails.add(i, s);
      physics.createCollider(
        R.ColliderDesc.cuboid(0.085, 0.47, rail.scale.z / 2)
          .setRotation(rail.quaternion)
          .setTranslation(
            rail.position.x,
            rail.position.y - 0.1,
            rail.position.z,
          )
          .setFriction(0.1),
      );
      if (!bridge && i % 8 === 0) {
        poles.push(
          item(a.at(s * (half - 0.08), 0.67), 0.063, 1.46, 0.063, yaw),
        );
        signs.push(
          item(
            a.at(s * (half - 0.08), 1.29),
            -s * 0.74,
            0.85,
            1,
            yaw + Math.PI,
          ),
        );
      }
    }
  }
  rails.finish();
  const box = new T.BoxGeometry();
  for (const [arr, col] of [
    [poles, 0x8a9296],
    [bands, 0x20232b],
    [curb, 0xaaa9a3],
    [studs, 0xffbc22],
    [joints, 0x252526],
    [posts, 0xe0dfcf],
    [red, 0xe24b17],
    [decks, 0x6e6c64],
    [piers, 0x898678],
  ] as const) {
    instances(
      scene,
      box,
      new T.MeshStandardMaterial({ color: col }),
      arr,
    ).castShadow = true;
  }
  const board = document.createElement("canvas");
  board.width = board.height = 64;
  const ctx = board.getContext("2d")!;
  ctx.fillStyle = "#141612";
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = "#ffbd29";
  ctx.fillRect(2, 2, 60, 60);
  ctx.fillStyle = "#141612";
  ctx.beginPath();
  ctx.moveTo(2, 0);
  for (const [x, y] of [
    [32, 0],
    [62, 32],
    [32, 64],
    [2, 64],
    [32, 32],
  ])
    ctx.lineTo(x, y);
  ctx.fill();
  const map = new T.CanvasTexture(board);
  map.colorSpace = T.SRGBColorSpace;
  // Rotate the sign UVs by mirroring the geometry for opposite turns.
  for (const sign of signs) {
    sign.userData.flip = sign.scale.x < 0;
    sign.scale.x = 0.9;
  }
  for (const flip of [true, false]) {
    const panel = new T.PlaneGeometry();
    if (flip) panel.scale(-1, 1, 1);
    instances(
      scene,
      panel,
      new T.MeshBasicMaterial({ map, side: T.DoubleSide }),
      signs.filter((o) => o.userData.flip === flip),
    );
  }
  return roadMesh.material;
}
