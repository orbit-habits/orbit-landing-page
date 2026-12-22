// The inks of the drawings. An ink is a program of the renderer with its values.
const parsed = new Map();
/** "#ED773E" as three numbers from 0 to 1. */
export function rgb(hex) {
  if (!parsed.has(hex))
    parsed.set(
      hex,
      [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255),
    );
  return parsed.get(hex);
}

/** colours: [tone, shade]. edge: where the darker tone starts, from -1 to 1. An ink with an opacity lets the page through. */
export const paint = ([tone, shade], { edge = 0.16, opacity = 1, twoSided = false } = {}) => ({
  program: "paint",
  tone: rgb(tone),
  shade: rgb(shade),
  edge,
  opacity,
  twoSided,
  clear: opacity < 1,
});

/** One colour with no shade. */
export const flat = (tone, { twoSided = false } = {}) => ({
  program: "flat",
  tone: rgb(tone),
  twoSided,
  clear: false,
});

/** The colours of the drawings, each one with its shade. */
export const INKS = {
  white: ["#F1F2F6", "#C7C9D3"],
  cream: ["#F4F4F6", "#C9C9CC"],
  grey: ["#B4B5BC", "#8F8F93"],
  ink: ["#34343B", "#1A1A1D"],
  orange: ["#ED773E", "#C4530F"],
  yellow: ["#F7BE45", "#DB952B"],
  blue: ["#5C8DF0", "#3C66C6"],
  sky: ["#B5DAF8", "#85B9E8"],
  green: ["#5CBB80", "#378D5C"],
  purple: ["#9076E4", "#6C51C2"],
  clay: ["#E59466", "#C26E40"],
};
/** The two worlds of the page, and Orbit in each one. */
export const DARK = { body: ["#F4F4F6", "#CFCFD4"], eyes: "#09090B", shadow: 0 };
export const LIGHT = { body: ["#2B2B31", "#131316"], eyes: "#FAFAFA", shadow: 0.36 };
