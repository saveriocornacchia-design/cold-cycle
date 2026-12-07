// Scena Everest: pressione dell'aria in funzione della quota e temperatura di ebollizione dell'acqua.
// Testo approvato: contenuti/scena-everest.md. Nessun numero scritto a mano: le pressioni vengono
// dalla formula dell'atmosfera standard, le temperature dalla tabella dell'acqua (CoolProp, verificata su NIST).

const v = (p) => p.valore;

/** 1 Torr in pascal: 101 325 / 760 Pa (definizione del Torr). */
export const TORR = 101325 / 760;

/**
 * Pressione dell'atmosfera standard alla quota h (m), in Pa:
 *   p = p0 · (1 − L · h / T0)^n
 * p0 = pressione al livello del mare (Pa), L = gradiente termico (K/m),
 * T0 = temperatura al livello del mare (K), n = esponente (numero puro).
 * Esempio: Everest, h = 8848 m → 1 − 0,0065 · 8848 / 288,15 = 0,800; 0,800^5,256 = 0,310;
 * × 101 325 Pa = 31 400 Pa circa (0,314 bar).
 */
export function pressioneQuota(h, config) {
  const e = config.everest;
  return v(config.vista.pAtmosfera) * (1 - (v(e.gradienteTermico) * h) / v(e.tMare)) ** v(e.esponente);
}

/**
 * I luoghi della scena, nell'ordine della tabella approvata, con pressione (Pa) e
 * temperatura di ebollizione dell'acqua (K).
 * @param {object} config l'intero config
 * @param {object} acqua creaFluido(acqua.json)
 */
export function luoghiEverest(config, acqua) {
  const e = config.everest;
  const q = e.luoghi;
  const conQuota = (id, quota) => ({ id, quota: v(quota), p: pressioneQuota(v(quota), config), esempio: false });
  const luoghi = [
    conQuota('mare', q.mare),
    conQuota('cortina', q.cortina),
    conQuota('monteBianco', q.monteBianco),
    conQuota('everest', q.everest),
    { id: 'everestMisura', quota: v(q.everest), p: v(e.torrMisurati) * TORR, esempio: false },
    { id: 'pentola', quota: null, p: v(e.pentola), esempio: Boolean(e.pentola.esempio) },
  ];
  return luoghi.map((l) => ({ ...l, T: acqua.TSat(l.p) }));
}

/**
 * Punti della curva di ebollizione dell'acqua tra pMin e pMax (Pa), per il grafico.
 * Calcolati dalla tabella, mai disegnati a mano.
 */
export function curvaEbollizione(acqua, pMin, pMax, n = 120) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const p = pMin + ((pMax - pMin) * i) / n;
    return { p, T: acqua.TSat(p) };
  });
}
