import * as T from "three";
export function texture(name: string) {
  const map = new T.TextureLoader().load(
    import.meta.env.BASE_URL + "assets/" + name,
  );
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
export function geometry(vertices: number[], indices: number[], uv: number[]) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
export function instances(
  parent: T.Object3D,
  g: T.BufferGeometry,
  m: T.Material,
  items: T.Object3D[],
) {
  const mesh = new T.InstancedMesh(g, m, items.length);
  items.forEach((obj, i) => {
    obj.updateMatrix();
    mesh.setMatrixAt(i, obj.matrix);
  });
  parent.add(mesh);
  return mesh;
}
export function item(p: T.Vector3, x: number, y: number, z: number, yaw = 0) {
  const o = new T.Object3D();
  o.position.copy(p);
  o.scale.set(x, y, z);
  o.rotation.y = yaw;
  return o;
}
