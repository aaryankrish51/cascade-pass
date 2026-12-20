import { ground } from "../world/land";
import * as T from "three";

export function chase(
  camera: T.PerspectiveCamera,
  canvas: HTMLCanvasElement,
  settings: { mouse: number },
) {
  const back = new T.Vector3(0, 0, 1),
    dir = new T.Vector3(),
    target = new T.Vector3();
  const clamp = T.MathUtils.clamp;
  let yaw = 0,
    tilt = 0,
    zoom = 1,
    orbit = false,
    blend = 0;
  let pointer: number | null = null,
    x = 0,
    y = 0;
  function cancelDrag() {
    if (pointer !== null && canvas.hasPointerCapture(pointer))
      canvas.releasePointerCapture(pointer);
    pointer = null;
  }
  function reset() {
    cancelDrag();
    yaw = tilt = blend = 0;
    zoom = 1;
    orbit = false;
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (
      e.pointerType === "mouse" ||
      pointer !== null ||
      !e.isPrimary ||
      e.button !== 0
    )
      return;
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    x = e.clientX;
    y = e.clientY;
  });
  function look(dx: number, dy: number) {
    if (!dx && !dy) return;
    const sensitivity =
      ((settings.mouse / 100) * Math.PI) /
      Math.max(250, canvas.clientHeight * 0.8);
    yaw = (yaw - dx * sensitivity) % (2 * Math.PI);
    tilt = clamp(tilt + dy * sensitivity, -0.27, 1.15);
    orbit = true;
  }
  // Relative deltas keep rotating even when the cursor would reach a screen edge.
  canvas.addEventListener("mousemove", (e) => {
    if (pointer !== null) return;
    look(e.movementX, e.movementY);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerId !== pointer) return;
    look(e.clientX - x, e.clientY - y);
    x = e.clientX;
    y = e.clientY;
  });
  for (const name of [
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ] as const)
    canvas.addEventListener(name, (e) => {
      if (e.pointerId === pointer) cancelDrag();
    });
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const amount =
        e.deltaY *
        (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1);
      zoom = clamp(zoom * Math.exp(amount * 0.0015), 0.62, 2.4);
      orbit = true;
    },
    { passive: false },
  );
  canvas.addEventListener("dblclick", reset);
  window.addEventListener("blur", cancelDrag);
  window.addEventListener("keydown", (e) => {
    if (
      e.code === "KeyC" &&
      !e.repeat &&
      !document.querySelector("dialog[open]")
    )
      reset();
  });
  function update(car: T.Group, speed: number, dt: number, snap: boolean) {
    if (snap) reset();
    // Keep the orbit relative to the heading, independent of body roll.
    dir.set(0, 0, 1).applyQuaternion(car.quaternion).setY(0).normalize();
    back.lerp(dir, snap ? 1 : 1 - Math.exp(-9 * dt)).normalize();
    const pace = T.MathUtils.smoothstep(speed, 0, 38);
    const distance = 6.15 - pace * 0.45,
      height = 2.18 - pace * 0.38;
    const radius = Math.hypot(distance, height - 0.32) * zoom;
    const elevation = clamp(
      Math.atan2(height - 0.32, distance) + tilt,
      0.035,
      1.46,
    );
    const angle = Math.atan2(back.x, back.z) + yaw;
    dir.set(
      Math.sin(angle) * Math.cos(elevation),
      Math.sin(elevation),
      Math.cos(angle) * Math.cos(elevation),
    );
    target.copy(car.position);
    target.y += 0.32;
    camera.position.copy(target).addScaledVector(dir, radius);
    // Shorten the boom if a bank obstructs it, keeping clearance around the car.
    for (let i = 1; i <= 16; i++) {
      const t = i / 16,
        p = dir.lerpVectors(target, camera.position, t);
      if (ground(p.x, p.z) > p.y - 0.32) {
        camera.position.lerpVectors(
          target,
          camera.position,
          Math.min(1, Math.max(3 / radius, t - 1 / 16)),
        );
        camera.position.y = Math.max(
          camera.position.y,
          ground(camera.position.x, camera.position.z) + 0.65,
        );
        break;
      }
    }
    blend = T.MathUtils.damp(blend, orbit ? 1 : 0, 14, dt);
    target.addScaledVector(back, -4 * (1 - blend));
    camera.lookAt(target);
    camera.fov = T.MathUtils.damp(
      camera.fov,
      60 + 13 * pace,
      4,
      snap ? 10 : dt,
    );
    camera.updateProjectionMatrix();
  }
  return { update, cancelDrag };
}
