"""Genera le tabelle termodinamiche JSON usate dal sito (strumento di sviluppo, NON build step).

Uso (dalla cartella del progetto, con l'ambiente virtuale):
    .venv\\Scripts\\python tools\\genera_tabelle.py

Produce in dati/tabelle/:
  - R600a.json, R32.json: saturazione + griglia del vapore surriscaldato
  - acqua.json: solo saturazione (serve alla scena dell'Everest)

Tutte le grandezze sono in unità SI: T in K, p in Pa, h in J/kg, s in J/(kg·K).
Il sito legge questi file e interpola in modo lineare: nessun valore è scritto a mano.
I file sono committati: il sito funziona senza Python.
"""

import json
import math
from datetime import date
from pathlib import Path

import CoolProp
import CoolProp.CoolProp as CP

K = 273.15
CARTELLA = Path(__file__).resolve().parent.parent / "dati" / "tabelle"

# Fluidi: nome del file, nome in CoolProp, intervallo di saturazione in °C, griglia surriscaldato sì/no.
# L'equazione di stato usata da CoolProp è indicata con il riferimento bibliografico;
# gli articoli originali sono a pagamento, ma i valori si possono verificare gratis su
# NIST WebBook (vedi dati/verifica-nist.md) e la pagina CoolProp del fluido elenca le fonti.
FLUIDI = [
    {
        "file": "R600a.json",
        "coolprop": "IsoButane",
        "nome": "R-600a (isobutano)",
        "t_min_c": -50, "t_max_c": 80,
        "surriscaldato": True,
        "equazione_di_stato": "Bücker D., Wagner W., J. Phys. Chem. Ref. Data 35, 929 (2006)",
        "pagina_coolprop": "http://www.coolprop.org/fluid_properties/fluids/IsoButane.html",
    },
    {
        "file": "R32.json",
        "coolprop": "R32",
        "nome": "R-32 (difluorometano)",
        "t_min_c": -40, "t_max_c": 70,
        "surriscaldato": True,
        "equazione_di_stato": "Tillner-Roth R., Yokozeki A., J. Phys. Chem. Ref. Data 26, 1273 (1997)",
        "pagina_coolprop": "http://www.coolprop.org/fluid_properties/fluids/R32.html",
    },
    {
        "file": "acqua.json",
        "coolprop": "Water",
        "nome": "acqua",
        "t_min_c": 50, "t_max_c": 130,
        "surriscaldato": False,
        "equazione_di_stato": "IAPWS-95: Wagner W., Pruß A., J. Phys. Chem. Ref. Data 31, 387 (2002)",
        "pagina_coolprop": "http://www.coolprop.org/fluid_properties/fluids/Water.html",
    },
]

# Griglia del vapore surriscaldato: 30 pressioni (spaziate in modo logaritmico tra la pressione
# di saturazione a t_min e quella a t_max) e, per ciascuna, surriscaldamenti da 0 a 120 K ogni 3 K.
N_PRESSIONI = 30
SURRISCALDAMENTI_K = list(range(0, 121, 3))


def arrotonda(x, cifre=7):
    """Arrotonda a un numero fisso di cifre significative, per file più piccoli e stabili."""
    if x == 0:
        return 0.0
    return round(x, cifre - 1 - int(math.floor(math.log10(abs(x)))))


def saturazione(fluido, t_min_c, t_max_c):
    """Tabella di saturazione con passo di 1 K: liquido (Q=0) e vapore (Q=1)."""
    tab = {"T": [], "p": [], "h_liq": [], "h_vap": [], "s_liq": [], "s_vap": []}
    for t_c in range(t_min_c, t_max_c + 1):
        T = t_c + K
        tab["T"].append(round(T, 2))
        tab["p"].append(arrotonda(CP.PropsSI("P", "T", T, "Q", 0, fluido)))
        tab["h_liq"].append(arrotonda(CP.PropsSI("H", "T", T, "Q", 0, fluido)))
        tab["h_vap"].append(arrotonda(CP.PropsSI("H", "T", T, "Q", 1, fluido)))
        tab["s_liq"].append(arrotonda(CP.PropsSI("S", "T", T, "Q", 0, fluido)))
        tab["s_vap"].append(arrotonda(CP.PropsSI("S", "T", T, "Q", 1, fluido)))
    return tab


def surriscaldato(fluido, t_min_c, t_max_c):
    """Griglia (p, surriscaldamento): per ogni pressione T = T_sat(p) + ΔT, con h e s."""
    p_min = CP.PropsSI("P", "T", t_min_c + K, "Q", 1, fluido)
    p_max = CP.PropsSI("P", "T", t_max_c + K, "Q", 1, fluido)
    pressioni = [p_min * (p_max / p_min) ** (i / (N_PRESSIONI - 1)) for i in range(N_PRESSIONI)]
    griglia = {"p": [], "dT": SURRISCALDAMENTI_K, "T_sat": [], "T": [], "h": [], "s": []}
    for p in pressioni:
        t_sat = CP.PropsSI("T", "P", p, "Q", 1, fluido)
        riga_T, riga_h, riga_s = [], [], []
        for dT in SURRISCALDAMENTI_K:
            # A ΔT = 0 si usa il vapore saturo (Q=1): evita ambiguità proprio sulla curva.
            if dT == 0:
                h = CP.PropsSI("H", "P", p, "Q", 1, fluido)
                s = CP.PropsSI("S", "P", p, "Q", 1, fluido)
            else:
                h = CP.PropsSI("H", "P", p, "T", t_sat + dT, fluido)
                s = CP.PropsSI("S", "P", p, "T", t_sat + dT, fluido)
            riga_T.append(round(t_sat + dT, 4))
            riga_h.append(arrotonda(h))
            riga_s.append(arrotonda(s))
        griglia["p"].append(arrotonda(p))
        griglia["T_sat"].append(round(t_sat, 4))
        griglia["T"].append(riga_T)
        griglia["h"].append(riga_h)
        griglia["s"].append(riga_s)
    return griglia


def main():
    CARTELLA.mkdir(parents=True, exist_ok=True)
    for f in FLUIDI:
        nome = f["coolprop"]
        dati = {
            "fluido": f["nome"],
            "nome_coolprop": nome,
            "cas": CP.get_fluid_param_string(nome, "CAS"),
            "generato_con": f"CoolProp {CoolProp.__version__} (git {CoolProp.__gitrevision__[:10]})",
            "data_generazione": date.today().isoformat(),
            "equazione_di_stato": f["equazione_di_stato"],
            "fonte": f["pagina_coolprop"],
            "verifica": "dati/verifica-nist.md (confronto con NIST WebBook)",
            "unita": {"T": "K", "p": "Pa", "h": "J/kg", "s": "J/(kg·K)", "dT": "K"},
            "punto_critico": {
                "T": round(CP.PropsSI("Tcrit", nome), 4),
                "p": arrotonda(CP.PropsSI("pcrit", nome)),
            },
            "saturazione": saturazione(nome, f["t_min_c"], f["t_max_c"]),
        }
        if f["surriscaldato"]:
            dati["surriscaldato"] = surriscaldato(nome, f["t_min_c"], f["t_max_c"])
        percorso = CARTELLA / f["file"]
        percorso.write_text(json.dumps(dati, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
        print(f"scritto {percorso.name}: {percorso.stat().st_size / 1024:.0f} KiB")


if __name__ == "__main__":
    main()
