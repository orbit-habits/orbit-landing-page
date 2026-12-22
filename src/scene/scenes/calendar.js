// The month: the habits go round the calendar, behind it and in front of it.
import { clamp, ease, hop, idle, land, mix, span } from "../motion.js";
import { NAMES, onBeat, pathAt } from "../orbit-path.js";
import { calm, css, find } from "../stage.js";

const TIME = 9;
const CARD = ".f-calendar .card";
const act = (front) => (stage) => {
  const things = NAMES.map((n) => stage.habit(n));
  const orbit = front && stage.orbit();
  return (t) => {
    const [l, top] = stage.spot(CARD, 0, 0);
    const [r, low] = stage.spot(CARD, 1, 1);
    const [w, h] = [r - l, top - low];
    const mid = [(l + r) / 2, (top + low) / 2];
    const arrive = ease.outHard(span(t, 0, 1.4));
    let bell = 0;
    things.forEach((g, i) => {
      const room = Math.min(w / 2 + 3.4, stage.w / 2 - 0.62);
      const far = clamp((room - w / 2 - 0.9) / 2);
      const p = pathAt(i, t, {
        rx: room * mix(1.6, 1, arrive),
        ry: mix(h / 2 + 0.36, h * 0.36, far),
        rz: 1.6,
        slope: mix(0.1, 0.14, far),
        turn: TIME,
        phase: 0.02,
      });
      const mine = front ? p.depth >= 0 : p.depth < 0;
      const beat = onBeat(i, t + TIME * 0.02, TIME);
      if (NAMES[i] === "clock") bell = beat;
      const at = [
        mid[0] + p.at[0],
        mid[1] + p.at[1] + (p.depth > 0 ? -mix(0.5, h * 0.2 + 0.4, far) * p.depth : 0.1),
        p.at[2],
      ];
      stage.put(g, {
        at: front ? stage.shy(at, 0.9, 0.35) : at,
        scale: mine ? mix(0.95, 1.4, far) * mix(0.8, 1, (p.depth + 1) / 2) * (1 + 0.16 * beat) : 0,
        yaw: p.yaw,
        roll: p.roll + (NAMES[i] === "clock" ? 0.12 * Math.sin(t * 46) * beat : 0),
      });
      if (NAMES[i] === "clock") g.ring(0.5 * Math.sin(t * 62) * beat);
    });
    if (!front) return;
    // The month fills day by day, then each event answers to the clock.
    if (!stage.days?.[0]?.isConnected)
      stage.days = [...document.querySelectorAll(`${CARD} .day:not(.future)`)];
    stage.days.forEach((d, i) => {
      const since = t - 0.7 - i * 0.13;
      css(d, "--on", calm || since > 0 ? "1" : "0");
      const round = (t % TIME) - 5.2 - i * 0.045;
      const wave = t > 5 && round > 0 && round < 0.7 ? 0.13 * Math.sin((Math.PI * round) / 0.7) : 0;
      css(
        d.querySelector("i"),
        "--pop",
        (
          1 +
          (since > 0 && since < 1 ? 0.4 * Math.exp(-6 * since) * Math.cos(16 * since) : 0) +
          wave
        ).toFixed(3),
      );
    });
    document
      .querySelectorAll(`${CARD} .event`)
      .forEach((e, i) =>
        css(e, "--pop", (1 + 0.05 * bell * Math.abs(Math.sin(t * 14 + i))).toFixed(3)),
      );
    const s = t % TIME;
    const glance =
      bell > 0.1
        ? [0.1, -1]
        : s % 4.5 < 2.6
          ? [mix(-0.7, 0.7, ease.inOut((s % 4.5) / 2.6)), -0.75]
          : [0, -0.05];
    const j = hop(s, 5.1, 0.42);
    stage.move(orbit, {
      at: [mid[0], top - 0.02 + j * 0.45, 0],
      seat: true,
      size: mix(0.92, 1.12, clamp((stage.w - 9) / 6)),
      glance,
      blink: idle(t, 3.3),
      happy: ease.inOut(span(s, 5.1, 5.25)) * (1 - ease.inOut(span(s, 7.2, 7.35))),
      turn: ease.inOut(span(s, 5.05, 5.85)),
      squash: 1 - 0.14 * land(s, 5.54) + 0.02 * Math.sin(t * 2.2),
      tilt: 0.06 * Math.sin(t * 1.4),
    });
  };
};
const sheet = {
  habits: NAMES,
  still: 6.2,
  // Orbit fits between the title and the card, with room for its jump.
  unit: (w) => clamp(Math.min(w / 28, find(CARD).offsetTop / 3.2), 24, 46),
};
export const calendar = { ...sheet, act: act(true) };
/** The habits behind the card. The two sheets have one clock. */
export const calendarBack = { ...sheet, follows: "c-calendar", act: act(false) };
