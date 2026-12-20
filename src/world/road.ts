import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import { path, length, stream } from "./land";
import { geometry, texture, instances, item } from "./assets";
import { config as c } from "./config";
export function road(scene: T.Group, physics: R.World) {
  const half = c.roadWidth / 2;
  const asphalt = new T.MeshStandardMaterial({
    map: texture("asphalt_02.jpg"),
    roughness: 0.92,
    color: 0x999ca4,
  });
  function ribbon(
    a: number,
    b: number,
    h: number,
    mat: T.Material,
    dash = false,
  ) {
    const v: number[] = [],
      uv: number[] = [],
      idx: number[] = [];
    path.forEach(({ at }, i) => {
      v.push(...at(a, h).toArray(), ...at(b, h).toArray());
      const t = (i * length) / c.roadSamples / 6;
      uv.push(0, t, (b - a) / 6, t);
      const k = i * 2;
      if (i < c.roadSamples && (!dash || i % 4 < 2))
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    });
    const mesh = new T.Mesh(geometry(v, idx, uv), mat);
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh.geometry;
  }
  const g = ribbon(-half, half, 0, asphalt);
  // The same continuous triangle strip carries the tires across both bridges.
  physics.createCollider(
    R.ColliderDesc.trimesh(
      g.attributes.position.array as Float32Array,
      new Uint32Array(g.index!.array),
      R.TriMeshFlags.FIX_INTERNAL_EDGES,
    ),
  );
  const white = new T.MeshStandardMaterial({ color: 0xfaf6dd });
  ribbon(
    -0.09,
    0.09,
    0.018,
    new T.MeshStandardMaterial({ color: 0xffc345 }),
    true,
  );
  const rails: T.Object3D[] = [],
    posts: T.Object3D[] = [],
    red: T.Object3D[] = [],
    decks: T.Object3D[] = [],
    piers: T.Object3D[] = [],
    signs: T.Object3D[] = [];
  // Keep the paved shoulders and physics mesh, but mark standard-size lanes.
  const lane = Math.min(3.65, half - 0.46);
  for (const s of [-1, 1]) {
    ribbon(s * lane - 0.09, s * lane + 0.09, 0.017, white);
    for (let i = 0; i < c.roadSamples; i++) {
      const a = path[i],
        b = path[i + 1],
        bridge = Math.abs(a.p.x - stream(a.p.z)) < 34;
      const yaw = Math.atan2(a.dir.x, a.dir.z);
      const bend = path[(i + 12) % c.roadSamples].dir.dot(a.side);
      const guard = bridge || s * bend < -0.16;
      if (bridge && s === 1) {
        decks.push(item(a.at(0, -0.58), half * 2 + 0.6, 1.1, 2.6, yaw));
        if (i % 10 === 0) piers.push(item(a.at(0, -9), 8, 16, 1.65, yaw));
      }
      if (i % 4 === 0 && (guard || i % 8 === 0)) {
        posts.push(item(a.at(s * (half - 0.08), 0.4), 0.13, 0.94, 0.16, yaw));
        red.push(item(a.at(s * (half - 0.08), 0.76), 0.15, 0.12, 0.18, yaw));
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
      rails.push(rail);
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
      if (!bridge && i % 8 === 0)
        signs.push(
          item(a.at(s * (half - 0.08), 1.22), -s * 0.9, 0.9, 1, yaw + Math.PI),
        );
    }
  }
  const box = new T.BoxGeometry();
  for (const [arr, col] of [
    [rails, 0xbec4c4],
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
  ctx.fillStyle = "#ffb622";
  ctx.fillRect(0, 0, 64, 64);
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
  return asphalt;
}
