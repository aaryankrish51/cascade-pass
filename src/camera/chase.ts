import { ground } from "../world/land";
import * as T from "three";
export function chase(camera: T.PerspectiveCamera) {
  const back = new T.Vector3(0, 0, 1),
    dir = new T.Vector3(),
    target = new T.Vector3();
  return (car: T.Group, speed: number, dt: number, snap: boolean) => {
    // Follow yaw only so suspension roll never tilts the horizon.
    dir.set(0, 0, 1).applyQuaternion(car.quaternion).setY(0).normalize();
    back.lerp(dir, snap ? 1 : 1 - Math.exp(-9 * dt)).normalize();
    // Lower the viewpoint at speed to make nearby road markings pass faster.
    const pace = T.MathUtils.smoothstep(speed, 0, 38);
    camera.position.copy(car.position).addScaledVector(back, 6.15 - pace * 0.45);
    camera.position.y += 2.18 - pace * 0.38;
    // Pull in before a steep bank crosses the line of sight.
    for (let i = 1; i <= 8; i++) {
      const t = i / 8;
      target.lerpVectors(car.position, camera.position, t);
      if (ground(target.x, target.z) > target.y - 0.32) {
        camera.position.lerpVectors(
          car.position,
          camera.position,
          Math.max(0.38, t - 0.15),
        );
        camera.position.y = Math.max(
          camera.position.y,
          car.position.y + 2.1,
          ground(camera.position.x, camera.position.z) + 0.65,
        );
        break;
      }
    }
    target.copy(car.position).addScaledVector(back, -4);
    target.y += 0.32;
    camera.lookAt(target);
    camera.fov = T.MathUtils.damp(
      camera.fov,
      60 + 13 * pace,
      4,
      snap ? 10 : dt,
    );
    camera.updateProjectionMatrix();
  };
}
