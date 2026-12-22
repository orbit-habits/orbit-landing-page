// The achievements: Orbit opens the Wrapped.
import {
  ExtrudeGeometry,
  LatheGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from "three";
import { blinks, clamp, ease, mix, mix3, ring, span, tour } from "../motion.js";
import { depthScale, NAMES, pathAt } from "../orbit-path.js";
import { INKS } from "../paint.js";
import { at as place, confetti, group, plate, solid } from "../solids.js";
import { calm, css, find } from "../stage.js";

const lathe = (points, inks, segments) =>
  solid(
    () =>
      new LatheGeometry(
        points.map(([r, y]) => new Vector2(r, y)),
        segments,
      ),
    inks,
  );

function gift() {
  const [w, h] = [2.0, 1.45];
  const base = group(
    place(plate(w, h, 0.1, w * 0.86, INKS.purple, 0.05), 0, h / 2, 0),
    place(plate(0.36, h - 0.04, 0.02, w * 0.88, INKS.yellow, 0.01), 0, h / 2, 0),
  );
  const lid = group(
    place(plate(w + 0.2, 0.42, 0.09, w * 0.86 + 0.2, INKS.purple, 0.05), 0, 0.21, 0),
    place(plate(0.38, 0.43, 0.02, w * 0.86 + 0.23, INKS.yellow, 0.01), 0, 0.21, 0),
  );
  for (const s of [-1, 1]) {
    const loop = solid(() => new TorusGeometry(0.27, 0.085, 14, 40), INKS.yellow);
    loop.scale.set(1.25, 0.8, 1.2);
    loop.position.set(s * 0.33, 0.6, 0);
    loop.rotation.z = s * 0.45;
    lid.add(loop);
  }
  lid.add(
    place(
      solid(() => new SphereGeometry(0.15, 24, 16), INKS.yellow),
      0,
      0.5,
      0.02,
    ),
  );
  lid.position.y = h;
  const g = group(base, lid);
  g.lid = lid;
  g.tall = h;
  return g;
}

function trophy() {
  const cup = lathe(
    [
      [0, 0.55],
      [0.1, 0.56],
      [0.2, 0.62],
      [0.36, 0.8],
      [0.44, 1.05],
      [0.46, 1.3],
      [0.42, 1.3],
      [0.4, 1.08],
      [0, 0.86],
    ],
    INKS.yellow,
    64,
  );
  const stem = lathe(
    [
      [0, 0.24],
      [0.2, 0.24],
      [0.13, 0.32],
      [0.08, 0.42],
      [0.1, 0.58],
      [0, 0.6],
    ],
    INKS.yellow,
    48,
  );
  const foot = plate(0.62, 0.26, 0.05, 0.5, INKS.ink, 0.03);
  const ears = [-1, 1].map((s) => {
    const e = solid(() => new TorusGeometry(0.2, 0.052, 12, 40), INKS.yellow);
    e.position.set(s * 0.5, 1.03, 0);
    e.scale.y = 1.15;
    return e;
  });
  const star = new Shape(
    Array.from({ length: 10 }, (_, i) => {
      const a = Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 0.075 : 0.17;
      return new Vector2(Math.cos(a) * r, Math.sin(a) * r);
    }),
  );
  const mark = solid(
    () => new ExtrudeGeometry(star, { depth: 0.05, bevelEnabled: false }),
    INKS.white,
  );
  return group(cup, stem, place(foot, 0, 0.13, 0), ears, place(mark, 0, 1.05, 0.42));
}

export const awards = {
  habits: NAMES,
  still: 5.4,
  unit: (w) => clamp(w / 25.5, 31, 56),
  density: 1.75,
  act(stage) {
    const orbit = stage.orbit();
    const things = NAMES.map((n) => stage.habit(n));
    const box = stage.add(gift(), { facing: true });
    const cup = stage.add(trophy(), { facing: true });
    const bits = stage.add(
      confetti({
        count: 70,
        colors: ["#ED773E", "#F7BE45", "#5C8DF0", "#9076E4", "#5CBB80", "#B5DAF8"],
        speed: 7.6,
        spread: 2.1,
        size: 0.15,
      }),
    );
    const shade = stage.ground(3.6);
    return (t) => {
      const LENGTH = 11.4;
      const s = t % LENGTH;
      const zone = stage.spot("#gift", 0.5, 1);
      const high = stage.spot("#gift", 0.5, 0)[1] - zone[1];
      const size = Math.min(1.45, high / 5.6);
      const base = [zone[0], zone[1] + 0.35];
      const lidTop = base[1] + (box.tall + 0.42) * size;
      const OPEN = 3.1;
      const CLOSE = 9.7;
      const push = [1.3, 2.1, OPEN].reduce(
        (sum, b) =>
          sum + Math.exp(-6 * Math.max(0, s - b)) * Math.cos(20 * (s - b)) * (s >= b ? 1 : 0),
        0,
      );
      const nerve = s > 1.4 && s < OPEN - 0.2 ? 0.035 * Math.sin(t * 42) : 0;
      stage.put(box, {
        at: [base[0], base[1], 0],
        scale: size,
        yaw: -0.42 + nerve,
        pitch: 0.16,
        roll: nerve * 0.6,
      });
      box.scale.set(size * (1 + 0.06 * push), size * (1 - 0.1 * push), size * (1 + 0.06 * push));
      shade.lay(base[0], base[1] + 0.02, 0, size);
      const open = s - OPEN;
      const shut = span(s, CLOSE - 0.55, CLOSE);
      const fly = open > 0 ? Math.min(1, open / 0.7) : 0;
      const up = open > 0 && s < CLOSE ? 1 - shut : 0;
      // The lid jumps with Orbit on it, and stays beside the box.
      box.lid.position.set(
        -1.35 * up * ease.out(fly),
        box.tall +
          up *
            (Math.sin(Math.PI * Math.min(1, fly)) * 1.9 * (fly < 1 ? 1 : 0) -
              box.tall * ease.in(fly) * 0.62) +
          Math.sin(Math.PI * shut) * 1.4,
        0.2 * up,
      );
      box.lid.rotation.z = up * ease.out(fly) * 0.95;
      const heart = [base[0] + 0.1, base[1] + size * 3.0];
      const glad = ease.inOut(span(open, 0.05, 0.2)) * (1 - ease.inOut(span(s, 8.4, 8.55)));
      const stops = [
        { t: 0, at: [base[0] - size * 0.1, lidTop] },
        { t: 1.3, at: [base[0] - size * 0.1, lidTop], high: 0.6 * size, air: 0.5 },
        { t: 2.1, at: [base[0], lidTop], high: 0.8 * size, air: 0.56 },
        { t: OPEN, at: [base[0], lidTop], high: 1.15 * size, air: 0.7 },
        { t: OPEN + 0.75, at: [heart[0], heart[1] - 0.8 * size], high: 0.5, air: 0.7 },
        { t: CLOSE + 0.3, at: [base[0] - size * 0.1, lidTop], high: 0.7, air: 0.62 },
      ];
      const m = tour(s, stops);
      const float = m.i === 4 && m.since > 0 ? 0.08 * Math.sin(t * 2) : 0;
      stage.move(orbit, {
        ...m,
        at: [m.at[0], m.at[1] + float, 1.2],
        seat: true,
        size: 0.8 * size,
        curious: 0.3,
        happy: glad,
        blink: blinks(s, 0.5, 8.9),
        glance: s > 8.5 ? [0, -0.9] : m.i < 4 ? [0, -0.75] : m.glance,
        turn: ease.inOut(span(open, 0.05, 1.0)),
      });
      // The six habits come out as a fountain, and go round Orbit.
      things.forEach((g, i) => {
        const out = open - 0.06 - i * 0.07;
        const p = pathAt(i, t, {
          rx: Math.min(2.35 * size, stage.w * 0.4),
          ry: 1.25 * size,
          rz: 1.3,
          slope: 0.14,
          turn: 7,
        });
        const goal = [heart[0] + p.at[0], heart[1] + p.at[1] + 0.1, 1.2 + p.at[2]];
        const k = ease.out(span(out, 0, 0.85));
        const inn = ease.inOut(span(s, CLOSE - 1.25 + i * 0.07, CLOSE - 0.6 + i * 0.07));
        const mouth = [base[0], base[1] + size * 1.2, 0];
        let at = mix3(mouth, goal, k);
        at[1] += Math.sin(Math.PI * k) * size * 1.3;
        at = mix3(at, mouth, inn);
        at[1] += Math.sin(Math.PI * inn) * size * 1.1;
        stage.put(g, {
          at,
          scale:
            out > 0
              ? 1.12 * size * depthScale(p.depth) * Math.min(1, k * 2.2) * (1 - ease.in(inn))
              : 0,
          yaw: p.yaw + (1 - k) * 4,
          roll: p.roll + (1 - k) * 5,
        });
      });
      // The trophy lands on the card, and the two achievements answer.
      const [cx, cy] = stage.spot(".f-awards .card", stage.wide > 899 ? 0.8 : 0.82, 0);
      const c = span(open, 0.12, 1.12);
      const lands = open - 1.12;
      const bye = ease.in(span(s, CLOSE - 0.9, CLOSE - 0.5));
      const from = [base[0], base[1] + size * 1.2];
      stage.put(cup, {
        at: [
          mix(from[0], cx, c),
          mix(from[1], cy, c) + 4 * Math.min(2.6, high * 0.5) * c * (1 - c) - bye * 0.2,
          0.2,
        ],
        scale: open > 0.12 ? 1.18 * Math.min(1, c * 5) * (1 - bye) : 0,
        yaw: 0.2 + (1 - c) * 9 + 0.2 * Math.sin(t * 1.4),
        pitch: 0.04,
        roll: 0.2 * ring(lands, 2.8, 4) + (1 - c) * 0.5,
      });
      for (const n of [0, 1]) {
        const since = lands - 0.1 - n * 0.28;
        css(
          find(`.f-awards [data-award="${n}"]`),
          "--pop",
          since > 0 && since < 1.4
            ? (1 + 0.12 * Math.exp(-5 * since) * Math.cos(16 * since)).toFixed(3)
            : "1",
        );
      }
      bits.position.set(base[0], base[1] + size * 1.5, 0.8);
      bits.set(calm ? -1 : open);
    };
  },
};
