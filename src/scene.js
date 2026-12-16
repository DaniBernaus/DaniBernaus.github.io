// Escena 3D del fondo (Three.js):
// - un chip con las iniciales "DB", pegado al hueco de la portada; sigue al ratón
//   y se "desmonta" por capas al bajar,
// - pistas de circuito con pulsos de luz detrás del chip,
// - partículas y figuras de alambre repartidas por toda la página, que se
//   mueven a distinta velocidad al bajar (parallax).
// Si el navegador no tiene WebGL, devuelve null y se queda el fondo de CSS.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const GREEN = 0x34d399;
const CYAN = 0x22d3ee;
const AMBER = 0xfbbf24;

export function startScene(canvas, anchor) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.4 : 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = reducedQuery.matches;
  reducedQuery.addEventListener?.('change', (e) => (reduced = e.matches));

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x06080d, 16, 48);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 140);
  const CAM_Z = 16;
  camera.position.set(0, 0, CAM_Z);

  scene.add(new THREE.HemisphereLight(0xcfefff, 0x06140f, 0.7));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(5, 7, 10);
  scene.add(key);
  const greenLight = new THREE.PointLight(GREEN, 70, 30, 2);
  greenLight.position.set(-6, -3, 6);
  scene.add(greenLight);
  const cyanLight = new THREE.PointLight(CYAN, 45, 30, 2);
  cyanLight.position.set(7, 5, 5);
  scene.add(cyanLight);

  const chip = buildChip();
  scene.add(chip.group);
  const traces = buildTraces();
  scene.add(traces.group);
  const dust = buildDust(small ? 650 : 1500);
  scene.add(dust.points);
  const shapes = buildShapes(small ? 8 : 14);
  shapes.forEach((s) => scene.add(s.mesh));

  // --- Estado ---
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let smoothScroll = window.scrollY;
  let docHeight = document.documentElement.scrollHeight;
  let running = true;
  let last = performance.now();
  let time = 0;

  window.addEventListener('pointermove', (e) => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  // --- Ayudas: punto de la pantalla (px) → punto del mundo en el plano z ---
  const ndc = new THREE.Vector3();
  const dir = new THREE.Vector3();
  function screenToWorld(px, py, z, out) {
    ndc.set((px / window.innerWidth) * 2 - 1, -(py / window.innerHeight) * 2 + 1, 0.5).unproject(camera);
    dir.copy(ndc).sub(camera.position).normalize();
    const t = (z - camera.position.z) / dir.z;
    return out.copy(camera.position).addScaledVector(dir, t);
  }
  // Mundo por píxel a la distancia de la cámara (para escalar el chip).
  function worldPerPixel(z) {
    const dist = camera.position.z - z;
    return (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist) / window.innerHeight;
  }

  // Antes de resize(): con "movimiento reducido", resize() dibuja un fotograma nada más
  // empezar y ese dibujo usa estas variables (si no, "Cannot access ... before initialization").
  const tmp = new THREE.Vector3();

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    docHeight = document.documentElement.scrollHeight;
    if (reduced) renderFrame(0);
  }
  window.addEventListener('resize', resize);
  new ResizeObserver(() => (docHeight = document.documentElement.scrollHeight)).observe(document.body);
  resize();

  document.addEventListener('visibilitychange', () => {
    running = !document.hidden;
    last = performance.now();
    if (running) requestAnimationFrame(loop);
  });
  if (reduced) window.addEventListener('scroll', () => renderFrame(0), { passive: true });

  function renderFrame(dt) {
    const animate = !reduced;
    if (animate) time += dt;
    const scrollY = window.scrollY;
    smoothScroll += (scrollY - smoothScroll) * (animate ? Math.min(1, dt * 7) : 1);

    // Cámara: se mueve un poco con el ratón.
    pointer.x += (pointer.tx - pointer.x) * (animate ? Math.min(1, dt * 3) : 1);
    pointer.y += (pointer.ty - pointer.y) * (animate ? Math.min(1, dt * 3) : 1);
    const mx = animate ? pointer.x : 0;
    const my = animate ? pointer.y : 0;
    camera.position.x = mx * 0.7;
    camera.position.y = -my * 0.45;
    camera.lookAt(camera.position.x * 0.3, camera.position.y * 0.3, 0);
    camera.updateMatrixWorld();

    // --- Chip: pegado al hueco de la portada ---
    const rect = anchor.getBoundingClientRect();
    const visible = rect.bottom > -80 && rect.top < window.innerHeight + 80 && rect.width > 0;
    chip.group.visible = visible;
    if (visible) {
      screenToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2, 0, tmp);
      chip.group.position.copy(tmp);
      const size = Math.min(rect.width, rect.height) * worldPerPixel(0);
      chip.group.scale.setScalar(size / 6.2);
      // Cuánto se ha "desmontado": 0 arriba del todo, 1 al salir de la portada.
      const explode = animate ? THREE.MathUtils.clamp(scrollY / (window.innerHeight * 0.75), 0, 1) : 0;
      const e = easeInOut(explode);
      chip.setExplode(e);
      chip.group.rotation.x = -0.55 + my * 0.28 + e * 0.35 + (animate ? Math.sin(time * 0.6) * 0.04 : 0);
      chip.group.rotation.y = 0.42 + mx * 0.45 + e * 0.9;
      chip.group.rotation.z = -0.12 + (animate ? Math.sin(time * 0.4) * 0.05 : 0);
      chip.group.position.y += animate ? Math.sin(time * 1.1) * 0.08 * size / 4 : 0;
      chip.tick(time, animate);
    }

    // --- Pistas de circuito: detrás del chip, se quedan atrás al bajar ---
    const traceVirtualY = rect.top + rect.height / 2 + smoothScroll * (reduced ? 0 : 0.45);
    screenToWorld(rect.left + rect.width / 2, traceVirtualY, -4, tmp);
    traces.group.position.copy(tmp);
    traces.group.rotation.x = -0.35 + my * 0.08;
    traces.group.rotation.y = 0.25 + mx * 0.12;
    traces.tick(dt, animate);
    traces.setFade(1 - THREE.MathUtils.clamp(smoothScroll / (window.innerHeight * 1.6), 0, 0.85));

    // --- Polvo: sube más despacio que la página ---
    const wpp = worldPerPixel(0);
    dust.points.position.y = smoothScroll * wpp * (reduced ? 1 : 0.42);
    if (animate) dust.points.rotation.y = time * 0.01;

    // --- Figuras: ancladas a la página, cada una a su profundidad ---
    const vh = window.innerHeight;
    for (const s of shapes) {
      const pageY = s.at * docHeight;
      const speed = reduced ? 1 : s.speed;
      const screenY = pageY - smoothScroll * speed;
      const outOfView = screenY < -vh * 0.6 || screenY > vh * 1.6;
      s.mesh.visible = !outOfView;
      if (outOfView) continue;
      const px = (s.side < 0 ? s.offset : 1 - s.offset) * window.innerWidth;
      screenToWorld(px, screenY, s.z, s.mesh.position);
      if (animate) {
        s.mesh.rotation.x += dt * s.spin.x;
        s.mesh.rotation.y += dt * s.spin.y;
        s.mesh.position.y += Math.sin(time * s.bob + s.phase) * 0.25;
      }
    }

    // Luces que cambian de color poco a poco a lo largo de la página.
    const progress = smoothScroll / Math.max(1, docHeight - vh);
    greenLight.color.setHSL(0.44 - progress * 0.06, 0.7, 0.55);
    cyanLight.color.setHSL(0.52 + progress * 0.08, 0.75, 0.55);

    renderer.render(scene, camera);
  }

  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    renderFrame(dt);
    if (!reduced) requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  return { render: () => renderFrame(0) };
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

// ---------------------------------------------------------------------------
// Chip: placa, encapsulado negro, tapa metálica con "DB", patillas doradas.
// ---------------------------------------------------------------------------
function buildChip() {
  const group = new THREE.Group();

  // Placa (PCB) con sus pistas dibujadas.
  const board = new THREE.Mesh(
    new RoundedBoxGeometry(5.2, 5.2, 0.16, 3, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x0a2f23, roughness: 0.55, metalness: 0.15 }),
  );
  group.add(board);
  const boardTop = new THREE.Mesh(
    new THREE.PlaneGeometry(5.04, 5.04),
    new THREE.MeshStandardMaterial({ map: pcbTexture(), roughness: 0.5, metalness: 0.25, emissive: 0x0e5a40, emissiveIntensity: 0.35, emissiveMap: pcbTexture(true) }),
  );
  boardTop.position.z = 0.081;
  group.add(boardTop);

  // Componentes pequeños (condensadores) alrededor.
  const smdGeo = new THREE.BoxGeometry(0.2, 0.1, 0.08);
  const smdMat = new THREE.MeshStandardMaterial({ color: 0x8a6a3c, roughness: 0.5, metalness: 0.3 });
  const smdSpots = [
    [-2.1, 1.2, 0], [-2.1, 0.6, 0], [-2.1, -0.9, 0], [2.1, 1.5, 0], [2.1, -0.2, 0], [2.1, -1.4, 0],
    [-1.1, 2.15, 1], [0.3, 2.15, 1], [1.4, 2.15, 1], [-1.4, -2.15, 1], [0.1, -2.15, 1], [1.2, -2.15, 1],
  ];
  const smd = new THREE.InstancedMesh(smdGeo, smdMat, smdSpots.length);
  const m = new THREE.Matrix4();
  smdSpots.forEach(([x, y, rot], i) => {
    m.makeRotationZ(rot ? Math.PI / 2 : 0).setPosition(x, y, 0.12);
    smd.setMatrixAt(i, m);
  });
  group.add(smd);

  // Encapsulado + patillas + borde que brilla.
  const pkg = new THREE.Group();
  group.add(pkg);
  const body = new THREE.Mesh(
    new RoundedBoxGeometry(2.7, 2.7, 0.38, 4, 0.07),
    new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.38, metalness: 0.35 }),
  );
  pkg.add(body);
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(2.72, 2.72, 0.4)),
    new THREE.LineBasicMaterial({ color: GREEN, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending }),
  );
  pkg.add(edges);
  const pinGeo = new THREE.BoxGeometry(0.075, 0.3, 0.05);
  const pinMat = new THREE.MeshStandardMaterial({ color: 0xd9ae55, roughness: 0.28, metalness: 1 });
  const perSide = 14;
  const pins = new THREE.InstancedMesh(pinGeo, pinMat, perSide * 4);
  let k = 0;
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < perSide; i++) {
      const along = -1.12 + (2.24 * i) / (perSide - 1);
      const out = 1.5;
      const angle = (side * Math.PI) / 2;
      const x = side % 2 === 0 ? along : (side === 1 ? out : -out);
      const y = side % 2 === 0 ? (side === 0 ? out : -out) : along;
      m.makeRotationZ(angle).setPosition(x, y, -0.13);
      pins.setMatrixAt(k++, m);
    }
  }
  pkg.add(pins);

  // Tapa metálica con el grabado.
  const lid = new THREE.Group();
  group.add(lid);
  const lidBody = new THREE.Mesh(
    new RoundedBoxGeometry(2.05, 2.05, 0.12, 4, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xc7d0da, roughness: 0.26, metalness: 1 }),
  );
  lid.add(lidBody);
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(1.96, 1.96),
    new THREE.MeshStandardMaterial({ map: labelTexture(), transparent: true, roughness: 0.45, metalness: 0.8 }),
  );
  label.position.z = 0.062;
  lid.add(label);

  // Núcleo que brilla (se ve al levantar la tapa).
  const core = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.1, 0.05),
    new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }),
  );
  group.add(core);
  const coreGrid = new THREE.Mesh(
    new THREE.PlaneGeometry(1.0, 1.0),
    new THREE.MeshBasicMaterial({ map: dieTexture(), transparent: true, blending: THREE.AdditiveBlending }),
  );
  group.add(coreGrid);

  const base = { pkg: 0.27, lid: 0.52, core: 0.47 };
  function setExplode(e) {
    pkg.position.z = base.pkg + e * 0.5;
    core.position.z = base.core + e * 1.15;
    coreGrid.position.z = core.position.z + 0.03;
    lid.position.z = base.lid + e * 2.1;
    lid.rotation.x = e * 0.25;
    lid.rotation.y = -e * 0.18;
    edges.material.opacity = 0.55 + e * 0.4;
  }
  setExplode(0);

  function tick(time, animate) {
    const pulse = animate ? 0.75 + Math.sin(time * 2.4) * 0.25 : 0.9;
    core.material.opacity = pulse;
  }

  return { group, setExplode, tick };
}

// Textura de la placa: fondo verde, pistas que salen del centro, vías y pads.
// `glow` = solo las pistas, para que brillen un poco.
function pcbTexture(glow = false) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = glow ? '#000' : '#0b3a2b';
  g.fillRect(0, 0, 512, 512);
  if (!glow) {
    // Retícula muy suave.
    g.strokeStyle = 'rgba(255,255,255,0.025)';
    for (let i = 0; i < 512; i += 16) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke();
    }
  }
  const rnd = mulberry(7);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (let i = 0; i < 46; i++) {
    const side = i % 4;
    const along = 150 + rnd() * 212;
    let x = side === 0 ? along : side === 1 ? 392 : side === 2 ? along : 120;
    let y = side === 0 ? 120 : side === 1 ? along : side === 2 ? 392 : along;
    const dx = side === 1 ? 1 : side === 3 ? -1 : 0;
    const dy = side === 0 ? -1 : side === 2 ? 1 : 0;
    g.strokeStyle = glow ? 'rgba(52,211,153,0.9)' : rnd() < 0.5 ? '#1d7a58' : '#c9a34e';
    g.lineWidth = glow ? 2 : 2 + rnd() * 1.5;
    g.beginPath();
    g.moveTo(x, y);
    const first = 20 + rnd() * 40;
    x += dx * first; y += dy * first;
    g.lineTo(x, y);
    const bend = (rnd() < 0.5 ? -1 : 1) * (10 + rnd() * 30);
    x += dy !== 0 ? bend : dx * 18; y += dx !== 0 ? bend : dy * 18;
    g.lineTo(x, y);
    while (x > 8 && x < 504 && y > 8 && y < 504) { x += dx * 12; y += dy * 12; }
    g.lineTo(x, y);
    g.stroke();
    if (!glow && rnd() < 0.45) {
      g.fillStyle = '#d9b45e';
      g.beginPath(); g.arc(x - dx * 30, y - dy * 30, 4, 0, Math.PI * 2); g.fill();
    }
  }
  if (!glow) {
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.font = '600 14px "JetBrains Mono", monospace';
    g.fillText('DB-PCB rev.26', 20, 498);
    g.fillText('BCN', 456, 26);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Grabado de la tapa: "DB", nombre y una marca del pin 1.
function labelTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 512, 512);
  g.fillStyle = 'rgba(40,48,58,0.82)';
  g.textAlign = 'center';
  g.font = '700 210px "Space Grotesk Variable", "Space Grotesk", sans-serif';
  g.fillText('DB', 256, 300);
  g.font = '500 30px "JetBrains Mono", monospace';
  g.fillText('BERNAUS · SOLÉ', 256, 372);
  g.font = '500 22px "JetBrains Mono", monospace';
  g.fillStyle = 'rgba(40,48,58,0.6)';
  g.fillText('DAW-2026  BCN  x86', 256, 412);
  g.beginPath(); g.arc(60, 60, 16, 0, Math.PI * 2); g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Dibujo del "silicio" que se ve debajo de la tapa.
function dieTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.strokeStyle = 'rgba(255,255,255,0.6)';
  g.lineWidth = 2;
  for (let i = 0; i <= 256; i += 32) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
  }
  g.fillStyle = 'rgba(255,255,255,0.8)';
  const rnd = mulberry(3);
  for (let i = 0; i < 26; i++) g.fillRect(Math.floor(rnd() * 8) * 32 + 6, Math.floor(rnd() * 8) * 32 + 6, 20, 20);
  return new THREE.CanvasTexture(c);
}

// ---------------------------------------------------------------------------
// Pistas de circuito grandes detrás del chip, con pulsos que las recorren.
// ---------------------------------------------------------------------------
function buildTraces() {
  const group = new THREE.Group();
  const rnd = mulberry(42);
  const segs = [];
  const paths = [];
  const pads = [];
  const count = 64;
  for (let i = 0; i < count; i++) {
    const side = i % 4;
    const along = (rnd() * 2 - 1) * 2.6;
    let x = side === 0 ? along : side === 1 ? 3.2 : side === 2 ? along : -3.2;
    let y = side === 0 ? 3.2 : side === 1 ? along : side === 2 ? -3.2 : along;
    const out = [side === 1 ? 1 : side === 3 ? -1 : 0, side === 0 ? 1 : side === 2 ? -1 : 0];
    const pts = [[x, y]];
    const steps = 3 + Math.floor(rnd() * 4);
    for (let s = 0; s < steps; s++) {
      const len = 0.8 + rnd() * 2.6;
      if (s % 2 === 0) { x += out[0] * len; y += out[1] * len; }
      else {
        const sideways = (rnd() < 0.5 ? -1 : 1) * (0.4 + rnd() * 1.6);
        if (out[0] !== 0) y += sideways; else x += sideways;
      }
      pts.push([x, y]);
    }
    for (let p = 0; p < pts.length - 1; p++) segs.push(pts[p][0], pts[p][1], 0, pts[p + 1][0], pts[p + 1][1], 0);
    pads.push(x, y, 0);
    let length = 0;
    for (let p = 0; p < pts.length - 1; p++) length += Math.hypot(pts[p + 1][0] - pts[p][0], pts[p + 1][1] - pts[p][1]);
    paths.push({ pts, length, offset: rnd() * length, speed: 1.4 + rnd() * 2.6 });
  }

  const lineMat = new THREE.LineBasicMaterial({ color: 0x1f8a66, transparent: true, opacity: 0.42 });
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3));
  group.add(new THREE.LineSegments(lineGeo, lineMat));

  const dot = dotTexture();
  const padMat = new THREE.PointsMaterial({ color: 0x2fbf8c, size: 0.22, map: dot, transparent: true, opacity: 0.7, depthWrite: false });
  const padGeo = new THREE.BufferGeometry();
  padGeo.setAttribute('position', new THREE.Float32BufferAttribute(pads, 3));
  group.add(new THREE.Points(padGeo, padMat));

  const pulsePos = new Float32Array(count * 3);
  const pulseGeo = new THREE.BufferGeometry();
  pulseGeo.setAttribute('position', new THREE.BufferAttribute(pulsePos, 3));
  const pulseMat = new THREE.PointsMaterial({ color: 0x7af5cf, size: 0.38, map: dot, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
  group.add(new THREE.Points(pulseGeo, pulseMat));

  function placePulse(i, distance) {
    const path = paths[i];
    let d = distance % path.length;
    for (let p = 0; p < path.pts.length - 1; p++) {
      const [ax, ay] = path.pts[p];
      const [bx, by] = path.pts[p + 1];
      const seg = Math.hypot(bx - ax, by - ay);
      if (d <= seg) {
        const t = seg === 0 ? 0 : d / seg;
        pulsePos[i * 3] = ax + (bx - ax) * t;
        pulsePos[i * 3 + 1] = ay + (by - ay) * t;
        pulsePos[i * 3 + 2] = 0.01;
        return;
      }
      d -= seg;
    }
  }
  paths.forEach((p, i) => placePulse(i, p.offset));

  function tick(dt, animate) {
    if (!animate) return;
    for (let i = 0; i < paths.length; i++) {
      paths[i].offset += dt * paths[i].speed;
      placePulse(i, paths[i].offset);
    }
    pulseGeo.attributes.position.needsUpdate = true;
  }
  function setFade(f) {
    lineMat.opacity = 0.42 * f;
    padMat.opacity = 0.7 * f;
    pulseMat.opacity = f;
  }
  return { group, tick, setFade };
}

// ---------------------------------------------------------------------------
// Polvo: puntos repartidos por toda la altura de la página.
// ---------------------------------------------------------------------------
function buildDust(count) {
  const rnd = mulberry(11);
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const palette = [new THREE.Color(0xdbe7f5), new THREE.Color(GREEN), new THREE.Color(CYAN), new THREE.Color(AMBER)];
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (rnd() * 2 - 1) * 22;
    pos[i * 3 + 1] = 10 - rnd() * 90;
    pos[i * 3 + 2] = -34 + rnd() * 34;
    const r = rnd();
    const c = palette[r < 0.62 ? 0 : r < 0.82 ? 1 : r < 0.96 ? 2 : 3];
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ size: 0.11, vertexColors: true, map: dotTexture(), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
  return { points: new THREE.Points(geo, mat) };
}

// ---------------------------------------------------------------------------
// Figuras de alambre repartidas por la página, a los lados del contenido.
// ---------------------------------------------------------------------------
function buildShapes(count) {
  const rnd = mulberry(5);
  const geos = [
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.OctahedronGeometry(1, 0),
    new THREE.TorusGeometry(0.85, 0.28, 10, 28),
    new THREE.BoxGeometry(1.3, 1.3, 1.3),
    new THREE.TorusKnotGeometry(0.7, 0.2, 80, 10),
    new THREE.TetrahedronGeometry(1.1, 0),
    new THREE.DodecahedronGeometry(1, 0),
  ];
  const colors = [GREEN, CYAN, GREEN, AMBER, CYAN];
  const shapes = [];
  for (let i = 0; i < count; i++) {
    const z = -3 - rnd() * 14;
    const mesh = new THREE.Mesh(
      geos[i % geos.length],
      new THREE.MeshBasicMaterial({ color: colors[i % colors.length], wireframe: true, transparent: true, opacity: 0.22 + rnd() * 0.22, depthWrite: false }),
    );
    mesh.scale.setScalar(0.7 + rnd() * 0.9 + (-z) * 0.06);
    mesh.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
    shapes.push({
      mesh,
      z,
      at: 0.12 + (i / count) * 0.86 + rnd() * 0.04,
      side: i % 2 === 0 ? -1 : 1,
      offset: 0.03 + rnd() * 0.12,
      // Más lejos = se mueve más despacio al bajar.
      speed: 0.95 - (-z / 17) * 0.55,
      spin: { x: (rnd() - 0.5) * 0.5, y: (rnd() - 0.5) * 0.6 },
      bob: 0.5 + rnd() * 0.6,
      phase: rnd() * 6,
    });
  }
  return shapes;
}

// Puntito redondo y suave para las partículas.
let dotTex = null;
function dotTexture() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.65)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}

// Azar con semilla: la escena sale siempre igual.
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
