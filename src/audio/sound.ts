import type { Preferences } from "../core/preferences";

// Approximate crank speed with an automatic gearbox, including hysteresis to
// avoid hunting between gears at constant road speed. Audio only.
const limits = [54, 86, 123, 161, 208];
export function transmission(kmh: number, gear: number) {
  while (gear < limits.length - 1 && kmh > limits[gear]) gear++;
  while (gear > 0 && kmh < limits[gear - 1] * 0.81) gear--;
  return { gear, rpm: Math.min(8400, 900 + (kmh / limits[gear]) * 6950) };
}

function synth(ctx: AudioContext, settings: Preferences) {
  function bus(dest: AudioNode) {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(dest);
    return gain;
  }
  const master = bus(ctx.destination),
    car = bus(master),
    music = bus(master);
  const revs = bus(car),
    wind = bus(car);
  const exhaust = ctx.createBiquadFilter();
  exhaust.type = "lowpass";
  exhaust.Q.value = 0.52;
  exhaust.connect(revs);
  // Two slightly detuned banks with a prominent fourth firing harmonic.
  const spectrum = [
    0, 0.17, 0.42, 0.15, 1, 0.15, 0.35, 0.09, 0.52, 0.04, 0.18, 0.06, 0.21,
    0.03, 0.06, 0.03, 0.08,
  ];
  const wave = ctx.createPeriodicWave(
    new Float32Array(spectrum.length),
    Float32Array.from(spectrum),
  );
  const banks = [-5, 5].map((detune) => {
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(wave);
    osc.frequency.value = 15;
    osc.detune.value = detune;
    osc.connect(exhaust);
    osc.start();
    return osc;
  });
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 0.7;
  noise.connect(filter).connect(wind);
  noise.start();
  const song = ctx.createBufferSource();
  song.loop = true;
  song.connect(music);
  fetch(import.meta.env.BASE_URL + "assets/afterglow.mp3")
    .then((r) => r.arrayBuffer())
    .then((data) => ctx.decodeAudioData(data))
    .then((decoded) => {
      song.buffer = decoded;
      song.start();
    })
    .catch(() => console.warn("Music unavailable"));
  function set(param: AudioParam, value: number, lag = 0.04) {
    param.setTargetAtTime(value, ctx.currentTime, lag);
  }
  function mix() {
    set(master.gain, settings.master / 100);
    set(car.gain, settings.engine / 100);
    set(music.gain, settings.musicOn ? settings.music / 100 : 0);
  }
  let gear = 0;
  function update(speed: number, load: number, hand: boolean) {
    const kmh = speed * 3.6;
    const drive = transmission(kmh, gear);
    const shift = drive.gear !== gear;
    gear = drive.gear;
    for (const osc of banks)
      set(osc.frequency, (drive.rpm + load * 220) / 60, shift ? 0.09 : 0.045);
    set(exhaust.frequency, 240 + drive.rpm * 0.18 + load * 1300);
    set(revs.gain, 0.065 + 0.12 * load + 0.044 * Math.min(1, kmh / 120));
    set(filter.frequency, hand ? 1800 : 330 + kmh * 4);
    set(wind.gain, Math.min(0.21, speed * (hand ? 0.025 : 0.003)));
  }
  mix();
  update(0, 0, false);
  return { mix, update };
}

export function sound(settings: Preferences) {
  let ctx: AudioContext | undefined,
    graph: ReturnType<typeof synth> | undefined;
  let playing = false;
  function unlock() {
    if (!playing || !window.AudioContext) return;
    if (!ctx) {
      ctx = new AudioContext();
      graph = synth(ctx, settings);
    }
    if (ctx.state !== "running") void ctx.resume().catch(() => {});
  }
  // Gamepads cannot unlock audio in browsers requiring a user gesture.
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
  return {
    play(active: boolean) {
      playing = active;
      if (active) unlock();
      else if (ctx) void ctx.suspend().catch(() => {});
    },
    mix() {
      graph?.mix();
    },
    update(speed: number, load: number, hand: boolean) {
      graph?.update(speed, load, hand);
    },
  };
}
