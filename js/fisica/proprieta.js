// Proprietà termodinamiche del refrigerante, lette dalle tabelle JSON in dati/tabelle/.
// Le tabelle sono generate con CoolProp (tools/genera_tabelle.py) e verificate contro NIST
// (dati/verifica-nist.md). Qui NON c'è nessun valore scritto a mano: solo interpolazione.
//
// Unità SI: T in K, p in Pa, h in J/kg, s in J/(kg·K).
//
// Zone del refrigerante:
// - miscela (bifase): p e T stanno sulla curva di saturazione (tabella "saturazione");
// - vapore surriscaldato: griglia (p, ΔT) della tabella "surriscaldato",
//   dove ΔT = T − T_sat(p) è il surriscaldamento;
// - liquido sottoraffreddato: le tabelle non lo coprono. Si usa l'approssimazione del liquido
//   incomprimibile: h(T, p) ≈ h del liquido saturo alla stessa T (idem per s). È verificata nei
//   test contro il punto 3 dei cicli CoolProp (dati/cicli-riferimento.json).
//
// Fuori dalle tabelle i valori NON vengono estrapolati: si usa il bordo e si segnala
// fuoriTabella: true.

/**
 * Cerca l'intervallo [i-1, i] di xs (crescenti) che contiene x e il peso di x nell'intervallo.
 * Fuori intervallo il peso viene limitato a 0 o 1 (valore di bordo).
 */
function intervallo(xs, x) {
  const n = xs.length;
  let lo = 0;
  let hi = n - 1;
  // ricerca binaria: xs[lo] <= x <= xs[hi]
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (xs[m] <= x) lo = m; else hi = m;
  }
  const t = (x - xs[lo]) / (xs[hi] - xs[lo]);
  const fuori = x < xs[0] || x > xs[n - 1];
  return { i: hi, t: Math.min(Math.max(t, 0), 1), fuori };
}

/** Interpolazione lineare di ys in x (xs crescenti): la stessa di tools/verifica_nist.py. */
function interpola(xs, ys, x) {
  const { i, t, fuori } = intervallo(xs, x);
  return { valore: ys[i - 1] + (ys[i] - ys[i - 1]) * t, fuori };
}

/**
 * Crea l'oggetto con le funzioni di un fluido a partire dalla sua tabella JSON (già letta).
 * @param {object} tabella contenuto di dati/tabelle/<fluido>.json
 */
export function creaFluido(tabella) {
  const sat = tabella.saturazione;
  const sur = tabella.surriscaldato;
  // La griglia del surriscaldato ha le pressioni spaziate in modo logaritmico:
  // si interpola in ln(p), che rende le righe equidistanti.
  // La tabella dell'acqua (scena Everest) ha solo la saturazione.
  const lnP = sur ? sur.p.map(Math.log) : null;

  // --- Saturazione ---
  const pSat = (T) => interpola(sat.T, sat.p, T).valore;
  const TSat = (p) => interpola(sat.p, sat.T, p).valore;
  const satT = (T) => {
    const k = (ys) => interpola(sat.T, ys, T).valore;
    return { T, p: pSat(T), hLiq: k(sat.h_liq), hVap: k(sat.h_vap), sLiq: k(sat.s_liq), sVap: k(sat.s_vap), fuoriTabella: interpola(sat.T, sat.p, T).fuori };
  };
  const satP = (p) => satT(TSat(p));

  // --- Vapore surriscaldato: interpolazione bilineare in (ln p, ΔT) ---
  /** Errore chiaro se la tabella (es. acqua) non ha la griglia del surriscaldato. */
  function serveGriglia() {
    if (!sur) throw new Error(`${tabella.fluido}: la tabella non ha il vapore surriscaldato`);
  }

  /** Grandezza della griglia (h, s o T) alla pressione p e surriscaldamento dT. */
  function griglia(nome, p, dT) {
    const r = intervallo(lnP, Math.log(p));
    const c = intervallo(sur.dT, dT);
    const g = sur[nome];
    const a = g[r.i - 1][c.i - 1] + (g[r.i - 1][c.i] - g[r.i - 1][c.i - 1]) * c.t;
    const b = g[r.i][c.i - 1] + (g[r.i][c.i] - g[r.i][c.i - 1]) * c.t;
    return { valore: a + (b - a) * r.t, fuori: r.fuori || c.fuori };
  }
  /** T di saturazione alla pressione p secondo la griglia del surriscaldato (stessa base di ΔT). */
  const TSatGriglia = (p) => interpola(lnP, sur.T_sat, Math.log(p)).valore;

  /**
   * Inverte la griglia: trova il surriscaldamento ΔT a cui la grandezza (h o s) vale y.
   * h e s crescono con ΔT, quindi basta la bisezione.
   */
  function invertiGriglia(nome, p, y) {
    let lo = sur.dT[0];
    let hi = sur.dT[sur.dT.length - 1];
    const fuori = y < griglia(nome, p, lo).valore || y > griglia(nome, p, hi).valore;
    for (let k = 0; k < 50; k++) {
      const m = (lo + hi) / 2;
      if (griglia(nome, p, m).valore < y) lo = m; else hi = m;
    }
    return { dT: (lo + hi) / 2, fuori };
  }

  /**
   * Stato del refrigerante noti pressione e temperatura (fuori dalla curva di saturazione).
   * Sopra T_sat: vapore surriscaldato; sotto: liquido sottoraffreddato.
   */
  function statoPT(p, T) {
    serveGriglia();
    const Ts = TSatGriglia(p);
    if (T >= Ts) {
      const h = griglia('h', p, T - Ts);
      const s = griglia('s', p, T - Ts);
      return { p, T, h: h.valore, s: s.valore, fase: 'vapore', titolo: 1, fuoriTabella: h.fuori };
    }
    const l = satT(T); // liquido incomprimibile: proprietà del liquido saturo alla stessa T
    return { p, T, h: l.hLiq, s: l.sLiq, fase: 'liquido', titolo: 0, fuoriTabella: l.fuoriTabella };
  }

  /**
   * Stato del refrigerante noti pressione ed entalpia: serve dopo la valvola (h costante)
   * e all'uscita del compressore.
   * Restituisce fase ('liquido' | 'miscela' | 'vapore'), titolo (frazione di vapore, da 0 a 1) e T.
   */
  function statoPH(p, h) {
    serveGriglia();
    const l = satP(p);
    if (h <= l.hLiq) {
      // liquido sottoraffreddato: la T è quella a cui il liquido saturo ha entalpia h
      const T = interpola(sat.h_liq, sat.T, h);
      return { p, h, T: T.valore, s: satT(T.valore).sLiq, fase: 'liquido', titolo: 0, fuoriTabella: T.fuori || l.fuoriTabella };
    }
    if (h < l.hVap) {
      const x = (h - l.hLiq) / (l.hVap - l.hLiq);
      return { p, h, T: l.T, s: l.sLiq + x * (l.sVap - l.sLiq), fase: 'miscela', titolo: x, fuoriTabella: l.fuoriTabella };
    }
    const { dT, fuori } = invertiGriglia('h', p, h);
    const T = TSatGriglia(p) + dT;
    return { p, h, T, s: griglia('s', p, dT).valore, fase: 'vapore', titolo: 1, fuoriTabella: fuori };
  }

  /** Vapore alla pressione p con entropia s (uscita del compressore ideale, "isentropico"). */
  function vaporePS(p, s) {
    serveGriglia();
    const { dT, fuori } = invertiGriglia('s', p, s);
    return { p, s, T: TSatGriglia(p) + dT, h: griglia('h', p, dT).valore, fase: 'vapore', titolo: 1, fuoriTabella: fuori };
  }

  return {
    nome: tabella.fluido,
    puntoCritico: tabella.punto_critico,
    limiti: { Tmin: sat.T[0], Tmax: sat.T[sat.T.length - 1], pMin: sat.p[0], pMax: sat.p[sat.p.length - 1] },
    pSat, TSat, satT, satP, statoPT, statoPH, vaporePS,
  };
}
