// The end: every habit is back.
import { follow } from "../follow.js";
import { blinks, clamp, ease, hop, land, mix, span } from "../motion.js";
import { depthScale, NAMES, onBeat, pathAt, THING } from "../orbit-path.js";

export const final = {
  habits: NAMES,
  still: 1.4,
  unit: (w, h) => Math.min(h / 7.4, w / 8.4),
  density: 1.75,
  act(stage) {
    const orbit = stage.orbit();
    const things = NAMES.map((n) => stage.habit(n));
    let poked = -9;
    stage.canvas.onclick = () => {
      poked = stage.t;
    };
    return (t) => {
      const s = t % 12;
      stage.look(
        0.06 * Math.sin(t * 0.52) + stage.mind * clamp(stage.hand[0] / stage.w, -0.5, 0.5) * 0.1,
        -0.02,
      );
      // The first look is the one of the film: Orbit fills the frame, then takes its place.
      const near = ease.outHard(span(t, 0, 0.9));
      const p = t - poked;
      const burst = p < 1.6 ? Math.sin(Math.PI * ease.out(span(p, 0, 1.6))) : 0;
      const rx = Math.min(4.6, stage.w / 2 - 0.8);
      const c = [0, -0.12];
      things.forEach((g, i) => {
        const q = pathAt(i, t, {
          rx: rx * mix(2.1, 1, near) * (1 + burst * 0.16),
          ry: 2.05 * mix(1.2, 1, near) * (1 + burst * 0.12),
          rz: 3,
          slope: 0.17,
          turn: 7,
        });
        const tap = hop(s, 8 + i * 0.1, 0.4);
        stage.put(g, {
          at: stage.shy([c[0] + q.at[0], c[1] + q.at[1] + tap * 0.4, q.at[2]], 1.4, 0.7),
          scale: THING * 1.05 * depthScale(q.depth) * (1 + 0.14 * onBeat(i, t, 7)),
          yaw: q.yaw,
          roll: q.roll,
        });
        if (g.habit === "clock") g.ring(0.5 * Math.sin(t * 60) * Math.max(tap, burst));
      });
      const j = hop(s, 7.6, 0.42) + hop(s, 8.15, 0.42) + hop(p, 0.04, 0.46);
      const open =
        ease.inOut(span(s, 4.2, 4.35)) * (1 - ease.inOut(span(s, 7.3, 7.45))) * (p < 1.4 ? 0 : 1);
      stage.move(orbit, {
        at: [c[0], c[1] + 0.06 * Math.sin(t * 1.7) + j * 0.4, 0],
        size: mix(3.6, 1.68, near),
        glance: follow(t, 7),
        curious: 0.85,
        happy: 1 - open,
        blink: blinks(s, 5.4),
        turn: ease.inOut(span(s, 7.6, 8.6)) + (p > 0 && p < 0.9 ? ease.inOut(p / 0.9) : 0),
        squash: 1 - 0.1 * (land(s, 7.98) + land(s, 8.53) + (p < 1 ? land(p, 0.5) : 0)),
        tilt: 0.05 * Math.sin(t * 1.4),
      });
    };
  },
};
