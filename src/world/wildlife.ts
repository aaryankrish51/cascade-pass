import * as T from "three";
import { ground, path, stream } from "./land";
export function wildlife(root: T.Group) {
  const sphere = new T.SphereGeometry(1, 10, 7);
  const fur = new T.MeshStandardMaterial({ color: 0x985937 }),
    dark = new T.MeshStandardMaterial({ color: 0x302524 }),
    pale = new T.MeshStandardMaterial({ color: 0xdac9ad });
  function part(
    parent: T.Object3D,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const mesh = new T.Mesh(sphere, m);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const updates: ((t: number, p: T.Vector3, dt: number) => void)[] = [];
  for (let i = 65; i < path.length; i += 43) {
    const a = path[i];
    if (Math.abs(a.p.x - stream(a.p.z)) < 45) continue;
    const rabbit = i % 3 === 0,
      side = i % 2 ? 1 : -1;
    const animal = new T.Group(),
      neck = new T.Group();
    root.add(animal);
    animal.add(neck);
    animal.scale.setScalar(rabbit ? 0.35 : 1);
    const h = rabbit ? 0.36 : 0.98,
      m = rabbit ? pale : fur;
    part(animal, m, 0, h, 0, 0.26, 0.33, 0.62);
    part(animal, pale, 0, h, 0.58, 0.12, 0.13, 0.1);
    neck.position.set(0, h, -0.43);
    if (!rabbit)
      part(neck, m, 0, 0.22, -0.13, 0.15, 0.38, 0.16).rotation.x = -0.52;
    const y = rabbit ? 0.21 : 0.5;
    part(neck, m, 0, y, -0.32, 0.18, 0.18, 0.26);
    part(neck, dark, 0, y - 0.05, -0.55, 0.085, 0.06, 0.06);
    const legs: T.Mesh[] = [];
    for (const s of [-1, 1]) {
      part(
        neck,
        m,
        s * 0.12,
        y + 0.19,
        -0.27,
        0.06,
        rabbit ? 0.31 : 0.16,
        0.065,
      ).rotation.z = -s * 0.33;
      part(neck, dark, 0.155 * s, y + 0.035, -0.42, 0.034, 0.036, 0.029);
      for (const z of [-0.4, 0.38])
        legs.push(part(animal, m, s * 0.16, h / 2, z, 0.06, h * 0.54, 0.07));
    }
    let flee = 0;
    updates.push((t, p, dt) => {
      const d = p.distanceTo(a.p);
      animal.visible = d < 110;
      if (!animal.visible) return;
      flee = T.MathUtils.damp(flee, d < 23 ? 1 : 0, 2, dt);
      const phase = t * 0.6 + i,
        walk = Math.sin(phase);
      const pos = a
        .at(side * (8.8 + flee * 5))
        .addScaledVector(a.dir, walk * 2);
      pos.y =
        ground(pos.x, pos.z) + (rabbit ? 0.14 * Math.abs(Math.sin(t * 6)) : 0);
      animal.position.copy(pos);
      animal.rotation.y =
        Math.atan2(-a.dir.x, -a.dir.z) -
        side * flee * 1.5 +
        Math.PI * T.MathUtils.smoothstep(-Math.cos(phase), -0.2, 0.2);
      neck.rotation.x = -(1 - flee) * Math.max(0, Math.sin(phase)) * 1.55;
      legs.forEach(
        (leg, j) =>
          (leg.rotation.x =
            (j === 0 || j === 3 ? 1 : -1) *
            Math.sin(t * 6) *
            0.35 *
            Math.cos(phase)),
      );
    });
  }
  for (let i = 0; i < 36; i++) {
    const bird = new T.Group();
    root.add(bird);
    part(bird, dark, 0, 0, 0, 0.09, 0.085, 0.3);
    const wings = [-1, 1].map((s) => {
      const joint = new T.Group();
      bird.add(joint);
      part(joint, dark, s * 0.36, 0, 0, 0.4, 0.035, 0.15);
      return joint;
    });
    updates.push((t) => {
      const a = path[Math.floor(i / 3) * 126],
        angle = t * 0.33 + i * 0.26;
      bird.position
        .copy(a.p)
        .add(
          new T.Vector3(
            30 * Math.cos(angle),
            19 + (i % 3) * 2,
            30 * Math.sin(angle),
          ),
        );
      bird.rotation.y = -angle + Math.PI;
      wings.forEach(
        (wing, j) =>
          (wing.rotation.z = (j ? 1 : -1) * Math.sin(t * 7 + i) * 0.56),
      );
    });
  }
  let time = 0;
  return (dt: number, p: T.Vector3) => {
    time += dt;
    for (const fn of updates) fn(time, p, dt);
  };
}
