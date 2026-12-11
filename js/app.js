/* Interfaz general + medición de embudo AARRR (dataLayer, listo para GA4/Tag Manager). */
window.track = (event, data = {}) => {
  (window.dataLayer = window.dataLayer || []).push({ event, ...data, ts: Date.now() });
  if (window.TFX_CONFIG.DEBUG) console.log("[track]", event, data);
};
(() => {
  const b = document.querySelector(".burger"), m = document.getElementById("menu");
  b.addEventListener("click", () => b.setAttribute("aria-expanded", m.classList.toggle("open")));
  m.querySelectorAll("a").forEach(a => a.addEventListener("click", () => { m.classList.remove("open"); b.setAttribute("aria-expanded", false); }));
  const io = "IntersectionObserver" in window && new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { threshold: .12 });
  document.querySelectorAll(".reveal").forEach(el => io ? io.observe(el) : el.classList.add("in"));
  document.addEventListener("click", e => { const c = e.target.closest("[data-cta]"); c && track("cta_click", { cta: c.dataset.cta }); });
  const u = new URLSearchParams(location.search); // Adquisición: campañas con ?utm_source=...
  track("visit", { utm_source: u.get("utm_source") || "directo", utm_campaign: u.get("utm_campaign") || "" });
  document.getElementById("year").textContent = new Date().getFullYear();
  const nav = document.querySelector(".nav");
  addEventListener("scroll", () => nav.classList.toggle("scrolled", scrollY > 10), { passive: true });
})();
