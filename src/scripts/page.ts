import "./i18n";
import "./cards";
import "./header";
import "./downloads";
import "./plans";
import "./titles";
import "./scenes";
import { talk } from "./page-signals";

document.getElementById("questions")?.addEventListener(
  "toggle",
  ({ target }) => {
    if (target instanceof HTMLDetailsElement && target.open)
      talk.dispatchEvent(new CustomEvent("question", { detail: target.dataset.key }));
  },
  true,
);

window.addEventListener("orbit:language-changed", () =>
  talk.dispatchEvent(new CustomEvent("language")),
);
