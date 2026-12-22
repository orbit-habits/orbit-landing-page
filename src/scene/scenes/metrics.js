// The progress: the bars are stairs, and one of them is missing.
import { show } from "../../scripts/cards";
import { blinks, clamp, ease, hop, land, span, tour } from "../motion.js";
import { calm, css, find } from "../stage.js";

export const metrics = {
  still: 6.6,
  unit: (w) => clamp(w / 21.5, 27, 65),
  act(stage) {
    const orbit = stage.orbit();
    return (t) => {
      const LENGTH = 10.4;
      const s = t % LENGTH;
      const spots = Array.from({ length: 7 }, (_, i) =>
        stage.spot(`.f-metrics [data-bar="${i}"] .pin`),
      );
      const step = spots[1][0] - spots[0][0];
      const size = Math.min(0.86, step * 0.54);
      const times = [0.9, 1.6, 2.3, 3.0, 5.5, 6.2, 6.9];
      // The day with no mark is a hole between two bars. Orbit falls in, looks at the person, and jumps out.
      const stops = [
        { t: 0, at: [spots[0][0] - step * 1.9, spots[0][1] + 3.2] },
        ...times.map((when, i) => ({
          t: when,
          at: spots[i],
          high: i === 3 ? 0.35 : i === 4 ? 0.9 : i ? 0.62 : 0.6,
          air: i === 4 ? 0.6 : i === 3 ? 0.5 : 0.42,
        })),
        { t: 9.5, at: [spots[6][0] + step * 2.4, spots[6][1] + 4], high: 0.9, air: 0.6 },
      ];
      const m = tour(s, stops);
      const day = m.i - 1;
      if (day >= 0 && day < 7 && m.since >= 0 && !calm && t > 0.5) show("metric", day);
      for (let i = 0; i < 7; i += 1) {
        const since = s - times[i];
        const rise = t < LENGTH && !calm ? ease.over(span(t, times[i] - 0.62, times[i] - 0.18)) : 1;
        css(
          find(`.f-metrics [data-bar="${i}"] i`),
          "--rise",
          (
            Math.max(0.001, rise) *
            (since >= 0 && since < 1.4 && i !== 3
              ? 1 - 0.09 * Math.exp(-6 * since) * Math.cos(20 * since)
              : 1)
          ).toFixed(3),
        );
      }
      // The place of a bar that still grows is its full height, so the stop does not move under Orbit.
      const hole = day === 3 && m.since >= 0;
      const glance = hole && s < 4.8 ? (s < 3.85 ? [0.6, 0.6] : [0, 0.05]) : m.glance;
      const glad =
        day === 6
          ? ease.inOut(span(m.since, 0.12, 0.26)) * (1 - ease.inOut(span(s, 8.4, 8.55)))
          : 0;
      const j = hop(s, 7.25, 0.36) + hop(s, 7.7, 0.36);
      stage.move(orbit, {
        ...m,
        at: [m.at[0], m.at[1] + j * 0.5, 0.5],
        seat: true,
        size,
        curious: 0.2,
        glance,
        happy: glad,
        blink: blinks(s, 4.55, 4.8),
        wide: hole ? 1 + 0.18 * (1 - ease.inOut(span(s, 3.9, 4.1))) : 1,
        squash: m.squash - 0.12 * (land(s, 7.61) + land(s, 8.06)),
      });
    };
  },
};
