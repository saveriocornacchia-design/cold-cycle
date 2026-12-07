// Test delle macchine a stati e del modello dinamico (js/stato.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { config } from '../js/config.js';
import { creaFluido } from '../js/fisica/proprieta.js';
import {
  creaFrigorifero, passoFrigorifero, creaSplit, passoSplit, frazioneInverter, errore, aggiornaIntegrale,
} from '../js/stato.js';

const leggi = (percorso) => JSON.parse(readFileSync(new URL('../' + percorso, import.meta.url), 'utf8'));
const r600a = creaFluido(leggi('dati/tabelle/R600a.json'));
const r32 = creaFluido(leggi('dati/tabelle/R32.json'));
const K0 = 273.15;
const DT = 1; // s reali per passo
const ORA = 3600;

/** Controlli fisici validi a ogni passo in cui il compressore gira. */
function controllaFisica(x, nome) {
  if (!x.compressore) {
    assert.equal(x.potenzaElettrica, 0, `${nome}: consumo a compressore fermo`);
    return;
  }
  const c = x.ciclo;
  assert.equal(c.fuoriTabella, false, `${nome}: fuori tabella`);
  // bilancio: Q_condensatore = Q_evaporatore + W_compressore entro 1 %
  assert.ok(Math.abs(x.qCond - x.qEvap - x.potenzaElettrica) <= 0.01 * x.qCond, `${nome}: bilancio`);
  // limite fisico: 1 < COP < COP di Carnot
  assert.ok(c.copFreddo > 1 && c.copFreddo < c.copCarnotFreddo, `${nome}: COP freddo ${c.copFreddo}`);
  assert.ok(c.copCaldo > 1 && c.copCaldo < c.copCarnotCaldo, `${nome}: COP caldo ${c.copCaldo}`);
}

/** Simula per una durata (s) e restituisce lo stato finale e la sequenza degli stati attraversati. */
function simula(x, passo, ingressi, durata, nome) {
  const sequenza = [];
  for (let t = 0; t < durata; t += DT) {
    x = passo(x, ingressi, DT);
    controllaFisica(x, nome);
    if (sequenza.at(-1) !== x.stato) sequenza.push(x.stato);
  }
  return { x, sequenza };
}

// ------------------------------------------------------------------ frigorifero

const ingressiFrigo = { acceso: true, tStanza: K0 + 24, portaAperta: false };

test('frigo: attraversa tutti gli stati, e dopo la pausa ripassa da avvio', () => {
  const { sequenza } = simula(creaFrigorifero(config.frigorifero, r600a), passoFrigorifero, ingressiFrigo, 2 * ORA, 'frigo');
  assert.deepEqual(sequenza.slice(0, 5), ['avvio', 'compressore_on', 'pausa_termostato', 'avvio', 'compressore_on']);
  let x = creaFrigorifero(config.frigorifero, r600a);
  assert.equal(x.stato, 'spento');
  x = passoFrigorifero(x, { ...ingressiFrigo, acceso: false }, DT);
  assert.equal(x.stato, 'spento');
  assert.deepEqual(new Set([...sequenza, 'spento']), new Set(config.frigorifero.stati));
});

test('frigo: il termostato tiene la cella tra le due soglie', () => {
  const cfg = config.frigorifero;
  let x = simula(creaFrigorifero(cfg, r600a), passoFrigorifero, ingressiFrigo, ORA, 'frigo').x;
  for (let t = 0; t < 3 * ORA; t += DT) {
    x = passoFrigorifero(x, ingressiFrigo, DT);
    assert.ok(x.Tcella > cfg.setPoint.valore - cfg.isteresi.valore - 0.05, `troppo fredda: ${x.Tcella - K0} °C`);
    assert.ok(x.Tcella < cfg.setPoint.valore + cfg.isteresi.valore + 0.05, `troppo calda: ${x.Tcella - K0} °C`);
  }
});

test('frigo: le pause dipendono dalla stanza (più calda = compressore acceso più a lungo)', () => {
  /** Frazione di tempo con compressore acceso, a regime. */
  function frazioneAcceso(tStanza) {
    const ingressi = { ...ingressiFrigo, tStanza };
    let x = simula(creaFrigorifero(config.frigorifero, r600a), passoFrigorifero, ingressi, ORA, 'frigo').x;
    let acceso = 0;
    const durata = 6 * ORA;
    for (let t = 0; t < durata; t += DT) {
      x = passoFrigorifero(x, ingressi, DT);
      if (x.compressore) acceso += DT;
    }
    return acceso / durata;
  }
  assert.ok(frazioneAcceso(K0 + 32) > frazioneAcceso(K0 + 16));
});

test('frigo: con la porta aperta la cella si scalda anche a compressore acceso', () => {
  const ingressi = { ...ingressiFrigo, portaAperta: true };
  const { x, sequenza } = simula(creaFrigorifero(config.frigorifero, r600a), passoFrigorifero, ingressi, ORA, 'frigo porta');
  assert.ok(x.Tcella > config.frigorifero.setPoint.valore + 5);
  assert.equal(sequenza.includes('pausa_termostato'), false);
});

test('frigo: a compressore fermo le pressioni diventano quella di saturazione del lato freddo', () => {
  let x = simula(creaFrigorifero(config.frigorifero, r600a), passoFrigorifero, ingressiFrigo, 0.5 * ORA, 'frigo').x;
  assert.notEqual(x.stato, 'spento');
  const spento = { ...ingressiFrigo, acceso: false };
  x = simula(x, passoFrigorifero, spento, 0.5 * ORA, 'frigo spento').x;
  assert.equal(x.stato, 'spento');
  const pFreddo = r600a.pSat(Math.min(x.Tcella, spento.tStanza));
  assert.ok(Math.abs(x.pBassa / pFreddo - 1) < 0.005, 'p bassa');
  assert.ok(Math.abs(x.pAlta / pFreddo - 1) < 0.005, 'p alta');
});

test('frigo: a regime la pressione alta è più alta della bassa', () => {
  const { x } = simula(creaFrigorifero(config.frigorifero, r600a), passoFrigorifero, ingressiFrigo, 300, 'frigo');
  assert.equal(x.stato, 'compressore_on');
  assert.ok(x.pAlta > 5 * x.pBassa);
});

// ------------------------------------------------------------------ split

test('inverter: potenza proporzionale all\'errore, tra il minimo e il 100 %', () => {
  const cfg = config.split;
  assert.equal(errore('estate', K0 + 28, K0 + 27), 1);
  assert.equal(errore('inverno', K0 + 18, K0 + 20), 2);
  assert.equal(frazioneInverter(cfg, 1), 0.5); // 0,5 /K · 1 K
  assert.equal(frazioneInverter(cfg, 0), cfg.potenzaMinima.valore);
  assert.equal(frazioneInverter(cfg, -3), cfg.potenzaMinima.valore);
  assert.equal(frazioneInverter(cfg, 10), 1);
});

for (const [modalita, tEsterna] of [['estate', K0 + 35], ['inverno', K0 + 15]]) {
  test(`split ${modalita}: attraversa tutti gli stati, la stanza resta vicino al set-point`, () => {
    const cfg = config.split;
    const ingressi = { acceso: true, modalita, tEsterna };
    let x = creaSplit(cfg, r32, { modalita });
    assert.equal(x.stato, 'spento');
    const { x: fine, sequenza } = simula(x, passoSplit, ingressi, 8 * ORA, `split ${modalita}`);
    assert.deepEqual(sequenza.slice(0, 4), ['avvio', 'regime', 'pausa_termostato', 'avvio']);
    assert.deepEqual(new Set([...sequenza, 'spento']), new Set(cfg.stati));
    // dopo il primo transitorio la stanza non va oltre il set-point più dell'isteresi
    x = fine;
    const sp = cfg[modalita].setPoint.valore;
    for (let t = 0; t < 4 * ORA; t += DT) {
      x = passoSplit(x, ingressi, DT);
      assert.ok(errore(modalita, x.Tstanza, sp) > -cfg.isteresi.valore - 0.05, `stanza ${x.Tstanza - K0} °C`);
    }
  });
}

test('split: cambiare modalità a split acceso riporta in avvio', () => {
  const ingressi = { acceso: true, modalita: 'estate', tEsterna: K0 + 35 };
  let { x } = simula(creaSplit(config.split, r32), passoSplit, ingressi, 600, 'split');
  assert.equal(x.stato, 'regime');
  // set-point invernale sopra la stanza: c'è bisogno di scaldare, quindi riparte (non va in pausa)
  x = passoSplit(x, { ...ingressi, modalita: 'inverno', setPoint: x.Tstanza + 3 }, DT);
  assert.equal(x.stato, 'avvio');
});

test('split: d\'estate la batteria interna evapora, d\'inverno condensa (valvola a 4 vie)', () => {
  const cfg = config.split;
  for (const modalita of ['estate', 'inverno']) {
    const tEsterna = cfg[modalita].tEsternaIniziale.valore;
    const { x } = simula(creaSplit(cfg, r32, { modalita }), passoSplit, { acceso: true, modalita, tEsterna }, 600, modalita);
    if (modalita === 'estate') {
      assert.ok(Math.abs(x.Tevap - (x.Tstanza - cfg.dtBatteriaInterna.valore)) < 1);
      assert.ok(Math.abs(x.Tcond - (tEsterna + cfg.dtBatteriaEsterna.valore)) < 1);
    } else {
      assert.ok(Math.abs(x.Tevap - (tEsterna - cfg.dtBatteriaEsterna.valore)) < 1);
      assert.ok(Math.abs(x.Tcond - (x.Tstanza + cfg.dtBatteriaInterna.valore)) < 1);
    }
  }
});

test('split: spento, le pressioni si uguagliano al lato più freddo', () => {
  const ingressi = { acceso: true, modalita: 'inverno', tEsterna: K0 + 7 };
  let { x } = simula(creaSplit(config.split, r32, { modalita: 'inverno' }), passoSplit, ingressi, 600, 'split');
  x = simula(x, passoSplit, { ...ingressi, acceso: false }, 900, 'split spento').x;
  const pFreddo = r32.pSat(Math.min(x.Tstanza, ingressi.tEsterna));
  assert.ok(Math.abs(x.pBassa / pFreddo - 1) < 0.005);
  assert.ok(Math.abs(x.pAlta / pFreddo - 1) < 0.005);
});

test('regolatore PI: il termine integrale aumenta la potenza e rispetta i limiti', () => {
  const cfg = config.split;
  const Ti = cfg.tempoIntegrale.valore;
  // errore 1 K accumulato per T_i secondi: I / T_i = 1 K, quindi 0,5 · (1 + 1) = 100 %
  assert.equal(frazioneInverter(cfg, 1, Ti), 1);
  // errore nullo ma I / T_i = 1 K: resta solo il termine integrale, 0,5 · 1 = 50 % (dentro i limiti)
  assert.equal(frazioneInverter(cfg, 0, Ti), 0.5);
  assert.equal(frazioneInverter(cfg, 0, -10 * Ti), cfg.potenzaMinima.valore);
});

test('regolatore PI: anti-windup al 100 % e al minimo', () => {
  const cfg = config.split;
  // al 100 % con errore positivo I non cresce
  assert.equal(aggiornaIntegrale(cfg, 5, 0, 1), 0);
  // al minimo con errore negativo I non scende
  assert.equal(aggiornaIntegrale(cfg, -0.5, 0, 1), 0);
  // dentro i limiti I accumula l'errore: I + errore · dt
  assert.equal(aggiornaIntegrale(cfg, 1, 0, 10), 10);
});

test('split inverno: con il regolatore PI la stanza si stabilizza a 20 °C', () => {
  const cfg = config.split;
  const modalita = 'inverno';
  const ingressi = { acceso: true, modalita, tEsterna: cfg.inverno.tEsternaIniziale.valore };
  let { x } = simula(creaSplit(cfg, r32, { modalita }), passoSplit, ingressi, 3 * ORA, 'split inverno PI');
  assert.equal(cfg.inverno.setPoint.valore, K0 + 20);
  for (let t = 0; t < 3 * ORA; t += DT) {
    x = passoSplit(x, ingressi, DT);
    assert.equal(x.stato, 'regime');
    assert.ok(Math.abs(x.Tstanza - cfg.inverno.setPoint.valore) < 0.1, `stanza ${x.Tstanza - K0} °C`);
  }
});

test('frigo: con la porta aperta si usa l\'UA totale, non una somma', () => {
  const cfg = config.frigorifero;
  // cella ferma (compressore spento) alla temperatura della stanza meno 40 K: il flusso iniziale è UA · 40 K
  const tStanza = K0 + 22;
  const x0 = creaFrigorifero(cfg, r600a, { Tcella: tStanza - 40 });
  const dt = 1;
  const x1 = passoFrigorifero(x0, { acceso: false, tStanza, portaAperta: true }, dt);
  const potenza = ((x1.Tcella - x0.Tcella) * cfg.capacitaTermica.valore) / dt; // W entranti
  assert.ok(Math.abs(potenza / (cfg.uaPortaApertaTotale.valore * 40) - 1) < 0.01);
});
