// The questions: Orbit answers each one with its body.
import { talk } from "../../scripts/page-signals";
import { clamp, ease, hop, idle, land, mix, ring, span, spring } from "../motion.js";
import { tick } from "../solids.js";

export const faq = {
  habits: ["clock", "plant"],
  still: 1,
  unit: (w, h) => Math.min(h / 4.7, w / 6.6),
  act(stage) {
    const orbit = stage.orbit();
    const bell = stage.habit("clock");
    const plant = stage.habit("plant");
    const seal = stage.add(tick(), { facing: true });
    let key = "";
    let when = -9;
    talk.addEventListener("question", (e) => {
      key = e.detail;
      when = stage.t;
      stage.redraw();
    });
    return (t) => {
      const d = key ? t - when : 99;
      const c = [-0.35, -0.15];
      const until = (end) => 1 - ease.inOut(span(d, end - 0.2, end));
      let [glance, happy, turn, wide, lift, blink, tilt] = [
        d < 0.45 ? [0.95, 0.1] : [Math.sin(t * 0.6) * 0.3, 0.05],
        0,
        0,
        1,
        0,
        idle(t, 3.6),
        0.05 * Math.sin(t * 1.3),
      ];
      [bell, plant, seal].forEach((g) => {
        g.visible = false;
      });
      if (key === "what" && d < 4) {
        // It is time: the clock comes round and rings.
        const k = spring(d - 0.3, { hertz: 1.7, damping: 0.5 }) * until(4);
        const rings = d > 0.9 && d < 2.6 ? 1 : 0;
        stage.put(bell, {
          at: [c[0] + 2.35, c[1] - 0.1 + Math.abs(Math.sin(d * 13)) * 0.16 * rings, 0.6],
          scale: 1.7 * Math.max(0, k),
          roll: 0.13 * Math.sin(t * 46) * rings,
          yaw: -0.25,
        });
        bell.ring(0.5 * Math.sin(t * 60) * rings);
        if (d > 0.4) glance = [0.95, -0.05];
        happy = span(d, 2.5, 2.65) * until(3.9);
      } else if (key === "approval" && d < 4) {
        // No, it does not. Orbit shakes its head, and waits for the yes.
        const no = d > 0.4 && d < 2 ? Math.sin((d - 0.4) * 7.85) : 0;
        if (d > 0.4 && d < 2) glance = [no * 0.95, 0];
        else if (d >= 2) glance = [0.85, 0.05];
        const k = spring(d - 2.3, { hertz: 2.8, damping: 0.42 });
        stage.put(seal, {
          at: [c[0] + 2.35, c[1] + 0.05, 1],
          scale: d > 2.3 ? mix(2.9, 1.75, clamp(k)) * until(4) : 0,
          yaw: -0.15,
        });
        happy = span(d, 2.45, 2.6) * until(3.9);
        tilt += no * 0.08;
      } else if (key === "miss" && d < 4.2) {
        // The plant falls, and Orbit takes it back up.
        const f = d - 0.35;
        const down = f < 0 ? 0 : Math.min(1, (f * f) / 0.3);
        const up = ease.outHard(span(d, 1.7, 2.3));
        const y = mix(mix(1.3, -1.45, down), 0.1, up);
        stage.put(plant, {
          at: [c[0] + 2.35, c[1] + y + 0.2 * Math.abs(ring(f - 0.55, 1.6, 4)) * (1 - up), 0.6],
          scale: 1.6 * Math.min(1, d * 6) * until(4.2),
          roll: 1.35 * down * (1 - up),
          yaw: 0.3,
        });
        glance = d < 1.7 ? [0.9, clamp(y * 0.7, -1, 0.7)] : [0.9, 0];
        wide = f > 0 && d < 1.6 ? 1.2 : 1;
        lift = hop(d, 1.55, 0.5);
        happy = span(d, 2.3, 2.45) * until(4.1);
      } else if (key === "plans" && d < 3.6) {
        lift = hop(d, 0.4, 0.42) + hop(d, 0.95, 0.42) + hop(d, 1.5, 0.42);
        turn = ease.inOut(span(d, 0.35, 1.9)) * 2;
        happy = span(d, 0.4, 0.55) * until(3.5);
        glance = [0, 0];
      } else if (key === "platforms" && d < 4) {
        // One slow look round all the places.
        const round = Math.PI * ease.inOut(span(d, 0.5, 2.3));
        glance = d < 2.4 ? [-0.9 * Math.cos(round), 0.3 - 0.9 * Math.sin(round)] : [0, 0];
        happy = span(d, 2.5, 2.65) * until(3.9);
      }
      const flat = [0.82, 1.37, 1.92].reduce(
        (sum, w) => sum + (key === "plans" ? land(d, w) : 0),
        0,
      );
      stage.move(orbit, {
        at: [c[0], c[1] + 0.05 * Math.sin(t * 1.6) + lift * 0.55, 0],
        size: 1.32,
        glance,
        curious: d < 4.2 ? 0.1 : 0.85,
        happy: clamp(happy),
        turn,
        wide,
        blink,
        tilt,
        squash: 1 - 0.13 * flat,
      });
    };
  },
};
