// Efemérides em JavaScript (porte do módulo validado do AstralMood).
// Planetas: elementos keplerianos de E. M. Standish (JPL), válidos de 1800 a 2050
// (fora disso a precisão cai aos poucos). Lua: série principal de J. Meeus, cap. 47.
// Posições heliocêntricas na eclíptica e equinócio J2000, em UA.

const DEG = Math.PI / 180;
export const AU_KM = 149597870.7;

export function julianDay(date) {
  return date.getTime() / 86400000 + 2440587.5;
}
export function dateFromJD(jd) {
  return new Date((jd - 2440587.5) * 86400000);
}
export const centuries = (jd) => (jd - 2451545.0) / 36525;

// (a, e, I, L, varpi, Omega) e taxas por século
export const ELEMENTS = {
  mercury: [[0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593],
            [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081]],
  venus:   [[0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255],
            [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418]],
  earth:   [[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0.0],
            [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0.0]],
  mars:    [[1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891],
            [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]],
  jupiter: [[5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909],
            [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]],
  saturn:  [[9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448],
            [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]],
  uranus:  [[19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503],
            [-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589]],
  neptune: [[30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574],
            [0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664]],
  pluto:   [[39.48211675, 0.2488273, 17.14001206, 238.92903833, 224.06891629, 110.30393684],
            [-0.00031596, 0.0000517, 0.00004818, 145.20780515, -0.04062942, -0.01183482]]
};

export function solveKepler(Mdeg, e) {
  let M = ((Mdeg + 180) % 360 + 360) % 360 - 180;
  M *= DEG;
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 30; i++) {
    const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= dE;
    if (Math.abs(dE) < 1e-12) break;
  }
  return E;
}

/** Posição a partir de elementos (a, e, I, L, varpi, Omega) em graus/UA. */
export function positionFromElements([a, e, I, L, varpi, Om], out = [0, 0, 0]) {
  const w = (varpi - Om) * DEG, O = Om * DEG, inc = I * DEG;
  const E = solveKepler(L - varpi, e);
  const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(O), sO = Math.sin(O), cI = Math.cos(inc), sI = Math.sin(inc);
  out[0] = (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp;
  out[1] = (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp;
  out[2] = (sw * sI) * xp + (cw * sI) * yp;
  return out;
}

export function elementsAt(body, jd) {
  const T = centuries(jd);
  const [base, rate] = ELEMENTS[body];
  return base.map((b, i) => b + rate[i] * T);
}

export function heliocentric(body, jd, out) {
  return positionFromElements(elementsAt(body, jd), out);
}

/** Pontos da órbita (elipse osculadora) para desenhar. */
export function orbitPoints(body, jd, n = 256) {
  const el = elementsAt(body, jd);
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const L = el[4] + (360 * i) / n; // varia a anomalia média de 0 a 360
    pts.push(positionFromElements([el[0], el[1], el[2], L, el[4], el[5]]));
  }
  return pts;
}

// Lua (geocêntrica, eclíptica da data, Meeus cap. 47, termos principais)
const MOON = [
  [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314], [0, 0, 2, 0, 213618],
  [0, 1, 0, 0, -185116], [0, 0, 0, 2, -114332], [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066],
  [2, 0, 1, 0, 53322], [2, -1, 0, 0, 45758], [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720],
  [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528], [0, 0, 1, -2, 10980],
  [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034], [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888],
  [2, 1, 0, 0, -6766], [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036],
  [2, 0, 2, 0, 3994], [4, 0, 0, 0, 3861], [2, 0, -3, 0, 3665], [0, 1, -2, 0, -2689]
];

/** Longitude (equinócio da data) e latitude eclípticas geocêntricas da Lua (graus) e distância (km). */
export function moonGeocentric(jd) {
  const T = centuries(jd);
  const Lp = 218.3164477 + 481267.88123421 * T;
  const D = 297.8501921 + 445267.1114034 * T;
  const M = 357.5291092 + 35999.0502909 * T;
  const Mp = 134.9633964 + 477198.8675055 * T;
  const F = 93.272095 + 483202.0175233 * T;
  const E = 1 - 0.002516 * T;
  let s = 0;
  for (const [d, m, mp, f, c] of MOON) {
    s += c * Math.pow(E, Math.abs(m)) * Math.sin((d * D + m * M + mp * Mp + f * F) * DEG);
  }
  const lon = Lp + s / 1e6;
  const lat = 5.128 * Math.sin(F * DEG) + 0.2806 * Math.sin((Mp + F) * DEG) + 0.2777 * Math.sin((Mp - F) * DEG);
  const dist = 385000.56 - 20905.355 * Math.cos(Mp * DEG) - 3699.111 * Math.cos((2 * D - Mp) * DEG) - 2955.968 * Math.cos(2 * D * DEG);
  const L = ((lon % 360) + 360) % 360;
  // lonJ2000: mesma longitude referida ao equinócio J2000 (precessão geral ≈ 1,397° por século)
  return { lon: L, lonJ2000: (L - 1.3969713 * T + 360) % 360, lat, dist };
}

/** Converte (ascensão reta em horas, declinação em graus) para vetor unitário eclíptico J2000. */
export function equatorialToEcliptic(raHours, decDeg) {
  const ra = raHours * 15 * DEG, dec = decDeg * DEG, eps = 23.4392911 * DEG;
  const x = Math.cos(dec) * Math.cos(ra), y = Math.cos(dec) * Math.sin(ra), z = Math.sin(dec);
  return [x, Math.cos(eps) * y + Math.sin(eps) * z, -Math.sin(eps) * y + Math.cos(eps) * z];
}
