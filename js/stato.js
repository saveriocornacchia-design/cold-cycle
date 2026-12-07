// Macchine a stati e modello dinamico di frigorifero e split (condizionatore / pompa di calore).
// Tutti i parametri vengono da js/config.js. Nessun timer: ogni transizione dipende da una
// temperatura calcolata.
//
// Unità SI: T in K, p in Pa, potenze in W, tempo in s (tempo REALE: l'accelerazione dello
// schermo la applica chi chiama passo()). dt deve essere piccolo rispetto a τ (per esempio 1 s).
//
// Regola generale (CLAUDE.md, "Modello dinamico"):
//   T evaporazione = T lato freddo − ΔT_evap
//   T condensazione = T lato caldo + ΔT_cond
// e ognuna segue il suo obiettivo con un ritardo del primo ordine:
//   dT/dt = (T_obiettivo − T) / τ
// Soluzione esatta su un passo dt (nessun errore numerico, nessuna costante in più):
//   T_nuova = T_obiettivo + (T − T_obiettivo) · e^(−dt/τ)
// Esempio: τ = 60 s, T = −18 °C, obiettivo −26 °C: dopo 60 s T ≈ −23,1 °C (63 % della strada).
//
// Bilancio dell'ambiente controllato: C · dT/dt = UA · (T_fuori − T) + Q_split_o_frigo
//   C  = capacità termica, J/K: quanta energia serve per scaldare di 1 K
//   UA = conduttanza, W/K: quanti watt entrano per ogni kelvin di differenza
// Con Q costante nel passo, anche questa ha soluzione esatta:
//   T_equilibrio = T_fuori + Q / UA;   T_nuova = T_eq + (T − T_eq) · e^(−UA·dt/C)
//
// A compressore fermo il refrigerante migra verso il punto più freddo e lì condensa:
// le due temperature (e quindi le due pressioni) tendono a quella del lato più freddo.

import { calcolaCiclo } from './fisica/ciclo.js';

const v = (p) => p.valore; // valore di un parametro di config.js

/** Ritardo del primo ordine, soluzione esatta su un passo dt. */
const insegui = (T, obiettivo, dt, tau) => obiettivo + (T - obiettivo) * Math.exp(-dt / tau);

/** Bilancio dell'ambiente, soluzione esatta su un passo dt con Q costante (Q > 0 scalda). */
function bilancio(T, Tfuori, UA, C, Q, dt) {
  const Teq = Tfuori + Q / UA;
  return Teq + (T - Teq) * Math.exp((-UA * dt) / C);
}

/** Ciclo e potenze quando il compressore gira. */
function cicloInFunzione(fluido, par, Tevap, Tcond) {
  return calcolaCiclo(fluido, {
    Tevap,
    Tcond,
    surriscaldamento: v(par.surriscaldamento),
    sottoraffreddamento: v(par.sottoraffreddamento),
    rendimento: v(par.rendimentoIsentropico),
  });
}

// ---------------------------------------------------------------------------------------------
// Frigorifero: on/off con termostato a isteresi.
// Stati: spento → avvio → compressore_on → pausa_termostato → avvio → ...; da ogni stato → spento.
// ---------------------------------------------------------------------------------------------

/**
 * Stato iniziale del frigo: spento, cella già fredda al set-point, refrigerante a riposo.
 * @param {object} cfg config.frigorifero
 * @param {object} fluido creaFluido(R600a)
 */
export function creaFrigorifero(cfg, fluido, { Tcella = v(cfg.setPoint) } = {}) {
  return { tipo: 'frigorifero', cfg, fluido, stato: 'spento', Tcella, Tevap: Tcella, Tcond: Tcella, tempo: 0 };
}

/**
 * Un passo del frigo.
 * @param {object} f stato restituito da creaFrigorifero() o da un passo precedente
 * @param {object} ingressi { acceso: bool, tStanza: K, portaAperta: bool }
 * @param {number} dt secondi reali
 */
export function passoFrigorifero(f, { acceso, tStanza, portaAperta }, dt) {
  const { cfg } = f;
  const basso = v(cfg.setPoint) - v(cfg.isteresi); // sotto: il termostato ferma il compressore
  const alto = v(cfg.setPoint) + v(cfg.isteresi); // sopra: il termostato lo fa ripartire
  const obiettivoEvap = f.Tcella - v(cfg.dtEvap);

  // 1. Transizioni (dipendono solo da temperature calcolate)
  let stato = f.stato;
  if (!acceso) stato = 'spento';
  else if (stato === 'spento') stato = 'avvio';
  else if (stato === 'avvio' && Math.abs(f.Tevap - obiettivoEvap) < v(cfg.sogliaFineAvvio)) stato = 'compressore_on';
  if ((stato === 'avvio' || stato === 'compressore_on') && f.Tcella < basso) stato = 'pausa_termostato';
  else if (stato === 'pausa_termostato' && f.Tcella > alto) stato = 'avvio'; // le pressioni devono separarsi di nuovo
  const compressore = stato === 'avvio' || stato === 'compressore_on';

  // 2. Temperature di evaporazione e condensazione
  const tau = v(cfg.tau);
  let Tevap;
  let Tcond;
  if (compressore) {
    Tevap = insegui(f.Tevap, obiettivoEvap, dt, tau);
    Tcond = insegui(f.Tcond, tStanza + v(cfg.dtCond), dt, tau);
  } else {
    const Tfreddo = Math.min(f.Tcella, tStanza); // migrazione verso il punto più freddo
    Tevap = insegui(f.Tevap, Tfreddo, dt, tau);
    Tcond = insegui(f.Tcond, Tfreddo, dt, tau);
  }

  // 3. Potenze: il frigo toglie Q dalla cella; il compressore consuma W = Q / COP
  const ciclo = compressore ? cicloInFunzione(f.fluido, cfg, Tevap, Tcond) : null;
  const qEvap = compressore ? v(cfg.potenzaFrigorifera) : 0;
  const potenzaElettrica = compressore ? qEvap / ciclo.copFreddo : 0;
  const qCond = qEvap + potenzaElettrica;

  // 4. Bilancio della cella: entra calore dalla stanza (molto di più a porta aperta)
  const UA = portaAperta ? v(cfg.uaPortaApertaTotale) : v(cfg.uaPortaChiusa);
  const Tcella = bilancio(f.Tcella, tStanza, UA, v(cfg.capacitaTermica), -qEvap, dt);

  return {
    ...f, stato, Tcella, Tevap, Tcond, tempo: f.tempo + dt,
    compressore,
    pBassa: f.fluido.pSat(Tevap),
    pAlta: f.fluido.pSat(Tcond),
    ciclo, qEvap, qCond, potenzaElettrica,
  };
}

// ---------------------------------------------------------------------------------------------
// Split inverter (condizionatore d'estate, pompa di calore d'inverno).
// Stati: spento → avvio → regime → pausa_termostato → avvio → ...; da ogni stato → spento.
// Cambiare modalità a split acceso (la valvola a 4 vie inverte il ciclo) riporta in avvio.
// Regolatore PI: Potenza = P_nom · limita(K · (errore + I / T_i), minimo, 100 %)
//   errore = T_stanza − set-point d'estate, set-point − T_stanza d'inverno (K):
//   positivo quando la stanza ha ancora bisogno dello split.
//   I   = errore accumulato nel tempo (K·s); T_i = tempo integrale (s).
//   Il solo termine K · errore lascerebbe la stanza un po' lontana dal set-point (serve un errore
//   per avere potenza); il termine I / T_i cresce finché quello scarto non sparisce.
//   Esempio: estate, stanza 28 °C, set-point 27 °C, K = 0,5 /K, I = 0 → 0,5 · 1 = 50 % di 3500 W
//   = 1750 W; se l'errore di 1 K dura 30 minuti (T_i = 1800 s), I / T_i = 1 K e la potenza sale al 100 %.
//   Anti-windup: al minimo o al 100 % I smette di crescere.
// Se anche al minimo la stanza va oltre il set-point (errore < −isteresi) il compressore si ferma
// (pausa_termostato) e riparte quando errore > +isteresi.
// P_nom è il calore tolto alla stanza (estate) o portato nella stanza (inverno).
// ---------------------------------------------------------------------------------------------

/**
 * Stato iniziale dello split: spento, stanza alla temperatura iniziale della modalità.
 * @param {object} cfg config.split
 * @param {object} fluido creaFluido(R32)
 */
export function creaSplit(cfg, fluido, { modalita = 'estate', Tstanza = v(cfg[modalita].tStanzaIniziale) } = {}) {
  return { tipo: 'split', cfg, fluido, stato: 'spento', modalita, Tstanza, Tevap: Tstanza, Tcond: Tstanza, integrale: 0, tempo: 0 };
}

/** Errore del termostato (K): positivo quando la stanza ha ancora bisogno dello split. */
export const errore = (modalita, Tstanza, setPoint) => (modalita === 'estate' ? Tstanza - setPoint : setPoint - Tstanza);

/** Richiesta del regolatore PI, prima dei limiti: K · (errore + I / T_i). */
const richiestaPI = (cfg, err, integrale) => v(cfg.guadagno) * (err + integrale / v(cfg.tempoIntegrale));

/**
 * Frazione della potenza nominale chiesta dall'inverter (da minimo a 1).
 * @param {number} err errore del termostato, K
 * @param {number} integrale errore accumulato I, K·s (0 = solo termine proporzionale)
 */
export function frazioneInverter(cfg, err, integrale = 0) {
  return Math.min(Math.max(richiestaPI(cfg, err, integrale), v(cfg.potenzaMinima)), 1);
}

/**
 * Nuovo valore di I con anti-windup: se la potenza è già al limite e l'errore spinge ancora
 * nella stessa direzione, I non cambia (altrimenti crescerebbe senza effetto e poi
 * farebbe sbagliare a lungo il regolatore).
 */
export function aggiornaIntegrale(cfg, err, integrale, dt) {
  const u = richiestaPI(cfg, err, integrale);
  const alMassimo = u >= 1 && err > 0;
  const alMinimo = u <= v(cfg.potenzaMinima) && err < 0;
  return alMassimo || alMinimo ? integrale : integrale + err * dt;
}

/**
 * Un passo dello split.
 * @param {object} s stato restituito da creaSplit() o da un passo precedente
 * @param {object} ingressi { acceso: bool, modalita: 'estate' | 'inverno', tEsterna: K, setPoint?: K }
 * @param {number} dt secondi reali
 */
export function passoSplit(s, { acceso, modalita, tEsterna, setPoint }, dt) {
  const { cfg } = s;
  const sp = setPoint ?? v(cfg[modalita].setPoint);
  const estate = modalita === 'estate';
  // Lato freddo e lato caldo (CLAUDE.md, tabella del modello dinamico)
  const obiettivoEvap = estate ? s.Tstanza - v(cfg.dtBatteriaInterna) : tEsterna - v(cfg.dtBatteriaEsterna);
  const obiettivoCond = estate ? tEsterna + v(cfg.dtBatteriaEsterna) : s.Tstanza + v(cfg.dtBatteriaInterna);

  // 1. Transizioni
  const err = errore(modalita, s.Tstanza, sp);
  const ist = v(cfg.isteresi);
  let stato = s.stato;
  if (!acceso) stato = 'spento';
  else if (stato === 'spento' || modalita !== s.modalita) stato = 'avvio';
  else if (stato === 'avvio' && Math.abs(s.Tevap - obiettivoEvap) < v(cfg.sogliaFineAvvio)) stato = 'regime';
  if ((stato === 'avvio' || stato === 'regime') && err < -ist) stato = 'pausa_termostato';
  else if (stato === 'pausa_termostato' && err > ist) stato = 'avvio';
  const compressore = stato === 'avvio' || stato === 'regime';

  // 2. Temperature di evaporazione e condensazione
  const tau = v(cfg.tau);
  let Tevap;
  let Tcond;
  if (compressore) {
    Tevap = insegui(s.Tevap, obiettivoEvap, dt, tau);
    Tcond = insegui(s.Tcond, obiettivoCond, dt, tau);
  } else {
    const Tfreddo = Math.min(s.Tstanza, tEsterna);
    Tevap = insegui(s.Tevap, Tfreddo, dt, tau);
    Tcond = insegui(s.Tcond, Tfreddo, dt, tau);
  }

  // 3. Potenze
  // Regolatore PI: l'errore accumulato riparte da zero quando il compressore era fermo
  // o quando cambia la modalità (l'errore cambia significato)
  const integralePrima = s.compressore && modalita === s.modalita ? s.integrale : 0;
  const integrale = compressore ? aggiornaIntegrale(cfg, err, integralePrima, dt) : 0;
  const frazione = compressore ? frazioneInverter(cfg, err, integrale) : 0;
  const qStanza = frazione * v(cfg.potenzaNominale); // calore tolto (estate) o portato (inverno)
  const ciclo = compressore ? cicloInFunzione(s.fluido, cfg, Tevap, Tcond) : null;
  const potenzaElettrica = compressore ? qStanza / (estate ? ciclo.copFreddo : ciclo.copCaldo) : 0;
  const qEvap = estate ? qStanza : qStanza - potenzaElettrica;
  const qCond = qEvap + potenzaElettrica;

  // 4. Bilancio della stanza
  const Tstanza = bilancio(s.Tstanza, tEsterna, v(cfg.ua), v(cfg.capacitaTermica), estate ? -qStanza : qStanza, dt);

  return {
    ...s, stato, modalita, Tstanza, Tevap, Tcond, tempo: s.tempo + dt,
    compressore, setPoint: sp, frazione, integrale,
    pBassa: s.fluido.pSat(Tevap),
    pAlta: s.fluido.pSat(Tcond),
    ciclo, qEvap, qCond, potenzaElettrica,
  };
}
