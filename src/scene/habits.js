// The six habits, and the fall of the hero. Each file is a gzip of small numbers, because the host compresses no binary file: a
// head in JSON, then one stream for each kind of number. No visitor computes the drawings, and no page loads one that it does not
// show.
import { BufferAttribute, BufferGeometry } from "three";
import { breathe } from "./breathe.js";
import { paint } from "./paint.js";
import { group } from "./solids.js";
import { Solid } from "./renderer.js";

const FILES = import.meta.glob("./things/*.bin", { query: "?url", import: "default", eager: true });
/** The number of steps in one unit of a drawing. */
const GRID = 4096;
/** A triangle can start on one of the last sides that the reader saw. */
const SIDES = 24;
const signed = (v) => (v >>> 1) ^ -(v & 1);

async function open(name) {
  const file = await fetch(FILES[`./things/${name}.bin`]);
  if (!file.ok) throw new Error(`${name}: ${file.status}`);
  const plain = file.body.pipeThrough(new DecompressionStream("gzip"));
  const bytes = new Uint8Array(await new Response(plain).arrayBuffer());
  const start = 4 + new DataView(bytes.buffer).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(bytes.subarray(4, start)));
  let at = start;
  const take = (length) => bytes.subarray(at, (at += length));
  return { head, take };
}

/**
 * Reads the triangles. Most of them share a side with a triangle before, so the file holds which side, and how far the third
 * corner is from the place where a flat surface would have it.
 */
async function read(name) {
  const { head, take } = await open(name);
  const { parts, codes } = head;
  const corners = parts.reduce((sum, part) => sum + part.corners, 0);
  const [side, low, high] = [take(codes.side), take(codes.corner), take(codes.corner)];
  const [near, far] = [take(corners * 3), take(corners * 3)];
  const turns = [0, 1, 2].map(() => take(corners));
  let [triangle, code, place, turn] = [0, 0, 0, 0];
  const made = [];
  for (const part of parts) {
    const points = new Int16Array(part.corners * 4);
    const normals = new Int8Array(part.corners * 4);
    const index = new Uint16Array(part.faces * 3);
    const sides = new Int32Array(SIDES * 3);
    let fresh = 0;
    let newest = 0;
    // a, b and c are the corners that the guess comes from. A corner with no neighbour starts from the one before it.
    const corner = (a, b, c) => {
      const back = low[code] | (high[code] << 8);
      code += 1;
      if (back) return fresh - back;
      const to = fresh * 4;
      for (let k = 0; k < 3; k += 1, place += 1) {
        const guess = points[a * 4 + k] + points[b * 4 + k] - points[c * 4 + k];
        points[to + k] = guess + signed(near[place] | (far[place] << 8));
        normals[to + k] = ((normals[a * 4 + k] + normals[b * 4 + k]) >> 1) + signed(turns[k][turn]);
      }
      turn += 1;
      fresh += 1;
      return fresh - 1;
    };
    for (let face = 0; face < part.faces; face += 1, triangle += 1) {
      const slot = side[triangle];
      let a;
      let b;
      let c;
      if (slot) {
        const from = ((newest - slot + SIDES * 2) % SIDES) * 3;
        [a, b] = [sides[from], sides[from + 1]];
        c = corner(a, b, sides[from + 2]);
      } else {
        const before = () => Math.max(0, fresh - 1);
        [a, b, c] = [0, 1, 2].map(() => corner(before(), before(), before()));
      }
      index.set([a, b, c], face * 3);
      for (const [from, to, across] of [
        [a, c, b],
        [c, b, a],
        [b, a, c],
      ]) {
        sides.set([from, to, across], newest * 3);
        newest = (newest + 1) % SIDES;
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(points, 4, true));
    geometry.setAttribute("normal", new BufferAttribute(normals, 4, true));
    geometry.setIndex(new BufferAttribute(index, 1));
    const ink = paint(part.inks, part);
    made.push({ geometry, ink, order: part.order ?? 0, swings: part.swings });
    await breathe();
  }
  return made;
}

const files = new Map();
const habits = new Map();
/** Loads the drawings of the habits once, for each scene that shows them. */
export const loadHabits = (names) =>
  Promise.all(
    names.map(async (name) => {
      if (!files.has(name)) files.set(name, read(name));
      habits.set(name, await files.get(name));
    }),
  );

const ARM = 0.32;
/** One habit. `ring(a)` swings the hammer of the clock. */
export function habit(name) {
  const thing = group();
  const arm = group();
  arm.position.y = ARM;
  for (const { geometry, ink, order, swings } of habits.get(name)) {
    const part = new Solid(geometry, ink);
    part.scale.setScalar(32767 / GRID);
    part.renderOrder = order;
    if (swings) part.position.y = -ARM;
    (swings ? arm : thing).add(part);
  }
  thing.add(arm);
  thing.habit = name;
  thing.ring = (a) => {
    arm.rotation.z = a;
  };
  return thing;
}

/** The fall of the hero: x, y and angle of each habit, 60 times a second, for a wide and for a narrow page. */
export async function loadFall() {
  const { head, take } = await open("fall");
  const total = Object.values(head).reduce((sum, length) => sum + length, 0);
  const [low, high] = [take(total), take(total)];
  let at = 0;
  return Object.fromEntries(
    Object.entries(head).map(([name, length]) => {
      const rows = new Int32Array(length);
      for (let column = 0; column < 18; column += 1)
        for (let i = column; i < length; i += 18, at += 1)
          rows[i] =
            2 * (rows[i - 18] ?? 0) - (rows[i - 36] ?? 0) + signed(low[at] | (high[at] << 8));
      return [name, Float32Array.from(rows, (v) => v / 1000)];
    }),
  );
}
