import {
  defaults,
  ranges,
  savePreferences,
  sliders,
  type Preferences,
  type Slider,
} from "../core/preferences";
import type { sound } from "../audio/sound";

const names: Record<Slider, string> = {
  mouse: "Mouse sensitivity",
  steering: "Steering sensitivity",
  master: "Master volume",
  engine: "Car volume",
  music: "Music volume",
};

export function settingsPanel(
  prefs: Preferences,
  audio: ReturnType<typeof sound>,
) {
  const panel = document.querySelector<HTMLDialogElement>("#options")!;
  const toggle = panel.querySelector<HTMLInputElement>("#musicOn")!;
  const preview = panel.querySelector<HTMLButtonElement>("#preview")!;
  const rows = sliders.map((key) => {
    const label = document.createElement("label"),
      range = document.createElement("input"),
      value = document.createElement("output");
    range.type = "range";
    range.id = key;
    range.min = String(ranges[key][0]);
    range.max = String(ranges[key][1]);
    range.step = "5";
    range.setAttribute("aria-label", names[key]);
    value.htmlFor.add(key);
    label.append(names[key], value, range);
    panel
      .querySelector(
        key === "mouse" || key === "steering" ? "#handling" : "#audio",
      )!
      .append(label);
    range.oninput = () => {
      prefs[key] = range.valueAsNumber;
      apply();
    };
    return { range, value, key };
  });
  function render() {
    toggle.checked = prefs.musicOn;
    for (const { range, value, key } of rows) {
      range.value = String(prefs[key]);
      value.textContent = prefs[key] + "%";
      range.setAttribute("aria-valuetext", value.textContent);
      range.disabled = key === "music" && !prefs.musicOn;
    }
  }
  function apply() {
    render();
    audio.mix();
    panel.querySelector<HTMLElement>("#storage-note")!.hidden =
      savePreferences(prefs);
  }
  function listen(active: boolean) {
    preview.setAttribute("aria-pressed", String(active));
    preview.textContent = active ? "Stop preview" : "Preview sound";
    audio.play(active);
    if (active) audio.update(14, 0.5, false);
  }
  toggle.onchange = () => {
    prefs.musicOn = toggle.checked;
    apply();
  };
  preview.onclick = () =>
    listen(preview.getAttribute("aria-pressed") !== "true");
  panel.querySelector<HTMLButtonElement>("#defaults")!.onclick = () => {
    Object.assign(prefs, defaults);
    apply();
  };
  document.querySelector<HTMLButtonElement>("#settings")!.onclick = () =>
    panel.showModal();
  panel.onclose = () => listen(false);
  window.addEventListener("blur", () => {
    if (panel.open) listen(false);
  });
  render();
}
