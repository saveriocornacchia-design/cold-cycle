// Scena Everest (interfaccia): slider della pressione, pulsanti dei luoghi e grafico della curva
// di ebollizione dell'acqua. Il grafico è CALCOLATO dalla tabella dell'acqua (mai disegnato a mano).

import { testi } from './testi.js';
import { luoghiEverest, curvaEbollizione } from './everest.js';
import { formattaTemperatura, formattaPressione } from './modello-vista.js';

const v = (p) => p.valore;
const K0 = 273.15;

/**
 * Costruisce la scena nell'elemento dato.
 * @param {HTMLElement} el contenitore
 * @param {object} config l'intero config
 * @param {object} acqua creaFluido(acqua.json)
 */
export function creaScenaEverest(el, config, acqua) {
  const cv = config.vista;
  const pMin = v(cv.everestPMin);
  const pMax = v(cv.everestPMax);
  const luoghi = luoghiEverest(config, acqua);
  const t = testi.everest;

  el.innerHTML = `
    <div class="everest-comandi">
      <label for="everest-p">${t.slider}</label>
      <input id="everest-p" type="range" min="${pMin}" max="${pMax}" step="100">
      <output id="everest-p-valore" for="everest-p"></output>
      <p class="everest-risultato" aria-live="polite">${t.bolle} <strong id="everest-t"></strong></p>
      <div class="everest-luoghi">
        ${luoghi.map((l) => `<button type="button" data-p="${l.p}">${t.luoghi[l.id]}</button>`).join('')}
      </div>
    </div>
    <figure class="everest-grafico">
      <figcaption><strong>${t.grafico}</strong></figcaption>
      ${grafico(acqua, pMin, pMax)}
      <p class="didascalia">${t.didascalia}</p>
    </figure>`;

  const slider = el.querySelector('#everest-p');
  const uscitaP = el.querySelector('#everest-p-valore');
  const uscitaT = el.querySelector('#everest-t');
  const pallino = el.querySelector('.pallino');
  const scala = scalaGrafico(acqua, pMin, pMax);

  function mostra(p) {
    const T = acqua.TSat(p);
    const testoP = `${formattaPressione(p, cv)} ${testi.assoluti.replace('bar ', '')}`;
    uscitaP.textContent = testoP;
    slider.setAttribute('aria-valuetext', testoP);
    uscitaT.textContent = formattaTemperatura(T, cv);
    pallino.setAttribute('cx', scala.x(p));
    pallino.setAttribute('cy', scala.y(T - K0));
  }

  slider.addEventListener('input', () => mostra(Number(slider.value)));
  for (const b of el.querySelectorAll('.everest-luoghi button')) {
    b.addEventListener('click', () => {
      slider.value = b.dataset.p;
      mostra(Number(b.dataset.p));
    });
  }
  const iniziale = luoghi.find((l) => l.id === 'everest').p;
  slider.value = iniziale;
  mostra(iniziale);
}

// ---------------------------------------------------------------- grafico SVG

const L = 320; // larghezza del disegno (unità SVG)
const H = 220; // altezza
const M = { sx: 46, dx: 12, su: 10, giu: 40 }; // margini per assi ed etichette
/** Scala del grafico. Asse verticale: i limiti della tabella dell'acqua (in °C). */
function scalaGrafico(acqua, pMin, pMax) {
  const T_MIN = acqua.limiti.Tmin - K0;
  const T_MAX = acqua.limiti.Tmax - K0;
  return {
    x: (p) => (M.sx + ((p - pMin) / (pMax - pMin)) * (L - M.sx - M.dx)).toFixed(1),
    y: (tC) => (H - M.giu - ((tC - T_MIN) / (T_MAX - T_MIN)) * (H - M.su - M.giu)).toFixed(1),
  };
}

function grafico(acqua, pMin, pMax) {
  const s = scalaGrafico(acqua, pMin, pMax);
  const t = testi.everest;
  const curva = curvaEbollizione(acqua, pMin, pMax)
    .map((pt, i) => `${i ? 'L' : 'M'}${s.x(pt.p)} ${s.y(pt.T - K0)}`).join(' ');
  const ticksP = [0.5, 1, 1.5, 2, 2.5].map((b) => b * 1e5).filter((p) => p >= pMin && p <= pMax);
  const ticksT = [60, 80, 100, 120];
  const virgola = (n) => String(n).replace('.', ',');
  return `<svg viewBox="0 0 ${L} ${H}" role="img" aria-label="${t.grafico}">
    <g class="griglia">
      ${ticksT.map((tc) => `<line x1="${M.sx}" x2="${L - M.dx}" y1="${s.y(tc)}" y2="${s.y(tc)}"/>`).join('')}
      ${ticksP.map((p) => `<line y1="${M.su}" y2="${H - M.giu}" x1="${s.x(p)}" x2="${s.x(p)}"/>`).join('')}
    </g>
    <g class="assi">
      <line x1="${M.sx}" x2="${L - M.dx}" y1="${H - M.giu}" y2="${H - M.giu}"/>
      <line x1="${M.sx}" x2="${M.sx}" y1="${M.su}" y2="${H - M.giu}"/>
    </g>
    <g class="etichette">
      ${ticksP.map((p) => `<text x="${s.x(p)}" y="${H - M.giu + 14}" text-anchor="middle">${virgola(p / 1e5)}</text>`).join('')}
      ${ticksT.map((tc) => `<text x="${M.sx - 6}" y="${Number(s.y(tc)) + 4}" text-anchor="end">${tc}</text>`).join('')}
      <text x="${(M.sx + L - M.dx) / 2}" y="${H - 6}" text-anchor="middle">${t.asseP}</text>
      <text transform="translate(12 ${(H - M.giu + M.su) / 2}) rotate(-90)" text-anchor="middle">${t.asseT}</text>
    </g>
    <path class="curva" d="${curva}"/>
    <circle class="pallino" r="6"/>
  </svg>`;
}
