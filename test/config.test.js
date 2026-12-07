// Test della configurazione: ogni parametro dichiara unità, motivazione e provenienza,
// e i parametri del ciclo coincidono con quelli usati per i cicli di riferimento.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { config } from '../js/config.js';

const cicli = JSON.parse(readFileSync(new URL('../dati/cicli-riferimento.json', import.meta.url), 'utf8')).cicli;

/** Restituisce tutti i parametri (oggetti con 'valore') con il loro percorso. */
function parametri(obj, percorso = []) {
  if (obj && typeof obj === 'object' && 'valore' in obj) return [[percorso.join('.'), obj]];
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    return Object.entries(obj).flatMap(([k, v]) => parametri(v, [...percorso, k]));
  }
  return [];
}

test('ogni parametro ha valore numerico, unità, motivazione e provenienza', () => {
  const tutti = parametri(config);
  assert.ok(tutti.length > 30, 'troppo pochi parametri trovati');
  for (const [nome, p] of tutti) {
    assert.ok(Number.isFinite(p.valore), `${nome}: valore non numerico`);
    assert.ok(typeof p.unita === 'string' && p.unita.length > 0, `${nome}: unità mancante`);
    assert.ok(typeof p.motivazione === 'string' && p.motivazione.length > 0, `${nome}: motivazione mancante`);
    if (p.esempio) {
      assert.match(p.issue, /\/issues\/\d+$/, `${nome}: valore per l'esempio senza issue`);
    } else if (p.fonte !== null) {
      assert.match(p.fonte, /^https:\/\//, `${nome}: fonte senza link`);
    }
  }
});

test('le temperature assolute sono in kelvin (plausibili per l\'ambiente)', () => {
  // Scopre le temperature scritte per errore in °C. Ambiente (frigo, split): 230–330 K.
  // Vista: 200–400 K, perché la scala dei colori deve superare la T di uscita del compressore (~91 °C).
  for (const [nome, p] of parametri(config)) {
    if (p.unita === 'K' && p.valore > 100) {
      const [min, max] = nome.startsWith('vista.') ? [200, 400] : [230, 330];
      assert.ok(p.valore > min && p.valore < max, `${nome}: ${p.valore} K non plausibile`);
    }
  }
});

test('frigo: i parametri del ciclo coincidono con tools/calcola_cicli.py', () => {
  const f = config.frigorifero;
  const r = cicli.frigo.parametri;
  assert.equal(f.dtEvap.valore, r.dT_evap);
  assert.equal(f.dtCond.valore, r.dT_cond);
  assert.equal(f.surriscaldamento.valore, r.surriscaldamento);
  assert.equal(f.sottoraffreddamento.valore, r.sottoraffreddamento);
  assert.equal(f.rendimentoIsentropico.valore, r.eta);
  assert.equal(f.setPoint.valore - 273.15, r.T_freddo_C);
});

test('split: ΔT delle batterie e rendimento coincidono con tools/calcola_cicli.py', () => {
  const s = config.split;
  // estate: evapora la batteria interna, condensa quella esterna
  assert.equal(s.dtBatteriaInterna.valore, cicli.estate.parametri.dT_evap);
  assert.equal(s.dtBatteriaEsterna.valore, cicli.estate.parametri.dT_cond);
  // inverno: il contrario
  assert.equal(s.dtBatteriaEsterna.valore, cicli.inverno.parametri.dT_evap);
  assert.equal(s.dtBatteriaInterna.valore, cicli.inverno.parametri.dT_cond);
  for (const m of ['estate', 'inverno']) {
    assert.equal(s.rendimentoIsentropico.valore, cicli[m].parametri.eta);
    assert.equal(s.surriscaldamento.valore, cicli[m].parametri.surriscaldamento);
    assert.equal(s.sottoraffreddamento.valore, cicli[m].parametri.sottoraffreddamento);
  }
});

test('split inverter: potenza minima tra 0 e 1, guadagno positivo', () => {
  assert.ok(config.split.potenzaMinima.valore > 0 && config.split.potenzaMinima.valore < 1);
  assert.ok(config.split.guadagno.valore > 0);
  assert.deepEqual(config.split.stati, ['spento', 'avvio', 'regime', 'pausa_termostato']);
  assert.deepEqual(config.frigorifero.stati, ['spento', 'avvio', 'compressore_on', 'pausa_termostato']);
});

test('cicli di riferimento: bilancio entro 1 % e 1 < COP < COP di Carnot', () => {
  for (const [nome, c] of Object.entries(cicli)) {
    assert.ok(Math.abs(c.errore_bilancio) <= 0.01, `${nome}: bilancio`);
    assert.ok(c.COP_freddo > 1 && c.COP_freddo < c.COP_carnot_freddo, `${nome}: COP freddo ${c.COP_freddo}`);
    assert.ok(c.COP_caldo > 1 && c.COP_caldo < c.COP_carnot_caldo, `${nome}: COP caldo ${c.COP_caldo}`);
  }
});
