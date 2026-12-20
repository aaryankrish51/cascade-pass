import { clearInput } from "../core/input";

export function menu(cancelDrag: () => void) {
  const overlay = document.querySelector<HTMLElement>("#menu")!;
  const play = document.querySelector<HTMLButtonElement>("#play")!;
  const label = play.querySelector("span")!;
  const guide = document.querySelector<HTMLButtonElement>("#guide")!;
  const help = document.querySelector("dialog")!;
  const pause = document.querySelector<HTMLButtonElement>("#pause")!;
  const hud = document.querySelector("aside")!;
  const status = document.querySelector<HTMLElement>("#status")!;
  let running = false,
    started = false,
    held = false;

  function toggle() {
    if (help.open) return;
    clearInput();
    cancelDrag();
    running = !running;
    started = true;
    overlay.hidden = running;
    hud.hidden = pause.hidden = !running;
    if (!running) {
      label.textContent = "Resume drive";
      status.textContent = "Drive paused";
      play.focus({ preventScroll: true });
    } else if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur();
  }
  label.textContent = "Start drive";
  play.disabled = false;
  play.onclick = pause.onclick = toggle;
  guide.onclick = () => help.showModal();
  window.addEventListener("keydown", (e) => {
    if (help.open || e.repeat) return;
    if (
      (e.code === "Escape" && started) ||
      (e.code === "Enter" && !running && document.activeElement !== guide)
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
      if (help.open) help.close();
      else toggle();
    }
    held = pressed;
    return running;
  };
}
