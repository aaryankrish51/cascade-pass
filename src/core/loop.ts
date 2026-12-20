export const step = 1 / 60;
// Run two seconds of vehicle motion per real second. Weather and FPS stay on wall time.
export const drivingRate = 2;
export function loop(
  tick: () => void,
  draw: (alpha: number, dt: number) => void,
  active: () => boolean = () => true,
) {
  let last = performance.now(),
    remaining = 0;
  document.addEventListener("visibilitychange", () => {
    last = performance.now();
    remaining = 0;
  });
  function frame(now: number) {
    if (document.hidden || !active()) {
      last = now;
      requestAnimationFrame(frame);
      return;
    }
    // Keep the selected driving pace on slow frames while bounding work after a long stall.
    const dt = Math.max(0, (now - last) / 1000);
    last = now;
    remaining += Math.min(dt, 1) * drivingRate;
    while (remaining >= step) {
      tick();
      remaining -= step;
    }
    draw(remaining / step, dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
