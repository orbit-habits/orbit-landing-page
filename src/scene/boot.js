// Runs in the head, before the first paint. It gives the page the class `scenes` when this browser can draw them, so the page has
// room for a scene only then. It is a file and no inline script, because the content security policy of the site refuses those.
// The context stays for the renderer: a second one would cost the same time again.
(() => {
  if (!("DecompressionStream" in window)) return;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    failIfMajorPerformanceCaveat: true,
    powerPreference: "high-performance",
  });
  if (!context) return;
  window.sceneCanvas = canvas;
  document.documentElement.classList.add("scenes");
})();
