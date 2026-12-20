import * as T from "three";
import { config as c, generator } from "./config";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
export const states = [
  {
    name: "sun",
    sun: 2.45,
    light: 1.05,
    haze: 0.00185,
    cloud: 0.21,
    rain: 0,
    color: 0xd4e9f5,
  },
  {
    name: "cloud",
    sun: 1.15,
    light: 1.18,
    haze: 0.0031,
    cloud: 0.68,
    rain: 0,
    color: 0xbdced8,
  },
  {
    name: "rain",
    sun: 0.36,
    light: 0.86,
    haze: 0.007,
    cloud: 1,
    rain: 1,
    color: 0x8194a4,
  },
  {
    name: "fog",
    sun: 0.61,
    light: 1.15,
    haze: 0.015,
    cloud: 0.74,
    rain: 0,
    color: 0xc8d4d6,
  },
];
export function weather(
  root: T.Group,
  scene: T.Scene,
  sun: T.DirectionalLight,
  ambient: T.HemisphereLight,
  road: T.MeshStandardMaterial,
) {
  const rand = generator(937);
  const env = new HDRLoader().load(
    import.meta.env.BASE_URL + "assets/forest.hdr",
  );
  env.mapping = T.EquirectangularReflectionMapping;
  scene.environment = env;
  const fog = (scene.fog = new T.FogExp2(0xd4e9f5, 0.003));
  const noise = new Uint8Array(256 * 256).map(() => rand() * 255);
  const field = new T.DataTexture(noise, 256, 256, T.RedFormat);
  field.wrapS = field.wrapT = T.RepeatWrapping;
  field.magFilter = field.minFilter = T.LinearFilter;
  field.needsUpdate = true;
  const uniforms = {
    field: { value: field },
    horizon: { value: fog.color },
    coverage: { value: 0 },
    time: { value: 0 },
  };
  const sky = new T.Mesh(
    new T.SphereGeometry(c.viewDistance - 40, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec3 ray;
 void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 ray;
 uniform sampler2D field;
 uniform vec3 horizon;
 uniform float coverage,time;
 void main(){
 vec3 d=normalize(ray);
 vec2 uv=d.xz/(max(d.y,0.)+.08)*.015+vec2(time*.00035,0.);
 float n=0.;
 for(int i=0;i<5;i++){n+=texture2D(field,uv).r*pow(.5,float(i)+1.);uv*=2.12;}
 float cloud=smoothstep(.64,.91,n+coverage*.58);
 vec3 blue=mix(vec3(.065,.31,.68),horizon*.72,coverage);
 vec3 col=mix(blue,horizon*(1.3-.47*coverage+n*.26),cloud);
 gl_FragColor=vec4(mix(horizon,col,smoothstep(.0,.38,d.y)),1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  root.add(sky);
  const coords = new Float32Array(c.rainCount * 6);
  for (let i = 0; i < coords.length; i += 6) {
    coords[i] = rand() * 36 - 18;
    coords[i + 1] = rand() * 22;
    coords[i + 2] = rand() * 36 - 18;
  }
  const g = new T.BufferGeometry(),
    a = new T.BufferAttribute(coords, 3);
  g.setAttribute("position", a);
  const rain = new T.LineSegments(
    g,
    new T.LineBasicMaterial({
      color: 0xd2e8ff,
      transparent: true,
      depthWrite: false,
    }),
  );
  rain.frustumCulled = false;
  root.add(rain);
  let state = 0,
    elapsed = 0,
    period = interval();
  function interval() {
    return c.weatherMin + rand() * (c.weatherMax - c.weatherMin);
  }
  return (dt: number, p: T.Vector3) => {
    elapsed += dt;
    while (elapsed >= period) {
      elapsed -= period;
      state = (state + 1) % states.length;
      period = interval();
    }
    const from = states[state],
      to = states[(state + 1) % states.length];
    const t = T.MathUtils.smoothstep(elapsed, period - c.transition, period);
    const mix = (key: "sun" | "light" | "rain" | "cloud" | "haze") =>
      T.MathUtils.lerp(from[key], to[key], t);
    sun.intensity = mix("sun");
    ambient.intensity = mix("light");
    fog.color.set(from.color).lerp(new T.Color(to.color), t);
    fog.density = mix("haze");
    uniforms.coverage.value = mix("cloud");
    uniforms.time.value += dt;
    sky.position.copy(p);
    const wet = mix("rain");
    scene.environmentIntensity = 0.26 + wet * 0.12;
    road.roughness = 0.94 - 0.72 * wet;
    road.color.setScalar(0.43 - 0.23 * wet);
    rain.visible = wet > 0.001;
    if (!rain.visible) return;
    rain.position.copy(p);
    rain.position.y -= 5;
    rain.material.opacity = wet * 0.5;
    for (let i = 0; i < coords.length; i += 6) {
      coords[i + 1] = (coords[i + 1] + 22 - ((dt * 19) % 22)) % 22;
      coords[i + 3] = coords[i] + 0.055;
      coords[i + 4] = coords[i + 1] - 0.52;
      coords[i + 5] = coords[i + 2];
    }
    a.needsUpdate = true;
  };
}
