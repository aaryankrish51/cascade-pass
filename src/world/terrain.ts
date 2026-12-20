import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import { geometry, texture } from "./assets";
import { ground, nearest, smooth } from "./land";
export function terrain(root: T.Group, world: R.World) {
  const mat = new T.MeshStandardMaterial({
    map: texture("aerial_grass_rock.jpg"),
    vertexColors: true,
  });
  const chunks: T.Mesh[] = [];
  for (let x = -900; x < 900; x += 100)
    for (let z = -800; z < 800; z += 100) {
      const v: number[] = [],
        colors: number[] = [],
        uv: number[] = [],
        idx: number[] = [];
      let min = Infinity;
      const n = 25;
      for (let j = 0; j <= n; j++)
        for (let i = 0; i <= n; i++) {
          const X = x + 4 * i,
            Z = z + 4 * j,
            near = nearest(X, Z),
            Y = ground(X, Z, near);
          min = Math.min(min, near.distance);
          v.push(X, Y, Z);
          uv.push(X / 19, Z / 19);
          const k = j * (n + 1) + i;
          if (i < n && j < n)
            idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
        }
      const geo = geometry(v, idx, uv);
      for (let i = 0; i < v.length / 3; i++) {
        const steep = 1 - smooth(geo.attributes.normal.getY(i), 0.48, 0.95);
        const col = new T.Color(0x98bc6c).lerp(new T.Color(0xb3a59e), steep);
        colors.push(col.r, col.g, col.b);
      }
      geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      const chunk = new T.Mesh(geo, mat);
      chunk.receiveShadow = true;
      root.add(chunk);
      chunks.push(chunk);
      geo.computeBoundingSphere();
      if (min < 84)
        world.createCollider(
          R.ColliderDesc.trimesh(new Float32Array(v), new Uint32Array(idx)),
        );
    }
  return (p: T.Vector3) => {
    for (const chunk of chunks)
      chunk.visible =
        chunk.geometry.boundingSphere!.center.distanceToSquared(p) < 690 ** 2;
  };
}
