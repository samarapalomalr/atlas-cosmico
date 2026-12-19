#!/usr/bin/env python3
"""Gera data/stars.json para o Atlas Cósmico.

Uso:
  python3 tools/build_stars.py                       # tenta baixar o HYG
  python3 tools/build_stars.py caminho/hygdata_v41.csv   # usa um arquivo já baixado
  python3 tools/build_stars.py --curado               # só a lista curta embutida

Com o HYG (https://github.com/astronexus/HYG-Database, licença CC BY-SA 4.0) entram
todas as estrelas visíveis a olho nu (magnitude < 6,5), todas até 20 parsecs
e as estrelas da IC listadas em EXTRA_HD.
"""
import csv, gzip, io, json, math, sys, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "stars.json"
PC_TO_LY = 3.261563777
EXTRA_HD = {15096, 127392}
URLS = [
    "https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/CURRENT/hygdata_v41.csv",
    "https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/CURRENT/hygdata_v40.csv.gz",
]

# equatorial (ICRS) → galáctico
T = [[-0.0548755604, -0.8734370902, -0.4838350155],
     [0.4941094279, -0.4448296300, 0.7469822445],
     [-0.8676661490, -0.1980763734, 0.4559837762]]

NOMES_PT = {"Sirius": "Sírius", "Procyon": "Prócion", "Pollux": "Pólux", "Regulus": "Régulo",
            "Denebola": "Denébola", "Rigil Kentaurus": "Alfa Centauri A", "Toliman": "Alfa Centauri B",
            "Proxima Centauri": "Próxima Centauri", "Barnard's Star": "Estrela de Barnard"}


GREGO = dict(zip(
    "Alp Bet Gam Del Eps Zet Eta The Iot Kap Lam Mu Nu Xi Omi Pi Rho Sig Tau Ups Phi Chi Psi Ome".split(),
    "α β γ δ ε ζ η θ ι κ λ μ ν ξ ο π ρ σ τ υ φ χ ψ ω".split()))


def galactic(ra_h, dec_d):
    ra, dec = math.radians(ra_h * 15), math.radians(dec_d)
    x, y, z = math.cos(dec) * math.cos(ra), math.cos(dec) * math.sin(ra), math.sin(dec)
    gx, gy, gz = (T[i][0] * x + T[i][1] * y + T[i][2] * z for i in range(3))
    l = math.degrees(math.atan2(gy, gx)) % 360
    b = math.degrees(math.asin(max(-1, min(1, gz))))
    return round(l, 4), round(b, 4)


def row(name, ra, dec, ly, mag, ci, spect, hd, hip):
    l, b = galactic(ra, dec)
    spect = (spect or "").rstrip(".")
    return [name, l, b, round(ly, 2), round(mag, 2), None if ci is None else round(ci, 3), spect, hd, hip]


def from_curated():
    sys.path.insert(0, str(ROOT / "tools"))
    from curated_stars import STARS
    return [row(n, ra, dec, ly, mag, ci, sp, hd, None) for n, ra, dec, ly, mag, ci, sp, hd in STARS], "lista curada (fallback)"


def open_hyg(path=None):
    if path:
        raw = Path(path).read_bytes()
    else:
        for url in URLS:
            try:
                print("baixando", url)
                raw = urllib.request.urlopen(url, timeout=60).read()
                break
            except Exception as e:  # noqa: BLE001
                print("  falhou:", e)
        else:
            return None
    if raw[:2] == b"\x1f\x8b":
        raw = gzip.decompress(raw)
    return io.StringIO(raw.decode("utf-8"))


def from_hyg(fh):
    out = []
    for r in csv.DictReader(fh):
        try:
            dist = float(r["dist"]); mag = float(r["mag"])
        except (ValueError, KeyError):
            continue
        if dist <= 0 or dist >= 100000:   # 100000 = distância desconhecida
            continue
        if r.get("proper") == "Sol" or dist == 0:
            continue
        hd = int(float(r["hd"])) if r.get("hd") else None
        if not (mag < 6.5 or dist <= 20 or hd in EXTRA_HD):
            continue
        # componentes secundários sem nome próprio repetiriam a estrela principal
        if r.get("comp_primary") and r["comp_primary"] != r["id"] and not r.get("proper") and hd not in EXTRA_HD:
            continue
        name = r.get("proper") or ""
        name = NOMES_PT.get(name, name)
        if not name and hd in EXTRA_HD:
            name = f"HD {hd}"
        if not name and r.get("bayer") and r.get("con"):
            name = f"{GREGO.get(r['bayer'].rstrip('0123456789-'), r['bayer'])} {r['con']}"
        if not name and r.get("gl"):
            name = r["gl"].strip().replace("Gl ", "Gliese ").replace("GJ ", "Gliese ")
        ci = float(r["ci"]) if r.get("ci") else None
        hip = int(float(r["hip"])) if r.get("hip") else None
        out.append(row(name, float(r["ra"]), float(r["dec"]), dist * PC_TO_LY, mag, ci, r.get("spect", ""), hd, hip))
    return out, "HYG Database (astronexus, CC BY-SA 4.0)"


def main():
    args = sys.argv[1:]
    if "--curado" in args:
        stars, source = from_curated()
    else:
        fh = open_hyg(args[0] if args else None)
        if fh is None:
            print("Não consegui baixar o HYG: usando a lista curada. Baixe o .csv.gz no Codeberg e passe o caminho.")
            stars, source = from_curated()
        else:
            stars, source = from_hyg(fh)
    stars.sort(key=lambda s: s[4])
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps({"source": source, "columns": ["nome", "l", "b", "dist_al", "mag", "bv", "espectro", "hd", "hip"],
                               "stars": stars}, ensure_ascii=False, separators=(",", ":")))
    missing = EXTRA_HD - {s[7] for s in stars}
    print(f"{len(stars)} estrelas gravadas em {OUT} ({source})")
    if missing:
        print("Atenção: não encontrei HD", ", ".join(map(str, sorted(missing))))


if __name__ == "__main__":
    main()
