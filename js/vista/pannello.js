// Pannello delle schede dei componenti: sempre lo stesso pannello, aperto con click, tap o tastiera
// (CLAUDE.md, "Vincoli tecnici"). Mostra i testi della scheda (js/impianto.js) e i valori del momento,
// presi SOLO dal modello della vista.

import { testi } from './testi.js';
import { svgSimbolo } from './simboli.js';
import { formattaTemperatura, formattaPressione } from './modello-vista.js';

/** Riga "Entra / Esce / Dentro": fase, temperatura, pressione. */
function rigaRefrigerante(etichetta, r, cfgVista) {
  return `<li><span class="etichetta">${etichetta}:</span> ${testi.fase[r.fase]}, `
    + `${formattaTemperatura(r.T, cfgVista)}, ${formattaPressione(r.p, cfgVista)} ${testi.assoluti.replace('bar ', '')}</li>`;
}

/**
 * Crea il pannello dentro l'elemento dato.
 * @param {HTMLElement} el contenitore del pannello (inizialmente nascosto)
 * @param {object} config l'intero config
 */
export function creaPannello(el, config) {
  const cfgVista = config.vista;
  let aperto = null; // { impianto, voce, origine }
  let ultimoHtml = null; // ultimo testo scritto nei valori del momento

  el.innerHTML = `
    <div class="scheda-testa">
      <span class="scheda-simbolo"></span>
      <h3 class="scheda-titolo" tabindex="-1"></h3>
      <button type="button" class="scheda-chiudi">${testi.scheda.chiudi}</button>
    </div>
    <dl class="scheda-testi"></dl>
    <h4>${testi.scheda.adesso}</h4>
    <ul class="scheda-adesso"></ul>`;
  const q = (s) => el.querySelector(s);
  q('.scheda-chiudi').addEventListener('click', () => chiudi());
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') chiudi();
  });

  function chiudi() {
    if (!aperto) return;
    const origine = aperto.origine;
    aperto = null;
    el.hidden = true;
    origine?.focus();
  }

  /**
   * Apre la scheda di un componente o strumento.
   * @param {object} impianto frigorifero o split
   * @param {string} id id del componente o dello strumento
   * @param {HTMLElement} origine elemento che l'ha aperta (riceve di nuovo il focus alla chiusura)
   */
  function apri(impianto, id, origine) {
    const voce = [...impianto.componenti, ...(impianto.strumenti ?? [])].find((c) => c.id === id);
    aperto = { impianto, voce, origine };
    q('.scheda-simbolo').innerHTML = svgSimbolo(voce.simbolo, { classe: 'simbolo simbolo-grande' });
    q('.scheda-titolo').textContent = voce.nome;
    q('.scheda-testi').innerHTML = ['aCosaServe', 'metafora', 'comeAppare', 'doveSiTrova']
      .map((k) => `<dt>${testi.scheda[k]}</dt><dd>${voce[k]}</dd>`).join('');
    q('.scheda-adesso').innerHTML = '';
    ultimoHtml = null;
    el.hidden = false;
    q('.scheda-titolo').focus();
  }

  /** Aggiorna i valori del momento (chiamata a ogni frame: scrive solo se il testo cambia). */
  function aggiorna(modello) {
    if (!aperto || modello.impianto !== aperto.impianto.id) return;
    const { voce } = aperto;
    let righe = [];
    if (modello.strumenti[voce.id]) {
      const s = modello.strumenti[voce.id];
      const nome = voce.suTubo === 'aspirazione' ? testi.valori.pressioneBassa : testi.valori.pressioneAlta;
      righe = [
        `<li><span class="etichetta">${nome}:</span> ${formattaPressione(s.pAssoluta, cfgVista)} ${testi.assoluti.replace('bar ', '')}</li>`,
        `<li>${testi.scheda.frigoristaLeggerebbe}: ${formattaPressione(s.pRelativa, cfgVista).replace(' bar', '')} ${testi.scheda.relativi}.</li>`,
      ];
    } else if (modello.componenti[voce.id]) {
      const c = modello.componenti[voce.id];
      righe = [
        ...c.ingresso.map((t) => rigaRefrigerante(testi.scheda.entra, modello.tubi[t], cfgVista)),
        ...(c.interno ? [rigaRefrigerante(testi.scheda.dentro, c.interno, cfgVista)] : []),
        ...c.uscita.map((t) => rigaRefrigerante(testi.scheda.esce, modello.tubi[t], cfgVista)),
      ];
    }
    const html = righe.join('');
    if (html === ultimoHtml) return;
    ultimoHtml = html;
    const lista = q('.scheda-adesso');
    lista.innerHTML = html;
    lista.previousElementSibling.hidden = righe.length === 0;
  }

  return { apri, chiudi, aggiorna, get aperto() { return aperto; } };
}
