// The page that is not there: Orbit looks for something in each wrong place, while it floats away over its head.
import { blinks, ease, hop, land, mix, ring, span, toward } from "../motion.js";

const LENGTH = 11;
/** The moment when Orbit sees the plant at last. */
const SEEN = 5.4;
export const lost = {
  habits: ["plant"],
  still: 6.1,
  unit: (w, h) => Math.min(h / 5.2, w / 6.2),
  act(stage) {
    const orbit = stage.orbit();
    const plant = stage.habit("plant");
    const shadow = stage.ground(3.2);
    return (t) => {
      const s = t % LENGTH;
      const k = s / LENGTH;
      const edge = Math.min(stage.w / 2, 6) + 1.2;
      const away = ease.in(span(s, 7.2, LENGTH));
      const thing = [
        mix(-edge, edge * 0.72, k) + away * edge * 0.5,
        1.76 + 0.18 * Math.sin(k * Math.PI * 5) + away * 0.7,
        -0.6,
      ];
      stage.put(plant, {
        at: stage.shy(thing),
        scale: 1.35 * (1 - 0.25 * away),
        yaw: 0.4 + k * Math.PI * 2,
        roll: 0.5 - k * Math.PI * 2,
      });

      const jump = hop(s, 7, 0.62);
      const start = hop(s, SEEN + 0.1, 0.3);
      const at = [0.3 * jump, -0.8 + 0.05 * Math.sin(t * 1.6) + 0.32 * jump + 0.12 * start];
      const look = [
        [0, [0.1, -0.5]],
        [0.7, [0.95, -0.35]],
        [2.1, [-0.95, -0.4]],
        [3.6, [0.55, -0.9]],
        [4.6, [0, 0.05]],
        [SEEN, toward(at, thing)],
        [9.3, [0, 0.05]],
        [10.3, [0.1, -0.5]],
      ].findLast(([when]) => s >= when)[1];
      const surprise = span(s, SEEN + 0.15, SEEN + 0.3) * (1 - span(s, 8, 8.3));
      shadow.lay(0, -2.3, 0.3 + jump, 1);
      stage.move(orbit, {
        at,
        size: 1.12,
        glance: look,
        curious: 0.6,
        wide: 1 + 0.2 * surprise,
        blink: blinks(s, 2.0, 3.5, 4.9, 9.25, 9.6),
        squash: 1 + 0.07 * jump - 0.16 * land(s, 6.94) - 0.16 * land(s, 7.68),
        tilt: 0.06 * Math.sin(t * 1.4) + 0.12 * ring(s - 4.6, 1.6, 2.6),
      });
    };
  },
};
