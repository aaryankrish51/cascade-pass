const keys = new Set<string>();
let reset = false,
  held = false;
export function clearInput() {
  keys.clear();
  reset = false;
}
window.addEventListener("keydown", (e) => {
  if (!document.querySelector<HTMLElement>("#menu")?.hidden) return;
  if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
  keys.add(e.code);
  if (e.code === "KeyR" && !e.repeat) reset = true;
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => keys.clear());

export function input() {
  const pad =
    (document.hasFocus() &&
      navigator.getGamepads?.().find((p) => p?.mapping === "standard")) ||
    null;
  const axis = pad?.axes[0] ?? 0;
  const stick = (Math.sign(axis) * Math.max(0, Math.abs(axis) - 0.1)) / 0.9;
  const key = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  const button = (i: number) => pad?.buttons[i]?.value ?? 0;
  const restart = reset || (!held && button(3) > 0);
  held = button(3) > 0;
  reset = false;
  return {
    restart,
    steer: key("KeyD", "ArrowRight") - key("KeyA", "ArrowLeft") || stick,
    drive:
      Math.max(key("KeyW", "ArrowUp"), button(7)) -
      Math.max(key("KeyS", "ArrowDown"), button(6)),
    hand: keys.has("Space") || button(0) > 0,
  };
}
