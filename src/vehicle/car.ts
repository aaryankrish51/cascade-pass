import * as T from "three";
import { config, mounts, type Controller } from "./controller";
import { supercar } from "./supercar";
import { wheel } from "./wheels";
import { brake } from "./coachwork";
export function carModel() {
  const root = new T.Group();
  root.name = "Solstice GT";
  root.add(supercar());
  const wheels = mounts.map((p, i) => {
    const parts = wheel(p);
    parts.hub.name = ["Front left", "Front right", "Rear left", "Rear right"][
      i
    ];
    root.add(parts.hub);
    return parts;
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
    brake.emissiveIntensity =
      !snap && (car.vehicle.wheelBrake(2) ?? 0) > 0 ? 2.7 : 0.58;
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
