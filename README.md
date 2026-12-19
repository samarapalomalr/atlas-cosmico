# Atlas Cósmico

Duas pranchas interativas em 3D, feitas do zero com WebGL 2 (sem Three.js nem nenhuma biblioteca):

- **Prancha I · O Sistema Solar**: os planetas, Plutão, 14 luas principais, os cinturões de asteroides e de Kuiper e as sondas Voyager 1 e 2, New Horizons e Pioneer 10 e 11, nas posições reais para qualquer data. Dá para animar o tempo e alternar entre a escala visual e a escala real.
- **Prancha II · A Via Láctea**: a estrutura da Galáxia (barra, bojo, braços espirais), mais de 10 mil estrelas reais ao redor do Sol nas distâncias medidas e objetos famosos como a Nebulosa de Órion, as Plêiades, Ômega Centauri e Sagitário A*. Inclui as duas estrelas que estudei na iniciação científica no Observatório Nacional: HD 15096 e HD 127392.

**Demo:** _(coloque aqui o link da Vercel depois do deploy)_

## O que é exato e o que é aproximado

| Elemento | Fonte | Precisão |
|---|---|---|
| Planetas e Plutão | Elementos keplerianos de E. M. Standish (JPL) | Melhor que 0,1° entre 1800 e 2050 (Marte em 1/1/2026 fica a ~39 mil km do JPL Horizons) |
| Lua | Teoria de J. Meeus (*Astronomical Algorithms*, cap. 47) | ~0,01° em longitude |
| Sondas | Vetores de estado do JPL Horizons (1/1/2026), com a trajetória integrada sob a gravidade do Sol | Só depois do último sobrevoo; a Voyager 1 em 14/2/1990 (foto do Pálido Ponto Azul) fica a ~40 UA, como registrado |
| Outras luas | Distância e período reais (NASA) | A posição na órbita é ilustrativa |
| Cinturões | Partículas com órbitas de Kepler sorteadas | A forma da região é real; cada ponto não é um objeto real |
| Estrelas | HYG Database v4.1 (Hipparcos, Yale, Gliese, Gaia) | Distâncias medidas por paralaxe |
| Objetos famosos | Coordenadas galácticas e distâncias da literatura | Distâncias com as incertezas de cada medida |
| Braços, barra e disco | Modelo de espiral logarítmica inspirado em Reid et al. (2019) | Aproximado: ninguém viu a Galáxia de fora |

Na escala real os corpos recebem um tamanho mínimo na tela, senão seriam invisíveis. A tela avisa quando uma posição é ilustrativa.

## Como funciona

```
js/engine.js        motor 3D: câmera orbital, pontos, linhas, esferas iluminadas e rótulos
js/ephemeris.js     efemérides (Kepler, Standish, Meeus) em JavaScript puro
js/solar.js         Prancha I
js/solar-data.js    dados físicos, luas, sondas e cinturões
js/galaxy.js        Prancha II
js/galaxy-data.js   braços, objetos e estrelas da IC
data/stars.json     catálogo de estrelas gerado por tools/build_stars.py
```

Detalhes que deram trabalho:

- **Origem flutuante**: os corpos são enviados à GPU relativos ao alvo da câmera, calculados em precisão dupla no JavaScript. Sem isso, as luas tremiam ao chegar perto (o `float32` da GPU só tem ~7 dígitos).
- **Esferas sem malha**: cada planeta é um quadrado na tela; o shader calcula a normal da esfera em cada pixel e ilumina a partir da posição real do Sol, então as fases aparecem sozinhas.
- **Céu de fundo de verdade**: as estrelas atrás dos planetas são as mesmas do catálogo, convertidas de coordenadas galácticas para eclípticas.
- **Referenciais**: os planetas estão no equinócio J2000 e a teoria da Lua no equinócio da data; a longitude da Lua é corrigida pela precessão antes de entrar na cena.

## Rodar localmente

Não há etapa de build. Qualquer servidor estático serve:

```bash
python3 -m http.server 8080
# abra http://localhost:8080
```

Testes das efemérides (comparam com exemplos de Meeus e com o JPL Horizons):

```bash
node tests/ephemeris.test.mjs
```

## Atualizar o catálogo de estrelas

```bash
python3 tools/build_stars.py                 # baixa o HYG do GitHub
python3 tools/build_stars.py hygdata_v41.csv # ou usa um arquivo já baixado
```

Entram as estrelas visíveis a olho nu (magnitude < 6,5), todas até 20 parsecs e as estrelas da IC.

## Créditos

- Catálogo de estrelas: [HYG Database](https://github.com/astronexus/HYG-Database), de David Nash (astronexus), licença [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). O arquivo `data/stars.json` é derivado dele e segue a mesma licença.
- Efemérides das sondas: [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/), NASA/JPL-Caltech.
- Elementos orbitais: E. M. Standish, *Keplerian Elements for Approximate Positions of the Major Planets* (JPL).
- Dados físicos: NASA Planetary Fact Sheet.

Feito por [Samara Paloma](https://github.com/samarapalomalr).
