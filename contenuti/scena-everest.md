# Scena iniziale: perché l'acqua bolle a 70 °C sull'Everest?

Testo approvato in Fase 2. I numeri sono calcolati con CoolProp (`dati/tabelle/acqua.json`,
verificata su NIST: `dati/verifica-nist.md`). Pressioni in bar assoluti.

---

## Titolo

**Perché l'acqua bolle a 70 °C sull'Everest?**

## Testo

A casa l'acqua bolle a 100 °C. In cima all'Everest bolle a circa 70 °C. Non è un trucco: è l'aria.

L'aria ha un peso. Quella sopra di noi spinge su tutto: è la **pressione atmosferica**
(la forza con cui l'aria preme su ogni centimetro quadrato).

Per bollire, l'acqua deve formare bolle di vapore. Le bolle devono "spingere via" l'aria che le schiaccia.
Più l'aria spinge, più l'acqua deve essere calda per riuscirci.

In montagna sopra di te c'è meno aria, quindi la pressione è più bassa. L'acqua bolle prima.

Nella pentola a pressione succede il contrario: l'acqua bolle a 120 °C. Non bolle prima:
diventa più calda, e per questo cuoce più in fretta.

**Prova tu:** muovi lo slider della pressione e guarda la temperatura di ebollizione.

## Tabella dello slider

Pressione dell'**atmosfera standard ISA** (un modello medio dell'atmosfera, uguale per tutto il mondo).

| Luogo | Quota | Pressione (atmosfera standard ISA) | L'acqua bolle a |
|---|---|---|---|
| Mare | 0 m | 1,013 bar | 100,0 °C |
| Cortina d'Ampezzo | 1224 m | 0,875 bar | 95,9 °C |
| Monte Bianco | 4807 m | 0,554 bar | 83,9 °C |
| Everest | 8848 m | 0,314 bar | **70,2 °C** |
| Pentola a pressione | | 2,0 bar | 120,2 °C |

**Misurata davvero in vetta all'Everest** (ottobre 1981): 253 mmHg = **0,337 bar**, e lì l'acqua bolle a **71,8 °C**.

**Perché i due valori sono diversi?** L'atmosfera standard è una media; vicino all'equatore, ad alta quota,
la pressione è più alta della media, e cambia anche con le stagioni (d'estate è più alta).

## La formula della quota, spiegata

p = 1,01325 bar × (1 − 0,0065 × h / 288,15)^5,256

- **p** è la pressione, in bar.
- **h** è l'altezza sul livello del mare, in metri.
- **0,0065** dice di quanti gradi si raffredda l'aria per ogni metro che sali (6,5 °C ogni chilometro).
- **288,15** è la temperatura "media" al livello del mare, in kelvin (sono 15 °C).
- **5,256** è un numero che viene dalla fisica dell'aria (peso e temperatura); non serve ricordarlo.

Esempio: sull'Everest h = 8848. Dentro la parentesi: 1 − 0,0065 × 8848 / 288,15 = 0,800.
Elevato a 5,256 fa 0,310. Per 1,01325 bar fa **0,314 bar**: circa un terzo della pressione al mare.

## Il collegamento con il frigo

Se abbassi la pressione, un liquido bolle anche a temperature molto basse.
Il frigo usa proprio questo trucco, con un liquido speciale: l'**isobutano**, lo stesso gas degli accendini.
A pressione atmosferica l'isobutano bolle a circa **−12 °C**. Nel frigo, a pressione ancora più bassa, bolle a −26 °C.

---

## Fonti

- Formula della quota: U.S. Standard Atmosphere 1976, NASA (gratuito):
  https://ntrs.nasa.gov/citations/19770009539
- Pressione misurata in vetta: West JB, Lahiri S, Maret KH, Peters RM Jr, Pizzo CJ,
  "Barometric pressures at extreme altitudes on Mt. Everest: physiological significance",
  J Appl Physiol 1983;54(5):1188-94, PMID 6863078. Abstract gratuito:
  https://pubmed.ncbi.nlm.nih.gov/6863078/
  Dall'abstract: 253,0 Torr a 8848 m; le pressioni sono "considerably higher than those predicted from
  the ICAO Standard Atmosphere", perché tra 2 e 16 km di quota la pressione dipende dalla latitudine ed è
  più alta vicino all'equatore; varia anche con la stagione (circa 11,5 Torr in più in piena estate che in pieno inverno).
  Mese della misura (ottobre 1981): West JB, Adv Exp Med Biol 1999;474:287-96, PMID 10635008,
  https://pubmed.ncbi.nlm.nih.gov/10635008/
  Conversione: 1 Torr = 133,322 Pa.
- Quota dell'Everest (8848 m): stesso articolo di West et al. 1983.
- Quota del Monte Bianco (4807,3 m, misura di dicembre 2025): https://it.wikipedia.org/wiki/Monte_Bianco
- Quota di Cortina d'Ampezzo (circa 1224 m, centro abitato): https://it.wikipedia.org/wiki/Cortina_d%27Ampezzo
- Temperature di ebollizione di acqua e isobutano: CoolProp 8.1.0 (`dati/tabelle/`), verificato su NIST WebBook.
