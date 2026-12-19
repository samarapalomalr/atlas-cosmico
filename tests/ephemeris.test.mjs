// Testes das efemérides: node tests/ephemeris.test.mjs
import assert from "node:assert/strict";
import { julianDay, heliocentric, moonGeocentric, solveKepler } from "../js/ephemeris.js";

const geoLon = (body, jd) => {
  const e = heliocentric("earth", jd), p = heliocentric(body, jd);
  return ((Math.atan2(p[1] - e[1], p[0] - e[0]) * 180) / Math.PI + 360) % 360;
};
const sunLon = (jd) => { const e = heliocentric("earth", jd); return ((Math.atan2(-e[1], -e[0]) * 180) / Math.PI + 360) % 360; };
const close = (a, b, tol, msg) => assert.ok(Math.abs(((a - b + 540) % 360) - 180) <= tol, `${msg}: ${a} vs ${b}`);

// Kepler: E − e·sen E = M
for (const e of [0, 0.2, 0.9]) {
  const E = solveKepler(57.3, e);
  assert.ok(Math.abs(E - e * Math.sin(E) - (57.3 * Math.PI) / 180) < 1e-10);
}

// Grande conjunção Júpiter–Saturno de 21/12/2020: ambos perto de 300,3° (Capricórnio/Aquário)
const jd2020 = julianDay(new Date(Date.UTC(2020, 11, 21, 18)));
close(geoLon("jupiter", jd2020), geoLon("saturn", jd2020), 0.2, "conjunção");
close(geoLon("jupiter", jd2020), 300.3, 0.5, "longitude da conjunção");

// Os planetas estão no referencial J2000; os exemplos de Meeus usam o equinócio
// da data. Em 1992 a diferença (precessão) é de +0,10°.
const prec = (jd) => -1.3969713 * (jd - 2451545) / 36525;

// Sol geocêntrico em 13/10/1992 0h TD (Meeus, ex. 25.a): 199,909° (equinócio da data)
close(sunLon(2448908.5), 199.909 + prec(2448908.5), 0.02, "Sol");

// Vênus em 20/12/1992 (Meeus, ex. 33.a): longitude geocêntrica aparente ≈ 313,08°
close(geoLon("venus", 2448976.5), 313.08 + prec(2448976.5), 0.1, "Vênus");

// Lua em 12/04/1992 0h TD (Meeus, ex. 47.a): λ = 133,1627° (sem nutação), β = −3,229°
const m = moonGeocentric(2448724.5);
close(m.lon, 133.1627, 0.02, "Lua (longitude)");
assert.ok(Math.abs(m.lat - -3.229) < 0.15, "Lua (latitude)");
assert.ok(Math.abs(m.dist - 368409.7) < 1500, "Lua (distância)");

// Equinócio de março de 2024 (20/03 03:06 UTC): Sol em 0°
const eq = julianDay(new Date(Date.UTC(2024, 2, 20, 3, 6)));
close(sunLon(eq), 0 + prec(eq), 0.02, "equinócio");

// conversão da Lua para J2000
close(moonGeocentric(2448724.5).lonJ2000, 133.1627 + prec(2448724.5), 0.02, "Lua J2000");


// Marte em 01/01/2026 0h TDB comparado ao JPL Horizons (heliocêntrico, eclíptica J2000)
{
  const p = heliocentric("mars", 2461041.5), ref = [0.3405796769, -1.387002016, -0.03741722679];
  const err = Math.hypot(...p.map((v, i) => v - ref[i]));
  assert.ok(err < 0.002, `Marte difere ${err} UA do Horizons`);
  console.log(`Marte vs JPL Horizons: diferença de ${(err * 149597870.7).toFixed(0)} km`);
}

console.log("efemérides: todos os testes passaram");
