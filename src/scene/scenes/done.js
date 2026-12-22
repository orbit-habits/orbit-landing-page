// The confirmed email: the letter comes, the seal says yes, and Orbit is happy. A link that is not good any more gets no seal.
import { blinks, clamp, ease, hop, land, mix, ring, span, spring } from "../motion.js";
import { INKS } from "../paint.js";
import { confetti, envelope, tick } from "../solids.js";
import { calm, find } from "../stage.js";

const LENGTH = 8;
const SEAL = 1.5;
export const done = {
  still: 3,
  unit: (w, h) => Math.min(h / 5.3, w / 6.6),
  act(stage) {
    const orbit = stage.orbit();
    const letter = stage.add(envelope(), { facing: true });
    const seal = stage.add(tick(), { facing: true });
    const [left, right] = [stage.ground(2.6), stage.ground(1.9)];
    const colors = ["orange", "yellow", "blue", "purple", "green"].map((name) => INKS[name][0]);
    const papers = stage.add(confetti({ count: 46, colors, speed: 6, spread: 1.7, size: 0.13 }));
    return (t) => {
      const good = find("#confirmed-invalid")?.hidden ?? true;
      const s = t < LENGTH ? t : LENGTH * 0.4 + ((t - LENGTH) % LENGTH);
      const come = ease.outHard(span(t, 0, 1));
      const float = 0.1 * Math.sin(t * 1.7);
      const again = ease.inOut(span(s, 6.1, 7.1));
      const place = [1.9 + (1 - come) * (stage.w / 2 + 1), 0.1 + float];
      const hit = ring(t - SEAL, 2.4, 4);
      stage.put(letter, {
        at: [...place, 0],
        scale: 1.62,
        yaw: -0.3 + again * Math.PI * 2 + (1 - come) * 3,
        roll: 0.05 * Math.sin(t * 1.3) + 0.1 * (good ? hit : 0),
      });
      const pressed = spring(t - SEAL, { hertz: 3, damping: 0.42 });
      const size = t > SEAL ? mix(2.3, 1.35, clamp(pressed)) * Math.min(1, (t - SEAL) * 14) : 0;
      const behind = Math.sin(Math.PI * again);
      seal.visible = false;
      if (good)
        stage.put(seal, {
          at: [place[0] + 0.85, place[1] - 0.5, 1],
          scale: size * (1 - ease.out(behind)),
          yaw: -0.2,
          roll: -0.12,
        });
      papers.position.set(place[0], place[1] - 0.2, 0.6);
      papers.set(calm || !good ? -1 : t - SEAL);

      const jumps = good ? hop(s, 1.75, 0.42) + hop(s, 2.27, 0.42) + hop(s, 6.2, 0.42) : 0;
      const lands = good ? land(s, 2.13) + land(s, 2.65) + land(s, 6.58) : 0;
      const glad = ease.inOut(span(s, 1.65, 1.8)) * (1 - ease.inOut(span(s, 5.2, 5.35)));
      const cheer = ease.inOut(span(s, 6.15, 6.3)) * (1 - ease.inOut(span(s, 7.6, 7.75)));
      left.lay(-1.42, -1.75, 0.3 + jumps * 0.5);
      right.lay(place[0], -1.75, 0.5 + float);
      stage.move(orbit, {
        at: [-1.42, -0.2 + 0.05 * Math.sin(t * 1.6) + jumps * 0.4, 0],
        size: 1.12,
        glance: s < 1.6 || (s > 5.3 && s < 6.2) || !good ? [0.9, -0.1] : [0.1, 0],
        curious: 0.5,
        happy: good ? Math.max(glad, cheer) : 0,
        blink: blinks(s, 0.8, 5.6),
        squash: 1 - 0.12 * lands + 0.05 * jumps,
        turn: good ? ease.inOut(span(s, 1.75, 2.6)) : 0,
        tilt: 0.05 * Math.sin(t * 1.4),
      });
    };
  },
};
