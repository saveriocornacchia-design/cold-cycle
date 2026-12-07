// Loop unico della pagina: un solo requestAnimationFrame per simulazione e disegno
// (CLAUDE.md, "Prestazioni").
//
// A ogni frame:
//   tempo reale da simulare = tempo dello schermo × accelerazione (config.tempo.accelerazione),
//   limitato a config.vista.saltoMassimo (dopo una pausa del browser non si salta di minuti),
//   diviso in passi non più lunghi di config.vista.passoMassimo.
// Esempio: un frame a 60 fps dura 1/60 s; × 60 = 1 s reale = un passo.
//
// Con prefers-reduced-motion la simulazione continua (i valori cambiano), ma le viste
// ricevono animazioni = false e non muovono il flusso nei tubi.

const v = (p) => p.valore;

/**
 * Passi di simulazione (s reali) per un frame che è durato dtSchermo secondi.
 * Funzione pura, usata anche nei test.
 */
export function passiDelFrame(dtSchermo, config) {
  if (!(dtSchermo > 0)) return [];
  const reale = Math.min(dtSchermo * v(config.tempo.accelerazione), v(config.vista.saltoMassimo));
  const n = Math.ceil(reale / v(config.vista.passoMassimo) - 1e-9);
  return Array.from({ length: n }, () => reale / n);
}

/**
 * Crea il loop.
 * @param {object} opzioni
 *   config        l'intero config di js/config.js
 *   passo(dt)     avanza la simulazione di dt secondi reali
 *   disegna(info) aggiorna le viste; info = { dtSchermo, animazioni }
 *   raf, ora      (per i test) sostituti di requestAnimationFrame e performance.now
 *   animazioni()  restituisce false se l'utente preferisce meno movimento
 */
export function creaLoop({
  config, passo, disegna,
  raf = (f) => globalThis.requestAnimationFrame(f),
  ora = () => globalThis.performance.now(),
  animazioni = () => !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
}) {
  let attivo = false;
  let ultimo = null;

  function frame() {
    if (!attivo) return;
    const adesso = ora();
    const dtSchermo = ultimo === null ? 0 : (adesso - ultimo) / 1000;
    ultimo = adesso;
    for (const dt of passiDelFrame(dtSchermo, config)) passo(dt);
    disegna({ dtSchermo, animazioni: animazioni() });
    raf(frame);
  }

  return {
    avvia() {
      if (attivo) return;
      attivo = true;
      ultimo = null;
      raf(frame);
    },
    ferma() {
      attivo = false;
    },
    get attivo() {
      return attivo;
    },
  };
}
