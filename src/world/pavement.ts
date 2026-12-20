import * as T from "three";
import { texture, geometry } from "./assets";
import { length, path, stream } from "./land";

export const onBridge = (i: number) =>
  Math.abs(path[i].p.x - stream(path[i].p.z)) < 34;

// Store lateral offset and distance along the route in metres. This keeps
// painted lines on the pavement at every viewing distance, without z-fighting.
export function pavement(half: number) {
  const normalMap = texture("asphalt_nor_gl.jpg"),
    roughnessMap = texture("asphalt_rough.jpg");
  normalMap.colorSpace = roughnessMap.colorSpace = T.NoColorSpace;
  for (const map of [normalMap, roughnessMap]) {
    map.repeat.set(1 / 5.5, 1 / 5.5);
    map.offset.x = 0.44;
  }
  const mat = new T.MeshStandardMaterial({
    map: texture("asphalt_02.jpg"),
    normalMap,
    normalScale: new T.Vector2(0.42, 0.42),
    roughnessMap,
    roughness: 0.94,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.laneWidth = { value: Math.min(3.65, half - 0.46) };
    shader.uniforms.edge = { value: half };
    shader.fragmentShader =
      "uniform float laneWidth, edge;\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
 // Combine fine stone, longitudinal seams and a second broad layer of fading.
 vec2 roadUV = vMapUv;
 float offsetM = abs(roadUV.x);
 vec2 aggregateUV = roadUV / 5.5 + vec2(.44,0.);
 vec3 aggregate = texture2D(map,aggregateUV).rgb;
 float pebble = texture2D(map,roadUV.yx*.61).r;
 float wear = texture2D(map,roadUV*vec2(.42,.052)+.17).g;
 float mottling = clamp(5.*(wear-.082),-.24,.28);
 float tracks = abs(abs(offsetM-laneWidth*.5+.08*sin(roadUV.y*.24))-.83);
 float rut = 1.-smoothstep(.035,.48,tracks);
 float verge = smoothstep(laneWidth+.08,edge,offsetM+pebble*.4);
 vec3 base = diffuseColor.rgb*(aggregate*vec3(.93,1.,1.08)+vec3(.014));
 base *= (1.+mottling+.95*(pebble-.08))*(1.-.235*rut);
 base = mix(base,vec3(.152,.121,.092)*(.25+pebble*7.),verge*.89);
 // Anti-aliased chipped edges on double amber and solid white markings.
 float aa = clamp(fwidth(roadUV.x)*.55,.002,.18);
 float chip = (pebble-.085)*.095;
 float center = 1.-smoothstep(.059-aa,.059+aa,abs(offsetM-.121)+chip);
 float stripe = 1.-smoothstep(.074-aa,.074+aa,abs(offsetM-laneWidth)+chip);
 float pigment = clamp(.72+2.3*(pebble-.08)+mottling*.6,.25,.95);
 float wetRoad = clamp((.94-roughness)/.72,0.,1.);
 vec3 ink = mix(vec3(.98,.49,.036),vec3(.89,.87,.77),stripe);
 float marking=max(center,stripe)*pigment;
 diffuseColor.rgb=mix(base,ink*(1.-.37*wetRoad),marking);
 `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `
 #include <roughnessmap_fragment>
 // Tire paths polish before the shoulder. Keep the gravel matte in rain.
 roughnessFactor=clamp(roughnessFactor*(1.14-rut*.18)+verge*.21+marking*.06+wetRoad*mottling*.32,.13,.99);
 `,
        );
  };
  const v: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  path.forEach(({ at }, i) => {
    v.push(...at(-half).toArray(), ...at(half).toArray());
    const t = (i * length) / (path.length - 1);
    uv.push(-half, t, half, t);
    const k = i * 2;
    if (i < path.length - 1) idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  });
  const mesh = new T.Mesh(geometry(v, idx, uv), mat);
  mesh.receiveShadow = true;
  return mesh;
}

export function shoulders(half: number) {
  const v: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < path.length; i++) {
      const k = v.length / 3;
      const t = (i * length) / (path.length - 1);
      const width =
        1.08 + 0.21 * Math.sin(t * 0.63) + 0.13 * Math.cos(t * 1.81);
      const a = path[i];
      v.push(
        ...a.at(s * half).toArray(),
        ...a.at(s * (half + width), -0.22).toArray(),
      );
      uv.push(0, t / 3, width / 3, t / 3);
      if (i === path.length - 1 || onBridge(i)) continue;
      if (s > 0) idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      else idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  const map = texture("gravel_floor.jpg");
  const mesh = new T.Mesh(
    geometry(v, idx, uv),
    new T.MeshStandardMaterial({
      map,
      bumpMap: map,
      bumpScale: 0.032,
      color: 0xbabfc3,
      roughness: 1,
    }),
  );
  mesh.receiveShadow = true;
  return mesh;
}
