// The title of the features: Orbit calls the habits to work.
import { blinks, bounce, ease, hop, land, mix, span } from "../motion.js";
import { FACING, NAMES, THING } from "../orbit-path.js";

export const title = {
  habits: NAMES,
  still: 3.5,
  unit: (w, h) => Math.min(h / 4.1, w / 9),
  act(stage) {
    const orbit = stage.orbit();
    const things = NAMES.map((n) => stage.habit(n));
    return (t) => {
      const s = t % 9;
      const step = Math.min(1.8, (stage.w - 2.2) / 6.9);
      things.forEach((g, i) => {
        const x = (i - 2.5 + (i > 2 ? 0.95 : -0.95)) * step;
        const come = bounce(t - 0.15 - i * 0.13, 5);
        const wave = hop(s, 3 + i * 0.12, 0.44) + hop(s, 3.6 + i * 0.12, 0.4) * 0.6;
        stage.put(g, {
          at: stage.shy([x, -stage.h / 2 + 0.72 + come + wave * 0.9, 0]),
          scale: THING * Math.min(0.72, step * 0.52),
          yaw: FACING[NAMES[i]] + wave * 0.5,
          roll: 0.12 * Math.sin(wave * 3) + 0.03 * Math.sin(t * 2 + i),
        });
        if (g.habit === "clock") g.ring(0.4 * Math.sin(t * 60) * wave);
      });
      const low = -stage.h / 2 + 0.12 + Math.min(1.05, step * 0.74);
      const glance = s > 2.7 && s < 4.5 ? [mix(-0.95, 0.95, span(s, 2.8, 4.2)), -0.45] : [0, 0];
      stage.move(orbit, {
        at: [0, low + hop(s, 4.5) * 0.5 + hop(s, 5) * 0.5, 0.4],
        size: Math.min(1.05, step * 0.74),
        glance,
        happy: ease.inOut(span(s, 4.45, 4.6)) * (1 - ease.inOut(span(s, 6.6, 6.75))),
        blink: blinks(s, 1.2, 7.6),
        squash: 1 - 0.12 * (land(s, 4.86) + land(s, 5.36)),
        turn: ease.inOut(span(s, 4.5, 5.3)),
        tilt: 0.05 * Math.sin(t * 1.5),
      });
    };
  },
};
