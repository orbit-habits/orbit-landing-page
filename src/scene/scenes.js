// The first file of the scenes, and the only one that a page loads with its words. It waits until the page is painted and quiet.
// Then it makes each scene when it comes near, the nearest one first and one at a time. Each page loads only what it shows.
const SCENES = {
  "c-hero": () => import("./scenes/hero.js").then((m) => m.hero),
  "c-phones": () => import("./scenes/phones.js").then((m) => m.phones),
  "c-free": () => import("./scenes/facts.js").then((m) => m.free),
  "c-ok": () => import("./scenes/facts.js").then((m) => m.ok),
  "c-where": () => import("./scenes/facts.js").then((m) => m.where),
  "c-title": () => import("./scenes/title.js").then((m) => m.title),
  "c-week": () => import("./scenes/week.js").then((m) => m.week),
  "c-calendar-back": () => import("./scenes/calendar.js").then((m) => m.calendarBack),
  "c-calendar": () => import("./scenes/calendar.js").then((m) => m.calendar),
  "c-metrics": () => import("./scenes/metrics.js").then((m) => m.metrics),
  "c-breakdown": () => import("./scenes/breakdown.js").then((m) => m.breakdown),
  "c-streak": () => import("./scenes/streak.js").then((m) => m.streak),
  "c-goal": () => import("./scenes/goal.js").then((m) => m.goal),
  "c-awards": () => import("./scenes/awards.js").then((m) => m.awards),
  "c-plans": () => import("./scenes/plans.js").then((m) => m.plans),
  "c-ios": () => import("./scenes/ios.js").then((m) => m.ios),
  "c-faq": () => import("./scenes/faq.js").then((m) => m.faq),
  "c-final": () => import("./scenes/final.js").then((m) => m.final),
  "c-lost": () => import("./scenes/lost.js").then((m) => m.lost),
  "c-done": () => import("./scenes/done.js").then((m) => m.done),
};
/** The files of the shapes. The first scene needs all of them. */
const SHAPES = Object.values(
  import.meta.glob("./things/*.bin", { query: "?url", import: "default", eager: true }),
);
/** How far from the screen a scene is made, in screens. */
const REACH = "100% 0px";
const root = document.documentElement;
const canvases = [...document.querySelectorAll("canvas")].filter(({ id }) => id in SCENES);

/** The browser says when the words are on the screen. One that does not say it gets a second. */
const painted = () =>
  new Promise((done) => {
    new PerformanceObserver((list) => {
      if (list.getEntriesByName("first-contentful-paint").length) done();
    }).observe({ type: "paint", buffered: true });
    setTimeout(done, 1000);
  });

async function quiet() {
  if (document.readyState !== "complete")
    await new Promise((done) => addEventListener("load", done, { once: true }));
  await document.fonts.ready;
  await new Promise((done) => requestAnimationFrame(done));
  await painted();
  await new Promise((done) => {
    if ("requestIdleCallback" in window) requestIdleCallback(done, { timeout: 3000 });
    else setTimeout(done, 300);
  });
}

const waiting = new Set();
let working = false;
const distance = (canvas) => {
  const { top, bottom } = canvas.getBoundingClientRect();
  return Math.abs((top + bottom - innerHeight) / 2);
};
const asked = new Set();
async function make(canvas, Stage) {
  if (asked.has(canvas)) return;
  asked.add(canvas);
  try {
    await new Stage(canvas, await SCENES[canvas.id]()).build();
  } catch (error) {
    canvas.classList.add("lost");
    console.warn(`The scene ${canvas.id} did not load`, error);
  }
}
async function work(Stage) {
  if (working) return;
  working = true;
  while (waiting.size) {
    const [next] = [...waiting].sort((a, b) => distance(a) - distance(b));
    waiting.delete(next);
    await make(next, Stage);
  }
  working = false;
}

async function begin() {
  // The files of the code of the first scene come with the picture. The shapes come after the picture, and the page waits to be quiet only before it runs them.
  await painted();
  const still = document.querySelector("#c-hero")?.parentElement.querySelector(".still img");
  const stage = import("./stage.js");
  if (still)
    SCENES["c-hero"]().catch((error) => console.warn("The first scene did not load", error));
  if (still && !still.complete)
    await new Promise((done) => {
      still.addEventListener("load", done, { once: true });
      still.addEventListener("error", done, { once: true });
    });
  if (still) {
    for (const href of SHAPES)
      document.head.append(
        Object.assign(document.createElement("link"), {
          rel: "preload",
          as: "fetch",
          crossOrigin: "anonymous",
          href,
        }),
      );
  }
  await quiet();
  const { Stage, stages } = await stage;
  const ask = (canvas) => {
    near.unobserve(canvas);
    waiting.add(canvas);
  };
  const near = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) if (isIntersecting) ask(target);
      work(Stage);
    },
    { rootMargin: REACH },
  );
  for (const canvas of canvases) near.observe(canvas);
  if (import.meta.env.DEV) {
    const { expose } = await import("./checks.js");
    const rest = new Set(canvases);
    expose(canvases, stages, () => {
      for (const canvas of rest) if (!stages.has(canvas.id)) ask(canvas);
      rest.clear();
      work(Stage);
    });
  }
}
// The class comes from SceneBoot.astro. Without it, the page has no room for a scene.
if (canvases.length && root.classList.contains("scenes"))
  begin().catch((error) => {
    root.classList.remove("scenes");
    console.warn("The page has no scenes", error);
  });
