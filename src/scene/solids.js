// The drawing kit: solids from simple shapes, and the things that more than one scene shows.
import {
  CatmullRomCurve3,
  CircleGeometry,
  CurvePath,
  CylinderGeometry,
  ExtrudeGeometry,
  Object3D,
  LineCurve3,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { flat, INKS, paint } from "./paint.js";
import { Solid } from "./renderer.js";

export const group = (...parts) => {
  const whole = new Object3D();
  for (const part of parts.flat()) whole.add(part);
  return whole;
};
/** inks: [tone, shade] with the options of `paint`, or an ink that is made. */
export const solid = (geometry, inks, options) =>
  new Solid(geometry, Array.isArray(inks) ? paint(inks, options) : inks);
export const at = (object, x = 0, y = 0, z = 0) => {
  object.position.set(x, y, z);
  return object;
};
const curve = (points, closed) =>
  new CatmullRomCurve3(
    points.map((point) => new Vector3(...point)),
    closed,
  );
export const tube = (points, radius, inks) =>
  solid(() => new TubeGeometry(curve(points, false), points.length * 8, radius, 12, false), inks);
export const hoop = (points, radius, inks) =>
  solid(() => new TubeGeometry(curve(points, true), 90, radius, 14, true), inks);

/** A plate with round corners that faces the eye. */
export function plate(width, height, radius, depth, inks, bevel = 0.02) {
  const shape = new Shape();
  const [w, h, r] = [width / 2, height / 2, Math.min(radius, width / 2, height / 2)];
  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h);
  shape.absarc(w - r, -h + r, r, -Math.PI / 2, 0);
  shape.lineTo(w, h - r);
  shape.absarc(w - r, h - r, r, 0, Math.PI / 2);
  shape.lineTo(-w + r, h);
  shape.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI);
  shape.lineTo(-w, -h + r);
  shape.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5);
  const geometry = () =>
    new ExtrudeGeometry(shape, {
      depth: Math.max(0.001, depth - bevel * 2),
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelOffset: -bevel,
      bevelSegments: 4,
      curveSegments: 20,
    }).translate(0, 0, -depth / 2 + bevel);
  return solid(geometry, inks);
}

/** A soft shadow under a thing that stands. */
export function groundShadow(width) {
  const reach = [width * 0.45 + 0.572, 0.612];
  const shadow = new Solid(new PlaneGeometry(reach[0] * 2, reach[1] * 2), {
    program: "ground",
    reach,
    opacity: 0,
    clear: true,
  });
  shadow.renderOrder = -1;
  return shadow;
}

/** Small flat papers that fly from one place. set(t): seconds after the burst. */
export function confetti({ count, colors, speed, spread, size }) {
  let seed = 5;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const papers = [new CircleGeometry(size * 0.6, 20), new PlaneGeometry(size, size * 1.7)];
  const inks = colors.map((color) => flat(color, { twoSided: true }));
  const burst = group();
  const bits = Array.from({ length: count }, (_, i) => {
    const part = new Solid(papers[i % 3 ? 1 : 0], inks[i % inks.length]);
    const a = random() * Math.PI * 2;
    burst.add(part);
    return {
      part,
      v: [
        Math.cos(a) * spread * (0.4 + random()),
        speed * (0.6 + random() * 0.7),
        Math.sin(a) * spread * (0.4 + random()),
      ],
      spin: [random() * 9, random() * 9, random() * 9],
      drag: 0.8 + random() * 0.7,
    };
  });
  burst.set = (t) => {
    burst.visible = t > 0 && t < 4.5;
    if (!burst.visible) return;
    for (const { part, v, spin, drag } of bits) {
      const k = (1 - Math.exp(-drag * t)) / drag;
      part.position.set(v[0] * k * 1.6, v[1] * k - 0.825 * t * t, v[2] * k * 1.6);
      part.rotation.set(spin[0] * t, spin[1] * t, spin[2] * t);
      part.scale.setScalar(Math.max(0, Math.min(1, (4.4 - t) * 1.4)));
    }
  };
  burst.set(-1);
  return burst;
}

/** A plain phone. Its glass is one flat colour, because a drawn screen would be a false screen. */
export const slate = (w, h, glass = INKS.orange) =>
  group(
    plate(w, h, 0.4, 0.26, INKS.ink, 0.05),
    at(plate(w - 0.2, h - 0.2, 0.31, 0.03, glass, 0.005), 0, 0, 0.13),
  );

export const envelope = () =>
  group(
    plate(1.3, 0.86, 0.09, 0.1, INKS.white, 0.02),
    tube(
      [
        [-0.6, 0.37, 0.06],
        [-0.3, 0.12, 0.06],
        [0, -0.08, 0.06],
        [0.3, 0.12, 0.06],
        [0.6, 0.37, 0.06],
      ],
      0.035,
      INKS.orange,
    ),
  );

/** A round seal with a check. */
export function tick() {
  const face = solid(() => new CylinderGeometry(0.42, 0.42, 0.14, 56), INKS.green);
  face.rotation.x = Math.PI / 2;
  const path = new CurvePath();
  const [a, b, c] = [
    [-0.19, 0.0],
    [-0.05, -0.14],
    [0.2, 0.15],
  ].map(([x, y]) => new Vector3(x, y, 0.1));
  path.add(new LineCurve3(a, b));
  path.add(new LineCurve3(b, c));
  const mark = solid(() => new TubeGeometry(path, 24, 0.05, 10), INKS.white);
  const caps = [a, b, c].map((p) => {
    const m = solid(() => new SphereGeometry(0.05, 14, 10), INKS.white);
    m.position.copy(p);
    return m;
  });
  return group(face, mark, caps);
}
