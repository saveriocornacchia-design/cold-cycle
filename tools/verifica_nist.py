"""Confronta le tabelle JSON con NIST WebBook e scrive dati/verifica-nist.md e dati/punti-nist.json
(strumento di sviluppo).

Uso: .venv\\Scripts\\python tools\\verifica_nist.py

Per ogni fluido scarica da NIST la curva di saturazione (NIST restituisce tutta la curva,
ignorando l'intervallo di temperature) e prende le righe più vicine alle temperature di interesse.
Per ogni riga confronta:
  - la pressione interpolata linearmente dalla nostra tabella alla T di NIST;
  - la temperatura interpolata dalla nostra tabella alla p di NIST.
Tolleranze (dal CLAUDE.md): 0,1 K sulla temperatura, 0,5 % sulla pressione.
"""

import json
import urllib.request
from bisect import bisect_left
from datetime import date
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
TOLL_T_K = 0.1
TOLL_P_PERC = 0.5

# file della tabella, ID NIST (dal numero CAS), nome per il testo, temperature di interesse in °C
PUNTI = [
    ("R600a.json", "C75285", "R-600a", [-26, 0, 40]),
    ("R32.json", "C75105", "R-32", [-3, 10, 45]),
    ("acqua.json", "C7732185", "acqua", [70, 100]),
]


def url_nist(id_nist):
    return ("https://webbook.nist.gov/cgi/fluid.cgi?Action=Data&Wide=on&ID=" + id_nist +
            "&Type=SatT&Digits=6&RefState=DEF&TUnit=C&PUnit=bar&DUnit=kg%2Fm3"
            "&HUnit=kJ%2Fkg&WUnit=m%2Fs&VisUnit=uPa*s&STUnit=N%2Fm")


def interpola(xs, ys, x):
    """Interpolazione lineare (xs crescenti), la stessa che userà il sito."""
    i = min(max(bisect_left(xs, x), 1), len(xs) - 1)
    x0, x1, y0, y1 = xs[i - 1], xs[i], ys[i - 1], ys[i]
    return y0 + (y1 - y0) * (x - x0) / (x1 - x0)


def main():
    righe_md = []
    punti_json = []  # stessi punti in SI (K, Pa), letti dai test node senza bisogno di internet
    tutto_ok = True
    for file, id_nist, nome, temperature in PUNTI:
        tab = json.loads((RADICE / "dati" / "tabelle" / file).read_text(encoding="utf-8"))
        sat = tab["saturazione"]
        u = url_nist(id_nist)
        req = urllib.request.Request(u, headers={"User-Agent": "cold-cycle-verifica"})
        testo = urllib.request.urlopen(req, timeout=60).read().decode()
        nist = [r.split("\t") for r in testo.splitlines() if r and r[0] in "-0123456789"]
        nist = [(float(r[0]), float(r[1])) for r in nist]  # (T in °C, p in bar)
        for t_obiettivo in temperature:
            t_c, p_bar = min(nist, key=lambda r: abs(r[0] - t_obiettivo))
            p_tab = interpola(sat["T"], sat["p"], t_c + 273.15) / 1e5
            t_tab = interpola(sat["p"], sat["T"], p_bar * 1e5) - 273.15
            scarto_p = 100 * (p_tab - p_bar) / p_bar
            scarto_t = t_tab - t_c
            ok = abs(scarto_p) <= TOLL_P_PERC and abs(scarto_t) <= TOLL_T_K
            tutto_ok &= ok
            punti_json.append({"tabella": file, "fonte": u, "T": round(t_c + 273.15, 4), "p": round(p_bar * 1e5, 2)})
            righe_md.append(
                f"| [{nome}]({u}) | {t_c:.4f} | {p_bar:.6g} | {p_tab:.6g} | {scarto_p:+.4f} % "
                f"| {t_tab:.4f} | {scarto_t:+.5f} K | {'sì' if ok else '**NO**'} |"
            )
        versione = tab["generato_con"]

    md = f"""# Verifica delle tabelle contro NIST WebBook

Generato da `tools/verifica_nist.py` il {date.today().isoformat()}. Tabelle: {versione}.

**Che cosa si confronta.** NIST WebBook (gratuito) pubblica le proprietà dei fluidi calcolate con le
equazioni di riferimento. Per ogni riga NIST prendiamo la temperatura e la pressione stampate e
controlliamo che la **nostra tabella interpolata** (la stessa interpolazione lineare usata dal sito)
dia la stessa pressione a quella temperatura, e la stessa temperatura a quella pressione.

**Tolleranze** (CLAUDE.md): {str(TOLL_T_K).replace('.', ',')} K sulla temperatura, {str(TOLL_P_PERC).replace('.', ',')} % sulla pressione.
I numeri nella tabella usano il punto decimale, come NIST.
Pressioni in bar assoluti.

**Nota.** NIST ignora l'intervallo di temperature richiesto e restituisce tutta la curva: per questo
le temperature non sono tonde, sono le righe NIST più vicine ai punti che ci interessano.

| Fluido (link NIST) | T NIST (°C) | p NIST (bar) | p tabella (bar) | Scarto p | T tabella (°C) | Scarto T | Entro tolleranza |
|---|---|---|---|---|---|---|---|
""" + "\n".join(righe_md) + f"""

**Esito: {'tutti i punti sono entro tolleranza.' if tutto_ok else 'ALCUNI PUNTI SONO FUORI TOLLERANZA.'}**
"""
    (RADICE / "dati" / "verifica-nist.md").write_text(md, encoding="utf-8", newline="\n")
    (RADICE / "dati" / "punti-nist.json").write_text(
        json.dumps({"tolleranza_T_K": TOLL_T_K, "tolleranza_p_percento": TOLL_P_PERC,
                    "unita": {"T": "K", "p": "Pa"}, "punti": punti_json},
                   ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8", newline="\n")
    print(md)
    if not tutto_ok:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
