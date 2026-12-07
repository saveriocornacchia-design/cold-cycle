// I numeri scritti nei testi approvati (contenuti/) devono coincidere con quelli calcolati
// dal sito (tabelle CoolProp e formule). Se un numero del testo non torna, il test fallisce.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { config } from '../js/config.js';
import { creaFluido } from '../js/fisica/proprieta.js';
import { luoghiEverest, pressioneQuota } from '../js/vista/everest.js';

const leggi = (percorso) => readFileSync(new URL('../' + percorso, import.meta.url), 'utf8');
const acqua = creaFluido(JSON.parse(leggi('dati/tabelle/acqua.json')));
const r600a = creaFluido(JSON.parse(leggi('dati/tabelle/R600a.json')));
const everest = leggi('contenuti/scena-everest.md');
const K0 = 273.15;

/** "1,013" → 1.013 */
const numero = (s) => Number(s.replace('−', '-').replace(',', '.'));

test('scena Everest: pressioni e temperature della tabella coincidono con i calcoli', () => {
  // righe della tabella: | Luogo | Quota | Pressione | L'acqua bolle a |
  const righe = [...everest.matchAll(/^\|\s*([^|]+?)\s*\|\s*([^|]*?)\s*\|\s*([\d,]+) bar\s*\|\s*\**([\d,]+) °C\**\s*\|$/gm)];
  const ordine = ['mare', 'cortina', 'monteBianco', 'everest', 'pentola'];
  assert.equal(righe.length, ordine.length, 'righe della tabella');
  const luoghi = Object.fromEntries(luoghiEverest(config, acqua).map((l) => [l.id, l]));
  righe.forEach((r, i) => {
    const l = luoghi[ordine[i]];
    const decimali = r[3].split(',')[1].length;
    assert.equal((l.p / 1e5).toFixed(decimali), String(numero(r[3]).toFixed(decimali)), `${r[1]}: pressione`);
    assert.equal((l.T - K0).toFixed(1), numero(r[4]).toFixed(1), `${r[1]}: temperatura`);
    if (l.quota !== null) assert.match(r[2], new RegExp(`^${l.quota} m$`), `${r[1]}: quota`);
  });
});

test('scena Everest: misura vera in vetta (0,337 bar, 71,8 °C)', () => {
  const m = everest.match(/253 mmHg = \*\*([\d,]+) bar\*\*, e lì l'acqua bolle a \*\*([\d,]+) °C\*\*/);
  assert.ok(m, 'frase della misura non trovata');
  const l = luoghiEverest(config, acqua).find((x) => x.id === 'everestMisura');
  assert.equal((l.p / 1e5).toFixed(3), numero(m[1]).toFixed(3));
  assert.equal((l.T - K0).toFixed(1), numero(m[2]).toFixed(1));
});

test('scena Everest: esempio della formula (0,800 → 0,310 → 0,314 bar)', () => {
  const e = config.everest;
  const base = 1 - (e.gradienteTermico.valore * e.luoghi.everest.valore) / e.tMare.valore;
  assert.equal(base.toFixed(3), '0.800');
  assert.equal((base ** e.esponente.valore).toFixed(3), '0.310');
  assert.equal((pressioneQuota(e.luoghi.everest.valore, config) / 1e5).toFixed(3), '0.314');
});

test('scena Everest: isobutano a circa −12 °C a pressione atmosferica, −26 °C nel frigo', () => {
  assert.match(everest, /bolle a circa \*\*−12 °C\*\*/);
  assert.equal(Math.round(r600a.TSat(config.vista.pAtmosfera.valore) - K0), -12);
  assert.match(everest, /bolle a −26 °C/);
  const f = config.frigorifero;
  assert.equal(f.setPoint.valore - f.dtEvap.valore - K0, -26);
});

test('scena Everest: nella pentola a pressione l\'acqua bolle a circa 120 °C', () => {
  assert.match(everest, /Nella pentola a pressione succede il contrario: l'acqua bolle a 120 °C\./);
  const pentola = luoghiEverest(config, acqua).find((l) => l.id === 'pentola');
  assert.equal(Math.round(pentola.T - K0), 120);
});
