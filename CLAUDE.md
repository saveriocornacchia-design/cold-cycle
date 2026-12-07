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
2. Frigorifero **combinato no-frost con freezer in basso** (il tipo più venduto in Europa):
   compressore, condensatore, valvola di laminazione (tubo capillare), evaporatore
   dietro la parete posteriore del freezer, con ventola.
   Vista 3D con modalità "raggi X": pannelli trasparenti, tubi visibili, refrigerante
   animato, colore dal blu (freddo) al rosso (caldo), bolle = vapore, gocce = liquido.
   Scheda per ogni componente.
3. Comandi: compressore acceso/spento, temperatura della stanza, porta del frigo aperta;
   per condizionatore e pompa di calore anche la temperatura esterna.
4. Condizionatore e pompa di calore (unità interna ed esterna): valvola a 4 vie,
   modalità estate e inverno.
5. Modalità avanzata (nascosta di default): diagramma pressione-entalpia (p-h) in 2D,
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
| Frigorifero                  | cella del freezer         | stanza                    |
| Condizionatore (estate)      | stanza                    | esterno                   |
| Pompa di calore (inverno)    | esterno                   | stanza                    |

Temperatura dell'ambiente controllato (bilancio di energia, niente timer fissi):
- Frigo: C · dT_cella/dt = Q_entrante(T stanza, porta aperta) − Q_frigorifero
  (Q_frigorifero solo con compressore acceso). La cella simulata è il freezer (−18 °C).
- UA e potenza del frigo sono tarati su combinati reali a R-600a presi da **EPREL**
  (banca dati UE delle etichette energetiche, https://eprel.ec.europa.eu/), calcolo in
  `dati/taratura-eprel.md`: P = E_annua / 8760 h, Q = P · COP, UA = Q / (T_prova − T_freezer).
- Condizionatore e pompa di calore: stessa logica per la stanza, con
  Q_entrante che dipende dalla temperatura esterna.
- Il termostato con isteresi legge questa temperatura calcolata.
- Porta aperta, temperatura stanza e temperatura esterna **non sono stati**:
  sono ingressi che cambiano il carico termico.
- Tutte le costanti (C, ΔT, τ, soglie del termostato, ...) stanno in `js/config.js`,
  ognuna con unità, motivazione e fonte.

### Macchina a stati
- **Frigo, on/off con isteresi**: `spento`, `avvio`, `compressore_on`, `pausa_termostato`.
  Il termostato si spegne sotto una soglia e si riaccende sopra un'altra.
  Dopo la pausa si ripassa da `avvio` (le pressioni devono separarsi di nuovo).
- **Split, inverter (modulante)**: `spento`, `avvio`, `regime`, `pausa_termostato`.
  Regolatore PI: Potenza = P_nom · limita(K · (errore + I / T_i), 30 %, 100 %),
  con K e T_i (tempo integrale) in `js/config.js`; I = errore accumulato nel tempo.
  errore = T_stanza − set-point d'estate, set-point − T_stanza d'inverno
  (positivo quando la stanza ha ancora bisogno dello split).
  Anti-windup: al 30 % e al 100 % I smette di crescere; I si azzera a compressore fermo
  e al cambio di modalità. D'inverno la stanza si stabilizza sul set-point (20 °C).
  Se anche al minimo la stanza va oltre il set-point di più dell'isteresi, il compressore
  si ferma (`pausa_termostato`) e riparte quando l'errore supera +isteresi.
  P_nom è il calore tolto alla stanza (estate) o portato nella stanza (inverno).
- Frigo: con la porta aperta la cella scambia con `uaPortaApertaTotale` (UA totale,
  non da sommare a quella a porta chiusa).
- Durante `avvio` il pannello mostra "in avvio" al posto di COP e potenza del compressore
  (in quei secondi le pressioni sono quasi uguali e il COP calcolato non ha senso per l'utente).
- Modalità (solo split): `estate`, `inverno`.
- L'avvio finisce quando la T di evaporazione arriva vicino al suo obiettivo.
  Tutte le transizioni dipendono dalla temperatura calcolata, mai da timer fissi.
- A compressore fermo il refrigerante migra verso il punto più freddo:
  la pressione diventa quella di saturazione alla temperatura del lato freddo.

### Fonti
- **Ogni valore numerico ha una fonte con link**, nel codice (commento) e,
  dove serve, nel sito.
- Solo fonti **consultabili gratis online**: NIST WebBook, documentazione CoolProp,
  EUR-Lex, articoli e pagine ad accesso libero.
  Niente ASHRAE Handbook né testi a pagamento.
- Un valore senza fonte gratuita è un **"valore di esempio"**: in `js/config.js` ha
  `esempio: true` e il link a un'issue aperta (etichetta `valore-da-verificare`), e nel sito
  compare con la dicitura "valore di esempio" (i numeri delle issue restano nelle issue,
  non compaiono nel sito).
- I numeri della documentazione non si scrivono a memoria: si verificano sulla fonte
  (es. NCBI E-utilities per gli abstract PubMed) prima di salvarli.

## Regole didattiche
- **Principio**: il pubblico ha 15 anni. Tutto ciò che il ragazzo vede deve essere corretto;
  ciò che non vede può essere semplificato. Non aggiungere complessità fisica che non cambia
  nulla a video.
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
- Ogni COP compare come "Calore spostato per ogni unità di corrente (COP)", con il
  suggerimento "solo circuito, senza ventole" (non è confrontabile con SEER/SCOP delle
  etichette, che sono medie stagionali con le ventole).
- I testi approvati per il sito stanno in `contenuti/` (scena Everest, glossario, legenda).
- Testi del sito e commenti nel codice in **italiano**.

## Vincoli tecnici
- HTML, CSS e JavaScript puri, moduli ES. Nessun framework, nessun build step,
  nessuna dipendenza npm (unica eccezione: three.js, vedi "Viste").
- L'impianto è descritto come **dati** (componenti, tubi, collegamenti, posizione 2D
  e posizione 3D) in `js/impianto.js`; il modello 3D e lo schema SVG sono **generati** da quei dati.
- Il comportamento è una **macchina a stati** con parametri in `js/config.js`.
  Curve e diagrammi sono **calcolati**, mai disegnati a mano.
- Schede dei componenti: pannello HTML sopra la vista (3D o schema), si aprono con tap,
  click e tastiera, sempre nello stesso pannello. Al passaggio del mouse il componente
  si evidenzia con un contorno e compare una piccola etichetta con il solo nome
  (niente scheda). Stessa regola nel 3D e nello schema 2D.
- Rispettare `prefers-reduced-motion`.
- Prestazioni: 60 fps su telefono medio (Chrome DevTools → Performance, CPU throttling 4x).
  Un solo loop `requestAnimationFrame` per tutta la pagina. In 3D nessuna geometria ricreata
  a ogni frame: si aggiornano solo colori, offset e posizioni. Nello schema SVG flusso con
  `stroke-dashoffset`, mai ridisegnare l'SVG a ogni frame.

## Viste
### Vista 3D (principale)
- Frigo combinato (freezer in basso) e split (unità interna ed esterna), ruotabili con dito,
  mouse e tastiera.
- Unica eccezione ai framework: three.js da CDN tramite importmap, versione fissata,
  senza build step.
- Modelli solo con primitive (box, cilindri, tubi), generati dalle `pos3d` di `js/impianto.js`;
  nessun modello scaricato.
- Modalità "raggi X": pannelli del mobile trasparenti, tubi visibili, refrigerante animato
  (blu → rosso con la temperatura, bolle = vapore, gocce = liquido).
- Bolle e gocce con `InstancedMesh` di three.js (una per le bolle, una per le gocce).
- Schede: pannello HTML sopra il canvas. Per la tastiera, una fila di pulsanti
  (uno per componente, nell'ordine del ciclo) apre le stesse schede.
- Legenda visibile anche in 3D.
### Schema 2D (fallback e vista accessibile)
- Schema SVG generato da `js/impianto.js`: stessi colori, stati e schede del 3D.
- Si attiva da solo sotto 30 fps, con `prefers-reduced-motion` o se three.js non si carica;
  pulsante "3D / schema" per passare a mano.
- Con `prefers-reduced-motion` il flusso è fermo: restano colori, bolle e gocce.
### Diagramma p-h
- 2D (SVG), nella modalità avanzata.
### Modello della vista (condiviso)
- `js/vista/modello-vista.js` traduce lo stato della simulazione in colore, fase e valori
  per ogni componente e tubo. Le viste 3D, 2D e p-h leggono solo questo: nessun calcolo
  fisico nelle viste. È testato con `node --test`.

## Struttura cartelle (prevista)
```
index.html
css/
js/
  impianto.js           dati dell'impianto
  config.js             parametri della macchina a stati e del modello dinamico
  stato.js              macchine a stati e modello dinamico
  fisica/proprieta.js   lettura e interpolazione delle tabelle
  fisica/ciclo.js       i 4 punti del ciclo, COP
  vista/                modello della vista, pannello schede, loop unico
  vista3d/              scena three.js, modelli a primitive, raggi X
  vista2d/              schema SVG generato e animazione
dati/tabelle/           JSON generati con CoolProp (committati)
dati/verifica-nist.md   confronto tabelle ↔ NIST (con punti-nist.json per i test)
dati/cicli-riferimento.json   4 punti dei cicli calcolati con CoolProp (per i test)
dati/taratura-eprel.md  taratura di UA e potenza del frigo
contenuti/              testi approvati per il sito
tools/                  script Python di sviluppo (requirements.txt con le versioni)
test/                   test con node --test
```

## Piano delle fasi
1. CLAUDE.md (fatta)
2. Modello dati, tabelle, configurazione (fatta)
3. Fisica e macchine a stati (fatta)
4. Guscio della pagina e scena Everest: index.html, layout, loop unico, pannello schede,
   legenda, glossario, scena Everest; `modello-vista.js` con test.
   Attivazione di GitHub Pages, per provare il sito sul telefono dalla prima pagina.
5. 3D frigo: modello a primitive, rotazione, raggi X, refrigerante animato, schede ed
   etichette, comandi (compressore, stanza, porta), "in avvio" al posto del COP.
   A fine fase: misura dei 60 fps (Chrome DevTools, CPU throttling 4x).
6. 3D split: unità interna ed esterna, valvola a 4 vie, estate/inverno, temperatura esterna.
   A fine fase: misura dei 60 fps (Chrome DevTools, CPU throttling 4x).
7. Schema 2D: SVG generato, pulsante 3D/schema, fallback automatico, misura dei 60 fps.
8. Modalità avanzata: diagramma p-h con campana calcolata e ciclo in tempo reale.
9. Sbrinamento della pompa di calore (#7), in 3D e nello schema.
10. Tre domande di verifica, revisione dei testi, accessibilità, prestazioni finali.

Se una misura dei 60 fps non regge: fermarsi e proporre le riduzioni prima di andare avanti.

## Comandi
- Server locale: `python -m http.server 8000 --bind 127.0.0.1`,
  poi apri http://127.0.0.1:8000/
- Test: `node --test`
- Script Python (solo se servono di nuovo): `python -m venv .venv`, poi
  `.venv\Scripts\python -m pip install -r tools\requirements.txt`, poi
  `.venv\Scripts\python tools\genera_tabelle.py` (tabelle),
  `tools\verifica_nist.py` (verifica NIST), `tools\calcola_cicli.py` (cicli di riferimento).
- Gli script Python scrivono i file con fine riga LF (`newline="\n"`).

## Test (node --test, senza dipendenze)
- Coerenza con la saturazione nelle zone bifase.
- La macchina a stati attraversa tutti gli stati.
- Ogni tubo collega componenti esistenti.
- Tabelle interpolate contro i punti NIST: entro 0,1 K e 0,5 %.
- Bilancio energetico: Q_condensatore = Q_evaporatore + W_compressore entro 1 %.
- COP (coefficiente di prestazione): 1 < COP < COP di Carnot (limite fisico).
- Ogni parametro di `js/config.js` ha unità, motivazione e fonte, oppure `esempio: true` con issue.
- I parametri del ciclo in `js/config.js` coincidono con quelli di `tools/calcola_cicli.py`.

## Workflow git
- Un ramo per fase (`fase-N-descrizione`), commit piccoli, push dopo ogni commit.
- PR per ogni fase, merge **squash**.
- Punti aperti → issue su GitHub.
- Email di commit: noreply GitHub, impostata nella config locale del repo.
- Se nel repo ci sono modifiche non fatte da Claude: fermarsi e chiedere.
- Se un test fallisce, prima di modificarlo fermati e spiegami perché il test sarebbe
  sbagliato e il codice giusto. Modifica il test solo dopo il mio ok.
- Lavoro a fasi: alla fine di ogni fase fermarsi e aspettare "avanti".
- Appena esiste una prima versione visibile (index.html in Fase 4, primo modello 3D in
  Fase 5), avviare il server locale e comunicare l'indirizzo, così l'utente la guarda
  mentre il lavoro continua.
- Il ramo di una fase si apre da `main` solo dopo il merge della PR della fase precedente
  (con il merge squash, un ramo aperto prima va in conflitto).
- Testi importanti (CLAUDE.md, dati, valori, testi del sito) si mostrano per intero
  e si salvano solo dopo approvazione.
