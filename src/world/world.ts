import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import { terrain } from "./terrain";
import { forest } from "./forest";
import { road } from "./road";
import { weather } from "./weather";
import { wildlife } from "./wildlife";
import { river } from "./river";
import { spawnPose } from "./land";
import { config } from "./config";
import type { graphics } from "../core/renderer";

export function mountain(view: ReturnType<typeof graphics>, physics: R.World) {
  const root = new T.Group(),
    { scene, sun, ambient } = view;
  scene.add(root);
  const before = new Set<number>();
  physics.forEachCollider((c) => before.add(c.handle));
  const asphalt = road(root, physics),
    land = terrain(root, physics),
    trees = forest(root, physics);
  const animals = wildlife(root),
    water = river(root),
    sky = weather(root, scene, sun, ambient, asphalt);
  const colliders: R.Collider[] = [];
  physics.forEachCollider((c) => {
    if (!before.has(c.handle)) colliders.push(c);
  });
  let frames = 0,
    elapsed = 0,
    quality = 1;
  return {
    spawnPose,
    update(dt: number, p: T.Vector3) {
      frames++;
      elapsed += dt;
      if (elapsed > 3) {
        const fps = frames / elapsed;
        quality = T.MathUtils.clamp(
          quality + (fps < config.targetFPS ? -0.15 : fps > 56 ? 0.05 : 0),
          0.65,
          1,
        );
        view.scale(quality);
        frames = elapsed = 0;
      }
      land(p);
      trees(p, quality);
      water(dt);
      animals(dt, p);
      sky(dt, p);
    },
    dispose() {
      for (const collider of colliders) physics.removeCollider(collider, false);
      scene.remove(root);
      root.traverse((o) => {
        if (
          o instanceof T.Mesh ||
          o instanceof T.Points ||
          o instanceof T.Line
        ) {
          if (o instanceof T.InstancedMesh) o.dispose();
          o.geometry.dispose();
          for (const value of Object.values(o.material))
            if (value instanceof T.Texture) value.dispose();
          if (o.material instanceof T.ShaderMaterial)
            o.material.uniforms.field.value.dispose();
          o.material.dispose();
        }
      });
      scene.environment?.dispose();
      scene.environment = null;
    },
  };
}
