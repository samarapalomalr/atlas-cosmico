import { Viewer, bvToRgb } from "./engine.js";
import { R0_LY, KPC, ARMS, ORION_SPUR, BAR, OBJECTS, IC_STARS, TYPE_COLORS } from "./galaxy-data.js";
import { setupSheet, fmt, loadStars, hashRandom } from "./ui.js";

// Unidade da cena: mil anos-luz. Centro galáctico na origem.
const DEG = Math.PI / 180;
const K = 1000;                                   // anos-luz por unidade
const R0 = R0_LY / K;
const kpc = KPC / K;                              // 1 kpc em unidades da cena
// cartesiano galáctico heliocêntrico (X para o centro, Y para l = 90°, Z para o polo norte)
const SUN_G = [-R0, 0, 0.0675];                   // o Sol fica ~20 pc acima do plano
const toScene = (g) => [g[0], g[2], -g[1]];
const SUN = toScene(SUN_G);

function fromSun(l, b, dLy) {
  const d = dLy / K;
  const cb = Math.cos(b * DEG);
  return toScene([SUN_G[0] + d * cb * Math.cos(l * DEG), SUN_G[1] + d * cb * Math.sin(l * DEG), SUN_G[2] + d * Math.sin(b * DEG)]);
}

const viewer = new Viewer(document.getElementById("view"), document.getElementById("labels"), {
  minDist: 0.0015, maxDist: 900, background: [0.008, 0.009, 0.018]
});
const narrow = innerWidth / innerHeight < 0.8; // celular em pé: afasta a câmera para caber
const FAR = narrow ? 230 : 120;
viewer.cam = { target: [0, 0, 0], yaw: -0.35, pitch: 1.05, dist: FAR };

// ------------------------------------------------------------------ modelo da Galáxia
function gauss(rnd) {
  let u = 0; while (u === 0) u = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd());
}
const armRadius = (arm, phi) => arm.rSun * Math.exp(Math.tan(arm.pitch * DEG) * (phi - Math.PI));
const armPhi = (arm, r) => Math.PI + Math.log(r / arm.rSun) / Math.tan(arm.pitch * DEG);
const galPoint = (rKpc, phi, zKpc = 0) => toScene([rKpc * kpc * Math.cos(phi), rKpc * kpc * Math.sin(phi), zKpc * kpc]);

const synth = { pos: [], col: [], size: [] };
function push(p, c, a, s) { synth.pos.push(...p); synth.col.push(c[0], c[1], c[2], a); synth.size.push(s); }
{
  const rnd = hashRandom("via-lactea");
  // disco velho e amarelado (perfil exponencial, escala de 2,6 kpc)
  for (let i = 0; i < 26000; i++) {
    const r = -2.6 * Math.log(rnd() * rnd() + 1e-9);
    if (r > 17) continue;
    const phi = rnd() * Math.PI * 2;
    const z = gauss(rnd) * 0.28 * (rnd() < 0.85 ? 1 : 3);
    const t = rnd();
    push(galPoint(r, phi, z), [1.0, 0.82 - 0.1 * t, 0.62 - 0.12 * t], 0.06, 0.55 + rnd() * 0.5);
  }
  // bojo e barra (estrelas velhas, alaranjadas)
  const ba = BAR.angleDeg * DEG, barDir = [-Math.cos(ba), Math.sin(ba)];
  for (let i = 0; i < 9000; i++) {
    const along = gauss(rnd) * BAR.halfLengthKpc * 0.45;
    const across = gauss(rnd) * 0.55;
    const x = barDir[0] * along - barDir[1] * across, y = barDir[1] * along + barDir[0] * across;
    push(toScene([x * kpc, y * kpc, gauss(rnd) * 0.35 * kpc]), [1.0, 0.76, 0.5], 0.1, 0.6 + rnd() * 0.6);
  }
  for (let i = 0; i < 7000; i++) {
    const r = Math.abs(gauss(rnd)) * 0.9;
    const th = rnd() * Math.PI * 2, u = rnd() * 2 - 1, s = Math.sqrt(1 - u * u);
    push(toScene([r * s * Math.cos(th) * kpc, r * s * Math.sin(th) * kpc, r * u * 0.7 * kpc]), [1.0, 0.78, 0.55], 0.13, 0.5 + rnd() * 0.5);
  }
  // braços: estrelas jovens azuladas, com regiões de formação estelar rosadas
  for (const arm of ARMS) {
    const p0 = armPhi(arm, arm.start), p1 = armPhi(arm, arm.end);
    const n = arm.faint ? 5000 : 9000;
    for (let i = 0; i < n; i++) {
      // amostragem proporcional ao comprimento do braço (cresce com o raio)
      const phi = p0 + (p1 - p0) * Math.sqrt(rnd());
      const r = armRadius(arm, phi) + gauss(rnd) * 0.32;
      const z = gauss(rnd) * 0.08;
      const pink = rnd() < 0.05;
      const c = pink ? [1.0, 0.42, 0.62] : rnd() < 0.6 ? [0.68, 0.8, 1.0] : [0.92, 0.94, 1.0];
      push(galPoint(r, phi + gauss(rnd) * 0.01, z), c, (pink ? 0.32 : 0.11) * (arm.faint ? 0.6 : 1), pink ? 0.3 + rnd() * 0.3 : 0.45 + rnd() * 0.5);
    }
  }
  // Braço de Órion: o trecho onde está o Sol
  for (let i = 0; i < 1800; i++) {
    const phi = Math.PI + (ORION_SPUR.span[0] + (ORION_SPUR.span[1] - ORION_SPUR.span[0]) * rnd()) * DEG * 0.5;
    const r = armRadius({ rSun: ORION_SPUR.rSun, pitch: ORION_SPUR.pitch }, phi) + gauss(rnd) * 0.22;
    push(galPoint(r, phi, gauss(rnd) * 0.07), rnd() < 0.05 ? [1.0, 0.45, 0.65] : [0.75, 0.85, 1.0], 0.07, 0.4 + rnd() * 0.4);
  }
}
const galaxyLayer = viewer.addPoints({
  positions: new Float32Array(synth.pos), colors: new Float32Array(synth.col), sizes: new Float32Array(synth.size),
  mode: "world", min: 1, max: 48, order: 0
});

// anéis de referência em torno do centro (10 a 50 mil anos-luz) e a linha Sol–centro
{
  const pos = [], col = [];
  for (let R = 10; R <= 50; R += 10) {
    for (let k = 0; k < 180; k++) {
      const a0 = (k / 180) * Math.PI * 2, a1 = ((k + 1) / 180) * Math.PI * 2;
      pos.push(R * Math.cos(a0), 0, R * Math.sin(a0), R * Math.cos(a1), 0, R * Math.sin(a1));
      col.push(0.6, 0.65, 0.8, 0.07, 0.6, 0.65, 0.8, 0.07);
    }
  }
  pos.push(...SUN, 0, 0, 0); col.push(1, 0.75, 0.4, 0.28, 1, 0.75, 0.4, 0.05);
  var refLayer = viewer.addLines({ positions: new Float32Array(pos), colors: new Float32Array(col), order: 1, depth: false });
}

// ------------------------------------------------------------------ estrelas reais
let stars = [];
let starLayer = null;
const starById = new Map();
loadStars().then((list) => {
  stars = list.filter((s) => s.d > 0);
  const n = stars.length;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 4), size = new Float32Array(n);
  stars.forEach((s, i) => {
    s.id = `s${i}`;
    s.pos = fromSun(s.l, s.b, s.d);
    s.absmag = s.mag - 5 * Math.log10(s.d / 3.26156 / 10);
    s.ic = !!IC_STARS[s.hd];
    s.famous = !!s.name && !/^(Gliese|Wolf|Ross|Struve|Lalande|Groombridge|[α-ω] )/.test(s.name);
    pos.set(s.pos, i * 3);
    const c = bvToRgb(s.ci);
    col.set([c[0], c[1], c[2], 0.95], i * 4);
    size[i] = Math.max(2, Math.min(9, 4.2 - s.absmag * 0.32));
    starById.set(s.id, s);
  });
  starLayer = viewer.addPoints({ positions: pos, colors: col, sizes: size, order: 3, min: 1.5, max: 10 });
  document.getElementById("star-count").textContent = fmt.num(n);
  update();
});

// o Sol, sempre visível como referência
viewer.addPoints({ positions: new Float32Array(SUN), colors: new Float32Array([1, 0.74, 0.4, 1]), sizes: new Float32Array([7]), order: 5, min: 4, max: 10 });

// ------------------------------------------------------------------ objetos
const objLayer = viewer.addPoints({
  positions: new Float32Array(OBJECTS.flatMap((o) => fromSun(o.l, o.b, o.d))),
  colors: new Float32Array(OBJECTS.flatMap((o) => [...(TYPE_COLORS[o.type] || [1, 1, 1]), 1])),
  sizes: new Float32Array(OBJECTS.map((o) => (o.type === "Galáxia satélite" ? 14 : 7))),
  order: 4, min: 4, max: 16
});
OBJECTS.forEach((o) => { o.pos = fromSun(o.l, o.b, o.d); });

// ------------------------------------------------------------------ seleção
const panel = document.getElementById("panel");
const sheet = setupSheet(panel, () => select(null));
let selected = null;
viewer.onPick = (l, x, y) => {
  if (l) return select(l.id, true);
  // estrelas sem rótulo: procura a mais próxima do clique na tela
  if (!starLayer || starLayer.alpha < 0.2) return;
  let best = null, bd = 10;
  for (const s of stars) {
    const p = viewer.project(s.pos);
    if (!p) continue;
    const dd = Math.hypot(p[0] - x, p[1] - y);
    if (dd < bd) { bd = dd; best = s; }
  }
  if (best) select(best.id, false);
};

function itemById(id) {
  if (id === "sun") return { id, kind: "sun", name: "Sol", pos: SUN };
  if (id === "gc") return { id, kind: "gc", name: "Centro Galáctico", pos: [0, 0, 0] };
  const o = OBJECTS.find((x) => x.id === id);
  if (o) return { ...o, kind: "object" };
  const arm = ARMS.find((a) => a.id === id);
  if (arm) return { ...arm, kind: "arm" };
  const s = starById.get(id);
  if (s) return { ...s, kind: "star" };
  return null;
}

function select(id, fly = false) {
  selected = id;
  document.querySelectorAll(".nav-body").forEach((b) => b.setAttribute("aria-pressed", b.dataset.id === id ? "true" : "false"));
  if (!id) { sheet.close(); update(); return; }
  const it = itemById(id);
  if (!it) return;
  sheet.open();
  renderPanel(it);
  if (fly) {
    let dist;
    if (it.kind === "sun") dist = 0.06;
    else if (it.kind === "gc") dist = 14;
    else if (it.kind === "arm") dist = 90;
    else if (it.kind === "star") dist = Math.max(0.012, it.d / K * 0.6);
    else if (it.type === "Galáxia satélite") dist = 60;
    else dist = Math.max(0.5, it.d / K * 0.5);
    const target = it.kind === "arm" ? [0, 0, 0] : it.pos;
    viewer.flyTo({ target, dist, pitch: it.kind === "arm" ? 1.3 : Math.max(0.25, viewer.cam.pitch * 0.7) }, 1.6);
  }
  update();
}

function lightNote(dLy) {
  const y = Math.round(2026 - dLy);
  if (dLy < 1) return "";
  let when;
  if (dLy > 12000) when = dLy > 100000 ? "muito antes de existirem seres humanos modernos fora da África" : "ainda na última era glacial";
  else when = y > 0 ? `por volta do ano ${y}` : `por volta de ${fmt.num(-y)} a.C.`;
  return `A luz que chega hoje saiu de lá há ${fmt.ly(dLy).replace("anos-luz", "anos")}, ${when}.`;
}

function renderPanel(it) {
  const rows = [];
  let kind = "", fact = "", note = "";
  if (it.kind === "sun") {
    kind = "Nossa estrela";
    rows.push(["Distância ao centro", fmt.ly(R0_LY), "≈ 8,2 quiloparsecs"]);
    rows.push(["Volta em torno do centro", "≈ 230 milhões de anos", "a uns 230 km/s"]);
    fact = "O Sol fica no Braço de Órion, uma ponte entre os braços de Sagitário e de Perseu, e está uns 65 anos-luz acima do plano da Galáxia.";
  } else if (it.kind === "gc") {
    kind = "Núcleo";
    rows.push(["Distância do Sol", fmt.ly(R0_LY), ""]);
    fact = "Escondido por poeira em luz visível, o centro só é visto em infravermelho, rádio e raios X. Lá está Sagitário A*.";
    note = lightNote(R0_LY);
  } else if (it.kind === "arm") {
    kind = "Braço espiral";
    rows.push(["Raio onde cruza a direção do Sol", fmt.ly(it.rSun * KPC), "a partir do centro"]);
    rows.push(["Inclinação (pitch)", `${fmt.num(it.pitch, 1)}°`, ""]);
    fact = "Os braços são ondas de densidade: estrelas e gás entram e saem deles, que se destacam pelas estrelas jovens e azuis.";
    note = "Traçado aproximado a partir de modelos publicados (como Reid et al. 2019). O formato exato dos braços ainda é pesquisado.";
  } else if (it.kind === "object") {
    kind = it.type;
    rows.push(["Distância do Sol", fmt.ly(it.d), ""]);
    rows.push(["Longitude galáctica", `${fmt.num(it.l, 1)}°`, `latitude ${fmt.num(it.b, 1)}°`]);
    fact = it.fact;
    note = lightNote(it.d);
  } else if (it.kind === "star") {
    kind = it.ic ? "Estrela da minha iniciação científica" : "Estrela";
    rows.push(["Distância do Sol", fmt.ly(it.d), ""]);
    rows.push(["Brilho aparente", `magnitude ${fmt.num(it.mag, 2)}`, it.mag < 6.5 ? "visível a olho nu" : "só com telescópio"]);
    if (it.spect) rows.push(["Tipo espectral", it.spect, it.ci != null ? `B−V = ${fmt.num(it.ci, 2)}` : ""]);
    rows.push(["Luminosidade", `${fmt.num(Math.pow(10, (4.83 - it.absmag) / 2.5), it.absmag > 4 ? 2 : 0)} × Sol`, "no visível"]);
    fact = IC_STARS[it.hd] || "";
    note = lightNote(it.d);
  }
  panel.querySelector(".panel-body").innerHTML = `
    <p class="kind">${kind}</p>
    <h2>${it.name || "Estrela sem nome"}</h2>
    <dl>${rows.map(([k, v, s]) => `<div><dt>${k}</dt><dd>${v}${s ? `<small>${s}</small>` : ""}</dd></div>`).join("")}</dl>
    ${fact ? `<p class="fact">${fact}</p>` : ""}
    ${note ? `<p class="note">${note}</p>` : ""}`;
}

// ------------------------------------------------------------------ rótulos e fades por escala
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function update() {
  const d = viewer.cam.dist;
  const distToSun = Math.hypot(...viewer.cam.target.map((v, i) => v - SUN[i]));
  const nearSun = distToSun < 4 ? d : d + distToSun;
  // longe: a Galáxia; perto do Sol: as estrelas do catálogo
  // de lado o disco acumula brilho demais; compensa pela inclinação da câmera
  galaxyLayer.alpha = smooth(0.4, 4, nearSun) * (0.32 + 0.68 * Math.abs(Math.sin(viewer.cam.pitch)));
  galaxyLayer.max = 6 + 42 * smooth(5, 60, nearSun);
  galaxyLayer.scale = (viewer.h / 2) / Math.tan(viewer.fov / 2);
  if (starLayer) starLayer.alpha = 1 - smooth(3, 14, nearSun);
  refLayer.alpha = smooth(5, 30, d);

  const labels = [];
  const far = nearSun > 6;
  labels.push({ id: "sun", text: "Sol", pos: SUN, cls: "sun", priority: 200, pick: true });
  if (far || distToSun > 4) {
    labels.push({ id: "gc", text: "Centro Galáctico", pos: [0, 0, 0], cls: "planet", priority: 150, pick: true });
    for (const arm of ARMS) {
      labels.push({ id: arm.id, text: arm.name.replace("Braço de ", "").replace("Braço ", ""), pos: galPoint(arm.labelR, armPhi(arm, arm.labelR)), cls: "arm", priority: 60, pick: true });
    }
  }
  for (const o of OBJECTS) {
    labels.push({ id: o.id, text: o.name.replace(/ \(M\d+\)/, ""), pos: o.pos, cls: "object", priority: o.type === "Galáxia satélite" ? 90 : 70, pick: true });
  }
  let shown = 0;
  for (const s of stars) {   // a lista já vem ordenada do mais brilhante para o mais fraco
    if (s.ic) { labels.push({ id: s.id, text: s.name, pos: s.pos, cls: "star ic", priority: 180, pick: true }); continue; }
    if (s.id === selected) { labels.push({ id: s.id, text: s.name || "HD " + s.hd, pos: s.pos, cls: "star", priority: 1000, pick: true }); continue; }
    if (!s.famous || nearSun > 3 || shown >= 45) continue;
    // estrelas com nome próprio aparecem quando a câmera está na escala delas
    if (s.d / K > nearSun * 1.6) continue;
    labels.push({ id: s.id, text: s.name, pos: s.pos, cls: "star", priority: 40 - s.mag, pick: true });
    shown++;
  }
  if (selected) {
    const l = labels.find((x) => x.id === selected);
    if (l) { l.priority = 1000; l.hidden = false; l.cls += " selected"; }
  }
  viewer.setLabels(labels);
  updateScaleBar();
}

// barra de escala: comprimento redondo próximo de 120 px no plano do alvo
const scalebar = document.getElementById("scalebar");
function updateScaleBar() {
  const pxPerUnit = (viewer.h / 2) / Math.tan(viewer.fov / 2) / viewer.cam.dist;
  const target = 120 / pxPerUnit * K; // anos-luz
  const nice = [1, 2, 5].flatMap((m) => [1, 10, 100, 1e3, 1e4, 1e5].map((e) => m * e)).sort((a, b) => a - b);
  const ly = nice.reduce((best, v) => (Math.abs(Math.log(v / target)) < Math.abs(Math.log(best / target)) ? v : best), 1);
  scalebar.querySelector("i").style.width = `${(ly / K) * pxPerUnit}px`;
  scalebar.querySelector("span").textContent = fmt.ly(ly);
}

// ------------------------------------------------------------------ navegação
const nav = document.getElementById("bodies");
const navItems = [["sun", "Sol"], ["gc", "Centro"], ["m42", "Órion"], ["m45", "Plêiades"], ["carina", "Carina"], ["m13", "Hércules"], ["lmc", "Nuvens de Magalhães"]];
for (const [id, text] of navItems) {
  const b = document.createElement("button");
  b.className = "nav-body"; b.dataset.id = id; b.textContent = text; b.setAttribute("aria-pressed", "false");
  b.addEventListener("click", () => select(id, true));
  nav.appendChild(b);
}
loadStars().then(() => {
  for (const s of stars.filter((x) => x.ic)) {
    const b = document.createElement("button");
    b.className = "nav-body ic"; b.dataset.id = s.id; b.textContent = s.name; b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => select(s.id, true));
    nav.appendChild(b);
  }
});

const views = {
  top: { target: [0, 0, 0], dist: FAR, pitch: 1.5, yaw: viewer.cam.yaw },
  side: { target: [0, 0, 0], dist: FAR * 0.9, pitch: 0.04 },
  tilted: { target: [0, 0, 0], dist: FAR, pitch: 1.05, yaw: -0.35 },
  local: { target: SUN, dist: 2.4, pitch: 0.55 },
  near: { target: SUN, dist: 0.06, pitch: 0.45 }
};
document.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => {
  select(null);
  viewer.flyTo(views[b.dataset.view], 1.8);
}));

window.__atlas = { viewer, select, update, views };
const params = new URLSearchParams(location.search);
if (params.get("vista") && views[params.get("vista")]) { Object.assign(viewer.cam, views[params.get("vista")]); viewer.cam.target = [...views[params.get("vista")].target]; }
update();
if (!params.has("parado")) viewer.start(update);
