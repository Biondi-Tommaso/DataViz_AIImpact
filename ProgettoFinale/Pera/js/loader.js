(async function () {
  const slots = Array.from(document.querySelectorAll("[data-include]"));

  await Promise.all(
    slots.map(async (slot) => {
      const url = slot.getAttribute("data-include");
      const res = await fetch(url, { cache: "no-cache" });
      if (!res.ok) throw new Error(`Failed to load ${url}: ${res.status}`);
      slot.outerHTML = await res.text();
    })
  );

  // Carica gli script solo dopo che tutte le <section> sono nel DOM
  for (const src of ["js/main.js", "js/hero.js"]) {
    await new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.body.appendChild(s);
    });
  }
})();