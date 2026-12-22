export {};

const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (!calm) {
  const arrival = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        arrival.unobserve(target);
        target
          .querySelectorAll<HTMLElement>(".w")
          .forEach((word, i) => word.style.setProperty("--i", String(i)));
        target.classList.replace("wait", "said");
      }
    },
    { threshold: 0.35 },
  );
  for (const title of document.querySelectorAll("h2")) {
    if (title.getBoundingClientRect().top <= window.innerHeight) continue;
    title.classList.add("wait");
    arrival.observe(title);
  }
}
