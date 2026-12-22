// The goal: three habits tied to Orbit pull the bar to the flag.
import { CapsuleGeometry, PlaneGeometry, SphereGeometry } from "three";
import { say } from "../../scripts/text";
import { blinks, clamp, ease, hop, land, mix, ring, span, spring } from "../motion.js";
import { flat, INKS } from "../paint.js";
import { at as place, confetti, group, solid } from "../solids.js";
import { calm, css, find, write } from "../stage.js";

function pennant() {
  const cloth = new PlaneGeometry(1, 0.62, 18, 4);
  const mesh = solid(cloth, INKS.orange, { twoSided: true, edge: 0.3 });
  const home = cloth.attributes.position.array.slice();
  const pole = solid(() => new CapsuleGeometry(0.05, 1.9, 6, 14), INKS.grey);
  const g = group(
    place(pole, 0, 0.98, 0),
    place(mesh, 0.53, 1.6, 0),
    place(
      solid(() => new SphereGeometry(0.1, 20, 14), INKS.yellow),
      0,
      2.02,
      0,
    ),
  );
  g.wave = (t, open = 1) => {
    const p = cloth.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const x = home[i * 3] + 0.5;
      const y = home[i * 3 + 1];
      p.setXYZ(
        i,
        -0.5 + x * mix(0.25, 1, open),
        y * (1 - x * 0.45) - x * (1 - open) * 0.6,
        Math.sin(x * 6 - t * 7) * 0.13 * x,
      );
    }
    p.needsUpdate = true;
    cloth.computeVertexNormals();
  };
  return g;
}

export const goal = {
  habits: ["shoe", "glass", "clock"],
  still: () => (calm ? 0.4 : 6.3),
  unit: (w) => clamp(w / 16.5, 40, 88),
  act(stage) {
    const orbit = stage.orbit();
    const cars = ["shoe", "glass", "clock"].map((n) => stage.habit(n));
    const pole = stage.add(pennant(), { facing: true });
    const bits = stage.add(
      confetti({
        count: 46,
        colors: ["#ED773E", "#F7BE45", "#5C8DF0", "#F1F2F6", "#5CBB80"],
        speed: 6.5,
        spread: 1.5,
        size: 0.13,
      }),
    );
    const [bead, orange] = [new SphereGeometry(0.052, 14, 10), flat(INKS.orange[0])];
    const rope = Array.from({ length: 3 }, () =>
      stage.add(group(Array.from({ length: 5 }, () => solid(bead, orange)))),
    );
    return (t) => {
      const LENGTH = 10.6;
      const s = t % LENGTH;
      const [x0, y] = stage.spot(".f-goal .track", 0, 0);
      const x1 = stage.spot(".f-goal .track", 1, 0)[0];
      const long = x1 - x0;
      const size = Math.min(0.98, long * 0.092);
      const step = Math.min(1.62, long * 0.115);
      const stop = size * 1.5;
      const beats = [1.1, 1.75, 2.4, 3.05, 3.7, 4.35, 5.0];
      const home = ease.inOut(span(s, 9.0, 9.8));
      const walk = (late) => {
        let d = 9;
        let up = 0;
        for (const b of beats) {
          const k = span(s - late, b - 0.42, b);
          d += 3 * k;
          up += Math.sin(Math.PI * k);
        }
        return { d: mix(d, 9, home), up: up + Math.sin(Math.PI * home) * 2.2 };
      };
      const me = walk(0);
      const flat = beats.reduce((sum, b) => sum + land(s, b + 0.04), 0);
      const glad = ease.inOut(span(s, 5.1, 5.25)) * (1 - ease.inOut(span(s, 8.5, 8.65)));
      const j = hop(s, 5.35, 0.42) + hop(s, 5.9, 0.42) + hop(s, 6.45, 0.42);
      const pos = [
        x0 + (me.d / 30) * long - (me.d > 24 ? ((me.d - 24) / 6) * stop : 0),
        y + me.up * 0.6 + j * 0.8,
        0.4,
      ];
      stage.move(orbit, {
        at: pos,
        seat: true,
        size,
        glance: s < 5 ? [0.95, 0.05 + me.up * 0.3] : s > 8.9 ? [-0.8, 0.3] : [0, 0],
        curious: 0.35,
        happy: glad,
        blink: blinks(s, 0.6, 8.6),
        squash:
          1 -
          0.2 * flat +
          0.06 * Math.min(1, me.up) -
          0.14 * (land(s, 5.77) + land(s, 6.32) + land(s, 6.87)),
        tilt: -0.05 * me.up + 0.05 * Math.sin(t * 2),
        turn: ease.inOut(span(s, 5.3, 6.2)),
      });
      const tied = [[pos[0], pos[1] + size * 0.8]];
      cars.forEach((g, i) => {
        const w = walk(0.09 * (i + 1));
        const joy = hop(s, 5.45 + i * 0.09, 0.42) + hop(s, 6.05 + i * 0.09, 0.42);
        const x =
          x0 +
          (w.d / 30) * long -
          (w.d > 24 ? ((w.d - 24) / 6) * stop : 0) -
          size * 1.25 -
          step * (i + 0.42);
        const at = [x, y + step * 0.42 + w.up * 0.5 + joy * 0.7, 0.2];
        stage.put(g, {
          at,
          scale: step * 1.0,
          yaw: [0.2, 0, 0.1][i],
          roll: -0.16 * w.up + 0.1 * Math.sin(t * 5 + i) * w.up + 0.3 * Math.sin(joy * 3),
        });
        if (g.habit === "clock") g.ring(0.5 * Math.sin(t * 60) * Math.min(1, joy));
        tied.push([at[0], at[1] + step * 0.1]);
      });
      rope.forEach((g, i) => {
        const [a, b] = [tied[i], tied[i + 1]];
        g.children.forEach((m, n) => {
          const k = (n + 1) / 6;
          m.position.set(
            mix(a[0], b[0], k),
            mix(a[1], b[1], k) - Math.sin(Math.PI * k) * 0.2,
            -0.3,
          );
          m.scale.setScalar(size * 1.25);
        });
      });
      const cheer = spring(s - 5.02, { hertz: 2, damping: 0.35 }) * (1 - home);
      stage.put(pole, {
        at: [x1 - size * 0.12, y, -0.4],
        scale: size * 1.3 * (1 + 0.16 * cheer),
        yaw: -0.1,
        pitch: 0,
        roll: 0.12 * ring(s - 5.02, 2.6, 2.6),
      });
      pole.wave(t, mix(0.35, 1, clamp(cheer)));
      bits.position.set(pos[0] - 0.4, y + 1.2, 0.6);
      bits.set(calm ? -1 : s - 5.05);
      const shown = calm ? 9 : Math.round(me.d);
      css(find(".f-goal .track"), "--go", (calm ? 0.3 : me.d / 30).toFixed(4));
      write(find('.f-goal [data-say="goal"]'), say("g.days", { a: shown }));
    };
  },
};
