// The hero: the routine turns, falls, and one sentence brings it back.
import { talk } from "../../scripts/page-signals";
import { say } from "../../scripts/text";
import { loadFall } from "../habits.js";
import {
  blinks,
  clamp,
  ease,
  hop,
  land,
  mix,
  mix3,
  ring,
  span,
  spring,
  toward,
} from "../motion.js";
import { depthScale, FACING, LOOP, NAMES, onBeat, pathAt, THING } from "../orbit-path.js";
import { calm, css, find, flag } from "../stage.js";
import { follow } from "../follow.js";

/** The moment of the fall, and the place of the ground under the middle of the path. Both belong to the baked fall. */
const DROP = 5;
const FLOOR = -3.1;
/** Each habit is smaller than in the baked fall, so it has air round it. */
const SMALL = 0.7;

const SEND = 11;
const HOME = [0, 0.42, 0.84, 1.1, 1.36, 1.62].map((d) => SEND + 0.75 + d);
export const hero = {
  habits: NAMES,
  still: 1.2,
  unit: (w, h) => Math.min(h / 5.95, w / 7.7),
  async act(stage) {
    const falls = await loadFall();
    const orbit = stage.orbit();
    const things = NAMES.map((n) => stage.habit(n));
    let poked = -9;
    stage.canvas.onclick = () => {
      poked = stage.t;
    };
    const typed = find("#typed");
    const box = find("#say");
    const send = find("#send");
    let words = [];
    const [SAG, LEAN] = [
      [0.05, 0.1, 0.06, 0.09, 0.05],
      [-2.6, 7, -5.5, 6, 2.8],
    ];
    send.onclick = () => {
      const s = stage.t % LOOP;
      if (s > DROP + 2.6 && s < SEND - 0.2) stage.start -= (SEND - 0.2 - s) * 1000;
      else poked = stage.t;
    };
    talk.addEventListener("language", () => {
      typed.last = "";
    });
    return (t) => {
      const s = t % LOOP;
      stage.look(
        0.05 * Math.sin((t * Math.PI * 2) / LOOP),
        0.02 * Math.sin((t * Math.PI * 4) / LOOP),
      );
      const c = [0, -stage.h / 2 - FLOOR + 0.03, 0];
      const rows = falls[stage.wide > 820 ? "wide" : "tall"];
      const fell = (i, f) => {
        const k = clamp(f, 0, 3.28) * 60;
        const a = Math.floor(k);
        const at = (a * 6 + i) * 3;
        const b = Math.min(rows.length - 18 + i * 3, at + 18);
        return [0, 1, 2].map((n) => mix(rows[at + n], rows[b + n], k - a));
      };
      const loose = ease.in(span(s, DROP - 1.5, DROP)) * (s < DROP ? 1 : 0);
      things.forEach((g, i) => {
        const back = HOME[i];
        const go = back - 0.66;
        const f = s - DROP;
        const p = pathAt(i, t);
        const wake = loose * 0.34;
        const path = {
          at: [
            c[0] + p.at[0] + wake * 0.5 * Math.sin(t * 13 + i * 2),
            c[1] + p.at[1] + wake * Math.sin(t * 11 + i * 1.7),
            p.at[2],
          ],
          scale: THING * SMALL * depthScale(p.depth) * (1 + 0.14 * onBeat(i, t)),
          yaw: p.yaw,
          roll: p.roll + loose * 0.6 * Math.sin(t * 12 + i),
        };
        if (f <= 0 || s >= back) {
          const d = s - back;
          const jolt = d >= 0 && d < 1 ? Math.exp(-d * 7) * Math.sin(d * 26) * 0.2 : 0;
          const at = stage.shy([path.at[0], path.at[1] + jolt, path.at[2]]);
          stage.put(g, { ...path, at });
          return;
        }
        const from = pathAt(i, DROP);
        const [x, y, a] = fell(i, f);
        const down = ease.out(span(f, 0.02, 0.4));
        const rest = {
          at: [c[0] + x, c[1] + mix(y, FLOOR + (y - FLOOR) * SMALL, down), from.at[2] * (1 - down)],
          scale: THING * SMALL * mix(depthScale(from.depth), 1, down),
          yaw: mix(from.yaw, FACING[NAMES[i]], down),
          roll: a,
          pitch: mix(0.1, 0, down),
        };
        if (s < go) {
          // A thing on the floor makes a small jump before it leaves.
          const nerve = span(s, go - 0.5, go);
          stage.put(g, {
            ...rest,
            at: stage.shy(
              [rest.at[0], rest.at[1] + 0.1 * Math.abs(Math.sin(nerve * Math.PI * 2)), rest.at[2]],
              0.9,
              0.3,
            ),
          });
          return;
        }
        const k = span(s, go, back);
        const to = mix3(rest.at, path.at, ease.inOut(k));
        const side = Math.sign(rest.at[0] - c[0]) * Math.sin(Math.PI * k) * 0.8;
        stage.put(g, {
          at: [
            to[0] + side,
            to[1] + Math.sin(Math.PI * k) * 1.3,
            to[2] + Math.sin(Math.PI * k) * 1.4,
          ],
          scale: mix(rest.scale, path.scale, k),
          yaw: mix(rest.yaw, path.yaw, k),
          roll: mix(a, path.roll + Math.PI * 2 * Math.round(a / (Math.PI * 2)), ease.out(k)),
        });
      });

      // The sentence.
      const text = say("hero.said");
      const said = calm ? text.length : Math.floor(text.length * span(s, 8.2, SEND - 0.35));
      const writing = calm || (s > 8 && s < SEND + 0.5);
      const now = writing && (said || calm) ? text.slice(0, said) : say("composer");
      if (typed.last !== now) {
        typed.last = now;
        typed.textContent = now;
      }
      flag(typed, "live", !calm && s > 8 && s < SEND - 0.1);
      flag(box, "full", calm || (writing && said > 0));
      flag(send, "down", s > SEND - 0.16 && s < SEND + 0.02);

      // The question comes loose under the weight, as the word does in the film. The answer stays firm, and the sentence sets it straight.
      if (!words[0]?.isConnected)
        words = [...document.querySelectorAll("#hero h1>span:first-child .w")];
      words.forEach((w, i) => {
        const hit = DROP + 0.62 + ((i * 7) % 5) * 0.09;
        const off = calm
          ? 0
          : (s > hit ? spring(s - hit, { hertz: 2.1, damping: 0.26 }) : 0) -
            (s > SEND + 0.1 ? spring(s - SEND - 0.1 - i * 0.07, { hertz: 2.4, damping: 0.36 }) : 0);
        css(
          w,
          "transform",
          Math.abs(off) < 0.002
            ? "none"
            : `translateY(${(off * SAG[i % 5]).toFixed(4)}em) rotate(${(off * LEAN[i % 5]).toFixed(3)}deg)`,
        );
      });

      // Orbit sees it all.
      const f = s - DROP;
      const caret = [mix(-0.62, 0.62, span(s, 8.2, SEND - 0.35)), -0.95];
      let glance = follow(t);
      if (loose > 0.02) glance = [0.7 * Math.sin((s - DROP + 1.5) * 2.6), -0.2];
      if (f > 0 && f < 3) glance = f < 0.9 ? [-0.55, -0.95] : f < 1.8 ? [0.65, -0.95] : [0, 0.05];
      if (s >= 7.75 && s < SEND) glance = caret;
      // The habits come back close together, so the eyes stay with the middle of the group that flies.
      const flies = things.filter((_, i) => s > HOME[i] - 0.66 && s < HOME[i] + 0.1);
      if (s >= SEND && s < HOME[5] + 0.1)
        glance = flies.length
          ? toward(
              [0, c[1]],
              [0, 1].map(
                (n) => flies.reduce((sum, g) => sum + g.position.getComponent(n), 0) / flies.length,
              ),
            )
          : [-0.4, -0.7];
      const glad =
        ease.inOut(span(s, HOME[5] + 0.05, HOME[5] + 0.2)) * (1 - ease.inOut(span(s, 15.6, 15.8)));
      const p = t - poked;
      const joy = p < 1.1 ? 1 - ease.inOut(span(p, 0.9, 1.1)) : 0;
      const jumps = hop(s, HOME[5] + 0.2) + hop(s, HOME[5] + 0.62) + hop(p, 0.05, 0.42);
      const lands =
        land(s, HOME[5] + 0.58) +
        land(s, HOME[5] + 1) +
        (p < 1 ? land(p, 0.5) : 0) +
        0.5 * land(s, DROP + 0.42) +
        0.6 * HOME.reduce((sum, h) => sum + land(s, h + 0.04), 0);
      stage.move(orbit, {
        at: [c[0], c[1] + 0.05 * Math.sin(t * 1.7) + 0.4 * jumps, 0],
        size: 1.2,
        glance,
        curious: s > DROP - 1.5 && s < HOME[5] ? 0.25 : 0.7,
        happy: Math.max(glad, joy),
        blink: blinks(s, 1.6, 3.2, 7.0, 7.28, 16.6),
        wide:
          1 + 0.16 * loose + 0.22 * ease.out(span(f, 0, 0.1)) * (1 - ease.inOut(span(f, 1.5, 1.8))),
        squash: 1 - 0.09 * lands + 0.06 * jumps,
        tilt:
          0.05 * Math.sin(t * 1.4) +
          loose * 0.16 * Math.sin(t * 10) +
          (p < 1 ? 0.2 * ring(p, 2.5, 3) : 0),
        turn:
          ease.inOut(span(s, HOME[5] + 0.15, HOME[5] + 0.95)) +
          (p > 0 && p < 0.8 ? ease.inOut(p / 0.8) : 0),
      });
    };
  },
};
