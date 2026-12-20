import * as T from "three";
import { config as c, generator } from "./config";
import { level, stream } from "./land";
import { geometry, texture, item, instances } from "./assets";
export function river(root: T.Group) {
  const rand = generator(724);
  // Shared scrolling height texture produces elongated foam and small ripples.
  const data = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < 256; i++)
    for (let j = 0; j < 256; j++) {
      const v =
        110 + Math.sin(i * 0.59 + 3 * Math.sin(j * 0.098)) * 37 + rand() * 85;
      data.set([v, v, v, 255], 4 * (i + 256 * j));
    }
  const ripple = new T.DataTexture(data, 256, 256);
  ripple.wrapS = ripple.wrapT = T.RepeatWrapping;
  ripple.magFilter = T.LinearFilter;
  ripple.needsUpdate = true;
  const lake = new T.MeshStandardMaterial({
    color: 0x278b8e,
    bumpMap: ripple,
    bumpScale: 0.32,
    roughness: 0.19,
    metalness: 0.18,
    side: T.DoubleSide,
  });
  const v: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  for (let z = -c.worldRadius; z < c.worldRadius; z += 2) {
    const k = v.length / 3;
    for (const dz of [0, 2])
      for (const s of [-1, 1]) {
        v.push(stream(z + dz) + s * c.riverWidth * 0.5, level(z), z + dz);
        uv.push(s, (z + dz) / 9);
      }
    idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  }
  const channel = new T.Mesh(geometry(v, idx, uv), lake);
  channel.receiveShadow = true;
  root.add(channel);
  const flow = ripple.clone();
  flow.needsUpdate = true;
  flow.repeat.set(1, 1.8);
  const curtain = new T.MeshStandardMaterial({
    map: flow,
    color: 0xc0efff,
    emissive: 0x447c85,
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.89,
  });
  const stones: T.Object3D[] = [];
  const mist: T.Points[] = [];
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!,
    grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "white");
  grad.addColorStop(1, "transparent");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const spray = new T.PointsMaterial({
    size: 4,
    map: new T.CanvasTexture(canvas),
    depthWrite: false,
    transparent: true,
    opacity: 0.28,
  });
  for (const z of c.falls) {
    const x = stream(z),
      base = level(z);
    for (let i = -6; i <= 6; i++) {
      const w = 1.8 + rand() * 0.57;
      const sheet = new T.PlaneGeometry(w, c.drop + 1, 4, 24);
      const p = sheet.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const t = 0.5 - p.getY(j) / (c.drop + 1);
        p.setZ(j, Math.sqrt(t) * 5 + Math.sin(p.getX(j) * 6 + i) * 0.26);
      }
      sheet.computeVertexNormals();
      const fall = new T.Mesh(sheet, curtain);
      fall.position.set(x + i * 1.58, base + c.drop / 2, z + rand() * 0.7);
      root.add(fall);
    }
    for (let i = 0; i < 56; i++) {
      const s = i % 2 ? 1 : -1;
      stones.push(
        item(
          new T.Vector3(
            x + s * (14 + rand() * 10),
            base + rand() * c.drop,
            z + rand() * 4,
          ),
          3 + rand() * 4,
          5 + rand() * 6,
          3 + rand() * 3,
          i,
        ),
      );
    }
    const pts = new T.BufferGeometry(),
      pos: number[] = [];
    for (let i = 0; i < 370; i++)
      pos.push((rand() - 0.5) * 23, rand() * 5, rand() * 5);
    pts.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    const cloud = new T.Points(pts, spray);
    cloud.position.set(x, base, z + 4);
    root.add(cloud);
    mist.push(cloud);
  }
  instances(
    root,
    new T.DodecahedronGeometry(1, 1),
    new T.MeshStandardMaterial({ map: texture("rock_face_03.jpg") }),
    stones,
  );
  return (dt: number) => {
    flow.offset.y += dt * 0.88;
    ripple.offset.y -= dt * 0.14;
    for (const cloud of mist) {
      const a = cloud.geometry.attributes.position;
      for (let i = 0; i < a.count; i++)
        a.setY(i, (a.getY(i) + dt * (1 + (i % 4))) % 5);
      a.needsUpdate = true;
    }
  };
}
