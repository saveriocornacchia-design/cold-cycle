"""Calcola i cicli di riferimento (4 punti) e scrive dati/cicli-riferimento.json (strumento di sviluppo).

Uso: .venv\\Scripts\\python tools\\calcola_cicli.py

Il file è un'"istantanea" calcolata direttamente con CoolProp: i test confrontano con questi
valori la simulazione del sito (che invece interpola le tabelle in dati/tabelle/).
I parametri qui sotto devono coincidere con quelli di js/config.js.

Numerazione dei punti:
  1 uscita evaporatore  (vapore surriscaldato)
  2 uscita compressore  (vapore surriscaldato, alta pressione)
  3 uscita condensatore (liquido sottoraffreddato)
  4 uscita valvola      (miscela liquido + vapore, bassa pressione)
Formule:
  compressore: h2 = h1 + (h2s - h1) / eta   (h2s = entalpia a s costante, "isentropica")
  valvola:     h4 = h3                        (l'entalpia non cambia)
  calore e lavoro per kg: q_evap = h1 - h4, w = h2 - h1, q_cond = h2 - h3
"""

import json
from datetime import date
from pathlib import Path

import CoolProp
import CoolProp.CoolProp as CP

K = 273.15
RADICE = Path(__file__).resolve().parent.parent

# Temperature dell'aria: split da Reg. UE 206/2012, Allegato II, Tabella 2
# (https://www.legislation.gov.uk/eur/2012/206/annex/II); freezer −18 °C.
# ΔT, surriscaldamento, sottoraffreddamento e rendimento sono "valori scelti per l'esempio" (issue aperte).
CICLI = {
    "frigo": {"fluido": "IsoButane", "T_freddo_C": -18, "T_caldo_C": 25,
              "dT_evap": 8, "dT_cond": 15, "surriscaldamento": 5, "sottoraffreddamento": 3, "eta": 0.6},
    "estate": {"fluido": "R32", "T_freddo_C": 27, "T_caldo_C": 35,
               "dT_evap": 17, "dT_cond": 10, "surriscaldamento": 5, "sottoraffreddamento": 3, "eta": 0.7},
    "inverno": {"fluido": "R32", "T_freddo_C": 7, "T_caldo_C": 20,
                "dT_evap": 10, "dT_cond": 17, "surriscaldamento": 5, "sottoraffreddamento": 3, "eta": 0.7},
}


def punto(fluido, T, p, stato, titolo=None):
    h = CP.PropsSI("H", "T", T, "P", p, fluido) if titolo is None else CP.PropsSI("H", "P", p, "Q", titolo, fluido)
    s = CP.PropsSI("S", "T", T, "P", p, fluido) if titolo is None else CP.PropsSI("S", "P", p, "Q", titolo, fluido)
    return {"T": round(T, 3), "p": round(p, 1), "h": round(h, 1), "s": round(s, 3), "stato": stato,
            **({"titolo": round(titolo, 4)} if titolo is not None else {})}


def calcola(par):
    f = par["fluido"]
    Te = par["T_freddo_C"] - par["dT_evap"] + K
    Tc = par["T_caldo_C"] + par["dT_cond"] + K
    pe = CP.PropsSI("P", "T", Te, "Q", 1, f)
    pc = CP.PropsSI("P", "T", Tc, "Q", 0, f)
    # 1: vapore surriscaldato all'uscita dell'evaporatore
    T1 = Te + par["surriscaldamento"]
    p1 = punto(f, T1, pe, "vapore surriscaldato")
    # 2: compressione con rendimento isentropico
    h2s = CP.PropsSI("H", "P", pc, "S", p1["s"], f)
    h2 = p1["h"] + (h2s - p1["h"]) / par["eta"]
    T2 = CP.PropsSI("T", "P", pc, "H", h2, f)
    p2 = punto(f, T2, pc, "vapore surriscaldato")
    p2["T_isentropica"] = round(CP.PropsSI("T", "P", pc, "H", h2s, f), 3)
    # 3: liquido sottoraffreddato
    T3 = Tc - par["sottoraffreddamento"]
    p3 = punto(f, T3, pc, "liquido sottoraffreddato")
    # 4: dopo la valvola, stessa entalpia del punto 3
    x4 = CP.PropsSI("Q", "P", pe, "H", p3["h"], f)
    p4 = punto(f, Te, pe, "miscela", titolo=x4)
    q_evap = p1["h"] - p4["h"]
    w = p2["h"] - p1["h"]
    q_cond = p2["h"] - p3["h"]
    return {
        "parametri": par,
        "T_evaporazione": round(Te, 3), "T_condensazione": round(Tc, 3),
        "p_bassa": round(pe, 1), "p_alta": round(pc, 1),
        "punti": {"1": p1, "2": p2, "3": p3, "4": p4},
        "q_evap": round(q_evap, 1), "w": round(w, 1), "q_cond": round(q_cond, 1),
        "errore_bilancio": round((q_cond - q_evap - w) / q_cond, 6),
        "COP_freddo": round(q_evap / w, 3), "COP_caldo": round(q_cond / w, 3),
        "COP_carnot_freddo": round(Te / (Tc - Te), 3), "COP_carnot_caldo": round(Tc / (Tc - Te), 3),
    }


def main():
    risultato = {
        "descrizione": "Cicli di riferimento calcolati con CoolProp; COP del solo circuito, senza ventole.",
        "generato_con": f"CoolProp {CoolProp.__version__}",
        "data_generazione": date.today().isoformat(),
        "unita": {"T": "K", "p": "Pa", "h": "J/kg", "s": "J/(kg·K)", "q, w": "J/kg"},
        "cicli": {nome: calcola(par) for nome, par in CICLI.items()},
    }
    (RADICE / "dati" / "cicli-riferimento.json").write_text(
        json.dumps(risultato, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    for nome, c in risultato["cicli"].items():
        print(f"{nome:8s} p {c['p_bassa']/1e5:.3f} → {c['p_alta']/1e5:.3f} bar  "
              f"T2 {c['punti']['2']['T']-K:.1f} °C  COP freddo {c['COP_freddo']} caldo {c['COP_caldo']}  "
              f"Carnot {c['COP_carnot_freddo']}/{c['COP_carnot_caldo']}  bilancio {c['errore_bilancio']}")


if __name__ == "__main__":
    main()
