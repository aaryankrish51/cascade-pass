import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import { geometry, texture } from "./assets";
import { ground, nearest, smooth } from "./land";
import { config } from "./config";

// Each axis has its own sample spacing. Neighbours share every edge vertex
// even where a fine road tile borders a much coarser mountain tile.
export function terrainBands() {
  const positive: { start: number; end: number; count: number }[] = [];
  for (let start = 0; start < config.worldRadius;) {
    const span = start < 600 ? 100 : start < 1000 ? 200 : 500;
    const spacing = start < 600 ? 4 : start < 1000 ? 10 : 20;
    const end = Math.min(start + span, config.worldRadius);
    positive.push({ start, end, count: Math.ceil((end - start) / spacing) });
    start = end;
  }
  return [
    ...positive
      .map(({ start, end, count }) => ({ start: -end, end: -start, count }))
      .reverse(),
    ...positive,
  ];
}
export function terrain(root: T.Group, world: R.World) {
  const mat = new T.MeshStandardMaterial({
    map: texture("aerial_grass_rock.jpg"),
    vertexColors: true,
  });
  const chunks: T.Mesh[] = [];
  const bands = terrainBands();
  const meadow = new T.Color(0x98bc6c),
    cliff = new T.Color(0xb3a59e),
    pine = new T.Color(0x426d54),
    stone = new T.Color(0x999797),
    snow = new T.Color(0xf2f6fa);
  const col = new T.Color();
  for (const x of bands)
    for (const z of bands) {
      const v: number[] = [],
        colors: number[] = [],
        uv: number[] = [],
        idx: number[] = [];
      const stride = x.count + 1;
      for (let j = 0; j <= z.count; j++)
        for (let i = 0; i <= x.count; i++) {
          const X = T.MathUtils.lerp(x.start, x.end, i / x.count),
            Z = T.MathUtils.lerp(z.start, z.end, j / z.count);
          const Y = ground(X, Z, nearest(X, Z));
          v.push(X, Y, Z);
          uv.push(X / 19, Z / 19);
          const k = j * stride + i;
          if (i < x.count && j < z.count)
            idx.push(k, k + stride, k + 1, k + 1, k + stride, k + stride + 1);
        }
      const geo = geometry(v, idx, uv);
      for (let i = 0; i < v.length / 3; i++) {
        const steep = 1 - smooth(geo.attributes.normal.getY(i), 0.48, 0.95);
        const [X, Y, Z] = [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]];
        const far = smooth(Math.hypot(X, Z), 520, 860);
        col
          .copy(meadow)
          .lerp(cliff, steep)
          .lerp(pine, far * (1 - steep));
        col
          .lerp(stone, smooth(Y, 135, 240))
          .lerp(
            snow,
            smooth(Y + Math.sin(X * 0.04 + Z * 0.03) * 19, 245, 316) *
              (1 - 0.7 * steep),
          );
        colors.push(col.r, col.g, col.b);
      }
      geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      const chunk = new T.Mesh(geo, mat);
      chunk.receiveShadow = true;
      root.add(chunk);
      chunks.push(chunk);
      geo.computeBoundingSphere();
      // A continuous square of colliders lets the car leave the road without
      // dropping through gaps between the former roadside collision strips.
      if (Math.max(-x.start, x.end, -z.start, z.end) <= config.driveRadius)
        world.createCollider(
          R.ColliderDesc.trimesh(new Float32Array(v), new Uint32Array(idx)),
        );
    }
  return (p: T.Vector3) => {
    for (const chunk of chunks) {
      const sphere = chunk.geometry.boundingSphere!;
      chunk.visible =
        sphere.center.distanceToSquared(p) <
        (config.viewDistance + sphere.radius + 20) ** 2;
    }
  };
}
