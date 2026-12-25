// Motion as pure functions of time. Nothing keeps a state, so any picture draws alone and in any order.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, k) => a + (b - a) * k;
export const mix3 = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
export const span = (t, from, to) => clamp((t - from) / (to - from));

export const ease = {
  in: (x) => x * x * x,
  out: (x) => 1 - (1 - x) ** 3,
  outHard: (x) => 1 - (1 - x) ** 5,
  inOut: (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2),
  soft: (x) => x * x * (3 - 2 * x),
  /** Passes the target and comes back. */
  over: (x) => 1 + 2.6 * (x - 1) ** 3 + 1.6 * (x - 1) ** 2,
};

/** A damped spring from 0 to 1, t seconds after its start. */
export function spring(t, { hertz = 2.4, damping = 0.45 } = {}) {
  if (t <= 0) return 0;
  const w = 2 * Math.PI * hertz;
  const d = w * Math.sqrt(1 - damping * damping);
  return 1 - Math.exp(-damping * w * t) * (Math.cos(d * t) + ((damping * w) / d) * Math.sin(d * t));
}

/** A wobble that starts at `t = 0` with an amplitude of 1 and dies. */
export const ring = (t, hertz = 5, decay = 6) =>
  t <= 0 ? 0 : Math.exp(-decay * t) * Math.sin(2 * Math.PI * hertz * t);
/** The shake of a thing after a hit at `t = 0`: 1 at the hit, then it dies. It is 0 before the hit. */
export const thud = (t, decay = 6, speed = 20) =>
  t >= 0 ? Math.exp(-decay * t) * Math.cos(speed * t) : 0;

const lid = (t, start, length = 0.16) => {
  const s = (t - start) / length;
  if (s <= 0 || s >= 1) return 0;
  return s < 0.4 ? ease.soft(s / 0.4) : 1 - ease.soft((s - 0.4) / 0.6);
};
/** Blinks at the given times. */
export const blinks = (t, ...times) => Math.max(0, ...times.map((when) => lid(t, when)));
/** A blink now and then. */
export const idle = (t, every = 3.7, shift = 0) => lid((t + shift) % every, 0.2);
/** A short push at the time `when`: Orbit gets flat as it lands. */
export const land = (s, when, wide = 0.06) => Math.exp(-(((s - when) / wide) ** 2));
/** One jump, from 0 to 1 and back. */
export const hop = (s, start, length = 0.36) =>
  Math.max(0, Math.sin(Math.PI * span(s, start, start + length)));
/** Where the eyes at `from` look to see `to`. */
export const toward = (from, to, k = 0.95) => {
  const [x, y] = [to[0] - from[0], to[1] - from[1]];
  const d = Math.max(0.6, Math.hypot(x, y));
  return [clamp((x / d) * k, -1, 1), clamp((y / d) * k, -1, 1)];
};

/**
 * Orbit goes from place to place. stops: [{ t, at, high }], t is the time of each landing. The eyes go first, then the body goes
 * down, flies in an arc, lands flat and settles.
 */
export function tour(s, stops, { air = 0.46, high = 1.1 } = {}) {
  let i = 0;
  while (i < stops.length - 1 && s >= stops[i + 1].t - (stops[i + 1].air ?? air) - 0.2) i += 1;
  const [to, from, next] = [stops[i], stops[Math.max(0, i - 1)], stops[i + 1]];
  const go = to.t - (to.air ?? air);
  let [place, squash, tilt] = [to.at, 1, 0];
  if (i && s < go) {
    place = from.at;
    squash = 1 - 0.22 * ease.out(span(s, go - 0.2, go));
  } else if (i && s < to.t) {
    const k = span(s, go, to.t);
    place = [
      mix(from.at[0], to.at[0], k),
      mix(from.at[1], to.at[1], k) + 4 * (to.high ?? high) * k * (1 - k),
    ];
    squash = 1 + 0.12 * Math.abs(1 - 2 * k) * (k > 0.02 ? 1 : 0);
    tilt = -0.16 * Math.sin(Math.PI * k) * Math.sign(to.at[0] - from.at[0]);
  } else if (i) {
    const d = s - to.t;
    squash = 1 - 0.26 * thud(d, 7, 19);
    tilt = 0.14 * ring(d, 2.6, 4.5);
  }
  let glance = [0, -0.05];
  // In a row of quick jumps the eyes stay on the way and do not come back to the middle between two jumps.
  const row = next && next.t - to.t < 1.7;
  if (row) glance = toward(place, next.at);
  else if (i && s < to.t) glance = toward(place, to.at);
  else if (next && s > next.t - (next.air ?? air) - 0.65) glance = toward(place, next.at);
  else if (i && s - to.t < 0.7) glance = [0, -0.4];
  return { at: place, squash, tilt, glance, i, since: s - to.t };
}

/** The height of a thing that falls on the ground and bounces, s seconds after its start. */
export function bounce(s, from, { gravity = 26, spring: keep = 0.34 } = {}) {
  if (s <= 0) return from;
  let v = Math.sqrt(2 * gravity * from);
  let t = s - v / gravity;
  if (t < 0) return from - (gravity * s * s) / 2;
  for (let i = 0; i < 4; i += 1) {
    v *= keep;
    const length = (2 * v) / gravity;
    if (t < length) return v * t - (gravity * t * t) / 2;
    t -= length;
  }
  return 0;
}
