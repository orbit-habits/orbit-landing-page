// The stage of the page. One renderer draws every scene, and each scene copies its picture to its own canvas, so a page holds many
// scenes with one WebGL context. One unit of a scene is a number of pixels, so Orbit can stand on a real card of the page.
import { Euler, Object3D, Quaternion, Vector3 } from "three";
import { motion, talk } from "../scripts/page-signals";
import { breathe } from "./breathe.js";
import { habit, loadHabits } from "./habits.js";
import { Orbit } from "./mascot.js";
import { mix } from "./motion.js";
import { SIZE } from "./orbit-path.js";
import { DARK, LIGHT } from "./paint.js";
import { Renderer } from "./renderer.js";
import { groundShadow } from "./solids.js";

/** The time, in milliseconds, that a live scene takes to come in over its still picture. */
const FADE = 240;
const FIELD = 16;
const HALF_FIELD = Math.tan((FIELD * Math.PI) / 360);

// ---------------------------------------------------------------- when the scenes move
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
/** True when the person asks for less motion. Then each scene is one still picture. */
export let calm = reduced.matches;
/** True when nothing moves by itself: a press changes the page at once, with no way between. */
export const still = () => calm || motion.paused;

/** Every stage of the page by the id of its canvas. */
export const stages = new Map();
const renderer = new Renderer(window.sceneCanvas, { onLost: settle, onBack: refresh });
const moving = () => !still() && !document.hidden && !renderer.lost;

// The scenes have one clock. It stands while nothing can move, so a scene goes on from the picture that the person saw last.
let stoodFor = 0;
let stoppedAt = moving() ? null : performance.now();
const clock = (now = performance.now()) => (stoppedAt ?? now) - stoodFor;

let frame = 0;
function wake() {
  if (!frame && !document.hidden) frame = requestAnimationFrame(loop);
}
/** Runs after each change of what lets the scenes move. */
function settle() {
  if (!moving()) stoppedAt ??= performance.now();
  else if (stoppedAt !== null) {
    stoodFor += performance.now() - stoppedAt;
    stoppedAt = null;
  }
  wake();
}
/** Asks each stage for a new picture, also when nothing moves: the layout or a text of the page changed. */
function refresh() {
  settle();
  for (const stage of stages.values()) stage.stale = true;
}
function loop(now) {
  frame = 0;
  if (renderer.lost) return;
  let busy = false;
  for (const stage of stages.values()) {
    if (!stage.near || !(moving() || stage.stale)) continue;
    try {
      stage.draw(clock(now));
      busy = true;
    } catch (error) {
      // The scene keeps its last picture, and the others go on.
      stages.delete(stage.canvas.id);
      reportError(error);
    }
  }
  if (!busy || !moving()) return;
  judge(now);
  wake();
}

reduced.addEventListener("change", () => {
  calm = reduced.matches;
  for (const stage of stages.values()) stage.restart();
  refresh();
});
talk.addEventListener("motion", () => {
  // A scene that moved keeps its last picture. One that never started shows its still one.
  for (const stage of stages.values()) if (!stage.entered) stage.stale = true;
  settle();
});
addEventListener("orbit:language-changed", refresh);
document.addEventListener("visibilitychange", settle);
addEventListener("resize", refresh);
new ResizeObserver(refresh).observe(document.body);

// ---------------------------------------------------------------- the number of pixels
const PICTURES = 40;
const SLOW = 20;
const STEP = 0.8;
const FLOOR = 0.5;
const REST = 60000;
/** The part of the pixel density that this device can draw in time. */
let sharpness = 1;
let gaps = [];
let last = 0;
let first = null;
let restUntil = 0;
/**
 * The rule for a slow device: while the middle one of 40 pictures takes more than 20 ms, the scenes get 20 % fewer pixels on each
 * side, down to about half. A screen shows a picture only on its own beat, so one step can help and show nothing. The rule judges
 * at the floor: when the pictures are not 10 % faster there, the pixels were not the reason, and all of them come back.
 */
function judge(now) {
  const gap = now - last;
  last = now;
  if (gap > 200 || now < restUntil) {
    gaps = [];
    return;
  }
  gaps.push(gap);
  if (gaps.length < PICTURES) return;
  const middle = gaps.sort((a, b) => a - b)[PICTURES / 2];
  gaps = [];
  if (middle <= SLOW) {
    first = null;
    return;
  }
  first ??= middle;
  if (sharpness * STEP > FLOOR) {
    sharpness *= STEP;
    return;
  }
  if (middle > first * 0.9) sharpness = 1;
  first = null;
  restUntil = now + REST;
}

// ---------------------------------------------------------------- the elements of the page
const pointer = { x: 0, y: 0, at: -Infinity };
addEventListener(
  "pointermove",
  ({ clientX, clientY }) =>
    Object.assign(pointer, { x: clientX, y: clientY, at: performance.now() }),
  { passive: true },
);
const found = new Map();
/** An element of the page. The cards are drawn again when the language changes, so a lost element is searched again. */
export function find(query) {
  let element = found.get(query);
  if (!element?.isConnected) {
    element = document.querySelector(query);
    found.set(query, element);
  }
  return element;
}
const written = new WeakMap();
const changes = (element, name, value) => {
  if (!written.has(element)) written.set(element, new Map());
  const memo = written.get(element);
  if (memo.get(name) === value) return false;
  memo.set(name, value);
  return true;
};
/** Writes a style, a class or a text only when it changes. */
export const css = (element, name, value) => {
  if (element && changes(element, name, value)) element.style.setProperty(name, value);
};
export const flag = (element, name, on) => {
  if (element && changes(element, name, on)) element.classList.toggle(name, on);
};
export const write = (element, text) => {
  if (element && element.textContent !== text) element.textContent = text;
};

// ---------------------------------------------------------------- the stage
/**
 * On some phones, Firefox for Android copies the picture of another scene, or no picture, when the canvas lives in the graphics
 * memory. A canvas in the main memory gets the right one. https://bugzilla.mozilla.org/show_bug.cgi?id=2103000
 */
const PAPER = { willReadFrequently: /Android.*Firefox\//.test(navigator.userAgent) };
const onView = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      const stage = stages.get(target.id);
      if (stage) stage.near = isIntersecting;
    }
    wake();
  },
  { rootMargin: "120px" },
);
const onEnter = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      const stage = stages.get(target.id);
      if (!stage) continue;
      stage.inside = isIntersecting;
      stage.enter();
    }
  },
  { threshold: 0.3 },
);
const onSize = new ResizeObserver((entries) => {
  for (const { target } of entries) stages.get(target.id)?.redraw();
});

/** The speed of the eyes: they need about 0.7 seconds from side to side. */
const PACE = 6.5;
const straight = new Vector3();
const seen = new Vector3();
const toFront = new Quaternion();
const turned = new Euler();

export class Stage {
  /**
   * unit(width, height): the pixels of one unit. habits: the names of the habits that the scene shows. act(stage): makes the solids
   * and returns pose(t), which sets every solid for the second t. still: the second that the page shows when nothing moves. density: the most pixels
   * for one pixel of the page. follows: the id of the stage whose clock this one has.
   */
  constructor(canvas, { unit, habits = [], act, still: picture = 1, density = 2, follows }) {
    Object.assign(this, { canvas, act, density, needs: habits });
    this.picture = typeof picture === "function" ? picture : () => picture;
    this.world = canvas.closest(".light") ? LIGHT : DARK;
    this.unitFor = unit;
    this.leader = follows ?? canvas.id;
    this.paper = canvas.getContext("2d", PAPER);
    this.scene = new Object3D();
    this.lens = { fov: FIELD, from: [0, 0, 1], to: [0, 0, 0] };
    this.front = [];
    this.mind = 0;
    this.hand = [0, 0];
    this.start = clock();
    this.stale = true;
  }

  /** Loads and makes the scene in short tasks, then puts it on the page. */
  async build() {
    await loadHabits(this.needs);
    while (!renderer.ready) await new Promise((done) => setTimeout(done, 16));
    await breathe();
    this.pose = await this.act(this);
    const solids = [];
    this.scene.traverse((thing) => thing.geometry && solids.push(thing));
    for (const thing of solids) {
      await breathe();
      thing.make();
      renderer.upload(thing.geometry);
    }
    await breathe();
    stages.set(this.canvas.id, this);
    onView.observe(this.canvas);
    onEnter.observe(this.canvas);
    onSize.observe(this.canvas);
  }

  /** The clock of a scene starts when a person can see it move. */
  enter() {
    if (!this.inside || this.entered || still()) return;
    this.entered = true;
    this.start = clock();
  }
  restart() {
    this.entered = false;
    this.last = undefined;
    this.enter();
  }

  /** Asks for a new picture, also when nothing moves. */
  redraw() {
    this.stale = true;
    wake();
  }

  /** The second of the scene at the time `now` of the clock. */
  time(now) {
    if (this.hold !== undefined) return this.hold;
    this.enter();
    const { entered, start } = stages.get(this.leader) ?? this;
    if (calm || (motion.paused && !entered)) return this.picture();
    return entered ? Math.max(0, now - start) / 1000 : 0;
  }

  draw(now) {
    const { canvas } = this;
    this.wide = canvas.clientWidth;
    this.high = canvas.clientHeight;
    if (!this.wide || !this.high) return;
    const ratio = Math.max(0.75, Math.min(devicePixelRatio || 1, this.density) * sharpness);
    const width = Math.round(this.wide * ratio);
    const height = Math.round(this.high * ratio);
    this.unit = this.unitFor(this.wide, this.high);
    this.w = this.wide / this.unit;
    this.h = this.high / this.unit;
    this.box = canvas.getBoundingClientRect();
    this.t = this.time(now);
    // The time since the last picture. A picture of one exact second has nothing on its way.
    const passed = this.t - (this.last ?? this.t);
    this.last = this.t;
    this.step = passed < 0 ? 0.016 : Math.min(passed, 0.05);
    this.exact = !this.step && (calm || !this.entered || this.hold !== undefined);
    this.look();
    this.touch();
    this.pose(this.t);
    for (const thing of this.front) if (thing.visible) this.showFront(thing);
    renderer.render(this.scene, this.lens, width, height);
    if (canvas.width !== width || canvas.height !== height)
      Object.assign(canvas, { width, height });
    else this.paper.clearRect(0, 0, width, height);
    const top = renderer.canvas.height - height;
    this.paper.drawImage(renderer.canvas, 0, top, width, height, 0, 0, width, height);
    this.stale = false;
    if (!this.shown) this.reveal();
  }

  /**
   * The first live picture comes in over the still picture of the HTML, which shows the same pose. The still picture goes away when
   * the fade of `.scene.live` ends. A scene that never draws keeps its still picture.
   */
  reveal() {
    this.shown = true;
    const room = this.canvas.parentElement;
    const still = room.querySelector(".still");
    room.classList.add("live");
    if (still) setTimeout(() => still.remove(), calm ? 0 : FADE);
  }

  /** The camera looks straight at the page, and it can turn a little. */
  look(yaw = 0, pitch = 0) {
    const far = this.h / 2 / HALF_FIELD;
    this.lens.from = [
      Math.sin(yaw) * Math.cos(pitch) * far,
      Math.sin(pitch) * far,
      Math.cos(yaw) * Math.cos(pitch) * far,
    ];
  }
  /** Turns a drawing so that it shows its front wherever it stands in the frame. The turn of the camera itself stays visible. */
  showFront(thing) {
    straight.set(...this.lens.from).normalize();
    seen
      .set(...this.lens.from)
      .sub(thing.position)
      .normalize();
    thing.quaternion.premultiply(toFront.setFromUnitVectors(straight, seen));
  }

  /** Puts a thing in the scene. With `facing`, it shows its front wherever it stands. */
  add(thing, { facing = false } = {}) {
    this.scene.add(thing);
    if (facing) this.front.push(thing);
    return thing;
  }
  orbit() {
    const orbit = new Orbit(this.world);
    this.add(orbit.group, { facing: true });
    return orbit;
  }
  habit(name) {
    return this.add(habit(name), { facing: true });
  }
  /** A soft shadow under a thing that stands. lay(x, y, high): `high` is how far the thing is above it. */
  ground(width) {
    const shadow = this.add(groundShadow(width));
    shadow.lay = (x, y, high = 0, scale = 1) => {
      shadow.visible = high < 4;
      shadow.position.set(x, y, -0.5);
      shadow.scale.setScalar(scale * (1 + high * 0.12));
      shadow.ink.opacity = this.world.shadow * Math.max(0, 1 - high / 3.5);
    };
    return shadow;
  }

  /** The place of a point of an element, in units of the scene. */
  spot(target, fx = 0.5, fy = 0.5) {
    const box = (typeof target === "string" ? find(target) : target).getBoundingClientRect();
    return [
      (box.left + box.width * fx - this.box.left - this.wide / 2) / this.unit,
      -(box.top + box.height * fy - this.box.top - this.high / 2) / this.unit,
    ];
  }

  /** Follows the pointer. `mind` is how much the scene thinks of it, from 0 to 1. */
  touch() {
    const { left, top } = this.box;
    const near =
      performance.now() - pointer.at < 2200 &&
      pointer.x > left - 80 &&
      pointer.x < left + this.wide + 80 &&
      pointer.y > top - 120 &&
      pointer.y < top + this.high + 160;
    const soft = (rate) => 1 - Math.exp(-rate * this.step);
    this.mind = mix(this.mind, near ? 1 : 0, soft(5));
    const goal = [
      (pointer.x - left - this.wide / 2) / this.unit,
      -(pointer.y - top - this.high / 2) / this.unit,
    ];
    this.hand = near && this.mind < 0.1 ? goal : this.hand.map((v, i) => mix(v, goal[i], soft(13)));
  }
  /** Moves a thing away from the pointer, softly. */
  shy([x, y, z], reach = 1.1, push = 0.55) {
    const [dx, dy] = [x - this.hand[0], y - this.hand[1]];
    const d = Math.hypot(dx, dy) || 1;
    const k = this.mind * push * Math.exp(-((d / reach) ** 2));
    return [x + (dx / d) * k, y + (dy / d) * k, z];
  }

  /** One step of a soft spring that never goes past its target. It gives the same path at 60 and at 120 pictures a second. */
  travel(from, goal, pace) {
    if (!goal.every(Number.isFinite)) return from ?? { at: [0, 0], speed: [0, 0] };
    if (!from || this.exact) return { at: [...goal], speed: [0, 0] };
    const fade = Math.exp(-pace * this.step);
    const next = { at: [], speed: [] };
    for (const i of [0, 1]) {
      const off = from.at[i] - goal[i];
      const push = (from.speed[i] + pace * off) * this.step;
      next.at[i] = goal[i] + (off + push) * fade;
      next.speed[i] = (from.speed[i] - pace * push) * fade;
    }
    return next;
  }

  put(thing, { at: [x, y, z = 0], scale = 1, yaw = 0, pitch = 0.1, roll = 0 }) {
    thing.visible = scale > 0.01;
    thing.position.set(x, y, z);
    thing.scale.setScalar(Math.max(0.001, scale * (SIZE[thing.habit] ?? 1)));
    thing.quaternion.setFromEuler(turned.set(pitch, yaw, roll, "ZXY"));
  }

  /**
   * Moves Orbit. `seat` puts its lowest point on `at`. The eyes follow `glance`, and they follow the pointer when a person moves it.
   * A new target never moves the eyes at once: they start slowly, travel and stop slowly, and the body turns after them.
   */
  move(
    orbit,
    {
      at: [x, y, z = 0],
      size = 1,
      squash = 1,
      seat = false,
      glance = [0, 0],
      curious = 0.8,
      ...rest
    },
  ) {
    const middle = seat ? y + size * squash : y;
    const k = this.mind * curious;
    const reach = [this.hand[0] - x, this.hand[1] - middle].map((v) => v / (size * 2.2));
    const far = Math.max(1, Math.hypot(...reach));
    const goal = glance.map((v, i) => mix(v, reach[i] / far, k));
    orbit.eyesAt = this.travel(orbit.eyesAt, goal, PACE);
    orbit.bodyAt = this.travel(orbit.bodyAt, goal, PACE * 0.62);
    orbit.pose({
      at: [x, middle, z],
      size,
      squash,
      glance: orbit.eyesAt.at,
      look: orbit.bodyAt.at.map((v) => v * 0.55),
      moon: 0.3 * Math.sin(this.t * 1.1),
      ...rest,
    });
  }
}
