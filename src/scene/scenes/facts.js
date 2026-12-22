// The three facts.
import { SphereGeometry } from "three";
import { blinks, clamp, ease, hop, idle, land, mix, ring, span, spring, tour } from "../motion.js";
import { flat, INKS } from "../paint.js";
import { at, group, plate, slate, solid, tick } from "../solids.js";

function laptop() {
  const lid = group(
    plate(2.5, 1.62, 0.12, 0.09, INKS.ink, 0.02),
    at(plate(2.32, 1.44, 0.06, 0.02, INKS.orange, 0.004), 0, 0, 0.05),
  );
  return group(
    at(lid, 0, 0.88, -0.1),
    at(plate(2.9, 0.13, 0.06, 0.7, INKS.grey, 0.02), 0, 0.03, 0.2),
  );
}

const small = { unit: (w, h) => Math.min(h / 4.5, w / 6) };
export const free = {
  ...small,
  still: 4,
  act(stage) {
    const orbit = stage.orbit();
    const shade = stage.ground(2.6);
    const [ball, ink] = [new SphereGeometry(0.17, 32, 20), flat(INKS.orange[0])];
    const days = Array.from({ length: 7 }, () => stage.add(solid(ball, ink)));
    return (t) => {
      const s = t % 6.4;
      const n = clamp((s - 0.5) / 0.38, 0, 7);
      days.forEach((m, i) => {
        const a = Math.PI * (1.02 - (i / 6) * 1.04);
        const k =
          spring(s - 0.5 - i * 0.38, { hertz: 2.6, damping: 0.45 }) *
          (1 - ease.in(span(s, 5.7 + i * 0.04, 5.95 + i * 0.04)));
        m.visible = k > 0.01;
        m.scale.setScalar(Math.max(0.01, k));
        m.position.set(Math.cos(a) * 1.95, -0.55 + Math.sin(a) * 2.15, 0);
      });
      const a = Math.PI * (1.02 - (Math.min(6, n) / 6) * 1.04);
      const glad = ease.inOut(span(s, 3.4, 3.55)) * (1 - ease.inOut(span(s, 5.4, 5.55)));
      const j = hop(s, 3.5) + hop(s, 3.95);
      shade.lay(0, -1.75, j * 0.5 + 0.35, 1);
      stage.move(orbit, {
        at: [0, -0.62 + 0.04 * Math.sin(t * 1.8) + j * 0.35, 0],
        size: 0.92,
        glance: s < 3.4 ? [Math.cos(a) * 0.95, Math.sin(a) * 0.9] : [0, 0],
        happy: glad,
        blink: blinks(s, 5.8),
        squash: 1 - 0.1 * (land(s, 3.86) + land(s, 4.31)) + 0.05 * j,
        tilt: 0.06 * Math.sin(t * 1.6),
      });
    };
  },
};
export const ok = {
  ...small,
  habits: ["book", "plant"],
  still: 3.2,
  act(stage) {
    const orbit = stage.orbit();
    const book = stage.habit("book");
    const plant = stage.habit("plant");
    const stamp = stage.add(tick(), { facing: true });
    const [a, b] = [stage.ground(2.2), stage.ground(1.2)];
    return (t) => {
      const turn = Math.floor(t / 5) % 2;
      const s = t % 5;
      const thing = turn ? plant : book;
      (turn ? book : plant).visible = false;
      const come = spring(s, { hertz: 1.8, damping: 0.5 });
      const gone = ease.in(span(s, 4.4, 4.75));
      const yes = s - 2.2;
      const x = 1.55 + (1 - Math.min(1, come)) * 1.6;
      const sway = s < 2.2 ? 0.16 * Math.sin(t * 3.2) : 0.14 * ring(yes, 2.4, 4);
      const lift = 0.25 + 0.08 * Math.sin(t * 2.6) - (yes > 0 ? 0.12 * Math.exp(-yes * 6) : 0);
      stage.put(thing, {
        at: [x, -0.6 + lift, 0],
        scale: 1.75 * clamp(come, 0, 1.1) * (1 - gone),
        yaw: turn ? 0.4 : -0.35,
        roll: sway,
      });
      const k = spring(yes, { hertz: 3, damping: 0.42 }) * (1 - ease.in(span(s, 4.3, 4.6)));
      stage.put(stamp, {
        at: [x + 0.55, 0.52 + lift, 0.9],
        scale: Math.max(
          0,
          yes > 0
            ? mix(1.9, 1.15, clamp(k)) *
                (k > 0 ? Math.min(1, yes * 14) : 0) *
                (1 - ease.in(span(s, 4.3, 4.6)))
            : 0,
        ),
        yaw: -0.2,
        roll: -0.12,
      });
      a.lay(-1.05, -1.75, 0.4);
      b.lay(x, -1.75, 0.5 + gone);
      const nod = hop(s, 2.32, 0.3) + hop(s, 2.72, 0.3);
      stage.move(orbit, {
        at: [-1.05, -0.5 + 0.04 * Math.sin(t * 1.7) - nod * 0.12, 0],
        size: 0.98,
        glance: s < 0.9 ? [0.9, -0.1] : s < 2.1 ? [0.1, 0.1] : [0.85, -nod * 0.6],
        blink: blinks(s, 1.2, 1.5),
        happy: ease.inOut(span(s, 2.45, 2.6)) * (1 - ease.inOut(span(s, 4.2, 4.35))),
        tilt: 0.05 * Math.sin(t * 1.5),
        squash: 1 - nod * 0.05,
      });
    };
  },
};
export const where = {
  ...small,
  still: 1.1,
  act(stage) {
    const orbit = stage.orbit();
    const big = stage.add(laptop(), { facing: true });
    const thin = stage.add(slate(1.15, 2.2, INKS.sky), { facing: true });
    const [a, b] = [stage.ground(2.8), stage.ground(1.3)];
    return (t) => {
      const s = t % 6;
      const m = tour(
        s,
        [
          { t: 0, at: [-0.85, 0.12] },
          { t: 1.9, at: [1.75, 0.5], high: 0.75 },
          { t: 4.8, at: [-0.85, 0.12], high: 0.9 },
        ],
        { air: 0.52 },
      );
      const dip = (when) =>
        0.07 *
        Math.exp(-6 * Math.max(0, s - when)) *
        Math.cos(18 * (s - when)) *
        (s >= when ? 1 : 0);
      stage.put(big, {
        at: [-0.85, -1.62 - dip(4.8), 0],
        scale: 1.05,
        yaw: 0.2 + 0.05 * Math.sin(t),
        pitch: 0.12,
      });
      stage.put(thin, {
        at: [1.75, -0.6 - dip(1.9), 0],
        scale: 1,
        yaw: -0.35 + 0.06 * Math.sin(t * 1.2),
        pitch: 0.06,
        roll: -0.05,
      });
      a.lay(-0.85, -1.72, 0);
      b.lay(1.75, -1.72, 0);
      stage.move(orbit, {
        ...m,
        seat: true,
        size: 0.62,
        happy:
          m.i === 1
            ? ease.inOut(span(m.since, 0.15, 0.3)) * (1 - ease.inOut(span(s, 3.7, 3.85)))
            : 0,
        blink: idle(s, 3, 2),
      });
    };
  },
};
