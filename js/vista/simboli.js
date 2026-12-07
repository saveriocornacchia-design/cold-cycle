// Simboli dei componenti (legenda, schede e, in Fase 7, schema 2D). Descritti in contenuti/legenda.md.
// Ogni simbolo è un pezzo di SVG in un riquadro 40 × 40, disegnato con il colore del testo (currentColor).

const tratto = 'fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"';

export const simboli = {
  // Cerchio con una freccia dentro
  compressore: `<circle cx="20" cy="20" r="15" ${tratto}/><path d="M12 26 L28 14 M28 14 h-7 M28 14 v7" ${tratto}/>`,
  // Tubo a serpentina
  serpentina: `<path d="M4 9 H28 a5.5 5.5 0 0 1 0 11 H12 a5.5 5.5 0 0 0 0 11 H36" ${tratto}/>`,
  // Due triangoli uniti per la punta (a farfalla)
  laminazione: `<path d="M6 10 L20 20 L6 30 Z M34 10 L20 20 L34 30 Z" ${tratto}/>`,
  // Quadrato con frecce incrociate
  valvola4vie: `<rect x="5" y="5" width="30" height="30" rx="2" ${tratto}/><path d="M11 11 L29 29 M29 11 L11 29 M29 29 h-6 M29 29 v-6 M11 29 h6 M11 29 v-6" ${tratto}/>`,
  // Elica dentro un cerchio
  ventola: `<circle cx="20" cy="20" r="15" ${tratto}/><path d="M20 20 C 14 16 14 9 20 8 C 24 12 23 17 20 20 C 24 24 30 24 31 19 M20 20 C 18 25 13 29 9 26" ${tratto}/>`,
  // Quadrante con lancetta
  manometro: `<circle cx="20" cy="22" r="14" ${tratto}/><path d="M20 22 L28 13 M20 4 v4" ${tratto}/><circle cx="20" cy="22" r="2" fill="currentColor"/>`,
  // Segni nei tubi
  bolla: `<circle cx="20" cy="20" r="8" ${tratto}/>`,
  goccia: '<path d="M20 8 C 26 17 29 21 29 25 a9 9 0 0 1 -18 0 C 11 21 14 17 20 8 Z" fill="currentColor"/>',
  freccia: `<path d="M6 20 H32 M24 12 L32 20 L24 28" ${tratto}/>`,
};

/** SVG completo di un simbolo, con testo alternativo (o nascosto ai lettori di schermo se decorativo). */
export function svgSimbolo(chiave, { titolo = '', classe = 'simbolo' } = {}) {
  const accessibile = titolo
    ? `role="img" aria-label="${titolo.replace(/"/g, '&quot;')}"`
    : 'aria-hidden="true" focusable="false"';
  return `<svg class="${classe}" viewBox="0 0 40 40" ${accessibile}>${simboli[chiave] ?? ''}</svg>`;
}
