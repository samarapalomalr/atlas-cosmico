// Dados físicos do Sistema Solar (NASA Planetary Fact Sheet) e textos curtos.
// Raios em km, períodos orbitais em dias, distâncias de luas em km.

export const SUN = {
  id: "sun", name: "Sol", radius: 695700, color: [1.0, 0.78, 0.42],
  fact: "Concentra 99,86% de toda a massa do Sistema Solar. A luz leva cerca de 8 min 20 s para chegar à Terra."
};

export const PLANETS = [
  { id: "mercury", name: "Mercúrio", radius: 2439.7, period: 87.97, day: "58,6 dias", color: [0.66, 0.62, 0.58],
    moons: 0, fact: "O dia solar dura dois anos mercurianos: o planeta gira três vezes a cada duas voltas ao redor do Sol." },
  { id: "venus", name: "Vênus", radius: 6051.8, period: 224.70, day: "243 dias (retrógrado)", color: [0.93, 0.84, 0.64],
    moons: 0, fact: "É o planeta mais quente, cerca de 465 °C na superfície, por causa do efeito estufa da atmosfera de CO₂." },
  { id: "earth", name: "Terra", radius: 6371.0, period: 365.256, day: "23 h 56 min", color: [0.36, 0.56, 0.92],
    moons: 1, fact: "Único lugar conhecido com vida. Daqui, a órbita inteira que você vê leva um ano para ser percorrida." },
  { id: "mars", name: "Marte", radius: 3389.5, period: 686.98, day: "24 h 37 min", color: [0.86, 0.45, 0.30],
    moons: 2, fact: "Tem o Olympus Mons, vulcão com cerca de 22 km de altura, quase três vezes o Everest." },
  { id: "jupiter", name: "Júpiter", radius: 69911, period: 4332.59, day: "9 h 56 min", color: [0.85, 0.74, 0.60],
    moons: 95, fact: "Tem mais que o dobro da massa de todos os outros planetas somados. A Grande Mancha Vermelha é uma tempestade maior que a Terra." },
  { id: "saturn", name: "Saturno", radius: 58232, period: 10759.22, day: "10 h 34 min", color: [0.92, 0.83, 0.62],
    moons: 146, fact: "Os anéis têm até 280 mil km de diâmetro, mas em geral só dezenas de metros de espessura." },
  { id: "uranus", name: "Urano", radius: 25362, period: 30688.5, day: "17 h 14 min (retrógrado)", color: [0.62, 0.86, 0.90],
    moons: 28, fact: "Gira deitado: o eixo é inclinado 98°, então cada polo passa 42 anos de dia e 42 de noite." },
  { id: "neptune", name: "Netuno", radius: 24622, period: 60182, day: "16 h 6 min", color: [0.36, 0.52, 0.96],
    moons: 16, fact: "Foi encontrado pela matemática antes do telescópio: Le Verrier previu sua posição em 1846." },
  { id: "pluto", name: "Plutão", radius: 1188.3, period: 90560, day: "6,4 dias (retrógrado)", color: [0.80, 0.70, 0.60],
    moons: 5, dwarf: true, fact: "Planeta anão desde 2006. A New Horizons revelou em 2015 uma planície de gelo de nitrogênio em forma de coração." }
];

// Luas principais. Distância e período são reais; a fase orbital de cada lua
// (exceto a da Terra, calculada pela teoria de Meeus) é ilustrativa.
// Polo norte de rotação (IAU, ascensão reta e declinação em graus): as luas
// regulares e os anéis ficam no plano do equador do planeta.
export const POLES = {
  mars: [317.68, 52.89], jupiter: [268.06, 64.50], saturn: [40.59, 83.54],
  uranus: [257.31, -15.18], neptune: [299.36, 43.46], pluto: [132.99, -6.16]
};

export const MOONS = [
  { id: "moon", name: "Lua", parent: "earth", a: 384400, period: 27.3217, radius: 1737.4, color: [0.78, 0.77, 0.74],
    fact: "Afasta-se da Terra cerca de 3,8 cm por ano. A posição mostrada aqui é calculada para a data." },
  { id: "phobos", name: "Fobos", parent: "mars", a: 9376, period: 0.31891, radius: 11.3, color: [0.55, 0.5, 0.45],
    fact: "Dá três voltas em Marte por dia marciano e está espiralando para dentro." },
  { id: "deimos", name: "Deimos", parent: "mars", a: 23463, period: 1.26244, radius: 6.2, color: [0.6, 0.55, 0.5],
    fact: "Tão pequena que, da superfície de Marte, parece uma estrela brilhante." },
  { id: "io", name: "Io", parent: "jupiter", a: 421700, period: 1.769, radius: 1821.6, color: [0.93, 0.85, 0.45],
    fact: "O corpo mais vulcânico conhecido, aquecido pelas marés de Júpiter." },
  { id: "europa", name: "Europa", parent: "jupiter", a: 671100, period: 3.551, radius: 1560.8, color: [0.85, 0.80, 0.72],
    fact: "Sob a crosta de gelo há um oceano global de água salgada." },
  { id: "ganymede", name: "Ganimedes", parent: "jupiter", a: 1070400, period: 7.155, radius: 2634.1, color: [0.70, 0.66, 0.60],
    fact: "A maior lua do Sistema Solar, maior até que Mercúrio." },
  { id: "callisto", name: "Calisto", parent: "jupiter", a: 1882700, period: 16.689, radius: 2410.3, color: [0.50, 0.46, 0.42],
    fact: "Uma das superfícies mais crateradas que se conhece." },
  { id: "enceladus", name: "Encélado", parent: "saturn", a: 237950, period: 1.370, radius: 252.1, color: [0.95, 0.95, 0.97],
    fact: "Lança jatos de água do polo sul que alimentam o anel E de Saturno." },
  { id: "rhea", name: "Reia", parent: "saturn", a: 527040, period: 4.518, radius: 763.8, color: [0.78, 0.76, 0.73],
    fact: "Segunda maior lua de Saturno, feita principalmente de gelo de água." },
  { id: "titan", name: "Titã", parent: "saturn", a: 1221870, period: 15.945, radius: 2574.7, color: [0.90, 0.70, 0.40],
    fact: "Tem atmosfera densa e lagos de metano líquido. A sonda Huygens pousou lá em 2005." },
  { id: "titania", name: "Titânia", parent: "uranus", a: 435910, period: 8.706, radius: 788.4, color: [0.72, 0.70, 0.68],
    fact: "A maior lua de Urano, com cânions de centenas de quilômetros." },
  { id: "oberon", name: "Oberon", parent: "uranus", a: 583520, period: 13.463, radius: 761.4, color: [0.66, 0.62, 0.60],
    fact: "A lua mais externa entre as grandes de Urano." },
  { id: "triton", name: "Tritão", parent: "neptune", a: 354760, period: -5.877, radius: 1353.4, color: [0.85, 0.80, 0.78],
    fact: "Orbita ao contrário da rotação de Netuno: provavelmente um objeto do Cinturão de Kuiper capturado." },
  { id: "charon", name: "Caronte", parent: "pluto", a: 19591, period: 6.387, radius: 606, color: [0.70, 0.68, 0.66],
    fact: "Tão grande em relação a Plutão que os dois giram em torno de um ponto entre eles." }
];

// Sondas: vetores de estado heliocêntricos (eclíptica J2000, UA e UA/dia) do
// JPL Horizons em 2026-01-01 00:00 TDB. Depois do último sobrevoo planetário
// só a gravidade do Sol importa, e a trajetória é integrada a partir daqui.
// Só aparecem depois do último encontro com um planeta.
export const PROBES_EPOCH_JD = 2461041.5;
export const PROBES = [
  { id: "voyager1", name: "Voyager 1", from: 1990, active: true,
    r: [-31.83641396, -134.6784849, 97.44480620], v: [-1.197151942e-3, -7.861077921e-3, 5.680005848e-3],
    fact: "Lançada em 1977, é o objeto feito por humanos mais distante. Entrou no espaço interestelar em 2012." },
  { id: "voyager2", name: "Voyager 2", from: 1990, active: true,
    r: [39.22753201, -103.9915497, -87.91865807], v: [2.427683336e-3, -5.395071894e-3, -6.538419575e-3],
    fact: "A única nave que visitou Urano (1986) e Netuno (1989). Cruzou a heliopausa em 2018." },
  { id: "newhorizons", name: "New Horizons", from: 2016, active: true,
    r: [20.00963283, -60.30445126, 2.212929266], v: [3.070495059e-3, -7.229267529e-3, 2.845557306e-4],
    fact: "Passou por Plutão em 2015 e por Arrokoth, no Cinturão de Kuiper, em 2019." },
  { id: "pioneer10", name: "Pioneer 10", from: 1990, active: false,
    r: [23.87768978, 137.8204178, 7.297310074], v: [7.081849804e-4, 6.804471709e-3, 3.484995083e-4],
    fact: "Primeira a cruzar o cinturão de asteroides e a visitar Júpiter (1973). Último sinal em 2003." },
  { id: "pioneer11", name: "Pioneer 11", from: 1995, active: false,
    r: [28.45039052, -109.1761866, 27.84566376], v: [2.332154694e-3, -5.834096842e-3, 1.405657003e-3],
    fact: "Primeira a visitar Saturno (1979). Perdemos o contato em 1995." }
];

export const BELTS = {
  asteroid: { name: "Cinturão de asteroides", aMin: 2.1, aMax: 3.3, n: 2600, inc: 10, ecc: 0.15, color: [0.72, 0.64, 0.55],
    fact: "Mais de 1 milhão de asteroides maiores que 1 km, mas somando tudo dá só uns 3% da massa da Lua." },
  kuiper: { name: "Cinturão de Kuiper", aMin: 30, aMax: 50, n: 3400, inc: 12, ecc: 0.1, color: [0.55, 0.65, 0.80],
    fact: "Disco gelado além de Netuno onde vivem Plutão, Arrokoth e muitos cometas de período curto." }
};
