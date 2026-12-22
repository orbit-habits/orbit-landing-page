// The iPhone: Orbit comes through the glass.
import { talk } from "../../scripts/page-signals";
import { clamp, ease, hop, idle, land, mix, span, spring, toward } from "../motion.js";
import { envelope, slate } from "../solids.js";
import { find } from "../stage.js";

export const ios = {
  still: 3,
  unit: (w, h) => Math.min(h / 6.9, w / 5.6),
  act(stage) {
    const orbit = stage.orbit();
    const thing = stage.add(slate(2.5, 4.9), { facing: true });
    const letter = stage.add(envelope(), { facing: true });
    const shade = stage.ground(3.2);
    let sent = -9;
    let wrong = -9;
    talk.addEventListener("sent", () => {
      sent = stage.t;
    });
    talk.addEventListener("wrong", () => {
      wrong = stage.t;
    });
    const field = find("#email");
    return (t) => {
      stage.look(0.05 * Math.sin(t * 0.6));
      const come = 1 - ease.outHard(span(t, 0, 1.0));
      const hit = land(t, 0.75, 0.1);
      const d = t - sent;
      const catchIt = d > 0.95 && d < 2 ? Math.exp(-6 * (d - 0.95)) * Math.cos(20 * (d - 0.95)) : 0;
      stage.put(thing, {
        at: [0, 0.1 - come * 1.6 + 0.08 * Math.sin(t * 1.5) - catchIt * 0.18, -1],
        scale: 1 - come * 0.75,
        yaw: -0.38 + come * 4 + 0.08 * Math.sin(t * 0.9),
        pitch: 0.05,
        roll: -0.07 + 0.02 * Math.sin(t * 1.1) + catchIt * 0.05,
      });
      shade.lay(0, -2.72, come * 3 + 0.3, 1.2);
      shade.position.z = -2.4;
      // Orbit is far behind the glass, then it comes near, and its ring is wider than the phone.
      const out = spring(t - 1.05, { hertz: 1.5, damping: 0.42 });
      const size = mix(0.06, 1.22, clamp(out, 0, 1.3));
      const glad = Math.max(
        d < 3.4 ? ease.inOut(span(d, 0.9, 1.05)) * (1 - ease.inOut(span(d, 3.2, 3.35))) : 0,
        ease.inOut(span(t, 1.35, 1.5)) * (1 - ease.inOut(span(t, 2.9, 3.05))),
      );
      const no = t - wrong;
      const typing = document.activeElement === field;
      const glance =
        no < 1.48
          ? [0.8 * Math.sin(no * 8.5), 0]
          : d < 0.95
            ? toward([0, 0.2], letter.position.toArray())
            : typing
              ? [0.95, -0.35 + Math.min(0.2, field.value.length * 0.01)]
              : t % 6 > 3.4 && t % 6 < 5
                ? [0.95, -0.3]
                : [0, 0];
      const j = hop(d, 1.1, 0.4) + hop(d, 1.6, 0.4);
      stage.move(orbit, {
        at: [0.05, 0.25 + 0.1 * Math.sin(t * 1.5 + 0.6) + j * 0.5, 1.4],
        size: Math.max(0.02, size) * (t > 0.95 ? 1 : 0.001),
        glance,
        curious: typing ? 0.1 : 0.7,
        happy: glad,
        blink: idle(t, 3.6),
        squash: 1 - 0.16 * catchIt - 0.1 * hit,
        turn: t < 3 ? -1 + ease.out(span(t, 1.0, 1.9)) : j ? ease.inOut(span(d, 1.05, 1.9)) : 0,
        tilt: 0.05 * Math.sin(t * 1.2),
      });
      const k = span(d, 0.05, 0.95);
      const gone = ease.in(span(d, 1.0, 1.3));
      const start = [stage.w / 2 + 0.6, -0.6];
      const to = [0.1, 0.3];
      stage.put(letter, {
        at: [
          mix(start[0], to[0], ease.inOut(k)),
          mix(start[1], to[1], k) + Math.sin(Math.PI * k) * 1.6,
          3,
        ],
        scale: d > 0 && d < 1.3 ? 1.1 * (1 - gone) : 0,
        roll: (1 - k) * -3.2,
        yaw: (1 - k) * 2,
      });
    };
  },
};
