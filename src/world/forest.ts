import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import { config as c, generator } from "./config";
import { nearest, ground, stream, path } from "./land";
import { texture, item, instances } from "./assets";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
function meadow() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!,
    random = generator(979);
  for (let i = 0; i < 160; i++) {
    const x = 12 + random() * 104,
      top = 10 + random() * 102,
      lean = (x - 64) * 0.28 + random() * 17 - 8;
    ctx.fillStyle = ["#587230", "#98a445", "#779140", "#b3a451"][i % 4];
    ctx.beginPath();
    ctx.moveTo(x - 2, 128);
    ctx.lineTo(x + lean, top);
    ctx.lineTo(x + 2, 128);
    ctx.fill();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshLambertMaterial({
    map,
    side: T.DoubleSide,
    alphaTest: 0.38,
  });
}
export function forest(root: T.Group, world: R.World) {
  const rand = generator(),
    batches = new Map<number, T.Object3D[]>();
  const bark = new T.MeshStandardMaterial({ color: 0x55412f });
  const leaves = ["fir_tree_01", "pine_tree_01", "tree_small_02"].map(
    (name) =>
      new T.MeshLambertMaterial({
        map: texture(name + ".webp"),
        alphaTest: 0.32,
        side: T.DoubleSide,
      }),
  );
  // Dither individual crowns over the last stretch of visibility so a whole
  // square of trees never vanishes together on a bend.
  const cutoff = { value: c.treeDistance };
  for (const material of leaves) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.cutoff = cutoff;
      shader.fragmentShader =
        "uniform float cutoff;\n" +
        shader.fragmentShader.replace(
          "#include <alphatest_fragment>",
          `
        #include <alphatest_fragment>
        float fade=smoothstep(.65*cutoff,cutoff,length(vViewPosition));
        float threshold=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        if(fade>threshold)discard;
      `,
        );
    };
  }
  const stem = new T.CylinderGeometry(0.009, 0.018, 0.53, 6).translate(
    0,
    0.26,
    0,
  );
  const card = new T.PlaneGeometry().translate(0, 0.5, 0);
  const crown = mergeGeometries([card, card.clone().rotateY(Math.PI / 2)]);
  const tiles: {
    center: T.Vector3;
    trees: T.InstancedMesh;
    trunks: T.InstancedMesh;
  }[] = [];
  function plant(x: number, z: number, small = false) {
    const n = nearest(x, z),
      bank = Math.abs(x - stream(z));
    if (
      n.distance < (small ? 7 : 12) ||
      bank < 20 ||
      (Math.abs(x) < 38 && Math.abs(z) > 235) ||
      (x > -105 && x < 55 && z < -307 && z > -350)
    )
      return;
    const y = ground(x, z, n);
    const type = small ? 2 : rand() < 0.58 ? 0 : rand() < 0.62 ? 1 : 2;
    const h = small ? 1.1 + rand() * 2 : (type === 2 ? 7 : 12) + rand() * 12;
    const w = h * [0.48, 0.68, 0.85][type];
    const tree = item(
      new T.Vector3(x, y - (small ? 0.25 : 1.1), z),
      w,
      h,
      w,
      rand() * Math.PI,
    );
    const k = (Math.floor(x / 96) * 100 + Math.floor(z / 96)) * 10 + type;
    if (!batches.has(k)) batches.set(k, []);
    batches.get(k)!.push(tree);
    if (!small && n.distance < 42)
      world.createCollider(
        R.ColliderDesc.cylinder(4, 0.22).setTranslation(x, y + 3, z),
      );
  }
  for (let i = 0; i < c.trees; i++)
    plant(rand() * 1380 - 690, rand() * 1130 - 565);
  const rocks: T.Object3D[] = [],
    grass: T.Object3D[] = [];
  for (let i = 0; i < path.length; i++) {
    const a = path[i];
    for (const side of [-1, 1]) {
      const p = a.at(side * (9 + rand() * 30));
      plant(p.x, p.z, rand() < 0.4);
      if (Math.abs(a.p.x) < 38) continue;
      const q = a.at(side * (6.5 + rand() * 4));
      q.y = ground(q.x, q.z) - 0.1;
      if (rand() < 0.15) {
        const size = 0.45 + rand() * 0.85;
        rocks.push(item(q, size, 0.28 + rand() * 0.65, size * 0.72, i));
      } else grass.push(item(q, 1 + rand(), 0.25 + rand() * 0.55, 1, i));
    }
  }
  // Preserve roadside placement and add a sparser outer forest with an
  // irregular treeline. These trees share the instanced foliage materials.
  for (let i = 0; i < 42000; i++) {
    const x = rand() * 2400 - 1200,
      z = rand() * 2400 - 1200;
    if (Math.abs(x) < 690 && Math.abs(z) < 565) continue;
    if (ground(x, z) > 184 + rand() * 50) continue;
    plant(x, z);
  }
  for (const [key, items] of batches) {
    const type = ((key % 10) + 10) % 10;
    const trees = instances(root, crown, leaves[type], items);
    const trunks = instances(root, stem, bark, items);
    for (let i = 0; i < items.length; i++)
      trees.setColorAt(i, new T.Color().setScalar(0.52 + rand() * 0.55));
    trees.computeBoundingSphere();
    tiles.push({ center: trees.boundingSphere!.center, trees, trunks });
  }
  const boulders = instances(
    root,
    new T.DodecahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ map: texture("rock_face_03.jpg") }),
    rocks,
  );
  const weeds = instances(root, crown, meadow(), grass);
  return (p: T.Vector3, quality: number) => {
    cutoff.value = c.treeDistance * quality;
    for (const { center, trees, trunks } of tiles) {
      const d = center.distanceToSquared(p);
      trees.visible =
        d < (cutoff.value + trees.boundingSphere!.radius + 20) ** 2;
      trunks.visible = d < c.detailDistance ** 2;
      trees.castShadow = trunks.castShadow = d < 105 ** 2;
    }
    weeds.visible = quality > 0.72;
    boulders.castShadow = quality > 0.8;
  };
}
