// The picture you click grows into the picture of the product page, in browsers that can do it.
document.addEventListener("click", (e) => {
  const img = e.target.closest?.("a[href^='/shop/']")?.querySelector("img");
  if (img) img.style.viewTransitionName = "product";
});
addEventListener("pageshow", () => { for (const img of document.querySelectorAll("img[style]")) img.style.viewTransitionName = ""; });

// The slider. Without JavaScript it still scrolls by hand. It moves on by itself every 6 seconds, stops for good
// once someone uses it, and never starts for people who ask for less motion.
const steer = document.querySelector(".steer");
const track = document.querySelector(".slides");
const slides = [...(track?.children ?? [])];
if (steer && slides.length > 1) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const play = steer.querySelector(".play");
  let now = 0, timer;
  const dots = slides.map((slide, i) => {
    const dot = Object.assign(document.createElement("button"), { type: "button", ariaLabel: `Slide ${i + 1}: ${slide.querySelector("h2").textContent}` });
    dot.onclick = () => { stop(); go(i); };
    return dot;
  });
  const mark = (i) => { now = i; dots.forEach((d, n) => (n === i ? d.setAttribute("aria-current", "true") : d.removeAttribute("aria-current"))); };
  const go = (i) => {
    const to = slides[(i + slides.length) % slides.length];
    track.scrollTo({ left: to.offsetLeft - slides[0].offsetLeft, behavior: calm ? "instant" : "smooth" });
  };
  const set = (on) => {
    clearInterval(timer);
    if (on) timer = setInterval(() => { if (!document.hidden && !document.querySelector(".slider:hover")) go(now + 1); }, 6000);
    play.classList.toggle("off", !on);
    play.ariaLabel = on ? "Pause the slides" : "Play the slides";
  };
  const stop = () => set(false);
  // The slide that is mostly in view is the current one, however it got there.
  const seen = new IntersectionObserver((all) => { for (const e of all) if (e.isIntersecting) mark(slides.indexOf(e.target)); }, { root: track, threshold: 0.6 });
  slides.forEach((s) => seen.observe(s));
  steer.querySelector(".dots").append(...dots);
  steer.querySelector(".back").onclick = () => { stop(); go(now - 1); };
  steer.querySelector(".next").onclick = () => { stop(); go(now + 1); };
  play.onclick = () => set(play.classList.contains("off"));
  track.addEventListener("pointerdown", stop);
  track.addEventListener("wheel", (e) => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) stop(); }, { passive: true });
  track.addEventListener("focusin", stop);
  steer.hidden = false;
  mark(0);
  set(!calm);
}
