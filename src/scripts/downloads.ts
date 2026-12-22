export {};

const downloads = document.getElementById("downloads");
const toggle = document.getElementById("downloads-toggle");
const panel = document.getElementById("downloads-panel");
const OPENERS = 'a[href="#downloads"]';

const closest = ({ target }: Event, selector: string) =>
  target instanceof Element ? target.closest(selector) : null;

if (downloads && toggle && panel) {
  const setOpen = (open: boolean) => {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
  };
  const close = () => {
    const returnFocus = panel.contains(document.activeElement);
    setOpen(false);
    if (returnFocus) toggle.focus();
  };

  toggle.addEventListener("click", () => setOpen(panel.hidden));
  document.addEventListener("click", (event) => {
    if (!closest(event, OPENERS) || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    setOpen(true);
    toggle.focus({ preventScroll: true });
    downloads.scrollIntoView();
  });
  panel.addEventListener("click", (event) => {
    if (closest(event, "a")) close();
  });
  panel.addEventListener("focusout", ({ relatedTarget }) => {
    if (relatedTarget instanceof Node && !downloads.contains(relatedTarget)) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || panel.hidden) return;
    event.preventDefault();
    close();
  });
  document.addEventListener("pointerdown", (event) => {
    if (!closest(event, `#downloads,${OPENERS}`)) setOpen(false);
  });
  if (location.hash === "#downloads") setOpen(true);
}
