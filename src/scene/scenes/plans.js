// The plans: Orbit rides the switch.
import { plan, talk } from "../../scripts/page-signals";
import { blinks, ease, hop, idle, mix, ring, span, spring } from "../motion.js";
import { depthScale, NAMES, pathAt } from "../orbit-path.js";
import { calm, css, find, still } from "../stage.js";

export const plans = {
  habits: NAMES,
  still: 2,
  unit: (w, h) => Math.min(h / 5.1, w / 6.4),
  act(stage) {
    const orbit = stage.orbit();
    const things = NAMES.map((n) => stage.habit(n));
    let from = 0;
    let when = -9;
    let poked = -9;
    talk.addEventListener("plan", () => {
      from = stage.slide ?? 0;
      when = stage.t - (still() ? 9 : 0);
      stage.redraw();
    });
    stage.canvas.onclick = () => {
      poked = stage.t;
    };
    const over = { "plan-free": [-0.8, -0.75], "plan-pro": [0.8, -0.75] };
    let eye = null;
    for (const [id, at] of Object.entries(over)) {
      find(`#${id}`).onpointerenter = () => {
        eye = at;
      };
      find(`#${id}`).onpointerleave = () => {
        eye = null;
      };
    }
    return (t) => {
      const to = plan.period === "year" ? 0 : 1;
      const d = calm ? 9 : t - when;
      const go = 0.16;
      const fly = 0.42;
      const k = span(d, go, go + fly);
      stage.slide = when < 0 && !calm ? to : mix(from, to, ease.inOut(k));
      const thumb = find("#thumb");
      css(thumb, "--slide", `${(stage.slide * 100).toFixed(2)}%`);
      const since = d - go - fly;
      const flat = since > 0 ? Math.exp(-7 * since) * Math.cos(20 * since) : 0;
      css(thumb, "--sy", (1 - 0.14 * flat).toFixed(3));
      css(thumb, "--sx", (1 + 0.05 * flat).toFixed(3));
      const sw = find(".switch").getBoundingClientRect();
      const x = (n) =>
        (sw.left + 5 + ((sw.width - 10) / 2) * (n + 0.5) - stage.box.left - stage.wide / 2) /
        stage.unit;
      const y = -(sw.top + 5 - stage.box.top - stage.high / 2) / stage.unit;
      const p = t - poked;
      const j = 1.5 * 4 * k * (1 - k) + hop(p, 0.02, 0.46) * 0.7;
      const crouch = d < go ? ease.out(d / go) : 0;
      // A year makes Orbit glad. A month makes it look at the price.
      const happy = Math.max(
        to === 0
          ? ease.inOut(span(d, go + fly - 0.02, go + fly + 0.1)) *
              (1 - ease.inOut(span(d, 3.2, 3.35)))
          : 0,
        p < 1 ? 1 - span(p, 0.85, 1) : 0,
      );
      const glance =
        d < go + fly
          ? [Math.sign(to - from) * 0.95, -0.3]
          : d < 2.2
            ? [0.7, -0.95]
            : (eye ?? [Math.sin(t * 0.7) * 0.4, Math.sin(t * 0.5) * 0.15]);
      const at = [mix(x(from), x(to), ease.inOut(k)), y + j, 0.5];
      if (when < 0) at[0] = x(to);
      stage.move(orbit, {
        at,
        seat: true,
        size: 1.02,
        glance,
        curious: eye ? 0.1 : 0.7,
        happy,
        blink: Math.max(idle(t, 3.9), blinks(d, 2.3)),
        squash:
          1 -
          0.2 * crouch -
          0.24 * flat +
          0.06 * Math.sin(Math.PI * k) -
          (p > 0.4 && p < 1.4
            ? 0.2 * Math.exp(-7 * (p - 0.48)) * Math.cos(19 * (p - 0.48)) * (p > 0.48 ? 1 : 0)
            : 0),
        wide: to === 1 && since > 0 ? 1 + 0.14 * (1 - span(since, 1.2, 1.5)) : 1,
        tilt: -0.2 * Math.sin(Math.PI * k) * Math.sign(to - from || 1) + 0.14 * ring(since, 2.6, 4),
        turn: to === 0 && when > 0 ? ease.inOut(span(d, go, go + 0.8)) : 0,
      });
      // In the year plan the six habits go round wide and slow. In the month plan they come close.
      const open =
        to === 0
          ? mix(
              from === 1 ? 0.72 : 1,
              1,
              spring(since, { hertz: 1.6, damping: 0.5 }) || (when < 0 ? 1 : 0),
            )
          : mix(1, 0.72, ease.inOut(span(d, 0.2, 0.9)));
      things.forEach((g, i) => {
        const q = pathAt(i, t, {
          rx: Math.min(4.1, stage.w / 2 - 0.6) * open,
          ry: 1.1 * open,
          rz: 2.4,
          slope: 0.16,
          turn: 8,
        });
        stage.put(g, {
          at: stage.shy([
            at[0] * 0.75 + q.at[0],
            y + 0.32 + 1.1 * open + q.at[1] + 0.06 * Math.sin(t * 2 + i),
            q.at[2],
          ]),
          scale: 1.35 * depthScale(q.depth),
          yaw: q.yaw,
          roll: q.roll,
        });
      });
    };
  },
};
