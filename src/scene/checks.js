/**
 * window.stages, for the pictures and the checks of the dev server. The production build has none of it. The first reader asks for
 * every scene. `hold` stops a scene at one exact second.
 */
export function expose(canvases, stages, makeAll) {
  const handles = canvases.map((canvas) => {
    const stage = () => stages.get(canvas.id);
    const view = {
      get pose() {
        return stage()?.pose;
      },
      get still() {
        return stage().picture();
      },
      get start() {
        return stage().start;
      },
      set start(start) {
        stage().start = start;
      },
    };
    const handle = {
      canvas,
      view,
      get hold() {
        return stage().hold;
      },
      set hold(second) {
        stage().hold = second;
      },
    };
    return [canvas.id, handle];
  });
  const open = Object.fromEntries(handles);
  Object.defineProperty(window, "stages", {
    get() {
      makeAll();
      return open;
    },
  });
}
