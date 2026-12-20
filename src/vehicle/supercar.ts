import * as T from "three";
import {
  Parts,
  paint,
  glass,
  carbon,
  alloy,
  recess,
  brake,
  led,
  type Point,
} from "./coachwork";

const { lerp, smoothstep } = T.MathUtils;
const nose = -2.26,
  tail = 2.2;
// Stations define width, centre height and shoulder height, front to rear.
const stations = [
  [nose, 0.87, 0.485, 0.495],
  [-2.08, 0.97, 0.545, 0.61],
  [-1.7, 1.023, 0.596, 0.76],
  [-1.34, 1.036, 0.63, 0.822],
  [-1, 1.004, 0.664, 0.774],
  [-0.63, 0.966, 0.69, 0.713],
  [0, 0.949, 0.703, 0.706],
  [0.54, 0.982, 0.726, 0.769],
  [1, 1.033, 0.75, 0.845],
  [1.4, 1.056, 0.764, 0.892],
  [1.84, 1.025, 0.795, 0.85],
  [tail, 0.946, 0.835, 0.812],
];
function value(z: number, col: number) {
  let i = 0;
  while (i < stations.length - 2 && z > stations[i + 1][0]) i++;
  const a = stations[i],
    b = stations[i + 1],
    l = stations[Math.max(0, i - 1)],
    r = stations[Math.min(stations.length - 1, i + 2)];
  const d = b[0] - a[0],
    t = (z - a[0]) / d;
  const m = (b[col] - l[col]) / (b[0] - l[0]),
    n = (r[col] - a[col]) / (r[0] - a[0]);
  return (
    lerp(a[col], b[col], t * t * (3 - 2 * t)) +
    d * t * (1 - t) * (m * (1 - t) - n * t)
  );
}
const width = (z: number) => value(z, 1);
function deck(z: number, x: number) {
  const u = Math.abs(x) / width(z);
  return (
    lerp(value(z, 2), value(z, 3), smoothstep(u, 0.42, 0.88)) -
    0.066 * smoothstep(u, 0.89, 1)
  );
}
function bottom(z: number) {
  const d = Math.abs(Math.abs(z) - 1.34);
  return d < 0.392 ? 0.34 + Math.sqrt(0.392 ** 2 - d * d) : 0.145;
}
function sideX(z: number, v: number) {
  const flare = 1 - smoothstep(Math.abs(Math.abs(z) - 1.34), 0.37, 0.56);
  return (
    width(z) -
    (0.063 * (1 - flare) + 0.008) * v +
    0.012 * Math.sin(v * Math.PI * 2)
  );
}
function flank(z: number, v: number, s: number): Point {
  return [s * sideX(z, v), lerp(deck(z, width(z)), bottom(z), v), z];
}
// The glasshouse narrows towards the roof and tapers over the rear deck.
function canopy(z: number, u: number): Point {
  const h =
    0.65 +
    0.557 * smoothstep(z, -1.06, -0.02) -
    0.48 * smoothstep(z, 0.34, 1.64);
  const w =
    0.805 - 0.066 * smoothstep(z, -1, 0) - 0.077 * smoothstep(z, 0.35, 1.6);
  const edge = 0.645 + 0.09 * smoothstep(z, 0, 1.3);
  return [w * u, lerp(h, edge, 0.15 * u * u + 0.85 * Math.abs(u) ** 7), z];
}
export function supercar() {
  const body = new T.Group(),
    b = new Parts();
  body.name = "Solstice GT";
  body.position.y = -0.46;
  b.surface(paint, 144, 48, (t, v) => {
    const z = lerp(nose, tail, t),
      x = width(z) * (2 * v - 1);
    return [x, deck(z, x), z];
  });
  b.box(recess, [0, 0.15, 0], [1.51, 0.07, 4.28], 0.032);
  b.surface(glass, 66, 42, (u, v) => canopy(lerp(-1.06, 1.64, u), 2 * v - 1));
  b.surface(paint, 16, 30, (u, v) => {
    const z = lerp(
      -0.16 + 0.09 * (2 * v - 1) ** 2,
      0.485 - 0.055 * (2 * v - 1) ** 2,
      u,
    );
    const [x, y] = canopy(z, (2 * v - 1) * 0.83);
    return [x, y + 0.009, z];
  });
  for (const s of [-1, 1]) {
    // Split at each arch so no triangles stretch across the wheel openings.
    const cuts = [nose, -1.732, -0.948, 0.948, 1.732, tail];
    for (let i = 0; i < 5; i++) {
      const zAt = (t: number) =>
        lerp(
          cuts[i] + 0.00001,
          cuts[i + 1] - 0.00001,
          i % 2 ? 0.5 - 0.5 * Math.cos(t * Math.PI) : t,
        );
      b.surface(paint, 48, 10, (t, v) => flank(zAt(t), v, s));
      if (i % 2) {
        b.surface(recess, 48, 1, (t, v) => {
          const z = zAt(t);
          return [s * lerp(sideX(z, 1), 0.69, v), bottom(z) - 0.002, z];
        });
        b.surface(recess, 48, 1, (t, v) => [
          s * 0.69,
          lerp(0.16, bottom(zAt(t)), v),
          zAt(t),
        ]);
        const arch: Point[] = [];
        for (let j = 0; j <= 40; j++) {
          const z = zAt(j / 40);
          arch.push([s * (sideX(z, 1) + 0.003), bottom(z), z]);
        }
        b.pipe(carbon, 0.009, arch, false);
        for (const edge of [0, 1]) {
          const z = zAt(edge);
          b.panel(recess, [
            [s * 0.69, 0.14, z],
            [s * 0.69, 0.35, z],
            [s * width(z), 0.35, z],
            [s * sideX(z, 1), 0.14, z],
          ]);
        }
      }
    }
    // Roof rails, windshield seals and the flying rear pillars.
    const rail: Point[] = [],
      seal: Point[] = [];
    for (let j = 0; j <= 28; j++) {
      const z = lerp(-0.95, 1.38, j / 28);
      const [x, y] = canopy(
        z,
        s * lerp(0.93, 0.816, smoothstep(z, -0.95, -0.15)),
      );
      rail.push([x, y + 0.004, z]);
      seal.push(canopy(z, s * 0.977));
    }
    b.pipe(paint, 0.024, rail);
    b.pipe(carbon, 0.012, seal);
    b.surface(paint, 28, 8, (t, v) => {
      const z = lerp(0.42, 1.68, t);
      const [x, y] = canopy(z, s * (0.817 - t * 0.08));
      const outer = width(z) * (0.77 + 0.055 * t);
      return [
        lerp(x, s * outer, v),
        lerp(y + 0.018, deck(z, outer), v) + 0.035 * Math.sin(v * Math.PI),
        z,
      ];
    });
    b.pipe(carbon, 0.018, [
      canopy(0.37, s * 0.82),
      canopy(0.45, s * 0.94),
      canopy(0.49, s),
    ]);
    // Paired graphite stripes follow the actual surface of each panel.
    for (const [start, end, roof] of [
      [nose, -0.965, 0],
      [-0.151, 0.478, 1],
      [1.43, tail, 0],
    ]) {
      b.surface(carbon, 28, 2, (t, v) => {
        const z = lerp(start, end, t),
          x = s * (0.035 + v * 0.126);
        return [
          x,
          roof ? canopy(z, x / 0.74)[1] + 0.012 : deck(z, x) + 0.003,
          z,
        ];
      });
    }
    for (let i = 0; i < 5; i++) {
      const z = 0.82 + i * 0.126;
      const y = canopy(z, 0)[1];
      b.box(
        carbon,
        [s * 0.235, y + 0.009, z],
        [0.442, 0.024, 0.063],
        0.009,
        [0.46, 0, 0],
      );
    }
    // Recessed side intake with a blade, door shut line and carbon sill.
    const sidePoint = (z: number, v: number): Point => {
      const [x, y] = flank(z, v, s);
      return [x + s * 0.012, y, z];
    };
    b.surface(recess, 20, 6, (u, v) =>
      sidePoint(lerp(0.13 + 0.47 * v, 0.83 - 0.1 * v, u), 0.14 + 0.78 * v),
    );
    b.pipe(paint, 0.016, [
      sidePoint(0.13, 0.14),
      sidePoint(0.48, 0.12),
      sidePoint(0.83, 0.14),
      sidePoint(0.77, 0.62),
      sidePoint(0.73, 0.92),
    ]);
    for (let j = 0; j < 3; j++) {
      const v = 0.35 + j * 0.16;
      b.pipe(carbon, 0.012, [
        sidePoint(0.3 + v * 0.44, v),
        sidePoint(0.62, v - 0.053),
        sidePoint(0.81 - 0.09 * v, v - 0.096),
      ]);
    }
    b.pipe(
      carbon,
      0.004,
      [
        sidePoint(-0.74, 0.01),
        sidePoint(-0.71, 0.5),
        sidePoint(-0.57, 0.87),
        sidePoint(0.34, 0.88),
        sidePoint(0.45, 0.63),
        sidePoint(0.2, 0.02),
      ],
      false,
    );
    b.box(carbon, sidePoint(0.046, 0.092), [0.014, 0.026, 0.146]);
    b.box(carbon, [s * 0.937, 0.133, 0], [0.132, 0.061, 1.895], 0.02);
    b.pipe(paint, 0.012, [
      [s * 0.99, 0.167, -0.94],
      [s * 0.997, 0.156, 0.48],
      [s * 1.014, 0.207, 0.91],
    ]);
    b.pipe(carbon, 0.024, [
      [s * 0.79, 0.71, -0.59],
      [s * 0.91, 0.823, -0.55],
      [s * 1.03, 0.85, -0.54],
    ]);
    b.box(paint, [s * 1.043, 0.865, -0.55], [0.225, 0.093, 0.142], 0.044, [
      0,
      -s * 0.24,
      0,
    ]);
    b.box(glass, [s * 1.03, 0.865, -0.482], [0.184, 0.063, 0.018], 0.012, [
      0,
      -s * 0.24,
      0,
    ]);
    // Wrap the lamp lenses around the leading shoulders.
    function lamp(t: number, v: number, lift: number): Point {
      const z = -2.205 + t * 0.43,
        x = s * lerp(0.435 + 0.336 * t, 0.805 + 0.095 * t, v);
      return [x, deck(z, x) + lift, z];
    }
    b.surface(glass, 20, 10, (t, v) => lamp(t, v, 0.006));
    for (const v of [0.09, 0.82]) {
      b.pipe(
        led,
        0.012,
        Array.from({ length: 12 }, (_, i) => lamp(0.06 + i * 0.076, v, 0.018)),
      );
    }
    b.pipe(
      led,
      0.012,
      Array.from({ length: 10 }, (_, i) => lamp(0.06, 0.09 + i * 0.081, 0.018)),
    );
    for (let j = 0; j < 3; j++) {
      const t = 0.24 + j * 0.145;
      b.pipe(alloy, 0.011, [lamp(t, 0.24, 0.019), lamp(t + 0.06, 0.59, 0.019)]);
    }
    // Extend the intake around the front bumper into the wheel opening.
    b.surface(carbon, 16, 5, (t, v) =>
      flankInset(-2.22 + t * (0.3 - 0.13 * v), 0.38 + 0.48 * v, s),
    );
    function flankInset(z: number, v: number, sign: number): Point {
      const [x, y] = flank(z, v, sign);
      return [x + sign * 0.005, y, z];
    }
    b.pipe(carbon, 0.014, [
      flankInset(-2.2, 0.88, s),
      flankInset(-1.99, 0.91, s),
      flankInset(-1.75, 0.93, s),
    ]);
    b.pipe(
      carbon,
      0.004,
      Array.from({ length: 19 }, (_, i) => {
        const z = -2.18 + i * 0.064,
          x = s * (0.31 + i * 0.014);
        return [x, deck(z, x) + 0.003, z];
      }),
    );
    for (let i = 0; i < 3; i++) {
      const z = -1.48 + i * 0.086;
      b.box(
        carbon,
        [s * 0.846, deck(z, 0.846) + 0.004, z],
        [0.139, 0.014, 0.039],
        0.005,
      );
    }
  }
  fascia(b);
  b.assemble(body);
  return body;
}
function fascia(b: Parts) {
  for (const z of [nose, tail]) {
    const front = z < 0;
    b.surface(paint, 36, 6, (u, v) => {
      const x = lerp(-1, 1, u) * width(z);
      return [x * (1 - 0.078 * v), lerp(deck(z, x), 0.145, v), z];
    });
    for (const s of [-1, 1]) {
      b.surface(paint, 1, 12, (u, v) => {
        const edge = flank(z, v, s);
        return [lerp(edge[0], s * width(z) * (1 - 0.078 * v), u), edge[1], z];
      });
    }
    b.box(carbon, [0, 0.137, z], [front ? 1.81 : 1.915, 0.053, 0.163], 0.021);
  }
  b.box(carbon, [0, 0.638, tail + 0.004], [1.811, 0.205, 0.05], 0.024);
  b.box(recess, [0, 0.38, tail + 0.007], [1.66, 0.269, 0.048], 0.023);
  b.box(carbon, [0, 0.215, tail + 0.024], [1.681, 0.158, 0.09], 0.035);
  b.box(
    carbon,
    [0, 0.858, tail - 0.046],
    [1.884, 0.044, 0.178],
    0.019,
    [-0.145, 0, 0],
  );
  b.box(brake, [0, 0.663, tail + 0.036], [1.66, 0.016, 0.012], 0.005);
  // A brushed GT badge in the recessed centre panel.
  b.box(carbon, [0, 0.398, tail + 0.044], [0.385, 0.126, 0.025], 0.012);
  const letter: Point[] = [
    [-0.015, 0.434, 2.261],
    [-0.104, 0.434, 2.261],
    [-0.117, 0.362, 2.261],
    [-0.03, 0.362, 2.261],
    [-0.025, 0.395, 2.261],
    [-0.064, 0.395, 2.261],
  ];
  for (let i = 1; i < letter.length; i++)
    b.pipe(alloy, 0.006, [letter[i - 1], letter[i]]);
  b.pipe(alloy, 0.006, [
    [0.01, 0.434, 2.261],
    [0.112, 0.434, 2.261],
  ]);
  b.pipe(alloy, 0.006, [
    [0.061, 0.434, 2.261],
    [0.048, 0.362, 2.261],
  ]);
  for (let i = -5; i <= 5; i++)
    b.box(
      carbon,
      [i * 0.13, 0.163, tail + 0.05],
      [0.021, 0.114, 0.16],
      0.005,
      [0.28, 0, 0],
    );
  for (let i = 0; i < 6; i++)
    b.box(
      carbon,
      [0, 0.307 + i * 0.033, tail + 0.032],
      [1.57, 0.009, 0.014],
      0.002,
    );
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = 1.715 + i * 0.047;
      b.box(
        carbon,
        [s * 0.36, deck(z, 0.36) + 0.004, z],
        [0.29, 0.012, 0.027],
        0.005,
        [-0.14, 0, 0],
      );
    }
    const light = (x: number, y: number): Point => [s * x, y, tail + 0.041];
    b.pipe(
      brake,
      0.014,
      [
        light(0.25, 0.665),
        light(0.396, 0.713),
        light(0.865, 0.713),
        light(0.78, 0.585),
        light(0.45, 0.585),
        light(0.383, 0.618),
      ],
      false,
    );
    for (let i = 0; i < 6; i++)
      b.pipe(brake, 0.007, [
        light(0.5 + i * 0.048, 0.62),
        light(0.53 + i * 0.048, 0.653),
      ]);
    for (const r of [0.093, 0.077]) {
      b.add(
        r > 0.08 ? alloy : recess,
        new T.CylinderGeometry(r, r, r > 0.08 ? 0.073 : 0.074, 32)
          .rotateX(Math.PI / 2)
          .translate(s * 0.632, 0.355, tail + 0.04),
      );
    }
    b.pipe(
      alloy,
      0.011,
      [light(0, 0.602), light(0.067, 0.641), light(0.023, 0.64)],
      false,
    );
    const front = (x: number, y: number): Point => [x * s, y, nose - 0.007];
    b.panel(recess, [
      front(0, 0.166),
      front(0.47, 0.166),
      front(0.35, 0.36),
      front(0, 0.378),
    ]);
    b.panel(carbon, [
      front(0.47, 0.39),
      front(0.802, 0.407),
      front(0.759, 0.182),
      front(0.584, 0.182),
    ]);
    for (let i = 0; i < 4; i++) {
      const y = 0.21 + i * 0.039;
      b.pipe(carbon, 0.006, [front(0, y), front(0.421 - 0.023 * i, y)]);
      b.pipe(recess, 0.01, [front(0.59 - 0.022 * i, y), front(0.76, y)]);
    }
    b.pipe(led, 0.009, [front(0.51, 0.397), front(0.787, 0.41)]);
    b.pipe(
      paint,
      0.018,
      [front(0.33, 0.394), front(0.52, 0.159), front(0.806, 0.155)],
      false,
    );
  }
}
