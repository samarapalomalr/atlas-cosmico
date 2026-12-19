// Prancha II: dados da Via Láctea.
// Coordenadas galácticas: l (longitude) e b (latitude) em graus, distância em anos-luz.

export const R0_LY = 26700; // distância do Sol ao centro galáctico (~8,2 kpc)
export const KPC = 3261.56; // anos-luz por quiloparsec

// Braços espirais (modelo aproximado): raio galactocêntrico em kpc onde cada braço
// cruza a direção do Sol, ângulo de inclinação (pitch) em graus e cor.
export const ARMS = [
  { id: "perseus", name: "Braço de Perseu", rSun: 10.2, pitch: 12.0, start: 3.9, end: 16, labelR: 11.5 },
  { id: "sagcar", name: "Braço de Sagitário-Carina", rSun: 6.7, pitch: 13.0, start: 3.9, end: 15, labelR: 6.0 },
  { id: "scucen", name: "Braço de Escudo-Centauro", rSun: 5.0, pitch: 12.5, start: 3.9, end: 15.5, labelR: 9.5 },
  { id: "norma", name: "Braço de Norma", rSun: 3.6, pitch: 12.0, start: 3.6, end: 14, labelR: 13.2 },
  { id: "outer", name: "Braço Externo", rSun: 14.0, pitch: 12.0, start: 10.5, end: 19, labelR: 15.5, faint: true }
];
export const ORION_SPUR = { name: "Braço de Órion (onde estamos)", rSun: 8.3, pitch: 22, span: [-24, 20] };
export const BAR = { halfLengthKpc: 4.4, angleDeg: 27 }; // ângulo entre a barra e a linha Sol–centro

// Objetos famosos. type: nebulosa, aglomerado, aglomerado globular, remanescente,
// buraco negro, galáxia satélite, nebulosa planetária.
export const OBJECTS = [
  { id: "sgra", name: "Sagitário A*", type: "Buraco negro supermassivo", l: 359.944, b: -0.046, d: 26700,
    fact: "Tem cerca de 4 milhões de massas solares. O Event Horizon Telescope fotografou sua sombra em 2022." },
  { id: "m42", name: "Nebulosa de Órion (M42)", type: "Berçário de estrelas", l: 209.01, b: -19.38, d: 1344,
    fact: "A região de formação de estrelas massivas mais próxima de nós, visível a olho nu na espada de Órion." },
  { id: "m45", name: "Plêiades (M45)", type: "Aglomerado aberto", l: 166.57, b: -23.52, d: 444,
    fact: "Estrelas jovens, com uns 100 milhões de anos, nascidas da mesma nuvem. A olho nu dá para contar 6 ou 7." },
  { id: "hyades", name: "Híades", type: "Aglomerado aberto", l: 180.06, b: -22.34, d: 153,
    fact: "O aglomerado aberto mais próximo, formando o V da cabeça do Touro. Aldebaran está na frente, não faz parte dele." },
  { id: "m1", name: "Nebulosa do Caranguejo (M1)", type: "Remanescente de supernova", l: 184.56, b: -5.78, d: 6500,
    fact: "Restos da supernova que astrônomos chineses registraram em 1054. No centro gira um pulsar 30 vezes por segundo." },
  { id: "m16", name: "Nebulosa da Águia (M16)", type: "Berçário de estrelas", l: 16.95, b: 0.79, d: 5700,
    fact: "Casa dos Pilares da Criação, fotografados pelo Hubble em 1995 e pelo James Webb em 2022." },
  { id: "m8", name: "Nebulosa da Lagoa (M8)", type: "Berçário de estrelas", l: 6.03, b: -1.20, d: 4100,
    fact: "Uma das poucas nebulosas de formação estelar que dá para ver a olho nu, em Sagitário." },
  { id: "carina", name: "Nebulosa de Carina", type: "Berçário de estrelas", l: 287.6, b: -0.63, d: 7500,
    fact: "Abriga Eta Carinae, estrela instável de mais de 100 massas solares que pode virar supernova." },
  { id: "omegacen", name: "Ômega Centauri", type: "Aglomerado globular", l: 309.10, b: 14.97, d: 17090,
    fact: "Uns 10 milhões de estrelas. Pode ser o núcleo de uma galáxia anã engolida pela Via Láctea." },
  { id: "m13", name: "Aglomerado de Hércules (M13)", type: "Aglomerado globular", l: 59.01, b: 40.91, d: 22200,
    fact: "Em 1974 a mensagem de Arecibo foi enviada na direção dele. Chega lá daqui a uns 22 mil anos." },
  { id: "47tuc", name: "47 Tucanae", type: "Aglomerado globular", l: 305.89, b: -44.89, d: 14700,
    fact: "Segundo globular mais brilhante do céu, ao lado da Pequena Nuvem de Magalhães (que está bem mais longe)." },
  { id: "cygx1", name: "Cygnus X-1", type: "Buraco negro estelar", l: 71.33, b: 3.07, d: 7200,
    fact: "O primeiro buraco negro amplamente aceito como tal, com cerca de 21 massas solares." },
  { id: "m57", name: "Nebulosa do Anel (M57)", type: "Nebulosa planetária", l: 63.17, b: 13.98, d: 2570,
    fact: "Uma estrela como o Sol expulsando suas camadas externas. É o destino do Sol daqui a uns 5 bilhões de anos." },
  { id: "helix", name: "Nebulosa da Hélice", type: "Nebulosa planetária", l: 36.16, b: -57.12, d: 655,
    fact: "Uma das nebulosas planetárias mais próximas. Às vezes chamada de Olho de Deus." },
  { id: "lmc", name: "Grande Nuvem de Magalhães", type: "Galáxia satélite", l: 280.47, b: -32.89, d: 163000,
    fact: "Galáxia anã que orbita a Via Láctea. Em 1987 uma supernova lá foi vista a olho nu." },
  { id: "smc", name: "Pequena Nuvem de Magalhães", type: "Galáxia satélite", l: 302.80, b: -44.30, d: 200000,
    fact: "Visível a olho nu no céu do hemisfério sul, longe das luzes da cidade." }
];

// Estrelas das ICs da autora (posições vêm do catálogo; textos aqui).
export const IC_STARS = {
  15096: "Estrela anã de bário. Estudei o espectro dela na iniciação científica no Observatório Nacional, medindo larguras equivalentes e rodando o MOOG.",
  127392: "Subgigante CH, parente das estrelas de bário. Determinei os parâmetros atmosféricos dela com modelos de Kurucz e o MOOG na iniciação científica."
};

export const TYPE_COLORS = {
  "Berçário de estrelas": [1.0, 0.45, 0.62],
  "Aglomerado aberto": [0.62, 0.78, 1.0],
  "Aglomerado globular": [1.0, 0.85, 0.55],
  "Remanescente de supernova": [0.75, 0.6, 1.0],
  "Buraco negro supermassivo": [1.0, 0.7, 0.35],
  "Buraco negro estelar": [0.8, 0.8, 0.95],
  "Nebulosa planetária": [0.45, 0.95, 0.85],
  "Galáxia satélite": [0.85, 0.85, 1.0]
};
