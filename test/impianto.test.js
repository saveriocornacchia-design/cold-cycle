// Test dei dati degli impianti: ogni tubo, strumento e collegamento deve puntare a cose che esistono.
// Esecuzione: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { impianti } from '../js/impianto.js';

for (const [nome, imp] of Object.entries(impianti)) {
  const idComponenti = new Set(imp.componenti.map((c) => c.id));
  const idTubi = new Set(imp.tubi.map((t) => t.id));

  test(`${nome}: gli id dei componenti e dei tubi sono unici`, () => {
    assert.equal(idComponenti.size, imp.componenti.length);
    assert.equal(idTubi.size, imp.tubi.length);
  });

  test(`${nome}: ogni tubo collega due componenti esistenti e diversi`, () => {
    for (const t of imp.tubi) {
      assert.ok(idComponenti.has(t.da), `tubo ${t.id}: componente "${t.da}" inesistente`);
      assert.ok(idComponenti.has(t.a), `tubo ${t.id}: componente "${t.a}" inesistente`);
      assert.notEqual(t.da, t.a, `tubo ${t.id}: collega un componente a se stesso`);
    }
  });

  test(`${nome}: ogni strumento sta su un tubo esistente`, () => {
    for (const s of imp.strumenti) {
      assert.ok(idTubi.has(s.suTubo), `strumento ${s.id}: tubo "${s.suTubo}" inesistente`);
    }
  });

  test(`${nome}: ogni componente ha i testi della scheda e le posizioni 2D e 3D`, () => {
    for (const c of imp.componenti) {
      for (const campo of ['nome', 'aCosaServe', 'metafora', 'comeAppare', 'doveSiTrova', 'simbolo']) {
        assert.ok(typeof c[campo] === 'string' && c[campo].length > 0, `${c.id}: manca "${campo}"`);
      }
      assert.ok(Number.isFinite(c.pos2d?.x) && Number.isFinite(c.pos2d?.y), `${c.id}: pos2d mancante`);
      for (const asse of ['x', 'y', 'z']) {
        assert.ok(Number.isFinite(c.pos3d?.[asse]), `${c.id}: pos3d.${asse} mancante`);
      }
    }
  });

  test(`${nome}: le zone dei tubi sono valide`, () => {
    const valide = new Set(['surriscaldato', 'sottoraffreddato', 'bifase']);
    for (const t of imp.tubi) {
      const zone = typeof t.zona === 'string' ? [t.zona] : imp.modalita.map((m) => t.zona[m]);
      for (const z of zone) assert.ok(valide.has(z), `tubo ${t.id}: zona "${z}" non valida`);
    }
  });
}

test('frigorifero: i tubi formano un unico anello chiuso', () => {
  const { tubi, componenti } = impianti.frigorifero;
  const nelCircuito = new Set(tubi.flatMap((t) => [t.da, t.a]));
  const succ = new Map(tubi.map((t) => [t.da, t.a]));
  let corrente = 'compressore';
  const visitati = new Set();
  while (!visitati.has(corrente)) {
    visitati.add(corrente);
    corrente = succ.get(corrente);
    assert.ok(corrente, 'anello interrotto');
  }
  assert.equal(corrente, 'compressore');
  assert.equal(visitati.size, nelCircuito.size);
  // le ventole non stanno nel circuito del refrigerante
  for (const c of componenti) {
    assert.equal(nelCircuito.has(c.id), c.tipo !== 'ventola', `${c.id}`);
  }
});

test('split: la valvola a 4 vie collega in ogni modalità i suoi 4 tubi, ciascuno una volta', () => {
  const { tubi, valvola4vie, modalita } = impianti.split;
  const tubiValvola = tubi
    .filter((t) => t.da === valvola4vie.componente || t.a === valvola4vie.componente)
    .map((t) => t.id)
    .sort();
  assert.equal(tubiValvola.length, 4);
  for (const m of modalita) {
    const usati = valvola4vie.collegamenti[m].flat().sort();
    assert.deepEqual(usati, tubiValvola, `modalità ${m}`);
    // la mandata del compressore entra sempre in una coppia con un tubo verso una batteria
    const coppiaMandata = valvola4vie.collegamenti[m].find((c) => c.includes('mandata'));
    assert.ok(coppiaMandata && !coppiaMandata.includes('aspirazione'), `modalità ${m}: mandata collegata all'aspirazione`);
  }
});

test('split: in estate la mandata va alla batteria esterna, in inverno a quella interna', () => {
  const { valvola4vie } = impianti.split;
  const dest = (m) => valvola4vie.collegamenti[m].find((c) => c.includes('mandata')).find((t) => t !== 'mandata');
  assert.equal(dest('estate'), 'tubo_esterna');
  assert.equal(dest('inverno'), 'tubo_interna');
});

test('split: nei tubi che cambiano verso, liquido e misto si scambiano tra estate e inverno', () => {
  for (const t of impianti.split.tubi) {
    if (t.verso.inverno === 'uguale') {
      assert.equal(t.zona.estate, t.zona.inverno, `tubo ${t.id}`);
    }
  }
  const z = Object.fromEntries(impianti.split.tubi.map((t) => [t.id, t.zona]));
  assert.equal(z.linea_esterna_valvola.estate, 'sottoraffreddato');
  assert.equal(z.linea_esterna_valvola.inverno, 'bifase');
  assert.equal(z.linea_valvola_interna.estate, 'bifase');
  assert.equal(z.linea_valvola_interna.inverno, 'sottoraffreddato');
});

// Ogni scheda ha i quattro testi richiesti da CLAUDE.md (a cosa serve, metafora, come appare,
// dove si trova); i valori del momento vengono dal modello della vista.
for (const [nome, imp] of Object.entries(impianti)) {
  test(`${nome}: ogni componente e strumento ha i testi della scheda`, () => {
    for (const c of [...imp.componenti, ...(imp.strumenti ?? [])]) {
      for (const campo of ['nome', 'aCosaServe', 'metafora', 'comeAppare', 'doveSiTrova']) {
        assert.ok(typeof c[campo] === 'string' && c[campo].trim().length > 0, `${c.id}: manca ${campo}`);
      }
    }
  });
}
