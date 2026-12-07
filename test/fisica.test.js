// Test delle proprietà interpolate e del ciclo a 4 punti.
// Tolleranze da CLAUDE.md: 0,1 K sulla temperatura, 0,5 % sulla pressione (e sulle altre
// proprietà: h, s); 1 % sul bilancio energetico e sul COP.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { creaFluido } from '../js/fisica/proprieta.js';
import { calcolaCiclo } from '../js/fisica/ciclo.js';

const leggi = (percorso) => JSON.parse(readFileSync(new URL('../' + percorso, import.meta.url), 'utf8'));
const fluidi = {
  'R600a.json': creaFluido(leggi('dati/tabelle/R600a.json')),
  'R32.json': creaFluido(leggi('dati/tabelle/R32.json')),
  'acqua.json': creaFluido(leggi('dati/tabelle/acqua.json')),
};
const nist = leggi('dati/punti-nist.json');
const cicli = leggi('dati/cicli-riferimento.json').cicli;
const fileDi = { IsoButane: 'R600a.json', R32: 'R32.json' };

const TOLL_T = 0.1; // K
const TOLL_REL = 0.005; // 0,5 %
const TOLL_COP = 0.01; // 1 %
const scarto = (a, b) => Math.abs(a / b - 1);

test('saturazione interpolata contro i punti NIST: entro 0,1 K e 0,5 %', () => {
  assert.equal(nist.tolleranza_T_K, TOLL_T);
  assert.equal(nist.tolleranza_p_percento / 100, TOLL_REL);
  for (const pt of nist.punti) {
    const f = fluidi[pt.tabella];
    assert.ok(scarto(f.pSat(pt.T), pt.p) <= TOLL_REL, `${pt.tabella} p a ${pt.T} K`);
    assert.ok(Math.abs(f.TSat(pt.p) - pt.T) <= TOLL_T, `${pt.tabella} T a ${pt.p} Pa`);
  }
});

test('andata e ritorno sulla curva: TSat(pSat(T)) = T', () => {
  for (const [nome, f] of Object.entries(fluidi)) {
    for (let T = f.limiti.Tmin + 0.3; T < f.limiti.Tmax; T += 7.7) {
      assert.ok(Math.abs(f.TSat(f.pSat(T)) - T) < 0.01, `${nome} a ${T} K`);
    }
  }
});

test('la pressione di ebollizione cresce con la temperatura (obiettivo 1)', () => {
  for (const [nome, f] of Object.entries(fluidi)) {
    let prima = 0;
    for (let T = f.limiti.Tmin; T <= f.limiti.Tmax; T += 1) {
      const p = f.pSat(T);
      assert.ok(p > prima, `${nome} a ${T} K`);
      prima = p;
    }
  }
});

test('vapore a surriscaldamento zero = vapore saturo', () => {
  for (const nome of ['R600a.json', 'R32.json']) {
    const f = fluidi[nome];
    for (const T of [250, 270, 290, 310]) {
      const p = f.pSat(T);
      const v = f.statoPH(p, f.satT(T).hVap + 1); // appena sopra la curva del vapore
      assert.equal(v.fase, 'vapore');
      assert.ok(Math.abs(v.T - T) < TOLL_T, `${nome} a ${T} K: ${v.T}`);
    }
  }
});

test('zona bifase: T sulla curva di saturazione, titolo tra 0 e 1', () => {
  for (const nome of ['R600a.json', 'R32.json']) {
    const f = fluidi[nome];
    const T = 280;
    const s = f.satT(T);
    for (const x of [0.1, 0.5, 0.9]) {
      const m = f.statoPH(s.p, s.hLiq + x * (s.hVap - s.hLiq));
      assert.equal(m.fase, 'miscela');
      assert.ok(Math.abs(m.T - T) < TOLL_T);
      assert.ok(Math.abs(m.titolo - x) < 0.001);
    }
  }
});

test('stato da (p, h) e da (p, T) sono coerenti tra loro', () => {
  const f = fluidi['R32.json'];
  const p = f.pSat(275);
  for (const T of [260, 270, 285, 300, 330]) {
    const a = f.statoPT(p, T);
    const b = f.statoPH(p, a.h);
    assert.equal(a.fase, b.fase);
    assert.ok(Math.abs(b.T - T) < TOLL_T, `T = ${T}: ${b.T}`);
  }
});

test('fuori tabella: nessuna estrapolazione, solo segnalazione', () => {
  const f = fluidi['R600a.json'];
  const s = f.satT(f.limiti.Tmax + 50);
  assert.equal(s.fuoriTabella, true);
  assert.equal(s.p, f.limiti.pMax);
  assert.equal(f.satT(260).fuoriTabella, false);
});

test('acqua: la tabella non ha il vapore surriscaldato e lo dice', () => {
  assert.throws(() => fluidi['acqua.json'].statoPT(101325, 400), /surriscaldato/);
});

for (const [nome, rif] of Object.entries(cicli)) {
  test(`ciclo ${nome}: coincide con CoolProp (dati/cicli-riferimento.json)`, () => {
    const par = rif.parametri;
    const c = calcolaCiclo(fluidi[fileDi[par.fluido]], {
      Tevap: rif.T_evaporazione,
      Tcond: rif.T_condensazione,
      surriscaldamento: par.surriscaldamento,
      sottoraffreddamento: par.sottoraffreddamento,
      rendimento: par.eta,
    });
    assert.equal(c.fuoriTabella, false);
    assert.ok(scarto(c.pBassa, rif.p_bassa) <= TOLL_REL, 'p bassa');
    assert.ok(scarto(c.pAlta, rif.p_alta) <= TOLL_REL, 'p alta');
    for (const k of ['1', '2', '3', '4']) {
      const a = c.punti[k];
      const b = rif.punti[k];
      assert.ok(Math.abs(a.T - b.T) <= TOLL_T, `punto ${k}: T ${a.T} invece di ${b.T}`);
      assert.ok(scarto(a.h, b.h) <= TOLL_REL, `punto ${k}: h`);
      assert.ok(scarto(a.s, b.s) <= TOLL_REL, `punto ${k}: s`);
    }
    assert.equal(c.punti[1].fase, 'vapore');
    assert.equal(c.punti[2].fase, 'vapore');
    assert.equal(c.punti[3].fase, 'liquido');
    assert.equal(c.punti[4].fase, 'miscela');
    assert.ok(scarto(c.copFreddo, rif.COP_freddo) <= TOLL_COP, 'COP freddo');
    assert.ok(scarto(c.copCaldo, rif.COP_caldo) <= TOLL_COP, 'COP caldo');
    // bilancio: q_cond = q_evap + w entro 1 %
    assert.ok(Math.abs(c.qCond - c.qEvap - c.w) / c.qCond <= 0.01, 'bilancio');
    // limite fisico: 1 < COP < COP di Carnot
    assert.ok(c.copFreddo > 1 && c.copFreddo < c.copCarnotFreddo, 'COP freddo oltre Carnot');
    assert.ok(c.copCaldo > 1 && c.copCaldo < c.copCarnotCaldo, 'COP caldo oltre Carnot');
  });
}
