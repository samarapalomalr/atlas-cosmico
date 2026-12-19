import { Viewer, bvToRgb } from "./engine.js";
import { julianDay, dateFromJD, heliocentric, orbitPoints, moonGeocentric, positionFromElements, AU_KM } from "./ephemeris.js";
import { SUN, PLANETS, MOONS, POLES, PROBES, PROBES_EPOCH_JD, BELTS } from "./solar-data.js";
import { equatorialToEcliptic } from "./ephemeris.js";
import { setupSheet, fmt, loadStars, hashRandom } from "./ui.js";

const DEG = Math.PI / 180;
const LIGHT_KM_S = 299792.458;

// ------------------------------------------------------------------ estado
const state = {
  jd: julianDay(new Date()),
  speed: 1,          // dias por segundo
  playing: false,
  scale: "visual",   // "visual" ou "real"
  selected: null,
  layers: { orbits: true, moons: true, probes: true, belts: true, labels: true }
};

const canvas = document.getElementById("view");
const viewer = new Viewer(canvas, document.getElementById("labels"), { minDist: 2e-6, maxDist: 4000 });
const narrow = innerWidth / innerHeight < 0.8; // celular em pé: afasta a câmera para caber
const OVERVIEW = narrow ? 30 : 16;
viewer.cam = { target: [0, 0, 0], yaw: 0.9, pitch: 0.62, dist: OVERVIEW };

// eclíptica (x, y, z) → cena (x, z, −y): plano da eclíptica na horizontal, norte para cima
const toScene = (p) => [p[0], p[2], -p[1]];

// ------------------------------------------------------------------ escalas
const EARTH_R = 6371;
const scaleFns = {
  real: {
    dist: (r) => r,
    radius: (km) => km / AU_KM,
    moonOffset: (aKm) => aKm / AU_KM,
    minPx: 2.5
  },
  visual: {
    // distâncias comprimidas (raiz quadrada) e corpos ampliados, para caber tudo
    dist: (r) => Math.sqrt(r),
    radius: (km, isSun) => (isSun ? 0.17 : 0.03 * Math.pow(km / EARTH_R, 0.45)),
    moonOffset: (aKm, parentKm) => scaleFns.visual.radius(parentKm) * (1.4 + 0.45 * Math.sqrt(aKm / parentKm)),
    minPx: 3
  }
};
const S = () => scaleFns[state.scale];

/** Aplica a escala a uma posição heliocêntrica (UA) mantendo a direção. */
function scalePos(p) {
  const r = Math.hypot(p[0], p[1], p[2]);
  if (r === 0) return [0, 0, 0];
  const k = S().dist(r) / r;
  return [p[0] * k, p[1] * k, p[2] * k];
}

// ------------------------------------------------------------------ céu de fundo
loadStars().then((stars) => {
  const n = stars.length;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 4), size = new Float32Array(n);
  // estrelas: direções em coordenadas galácticas → equatoriais → eclípticas
  stars.forEach((s, i) => {
    const d = galToEcliptic(s.l, s.b);
    pos.set(toScene(d), i * 3);
    const c = bvToRgb(s.ci);
    const a = Math.min(1, Math.pow(10, -0.4 * (s.mag - 1.5)) * 1.4 + 0.12);
    col.set([c[0], c[1], c[2], a], i * 4);
    size[i] = Math.max(1.4, 5.2 - s.mag * 0.62);
  });
  viewer.addPoints({ positions: pos, colors: col, sizes: size, mode: "sky", order: -1, min: 1, max: 8 });
});

function galToEcliptic(l, b) {
  // inversa (transposta) da matriz equatorial → galáctica, depois obliquidade
  const x = Math.cos(b * DEG) * Math.cos(l * DEG), y = Math.cos(b * DEG) * Math.sin(l * DEG), z = Math.sin(b * DEG);
  const T = [[-0.0548755604, -0.8734370902, -0.4838350155], [0.4941094279, -0.4448296300, 0.7469822445], [-0.8676661490, -0.1980763734, 0.4559837762]];
  const ex = T[0][0] * x + T[1][0] * y + T[2][0] * z;
  const ey = T[0][1] * x + T[1][1] * y + T[2][1] * z;
  const ez = T[0][2] * x + T[1][2] * y + T[2][2] * z;
  const eps = 23.4392911 * DEG;
  return [ex, Math.cos(eps) * ey + Math.sin(eps) * ez, -Math.sin(eps) * ey + Math.cos(eps) * ez];
}

// ------------------------------------------------------------------ órbitas
let orbitLayer = null, orbitJD = null, orbitScale = null;
function buildOrbits() {
  const pos = [], col = [];
  for (const p of PLANETS) {
    const pts = orbitPoints(p.id, state.jd, 360).map((q) => toScene(scalePos(q)));
    const c = p.dwarf ? [0.55, 0.5, 0.5, 0.35] : [0.45, 0.55, 0.75, 0.42];
    for (let i = 0; i < pts.length - 1; i++) {
      pos.push(...pts[i], ...pts[i + 1]);
      col.push(...c, ...c);
    }
  }
  const P = new Float32Array(pos), C = new Float32Array(col);
  if (!orbitLayer) orbitLayer = viewer.addLines({ positions: P, colors: C, order: 1, depth: false });
  else orbitLayer.update(P, C);
  orbitJD = state.jd; orbitScale = state.scale;
}

// ------------------------------------------------------------------ cinturões
const beltParticles = [];
for (const [key, b] of Object.entries(BELTS)) {
  const rnd = hashRandom(key);
  for (let i = 0; i < b.n; i++) {
    const a = b.aMin + (b.aMax - b.aMin) * Math.pow(rnd(), 0.9);
    beltParticles.push({
      key, a, e: rnd() * b.ecc, i: (rnd() + rnd() - 1) * b.inc,
      L0: rnd() * 360, varpi: rnd() * 360, Om: rnd() * 360,
      n: 0.9856076686 / Math.pow(a, 1.5), // graus por dia (3ª lei de Kepler)
      color: b.color, shade: 0.55 + rnd() * 0.45
    });
  }
}
const beltPos = new Float32Array(beltParticles.length * 3);
const beltCol = new Float32Array(beltParticles.length * 4);
const beltSize = new Float32Array(beltParticles.length);
beltParticles.forEach((p, k) => {
  beltCol.set([...p.color.map((c) => c * p.shade), 0.55], k * 4);
  beltSize[k] = 1.6;
});
const beltLayer = viewer.addPoints({ positions: beltPos, colors: beltCol, sizes: beltSize, order: 2, min: 1, max: 3 });
let beltJD = null, beltScale = null;
function updateBelts() {
  const tmp = [0, 0, 0];
  const dt = state.jd - 2451545.0;
  beltParticles.forEach((p, k) => {
    positionFromElements([p.a, p.e, p.i, p.L0 + p.n * dt, p.varpi, p.Om], tmp);
    beltPos.set(toScene(scalePos(tmp)), k * 3);
  });
  beltLayer.update(beltPos);
  beltJD = state.jd; beltScale = state.scale;
}

// ------------------------------------------------------------------ sondas
// Depois do último sobrevoo, a sonda só sente a gravidade do Sol: integramos essa
// trajetória (Runge-Kutta 4, passo de 10 dias) para trás e para frente a partir do
// vetor do JPL Horizons, e interpolamos.
const GM_SUN = 2.959122082855911e-4; // UA³/dia²
const STEP = 10;
for (const pr of PROBES) {
  const accel = (r) => { const d = Math.hypot(...r); const k = -GM_SUN / (d * d * d); return r.map((v) => v * k); };
  const integrate = (dir, until) => {
    let r = [...pr.r], v = [...pr.v];
    const out = [];
    for (let t = 0; t <= until; t += STEP) {
      out.push(r);
      const h = dir * STEP;
      const a1 = accel(r);
      const r2 = r.map((x, i) => x + v[i] * h / 2), v2 = v.map((x, i) => x + a1[i] * h / 2), a2 = accel(r2);
      const r3 = r.map((x, i) => x + v2[i] * h / 2), v3 = v.map((x, i) => x + a2[i] * h / 2), a3 = accel(r3);
      const r4 = r.map((x, i) => x + v3[i] * h), v4 = v.map((x, i) => x + a3[i] * h), a4 = accel(r4);
      r = r.map((x, i) => x + (h / 6) * (v[i] + 2 * v2[i] + 2 * v3[i] + v4[i]));
      v = v.map((x, i) => x + (h / 6) * (a1[i] + 2 * a2[i] + 2 * a3[i] + a4[i]));
    }
    return out;
  };
  const back = integrate(-1, PROBES_EPOCH_JD - julianDay(new Date(Date.UTC(pr.from, 0, 1))) + STEP);
  const fwd = integrate(1, 365.25 * 200);
  pr.track = { start: PROBES_EPOCH_JD - (back.length - 1) * STEP, pts: [...back.reverse(), ...fwd.slice(1)] };
  pr.at = (jd) => {
    const T = pr.track, f = (jd - T.start) / STEP;
    const i = Math.max(0, Math.min(T.pts.length - 2, Math.floor(f))), k = Math.min(1, Math.max(0, f - i));
    return T.pts[i].map((v, j) => v + (T.pts[i + 1][j] - v) * k);
  };
  pr.velAt = (jd) => { const a = pr.at(jd - 5), b = pr.at(jd + 5); return a.map((v, i) => (b[i] - v) / 10); };
}

// ------------------------------------------------------------------ trilhas das sondas
const probeTrail = viewer.addLines({ positions: new Float32Array(6), colors: new Float32Array(8), order: 3, depth: false });

// órbitas das luas (desenhadas em torno do planeta, relativas ao alvo da câmera)
const moonOrbitLayer = viewer.addLines({ positions: new Float32Array(6), colors: new Float32Array(8), order: 3, depth: false, local: true });

// anéis de Saturno como um disco de partículas (raio 1,24 a 2,27 raios do planeta)
const RING_N = 9000;
const ringRand = hashRandom("rings");
// amostragem regular (com pequeno desvio) para o disco sair liso, não granulado
const ringSamples = Array.from({ length: RING_N }, (_, k) => {
  const ri = k % 45, ti = Math.floor(k / 45);
  let r = 1.24 + (ri + ringRand() * 0.8) / 45 * 1.03;
  const cassini = r > 1.95 && r < 2.03;
  return { r, t: ((ti + ringRand()) / (RING_N / 45)) * Math.PI * 2, s: cassini ? 0.08 : 0.7 + 0.3 * Math.sin(r * 23) };
});
const ringPos = new Float32Array(RING_N * 3), ringCol = new Float32Array(RING_N * 4), ringSize = new Float32Array(RING_N);
ringSamples.forEach((q, i) => { ringCol.set([0.86 * q.s, 0.78 * q.s, 0.62 * q.s, 0.06], i * 4); ringSize[i] = 1.6; });
const ringLayer = viewer.addPoints({ positions: ringPos, colors: ringCol, sizes: ringSize, order: 6, min: 0.8, max: 60, depth: true, mode: "world" });

// ------------------------------------------------------------------ cálculo das posições
function computeScene() {
  const jd = state.jd;
  const sc = S();
  const helio = {};       // posição heliocêntrica real (UA, eclíptica)
  const scene = {};       // posição na cena (escala atual)
  const radius = {};      // raio na cena
  for (const p of PLANETS) {
    helio[p.id] = heliocentric(p.id, jd);
    scene[p.id] = toScene(scalePos(helio[p.id]));
    radius[p.id] = sc.radius(p.radius);
  }
  helio.sun = [0, 0, 0]; scene.sun = [0, 0, 0]; radius.sun = sc.radius(SUN.radius, true);

  // luas
  const parentR = Object.fromEntries(PLANETS.map((p) => [p.id, p.radius]));
  const moonDir = (m, t) => {
    if (m.id === "moon") {
      const g = moonGeocentric(t);
      const lon = g.lonJ2000 * DEG, lat = g.lat * DEG;
      return [[Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)], g.dist];
    }
    const ang = (360 * (t - 2451545.0) / m.period + hashRandom(m.id)() * 360) * DEG;
    const [u, w] = equatorBasis(m.parent);
    return [u.map((v, i) => Math.cos(ang) * v + Math.sin(ang) * w[i]), m.a];
  };
  for (const m of MOONS) {
    const [dir, km] = moonDir(m, jd);
    if (m.id === "moon") m.liveDist = km;
    // segundo eixo do plano da órbita: direção um quarto de volta depois
    const q = moonDir(m, jd + Math.abs(m.period) / 4)[0];
    const dot = q[0] * dir[0] + q[1] * dir[1] + q[2] * dir[2];
    m.e2 = toScene(normalize(q.map((v, i) => v - dot * dir[i])));
    const realKm = m.id === "moon" ? m.liveDist : m.a;
    const off = sc.moonOffset(realKm, parentR[m.parent]);
    helio[m.id] = helio[m.parent].map((v, i) => v + dir[i] * realKm / AU_KM);
    const d = toScene(dir);
    scene[m.id] = scene[m.parent].map((v, i) => v + d[i] * off);
    radius[m.id] = state.scale === "visual" ? sc.radius(m.radius) * 0.8 : sc.radius(m.radius);
    m.sceneOffset = off; m.dir = d;
  }

  // sondas: trajetória integrada a partir do vetor do JPL Horizons
  const year = dateFromJD(jd).getUTCFullYear();
  for (const pr of PROBES) {
    helio[pr.id] = pr.at(jd);
    scene[pr.id] = toScene(scalePos(helio[pr.id]));
    pr.visible = year >= pr.from && state.layers.probes;
  }
  return { helio, scene, radius };
}

// ------------------------------------------------------------------ objetos clicáveis
const catalog = {
  sun: { ...SUN, kind: "star" },
  ...Object.fromEntries(PLANETS.map((p) => [p.id, { ...p, kind: p.dwarf ? "dwarf" : "planet" }])),
  ...Object.fromEntries(MOONS.map((m) => [m.id, { ...m, kind: "moon" }])),
  ...Object.fromEntries(PROBES.map((p) => [p.id, { ...p, kind: "probe" }])),
  asteroid: { ...BELTS.asteroid, id: "asteroid", kind: "belt" },
  kuiper: { ...BELTS.kuiper, id: "kuiper", kind: "belt" }
};

let frame = null;

function update() {
  frame = computeScene();
  const { scene, radius } = frame;
  if (orbitJD === null || Math.abs(state.jd - orbitJD) > 3650 || orbitScale !== state.scale) buildOrbits();
  if (state.layers.belts && (beltJD === null || Math.abs(state.jd - beltJD) > 0.5 || beltScale !== state.scale)) updateBelts();
  orbitLayer.visible = state.layers.orbits;
  beltLayer.visible = state.layers.belts;

  // corpos
  const sc = S();
  const bodies = [{ pos: scene.sun, radius: radius.sun, color: SUN.color, emissive: true, minPx: 5, halo: 3.2 }];
  for (const p of PLANETS) bodies.push({ pos: scene[p.id], radius: radius[p.id], color: p.color, minPx: sc.minPx });
  if (state.layers.moons) for (const m of MOONS) bodies.push({ pos: scene[m.id], radius: radius[m.id], color: m.color, minPx: 1.6 });
  for (const pr of PROBES) if (pr.visible) bodies.push({ pos: scene[pr.id], radius: 1e-12, color: pr.active ? [0.55, 0.9, 1.0] : [0.6, 0.62, 0.68], emissive: true, minPx: 2.2, halo: 1.6 });
  viewer.setBodies(bodies);

  // anéis de Saturno, no plano do equador do planeta (inclinação de 26,7°)
  const sat = scene.saturn, Rs = radius.saturn;
  const [ue, we] = equatorBasis("saturn");
  const u = toScene(ue), w = toScene(we);
  ringSamples.forEach((q, i) => {
    const c = Math.cos(q.t) * q.r * Rs, s = Math.sin(q.t) * q.r * Rs;
    ringPos.set([sat[0] + u[0] * c + w[0] * s, sat[1] + u[1] * c + w[1] * s, sat[2] + u[2] * c + w[2] * s], i * 3);
  });
  // cada partícula cobre um pedaço do anel; somadas, formam um disco contínuo
  ringSize.fill(Rs * 0.075);
  ringLayer.scale = (viewer.h / 2) / Math.tan(viewer.fov / 2);
  ringLayer.update(ringPos, null, ringSize);
  // os anéis só aparecem quando Saturno ocupa mais que alguns pixels
  const satPx = pixelRadius(sat, Rs);
  ringLayer.visible = satPx > 4;
  ringLayer.alpha = Math.min(1, (satPx - 4) / 20);

  // trilhas das sondas: do último sobrevoo até a posição atual
  const tp = [], tc = [];
  for (const pr of PROBES) {
    if (!pr.visible) continue;
    const startJD = julianDay(new Date(Date.UTC(pr.from, 0, 1)));
    const steps = 24;
    for (let k = 0; k < steps; k++) {
      const a = pr.at(startJD + (state.jd - startJD) * k / steps);
      const b = pr.at(startJD + (state.jd - startJD) * (k + 1) / steps);
      tp.push(...toScene(scalePos(a)), ...toScene(scalePos(b)));
      const al = 0.08 + 0.5 * (k / steps);
      tc.push(0.5, 0.85, 1.0, al, 0.5, 0.85, 1.0, al);
    }
  }
  probeTrail.update(new Float32Array(tp.length ? tp : [0, 0, 0, 0, 0, 0]), new Float32Array(tc.length ? tc : [0, 0, 0, 0, 0, 0, 0, 0]));

  // luz
  viewer.light = scene.sun;
  updateLabels();
  updatePanel();
}

const basisCache = {};
/** Dois eixos no plano do equador do planeta (em coordenadas eclípticas). */
function equatorBasis(planet) {
  if (!basisCache[planet]) {
    const [ra, dec] = POLES[planet] || [270, 66.56]; // sem dado: polo da eclíptica
    const pole = equatorialToEcliptic(ra / 15, dec);
    const u = normalize(cross([0, 0, 1], pole).some((v) => Math.abs(v) > 1e-6) ? cross([0, 0, 1], pole) : [1, 0, 0]);
    basisCache[planet] = [u, normalize(cross(pole, u)), pole];
  }
  return basisCache[planet];
}

function fromLonLat(lon, lat) {
  return [Math.cos(lat * DEG) * Math.cos(lon * DEG), Math.cos(lat * DEG) * Math.sin(lon * DEG), Math.sin(lat * DEG)];
}
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function normalize(a) { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }
function pixelRadius(pos, r) {
  if (!viewer.eyePos) return 0;
  const d = Math.hypot(pos[0] - viewer.eyePos[0], pos[1] - viewer.eyePos[1], pos[2] - viewer.eyePos[2]);
  return (r / d) * (viewer.h / 2) / Math.tan(viewer.fov / 2);
}

// órbitas das luas: recalculadas a cada quadro, relativas ao alvo da câmera
viewer.beforeDraw = () => {
  if (!frame || !state.layers.moons || !state.layers.orbits) { moonOrbitLayer.visible = false; return; }
  moonOrbitLayer.visible = true;
  const t = viewer.cam.target, pos = [], col = [];
  for (const m of MOONS) {
    const c = frame.scene[m.parent];
    // só desenha as órbitas das luas quando o planeta está perto o bastante
    const px = pixelRadius(c, m.sceneOffset);
    if (px < 40) continue;
    const al = Math.min(0.3, (px - 40) / 120);
    const e1 = m.dir, e2 = m.e2;
    for (let k = 0; k < 96; k++) {
      const a0 = (k / 96) * Math.PI * 2, a1 = ((k + 1) / 96) * Math.PI * 2;
      for (const a of [a0, a1]) {
        const x = Math.cos(a), y = Math.sin(a);
        pos.push(c[0] + (e1[0] * x + e2[0] * y) * m.sceneOffset - t[0],
          c[1] + (e1[1] * x + e2[1] * y) * m.sceneOffset - t[1],
          c[2] + (e1[2] * x + e2[2] * y) * m.sceneOffset - t[2]);
        col.push(0.6, 0.7, 0.85, al);
      }
    }
  }
  if (!pos.length) { moonOrbitLayer.visible = false; return; }
  moonOrbitLayer.update(new Float32Array(pos), new Float32Array(col));
};

// ------------------------------------------------------------------ rótulos
function updateLabels() {
  const { scene, radius } = frame;
  const labels = [];
  if (!state.layers.labels) { viewer.setLabels(labels.concat(pickOnly())); return; }
  labels.push({ id: "sun", text: "Sol", pos: scene.sun, radius: radius.sun, cls: "sun", priority: 100, pick: true });
  for (const p of PLANETS) labels.push({ id: p.id, text: p.name, pos: scene[p.id], radius: radius[p.id], cls: p.dwarf ? "dwarf" : "planet", priority: p.id === "earth" ? 95 : p.dwarf ? 40 : 80 - PLANETS.indexOf(p), pick: true });
  if (state.layers.moons) {
    for (const m of MOONS) {
      const px = pixelRadius(scene[m.parent], m.sceneOffset);
      labels.push({ id: m.id, text: m.name, pos: scene[m.id], radius: radius[m.id], cls: "moon", priority: 20, pick: px > 14, hidden: px < 14 });
    }
  }
  for (const pr of PROBES) if (pr.visible) labels.push({ id: pr.id, text: pr.name, pos: scene[pr.id], cls: "probe", priority: 30, pick: true });
  if (state.layers.belts) {
    const ab = toScene(scalePos([0, -2.75, 0.35])), kb = toScene(scalePos([-28, 30, 3]));
    labels.push({ id: "asteroid", text: "Cinturão de asteroides", pos: ab, cls: "belt", priority: 10, pick: true });
    labels.push({ id: "kuiper", text: "Cinturão de Kuiper", pos: kb, cls: "belt", priority: 10, pick: true });
  }
  if (state.selected) {
    const l = labels.find((x) => x.id === state.selected);
    if (l) { l.priority = 1000; l.hidden = false; l.cls += " selected"; }
  }
  viewer.setLabels(labels);
}
function pickOnly() {
  return PLANETS.map((p) => ({ id: p.id, text: "", pos: frame.scene[p.id], pick: true, hidden: true }));
}

// ------------------------------------------------------------------ seleção e painel
const panel = document.getElementById("panel");
const sheet = setupSheet(panel, () => select(null));

viewer.onPick = (l) => { if (l) select(l.id, true); };

function select(id, fly = false) {
  state.selected = id;
  document.querySelectorAll(".nav-body").forEach((b) => b.setAttribute("aria-pressed", b.dataset.id === id ? "true" : "false"));
  if (!id) { viewer.follow(null); sheet.close(); return; }
  sheet.open();
  if (fly) focusOn(id);
  update();
}

function focusOn(id) {
  const item = catalog[id];
  if (item.kind === "belt") {
    viewer.follow(null);
    const r = S().dist(item.id === "kuiper" ? 40 : 2.7);
    viewer.flyTo({ target: [0, 0, 0], dist: r * 2.6, pitch: 0.75 });
    return;
  }
  const get = () => frame && frame.scene[id];
  const r = frame.radius[id] ?? 0;
  let dist;
  if (id === "sun") dist = state.scale === "real" ? 0.05 : 1.6;
  else if (item.kind === "probe") dist = state.scale === "real" ? 25 : 2.5;
  else if (item.kind === "moon") dist = Math.max(r * 14, 1e-5);
  else {
    // enquadra o planeta e as luas principais dele
    const moons = MOONS.filter((m) => m.parent === id);
    const span = moons.length ? Math.max(...moons.map((m) => m.sceneOffset)) : 0;
    dist = Math.max(r * 9, span * (moons.length > 2 ? 2.6 : 3.2));
  }
  viewer.flyTo({ target: get(), dist });
  viewer.follow(get);
}

function updatePanel() {
  const id = state.selected;
  if (!id) return;
  const item = catalog[id];
  const { helio } = frame;
  const kindName = { star: "Estrela", planet: "Planeta", dwarf: "Planeta anão", moon: "Lua", probe: "Sonda", belt: "Região" }[item.kind];
  const rows = [];
  const earth = helio.earth;
  if (item.kind !== "belt" && helio[id]) {
    const r = Math.hypot(...helio[id]);
    const dE = Math.hypot(...helio[id].map((v, i) => v - earth[i]));
    if (id !== "sun") rows.push(["Distância do Sol", `${fmt.au(r)} UA`, `${fmt.km(r * AU_KM)}`]);
    if (id !== "earth" && item.kind !== "moon") rows.push(["Distância da Terra", `${fmt.au(dE)} UA`, `luz leva ${fmt.lightTime(dE * AU_KM / LIGHT_KM_S)}`]);
  }
  if (item.kind === "moon") {
    const parent = catalog[item.parent];
    const km = id === "moon" ? item.liveDist ?? MOONS[0].liveDist : item.a;
    rows.push([`Distância de ${parent.name.replace("Terra", "a Terra")}`, fmt.km(id === "moon" ? MOONS[0].liveDist : km), id === "moon" ? "valor desta data" : "distância média"]);
    rows.push(["Volta completa", fmt.days(Math.abs(item.period)), item.period < 0 ? "em sentido retrógrado" : ""]);
  }
  if (item.kind === "planet" || item.kind === "dwarf") {
    rows.push(["Ano", fmt.days(item.period), "uma volta no Sol"]);
    rows.push(["Dia", item.day, ""]);
    rows.push(["Luas conhecidas", String(item.moons), ""]);
  }
  if (item.radius && item.kind !== "belt" && item.kind !== "probe") rows.push(["Raio", fmt.km(item.radius), item.kind === "star" ? "109 vezes a Terra" : `${fmt.num(item.radius / EARTH_R, 2)} × Terra`]);
  if (item.kind === "probe") {
    const v = Math.hypot(...PROBES.find((p) => p.id === id).velAt(state.jd)) * AU_KM / 86400;
    rows.push(["Velocidade em relação ao Sol", `${fmt.num(v, 1)} km/s`, `${fmt.num(v * 3600 / 1e3, 1)} mil km/h`]);
    rows.push(["Situação", item.active ? "em operação" : "sem contato", `mostrada a partir de ${item.from}`]);
  }
  if (item.kind === "belt") rows.push(["Faixa", `${item.aMin} a ${item.aMax} UA`, "do Sol"]);

  const note = {
    moon: id === "moon" ? "Posição calculada para a data (teoria de Meeus)." : "Distância e período reais; a posição na órbita é ilustrativa.",
    probe: "Trajetória calculada a partir do vetor de estado do JPL Horizons (1/1/2026), só com a gravidade do Sol.",
    belt: "Partículas representativas: a forma da região é real, cada ponto não é um asteroide específico.",
    planet: "Posição calculada para a data com os elementos orbitais do JPL.",
    dwarf: "Posição calculada para a data com os elementos orbitais do JPL.",
    star: ""
  }[item.kind];

  panel.querySelector(".panel-body").innerHTML = `
    <p class="kind">${kindName}</p>
    <h2>${item.name}</h2>
    <dl>${rows.map(([k, v, s]) => `<div><dt>${k}</dt><dd>${v}${s ? `<small>${s}</small>` : ""}</dd></div>`).join("")}</dl>
    <p class="fact">${item.fact}</p>
    ${note ? `<p class="note">${note}</p>` : ""}`;
}

// ------------------------------------------------------------------ navegação rápida
const nav = document.getElementById("bodies");
for (const id of ["sun", ...PLANETS.map((p) => p.id), "voyager1", "asteroid", "kuiper"]) {
  const b = document.createElement("button");
  b.className = "nav-body";
  b.dataset.id = id;
  b.textContent = catalog[id].name.replace("Cinturão de asteroides", "Asteroides").replace("Cinturão de Kuiper", "Kuiper");
  b.setAttribute("aria-pressed", "false");
  b.addEventListener("click", () => select(id, true));
  nav.appendChild(b);
}

// ------------------------------------------------------------------ tempo
const dateInput = document.getElementById("date");
const playBtn = document.getElementById("play");
const speedSel = document.getElementById("speed");
const dateLabel = document.getElementById("date-label");
const warn = document.getElementById("warn");

function syncTimeUI() {
  const d = dateFromJD(state.jd);
  const iso = d.toISOString().slice(0, 10);
  if (document.activeElement !== dateInput) dateInput.value = iso;
  dateLabel.textContent = d.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const y = d.getUTCFullYear();
  warn.hidden = y >= 1800 && y <= 2050;
  playBtn.textContent = state.playing ? "Pausar" : "Animar";
  playBtn.setAttribute("aria-pressed", state.playing ? "true" : "false");
}
dateInput.addEventListener("change", () => {
  const [y, m, d] = dateInput.value.split("-").map(Number);
  if (!y) return;
  state.jd = julianDay(new Date(Date.UTC(y, m - 1, d, 12)));
  syncTimeUI(); update();
});
playBtn.addEventListener("click", () => { state.playing = !state.playing; syncTimeUI(); });
speedSel.addEventListener("change", () => { state.speed = Number(speedSel.value); });
document.getElementById("today").addEventListener("click", () => { state.jd = julianDay(new Date()); state.playing = false; syncTimeUI(); update(); });

// ------------------------------------------------------------------ escala e camadas
document.querySelectorAll("[name=scale]").forEach((r) => r.addEventListener("change", () => {
  state.scale = document.querySelector("[name=scale]:checked").value;
  document.getElementById("scale-note").textContent = state.scale === "real"
    ? "Distâncias e tamanhos verdadeiros. Para não sumirem, os corpos ganham um tamanho mínimo na tela."
    : "Distâncias comprimidas e planetas ampliados, para caber tudo na tela. As direções são as reais.";
  update();
  if (state.selected) focusOn(state.selected);
  else viewer.flyTo({ target: [0, 0, 0], dist: state.scale === "real" ? 90 * OVERVIEW / 16 : OVERVIEW });
}));
document.querySelectorAll("[data-layer]").forEach((c) => c.addEventListener("change", () => {
  state.layers[c.dataset.layer] = c.checked; update();
}));
document.getElementById("overview").addEventListener("click", () => {
  select(null);
  viewer.flyTo({ target: [0, 0, 0], dist: state.scale === "real" ? 90 * OVERVIEW / 16 : OVERVIEW, pitch: 0.62 });
});

// ------------------------------------------------------------------ laço
let last = performance.now();
syncTimeUI();
update();
const params = new URLSearchParams(location.search);
if (params.get("foco")) select(params.get("foco"), true);
if (params.get("escala") === "real") { document.querySelector("[name=scale][value=real]").click(); }

window.__atlas = { state, viewer, update, select };
if (!params.has("parado")) viewer.start((t) => {
  const dt = Math.min(0.1, (t - last) / 1000);
  last = t;
  if (state.playing) {
    state.jd += state.speed * dt;
    syncTimeUI();
  }
  update();
});
