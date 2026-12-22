// The freeze: Orbit holds the chain of days with its own ring.
import { CapsuleGeometry, Quaternion, TetrahedronGeometry, Vector3 } from "three";
import { blinks, ease, ring, span, spring, tour } from "../motion.js";
import { INKS, paint } from "../paint.js";
import { group, hoop, plate, solid } from "../solids.js";
import { calm, css, find, write } from "../stage.js";

/** The distance from one link of the chain to the next. */
const LINK = 1.12;
function link() {
  const [r, half] = [0.36, 0.34];
  const points = [];
  for (let i = 0; i < 28; i += 1) {
    const a = (i / 28) * Math.PI * 2;
    points.push([
      Math.cos(a) * r + Math.sign(Math.cos(a)) * half * Math.min(1, Math.abs(Math.cos(a)) * 6),
      Math.sin(a) * r,
      0,
    ]);
  }
  return hoop(points, 0.125, INKS.yellow);
}

function ice() {
  const clear = paint(INKS.sky, { opacity: 0.5, edge: 0.1 });
  const block = plate(2.0, 1.7, 0.3, 1.3, clear, 0.08);
  block.renderOrder = 4;
  const shine = [
    [-0.62, 0.36, 0.42],
    [-0.44, 0.22, 0.2],
  ].map(([x, y, l]) => {
    const m = solid(() => new CapsuleGeometry(0.05, l, 6, 12), INKS.white);
    m.position.set(x, y, 0.68);
    m.rotation.z = -0.75;
    m.renderOrder = 5;
    return m;
  });
  return group(block, shine);
}

export const streak = {
  still: 7.4,
  unit: (w, h) => Math.min(h / 6.1, Math.max(w / 21.5, 31)),
  density: 1.75,
  act(stage) {
    const orbit = stage.orbit();
    const count = 27;
    const half = (count - 1) / 2;
    const { geometry, ink } = link();
    const links = Array.from({ length: count }, () => stage.add(solid(geometry, ink)));
    const block = stage.add(ice(), { facing: true });
    const [chip, sky] = [new TetrahedronGeometry(0.16), paint(INKS.sky)];
    const chips = Array.from({ length: 9 }, () => stage.add(solid(chip, sky)));
    const [ahead, turned] = [new Vector3(), new Quaternion()];
    const X = new Vector3(1, 0, 0);
    return (t) => {
      const LENGTH = 12;
      const s = t % LENGTH;
      const BREAK = 2.4;
      const HOLD = 3.5;
      const ICE = 5.2;
      const y0 = -0.75;
      const shake = span(s, BREAK - 0.9, BREAK) * (s < BREAK ? 1 : 0);
      // How far the two halves are from each other: they part, then Orbit pulls them, then the ice joins them.
      const part =
        ease.out(span(s, BREAK, BREAK + 0.5)) * 1.25 -
        0.32 * ease.inOut(span(s, HOLD + 0.1, HOLD + 0.5)) -
        0.93 * ease.inOut(span(s, ICE - 0.15, ICE + 0.3));
      const droop =
        1.5 * ease.in(span(s, BREAK, BREAK + 0.7)) * (1 - ease.outHard(span(s, HOLD, HOLD + 0.35)));
      const strain = s > HOLD && s < ICE ? 1 : 0;
      const curve = (u) => {
        const far = Math.abs(u);
        const pull = part * Math.exp(-far / 7);
        const x = (u + Math.sign(u) * pull * 1.0) * LINK;
        const sway = 0.09 * Math.sin(t * 1.6 + u * 0.55) + strain * 0.03 * Math.sin(t * 38 + u);
        return [
          x,
          y0 +
            0.012 * u * u -
            droop * Math.exp(-far / 2.6) +
            sway +
            (shake * 0.07 * Math.sin(t * 50 + u * 2)) / (1 + far) +
            0.3 * ring(s - ICE - far * 0.05, 2.2, 3) * Math.exp(-far / 6),
          0,
        ];
      };
      links.forEach((m, i) => {
        const u = i - half;
        const at = curve(u);
        const [a, b] = [curve(u - 0.5 || 0.001), curve(u + 0.5 || 0.001)];
        ahead.set(b[0] - a[0], b[1] - a[1], 0).normalize();
        m.quaternion
          .setFromUnitVectors(X, ahead)
          .multiply(turned.setFromAxisAngle(X, i % 2 ? 1.32 : 0.12));
        m.position.set(...at);
        if (u === 0) {
          // The day that is missing: its link opens and falls. The ice brings a new one.
          const f = s - BREAK;
          const born = spring(s - ICE, { hertz: 2.6, damping: 0.5 });
          if (f > 0 && s < ICE) {
            m.position.set(0.25 * f, y0 + 1.6 * f - 13 * f * f, 0.9);
            m.rotation.set(f * 3, f * 2, -f * 5);
          }
          m.scale.setScalar(s >= ICE ? Math.max(0.01, born) : 1 + shake * 0.1);
        }
      });
      const melt = ease.inOut(span(s, LENGTH - 1.5, LENGTH - 0.7));
      const freeze = spring(s - ICE + 0.05, { hertz: 2.4, damping: 0.42 }) * (1 - melt);
      stage.put(block, {
        at: [0, curve(0.001)[1], 0],
        scale: freeze > 0 ? freeze * 1.05 : 0,
        yaw: -0.22 + 0.04 * Math.sin(t),
        pitch: 0.12,
        roll: 0.03 * Math.sin(t * 1.3),
      });
      chips.forEach((m, i) => {
        const f = s - ICE;
        const a = (i / 9) * Math.PI * 2 + 0.3;
        m.visible = f > 0 && f < 1.1;
        m.position.set(
          Math.cos(a) * f * 4.2,
          y0 + Math.sin(a) * f * 3.4 + f * 2.2 - f * f * 7,
          1.2,
        );
        m.rotation.set(f * 7 + i, f * 5, i);
        m.scale.setScalar(Math.max(0.01, 1.2 - f));
      });

      // Orbit walks on the chain, sees the break, and puts its ring where the link was.
      const on = (u) => {
        const p = curve(u);
        return [p[0], p[1] + 0.3, 0.3];
      };
      const wide = Math.min(3.6, stage.w / 2 / LINK - 1.6);
      const rest = [0, y0 + 1.02];
      const inGap = [0, y0 + 0.02 - 0.86];
      const stops = [
        { t: 0, at: on(-wide) },
        { t: 1.0, at: on(-wide * 0.62), high: 0.55 },
        { t: HOLD, at: inGap, high: 1.5, air: 0.55 },
        { t: ICE + 0.55, at: rest, high: 0.75, air: 0.5 },
        { t: LENGTH - 0.9, at: on(-wide), high: 1.2, air: 0.7 },
      ];
      const m = tour(s, stops);
      const held = m.i === 2 && m.since >= 0;
      let { glance } = m;
      if (s > 1.4 && s < BREAK + 0.3) glance = [0.95, -0.35];
      if (held) glance = s < 4.15 ? [-0.75, 0.1] : s < 4.8 ? [0.75, 0.1] : [0, 0];
      const glad =
        m.i === 3 ? ease.inOut(span(m.since, 0.1, 0.25)) * (1 - ease.inOut(span(s, 9.4, 9.55))) : 0;
      stage.move(orbit, {
        ...m,
        seat: true,
        at: [m.at[0] + (held ? 0.03 * Math.sin(t * 40) : 0), m.at[1], 0.35],
        size: 0.86,
        glance,
        curious: 0.25,
        happy: glad,
        blink: Math.max(blinks(s, 0.6, 8.8), held && s > 4.55 ? ease.out(span(s, 4.55, 4.7)) : 0),
        wide: 1 + 0.2 * span(s, BREAK, BREAK + 0.1) * (1 - span(s, HOLD, HOLD + 0.2)),
        tilt: held
          ? -0.31 + 0.03 * Math.sin(t * 34)
          : m.tilt -
            0.31 *
              ease.inOut(span(s, HOLD - 0.5, HOLD)) *
              (1 - ease.inOut(span(s, ICE + 0.05, ICE + 0.5))),
      });
      write(
        find('.f-streak [data-say="freeze"]'),
        s > ICE && s < LENGTH - 0.8 && !calm ? "1" : "2",
      );
      const pop = s - ICE;
      css(
        find(".f-streak .flake"),
        "transform",
        pop > 0 && pop < 1.4
          ? `scale(${(1 + 0.5 * Math.exp(-4 * pop) * Math.cos(12 * pop)).toFixed(3)}) rotate(${(ease.out(Math.min(1, pop)) * 120).toFixed(1)}deg)`
          : "none",
      );
    };
  },
};
