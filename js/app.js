// Punto di partenza della pagina: carica tabelle e testi approvati, costruisce le sezioni,
// avvia la simulazione del frigo e il loop unico.

import { config } from './config.js';
import { frigorifero } from './impianto.js';
import { creaFluido } from './fisica/proprieta.js';
import { creaFrigorifero, passoFrigorifero } from './stato.js';
import { modelloVista, formattaTemperatura, formattaPressione, coloreTemperatura } from './vista/modello-vista.js';
import { creaLoop } from './vista/loop.js';
import { creaPannello } from './vista/pannello.js';
import { creaScenaEverest } from './vista/scena-everest.js';
import { sezioni, inHtml, inLinea, vociGlossario } from './vista/markdown.js';
import { svgSimbolo } from './vista/simboli.js';
import { testi } from './vista/testi.js';
import { creaVista3dFrigo } from './vista3d/frigo3d.js';

const v = (p) => p.valore;
const $ = (s) => document.querySelector(s);
const caricaJson = (percorso) => fetch(percorso).then((r) => r.json());
const caricaTesto = (percorso) => fetch(percorso).then((r) => r.text());

async function avvia() {
  const [tabAcqua, tabR600a, mdEverest, mdLegenda, mdGlossario] = await Promise.all([
    caricaJson('dati/tabelle/acqua.json'),
    caricaJson('dati/tabelle/R600a.json'),
    caricaTesto('contenuti/scena-everest.md'),
    caricaTesto('contenuti/legenda.md'),
    caricaTesto('contenuti/glossario.md'),
  ]);
  const acqua = creaFluido(tabAcqua);
  const r600a = creaFluido(tabR600a);

  mostraEverest(mdEverest, acqua);
  mostraLegenda(mdLegenda);
  mostraGlossario(mdGlossario);
  mostraFonti(mdEverest);
  avviaFrigo(r600a);
}

// ---------------------------------------------------------------- scena Everest

function mostraEverest(md, acqua) {
  const s = sezioni(md);
  $('#everest-titolo').innerHTML = inLinea(s.get('Titolo').trim().replace(/^\*\*|\*\*$/g, ''));
  $('#everest-testo').innerHTML = inHtml(s.get('Testo'));
  creaScenaEverest($('#everest-interattivo'), config, acqua);
  // Tabella approvata. La riga della pentola usa un valore senza fonte: "valore di esempio".
  const tabella = inHtml(s.get('Tabella dello slider')).replace(
    /(<td>Pentola a pressione<\/td><td><\/td><td>[^<]+)(<\/td>)/,
    `$1 <span class="esempio">(${testi.valori.esempio})</span>$2`,
  );
  $('#everest-tabella').innerHTML = tabella;
  $('#everest-formula').innerHTML = `<h3>La formula della quota, spiegata</h3>${inHtml(s.get('La formula della quota, spiegata'))}`;
  $('#everest-frigo').innerHTML = `<h3>Il collegamento con il frigo</h3>${inHtml(s.get('Il collegamento con il frigo'))}`;
}

// ---------------------------------------------------------------- legenda e glossario

function mostraLegenda(md) {
  const s = sezioni(md);
  // tabella dei simboli: alla colonna "Simbolo" aggiungo il disegno, generato dalla chiave
  const simboliHtml = inHtml(s.get('Simboli dei componenti')).replace(
    /<tr><td>([^<]+)<\/td><td><code>(\w+)<\/code><\/td>/g,
    (_, descr, chiave) => `<tr><td>${svgSimbolo(chiave)} ${descr}</td><td><code>${chiave}</code></td>`,
  );
  const cv = config.vista;
  const passi = 12;
  const stop = Array.from({ length: passi + 1 }, (_, i) => {
    const T = v(cv.scalaTMin) + ((v(cv.scalaTMax) - v(cv.scalaTMin)) * i) / passi;
    return `${coloreTemperatura(T, cv)} ${((100 * i) / passi).toFixed(1)}%`;
  });
  $('#legenda-contenuto').innerHTML = `
    <h3>Simboli dei componenti</h3>${simboliHtml}
    <h3>Colori e segni nei tubi</h3>
    <div class="scala-colori" style="background: linear-gradient(to right, ${stop.join(', ')})" aria-hidden="true"></div>
    <p class="scala-estremi"><span>${formattaTemperatura(v(cv.scalaTMin), cv)}</span><span>${formattaTemperatura(v(cv.scalaTMax), cv)}</span></p>
    ${inHtml(s.get('Colori e segni nei tubi'))}
    <p class="segni">${svgSimbolo('bolla')} ${svgSimbolo('goccia')} ${svgSimbolo('freccia')}</p>`;
}

function mostraGlossario(md) {
  $('#glossario-contenuto').innerHTML = `<dl class="glossario">${vociGlossario(md)
    .map(([termine, def]) => `<dt>${inLinea(termine)}</dt><dd>${inLinea(def)}</dd>`).join('')}</dl>`;
}

function mostraFonti(mdEverest) {
  const altre = `
- Proprietà dei refrigeranti e dell'acqua: CoolProp 8.1.0, http://www.coolprop.org/ (tabelle in \`dati/tabelle/\`)
- Verifica delle tabelle: NIST WebBook, https://webbook.nist.gov/chemistry/fluid/
- Refrigeranti consentiti: Reg. (UE) 2024/573, https://eur-lex.europa.eu/eli/reg/2024/573/oj
- Freezer a −18 °C, classi climatiche, prove di consumo: Reg. delegato (UE) 2019/2016, Allegato IV, https://eur-lex.europa.eu/eli/reg_del/2019/2016/oj ; Reg. (UE) 2019/2019, Allegato III, https://eur-lex.europa.eu/eli/reg/2019/2019/oj`;
  $('#fonti-contenuto').innerHTML = `<h3>Scena dell'Everest</h3>${inHtml(sezioni(mdEverest).get('Fonti'))}
    <h3>Frigorifero e refrigeranti</h3>${inHtml(altre)}`;
}

// ---------------------------------------------------------------- frigorifero

function avviaFrigo(fluido) {
  const cfg = config.frigorifero;
  const cv = config.vista;
  const comandi = {
    acceso: $('#frigo-acceso'),
    tStanza: $('#frigo-stanza'),
    porta: $('#frigo-porta'),
  };
  comandi.tStanza.min = v(cfg.tStanzaMin) - 273.15;
  comandi.tStanza.max = v(cfg.tStanzaMax) - 273.15;
  comandi.tStanza.value = v(cfg.tStanzaIniziale) - 273.15;
  const ingressi = () => ({
    acceso: comandi.acceso.checked,
    tStanza: Number(comandi.tStanza.value) + 273.15,
    portaAperta: comandi.porta.checked,
  });
  const mostraStanza = () => {
    const t = formattaTemperatura(ingressi().tStanza, cv);
    $('#frigo-stanza-valore').textContent = t;
    comandi.tStanza.setAttribute('aria-valuetext', t);
  };
  comandi.tStanza.addEventListener('input', mostraStanza);
  mostraStanza();

  // Riga sul tempo, calcolata dall'accelerazione (60: 1 secondo = 1 minuto)
  const minuti = v(config.tempo.accelerazione) / 60;
  $('#frigo-tempo').textContent = `1 secondo sullo schermo = ${minuti === 1 ? '1 minuto' : `${minuti} minuti`} vero.`;

  // Pulsanti dei componenti, nell'ordine del ciclo, più i manometri
  const pannello = creaPannello($('#scheda'), config);
  const ordine = ['compressore', 'condensatore', 'capillare', 'evaporatore', 'ventola_freezer'];
  const voci = [
    ...ordine.map((id) => frigorifero.componenti.find((c) => c.id === id)),
    ...frigorifero.strumenti,
  ];
  $('#frigo-componenti').innerHTML = voci.map((c) =>
    `<button type="button" data-id="${c.id}">${svgSimbolo(c.simbolo)}<span>${c.nome}</span></button>`).join('');
  $('#frigo-componenti').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) pannello.apri(frigorifero, b.dataset.id, b);
  });

  // Vista 3D: three.js da CDN. Se non si carica, la pagina continua senza 3D
  // (lo schema 2D di riserva arriva in Fase 7).
  let vista3d = null;
  mostraLegenda3d();
  Promise.all([import('three'), import('three/addons/controls/OrbitControls.js')])
    .then(([THREE, { OrbitControls }]) => {
      vista3d = creaVista3dFrigo({
        contenitore: $('#vista3d'), THREE, OrbitControls, impianto: frigorifero, config,
        onScegli: (id) => pannello.apri(frigorifero, id, vista3d.canvas),
      });
      const raggiX = $('#v3d-raggix');
      raggiX.addEventListener('click', () => {
        const attivi = raggiX.getAttribute('aria-pressed') !== 'true';
        raggiX.setAttribute('aria-pressed', String(attivi));
        vista3d.raggiX(attivi);
      });
      $('#v3d-vista').addEventListener('click', () => vista3d.tornaAllaVistaIniziale());
    })
    .catch((errore) => {
      console.error('three.js non caricato:', errore);
      $('#vista3d').hidden = true;
    });

  // Simulazione e loop unico
  let sim = creaFrigorifero(cfg, fluido);
  const scrivi = scrittore();
  const loop = creaLoop({
    config,
    passo: (dt) => { sim = passoFrigorifero(sim, ingressi(), dt); },
    disegna: (info) => {
      const m = modelloVista(frigorifero, sim, ingressi(), config);
      vista3d?.disegna(m, info);
      scrivi('#frigo-stato', testi.statoFrigo[m.stato]);
      scrivi('#v-freezer', formattaTemperatura(m.ambiente.Tcella, cv));
      scrivi('#v-bassa', `${formattaPressione(m.pBassa, cv)} assoluti`);
      scrivi('#v-alta', `${formattaPressione(m.pAlta, cv)} assoluti`);
      const inAvvio = testi.valori.inAvvio;
      scrivi('#v-cop', m.inAvvio ? inAvvio : m.prestazioni.cop === null ? '—' : m.prestazioni.cop.toFixed(1).replace('.', ','));
      scrivi('#v-consumo', m.inAvvio ? inAvvio : m.prestazioni.potenzaElettrica === null ? '0 W' : `${Math.round(m.prestazioni.potenzaElettrica)} W`);
      pannello.aggiorna(m);
    },
  });
  loop.avvia();
}

/** Legenda compatta sopra il disegno 3D: scala dei colori, bolle e gocce (testi di contenuti/legenda.md). */
function mostraLegenda3d() {
  const cv = config.vista;
  const passi = 12;
  const stop = Array.from({ length: passi + 1 }, (_, i) => {
    const T = v(cv.scalaTMin) + ((v(cv.scalaTMax) - v(cv.scalaTMin)) * i) / passi;
    return `${coloreTemperatura(T, cv)} ${((100 * i) / passi).toFixed(1)}%`;
  });
  $('#v3d-legenda').innerHTML = `
    <div class="scala-colori" style="background: linear-gradient(to right, ${stop.join(', ')})" aria-hidden="true"></div>
    <p class="scala-estremi"><span>${formattaTemperatura(v(cv.scalaTMin), cv)}</span><span>${formattaTemperatura(v(cv.scalaTMax), cv)}</span></p>
    <p>${svgSimbolo('bolla', { classe: 'simbolo bolla' })} <span><strong>Bolle</strong>: vapore.</span></p>
    <p>${svgSimbolo('goccia', { classe: 'simbolo goccia' })} <span><strong>Gocce</strong>: liquido.</span></p>`;
}

/** Scrive un testo in un elemento solo se è cambiato (niente lavoro inutile a ogni frame). */
function scrittore() {
  const ultimi = new Map();
  return (selettore, testo) => {
    if (ultimi.get(selettore) === testo) return;
    ultimi.set(selettore, testo);
    $(selettore).textContent = testo;
  };
}

avvia().catch((errore) => {
  console.error(errore);
  $('#errore').hidden = false;
});
