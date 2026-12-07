// Test del modello della vista (js/vista/modello-vista.js) e del loop (js/vista/loop.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { config } from '../js/config.js';
import { frigorifero, split } from '../js/impianto.js';
import { creaFluido } from '../js/fisica/proprieta.js';
import { creaFrigorifero, passoFrigorifero, creaSplit, passoSplit } from '../js/stato.js';
import {
  modelloVista, coloreTemperatura, formattaTemperatura, formattaPressione,
} from '../js/vista/modello-vista.js';
import { passiDelFrame, creaLoop } from '../js/vista/loop.js';

const leggi = (percorso) => JSON.parse(readFileSync(new URL('../' + percorso, import.meta.url), 'utf8'));
const r600a = creaFluido(leggi('dati/tabelle/R600a.json'));
const r32 = creaFluido(leggi('dati/tabelle/R32.json'));
const K0 = 273.15;
const cv = config.vista;

/** Simula per una durata (s reali) con passi di 1 s. */
function simula(x, passo, ingressi, durata) {
  for (let t = 0; t < durata; t += 1) x = passo(x, ingressi, 1);
  return x;
}
const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;

// ---------------------------------------------------------------- colori e testo

test('colori: blu alla T minima, viola a metà, rosso alla T massima; fuori scala resta pieno', () => {
  const [blu, viola, rosso] = cv.coloriScala;
  const Tmin = cv.scalaTMin.valore;
  const Tmax = cv.scalaTMax.valore;
  assert.equal(coloreTemperatura(Tmin, cv), rgb(blu));
  assert.equal(coloreTemperatura((Tmin + Tmax) / 2, cv), rgb(viola));
  assert.equal(coloreTemperatura(Tmax, cv), rgb(rosso));
  assert.equal(coloreTemperatura(Tmin - 50, cv), rgb(blu));
  assert.equal(coloreTemperatura(Tmax + 50, cv), rgb(rosso));
});

test('testo a video: °C con un decimale, bar con due, virgola e vero segno meno', () => {
  assert.equal(formattaTemperatura(K0 - 18, cv), '−18,0 °C');
  assert.equal(formattaTemperatura(K0 + 70.24, cv), '70,2 °C');
  assert.equal(formattaTemperatura(K0 - 0.01, cv), '0,0 °C');
  assert.equal(formattaPressione(55895.4, cv), '0,56 bar');
  assert.equal(formattaPressione(-45429.6, cv), '−0,45 bar');
});

// ---------------------------------------------------------------- frigorifero

const ingressiFrigo = { acceso: true, tStanza: K0 + 24, portaAperta: false };

test('frigo acceso: ogni tubo mostra il suo punto del ciclo', () => {
  const sim = simula(creaFrigorifero(config.frigorifero, r600a), passoFrigorifero, ingressiFrigo, 300);
  assert.equal(sim.stato, 'compressore_on');
  const m = modelloVista(frigorifero, sim, ingressiFrigo, config);
  const punti = { mandata: 2, liquido: 3, bifase: 4, aspirazione: 1 };
  for (const [tubo, n] of Object.entries(punti)) {
    assert.equal(m.tubi[tubo].T, sim.ciclo.punti[n].T, tubo);
    assert.equal(m.tubi[tubo].p, sim.ciclo.punti[n].p, tubo);
    assert.equal(m.tubi[tubo].fase, sim.ciclo.punti[n].fase, tubo);
    assert.equal(m.tubi[tubo].colore, coloreTemperatura(sim.ciclo.punti[n].T, cv), tubo);
    assert.equal(m.tubi[tubo].verso, 1, tubo);
  }
  assert.equal(m.tubi.mandata.livello, 'alta');
  assert.equal(m.tubi.aspirazione.livello, 'bassa');
  // scambiatori: miscela alla T di saturazione
  assert.equal(m.componenti.evaporatore.interno.fase, 'miscela');
  assert.equal(m.componenti.evaporatore.interno.T, sim.Tevap);
  assert.equal(m.componenti.condensatore.interno.T, sim.Tcond);
  // ingressi e uscite nel verso del flusso
  assert.deepEqual(m.componenti.compressore.ingresso, ['aspirazione']);
  assert.deepEqual(m.componenti.compressore.uscita, ['mandata']);
  // manometri: assoluta e relativa
  assert.equal(m.strumenti.manometro_bassa.pAssoluta, sim.pBassa);
  assert.equal(m.strumenti.manometro_bassa.pRelativa, sim.pBassa - cv.pAtmosfera.valore);
  // prestazioni
  assert.equal(m.inAvvio, false);
  assert.equal(m.prestazioni.cop, sim.ciclo.copFreddo);
  assert.equal(m.prestazioni.potenzaElettrica, sim.potenzaElettrica);
  assert.equal(m.prestazioni.testoCop, 'COP del solo circuito, senza ventole');
});

test('frigo in avvio: niente COP né potenza del compressore (issue #10)', () => {
  const sim = passoFrigorifero(creaFrigorifero(config.frigorifero, r600a), ingressiFrigo, 1);
  assert.equal(sim.stato, 'avvio');
  const m = modelloVista(frigorifero, sim, ingressiFrigo, config);
  assert.equal(m.inAvvio, true);
  assert.equal(m.prestazioni.cop, null);
  assert.equal(m.prestazioni.potenzaElettrica, null);
});

test('frigo spento: tubi fermi a temperatura ambiente, liquido nell\'evaporatore (il punto più freddo)', () => {
  let sim = simula(creaFrigorifero(config.frigorifero, r600a), passoFrigorifero, ingressiFrigo, 600);
  const spento = { ...ingressiFrigo, acceso: false };
  sim = simula(sim, passoFrigorifero, spento, 900);
  const m = modelloVista(frigorifero, sim, spento, config);
  assert.equal(m.compressore, false);
  for (const [id, t] of Object.entries(m.tubi)) {
    assert.equal(t.verso, 0, id);
    assert.equal(t.T, spento.tStanza, id);
    assert.equal(t.fase, 'vapore', id); // in cucina il refrigerante è più caldo della sua T di ebollizione
  }
  const ev = m.componenti.evaporatore.interno;
  assert.equal(ev.fase, 'miscela');
  assert.ok(Math.abs(ev.T - sim.Tcella) < 0.1, `evaporatore a ${ev.T - K0} °C`);
  assert.equal(m.componenti.condensatore.interno.fase, 'vapore');
  assert.equal(m.prestazioni.cop, null);
});

test('frigo appena spento: l\'evaporatore contiene ancora liquido', () => {
  let sim = simula(creaFrigorifero(config.frigorifero, r600a), passoFrigorifero, ingressiFrigo, 600);
  const spento = { ...ingressiFrigo, acceso: false };
  sim = passoFrigorifero(sim, spento, 1);
  assert.ok(sim.Tevap < sim.Tcella); // la T di saturazione è ancora sotto quella della cella
  const m = modelloVista(frigorifero, sim, spento, config);
  assert.equal(m.componenti.evaporatore.interno.fase, 'miscela');
});

// ---------------------------------------------------------------- split

for (const modalita of ['estate', 'inverno']) {
  test(`split ${modalita}: tubi, valvola a 4 vie, ruolo delle batterie e COP`, () => {
    const ingressi = { acceso: true, modalita, tEsterna: config.split[modalita].tEsternaIniziale.valore };
    const sim = simula(creaSplit(config.split, r32, { modalita }), passoSplit, ingressi, 600);
    assert.equal(sim.stato, 'regime');
    const m = modelloVista(split, sim, ingressi, config);
    const estate = modalita === 'estate';
    // il tubo collegato alla mandata dalla valvola a 4 vie porta il vapore caldo (punto 2)
    const caldo = estate ? 'tubo_esterna' : 'tubo_interna';
    const freddo = estate ? 'tubo_interna' : 'tubo_esterna';
    assert.equal(m.tubi[caldo].T, sim.ciclo.punti[2].T);
    assert.equal(m.tubi[freddo].T, sim.ciclo.punti[1].T);
    assert.equal(m.tubi.mandata.T, sim.ciclo.punti[2].T);
    assert.equal(m.tubi.aspirazione.T, sim.ciclo.punti[1].T);
    // liquido verso la valvola, miscela dopo la valvola
    const liquido = estate ? 'linea_esterna_valvola' : 'linea_valvola_interna';
    const miscela = estate ? 'linea_valvola_interna' : 'linea_esterna_valvola';
    assert.equal(m.tubi[liquido].fase, 'liquido');
    assert.equal(m.tubi[miscela].fase, 'miscela');
    // verso del flusso: d'inverno si rovescia nei tubi segnati 'inverso', non in mandata e aspirazione
    assert.equal(m.tubi.mandata.verso, 1);
    assert.equal(m.tubi.linea_valvola_interna.verso, estate ? 1 : -1);
    // ruoli delle batterie
    assert.equal(m.componenti.batteria_interna.ruolo, estate ? 'evaporatore' : 'condensatore');
    assert.equal(m.componenti.batteria_esterna.ruolo, estate ? 'condensatore' : 'evaporatore');
    // COP: d'estate conta il freddo, d'inverno il caldo
    assert.equal(m.prestazioni.cop, estate ? sim.ciclo.copFreddo : sim.ciclo.copCaldo);
    assert.equal(m.modalita, modalita);
  });
}

test('split spento d\'inverno: il liquido si raccoglie nella batteria esterna (fuori fa più freddo)', () => {
  const ingressi = { acceso: true, modalita: 'inverno', tEsterna: K0 + 7 };
  let sim = simula(creaSplit(config.split, r32, { modalita: 'inverno' }), passoSplit, ingressi, 600);
  const spento = { ...ingressi, acceso: false };
  sim = simula(sim, passoSplit, spento, 900);
  const m = modelloVista(split, sim, spento, config);
  assert.equal(m.componenti.batteria_esterna.interno.fase, 'miscela');
  assert.equal(m.componenti.batteria_interna.interno.fase, 'vapore');
});

// ---------------------------------------------------------------- loop

test('loop: passi del frame, con accelerazione, salto massimo e passo massimo', () => {
  const vicino = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} invece di ${b}`);
  const passi60 = passiDelFrame(1 / 60, config); // 1/60 s × 60 = 1 s reale
  assert.equal(passi60.length, 1);
  vicino(passi60[0], 1);
  const passi30 = passiDelFrame(1 / 30, config); // 2 s reali in 2 passi
  assert.equal(passi30.length, 2);
  vicino(passi30[0] + passi30[1], 2);
  const lungo = passiDelFrame(10, config); // scheda in background: al massimo 6 s
  vicino(lungo.reduce((a, b) => a + b, 0), cv.saltoMassimo.valore);
  assert.ok(lungo.every((dt) => dt <= cv.passoMassimo.valore + 1e-9));
  assert.deepEqual(passiDelFrame(0, config), []);
});

test('loop: un solo requestAnimationFrame alla volta, simula e disegna a ogni frame', () => {
  const coda = [];
  let tempo = 0;
  let simulato = 0;
  const disegni = [];
  const loop = creaLoop({
    config,
    passo: (dt) => { simulato += dt; },
    disegna: (info) => disegni.push(info),
    raf: (f) => coda.push(f),
    ora: () => tempo,
    animazioni: () => false,
  });
  loop.avvia();
  loop.avvia(); // una seconda chiamata non crea un secondo loop
  assert.equal(coda.length, 1);
  for (let i = 0; i < 60; i++) {
    const f = coda.shift();
    f();
    tempo += 1000 / 60;
    assert.equal(coda.length, 1);
  }
  assert.ok(Math.abs(simulato - 59) < 1e-6); // il primo frame non ha durata
  assert.equal(disegni.length, 60);
  assert.equal(disegni[0].animazioni, false);
  loop.ferma();
  coda.shift()();
  assert.equal(coda.length, 0);
});
