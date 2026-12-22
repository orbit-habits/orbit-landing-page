// The week: one look, and each day answers with its habit.
import { show } from "../../scripts/cards";
import { blinks, bounce, clamp, ease, hop, land, mix, ring, span } from "../motion.js";
import { FACING, NAMES } from "../orbit-path.js";
import { calm, css, find } from "../stage.js";

const LOOKS = [0.7, 1.2, 1.7, 2.2, 4.3, 4.8, 5.3];
export const week = {
  habits: NAMES,
  still: 7,
  unit: (w) => clamp(w / 21.5, 32, 71),
  act(stage) {
    const orbit = stage.orbit();
    const things = ["shoe", "clock", "bottle", null, "book", "glass", "plant"].map(
      (n) => n && stage.habit(n),
    );
    return (t) => {
      const LENGTH = 11;
      const s = t % LENGTH;
      const top = stage.spot(".f-week .card", 0.5, 0)[1];
      const x = (i) => stage.spot(`.f-week [data-week="${i}"]`, 0.5)[0];
      const step = x(1) - x(0);
      const size = Math.min(1.12, step * 0.92);
      things.forEach((g, i) => {
        const since = s - LOOKS[i];
        if (!g) return;
        const high = stage.h / 2 - top + 1;
        const fell = bounce(since + 0.42, high, { gravity: 46, spring: 0.36 });
        const leave = ease.in(span(s, LENGTH - 0.9 + i * 0.05, LENGTH - 0.35 + i * 0.05));
        const wave = hop(s, 6.3 + i * 0.1, 0.42) + hop(s, 7.0 + i * 0.1, 0.4) * 0.6;
        stage.put(g, {
          at: [
            x(i),
            top + size * 0.47 + (since > -0.42 ? fell : 9) + wave * 0.7 - leave * 2.2,
            1.6,
          ],
          scale: size,
          yaw: FACING[g.habit] + wave * 0.6,
          roll: 0.16 * ring(since, 3, 5),
        });
        if (g.habit === "clock") g.ring(0.4 * Math.sin(t * 60) * wave);
      });
      for (let i = 0; i < 7; i += 1) {
        const since = s - LOOKS[i];
        const cell = find(`.f-week [data-week="${i}"] i`);
        css(
          cell,
          "--pop",
          since > 0 && since < 1.2 && i !== 3
            ? (1 + 0.32 * Math.exp(-5 * since) * Math.cos(15 * since)).toFixed(3)
            : "1",
        );
      }
      const now = LOOKS.findLastIndex((k) => s >= k - 0.1);
      if (now >= 0 && !calm && s < 6.2 && t > 0.2) show("week", now);
      // The eyes sweep the week. On the empty day they stop, look at the person, and go on.
      const next =
        now < 0
          ? 0
          : clamp(now + (now < 6 ? ease.inOut(span(s, LOOKS[now], LOOKS[now + 1])) : 0), 0, 6);
      let glance = [mix(-0.98, 0.98, (now === 3 && s < 3.95 ? 3 : next) / 6), -0.6];
      if (s < 0.3) glance = [mix(0, -0.98, ease.out(s / 0.3)), mix(0, -0.6, s / 0.3)];
      if (now === 3 && s > 2.75 && s < 3.85) glance = [0, 0.05];
      if (s > 6.1) glance = [0, -0.1];
      const glad = ease.inOut(span(s, 5.95, 6.1)) * (1 - ease.inOut(span(s, 8.9, 9.05)));
      const j = hop(s, 6.2, 0.4) + hop(s, 6.75, 0.4);
      const R = Math.min(2.25, stage.w * 0.18, (stage.h / 2 - top) / 1.9);
      stage.move(orbit, {
        at: [0, top + R * 0.6 + 0.05 * Math.sin(t * 1.5) + j * 0.35, -0.4],
        size: R,
        curious: 0.3,
        glance,
        happy: glad,
        blink: blinks(s, 3.0, 3.25, 10),
        wide: 1 + 0.14 * ease.out(span(s, 2.25, 2.4)) * (1 - ease.inOut(span(s, 2.75, 2.9))),
        tilt: 0.04 * Math.sin(t * 1.2),
        squash: 1 - 0.06 * (land(s, 6.6) + land(s, 7.15)),
      });
    };
  },
};
