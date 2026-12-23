(function () {
  const track = document.getElementById("home");
  const pops = document.querySelectorAll(".news-popup");
  const center = document.getElementById("heroCenter");
  const hint = document.getElementById("heroHint");

  function tick() {
    const r = track.getBoundingClientRect();
    const p = -r.top / Math.max(1, r.height - innerHeight);
    pops.forEach((el, i) =>
      el.classList.toggle("is-visible", p >= [0.06, 0.2, 0.34, 0.48, 0.62, 0.78][i])
    );
    center.style.opacity = p >= 0.8 ? "0.14" : "1";
    hint.style.opacity = p > 0.75 ? "0" : "1";
  }

  addEventListener("scroll", tick, { passive: true });
  addEventListener("resize", tick);
  tick();
})();