import * as T from "three";
import { Parts, finish, carbon, alloy, recess, type Point } from "./coachwork";
import { config } from "./controller";

const rubber = finish(0x19191b, 0.03, 0.75),
  rim = finish(0x999ea6, 0.74, 0.21);
const rotor = finish(0x545457, 0.67, 0.43),
  caliper = finish(0xff340b, 0.35, 0.24);

export function wheel(p: T.Vector3) {
  const hub = new T.Group(),
    spin = new T.Group();
  hub.position.copy(p);
  hub.position.y = -0.12;
  hub.add(spin);
  const s = Math.sign(p.x),
    w = p.z > 0 ? 0.148 : 0.132;
  const parts = new Parts();
  // Revolve the tire cross section around the axle, including three tread grooves.
  const profile = [
    [0.25, -w],
    [0.297, -w],
    [0.326, -w + 0.012],
    [0.34, -w + 0.036],
  ];
  for (const x of [-0.06, 0, 0.06])
    profile.push(
      [0.34, x - 0.005],
      [0.334, x - 0.004],
      [0.334, x + 0.004],
      [0.34, x + 0.005],
    );
  profile.push(
    [0.34, w - 0.036],
    [0.326, w - 0.012],
    [0.297, w],
    [0.25, w],
    [0.25, -w],
  );
  const tire = new T.LatheGeometry(
    profile.map(([r, x]) => new T.Vector2((r * config.radius) / 0.34, x)),
    64,
  ).rotateZ(-Math.PI / 2);
  parts.add(rubber, tire);
  function disc(mat: T.Material, r: number, depth: number, x: number) {
    parts.add(
      mat,
      new T.CylinderGeometry(r, r, depth, 56)
        .rotateZ(Math.PI / 2)
        .translate(s * x, 0, 0),
    );
  }
  function ring(mat: T.Material, r: number, t: number, x: number) {
    parts.add(
      mat,
      new T.TorusGeometry(r, t, 7, 60)
        .rotateY(Math.PI / 2)
        .translate(s * x, 0, 0),
    );
  }
  disc(recess, 0.255, w, 0.0);
  disc(rotor, 0.207, 0.018, w - 0.052);
  ring(carbon, 0.249, 0.014, w - 0.008);
  ring(alloy, 0.252, 0.004, w + 0.004);
  ring(rubber, 0.298, 0.002, w);
  ring(rim, 0.212, 0.002, w - 0.045);
  const polar = (x: number, r: number, a: number): Point => [
    s * x,
    Math.cos(a) * r,
    Math.sin(a) * r,
  ];
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4;
    for (const sign of [-1, 1]) {
      const b = a + sign * 0.225;
      const inner = polar(w - 0.013, 0.047, a + 0.08 * sign),
        outer = polar(w + 0.001, 0.243, b);
      const mid = new T.Vector3(...inner).lerp(new T.Vector3(...outer), 0.5);
      const heading = Math.atan2(outer[2] - inner[2], outer[1] - inner[1]);
      parts.box(rim, mid.toArray(), [0.027, 0.208, 0.024], 0.004, [
        heading,
        0,
        0,
      ]);
      parts.pipe(alloy, 0.0035, [
        polar(w + 0.001, 0.052, a + 0.08 * sign),
        polar(w + 0.015, 0.244, b),
      ]);
    }
    parts.add(
      alloy,
      new T.CylinderGeometry(0.007, 0.007, 0.012, 6)
        .rotateZ(Math.PI / 2)
        .translate(...polar(w + 0.004, 0.036, a)),
    );
  }
  for (let j = 0; j < 40; j++)
    for (const r of [0.162, 0.19])
      parts.add(
        recess,
        new T.CircleGeometry(0.004, 6)
          .rotateY(Math.PI / 2)
          .translate(...polar(w - 0.042, r, (j * Math.PI) / 20 + r)),
      );
  disc(carbon, 0.058, 0.042, w - 0.018);
  disc(alloy, 0.024, 0.009, w + 0.005);
  parts.assemble(spin);
  // The brake caliper steers with the hub but does not spin with the wheel.
  const fixed = new Parts();
  fixed.box(caliper, [s * (w - 0.037), 0, 0.17], [0.042, 0.17, 0.066], 0.015);
  fixed.assemble(hub);
  return { hub, spin };
}
