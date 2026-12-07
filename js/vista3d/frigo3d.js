// Vista 3D del frigorifero: mobile (opaco o trasparente con i "raggi X"), componenti fatti con
// primitive e tubi, tutti costruiti dai dati di js/impianto.js (forma3d, attacchi3d, percorso3d).
// Legge SOLO il modello della vista (js/vista/modello-vista.js): nessun calcolo fisico qui.
// Prestazioni (CLAUDE.md): le geometrie si creano una volta; a ogni frame cambiano solo colori,
// rotazioni e posizioni.

import { creaFlusso3d } from './flusso3d.js';

const v = (p) => p.valore;

/**
 * Crea la vista 3D del frigo dentro il contenitore.
 * @param {object} opz
 *   contenitore  elemento HTML che ospita il disegno
 *   THREE, OrbitControls  moduli di three.js (caricati da CDN)
 *   impianto     js/impianto.js → frigorifero
 *   config       l'intero config
 *   onScegli(id) chiamata con click o tap su un componente (apre la scheda)
 */
export function creaVista3dFrigo({ contenitore, THREE, OrbitControls, impianto, config, onScegli }) {
  const c3 = config.vista3d;
  const W = v(c3.mobileLarghezza);
  const D = v(c3.mobileProfondita);
  const H = v(c3.mobileAltezza);
  const rTubo = v(c3.diametroTubo) / 2;
  const P = (o) => new THREE.Vector3(o.x, o.y, o.z);

  // --- scena, telecamera, luci ---
  const scena = new THREE.Scene();
  scena.background = new THREE.Color(0xf2f4f7);
  const camera = new THREE.PerspectiveCamera(v(c3.angoloCamera), 1, 0.05, 20);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  contenitore.prepend(canvas);
  scena.add(new THREE.HemisphereLight(0xffffff, 0x8a93a3, 2.2));
  const sole = new THREE.DirectionalLight(0xffffff, 1.5);
  sole.position.set(2, 3, 2);
  scena.add(sole);

  // Vista iniziale: di tre quarti da dietro a destra, per vedere compressore e condensatore
  const vistaIniziale = { posizione: new THREE.Vector3(1.7, 1.45, -2.2), bersaglio: new THREE.Vector3(0, H * 0.45, -D / 2) };
  const controlli = new OrbitControls(camera, canvas);
  controlli.enableDamping = true;
  controlli.listenToKeyEvents(canvas); // Maiusc + frecce: ruota
  function tornaAllaVistaIniziale() {
    camera.position.copy(vistaIniziale.posizione);
    controlli.target.copy(vistaIniziale.bersaglio);
    controlli.update();
  }
  tornaAllaVistaIniziale();

  // --- pavimento e mobile ---
  const pavimento = new THREE.Mesh(new THREE.CircleGeometry(1.8, 48), new THREE.MeshStandardMaterial({ color: 0xdfe3ea }));
  pavimento.rotation.x = -Math.PI / 2;
  scena.add(pavimento);

  const materialeMobile = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  const mobile = new THREE.Group();
  const scatola = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), materialeMobile);
  scatola.position.set(0, H / 2, -D / 2);
  const ripiano = new THREE.Mesh(new THREE.BoxGeometry(W - 0.02, 0.04, D - 0.02), materialeMobile);
  ripiano.position.set(0, v(c3.altezzaFreezer), -D / 2);
  const spigoli = new THREE.LineSegments(new THREE.EdgesGeometry(scatola.geometry), new THREE.LineBasicMaterial({ color: 0x7a8494 }));
  spigoli.position.copy(scatola.position);
  // linea tra le due porte (freezer in basso, frigo in alto)
  const fessura = new THREE.Mesh(new THREE.BoxGeometry(W, 0.006, 0.004), new THREE.MeshBasicMaterial({ color: 0x7a8494 }));
  fessura.position.set(0, v(c3.altezzaFreezer), 0.002);
  mobile.add(scatola, ripiano, spigoli, fessura);
  scena.add(mobile);

  /** Raggi X: mobile trasparente (si vedono i tubi) o opaco (come dal vero). */
  function raggiX(attivi) {
    materialeMobile.transparent = attivi;
    materialeMobile.opacity = attivi ? 0.15 : 1;
    materialeMobile.depthWrite = !attivi;
    materialeMobile.needsUpdate = true;
  }

  // --- componenti, costruiti da forma3d ---
  const comp = Object.fromEntries(impianto.componenti.map((c) => [c.id, c]));
  const attacco = (c, verso) => P(c.attacchi3d?.[verso] ?? c.pos3d);
  const materialeRefrigerante = () => new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.45 });
  const gruppi = {}; // id → THREE.Group (per selezione e contorno)
  const curveInterne = {}; // id scambiatore/capillare → curva percorsa dal refrigerante
  const colorabili = {}; // id → mesh colorata con la temperatura

  for (const c of impianto.componenti) {
    const g = new THREE.Group();
    g.userData.id = c.id;
    const f = c.forma3d ?? {};
    if (f.tipo === 'cilindro') {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(f.raggio, f.raggio, f.altezza, 32),
        new THREE.MeshStandardMaterial({ color: 0x2b2f36, metalness: 0.3, roughness: 0.5 }));
      m.position.copy(P(c.pos3d));
      g.add(m);
    } else if (f.tipo === 'serpentina') {
      const curva = curvaSerpentina(THREE, c, f);
      const m = new THREE.Mesh(new THREE.TubeGeometry(curva, 600, rTubo, 8), materialeRefrigerante());
      g.add(m);
      curveInterne[c.id] = curva;
      colorabili[c.id] = m;
    } else if (f.tipo === 'rotolo') {
      const curva = curvaRotolo(THREE, c, f);
      const m = new THREE.Mesh(new THREE.TubeGeometry(curva, 200, f.spessore * 2, 6), materialeRefrigerante());
      g.add(m);
      curveInterne[c.id] = curva;
      colorabili[c.id] = m;
    } else if (f.tipo === 'blocco') {
      // lamelle (blocco semitrasparente) con dentro il tubo a serpentina
      const lamelle = new THREE.Mesh(new THREE.BoxGeometry(f.larghezza, f.altezza, f.profondita),
        new THREE.MeshStandardMaterial({ color: 0xb8c0cc, transparent: true, opacity: 0.35, depthWrite: false }));
      lamelle.position.copy(P(c.pos3d));
      const curva = curvaSerpentina(THREE, c, { larghezza: f.larghezza - 0.04, altezza: f.altezza - 0.04, passate: 4 }, true);
      const m = new THREE.Mesh(new THREE.TubeGeometry(curva, 300, rTubo, 8), materialeRefrigerante());
      g.add(lamelle, m);
      curveInterne[c.id] = curva;
      colorabili[c.id] = m;
    } else if (f.tipo === 'ventola') {
      const elica = new THREE.Group();
      for (let k = 0; k < 4; k++) {
        const pala = new THREE.Mesh(new THREE.BoxGeometry(f.raggio * 0.9, f.raggio * 0.3, 0.004),
          new THREE.MeshStandardMaterial({ color: 0x4a5160 }));
        pala.position.x = f.raggio * 0.5;
        const braccio = new THREE.Group();
        braccio.rotation.z = (k * Math.PI) / 2;
        braccio.add(pala);
        elica.add(braccio);
      }
      elica.position.copy(P(c.pos3d));
      g.add(elica);
      g.userData.elica = elica;
    }
    scena.add(g);
    gruppi[c.id] = g;
  }

  // --- tubi: attacco del componente di partenza → tappe → attacco di arrivo ---
  const curveTubi = {};
  const meshTubi = {};
  for (const t of impianto.tubi) {
    const tappe = [attacco(comp[t.da], 'uscita'), ...(t.percorso3d ?? []).map(P), attacco(comp[t.a], 'ingresso')];
    const curva = new THREE.CurvePath();
    for (let i = 0; i < tappe.length - 1; i++) {
      if (tappe[i].distanceTo(tappe[i + 1]) > 1e-6) curva.add(new THREE.LineCurve3(tappe[i], tappe[i + 1]));
    }
    const m = new THREE.Mesh(new THREE.TubeGeometry(curva, 160, rTubo, 8), materialeRefrigerante());
    scena.add(m);
    curveTubi[t.id] = curva;
    meshTubi[t.id] = m;
  }

  // --- bolle e gocce (InstancedMesh) ---
  const flusso = creaFlusso3d({ THREE, scena, config, curveTubi, curveInterne, impianto });

  // --- selezione: contorno ed etichetta al passaggio del mouse, scheda con click o tap ---
  const contorno = new THREE.BoxHelper(undefined, 0x1d4ed8);
  contorno.visible = false;
  scena.add(contorno);
  const etichetta = document.createElement('div');
  etichetta.className = 'etichetta3d';
  etichetta.hidden = true;
  contenitore.append(etichetta);
  const raggio = new THREE.Raycaster();
  const puntatore = new THREE.Vector2();
  const selezionabili = Object.values(gruppi);

  function componenteSotto(evento) {
    const r = canvas.getBoundingClientRect();
    puntatore.set(((evento.clientX - r.left) / r.width) * 2 - 1, -((evento.clientY - r.top) / r.height) * 2 + 1);
    raggio.setFromCamera(puntatore, camera);
    for (const colpo of raggio.intersectObjects(selezionabili, true)) {
      let o = colpo.object;
      while (o && !o.userData.id) o = o.parent;
      if (o) return o.userData.id;
    }
    return null;
  }

  let evidenziato = null;
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return; // l'etichetta al passaggio è solo per il mouse
    const id = componenteSotto(e);
    if (id !== evidenziato) {
      evidenziato = id;
      contorno.visible = Boolean(id);
      if (id) contorno.setFromObject(gruppi[id]);
      etichetta.hidden = !id;
      if (id) etichetta.textContent = comp[id].nome;
      canvas.style.cursor = id ? 'pointer' : '';
    }
    if (id) {
      const r = contenitore.getBoundingClientRect();
      etichetta.style.left = `${e.clientX - r.left + 14}px`;
      etichetta.style.top = `${e.clientY - r.top + 14}px`;
    }
  });
  canvas.addEventListener('pointerleave', () => {
    evidenziato = null;
    contorno.visible = false;
    etichetta.hidden = true;
  });
  // click o tap: solo se il puntatore non si è mosso (altrimenti era una rotazione)
  let inizio = null;
  canvas.addEventListener('pointerdown', (e) => { inizio = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!inizio || Math.hypot(e.clientX - inizio.x, e.clientY - inizio.y) > 6) return;
    const id = componenteSotto(e);
    if (id) onScegli?.(id);
  });

  // --- dimensioni del disegno: segue il contenitore ---
  function ridimensiona() {
    const w = contenitore.clientWidth;
    const h = contenitore.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(ridimensiona).observe(contenitore);
  ridimensiona();

  // --- aggiornamento a ogni frame ---
  const ultimoColore = new Map();
  function colora(mesh, colore) {
    if (ultimoColore.get(mesh) === colore) return;
    ultimoColore.set(mesh, colore);
    mesh.material.color.setStyle(colore);
  }

  /**
   * @param {object} modello modello della vista del frigo
   * @param {object} info { dtSchermo, animazioni } dal loop unico
   */
  function disegna(modello, info) {
    for (const [id, mesh] of Object.entries(meshTubi)) colora(mesh, modello.tubi[id].colore);
    colora(colorabili.condensatore, modello.componenti.condensatore.interno.colore);
    colora(colorabili.evaporatore, modello.componenti.evaporatore.interno.colore);
    colora(colorabili.capillare, modello.tubi.bifase.colore);
    if (info.animazioni && modello.compressore) {
      gruppi.ventola_freezer.userData.elica.rotation.z += info.dtSchermo * v(c3.velocitaVentola);
    }
    flusso.aggiorna(modello, info);
    controlli.update();
    renderer.render(scena, camera);
  }

  raggiX(true);
  return { disegna, raggiX, tornaAllaVistaIniziale, canvas };
}

/**
 * Serpentina: righe orizzontali dall'attacco d'ingresso a quello d'uscita, alternando il verso.
 * Con 'verticaleInversa' le righe vanno dal basso verso l'alto (evaporatore).
 */
function curvaSerpentina(THREE, c, f, verticaleInversa = false) {
  const ingresso = c.attacchi3d.ingresso;
  const uscita = c.attacchi3d.uscita;
  const z = c.pos3d.z;
  const righe = f.passate + 1;
  const ySu = c.pos3d.y + f.altezza / 2;
  const yGiu = c.pos3d.y - f.altezza / 2;
  const xDx = c.pos3d.x + f.larghezza / 2;
  const xSx = c.pos3d.x - f.larghezza / 2;
  const punti = [new THREE.Vector3(ingresso.x, ingresso.y, ingresso.z)];
  for (let i = 0; i < righe; i++) {
    const t = i / (righe - 1);
    const y = verticaleInversa ? yGiu + (ySu - yGiu) * t : ySu - (ySu - yGiu) * t;
    // la prima riga parte dal lato dell'ingresso
    const daDestra = (ingresso.x > c.pos3d.x) === (i % 2 === 0);
    punti.push(new THREE.Vector3(daDestra ? xDx : xSx, y, z), new THREE.Vector3(daDestra ? xSx : xDx, y, z));
  }
  punti.push(new THREE.Vector3(uscita.x, uscita.y, uscita.z));
  const curva = new THREE.CurvePath();
  for (let i = 0; i < punti.length - 1; i++) {
    if (punti[i].distanceTo(punti[i + 1]) > 1e-6) curva.add(new THREE.LineCurve3(punti[i], punti[i + 1]));
  }
  return curva;
}

/** Rotolo del capillare: un'elica verticale tra l'attacco d'ingresso (in basso) e quello d'uscita. */
function curvaRotolo(THREE, c, f) {
  const a = c.attacchi3d.ingresso;
  const b = c.attacchi3d.uscita;
  const giri = 5;
  const n = 120;
  const punti = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const ang = t * giri * 2 * Math.PI;
    punti.push(new THREE.Vector3(
      c.pos3d.x + f.raggio * Math.sin(ang),
      a.y + (b.y - a.y) * t,
      c.pos3d.z + f.raggio * (1 - Math.cos(ang)) * 0.5,
    ));
  }
  return new THREE.CatmullRomCurve3(punti);
}
