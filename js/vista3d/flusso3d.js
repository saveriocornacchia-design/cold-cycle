// Bolle (vapore) e gocce (liquido) che scorrono nei tubi e negli scambiatori della vista 3D.
// Due InstancedMesh: una sola geometria per le bolle e una per le gocce, disegnate in molte copie
// con un solo ordine alla scheda grafica. A ogni frame cambiano solo le posizioni delle copie.
//
// Che cosa si vede (dal modello della vista, nessun calcolo fisico qui):
// - tubo di vapore: solo bolle; tubo di liquido: solo gocce; miscela: bolle e gocce secondo il titolo
//   (la frazione di vapore);
// - dentro uno scambiatore la frazione cambia lungo il percorso: nel condensatore da tutto vapore
//   (ingresso) a tutto liquido (uscita), nell'evaporatore dalla miscela dopo la valvola a tutto vapore;
// - compressore fermo o movimento ridotto: bolle e gocce ferme.

const v = (p) => p.valore;
const AUREO = 0.6180339887; // per distribuire bolle e gocce in modo regolare, senza file ordinate

/** Frazione di vapore di un tratto: vapore = 1, liquido = 0, miscela = titolo (0,5 se non noto). */
function frazioneVapore(r) {
  if (r.fase === 'vapore') return 1;
  if (r.fase === 'liquido') return 0;
  return r.titolo ?? 0.5;
}

/**
 * @param {object} opz { THREE, scena, config, curveTubi, curveInterne, impianto }
 *   curveTubi: id tubo → curva; curveInterne: id componente → curva dentro lo scambiatore
 */
export function creaFlusso3d({ THREE, scena, config, curveTubi, curveInterne, impianto }) {
  const c3 = config.vista3d;
  const raggio = (v(c3.diametroTubo) / 2) * v(c3.grandezzaSegni);
  const passo = v(c3.distanzaSegni);

  // tratti percorsi dal refrigerante
  const tratti = [
    ...Object.entries(curveTubi).map(([id, curva]) => ({ tipo: 'tubo', id, curva })),
    ...Object.entries(curveInterne).map(([id, curva]) => ({ tipo: 'interno', id, curva })),
  ].map((t) => ({ ...t, lunghezza: t.curva.getLength() }));

  // segni: posizione iniziale lungo il tratto (da 0 a 1) e numero d'ordine
  const segni = [];
  for (const t of tratti) {
    const n = Math.max(2, Math.floor(t.lunghezza / passo));
    for (let i = 0; i < n; i++) segni.push({ tratto: t, u0: i / n, hash: (segni.length * AUREO) % 1 });
  }

  const bolle = new THREE.InstancedMesh(
    new THREE.SphereGeometry(raggio, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, transparent: true, opacity: 0.9 }),
    segni.length,
  );
  const gocce = new THREE.InstancedMesh(
    new THREE.SphereGeometry(raggio * 0.85, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.3 }),
    segni.length,
  );
  for (const m of [bolle, gocce]) {
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; // le copie sono sparse ovunque: niente esclusione per riquadro
    scena.add(m);
  }

  // tubi che entrano ed escono da ogni componente (per la frazione di vapore lungo lo scambiatore)
  const ingressoDi = (id) => impianto.tubi.find((t) => t.a === id)?.id;
  const uscitaDi = (id) => impianto.tubi.find((t) => t.da === id)?.id;

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const unoSc = new THREE.Vector3(1, 1, 1);
  const zeroSc = new THREE.Vector3(0, 0, 0);
  const punto = new THREE.Vector3();
  let percorso = 0; // metri percorsi dall'inizio (solo quando il refrigerante si muove)
  let primaVolta = true;

  /**
   * @param {object} modello modello della vista
   * @param {object} info { dtSchermo, animazioni }
   */
  function aggiorna(modello, { dtSchermo, animazioni }) {
    const muove = animazioni && modello.compressore;
    if (muove) percorso += v(c3.velocitaFlusso) * dtSchermo;
    if (!muove && !primaVolta && !cambiato(modello)) return; // niente da ridisegnare
    primaVolta = false;

    for (let k = 0; k < segni.length; k++) {
      const s = segni[k];
      const t = s.tratto;
      // verso del flusso: nei tubi dal modello (1, −1, 0); dentro i componenti sempre in avanti
      const verso = t.tipo === 'tubo' ? modello.tubi[t.id].verso : (modello.compressore ? 1 : 0);
      const u = (((s.u0 + (verso * percorso) / t.lunghezza) % 1) + 1) % 1;
      t.curva.getPointAt(u, punto);

      let x; // frazione di vapore in questo punto
      if (t.tipo === 'tubo') {
        x = frazioneVapore(modello.tubi[t.id]);
      } else if (modello.compressore) {
        const xIn = frazioneVapore(modello.tubi[ingressoDi(t.id)]);
        const xOut = frazioneVapore(modello.tubi[uscitaDi(t.id)]);
        x = xIn + (xOut - xIn) * u;
      } else {
        x = frazioneVapore(modello.componenti[t.id].interno ?? modello.tubi[ingressoDi(t.id)]);
      }
      const bolla = s.hash < x;
      m4.compose(punto, q, bolla ? unoSc : zeroSc);
      bolle.setMatrixAt(k, m4);
      m4.compose(punto, q, bolla ? zeroSc : unoSc);
      gocce.setMatrixAt(k, m4);
    }
    bolle.instanceMatrix.needsUpdate = true;
    gocce.instanceMatrix.needsUpdate = true;
  }

  // A refrigerante fermo si ridisegna solo se cambia la fase di qualche tratto
  let firmaPrecedente = '';
  function cambiato(modello) {
    const firma = Object.values(modello.tubi).map((t) => `${t.fase}${t.titolo}`).join('|')
      + Object.values(modello.componenti).map((c) => c.interno?.fase ?? '').join('|');
    if (firma === firmaPrecedente) return false;
    firmaPrecedente = firma;
    return true;
  }

  return { aggiorna, numeroSegni: segni.length };
}
