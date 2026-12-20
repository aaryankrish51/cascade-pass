export const step = 1 / 60;
export function loop(
  tick: () => void,
  draw: (alpha: number, dt: number) => void,
) {
  let last = performance.now(),
    remaining = 0;
  document.addEventListener("visibilitychange", () => {
    last = performance.now();
    remaining = 0;
  });
  function frame(now: number) {
    if (document.hidden) {
      requestAnimationFrame(frame);
      return;
    }
    // Keep real-time pace on slow frames while bounding work after a long stall.
    const dt = Math.max(0, (now - last) / 1000);
    last = now;
    remaining += Math.min(dt, 1);
    while (remaining >= step) {
      tick();
      remaining -= step;
    }
    draw(remaining / step, dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
