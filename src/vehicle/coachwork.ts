import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  mergeGeometries,
  mergeVertices,
} from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Point = [number, number, number];
export function finish(color: number, metalness = 0.35, roughness = 0.32) {
  return new T.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    envMapIntensity: 2.4,
    side: T.DoubleSide,
  });
}
export const paint = new T.MeshPhysicalMaterial({
  color: 0xff5809,
  metalness: 0.39,
  roughness: 0.24,
  clearcoat: 1,
  clearcoatRoughness: 0.085,
  envMapIntensity: 2.6,
  side: T.DoubleSide,
});
export const carbon = finish(0x191c21, 0.48, 0.31),
  recess = finish(0x08090d, 0.12, 0.6),
  alloy = finish(0xc6c9cb, 0.84, 0.19);
export const glass = finish(0x13273a, 0.5, 0.14);
export const brake = finish(0x9c0011);
brake.emissive.setHex(0xff0010);
export const led = finish(0xe5ffff);
led.emissive.setHex(0xc7eaff);

// Build in metres, then combine rigid details into one draw call per finish.
export class Parts {
  private groups = new Map<T.Material, T.BufferGeometry[]>();
  add(mat: T.Material, g: T.BufferGeometry) {
    g.deleteAttribute("uv");
    if (!this.groups.has(mat)) this.groups.set(mat, []);
    this.groups.get(mat)!.push(g.index ? g.toNonIndexed() : g);
  }
  box(
    mat: T.Material,
    p: Point,
    size: Point,
    r = 0.01,
    rot: Point = [0, 0, 0],
  ) {
    const g = new RoundedBoxGeometry(...size, 1, r);
    g.rotateX(rot[0])
      .rotateY(rot[1])
      .rotateZ(rot[2])
      .translate(...p);
    this.add(mat, g);
  }
  pipe(mat: T.Material, r: number, points: Point[], smooth = true) {
    const curve = new T.CatmullRomCurve3(
      points.map((p) => new T.Vector3(...p)),
      false,
      "catmullrom",
      smooth ? 0.45 : 0.01,
    );
    this.add(
      mat,
      new T.TubeGeometry(
        curve,
        (points.length - 1) * (smooth ? 5 : 1),
        r,
        7,
        false,
      ),
    );
  }
  panel(mat: T.Material, points: Point[]) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(points.flat(), 3));
    const idx: number[] = [];
    for (let i = 2; i < points.length; i++) idx.push(0, i - 1, i);
    g.setIndex(idx);
    g.computeVertexNormals();
    this.add(mat, g);
  }
  // Sample a smooth panel between two longitudinal stations.
  surface(
    mat: T.Material,
    n: number,
    m: number,
    point: (u: number, v: number) => Point,
  ) {
    const xyz: number[] = [],
      idx: number[] = [];
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= m; j++) {
        xyz.push(...point(i / n, j / m));
        const k = i * (m + 1) + j;
        if (i < n && j < m)
          idx.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.add(mat, g);
  }
  assemble(parent: T.Group) {
    for (const [material, parts] of this.groups) {
      const geometry = mergeGeometries(parts);
      // Discard zero-area triangles where a tapered panel closes to a point.
      const pos = geometry.attributes.position;
      const a = new T.Vector3(),
        b = new T.Vector3(),
        c = new T.Vector3();
      const indices: number[] = [];
      for (let i = 0; i < pos.count; i += 3) {
        a.fromBufferAttribute(pos, i);
        b.fromBufferAttribute(pos, i + 1).sub(a);
        c.fromBufferAttribute(pos, i + 2).sub(a);
        if (b.cross(c).lengthSq() > 1e-20) indices.push(i, i + 1, i + 2);
      }
      geometry.setIndex(indices);
      const mesh = new T.Mesh(mergeVertices(geometry, 0.00001), material);
      geometry.dispose();
      mesh.castShadow = true;
      // Keep the thin overlapping panels out of the moving shadow map's receivers.
      mesh.receiveShadow = false;
      parent.add(mesh);
      for (const g of parts) g.dispose();
    }
  }
}
