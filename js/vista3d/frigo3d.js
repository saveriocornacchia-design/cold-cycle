// Vista 3D del frigorifero (prima versione, grezza): mobile trasparente, componenti come primitive
// nelle posizioni pos3d di js/impianto.js, tubi colorati con la temperatura del refrigerante.
// Legge SOLO il modello della vista (js/vista/modello-vista.js): nessun calcolo fisico qui.
// Regola di prestazione (CLAUDE.md): le geometrie si creano una volta; a ogni frame cambiano
// solo colori e rotazioni.

const v = (p) => p.valore;

/**
 * Crea la vista 3D del frigo dentro il contenitore.
 * @param {object} opz { contenitore, THREE, OrbitControls, impianto, config }
 */
export function creaVista3dFrigo({ contenitore, THREE, OrbitControls, impianto, config }) {
  const c3 = config.vista3d;
  const W = v(c3.mobileLarghezza);
  const D = v(c3.mobileProfondita);
  const H = v(c3.mobileAltezza);
  const zRetro = -D - 0.03; // i tubi corrono appena dietro lo schienale

  // --- scena, telecamera, luci ---
  const scena = new THREE.Scene();
  scena.background = new THREE.Color(0xf2f4f7);
  const camera = new THREE.PerspectiveCamera(v(c3.angoloCamera), 1, 0.05, 20);
  camera.position.set(1.9, 1.5, 1.6);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
  contenitore.appendChild(renderer.domElement);
  scena.add(new THREE.HemisphereLight(0xffffff, 0x8a93a3, 2.2));
  const sole = new THREE.DirectionalLight(0xffffff, 1.5);
  sole.position.set(2, 3, 2);
  scena.add(sole);

  const controlli = new OrbitControls(camera, renderer.domElement);
  controlli.target.set(0, H / 2, -D / 2);
  controlli.enableDamping = true;
  controlli.listenToKeyEvents(renderer.domElement); // Maiusc + frecce: ruota
  renderer.domElement.tabIndex = 0;
  controlli.update();

  // --- pavimento e mobile (trasparente: "raggi X" sempre attivi in questa prima versione) ---
  const pavimento = new THREE.Mesh(
    new THREE.CircleGeometry(1.6, 48),
    new THREE.MeshStandardMaterial({ color: 0xdfe3ea }),
  );
  pavimento.rotation.x = -Math.PI / 2;
  scena.add(pavimento);

  const vetro = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false });
  const spigoli = new THREE.LineBasicMaterial({ color: 0x7a8494 });
  const mobile = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), vetro);
  mobile.position.set(0, H / 2, -D / 2);
  scena.add(mobile);
  const contorno = new THREE.LineSegments(new THREE.EdgesGeometry(mobile.geometry), spigoli);
  contorno.position.copy(mobile.position);
  scena.add(contorno);
  // divisione tra freezer (in basso) e frigo (in alto)
  const ripiano = new THREE.Mesh(new THREE.BoxGeometry(W - 0.02, 0.04, D - 0.02), vetro);
  ripiano.position.set(0, v(c3.altezzaFreezer), -D / 2);
  scena.add(ripiano);

  // --- componenti ---
  const pos = (c) => new THREE.Vector3(c.pos3d.x, c.pos3d.y, c.pos3d.z);
  const comp = Object.fromEntries(impianto.componenti.map((c) => [c.id, c]));
  const metallo = (colore) => new THREE.MeshStandardMaterial({ color: colore, metalness: 0.3, roughness: 0.5 });
  const oggetti = {}; // id componente → mesh (per i colori)

  // compressore: cilindro scuro ("grande come un melone")
  const compressore = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.18, 32), metallo(0x2b2f36));
  compressore.position.copy(pos(comp.compressore));
  scena.add(compressore);
  oggetti.compressore = compressore;

  // condensatore: serpentina sul retro
  const pc = pos(comp.condensatore);
  const punti = [];
  const passate = 10;
  for (let i = 0; i <= passate; i++) {
    const y = pc.y - 0.55 + (1.1 * i) / passate;
    const x = i % 2 ? W / 2 - 0.08 : -W / 2 + 0.08;
    punti.push(new THREE.Vector3(-x, y, pc.z), new THREE.Vector3(x, y, pc.z));
  }
  const condensatore = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punti, false, 'catmullrom', 0.05), 400, v(c3.diametroTubo) / 2, 8),
    new THREE.MeshStandardMaterial({ color: 0x888888 }),
  );
  scena.add(condensatore);
  oggetti.condensatore = condensatore;

  // tubo capillare: piccolo rotolo
  const capillare = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.003, 8, 48), new THREE.MeshStandardMaterial({ color: 0x888888 }));
  capillare.position.copy(pos(comp.capillare));
  scena.add(capillare);
  oggetti.capillare = capillare;

  // evaporatore: blocco di tubi e lamelle dietro la parete del freezer
  const evaporatore = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.05), new THREE.MeshStandardMaterial({ color: 0x888888 }));
  evaporatore.position.copy(pos(comp.evaporatore));
  scena.add(evaporatore);
  oggetti.evaporatore = evaporatore;

  // ventola del freezer: disco con pale
  const ventola = new THREE.Group();
  for (let k = 0; k < 4; k++) {
    const pala = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.015, 0.004), metallo(0x4a5160));
    pala.position.x = 0.028;
    const braccio = new THREE.Group();
    braccio.rotation.z = (k * Math.PI) / 2;
    braccio.add(pala);
    ventola.add(braccio);
  }
  ventola.position.copy(pos(comp.ventola_freezer));
  scena.add(ventola);

  // --- tubi tra i componenti: percorso a gomito dietro lo schienale ---
  const tubi = {};
  for (const t of impianto.tubi) {
    const a = pos(comp[t.da]);
    const b = pos(comp[t.a]);
    const percorso = new THREE.CurvePath();
    const tappe = [a, new THREE.Vector3(a.x, a.y, zRetro), new THREE.Vector3(a.x, b.y, zRetro), new THREE.Vector3(b.x, b.y, zRetro), b];
    for (let i = 0; i < tappe.length - 1; i++) {
      if (tappe[i].distanceTo(tappe[i + 1]) > 1e-6) percorso.add(new THREE.LineCurve3(tappe[i], tappe[i + 1]));
    }
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(percorso, 120, v(c3.diametroTubo) / 2, 8),
      new THREE.MeshStandardMaterial({ color: 0x888888 }),
    );
    scena.add(mesh);
    tubi[t.id] = mesh;
  }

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
  function disegna(modello, { dtSchermo, animazioni }) {
    for (const [id, mesh] of Object.entries(tubi)) colora(mesh, modello.tubi[id].colore);
    colora(condensatore, modello.componenti.condensatore.interno.colore);
    colora(evaporatore, modello.componenti.evaporatore.interno.colore);
    colora(capillare, modello.tubi.bifase.colore);
    // la ventola del freezer gira quando il compressore è acceso
    if (animazioni && modello.compressore) ventola.rotation.z += dtSchermo * 12;
    controlli.update();
    renderer.render(scena, camera);
  }

  return { disegna, ridimensiona };
}
