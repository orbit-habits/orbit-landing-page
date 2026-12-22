import { ease, mix } from "./motion.js";
import { TURN } from "./orbit-path.js";

/** The eyes stay with one habit while it passes in front, from side to side. Then they go back slowly for another one. */
export function follow(t, turn = TURN) {
  const LEAVE = 1.25;
  const beat = (t / turn) * 8;
  const s = beat - 4 * Math.round(beat / 4);
  const side = (at) => 0.8 * Math.sin((Math.PI * at) / 4);
  if (Math.abs(s) <= LEAVE) return [side(s), -0.3 + 0.12 * Math.abs(s)];
  const back = ease.inOut((s > 0 ? s - LEAVE : s + 4 - LEAVE) / (4 - 2 * LEAVE));
  return [mix(side(LEAVE), side(-LEAVE), back), -0.15 + 0.2 * Math.sin(Math.PI * back)];
}
