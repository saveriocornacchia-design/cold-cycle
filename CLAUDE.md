# CLAUDE.md: Cold Cycle

## Scopo
Pagina web interattiva che spiega a ragazzi di 15 anni come funzionano
frigorifero, condizionatore e pompa di calore.
Sito pubblicato su GitHub Pages: https://saveriocornacchia-design.github.io/cold-cycle/

## Obiettivi didattici
Alla fine il ragazzo deve saper spiegare con parole sue che:
1. un liquido bolle a temperature diverse a seconda della pressione;
2. evaporando assorbe calore, condensando lo cede;
3. il compressore sposta calore da un posto freddo a uno caldo, e per questo consuma energia;
4. il condizionatore d'inverno scalda invertendo il ciclo.
Ogni nuova sezione deve servire ad almeno uno di questi obiettivi.

## Contenuti
1. Scena iniziale "Perché l'acqua bolle a 70 °C sull'Everest": slider della pressione,
   temperatura di ebollizione che cambia.
2. Frigorifero: compressore, condensatore, valvola di laminazione, evaporatore.
   Refrigerante animato nei tubi, colore dal blu (freddo) al rosso (caldo),
   bolle = vapore, gocce = liquido. Scheda per ogni componente.
3. Comandi: compressore acceso/spento, temperatura della stanza, porta del frigo aperta;
   per condizionatore e pompa di calore anche la temperatura esterna.
4. Condizionatore e pompa di calore: valvola a 4 vie, modalità estate e inverno.
5. Modalità avanzata (nascosta di default): diagramma pressione-entalpia (p-h)
   con campana di saturazione e ciclo disegnato in tempo reale.
6. Tre domande di verifica finali, con spiegazione della risposta.

## Decisioni di progetto
### Refrigeranti
- Frigorifero: **R-600a (isobutano)**.
- Condizionatore e pompa di calore: **R-32**.
- Motivo: sono i gas che i ragazzi trovano sull'etichetta degli apparecchi di casa.
  R-134a non si usa: è vietato nei nuovi frigoriferi domestici UE dal 2015
  (Reg. UE 517/2014, allegato III: https://eur-lex.europa.eu/eli/reg/2014/517/oj;
  oggi sostituito dal Reg. UE 2024/573: https://eur-lex.europa.eu/eli/reg/2024/573/oj)
  e non è il gas degli split moderni.

### Proprietà termodinamiche
- Le proprietà (p, T, h, s) vengono da **tabelle JSON** in `dati/tabelle/`,
  generate una sola volta con lo script Python `tools/genera_tabelle.py` (libreria CoolProp).
- Ogni JSON contiene: fluido, versione di CoolProp, data di generazione, fonte.
- Tabelle: saturazione (T, p, h e s di liquido e vapore) e griglia del vapore surriscaldato.
- Il sito **interpola** le tabelle: nessun valore inventato o scritto a mano.
- 5-6 punti verificati contro NIST WebBook (https://webbook.nist.gov/chemistry/fluid/),
  con link e scarto riportati in `dati/verifica-nist.md`.
  **Tolleranza verso NIST: 0,1 K sulla temperatura, 0,5 % sulla pressione.**
- `tools/` è uno strumento di sviluppo, **non un build step**: i JSON sono committati,
  il sito funziona senza Python.
- Zone in cambio di fase: p e T stanno sempre sulla curva di saturazione.
  Fuori (vapore surriscaldato, liquido sottoraffreddato) la temperatura deve essere
  plausibile e coerente con le tabelle.

### Unità di misura
- Calcoli interni sempre in **SI**: Pa, K, J/kg, W (e J/(kg·K) per l'entropia).
- A video: temperature in **°C**, pressioni in **bar**.
- Le pressioni sono **assolute**; a video si scrive "bar assoluti".
- La scheda del manometro spiega la differenza con la **pressione relativa**
  (quella letta dai frigoristi: assoluta meno pressione atmosferica).

### Modello dinamico
Regola generale:
- T evaporazione = T lato freddo − ΔT_evap
- T condensazione = T lato caldo + ΔT_cond
- Ognuna segue il valore obiettivo con un ritardo del primo ordine (costante di tempo τ).

| Apparecchio / modalità       | Lato freddo (evaporatore) | Lato caldo (condensatore) |
|------------------------------|---------------------------|---------------------------|
| Frigorifero                  | cella del frigo           | stanza                    |
| Condizionatore (estate)      | stanza                    | esterno                   |
| Pompa di calore (inverno)    | esterno                   | stanza                    |

Temperatura dell'ambiente controllato (bilancio di energia, niente timer fissi):
- Frigo: C · dT_cella/dt = Q_entrante(T stanza, porta aperta) − Q_frigorifero
  (Q_frigorifero solo con compressore acceso).
- Condizionatore e pompa di calore: stessa logica per la stanza, con
  Q_entrante che dipende dalla temperatura esterna.
- Il termostato con isteresi legge questa temperatura calcolata.
- Porta aperta, temperatura stanza e temperatura esterna **non sono stati**:
  sono ingressi che cambiano il carico termico.
- Tutte le costanti (C, ΔT, τ, soglie del termostato, ...) stanno in `js/config.js`,
  ognuna con unità, motivazione e fonte.

### Macchina a stati
- Stati: `spento`, `avvio`, `compressore_on`, `pausa_termostato`.
- Modalità (solo pompa di calore): `estate`, `inverno`.
- Il termostato usa un'isteresi: si spegne sotto una soglia, si riaccende sopra un'altra.
  Le transizioni dipendono dalla temperatura calcolata, non da timer fissi.

### Fonti
- **Ogni valore numerico ha una fonte con link**, nel codice (commento) e,
  dove serve, nel sito.
- Solo fonti **consultabili gratis online**: NIST WebBook, documentazione CoolProp,
  EUR-Lex, articoli e pagine ad accesso libero.
  Niente ASHRAE Handbook né testi a pagamento.

## Regole didattiche
- Frasi brevi. Ogni termine tecnico è spiegato la prima volta che compare.
- **Ogni formula usata è spiegata a parole**: cosa calcola, cosa significa
  ogni simbolo (con unità di misura) e un esempio con numeri veri.
- **Ogni schema ha una legenda visibile**: simboli dei componenti (compressore,
  condensatore, valvola di laminazione, evaporatore, ventola, valvola a 4 vie),
  colori (blu → rosso = temperatura), bolle = vapore, gocce = liquido.
- **Ogni componente** ha nella scheda:
  - a cosa serve;
  - una metafora quotidiana;
  - come appare dal vero (piccolo disegno);
  - dove si trova in casa (es. "dietro il frigo, in basso");
  - i valori del momento: pressione, temperatura, stato (liquido/vapore/misto).
- Glossario dei termini nel sito.
- Testi del sito e commenti nel codice in **italiano**.

## Vincoli tecnici
- HTML, CSS e JavaScript puri, moduli ES. Nessun framework, nessun build step,
  nessuna dipendenza npm.
- L'impianto è descritto come **dati** (componenti, tubi, collegamenti, posizione 2D
  e posizione 3D indicativa) in `js/impianto.js`; lo schema SVG è **generato** da quei dati.
- Il comportamento è una **macchina a stati** con parametri in `js/config.js`.
  Curve e diagrammi sono **calcolati**, mai disegnati a mano.
- Schede dei componenti: si aprono con hover, focus da tastiera e tap,
  sempre nello stesso pannello.
- Rispettare `prefers-reduced-motion`.
- Prestazioni: 60 fps su telefono medio (Chrome DevTools → Performance,
  CPU throttling 4x). Flusso nei tubi animato con `stroke-dashoffset` o un solo loop
  `requestAnimationFrame`; mai ridisegnare l'SVG a ogni frame.

## Estensione 3D (fase dedicata, dopo il 2D)
- Vista "Nel mondo reale": frigorifero e split (unità interna ed esterna) ruotabili.
- Unica eccezione ai framework: three.js da CDN tramite importmap, senza build step.
- Modelli fatti solo con primitive (box, cilindri, tubi), nessun modello scaricato.
- Legge lo stesso stato del 2D: stessi colori, valori e scheda componente.
- Fallback: sotto 30 fps o con `prefers-reduced-motion` → immagine statica
  con componenti cliccabili.

## Struttura cartelle (prevista)
```
index.html
css/
js/
  impianto.js           dati dell'impianto
  config.js             parametri della macchina a stati e del modello dinamico
  stato.js              macchina a stati
  fisica/proprieta.js   lettura e interpolazione delle tabelle
  vista2d/              generazione SVG e animazione
  vista3d/              (fase 3D)
dati/tabelle/           JSON generati con CoolProp (committati)
tools/                  script Python di sviluppo
test/                   test con node --test
```

## Comandi
- Server locale: `python -m http.server 8000 --bind 127.0.0.1`,
  poi apri http://127.0.0.1:8000/
- Test: `node --test`
- Tabelle (solo se servono di nuovo): ambiente virtuale in `.venv/`,
  `python tools/genera_tabelle.py`

## Test (node --test, senza dipendenze)
- Coerenza con la saturazione nelle zone bifase.
- La macchina a stati attraversa tutti gli stati.
- Ogni tubo collega componenti esistenti.
- Tabelle interpolate contro i punti NIST: entro 0,1 K e 0,5 %.
- Bilancio energetico: Q_condensatore = Q_evaporatore + W_compressore entro 1 %.
- COP (coefficiente di prestazione) in un intervallo plausibile, con fonte gratuita.

## Workflow git
- Un ramo per fase (`fase-N-descrizione`), commit piccoli, push dopo ogni commit.
- PR per ogni fase, merge **squash**.
- Punti aperti → issue su GitHub.
- Email di commit: noreply GitHub, impostata nella config locale del repo.
- Se nel repo ci sono modifiche non fatte da Claude: fermarsi e chiedere.
- Lavoro a fasi: alla fine di ogni fase fermarsi e aspettare "avanti".
- Testi importanti (CLAUDE.md, dati, valori, testi del sito) si mostrano per intero
  e si salvano solo dopo approvazione.
