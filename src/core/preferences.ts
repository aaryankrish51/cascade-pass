const key = "cascade-pass.preferences.v1";
export const defaults = {
  mouse: 100,
  steering: 100,
  master: 65,
  engine: 75,
  music: 35,
  musicOn: true,
};
export type Preferences = typeof defaults;
export const ranges = {
  mouse: [20, 250],
  steering: [50, 150],
  master: [0, 100],
  engine: [0, 100],
  music: [0, 100],
} as const;
export type Slider = keyof typeof ranges;
export const sliders = Object.keys(ranges) as Slider[];

export function restore(raw: string | null): Preferences {
  const result = { ...defaults };
  try {
    const data = JSON.parse(raw ?? "{}");
    for (const k of sliders) {
      const [min, max] = ranges[k];
      if (Number.isFinite(data[k]))
        result[k] = Math.max(min, Math.min(max, Math.round(data[k])));
    }
    if (typeof data.musicOn === "boolean") result.musicOn = data.musicOn;
  } catch {
    /* Ignore corrupted preferences. */
  }
  return result;
}
export function loadPreferences() {
  try {
    return restore(localStorage.getItem(key));
  } catch {
    return { ...defaults };
  }
}
export function savePreferences(settings: Preferences) {
  try {
    localStorage.setItem(key, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}
