// Draws the still picture of each scene from the real scene code, so the page shows the scene with its first paint.
// Usage: node tools/render-stills.mjs [--out <folder>] [--only <canvas id>]
// It starts the dev server and one headless Chrome at a time (CHROME names the browser). For each page, width and motion setting it
// holds each scene at the second that the live scene shows first, and writes a transparent WebP of the canvas. `sizes.json` holds the
// CSS size of each canvas for the width and height attributes of the pictures.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { openChrome } from "./lib/chrome.mjs";

const argument = (name) => {
  const at = process.argv.indexOf(`--${name}`);
  return at < 0 ? undefined : process.argv[at + 1];
};
const OUT = argument("out") ?? "src/assets/scenes";
const ONLY = argument("only");
const PORT = 4399;
const PAGES = ["/", "/404", "/waitlist-confirmed"];
const WIDTHS = [
  { name: "phone", width: 390, height: 844, mobile: true },
  { name: "desktop", width: 1440, height: 900, mobile: false },
];
const WEBP = { quality: 82, alphaQuality: 92, effort: 6, smartSubsample: true };

const server = spawn("node_modules/.bin/astro", ["dev", "--port", String(PORT), "--ignore-lock"], {
  stdio: ["ignore", "ignore", "inherit"],
  env: { ...process.env, PUBLIC_TURNSTILE_SITE_KEY: process.env.PUBLIC_TURNSTILE_SITE_KEY ?? "x" },
});
const origin = `http://localhost:${PORT}`;
for (let tries = 0; ; tries += 1) {
  const up = await fetch(origin).then(
    ({ ok }) => ok,
    () => false,
  );
  if (up) break;
  if (tries > 120 || server.exitCode !== null) {
    server.kill();
    throw new Error("The dev server did not start");
  }
  await new Promise((done) => setTimeout(done, 500));
}

/**
 * Runs in the page: holds one scene at its first second, asks for a new picture until the canvas has the size of the scene, and returns
 * the canvas. `want` is the width in pixels that the scene draws at, or 0 when it is not known yet.
 */
const capture = (id, calm, want) => `(async () => {
  const handle = window.stages[${JSON.stringify(id)}];
  const { canvas } = handle;
  handle.hold = ${calm} ? handle.view.still : 0;
  const frames = (n) => new Promise((done) => requestAnimationFrame(() => (n > 1 ? frames(n - 1).then(done) : done())));
  for (let tries = 0; tries < 80; tries += 1) {
    canvas.scrollIntoView({ block: "center" });
    dispatchEvent(new Event("resize"));
    await frames(3);
    if (canvas.width !== 300 && canvas.width >= ${want}) break;
  }
  await frames(2);
  return { url: canvas.toDataURL("image/png"), width: canvas.clientWidth, height: canvas.clientHeight, pixels: canvas.width, second: handle.hold };
})()`;

const sizes = {};
const report = [];
mkdirSync(OUT, { recursive: true });
try {
  const pixels = {};
  for (const view of WIDTHS)
    for (const calm of [true, false])
      for (const path of PAGES) {
        const chrome = await openChrome({ ...view, scale: 2 });
        try {
          if (calm)
            await chrome.send("Emulation.setEmulatedMedia", {
              features: [{ name: "prefers-reduced-motion", value: "reduce" }],
            });
          await chrome.send("Page.navigate", { url: origin + path });
          await new Promise((done) => setTimeout(done, 1500));
          await chrome.evaluate("document.fonts.ready.then(() => 1)");
          const ids = await chrome.evaluate("Object.keys(window.stages)");
          for (let tries = 0; ; tries += 1) {
            const built = await chrome.evaluate(
              "Object.values(window.stages).every((handle) => handle.view.pose)",
            );
            if (built) break;
            if (tries > 120) throw new Error(`${path}: the scenes did not build`);
            await new Promise((done) => setTimeout(done, 500));
          }
          for (const id of ids.filter((one) => !ONLY || one === ONLY)) {
            const key = `${id}.${view.name}`;
            const shot = await chrome.evaluate(capture(id, calm, pixels[key] ?? 0));
            if (calm) pixels[key] = shot.pixels;
            else if (shot.pixels !== pixels[key])
              throw new Error(`${key}: ${shot.pixels} pixels, not ${pixels[key]}`);
            const png = Buffer.from(shot.url.split(",")[1], "base64");
            const file = `${id}.${view.name}${calm ? ".calm" : ""}.webp`;
            const { size } = await sharp(png).webp(WEBP).toFile(join(OUT, file));
            sizes[id] ??= {};
            if (calm) sizes[id][view.name] = [shot.width, shot.height];
            else if (sizes[id][view.name]?.join() !== [shot.width, shot.height].join())
              throw new Error(`${file}: the size changes with the motion setting`);
            report.push(
              `${file}\t${shot.width}x${shot.height}\t${shot.pixels}px\t${shot.second}s\t${size}`,
            );
          }
        } finally {
          await chrome.close();
        }
      }
  writeFileSync(join(OUT, "sizes.json"), `${JSON.stringify(sizes, null, 2)}\n`);
  console.log(report.join("\n"));
} finally {
  server.kill();
}
