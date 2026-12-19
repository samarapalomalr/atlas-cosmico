// Utilidades compartilhadas pelas duas páginas.

const nf = (d) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: d, minimumFractionDigits: 0 });

export const fmt = {
  num: (v, d = 0) => nf(d).format(v),
  au: (v) => nf(v < 0.1 ? 4 : v < 10 ? 3 : 1).format(v),
  km(v) {
    if (v >= 1e9) return `${nf(2).format(v / 1e9)} bilhões de km`;
    if (v >= 1e6) return `${nf(1).format(v / 1e6)} milhões de km`;
    return `${nf(0).format(v)} km`;
  },
  days(d) {
    if (d < 2) return `${nf(1).format(d * 24)} horas`;
    if (d < 400) return `${nf(d < 30 ? 2 : 0).format(d)} dias`;
    return `${nf(d < 3650 ? 2 : 1).format(d / 365.25)} anos`;
  },
  lightTime(s) {
    if (s < 60) return `${nf(1).format(s)} s`;
    if (s < 3600) return `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`;
    return `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min`;
  },
  ly(v) {
    if (v >= 1e6) return `${nf(2).format(v / 1e6)} milhões de anos-luz`;
    if (v >= 1000) return `${nf(v >= 1e4 ? 0 : 1).format(v / 1000)} mil anos-luz`;
    return `${nf(v < 10 ? 2 : v < 100 ? 1 : 0).format(v)} anos-luz`;
  }
};

/** Gerador pseudoaleatório determinístico (mulberry32) a partir de um texto. */
export function hashRandom(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let starsPromise = null;
/** Catálogo de estrelas: [{name, l, b, d (anos-luz), mag, ci, spect, hd, hip}] */
export function loadStars() {
  if (!starsPromise) {
    starsPromise = fetch(new URL("../data/stars.json", import.meta.url))
      .then((r) => r.json())
      .then((j) => j.stars.map(([name, l, b, d, mag, ci, spect, hd, hip]) => ({ name, l, b, d, mag, ci, spect, hd, hip })))
      .catch(() => []);
  }
  return starsPromise;
}

/** Painel lateral (desktop) que vira folha inferior (celular). */
export function setupSheet(panel, onClose) {
  panel.querySelector(".panel-close").addEventListener("click", () => onClose());
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) onClose(); });
  return {
    open() {
      panel.hidden = false;
      document.body.classList.add("panel-open");
      document.getElementById("controls")?.classList.remove("open");
      requestAnimationFrame(() => panel.classList.add("open"));
    },
    close() { panel.classList.remove("open"); panel.hidden = true; document.body.classList.remove("panel-open"); }
  };
}

/** Painel de camadas recolhível no celular. */
export function setupDrawer() {
  const btn = document.querySelector(".controls-toggle");
  const box = document.getElementById("controls");
  if (!btn || !box) return;
  btn.addEventListener("click", () => {
    const open = box.classList.toggle("open");
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  });
}
