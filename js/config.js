// Parametri della simulazione: macchine a stati e modello dinamico.
// Unità SI in tutto il file: K (anche le differenze di temperatura), Pa, W, J, J/K, W/K, s.
// Ogni parametro dice da dove viene:
//   - fonte: link a una fonte gratuita online, oppure
//   - esempio: true = "valore di esempio", con l'issue GitHub aperta per trovare una fonte.
// Il sito mostra la dicitura "valore di esempio" accanto ai valori con esempio: true.
// I valori del ciclo (ΔT, surriscaldamento, sottoraffreddamento, rendimento) devono coincidere
// con quelli di tools/calcola_cicli.py (i test lo controllano).

const K0 = 273.15; // 0 °C in kelvin

const ISSUE = 'https://github.com/saveriocornacchia-design/cold-cycle/issues/';
const REG_206_2012 = 'https://www.legislation.gov.uk/eur/2012/206/annex/II'; // Tabella 2
// Frigoriferi: gli stessi valori stanno in due regolamenti UE, con numeri di allegato diversi:
//   Reg. delegato (UE) 2019/2016, etichetta energetica: Allegato IV
//     https://eur-lex.europa.eu/eli/reg_del/2019/2016/oj
//   Reg. (UE) 2019/2019, progettazione ecocompatibile: Allegato III
//     https://eur-lex.europa.eu/eli/reg/2019/2019/oj
// Verificati sul testo UE originale ("as adopted") pubblicato da legislation.gov.uk (link qui sotto):
// EUR-Lex non risponde ai client automatici.
const REG_2019_2016 = 'https://www.legislation.gov.uk/eur/2019/2016/annex/IV/adopted'; // Allegato IV
const REG_2019_2019 = 'https://www.legislation.gov.uk/eur/2019/2019/annex/III/adopted'; // Allegato III

/** Crea un parametro con valore, unità e provenienza. */
function par(valore, unita, motivazione, provenienza) {
  return { valore, unita, motivazione, ...provenienza };
}
const esempio = (n) => ({ fonte: null, esempio: true, issue: ISSUE + n });
const fonte = (url) => ({ fonte: url, esempio: false });

export const config = {
  // 1 secondo sullo schermo = 60 secondi reali: senza accelerazione un ciclo del termostato
  // del frigo durerebbe circa 40 minuti.
  tempo: {
    accelerazione: par(60, '1', 'Rende visibili in pochi secondi fenomeni che durano minuti.', { fonte: null, esempio: false }),
  },

  frigorifero: {
    refrigerante: 'R600a',
    // Macchina a stati on/off: spento → avvio → compressore_on → pausa_termostato → avvio → ...
    // (dopo la pausa si ripassa da avvio: le pressioni devono separarsi di nuovo)
    stati: ['spento', 'avvio', 'compressore_on', 'pausa_termostato'],

    // --- Ambiente controllato: la cella del freezer ---
    // −18 °C: Tabella 3 ("Storage conditions and target temperature per compartment type"), riga del
    // vano congelatore a 4 stelle: Reg. 2019/2016 Allegato IV; identica nel Reg. 2019/2019 Allegato III.
    setPoint: par(K0 - 18, 'K', 'Temperatura di riferimento del freezer a 4 stelle (Reg. UE 2019/2016, Allegato IV, Tabella 3; uguale nel Reg. UE 2019/2019, Allegato III, Tabella 3).', fonte(REG_2019_2016)),
    isteresi: par(1, 'K', 'Il compressore si ferma a −19 °C e riparte a −17 °C: evita accensioni continue.', esempio(4)),
    // Prove di consumo a 16 °C e 32 °C: Reg. 2019/2016 Allegato IV punto 3(a); Reg. 2019/2019 Allegato III punto 3(a).
    tStanzaIniziale: par(K0 + 24, 'K', 'Media delle due prove di consumo a 16 °C e 32 °C (Reg. UE 2019/2016, Allegato IV, punto 3, lettera a).', fonte(REG_2019_2016)),
    // Classi climatiche SN 10–32 °C, N 16–32 °C, ST 16–38 °C, T 16–43 °C:
    // Reg. 2019/2016 Allegato IV punto 1(j); Reg. 2019/2019 Allegato III punto 1(i).
    tStanzaMin: par(K0 + 10, 'K', 'Limite basso dello slider (classe climatica SN: da 10 a 32 °C; Reg. UE 2019/2019, Allegato III, punto 1, lettera i).', fonte(REG_2019_2019)),
    tStanzaMax: par(K0 + 43, 'K', 'Limite alto dello slider (classe climatica T: da 16 a 43 °C; Reg. UE 2019/2019, Allegato III, punto 1, lettera i).', fonte(REG_2019_2019)),

    // --- Bilancio della cella: C · dT/dt = UA · (T_stanza − T_cella) − Q_frigorifero ---
    capacitaTermica: par(30e3, 'J/K', 'Circa 10 kg di cibo congelato più le pareti interne.', esempio(4)),
    uaPortaChiusa: par(1.0, 'W/K', 'PROVVISORIO: da tarare sui consumi reali EPREL.', esempio(8)),
    // UA TOTALE a porta aperta (sostituisce uaPortaChiusa, non si somma): 1 W/K delle pareti + 10 W/K della porta.
    uaPortaApertaTotale: par(11, 'W/K', 'Con la porta aperta entra molto più calore: più di quanto il compressore riesca a togliere.', esempio(4)),
    potenzaFrigorifera: par(100, 'W', 'PROVVISORIO: calore tolto dalla cella a compressore acceso, da tarare su EPREL.', esempio(8)),

    // --- Ciclo frigorifero (vedi tools/calcola_cicli.py) ---
    dtEvap: par(8, 'K', 'T evaporazione = T cella − ΔT: il refrigerante deve essere più freddo dell\'aria.', esempio(2)),
    dtCond: par(15, 'K', 'T condensazione = T stanza + ΔT: il refrigerante deve essere più caldo dell\'aria.', esempio(2)),
    surriscaldamento: par(5, 'K', 'Il vapore esce dall\'evaporatore un po\' più caldo della sua T di ebollizione.', esempio(3)),
    sottoraffreddamento: par(3, 'K', 'Il liquido esce dal condensatore un po\' più freddo della sua T di ebollizione.', esempio(3)),
    rendimentoIsentropico: par(0.6, '1', 'Quanto il compressore reale si avvicina a quello ideale.', esempio(3)),

    // --- Dinamica degli scambiatori: dT/dt = (T_obiettivo − T) / τ ---
    tau: par(60, 's', 'Le temperature di evaporazione e condensazione si assestano in circa un minuto reale.', esempio(4)),
    // L'avvio finisce quando T evaporazione è entro questa distanza dal suo obiettivo (nessun timer fisso).
    sogliaFineAvvio: par(0.5, 'K', 'Criterio per dire che il circuito è "a regime".', esempio(4)),
    // A compressore fermo il refrigerante migra verso il punto più freddo e lì condensa:
    // la pressione diventa quella di saturazione alla temperatura del lato freddo.
  },

  split: {
    refrigerante: 'R32',
    // Inverter: la potenza si adatta. Se anche al minimo la stanza supera il set-point
    // (troppo fredda d'estate, troppo calda d'inverno), il compressore si ferma.
    // spento → avvio → regime → pausa_termostato → avvio → ...
    stati: ['spento', 'avvio', 'regime', 'pausa_termostato'],
    modalita: ['estate', 'inverno'],

    // --- Condizioni di riferimento (Reg. UE 206/2012, Allegato II, Tabella 2) ---
    estate: {
      tEsternaIniziale: par(K0 + 35, 'K', 'Condizione di prova in raffreddamento, esterno.', fonte(REG_206_2012)),
      tStanzaIniziale: par(K0 + 30, 'K', 'Stanza calda all\'accensione.', esempio(4)),
      setPoint: par(K0 + 27, 'K', 'Condizione di prova in raffreddamento, interno.', fonte(REG_206_2012)),
    },
    inverno: {
      tEsternaIniziale: par(K0 + 7, 'K', 'Condizione di prova in riscaldamento, esterno.', fonte(REG_206_2012)),
      tStanzaIniziale: par(K0 + 15, 'K', 'Stanza fredda all\'accensione.', esempio(4)),
      setPoint: par(K0 + 20, 'K', 'Condizione di prova in riscaldamento, interno.', fonte(REG_206_2012)),
    },
    tEsternaMin: par(K0 - 10, 'K', 'Limite basso dello slider: T di progetto in riscaldamento, clima medio (Tabella 3).', fonte(REG_206_2012)),
    tEsternaMax: par(K0 + 40, 'K', 'Limite alto dello slider.', esempio(4)),

    // --- Bilancio della stanza: C · dT/dt = UA · (T_esterna − T_stanza) ± Q_split ---
    capacitaTermica: par(1e6, 'J/K', 'Aria e mobili di una stanza di circa 30 m².', esempio(4)),
    ua: par(100, 'W/K', 'Calore che passa da muri e finestre per ogni grado di differenza.', esempio(4)),

    // --- Inverter, regolatore PI: P = P_nom · limita(K · (errore + I / T_i), minimo, 1) ---
    // errore = T_stanza − set-point d'estate, set-point − T_stanza d'inverno (K):
    // positivo quando la stanza ha ancora bisogno dello split.
    // I = errore accumulato nel tempo (K·s): toglie lo scarto che il solo termine K · errore lascia.
    // Anti-windup: I non cresce quando la potenza è già al minimo o al 100 %.
    potenzaNominale: par(3500, 'W', 'Calore spostato a piena potenza (taglia "12 000 BTU/h").', esempio(5)),
    guadagno: par(0.5, '1/K', 'Con questo valore a 2 K dal set-point lo split va a piena potenza.', esempio(4)),
    tempoIntegrale: par(1800, 's', 'Ogni 30 minuti con 1 K di errore il termine integrale aggiunge quanto il termine proporzionale.', esempio(4)),
    potenzaMinima: par(0.30, '1', 'Sotto il 30 % della nominale l\'inverter non scende: resta al minimo.', esempio(4)),
    // Pausa: errore < −isteresi (stanza oltre il set-point); ripartenza: errore > +isteresi.
    isteresi: par(1, 'K', 'Il compressore si ferma quando la stanza va oltre il set-point di 1 K e riparte quando torna indietro di 1 K dall\'altra parte.', esempio(4)),

    // --- Ciclo (vedi tools/calcola_cicli.py). Le batterie sono le stesse nelle due stagioni,
    //     quindi ogni batteria ha lo stesso ΔT sia quando evapora sia quando condensa. ---
    dtBatteriaInterna: par(17, 'K', 'Distanza tra refrigerante e aria della stanza.', esempio(2)),
    dtBatteriaEsterna: par(10, 'K', 'Distanza tra refrigerante e aria esterna.', esempio(2)),
    surriscaldamento: par(5, 'K', 'Come nel frigo.', esempio(3)),
    sottoraffreddamento: par(3, 'K', 'Come nel frigo.', esempio(3)),
    rendimentoIsentropico: par(0.7, '1', 'Compressori degli split più efficienti di quelli dei frigo.', esempio(3)),
    tau: par(60, 's', 'Come nel frigo.', esempio(4)),
    sogliaFineAvvio: par(0.5, 'K', 'Come nel frigo.', esempio(4)),
  },

  // --- Vista: come si mostrano i valori (scelte di presentazione, non valori fisici) ---
  vista: {
    // Scala dei colori del refrigerante: blu alla T minima, rosso alla T massima.
    // Fuori scala il colore resta blu pieno o rosso pieno.
    scalaTMin: par(K0 - 30, 'K', 'Sotto la T più fredda dei cicli: evaporazione del frigo a −26 °C, della pompa di calore a −20 °C con −10 °C fuori.', { fonte: null, esempio: false }),
    scalaTMax: par(K0 + 100, 'K', 'Sopra la T più calda dei cicli: uscita del compressore d\'inverno a 90,8 °C (dati/cicli-riferimento.json).', { fonte: null, esempio: false }),
    // Colori della scala (sRGB), interpolati nello spazio OKLab (passaggi di colore uniformi
    // all'occhio): https://bottosson.github.io/posts/oklab/
    // Blu → viola → rosso: non passa dal verde e dal giallo, che non dicono "caldo" o "freddo".
    coloriScala: ['#1d4ed8', '#7e22ce', '#dc2626'],

    // Simulazione in tempo reale
    passoMassimo: par(1, 's', 'Passo massimo della simulazione (tempo reale): molto più piccolo di τ = 60 s.', { fonte: null, esempio: false }),
    saltoMassimo: par(6, 's', 'Dopo una pausa (scheda del browser in background) la simulazione avanza al massimo di 6 s reali, non di minuti.', { fonte: null, esempio: false }),

    // Scena Everest: limiti dello slider, dentro la tabella dell'acqua (0,12–2,70 bar)
    everestPMin: par(0.15e5, 'Pa', 'Sotto la pressione dell\'Everest (0,314 bar).', { fonte: null, esempio: false }),
    everestPMax: par(2.5e5, 'Pa', 'Sopra la pentola a pressione (2,0 bar).', { fonte: null, esempio: false }),

    // Pressione relativa (quella dei manometri dei frigoristi) = assoluta − pressione atmosferica.
    pAtmosfera: par(101325, 'Pa', 'Pressione atmosferica standard al livello del mare (1,01325 bar), la stessa della scena Everest.', fonte('https://ntrs.nasa.gov/citations/19770009539')),

    // Cifre decimali a video (come nella tabella approvata della scena Everest)
    decimaliTemperatura: par(1, '1', 'Temperature in °C con un decimale.', { fonte: null, esempio: false }),
    decimaliPressione: par(2, '1', 'Pressioni in bar con due decimali.', { fonte: null, esempio: false }),
  },

  // --- Vista 3D: scelte di presentazione (non valori fisici) ---
  vista3d: {
    // three.js da CDN, versione fissata (CLAUDE.md, "Viste"): vedi l'importmap in index.html.
    versioneThree: '0.187.0',
    // Mobile del frigo combinato: le stesse misure del commento in js/impianto.js.
    mobileLarghezza: par(0.60, 'm', 'Larghezza tipica di un combinato da libera installazione.', { fonte: null, esempio: false }),
    mobileProfondita: par(0.65, 'm', 'Profondità tipica di un combinato da libera installazione.', { fonte: null, esempio: false }),
    mobileAltezza: par(1.85, 'm', 'Altezza tipica di un combinato da libera installazione.', { fonte: null, esempio: false }),
    altezzaFreezer: par(0.75, 'm', 'Il freezer occupa la parte bassa, fino a 0,75 m.', { fonte: null, esempio: false }),
    diametroTubo: par(0.012, 'm', 'Tubi disegnati un po\' più grossi del vero (circa 6 mm), per vederli bene.', { fonte: null, esempio: false }),
    angoloCamera: par(40, '°', 'Apertura verticale della telecamera: poca distorsione prospettica.', { fonte: null, esempio: false }),
    // Movimento sullo schermo (scelte di presentazione: il refrigerante vero corre molto più veloce)
    velocitaFlusso: par(0.15, 'm/s', 'Bolle e gocce avanzano di 15 cm al secondo: abbastanza lente da seguirle con gli occhi.', { fonte: null, esempio: false }),
    distanzaSegni: par(0.035, 'm', 'Una bolla o una goccia ogni 3,5 cm di tubo: si vedono bene senza affollare.', { fonte: null, esempio: false }),
    grandezzaSegni: par(1.4, '1', 'Raggio di bolle e gocce rispetto al raggio del tubo: escono un po\' dal tubo e si vedono.', { fonte: null, esempio: false }),
    velocitaVentola: par(12, 'rad/s', 'Circa 2 giri al secondo sullo schermo: si vede che gira.', { fonte: null, esempio: false }),
  },

  // --- Scena Everest (testo approvato: contenuti/scena-everest.md) ---
  // Formula della quota (atmosfera standard): p = p0 · (1 − L · h / T0)^n
  // U.S. Standard Atmosphere 1976, NASA: https://ntrs.nasa.gov/citations/19770009539
  // p0 = config.vista.pAtmosfera (101 325 Pa).
  everest: {
    gradienteTermico: par(0.0065, 'K/m', 'L: di quanto si raffredda l\'aria per ogni metro di salita (6,5 °C ogni chilometro).', fonte('https://ntrs.nasa.gov/citations/19770009539')),
    tMare: par(288.15, 'K', 'T0: temperatura media al livello del mare (15 °C).', fonte('https://ntrs.nasa.gov/citations/19770009539')),
    esponente: par(5.256, '1', 'n: viene da peso e temperatura dell\'aria.', fonte('https://ntrs.nasa.gov/citations/19770009539')),
    luoghi: {
      mare: par(0, 'm', 'Livello del mare.', fonte('https://ntrs.nasa.gov/citations/19770009539')),
      cortina: par(1224, 'm', 'Quota del centro abitato di Cortina d\'Ampezzo.', fonte('https://it.wikipedia.org/wiki/Cortina_d%27Ampezzo')),
      monteBianco: par(4807, 'm', 'Quota del Monte Bianco (4807,3 m, misura di dicembre 2025), arrotondata al metro.', fonte('https://it.wikipedia.org/wiki/Monte_Bianco')),
      everest: par(8848, 'm', 'Quota dell\'Everest (West et al. 1983).', fonte('https://pubmed.ncbi.nlm.nih.gov/6863078/')),
    },
    // Misura in vetta all'Everest (ottobre 1981): 253 Torr. 1 Torr = 101 325 / 760 Pa (definizione).
    torrMisurati: par(253, 'Torr', 'Pressione misurata in vetta all\'Everest (West et al. 1983).', fonte('https://pubmed.ncbi.nlm.nih.gov/6863078/')),
    pentola: par(2.0e5, 'Pa', 'Pressione assoluta dentro una pentola a pressione.', esempio(12)),
  },

  // Testo mostrato accanto a ogni COP nel sito.
  testoCop: 'COP del solo circuito, senza ventole',
};
