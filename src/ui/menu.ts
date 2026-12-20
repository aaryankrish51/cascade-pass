import { clearInput } from "../core/input";

export function menu(
  canvas: HTMLCanvasElement,
  cancelDrag: () => void,
  onPlay: (active: boolean) => void,
) {
  const overlay = document.querySelector<HTMLElement>("#menu")!;
  const play = document.querySelector<HTMLButtonElement>("#play")!;
  const label = play.querySelector("span")!;
  const guide = document.querySelector<HTMLButtonElement>("#guide")!;
  const help = document.querySelector("dialog")!;
  const modal = () => document.querySelector<HTMLDialogElement>("dialog[open]");
  const pause = document.querySelector<HTMLButtonElement>("#pause")!;
  const hud = document.querySelector("aside")!;
  const status = document.querySelector<HTMLElement>("#status")!;
  let running = false,
    held = false;

  let locked = false;
  async function captureMouse() {
    if (!running || document.pointerLockElement === canvas) return;
    try {
      await canvas.requestPointerLock?.();
    } catch {
      // Embedded browsers may block locking. Mouse movement still works over the canvas.
    }
  }
  document.addEventListener("pointerlockchange", () => {
    const wasLocked = locked;
    locked = document.pointerLockElement === canvas;
    if (locked && !running) document.exitPointerLock();
    // Browsers can handle Escape themselves without dispatching a key event.
    if (wasLocked && !locked && running) toggle();
  });
  canvas.addEventListener("click", captureMouse);
  window.addEventListener("blur", () => {
    if (running) toggle();
  });

  function toggle() {
    if (modal()) return;
    clearInput();
    cancelDrag();
    running = !running;
    onPlay(running);

    overlay.hidden = running;
    hud.hidden = !running;
    pause.hidden = !running || matchMedia("(pointer: fine)").matches;
    if (!running) {
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      label.textContent = "Resume drive";
      status.textContent = "Drive paused";
      play.focus({ preventScroll: true });
    } else {
      if (document.activeElement instanceof HTMLElement)
        document.activeElement.blur();
      if (matchMedia("(any-pointer: fine)").matches) void captureMouse();
    }
  }
  label.textContent = "Start drive";
  play.disabled = false;
  play.onclick = pause.onclick = toggle;
  guide.onclick = () => help.showModal();
  window.addEventListener("keydown", (e) => {
    if (modal() || e.repeat) return;
    if (
      (e.code === "Escape" && running) ||
      (e.code === "Enter" &&
        !running &&
        !(document.activeElement instanceof HTMLButtonElement))
    ) {
      e.preventDefault();
      toggle();
    }
  });
  return () => {
    const pad = navigator
      .getGamepads?.()
      .find((p) => p?.mapping === "standard");
    const pressed = !!pad?.buttons[9]?.pressed;
    if (pressed && !held && document.hasFocus()) {
      if (modal()) modal()?.close();
      else toggle();
    }
    held = pressed;
    return running;
  };
}
