// Test delle parti della pagina che si possono controllare senza browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { config } from '../js/config.js';
import { impianti } from '../js/impianto.js';
import { sezioni, inHtml, vociGlossario } from '../js/vista/markdown.js';
import { simboli } from '../js/vista/simboli.js';
import { testi } from '../js/vista/testi.js';

const leggi = (percorso) => readFileSync(new URL('../' + percorso, import.meta.url), 'utf8');

test('markdown: grassetto, elenchi con continuazione, tabelle, link, protezione dell\'HTML', () => {
  assert.equal(inHtml('Una **prova** <b>'), '<p>Una <strong>prova</strong> &lt;b&gt;</p>');
  assert.equal(inHtml('- uno\n  continua\n- due'), '<ul><li>uno continua</li><li>due</li></ul>');
  assert.match(inHtml('| A | B |\n|---|---|\n| 1 | |'), /<th scope="col">A<\/th>.*<td>1<\/td><td><\/td>/);
  assert.match(inHtml('vedi https://example.org/x.'), /<a href="https:\/\/example.org\/x">https:\/\/example.org\/x<\/a>\./);
});

test('contenuti: la pagina trova tutte le sezioni dei testi approvati', () => {
  const ev = sezioni(leggi('contenuti/scena-everest.md'));
  for (const s of ['Titolo', 'Testo', 'Tabella dello slider', 'La formula della quota, spiegata', 'Il collegamento con il frigo', 'Fonti']) {
    assert.ok(ev.get(s)?.trim(), `scena Everest: manca la sezione "${s}"`);
  }
  const leg = sezioni(leggi('contenuti/legenda.md'));
  for (const s of ['Simboli dei componenti', 'Colori e segni nei tubi']) assert.ok(leg.get(s)?.trim(), `legenda: manca "${s}"`);
  const md = leggi('contenuti/glossario.md');
  assert.equal(vociGlossario(md).length, (md.match(/^- \*\*/gm) || []).length, 'voci del glossario');
});

test('legenda: ogni chiave della tabella ha il suo simbolo disegnato', () => {
  const tab = inHtml(sezioni(leggi('contenuti/legenda.md')).get('Simboli dei componenti'));
  const chiavi = [...tab.matchAll(/<td><code>(\w+)<\/code><\/td>/g)].map((m) => m[1]);
  assert.equal(chiavi.length, 6);
  for (const k of chiavi) assert.ok(simboli[k], `simbolo ${k}`);
});

test('ogni simbolo usato negli impianti esiste', () => {
  for (const imp of Object.values(impianti)) {
    for (const c of [...imp.componenti, ...(imp.strumenti ?? [])]) assert.ok(simboli[c.simbolo], `${imp.id}.${c.id}: ${c.simbolo}`);
  }
});

test('ogni stato del frigo e ogni fase del refrigerante ha il suo testo', () => {
  for (const s of config.frigorifero.stati) assert.ok(testi.statoFrigo[s], `stato ${s}`);
  for (const f of ['liquido', 'vapore', 'miscela']) assert.ok(testi.fase[f], `fase ${f}`);
});

test('index.html contiene tutti gli elementi usati da js/app.js', () => {
  const html = leggi('index.html');
  const app = leggi('js/app.js');
  const id = [...app.matchAll(/\$\('#([\w-]+)'\)/g), ...app.matchAll(/scrivi\('#([\w-]+)'/g)].map((m) => m[1]);
  assert.ok(id.length > 10);
  for (const x of new Set(id)) assert.match(html, new RegExp(`id="${x}"`), `manca id="${x}"`);
});

test('three.js: la versione dell\'importmap coincide con config.vista3d.versioneThree', () => {
  const html = leggi('index.html');
  const versioni = [...html.matchAll(/three@([\d.]+)\//g)].map((m) => m[1]);
  assert.equal(versioni.length, 2);
  for (const ver of versioni) assert.equal(ver, config.vista3d.versioneThree);
});
