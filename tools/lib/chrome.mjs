import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const MAC = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

/**
 * One headless Chrome and one page, driven over the DevTools protocol with no library. Close it with `close()`.
 * The browser is `CHROME` when that variable is set.
 */
export async function openChrome({
  width,
  height,
  scale = 1,
  mobile = false,
  language = "en-US",
  args = [],
}) {
  const profile = mkdtempSync(join(tmpdir(), "orbit-chrome-"));
  const child = spawn(
    process.env.CHROME || MAC,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--hide-scrollbars",
      "--mute-audio",
      "--lang=en-US",
      ...args,
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  const endpoint = await new Promise((done, fail) => {
    let log = "";
    child.once("exit", () => fail(new Error(`Chrome stopped early: ${log}`)));
    child.stderr.on("data", (chunk) => {
      log += chunk;
      const found = log.match(/ws:\/\/127\.0\.0\.1:(\d+)\/devtools\/browser\/[\w-]+/);
      if (found) done(found[1]);
    });
  });
  const targets = await (await fetch(`http://127.0.0.1:${endpoint}/json`)).json();
  const socket = new WebSocket(targets.find(({ type }) => type === "page").webSocketDebuggerUrl);
  await new Promise((done, fail) => {
    socket.onopen = done;
    socket.onerror = fail;
  });
  let id = 0;
  const waiting = new Map();
  const listeners = new Map();
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      const [done, fail] = waiting.get(message.id);
      waiting.delete(message.id);
      if (message.error) fail(new Error(`${message.error.message}`));
      else done(message.result);
    } else for (const handler of listeners.get(message.method) ?? []) handler(message.params);
  };
  const send = (method, params = {}) =>
    new Promise((done, fail) => {
      id += 1;
      waiting.set(id, [done, fail]);
      socket.send(JSON.stringify({ id, method, params }));
    });
  const on = (method, handler) => {
    listeners.set(method, [...(listeners.get(method) ?? []), handler]);
  };
  await send("Page.enable");
  await send("Network.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: scale,
    mobile,
  });
  if (mobile) await send("Emulation.setTouchEmulationEnabled", { enabled: true });
  const { userAgent } = await send("Browser.getVersion");
  await send("Emulation.setUserAgentOverride", {
    userAgent: userAgent.replace("HeadlessChrome", "Chrome"),
    acceptLanguage: language,
  });
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? "evaluate");
    return result.value;
  };
  const close = async () => {
    socket.close();
    child.kill();
    await new Promise((done) => (child.exitCode === null ? child.once("exit", done) : done()));
  };
  return { send, on, evaluate, close };
}
