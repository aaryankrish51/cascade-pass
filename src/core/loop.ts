export const step = 1 / 60;
export function loop(
  tick: () => void,
  draw: (alpha: number, dt: number) => void,
) {
  let last = performance.now(),
    remaining = 0;
  function frame(now: number) {
    // Limit catch-up after a suspended tab.
    const dt = Math.max(0, (now - last) / 1000);
    last = now;
    remaining += Math.min(dt, 0.2);
    while (remaining >= step) {
      tick();
      remaining -= step;
    }
    draw(remaining / step, dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
