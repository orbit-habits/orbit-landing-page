// The phones: Orbit checks the day, looks at the week and lands on the month.
import { clamp, ease, idle, span, tour } from "../motion.js";
import { calm, css, find, flag } from "../stage.js";

export const phones = {
  still: 7.4,
  unit: (w) => clamp(w / 33, 25, 40),
  act(stage) {
    const orbit = stage.orbit();
    return (t) => {
      const LENGTH = 11.4;
      const s = t % LENGTH;
      const wide = stage.wide > 760;
      const pin = (q) => stage.spot(`.phones ${q} .pin`);
      const [topX, topY] = stage.spot(".phones .two .pin.top");
      const top = [topX, topY - 0.02];
      const bar = (i) => stage.spot(`.phones .two [data-bar="${i}"] .pin`);
      const month = wide && stage.spot(".phones .three .now i", 0.5, 0);
      const stops = wide
        ? [
            { t: 0, at: top },
            { t: 1.7, at: pin('[data-habit="2"]'), high: 1.5 },
            { t: 3.0, at: pin('[data-habit="3"]'), high: 0.7 },
            { t: 4.7, at: bar(1), high: 2 },
            { t: 5.5, at: bar(4), high: 1.2 },
            { t: 6.2, at: bar(6), high: 0.7 },
            { t: 7.7, at: month, high: 1.6 },
            { t: 10.4, at: top, high: 1.2, air: 0.6 },
          ]
        : [
            { t: 0, at: top },
            { t: 1.8, at: bar(0), high: 0.8, air: 0.6 },
            { t: 2.6, at: bar(1), high: 0.7 },
            { t: 3.4, at: bar(2), high: 0.7 },
            { t: 4.6, at: bar(4), high: 1.4 },
            { t: 5.4, at: bar(5), high: 0.7 },
            { t: 6.2, at: bar(6), high: 0.7 },
            { t: 9.6, at: top, high: 1, air: 0.7 },
          ];
      const m = tour(s, stops, { high: 1 });
      const first = t < 0.7 ? 1 - ease.in(span(t, 0, 0.55)) : 0;
      const done = m.i === stops.length - 2;
      const size = wide ? 0.74 : 0.68;
      stage.move(orbit, {
        ...m,
        at: [m.at[0], m.at[1] + first * 9, 0.4],
        seat: true,
        size,
        curious: 0.35,
        squash:
          m.squash -
          (t < 2
            ? 0.26 *
              Math.exp(-7 * Math.max(0, t - 0.55)) *
              Math.cos(19 * Math.max(0, t - 0.55)) *
              (t > 0.55 ? 1 : 0)
            : 0),
        happy: done
          ? ease.inOut(span(m.since, 0.1, 0.24)) *
            (1 - ease.inOut(span(s, stops.at(-1).t - 1.1, stops.at(-1).t - 0.95)))
          : 0,
        blink: idle(s, 2.9, 1),
        glance: first ? [0, -0.9] : m.glance,
      });
      if (wide && !calm)
        for (const [n, k] of [
          [2, 1],
          [3, 2],
        ]) {
          const row = find(`.phones [data-habit="${n}"]`);
          const since = s - stops[k].t;
          flag(row, "done", since >= 0 && s < LENGTH - 0.4);
          css(
            row,
            "--pop",
            (
              1 -
              0.05 * Math.exp(-6 * Math.max(0, since)) * Math.cos(20 * since) * (since >= 0 ? 1 : 0)
            ).toFixed(3),
          );
        }
      for (let i = 0; i < 7; i += 1) {
        const mine =
          (wide ? { 3: 1, 4: 4, 5: 6 } : { 1: 0, 2: 1, 3: 2, 4: 4, 5: 5, 6: 6 })[m.i] === i;
        css(
          find(`.phones .two [data-bar="${i}"] i`),
          "--rise",
          mine && m.since >= 0
            ? (1 - 0.1 * Math.exp(-6 * m.since) * Math.cos(20 * m.since)).toFixed(3)
            : "1",
        );
      }
      if (wide)
        css(
          find(".phones .three .now i"),
          "--pop",
          done && m.since > 0
            ? (1 + 0.3 * Math.exp(-5 * m.since) * Math.cos(16 * m.since)).toFixed(3)
            : "1",
        );
    };
  },
};
