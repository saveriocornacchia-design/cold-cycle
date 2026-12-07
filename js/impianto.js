// Dati degli impianti: componenti, strumenti di misura, tubi e collegamenti.
// Lo schema SVG (vista 2D) e la vista 3D sono GENERATI da questi dati: qui non c'è nessun disegno.
//
// Convenzioni
// - pos2d: coordinate nello schema 2D, in unità del viewBox SVG (0..800 in orizzontale, 0..500 in verticale).
// - pos3d: posizione indicativa in metri per la vista 3D.
//     Frigo: origine al centro della base, sul lato anteriore; x verso destra, y verso l'alto,
//     z negativo verso il retro. Mobile 0,60 × 0,65 × 1,85 m, freezer in basso (da 0 a 0,75 m).
//     Split: ogni componente indica la sua unità ('interna' o 'esterna'); l'origine è il centro
//     della base di quella unità, con lo stesso orientamento degli assi.
// - tubi: 'da' e 'a' sono i componenti collegati, nel verso del flusso (per lo split: in estate).
//   'zona' dice in che stato è il refrigerante nel tubo:
//     'surriscaldato'    = vapore più caldo della sua temperatura di ebollizione
//     'sottoraffreddato' = liquido più freddo della sua temperatura di ebollizione
//     'bifase'           = liquido e vapore insieme (sulla curva di saturazione)
// - simbolo: chiave del simbolo nella legenda (vedi contenuti/legenda.md).

/** Frigorifero combinato no-frost, freezer in basso, R-600a. */
export const frigorifero = {
  id: 'frigorifero',
  refrigerante: 'R600a',
  tabella: 'dati/tabelle/R600a.json',
  componenti: [
    {
      id: 'compressore',
      tipo: 'compressore',
      nome: 'Compressore',
      simbolo: 'compressore',
      aCosaServe: 'Aspira il vapore freddo che arriva dal freezer e lo schiaccia. Così il vapore diventa caldo e ad alta pressione. È l\'unica parte che consuma corrente.',
      metafora: 'Come una pompa da bicicletta: quando comprimi l\'aria, la pompa si scalda.',
      comeAppare: 'Una specie di pentola nera chiusa, grande come un melone, da cui escono due tubi.',
      doveSiTrova: 'Dietro il frigo, in basso, in un vano aperto. A volte lo senti ronzare.',
      pos2d: { x: 680, y: 250 },
      pos3d: { x: 0.15, y: 0.12, z: -0.60 },
    },
    {
      id: 'condensatore',
      tipo: 'scambiatore',
      ruolo: 'condensatore',
      nome: 'Condensatore',
      simbolo: 'serpentina',
      aCosaServe: 'Qui il vapore caldo cede calore all\'aria della cucina e torna liquido (condensa).',
      metafora: 'Come il vapore della doccia che si posa sullo specchio freddo e diventa goccioline.',
      comeAppare: 'Un tubo nero piegato a zig-zag, con tanti fili sottili saldati sopra per scambiare più calore.',
      doveSiTrova: 'Sul retro del frigo. Se lo tocchi mentre il frigo lavora, è tiepido.',
      pos2d: { x: 400, y: 90 },
      pos3d: { x: 0, y: 1.00, z: -0.68 },
    },
    {
      id: 'capillare',
      tipo: 'laminazione',
      nome: 'Tubo capillare (valvola di laminazione)',
      simbolo: 'laminazione',
      aCosaServe: 'È un tubicino sottilissimo e lungo. Il liquido fa fatica a passarci: all\'uscita la pressione crolla, il liquido comincia a bollire e diventa freddissimo.',
      metafora: 'Come la bomboletta spray: appena il gas esce dall\'ugello si raffredda.',
      comeAppare: 'Un tubo di rame sottile come uno spaghetto, spesso arrotolato.',
      doveSiTrova: 'Dietro il frigo, lungo il retro, attaccato al tubo che torna al compressore.',
      pos2d: { x: 120, y: 250 },
      pos3d: { x: -0.20, y: 0.60, z: -0.64 },
    },
    {
      id: 'evaporatore',
      tipo: 'scambiatore',
      ruolo: 'evaporatore',
      nome: 'Evaporatore',
      simbolo: 'serpentina',
      aCosaServe: 'Qui il refrigerante bolle a circa −26 °C. Per bollire ha bisogno di calore e lo prende dall\'aria del freezer, che così si raffredda.',
      metafora: 'Come il sudore che evapora dalla pelle: per evaporare si porta via il calore e tu senti fresco.',
      comeAppare: 'Un blocco di tubi e lamelle di alluminio, come un piccolo radiatore.',
      doveSiTrova: 'Nascosto dietro la parete in fondo al freezer: non lo vedi.',
      pos2d: { x: 400, y: 410 },
      pos3d: { x: 0, y: 0.45, z: -0.55 },
    },
    {
      id: 'ventola_freezer',
      tipo: 'ventola',
      nome: 'Ventola del freezer',
      simbolo: 'ventola',
      aCosaServe: 'Spinge l\'aria del freezer contro l\'evaporatore e poi nei cassetti. Così il freddo arriva dappertutto e non si forma ghiaccio sulle pareti (no-frost, "senza brina").',
      metafora: 'Come un ventilatore davanti a una bacinella di ghiaccio.',
      comeAppare: 'Una piccola ventola di plastica, grande come un palmo.',
      doveSiTrova: 'Dietro la parete in fondo al freezer, sopra l\'evaporatore.',
      pos2d: { x: 520, y: 450 },
      pos3d: { x: 0, y: 0.65, z: -0.50 },
    },
  ],
  // Strumenti: non fanno parte del circuito, leggono i valori su un tubo.
  strumenti: [
    {
      id: 'manometro_bassa',
      tipo: 'manometro',
      nome: 'Manometro di bassa pressione',
      simbolo: 'manometro',
      suTubo: 'aspirazione',
      pos2d: { x: 600, y: 380 },
    },
    {
      id: 'manometro_alta',
      tipo: 'manometro',
      nome: 'Manometro di alta pressione',
      simbolo: 'manometro',
      suTubo: 'mandata',
      pos2d: { x: 600, y: 120 },
    },
  ],
  tubi: [
    { id: 'mandata', da: 'compressore', a: 'condensatore', zona: 'surriscaldato', pressione: 'alta' },
    { id: 'liquido', da: 'condensatore', a: 'capillare', zona: 'sottoraffreddato', pressione: 'alta' },
    { id: 'bifase', da: 'capillare', a: 'evaporatore', zona: 'bifase', pressione: 'bassa' },
    { id: 'aspirazione', da: 'evaporatore', a: 'compressore', zona: 'surriscaldato', pressione: 'bassa' },
  ],
};

/** Condizionatore / pompa di calore split (unità interna + unità esterna), R-32, inverter. */
export const split = {
  id: 'split',
  refrigerante: 'R32',
  tabella: 'dati/tabelle/R32.json',
  modalita: ['estate', 'inverno'],
  componenti: [
    {
      id: 'compressore',
      tipo: 'compressore',
      nome: 'Compressore',
      simbolo: 'compressore',
      unita: 'esterna',
      aCosaServe: 'Schiaccia il vapore e lo fa diventare caldo e ad alta pressione. È "inverter": può girare piano o veloce a seconda di quanto freddo o caldo serve.',
      metafora: 'Come un ciclista che pedala più forte in salita e piano in pianura.',
      comeAppare: 'Un cilindro nero chiuso, alto come una bottiglia da un litro e mezzo.',
      doveSiTrova: 'Dentro l\'unità esterna, in basso.',
      pos2d: { x: 560, y: 90 },
      pos3d: { x: -0.20, y: 0.15, z: 0 },
    },
    {
      id: 'valvola4vie',
      tipo: 'valvola4vie',
      nome: 'Valvola a 4 vie',
      simbolo: 'valvola4vie',
      unita: 'esterna',
      aCosaServe: 'Decide dove va il vapore caldo che esce dal compressore: d\'estate verso l\'unità esterna, d\'inverno verso l\'unità interna. Così lo stesso apparecchio raffredda o scalda.',
      metafora: 'Come uno scambio dei binari: il treno è lo stesso, cambia solo la strada.',
      comeAppare: 'Un cilindretto di ottone con quattro tubi attaccati e una bobina elettrica.',
      doveSiTrova: 'Dentro l\'unità esterna, vicino al compressore.',
      pos2d: { x: 400, y: 90 },
      pos3d: { x: -0.20, y: 0.35, z: 0.05 },
    },
    {
      id: 'batteria_esterna',
      tipo: 'scambiatore',
      ruolo: { estate: 'condensatore', inverno: 'evaporatore' },
      nome: 'Batteria esterna (scambiatore)',
      simbolo: 'serpentina',
      unita: 'esterna',
      aCosaServe: 'D\'estate butta fuori il calore preso in casa (fa da condensatore). D\'inverno prende calore dall\'aria esterna, anche se è fredda (fa da evaporatore).',
      metafora: 'Come un termosifone che può anche "bere" calore invece di darlo.',
      comeAppare: 'Una grata di lamelle di alluminio sottilissime, dietro la ventola.',
      doveSiTrova: 'Nell\'unità esterna, sul balcone o sul muro fuori casa.',
      pos2d: { x: 680, y: 250 },
      pos3d: { x: 0, y: 0.30, z: -0.12 },
    },
    {
      id: 'ventola_esterna',
      tipo: 'ventola',
      nome: 'Ventola esterna',
      simbolo: 'ventola',
      unita: 'esterna',
      aCosaServe: 'Fa passare tanta aria esterna attraverso la batteria, per scambiare più calore.',
      metafora: 'Come soffiare sulla minestra per raffreddarla prima.',
      comeAppare: 'La grande elica che vedi girare dietro la griglia dell\'unità esterna.',
      doveSiTrova: 'Sul davanti dell\'unità esterna.',
      pos2d: { x: 760, y: 250 },
      pos3d: { x: 0.12, y: 0.30, z: 0.05 },
    },
    {
      id: 'valvola_espansione',
      tipo: 'laminazione',
      nome: 'Valvola di espansione (valvola di laminazione)',
      simbolo: 'laminazione',
      unita: 'esterna',
      aCosaServe: 'Lascia passare il liquido da un foro piccolissimo: la pressione crolla e il liquido diventa freddo. Un motorino la apre o la chiude a seconda delle necessità.',
      metafora: 'Come il rubinetto quasi chiuso: l\'acqua passa, ma a fatica.',
      comeAppare: 'Un corpo di ottone grande come un pollice, con un motorino sopra.',
      doveSiTrova: 'Dentro l\'unità esterna.',
      pos2d: { x: 400, y: 420 },
      pos3d: { x: -0.30, y: 0.25, z: 0.05 },
    },
    {
      id: 'batteria_interna',
      tipo: 'scambiatore',
      ruolo: { estate: 'evaporatore', inverno: 'condensatore' },
      nome: 'Batteria interna (scambiatore)',
      simbolo: 'serpentina',
      unita: 'interna',
      aCosaServe: 'D\'estate il refrigerante ci bolle dentro e prende calore dalla stanza (evaporatore). D\'inverno ci condensa e scalda la stanza (condensatore).',
      metafora: 'D\'estate è come una borsa del ghiaccio, d\'inverno come una borsa dell\'acqua calda.',
      comeAppare: 'Lamelle di alluminio fittissime, che vedi se alzi il coperchio dell\'unità interna.',
      doveSiTrova: 'Nell\'unità interna, appesa al muro in alto.',
      pos2d: { x: 120, y: 250 },
      pos3d: { x: 0, y: 0.15, z: 0 },
    },
    {
      id: 'ventola_interna',
      tipo: 'ventola',
      nome: 'Ventola interna',
      simbolo: 'ventola',
      unita: 'interna',
      aCosaServe: 'Aspira l\'aria della stanza, la fa passare sulla batteria e la soffia fuori fresca (estate) o calda (inverno).',
      metafora: 'Come un phon, che però può soffiare anche aria fresca.',
      comeAppare: 'Un lungo cilindro a pale, largo quanto l\'unità interna.',
      doveSiTrova: 'Nell\'unità interna, sotto la batteria.',
      pos2d: { x: 40, y: 250 },
      pos3d: { x: 0, y: 0.08, z: 0.05 },
    },
  ],
  strumenti: [
    {
      id: 'manometro_bassa',
      tipo: 'manometro',
      nome: 'Manometro di bassa pressione',
      simbolo: 'manometro',
      suTubo: 'aspirazione',
      pos2d: { x: 480, y: 170 },
    },
    {
      id: 'manometro_alta',
      tipo: 'manometro',
      nome: 'Manometro di alta pressione',
      simbolo: 'manometro',
      suTubo: 'mandata',
      pos2d: { x: 480, y: 30 },
    },
  ],
  // 'da' e 'a' sono il verso del flusso in ESTATE. In inverno, sui tubi con verso 'inverso',
  // il flusso si rovescia (mandata e aspirazione non cambiano mai verso).
  tubi: [
    { id: 'mandata', da: 'compressore', a: 'valvola4vie', zona: { estate: 'surriscaldato', inverno: 'surriscaldato' }, verso: { inverno: 'uguale' } },
    { id: 'aspirazione', da: 'valvola4vie', a: 'compressore', zona: { estate: 'surriscaldato', inverno: 'surriscaldato' }, verso: { inverno: 'uguale' } },
    { id: 'tubo_esterna', da: 'valvola4vie', a: 'batteria_esterna', zona: { estate: 'surriscaldato', inverno: 'surriscaldato' }, verso: { inverno: 'inverso' } },
    { id: 'linea_esterna_valvola', da: 'batteria_esterna', a: 'valvola_espansione', zona: { estate: 'sottoraffreddato', inverno: 'bifase' }, verso: { inverno: 'inverso' } },
    { id: 'linea_valvola_interna', da: 'valvola_espansione', a: 'batteria_interna', zona: { estate: 'bifase', inverno: 'sottoraffreddato' }, verso: { inverno: 'inverso' } },
    { id: 'tubo_interna', da: 'batteria_interna', a: 'valvola4vie', zona: { estate: 'surriscaldato', inverno: 'surriscaldato' }, verso: { inverno: 'inverso' } },
  ],
  // Come la valvola a 4 vie collega i suoi quattro tubi in ciascuna modalità.
  valvola4vie: {
    componente: 'valvola4vie',
    collegamenti: {
      estate: [['mandata', 'tubo_esterna'], ['tubo_interna', 'aspirazione']],
      inverno: [['mandata', 'tubo_interna'], ['tubo_esterna', 'aspirazione']],
    },
  },
};

export const impianti = { frigorifero, split };
