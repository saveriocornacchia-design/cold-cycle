// I 4 punti del ciclo frigorifero a compressione di vapore.
// Stesse formule di tools/calcola_cicli.py (che usa CoolProp): i test confrontano i due risultati.
//
// Numerazione dei punti:
//   1 uscita evaporatore  (vapore surriscaldato, bassa pressione)
//   2 uscita compressore  (vapore surriscaldato, alta pressione)
//   3 uscita condensatore (liquido sottoraffreddato, alta pressione)
//   4 uscita valvola      (miscela liquido + vapore, bassa pressione)
//
// Formule (per ogni kg di refrigerante che gira):
//   compressore:  h2 = h1 + (h2s − h1) / η
//                 h2s = entalpia che avrebbe un compressore ideale (entropia costante), in J/kg
//                 η   = rendimento isentropico (numero puro tra 0 e 1)
//   valvola:      h4 = h3  (l'entalpia non cambia)
//   evaporatore:  q_evap = h1 − h4  calore assorbito dal lato freddo, J/kg
//   compressore:  w      = h2 − h1  lavoro (energia elettrica), J/kg
//   condensatore: q_cond = h2 − h3  calore ceduto al lato caldo, J/kg  (= q_evap + w)
//   COP freddo = q_evap / w; COP caldo = q_cond / w   ("COP del solo circuito, senza ventole")
//   Limite di Carnot: COP freddo < T_evap / (T_cond − T_evap), temperature in K.
// Esempio con il frigo di riferimento: q_evap ≈ 238 kJ/kg e w ≈ 142 kJ/kg, quindi
// COP freddo ≈ 1,7 (dati/cicli-riferimento.json).

/**
 * Calcola il ciclo.
 * @param {object} fluido oggetto restituito da creaFluido()
 * @param {object} par { Tevap, Tcond, surriscaldamento, sottoraffreddamento, rendimento } (K, K, K, K, 1)
 */
export function calcolaCiclo(fluido, { Tevap, Tcond, surriscaldamento, sottoraffreddamento, rendimento }) {
  const pBassa = fluido.pSat(Tevap);
  const pAlta = fluido.pSat(Tcond);

  const p1 = fluido.statoPT(pBassa, Tevap + surriscaldamento);
  const ideale = fluido.vaporePS(pAlta, p1.s);
  const h2 = p1.h + (ideale.h - p1.h) / rendimento;
  const p2 = { ...fluido.statoPH(pAlta, h2), Tisentropica: ideale.T };
  const p3 = fluido.statoPT(pAlta, Tcond - sottoraffreddamento);
  const p4 = fluido.statoPH(pBassa, p3.h);

  const qEvap = p1.h - p4.h;
  const w = p2.h - p1.h;
  const qCond = p2.h - p3.h;
  return {
    Tevap, Tcond, pBassa, pAlta,
    punti: { 1: p1, 2: p2, 3: p3, 4: p4 },
    qEvap, w, qCond,
    copFreddo: qEvap / w,
    copCaldo: qCond / w,
    copCarnotFreddo: Tevap / (Tcond - Tevap),
    copCarnotCaldo: Tcond / (Tcond - Tevap),
    fuoriTabella: [p1, p2, p3, p4, ideale].some((p) => p.fuoriTabella),
  };
}
