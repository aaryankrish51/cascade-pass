import * as T from "three";
import { config, mounts, type Controller } from "./controller";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
export function carModel() {
  const root = new T.Group();
  const orange = 0xff5014,
    black = 0x151923;
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    r = 0.025,
  ) {
    const m = new T.Mesh(
      new RoundedBoxGeometry(w, h, d, 2, r),
      new T.MeshStandardMaterial({ color }),
    );
    m.castShadow = true;
    m.position.set(x, y, z);
    root.add(m);
  }
  box(0, 0.17, 0, 1.92, 0.67, 4.15, orange, 0.1);
  box(0, 0.74, 0.19, 1.68, 0.57, 2.19, 0x1b3548, 0.14);
  box(0, 1.02, 0.19, 1.65, 0.1, 2.06, orange, 0.05);
  box(0, -0.08, 0, 1.94, 0.15, 4.19, black);
  box(0, 0.24, 2.067, 1.83, 0.23, 0.06, black);
  box(0, 0.05, 2.104, 0.4, 0.11, 0.02, 0xffeed6);
  for (const s of [-1, 1]) {
    box(s * 0.61, 0.25, 2.107, 0.52, 0.112, 0.041, 0xff1530);
    box(s * 0.64, 0.24, -2.075, 0.48, 0.15, 0.05, 0xffffee);
    box(s * 0.84, 0.74, 0.28, 0.04, 0.51, 0.1, black);
    box(s * 0.99, 0.62, -0.74, 0.21, 0.13, 0.22, orange);
    box(s * 0.19, 0.514, 1.68, 0.18, 0.014, 0.71, black);
    box(s * 0.19, 1.073, 0.19, 0.18, 0.012, 1.95, black);
  }
  const wheels = mounts.map((p) => {
    const hub = new T.Group();
    hub.position.copy(p);
    root.add(hub);
    const spin = new T.Group();
    hub.add(spin);
    for (const [radius, width, color] of [
      [config.radius, 0.29, 0x101219],
      [0.21, 0.3, 0xb9c6cc],
      [0.135, 0.31, black],
    ]) {
      const part = new T.Mesh(
        new T.CylinderGeometry(radius, radius, width, 28),
        new T.MeshStandardMaterial({ color }),
      );
      part.rotation.z = Math.PI / 2;
      part.castShadow = true;
      spin.add(part);
    }
    const spoke = new T.Mesh(
      new T.BoxGeometry(0.32, 0.36, 0.045),
      new T.MeshStandardMaterial({ color: 0xb9c6cc }),
    );
    spin.add(spoke);
    return { hub, spin };
  });
  function pose() {
    return {
      p: new T.Vector3(),
      q: new T.Quaternion(),
      steer: 0,
      lengths: mounts.map(() => config.rest),
      angles: [0, 0, 0, 0],
    };
  }
  let prev = pose(),
    next = pose();
  function capture(car: Controller, snap = false) {
    [prev, next] = [next, prev];
    next.p.copy(car.body.translation());
    next.q.copy(car.body.rotation());
    next.steer = car.steer;
    mounts.forEach((_, i) => {
      next.lengths[i] = snap
        ? config.rest
        : (car.vehicle.wheelSuspensionLength(i) ?? config.rest);
      next.angles[i] = car.vehicle.wheelRotation(i) ?? 0;
    });
    if (snap)
      prev = {
        ...next,
        p: next.p.clone(),
        q: next.q.clone(),
        lengths: [...next.lengths],
        angles: [...next.angles],
      };
  }
  return {
    root,
    capture,
    draw(t: number) {
      root.position.lerpVectors(prev.p, next.p, t);
      root.quaternion.slerpQuaternions(prev.q, next.q, t);
      wheels.forEach(({ hub, spin }, i) => {
        hub.position.y =
          mounts[i].y - T.MathUtils.lerp(prev.lengths[i], next.lengths[i], t);
        if (i < 2) hub.rotation.y = T.MathUtils.lerp(prev.steer, next.steer, t);
        spin.rotation.x = -T.MathUtils.lerp(prev.angles[i], next.angles[i], t);
      });
    },
  };
}
