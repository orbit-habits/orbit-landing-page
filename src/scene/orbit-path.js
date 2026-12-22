// The path of the habits round Orbit.
export const SLOTS = [
  { prop: "shoe", slot: 0 },
  { prop: "clock", slot: 1 },
  { prop: "bottle", slot: 2 },
  { prop: "book", slot: 4 },
  { prop: "glass", slot: 5 },
  { prop: "plant", slot: 6 },
];
/** The six habits, in the order of the path. */
export const NAMES = SLOTS.map(({ prop }) => prop);
export const SIZE = { shoe: 1, clock: 1, bottle: 0.95, book: 1, glass: 1, plant: 1.1 };
/** The side that each habit shows when it stands. */
export const FACING = { shoe: -0.35, clock: 0.12, bottle: -0.1, book: 0.35, glass: 0, plant: 0.4 };
export const THING = 1.5;
export const TURN = 6;
/** The length of the hero. Six slow swings of each habit fit in it. */
export const LOOP = 18;

/** Where the habit i is at the time t: in front at the bottom, behind at the top. */
export function pathAt(
  i,
  t,
  { rx = 3.15, ry = 1.95, rz = 2.6, slope = 0.2, turn = TURN, phase = 0 } = {},
) {
  const { slot } = SLOTS[i];
  const a = Math.PI / 2 - Math.PI * 2 * (t / turn - slot / 8 + phase);
  const [x, depth] = [Math.cos(a) * rx, Math.sin(a)];
  return {
    at: [x, -depth * ry + x * slope, depth * rz],
    depth,
    yaw: -0.5 * Math.cos(a) - 0.15,
    roll: 0.1 * Math.sin(t * ((Math.PI * 2 * 6) / LOOP) + slot * 1.3),
  };
}
/** A habit behind is a little smaller. */
export const depthScale = (depth) => 0.74 + 0.13 * (depth + 1);
/** From 0 to 1: how near the habit i is to its beat, which is the front of the path. */
export const onBeat = (i, t, turn = TURN) => {
  const beat = ((((t / turn) * 8 - SLOTS[i].slot + 4) % 8) + 8) % 8;
  return Math.exp(-(((beat - 4) / 0.42) ** 2));
};
