import { config } from "../world/config";
import * as T from "three";
export function graphics() {
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  document.body.append(renderer.domElement);
  const scene = new T.Scene();
  scene.background = new T.Color(0xa6dafa);
  scene.fog = new T.FogExp2(0xc9e8ff, 0.003);
  const sun = new T.DirectionalLight(0xffefd9, 2.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -26,
    right: 26,
    top: 26,
    bottom: -26,
    near: 1,
    far: 85,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.014;
  const ambient = new T.HemisphereLight(0xe2eeff, 0xffe0ac, 1.1);
  scene.add(sun, sun.target, ambient);
  const camera = new T.PerspectiveCamera(57, 1, 0.1, config.viewDistance);
  let scale = 1;
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25) * scale);
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();
  return {
    canvas: renderer.domElement,
    scene,
    sun,
    ambient,
    scale(value: number) {
      if (value !== scale) {
        scale = value;
        resize();
      }
    },
    camera,
    render(p: T.Vector3) {
      sun.target.position.copy(p);
      sun.position.set(p.x - 23, p.y + 32, p.z - 14);
      renderer.render(scene, camera);
    },
  };
}
