// Modello della vista: traduce lo stato della simulazione (js/stato.js) in ciò che si vede.
// Le viste (3D, schema 2D, diagramma p-h, pannello schede) leggono SOLO questo oggetto:
// nessun calcolo fisico nelle viste.
//
// Unità: SI come nel resto del codice (K, Pa, W). La conversione in °C e bar avviene solo
// nelle funzioni formatta*() qui sotto, usate dal testo a video.
//
// Regola (CLAUDE.md, "Principio"): ciò che il ragazzo vede deve essere corretto.
// - Compressore acceso: ogni tubo mostra il punto del ciclo che contiene
//   (1 aspirazione, 2 mandata, 3 liquido, 4 dopo la valvola).
// - Compressore fermo: il refrigerante è fermo. Ogni tubo è alla temperatura dell'aria che
//   ha intorno, alla pressione (comune) del circuito; il liquido si raccoglie nello scambiatore
//   più freddo, che resta una miscela alla temperatura di saturazione.

/** Valore di un parametro di config.js. */
const v = (p) => p.valore;

// ---------------------------------------------------------------- colori

/** sRGB '#rrggbb' → OKLab. Formule di B. Ottosson: https://bottosson.github.io/posts/oklab/ */
function oklabDaHex(hex) {
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** OKLab → sRGB [0..255] (stesse formule, al contrario). */
function rgbDaOklab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const gamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
  return lin.map((c) => Math.round(Math.min(Math.max(gamma(c), 0), 1) * 255));
}

/**
 * Colore della temperatura T (K) sulla scala blu → viola → rosso di config.vista.
 * Fuori scala: blu pieno o rosso pieno. Restituisce 'rgb(r, g, b)'.
 */
export function coloreTemperatura(T, cfgVista) {
  const ancore = cfgVista.coloriScala.map(oklabDaHex);
  const t = Math.min(Math.max((T - v(cfgVista.scalaTMin)) / (v(cfgVista.scalaTMax) - v(cfgVista.scalaTMin)), 0), 1);
  const x = t * (ancore.length - 1); // posizione tra le ancore
  const i = Math.min(Math.floor(x), ancore.length - 2);
  const f = x - i;
  const lab = ancore[i].map((c, k) => c + (ancore[i + 1][k] - c) * f);
  const [r, g, b] = rgbDaOklab(lab);
  return `rgb(${r}, ${g}, ${b})`;
}

// ---------------------------------------------------------------- testo a video

/** Temperatura in °C, con virgola decimale e vero segno meno: "−18,0 °C". */
export function formattaTemperatura(T, cfgVista) {
  const c = (T - 273.15).toFixed(v(cfgVista.decimaliTemperatura));
  return `${c.replace('-', '−').replace('.', ',')} °C`.replace(/^−(0,0+) /, '$1 ');
}

/** Pressione in bar, con virgola decimale: "0,56 bar". */
export function formattaPressione(p, cfgVista) {
  return `${(p / 1e5).toFixed(v(cfgVista.decimaliPressione)).replace('-', '−').replace('.', ',')} bar`;
}

// ---------------------------------------------------------------- tubi

/** Livello di pressione di un tubo ('alta' | 'bassa') nella modalità corrente. */
function livelloTubo(impianto, tubo, modalita) {
  if (tubo.pressione) return tubo.pressione; // frigo: scritto nei dati
  if (tubo.id === 'mandata') return 'alta';
  if (tubo.id === 'aspirazione') return 'bassa';
  // split: il tubo collegato alla mandata dalla valvola a 4 vie è in alta, quello collegato
  // all'aspirazione in bassa; gli altri si riconoscono dalla zona.
  for (const [x, y] of impianto.valvola4vie.collegamenti[modalita]) {
    const altro = x === tubo.id ? y : y === tubo.id ? x : null;
    if (altro === 'mandata') return 'alta';
    if (altro === 'aspirazione') return 'bassa';
  }
  return zonaTubo(tubo, modalita) === 'sottoraffreddato' ? 'alta' : 'bassa';
}

const zonaTubo = (tubo, modalita) => (typeof tubo.zona === 'string' ? tubo.zona : tubo.zona[modalita]);

/** Punto del ciclo (1..4) contenuto nel tubo a compressore acceso. */
function puntoTubo(zona, livello) {
  if (zona === 'sottoraffreddato') return 3;
  if (zona === 'bifase') return 4;
  return livello === 'alta' ? 2 : 1;
}

/** Verso del flusso nel tubo: 1 = come 'da' → 'a', −1 = al contrario, 0 = fermo. */
function versoTubo(tubo, modalita, compressore) {
  if (!compressore) return 0;
  return tubo.verso?.[modalita] === 'inverso' ? -1 : 1;
}

// ---------------------------------------------------------------- ambiente

/**
 * Temperatura dell'aria intorno a un componente o a un tubo, a compressore fermo.
 * Frigo: tutto il circuito sta in cucina, tranne l'evaporatore (dentro il freezer).
 * Split: componenti dell'unità interna nella stanza, il resto all'esterno; i tubi che
 *        collegano le due unità corrono quasi tutti fuori.
 */
function ambienteDi(impianto, sim, ingressi, idComponente) {
  if (impianto.id === 'frigorifero') {
    return idComponente === 'evaporatore' ? sim.Tcella : ingressi.tStanza;
  }
  const c = impianto.componenti.find((x) => x.id === idComponente);
  return c?.unita === 'interna' ? sim.Tstanza : ingressi.tEsterna;
}

function ambienteTubo(impianto, sim, ingressi, tubo) {
  if (impianto.id === 'frigorifero') return ingressi.tStanza;
  const unita = (id) => impianto.componenti.find((x) => x.id === id)?.unita;
  return unita(tubo.da) === 'interna' && unita(tubo.a) === 'interna' ? sim.Tstanza : ingressi.tEsterna;
}

/** Ruolo di uno scambiatore nella modalità corrente ('evaporatore' | 'condensatore'). */
const ruoloDi = (c, modalita) => (typeof c.ruolo === 'string' ? c.ruolo : c.ruolo?.[modalita]);

// ---------------------------------------------------------------- modello

/** Riduce uno stato del refrigerante ai campi che servono alla vista. */
function refrigerante(st, cfgVista) {
  return { p: st.p, T: st.T, fase: st.fase, titolo: st.titolo, colore: coloreTemperatura(st.T, cfgVista) };
}

/**
 * Costruisce il modello della vista.
 * @param {object} impianto frigorifero o split da js/impianto.js
 * @param {object} sim stato restituito da passoFrigorifero() / passoSplit()
 * @param {object} ingressi gli stessi ingressi passati alla simulazione (tStanza, tEsterna, ...)
 * @param {object} config l'intero config di js/config.js
 */
export function modelloVista(impianto, sim, ingressi, config) {
  const cfgVista = config.vista;
  const fluido = sim.fluido;
  const modalita = sim.modalita ?? 'estate';
  const compressore = Boolean(sim.compressore && sim.ciclo);
  const p = { alta: sim.pAlta ?? fluido.pSat(sim.Tcond), bassa: sim.pBassa ?? fluido.pSat(sim.Tevap) };

  // --- Tubi ---
  const tubi = {};
  for (const tubo of impianto.tubi) {
    const zona = zonaTubo(tubo, modalita);
    const livello = livelloTubo(impianto, tubo, modalita);
    let st;
    if (compressore) {
      st = sim.ciclo.punti[puntoTubo(zona, livello)];
    } else {
      // refrigerante fermo: temperatura dell'aria intorno, pressione del circuito
      st = statoFermo(fluido, p[livello], ambienteTubo(impianto, sim, ingressi, tubo));
    }
    tubi[tubo.id] = { ...refrigerante(st, cfgVista), livello, verso: versoTubo(tubo, modalita, compressore) };
  }

  // --- Componenti ---
  // A compressore fermo il liquido si raccoglie nello scambiatore nel posto più freddo.
  const scambiatori = impianto.componenti.filter((c) => c.tipo === 'scambiatore');
  const ambienteFreddo = Math.min(...scambiatori.map((c) => ambienteDi(impianto, sim, ingressi, c.id)));
  const componenti = {};
  for (const c of impianto.componenti) {
    const ingresso = impianto.tubi.filter((t) => entraIn(t, c.id, modalita)).map((t) => t.id);
    const uscita = impianto.tubi.filter((t) => esceDa(t, c.id, modalita)).map((t) => t.id);
    const ruolo = c.tipo === 'scambiatore' ? ruoloDi(c, modalita) : null;
    let interno = null; // stato dentro uno scambiatore
    if (ruolo) {
      const Tsat = ruolo === 'evaporatore' ? sim.Tevap : sim.Tcond;
      const pr = ruolo === 'evaporatore' ? p.bassa : p.alta;
      if (compressore) {
        // evapora o condensa: miscela alla temperatura di saturazione
        // (titolo null: dentro lo scambiatore cambia da un capo all'altro)
        interno = refrigerante({ p: pr, T: Tsat, fase: 'miscela', titolo: null }, cfgVista);
      } else {
        const Taria = ambienteDi(impianto, sim, ingressi, c.id);
        const st = Taria === ambienteFreddo
          ? { p: pr, T: fluido.TSat(pr), fase: 'miscela', titolo: null } // qui si raccoglie il liquido
          : statoFermo(fluido, pr, Taria);
        interno = refrigerante(st, cfgVista);
      }
    }
    componenti[c.id] = { ruolo, ingresso, uscita, interno };
  }

  // --- Strumenti (manometri): pressione assoluta e relativa ---
  const strumenti = {};
  for (const s of impianto.strumenti ?? []) {
    const pa = tubi[s.suTubo].p;
    strumenti[s.id] = { pAssoluta: pa, pRelativa: pa - v(cfgVista.pAtmosfera) };
  }

  // --- Prestazioni: durante l'avvio niente COP né potenza (CLAUDE.md, issue #10) ---
  const inAvvio = sim.stato === 'avvio';
  const mostra = compressore && !inAvvio;
  const cop = !mostra ? null : impianto.id === 'split' && modalita === 'inverno' ? sim.ciclo.copCaldo : sim.ciclo.copFreddo;

  return {
    impianto: impianto.id,
    stato: sim.stato,
    modalita: impianto.id === 'split' ? modalita : null,
    compressore,
    inAvvio,
    pAlta: p.alta,
    pBassa: p.bassa,
    tubi,
    componenti,
    strumenti,
    prestazioni: {
      cop,
      potenzaElettrica: mostra ? sim.potenzaElettrica : null,
      qEvap: sim.qEvap,
      qCond: sim.qCond,
      testoCop: config.testoCop,
    },
    ambiente: impianto.id === 'frigorifero'
      ? { Tcella: sim.Tcella, tStanza: ingressi.tStanza }
      : { Tstanza: sim.Tstanza, tEsterna: ingressi.tEsterna, setPoint: sim.setPoint },
  };
}

/**
 * Refrigerante fermo alla pressione p e alla temperatura dell'aria T_aria.
 * Se l'aria è più calda della T di ebollizione: vapore. Se è più fredda: il vapore condensa
 * finché la pressione non scende, quindi lì si trova una miscela alla T di saturazione
 * (è il punto più freddo, dove migra il refrigerante).
 */
function statoFermo(fluido, p, Taria) {
  const Tsat = fluido.TSat(p);
  if (Taria > Tsat) return fluido.statoPT(p, Taria);
  return { p, T: Tsat, fase: 'miscela', titolo: null };
}

/** Il tubo entra nel componente (nel verso del flusso della modalità corrente)? */
function entraIn(t, id, modalita) {
  const inverso = t.verso?.[modalita] === 'inverso';
  return (inverso ? t.da : t.a) === id;
}

function esceDa(t, id, modalita) {
  const inverso = t.verso?.[modalita] === 'inverso';
  return (inverso ? t.a : t.da) === id;
}
