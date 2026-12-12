export {};

const toggle = document.getElementById("downloads-toggle");

function setOpen(open: boolean) {
  toggle?.setAttribute("aria-expanded", `${open}`);
  if (open)
    import("./downloads-panel").catch(() => {
      // WHY: the open toggle already shows the panel in CSS, and only the close handlers are lost https://developer.mozilla.org/en-US/docs/Web/CSS/Next-sibling_combinator
    });
}

document.addEventListener("click", (event) => {
  const opener =
    event.target instanceof Element &&
    event.target.closest('#downloads-toggle, a[href="#downloads"]');
  if (!opener || (opener !== toggle && (event.ctrlKey || event.metaKey || event.shiftKey))) return;
  event.preventDefault();
  if (opener === toggle) {
    setOpen(toggle.getAttribute("aria-expanded") !== "true");
  } else if (toggle) {
    setOpen(true);
    import("./programmatic-scroll").then(
      (programmaticScroll) => programmaticScroll.scrollToElement(toggle),
      () => toggle.scrollIntoView({ block: "start" }),
    );
    toggle.focus({ preventScroll: true });
  }
});
if (location.hash === "#downloads") setOpen(true);
