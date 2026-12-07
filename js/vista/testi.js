// Testi brevi dell'interfaccia (approvati in Fase 4). I testi lunghi stanno in contenuti/
// e nelle schede di js/impianto.js.

export const testi = {
  statoFrigo: {
    spento: 'spento',
    avvio: 'in avvio',
    compressore_on: 'compressore acceso',
    pausa_termostato: 'in pausa: il freezer è abbastanza freddo e il termostato ha fermato il compressore.',
  },
  fase: {
    liquido: 'liquido',
    vapore: 'vapore',
    miscela: 'miscela di liquido e vapore',
  },
  scheda: {
    aCosaServe: 'A cosa serve',
    metafora: 'È come…',
    comeAppare: 'Come appare',
    doveSiTrova: 'Dove si trova',
    adesso: 'Adesso',
    entra: 'Entra',
    esce: 'Esce',
    dentro: 'Dentro',
    frigoristaLeggerebbe: 'Il frigorista leggerebbe',
    relativi: 'bar relativi',
    chiudi: 'Chiudi',
  },
  valori: {
    freezer: 'Freezer',
    pressioneBassa: 'Pressione bassa',
    pressioneAlta: 'Pressione alta',
    cop: 'Calore spostato per ogni unità di corrente (COP)',
    copNota: 'solo circuito, senza ventole',
    consumo: 'Il compressore consuma',
    inAvvio: 'in avvio',
    esempio: 'valore di esempio',
  },
  assoluti: 'bar assoluti',
  everest: {
    // nomi dei pulsanti, nell'ordine di luoghiEverest()
    luoghi: {
      mare: 'Mare',
      cortina: 'Cortina',
      monteBianco: 'Monte Bianco',
      everest: 'Everest',
      everestMisura: 'Everest (misura vera, 1981)',
      pentola: 'Pentola a pressione',
    },
    slider: 'Pressione dell\'aria',
    bolle: 'L\'acqua bolle a',
    grafico: 'Curva di ebollizione dell\'acqua',
    asseP: 'Pressione (bar assoluti)',
    asseT: 'Temperatura di ebollizione (°C)',
    didascalia: 'Ogni punto della curva dice: a questa pressione, l\'acqua bolle a questa temperatura. Il pallino è la pressione che hai scelto.',
  },
};
