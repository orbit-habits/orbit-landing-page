// The split: one big thing, three small habits.
import { ExtrudeGeometry, Shape, SphereGeometry, Vector2 } from "three";
import {
  blinks,
  bounce,
  clamp,
  ease,
  hop,
  land,
  mix,
  ring,
  span,
  spring,
  toward,
} from "../motion.js";
import { INKS } from "../paint.js";
import { at as place, group, plate, solid } from "../solids.js";
import { calm, css, find } from "../stage.js";

const slab = (points, depth, inks) => {
  const shape = new Shape(points.map(([x, y]) => new Vector2(x, y)));
  const geometry = () =>
    new ExtrudeGeometry(shape, { depth, bevelEnabled: false })
      .translate(0, 0, -depth / 2)
      .rotateY(Math.PI / 2);
  return solid(geometry, inks);
};

/** A house in three slices, as a loaf: the routine of the house that Orbit splits. */
function house() {
  const deep = 0.72;
  const wall = [
    [-deep, -0.85],
    [deep, -0.85],
    [deep, 0.2],
    [0, 0.86],
    [-deep, 0.2],
  ];
  const roof = [
    [-deep - 0.2, 0.02],
    [0, 0.86],
    [deep + 0.2, 0.02],
    [deep + 0.2, 0.22],
    [0, 1.08],
    [-deep - 0.2, 0.22],
  ];
  const wide = 0.74;
  const glass = (x, y) =>
    group(
      place(plate(0.38, 0.42, 0.06, 0.06, INKS.white, 0.01), x, y, deep + 0.02),
      place(plate(0.28, 0.32, 0.04, 0.05, INKS.sky, 0.005), x, y, deep + 0.05),
    );
  const slices = [-1, 0, 1].map((side) => {
    const g = group(
      slab(wall, wide, INKS.cream),
      slab(roof, wide + (side ? 0.12 : 0), INKS.orange),
    );
    if (side) {
      g.children[1].position.x = side * 0.06;
      g.add(glass(0, -0.28));
    } else
      g.add(
        place(plate(0.42, 0.72, 0.08, 0.08, INKS.blue, 0.015), 0, -0.49, deep + 0.02),
        place(
          solid(() => new SphereGeometry(0.035, 16, 12), INKS.yellow),
          0.12,
          -0.5,
          deep + 0.09,
        ),
      );
    if (side > 0) g.add(place(plate(0.24, 0.62, 0.03, 0.24, INKS.clay, 0.01), 0.05, 0.98, -0.3));
    g.home = side * wide;
    return g;
  });
  return slices;
}

export const breakdown = {
  still: 2.75,
  unit: (w) => clamp(w / 30, 25, 46),
  act(stage) {
    const orbit = stage.orbit();
    const slices = house();
    for (const slice of slices) stage.add(slice, { facing: true });
    return (t) => {
      const LENGTH = 11;
      const s = t % LENGTH;
      const c = stage.spot("#house", 0.5, 0.56);
      const big = Math.min(
        2.1,
        (stage.spot("#house", 0.5, 0)[1] - stage.spot("#house", 0.5, 1)[1]) / 3.4,
      );
      const CUT = 2.1;
      const goes = [3.0, 3.75, 4.5];
      const fall =
        s > LENGTH - 1.1 ? bounce(s - (LENGTH - 1.1), 8, { gravity: 40, spring: 0.25 }) : 0;
      const yaw = -0.62 + 0.05 * Math.sin(t * 0.9);
      slices.forEach((g, i) => {
        const row = find(`.f-breakdown [data-part="${i}"]`);
        const open = spring(s - CUT - 0.04, { hertz: 2.2, damping: 0.35 });
        const apart = 1 + open * 0.55;
        const lands = goes[i] + 0.7;
        let look = {
          at: [
            c[0] + g.home * big * Math.cos(yaw) * apart,
            c[1] + 0.12 * ring(s - CUT - i * 0.05, 2.4, 4),
            -g.home * big * Math.sin(yaw) * apart * 0.6,
          ],
          scale: big,
          yaw: yaw + open * 0.16 * (i - 1),
          pitch: 0.2,
          roll: open * -0.09 * (i - 1) + 0.05 * ring(s - CUT, 3, 4),
        };
        if (s > LENGTH - 1.1)
          look = {
            at: [
              c[0] + g.home * big * Math.cos(yaw),
              c[1] + fall,
              -g.home * big * Math.sin(yaw) * 0.6,
            ],
            scale: big,
            yaw,
            pitch: 0.2,
          };
        else if (s > goes[i]) {
          const k = span(s, goes[i], lands);
          const to = stage.spot(row, 0.5, 0.5);
          const from = look.at;
          look = {
            ...look,
            at: [
              mix(from[0], to[0], ease.inOut(k)),
              mix(from[1], to[1], ease.in(k)) + Math.sin(Math.PI * k) * 1.9,
              1.6,
            ],
            scale: mix(big, 0.16, ease.in(k)) * (k < 1 ? 1 : 0),
            roll: look.roll - k * 5.2,
            yaw: yaw + k * 2,
          };
        } else if (s > goes[i] - 0.22)
          look.at[1] -= 0.16 * Math.sin(Math.PI * span(s, goes[i] - 0.22, goes[i]));
        stage.put(g, look);
        const since = s - lands;
        const there = calm || t < 0.1 ? 1 : s >= lands && s < LENGTH - 1.05 ? 1 : 0.22;
        css(row, "--on", there.toFixed(2));
        css(
          row,
          "--pop",
          since > 0 && since < 1.3
            ? (1 + 0.09 * Math.exp(-6 * since) * Math.cos(18 * since)).toFixed(3)
            : "1",
        );
      });
      // Orbit goes back, turns its ring as a saw, and goes through.
      const left = [c[0] - big * 1.5, c[1] + big * 1.02, 1.8];
      const right = [c[0] + big * 1.62, c[1] + big * 0.98, 1.8];
      const wind = ease.out(span(s, CUT - 0.75, CUT - 0.28));
      const dash = ease.inOut(span(s, CUT - 0.26, CUT + 0.3));
      const home = ease.inOut(span(s, 8.4, 9.1));
      const back = Math.sin(Math.PI * home);
      // The house is gone, so Orbit takes its place.
      const mid = ease.inOut(span(s, 5.0, 5.5));
      const at = [
        mix(mix(mix(left[0] - wind * 0.55, right[0], dash), c[0], mid), left[0], home),
        mix(mix(mix(left[1] + wind * 0.25, right[1], dash), c[1] + big * 0.2, mid), left[1], home) +
          Math.sin(Math.PI * mid) * 0.5 +
          back * 1.1 -
          Math.sin(Math.PI * dash) * big * 0.75 +
          0.06 * Math.sin(t * 1.8),
        2,
      ];
      const now = goes.findLastIndex((k) => s > k - 0.35);
      let glance =
        s < 1
          ? toward(at, stage.spot(".f-breakdown .ask"))
          : s < CUT
            ? toward(at, c)
            : [-0.8, -0.35];
      // The eyes go with the first part to the card. Then they stay there and go down the things while the others arrive.
      if (now >= 0 && s < 5.6) {
        const go = ease.inOut(span(s, goes[0] - 0.1, goes[0] + 0.75));
        const rows = [0, 2].map((i) => stage.spot(`.f-breakdown [data-part="${i}"]`));
        const down = ease.inOut(span(s, goes[0] + 0.7, goes[2] + 0.7));
        glance = toward(
          at,
          [0, 1].map((n) => mix(c[n], mix(rows[0][n], rows[1][n], down), go)),
        );
      }
      if (s > 5.6) glance = s > LENGTH - 1.3 ? [0.6, 0.6] : [0, 0];
      const glad = ease.inOut(span(s, 5.35, 5.5)) * (1 - ease.inOut(span(s, 8.1, 8.25)));
      const j = hop(s, 5.5, 0.38) + hop(s, 5.98, 0.38);
      stage.move(orbit, {
        at: [at[0], at[1] + j * 0.6, at[2]],
        size: mix(0.98, big * 0.78, mid * (1 - home)),
        glance,
        curious: 0.3,
        happy: glad,
        blink: blinks(s, 0.7, 8.2),
        lean: 0.14 * wind * (1 - dash) - 0.2 * Math.sin(Math.PI * dash),
        turn: 3 * ease.inOut(span(s, CUT - 0.7, CUT + 0.55)),
        squash:
          1 -
          0.13 * wind * (1 - dash) +
          0.1 * Math.sin(Math.PI * dash) -
          0.1 * (land(s, 5.88) + land(s, 6.36)),
        tilt: 0.05 * Math.sin(t * 1.5),
      });
    };
  },
};
