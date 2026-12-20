import * as T from "three";
import { geometry, instances, item } from "./assets";
import { path } from "./land";

// A corrugated W-beam follows each guarded section continuously. The existing
// simplified Rapier boxes remain the impact surface, avoiding snagging edges.
export function barrier(root: T.Group, half: number) {
  const v: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  const bolts: T.Object3D[] = [],
    supports: T.Object3D[] = [],
    reflectors: T.Object3D[] = [];
  const profile = [
    [-0.156, 0.05],
    [-0.145, 0],
    [-0.1, -0.065],
    [-0.067, -0.065],
    [0, 0.024],
    [0.067, -0.065],
    [0.1, -0.065],
    [0.145, 0],
    [0.156, 0.05],
  ];
  const steel = new T.MeshStandardMaterial({
    color: 0xaeb6bc,
    metalness: 0.58,
    roughness: 0.41,
    side: T.DoubleSide,
    envMapIntensity: 1.8,
  });
  return {
    add(i: number, s: number) {
      const k = v.length / 3,
        n = profile.length;
      for (const a of [path[i], path[i + 1]]) {
        for (const [h, d] of profile) {
          v.push(...a.at(s * (half - 0.18 + d), 0.53 + h).toArray());
          uv.push(i, h);
        }
      }
      for (let j = k; j < k + n - 1; j++)
        idx.push(j, j + 1, j + n, j + 1, j + n + 1, j + n);
      const a = path[i],
        yaw = Math.atan2(a.dir.x, a.dir.z);
      supports.push(
        item(a.at(s * (half - 0.08), 0.32), 0.105, 0.695, 0.103, yaw),
      );
      for (const h of [0.445, 0.615])
        bolts.push(item(a.at(s * (half - 0.253), h), 0.015, 0.023, 0.023, yaw));
      if (i % 3 === 0)
        reflectors.push(
          item(a.at(s * (half - 0.224), 0.535), 0.065, 0.073, 0.056, yaw),
        );
    },
    finish() {
      const beam = new T.Mesh(geometry(v, idx, uv), steel);
      beam.castShadow = beam.receiveShadow = true;
      root.add(beam);
      const box = new T.BoxGeometry();
      instances(root, box, steel, supports).castShadow = true;
      instances(root, new T.IcosahedronGeometry(1), steel, bolts);
      instances(
        root,
        box,
        new T.MeshStandardMaterial({ color: 0xffac28, emissive: 0x763200 }),
        reflectors,
      );
    },
  };
}
