import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import vm from "node:vm";
import ts from "typescript";
import { parse, parseFragment, serialize } from "parse5";
import { scriptsFrom } from "../../src/scripts/html.test-helper.mjs";

const camel = (name) => name.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
const kebab = (name) => `data-${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
const comparisons = {
  "=": (own, value) => own === value,
  "^=": (own, value) => own.startsWith(value),
  "*=": (own, value) => own.includes(value),
};
const part = /^(?:([a-z][\w-]*)|#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:([\^*]?=)"([^"]*)")?\])/i;

/** Reads a simple selector such as `a.pill[href="#ios"]`, and refuses what it does not know. */
function compound(selector) {
  const checks = [];
  let rest = selector;
  while (rest) {
    const [text, tag, id, name, attribute, operator, value] = part.exec(rest) ?? [];
    if (!text) throw new Error(`the test page does not know the selector ${selector}`);
    rest = rest.slice(text.length);
    if (tag) checks.push((element) => element.localName === tag.toLowerCase());
    else if (id) checks.push((element) => element.id === id);
    else if (name) checks.push((element) => element.classList.contains(name));
    else
      checks.push(
        (element) =>
          element.hasAttribute(attribute) &&
          (!operator || comparisons[operator](element.getAttribute(attribute), value)),
      );
  }
  return (element) => checks.every((check) => check(element));
}

const selectors = new Map();
function matcher(selector) {
  if (!selectors.has(selector)) {
    const chains = selector.split(",").map((one) => one.trim().split(/\s+/).map(compound));
    selectors.set(selector, (element) =>
      chains.some((chain) => {
        if (!chain.at(-1)(element)) return false;
        let above = element.parentElement;
        for (const matches of chain.slice(0, -1).reverse()) {
          while (above && !matches(above)) above = above.parentElement;
          if (!above) return false;
          above = above.parentElement;
        }
        return true;
      }),
    );
  }
  return selectors.get(selector);
}

class Target {
  #listeners = new Map();
  addEventListener(type, listener, options = {}) {
    const { capture = false, once = false } =
      typeof options === "boolean" ? { capture: options } : options;
    this.#listeners.set(type, [
      ...(this.#listeners.get(type) ?? []),
      { listener, capture: Boolean(capture), once },
    ]);
  }
  removeEventListener(type, listener) {
    this.#listeners.set(
      type,
      (this.#listeners.get(type) ?? []).filter((entry) => entry.listener !== listener),
    );
  }
  hear(event, capture) {
    for (const entry of [...(this.#listeners.get(event.type) ?? [])]) {
      if (entry.capture !== capture) continue;
      if (entry.once) this.removeEventListener(event.type, entry.listener);
      entry.listener.call(this, event);
    }
  }
  dispatchEvent(event) {
    this.hear(event, true);
    this.hear(event, false);
    return !event.defaultPrevented;
  }
}

/** An element of the test page. It holds what the scripts of the site read, and nothing more. */
export class MiniElement extends Target {
  #node;
  #page;
  style = {
    setProperty: (name, value) => (this.style[name] = String(value)),
    removeProperty: (name) => delete this.style[name],
  };
  constructor(node, page) {
    super();
    this.#node = node;
    this.#page = page;
  }
  get localName() {
    return this.#node.tagName;
  }
  get tagName() {
    return this.#node.tagName.toUpperCase();
  }
  get parentElement() {
    const parent = this.#node.parentNode;
    return parent?.tagName ? this.#page.wrap(parent) : null;
  }
  get children() {
    return this.#node.childNodes.filter((child) => child.tagName).map(this.#page.wrap);
  }
  remove() {
    const parent = this.#node.parentNode;
    if (!parent) return;
    parent.childNodes.splice(parent.childNodes.indexOf(this.#node), 1);
    this.#node.parentNode = null;
  }
  get isConnected() {
    for (let node = this.#node; node; node = node.parentNode)
      if (node === this.#page.tree) return true;
    return false;
  }
  getAttribute(name) {
    return this.#node.attrs.find((attribute) => attribute.name === name)?.value ?? null;
  }
  hasAttribute(name) {
    return this.getAttribute(name) !== null;
  }
  setAttribute(name, value) {
    const attribute = this.#node.attrs.find((item) => item.name === name);
    if (attribute) attribute.value = String(value);
    else this.#node.attrs.push({ name, value: String(value) });
  }
  removeAttribute(name) {
    this.#node.attrs = this.#node.attrs.filter((attribute) => attribute.name !== name);
  }
  toggleAttribute(name, on) {
    if (on) this.setAttribute(name, "");
    else this.removeAttribute(name);
  }
  get attributeNames() {
    return this.#node.attrs.map(({ name }) => name);
  }
  get id() {
    return this.getAttribute("id") ?? "";
  }
  get hidden() {
    return this.hasAttribute("hidden");
  }
  set hidden(on) {
    this.toggleAttribute("hidden", on);
  }
  get disabled() {
    return this.hasAttribute("disabled");
  }
  set disabled(on) {
    this.toggleAttribute("disabled", on);
  }
  get open() {
    return this.hasAttribute("open");
  }
  set open(on) {
    this.toggleAttribute("open", on);
  }
  get tabIndex() {
    return Number(this.getAttribute("tabindex") ?? 0);
  }
  set tabIndex(value) {
    this.setAttribute("tabindex", value);
  }
  get href() {
    return this.getAttribute("href");
  }
  set href(value) {
    this.setAttribute("href", value);
  }
  get lang() {
    return this.getAttribute("lang");
  }
  set lang(value) {
    this.setAttribute("lang", value);
  }
  get classList() {
    const names = () => (this.getAttribute("class") ?? "").split(/\s+/).filter(Boolean);
    const write = (next) => this.setAttribute("class", [...new Set(next)].join(" "));
    return {
      contains: (name) => names().includes(name),
      add: (...added) => write([...names(), ...added]),
      remove: (...removed) => write(names().filter((name) => !removed.includes(name))),
      replace: (from, to) => write(names().map((name) => (name === from ? to : name))),
      toggle: (name, on = !names().includes(name)) =>
        write(on ? [...names(), name] : names().filter((own) => own !== name)),
    };
  }
  get dataset() {
    return new Proxy(
      {},
      {
        get: (_, name) => this.getAttribute(kebab(String(name))) ?? undefined,
        has: (_, name) => this.hasAttribute(kebab(String(name))),
        set: (_, name, value) => {
          this.setAttribute(kebab(String(name)), value);
          return true;
        },
        deleteProperty: (_, name) => {
          this.removeAttribute(kebab(String(name)));
          return true;
        },
        ownKeys: () =>
          this.attributeNames.filter((name) => name.startsWith("data-")).map((name) => camel(name)),
        getOwnPropertyDescriptor: (_, name) => ({
          enumerable: true,
          configurable: true,
          value: this.getAttribute(kebab(String(name))) ?? undefined,
        }),
      },
    );
  }
  get textContent() {
    const read = (item) =>
      item.nodeName === "#text" ? item.value : (item.childNodes ?? []).map(read).join("");
    return read(this.#node);
  }
  set textContent(value) {
    this.#node.childNodes = [{ nodeName: "#text", value: String(value), parentNode: this.#node }];
  }
  get innerHTML() {
    return serialize(this.#node);
  }
  set innerHTML(html) {
    const { childNodes } = parseFragment(html);
    for (const child of childNodes) child.parentNode = this.#node;
    for (const child of this.#node.childNodes) child.parentNode = null;
    this.#node.childNodes = childNodes;
  }
  prepend(...elements) {
    const nodes = elements.map((element) => element.#node);
    for (const node of nodes) {
      const { childNodes } = node.parentNode;
      childNodes.splice(childNodes.indexOf(node), 1);
      node.parentNode = this.#node;
    }
    this.#node.childNodes.unshift(...nodes);
  }
  matches(selector) {
    return matcher(selector)(this);
  }
  closest(selector) {
    return this.matches(selector) ? this : (this.parentElement?.closest(selector) ?? null);
  }
  contains(other) {
    for (let item = other; item; item = item.parentElement) if (item === this) return true;
    return false;
  }
  querySelectorAll(selector) {
    return this.#page.search(this.#node, matcher(selector));
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  getBoundingClientRect() {
    return { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 };
  }
  scrollIntoView(...options) {
    this.#page.scrolled.push([this, ...options]);
  }
  focus() {
    this.#page.active = this;
  }
  /** Sends one event through the document, down and then up, as a browser does. */
  dispatch(type, { bubbles = true, ...fields } = {}) {
    const event = {
      type,
      target: this,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
      ...fields,
    };
    const path = [this];
    while (path.at(-1).parentElement) path.push(path.at(-1).parentElement);
    path.push(this.#page.document, ...(this.#page.window ? [this.#page.window] : []));
    for (const item of [...path].reverse()) item.hear(event, true);
    for (const item of bubbles ? path : [this]) item.hear(event, false);
    return event;
  }
  click(fields = {}) {
    if (this.disabled) return undefined;
    return this.dispatch("click", { button: 0, detail: 1, isTrusted: true, ...fields });
  }
}

/** Parses an HTML document into the small DOM of the tests. */
export function documentFrom(html) {
  const elements = new WeakMap();
  const page = { tree: parse(html), active: null, scrolled: [], window: undefined };
  page.wrap = (node) => {
    if (!elements.has(node)) elements.set(node, new MiniElement(node, page));
    return elements.get(node);
  };
  page.search = (from, matches) => {
    const found = [];
    const visit = (node) => {
      for (const child of node.childNodes ?? []) {
        if (child.tagName && matches(page.wrap(child))) found.push(page.wrap(child));
        visit(child);
      }
    };
    visit(from);
    return found;
  };
  const document = new Target();
  const all = (selector) => page.search(page.tree, matcher(selector));
  Object.assign(document, {
    cookie: "",
    readyState: "complete",
    querySelectorAll: all,
    querySelector: (selector) => all(selector)[0] ?? null,
    getElementById: (id) => page.search(page.tree, (element) => element.id === id)[0] ?? null,
    createElement: (name) => page.wrap(parseFragment(`<${name}></${name}>`).childNodes[0]),
  });
  Object.defineProperties(document, {
    documentElement: { get: () => all("html")[0] },
    body: { get: () => all("body")[0] },
    activeElement: { get: () => page.active },
    scrolled: { get: () => page.scrolled },
    defaultView: { set: (window) => (page.window = window) },
  });
  page.document = document;
  return document;
}

const sourceOf = (path) => {
  const text = readFileSync(path, "utf8");
  if (!path.endsWith(".astro")) return text;
  return scriptsFrom(text.slice(text.search(/^<script/m)))
    .filter(({ attributes }) => !("is:inline" in attributes))
    .map(({ body }) => body)
    .join("\n");
};

/**
 * Loads a source module of the site and its relative imports into one shared VM context. Of an Astro
 * component it loads the scripts.
 */
export function moduleLoader(globals, { environment = {}, stubs = {} } = {}) {
  const context = vm.createContext({ ...globals, environment });
  const cache = new Map();
  const load = (path) => {
    if (cache.has(path)) return cache.get(path);
    const exports = {};
    cache.set(path, exports);
    const source = sourceOf(path).replaceAll("import.meta.env", "environment");
    const code = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const require = (specifier) => {
      const file = join(dirname(path), specifier);
      if (file in stubs) return stubs[file]();
      return load(existsSync(file) ? file : `${file}.ts`);
    };
    vm.runInContext(`(function(exports, require) {\n${code}\n})`, context)(exports, require);
    return exports;
  };
  load.context = context;
  return load;
}

/**
 * Opens one HTML page with the browser parts that the scripts of the site read. `load` runs a source
 * module on it. Time stands until `wait`, and nothing is in view until `arrive`.
 */
export function openPage(
  html,
  {
    language = "en-US",
    cookie = "",
    hash = "",
    search = "",
    reduced = false,
    stored = {},
    now = new Date(),
    environment = {},
    stubs = {},
    userAgent = "",
    globals = {},
  } = {},
) {
  const document = documentFrom(html);
  document.cookie = cookie;
  const observers = [];
  const timers = new Map();
  const values = new Map(Object.entries(stored));
  const preference = Object.assign(new Target(), { matches: reduced });
  let clock = 0;
  let timerId = 0;
  const window = Object.assign(new Target(), {
    innerWidth: 1280,
    innerHeight: 800,
    scrollY: 0,
    location: { hash, search, pathname: "/", origin: "https://useorbit.org" },
    history: { pushState: (_state, _title, url) => (window.location.hash = url) },
    matchMedia: () => preference,
    setTimeout: (callback, delay = 0) => {
      timers.set(++timerId, { callback, at: clock + delay });
      return timerId;
    },
    clearTimeout: (id) => timers.delete(id),
    requestIdleCallback: (callback) => window.setTimeout(callback),
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
    },
  });
  document.defaultView = window;
  const watcher = () =>
    class {
      targets = new Set();
      constructor(callback, options) {
        Object.assign(this, { callback, options });
        observers.push(this);
      }
      observe(target) {
        this.targets.add(target);
      }
      unobserve(target) {
        this.targets.delete(target);
      }
      disconnect() {
        this.targets.clear();
      }
    };
  const FixedDate = class extends Date {
    constructor(...parts) {
      super(...(parts.length ? parts : [now.getTime()]));
    }
    static now() {
      return now.getTime() + clock;
    }
  };
  const load = moduleLoader(
    {
      document,
      window,
      Intl,
      URL,
      URLSearchParams,
      EventTarget,
      Event,
      CustomEvent,
      navigator: { language, userAgent, maxTouchPoints: 0 },
      location: window.location,
      localStorage: window.localStorage,
      performance: { now: () => clock },
      setTimeout: window.setTimeout,
      clearTimeout: window.clearTimeout,
      Date: FixedDate,
      Element: MiniElement,
      HTMLElement: MiniElement,
      HTMLDetailsElement: MiniElement,
      Node: MiniElement,
      IntersectionObserver: watcher(),
      MutationObserver: watcher(),
      ResizeObserver: watcher(),
      console,
      matchMedia: window.matchMedia,
      addEventListener: (...listener) => window.addEventListener(...listener),
      requestAnimationFrame: (callback) => window.setTimeout(() => callback(clock), 16),
      ...globals,
    },
    { environment, stubs },
  );
  return {
    document,
    window,
    load,
    observers,
    preference,
    stored: values,
    byId: document.getElementById,
    one: document.querySelector,
    all: document.querySelectorAll,
    arrive(target) {
      for (const observer of observers)
        if (observer.targets.has(target))
          observer.callback([{ target, isIntersecting: true }], observer);
    },
    wait(duration) {
      const end = clock + duration;
      for (;;) {
        const next = [...timers]
          .filter(([, timer]) => timer.at <= end)
          .sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        timers.delete(next[0]);
        clock = next[1].at;
        next[1].callback();
      }
      clock = end;
    },
    press(key, target = document.body, fields = {}) {
      return target.dispatch("keydown", { key, ...fields });
    },
    settled: () => new Promise((resolve) => setImmediate(resolve)),
  };
}
