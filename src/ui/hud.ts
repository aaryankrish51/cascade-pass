const speed = document.querySelector("b")!,
  fps = document.querySelector("small")!;
let frames = 0,
  time = 0;
export function hud(ms: number, dt: number) {
  speed.textContent = String(Math.round(ms * 3.6));
  frames++;
  time += dt;
  if (time >= 0.5) {
    fps.textContent = Math.round(frames / time) + " FPS";
    frames = time = 0;
  }
}
