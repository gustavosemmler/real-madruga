// Camisa em 3D: a malha é gerada a partir do molde (contorno) e "inflada".
import * as THREE from '../vendor/three.module.js';

const W = 1.45, H = 1.4;                 // meia largura e meia altura do molde
const N = 150;                           // resolução da malha
const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- molde ---------- */
// curva quadrática amostrada
const curva = (a, c, b, n = 14) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
});
const GOLA = [0.29, 1.2], PUNHO_F = [1.36, 0.3], PUNHO_D = [1.0, 0.1], AXILA = [0.75, 0.56], BARRA = [0.76, -1.24];
const ombro = [...curva(GOLA, [0.62, 1.14], [0.84, 0.98]), ...curva([0.84, 0.98], [1.08, 0.78], PUNHO_F)];
const lado = [...curva(PUNHO_D, [0.86, 0.34], AXILA), ...curva(AXILA, [0.67, -0.3], BARRA)];
const fechadas = [ombro, lado];          // costuras; gola, punho e barra ficam abertas
const espelha = (p) => p.map(([x, y]) => [-x, y]);
const barra = curva(BARRA, [0, -1.33], [-BARRA[0], BARRA[1]], 24);
const golaCurva = (fundo) => curva([-GOLA[0], GOLA[1]], [0, fundo], GOLA, 24);

const contorno = (fundo) => [
  ...ombro, ...lado, ...barra, ...espelha(lado).reverse(), ...espelha(ombro).reverse(), ...golaCurva(fundo),
];
const dentro = (x, y, p) => {
  let r = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) r = !r;
  }
  return r;
};
const perto = (x, y, linha, fecha) => {
  let m = Infinity, q = [x, y];
  for (let i = 0; i < linha.length - (fecha ? 0 : 1); i++) {
    const a = linha[i], b = linha[(i + 1) % linha.length];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l));
    const px = a[0] + dx * t, py = a[1] + dy * t, d = Math.hypot(x - px, y - py);
    if (d < m) { m = d; q = [px, py]; }
  }
  return [m, q];
};
const suave = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const acaso = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const ruido = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), u = suave(0, 1, x - i), v = suave(0, 1, y - j);
  return (acaso(i, j) * (1 - u) + acaso(i + 1, j) * u) * (1 - v) + (acaso(i, j + 1) * (1 - u) + acaso(i + 1, j + 1) * u) * v;
};

function painel(frente) {
  const p = contorno(frente ? 0.72 : 1.08), M = N + 1;
  const pos = [], ok = [], z = new Float32Array(M * M), fixo = new Uint8Array(M * M);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const x = -W + (2 * W * i) / N, y = -H + (2 * H * j) / N;
    pos.push([x, y]); ok.push(dentro(x, y, p));
  }
  const usa = new Uint8Array(M * M), faces = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * M + i, q = [a, a + 1, a + M + 1, a + M];
    if (q.some((k) => ok[k])) { q.forEach((k) => (usa[k] = 1)); faces.push(q); }
  }
  for (let k = 0; k < M * M; k++) {
    if (!usa[k]) continue;
    if (!ok[k]) pos[k] = perto(pos[k][0], pos[k][1], p, true)[1];   // encosta na borda
    const [x, y] = pos[k], ax = Math.abs(x);
    const d = Math.min(...fechadas.map((l) => perto(ax, y, l)[0]));
    if (d < 1e-4) { fixo[k] = 1; continue; }
    const R = 0.5, e = Math.min(d, R);
    z[k] = (Math.sqrt(e * (2 * R - e)) / R) * (frente ? 0.36 : 0.3) * (1 - 0.45 * suave(0.72, 1.2, y));
  }
  for (let v = 0; v < 8; v++) {                                      // tira os vincos do molde
    const c = z.slice();
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
      const k = j * M + i; if (!usa[k] || fixo[k]) continue;
      let s = 0, n = 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj, q = b * M + a;
        if (a >= 0 && b >= 0 && a < M && b < M && usa[q]) { s += c[q]; n++; }
      }
      z[k] = (c[k] + s) / (n + 1);
    }
  }
  const P = new Float32Array(M * M * 3), U = new Float32Array(M * M * 2), idx = [], s = frente ? 1 : -1;
  for (let k = 0; k < M * M; k++) {
    if (!usa[k]) continue;
    const [x, y] = pos[k], ax = Math.abs(x), peso = suave(0, 0.2, z[k]);
    // dobras: caem da axila para o centro e abrem na barra
    const puxa = Math.sin((ax * 0.75 + y * 1.1) * 17 + ruido(x * 3, y * 3) * 5) * suave(-0.5, 0.5, y) * suave(1.05, 0.55, y) * suave(0.2, 0.7, ax);
    const cai = (ruido(x * 5.5 + y * 0.8 + 9 * s, y * 1.1) - 0.5) * suave(0.3, -1.1, y) * 2.4;
    const geral = (ruido(x * 2.6 - y * 1.7 + 4 * s, y * 2.2 + x) - 0.5) * 1.3;
    z[k] += (puxa * 0.013 + cai * 0.032 + geral * 0.03) * peso;
    P.set([x, y, z[k] * s], k * 3);
    U.set([(s * x + W) / (2 * W), (y + H) / (2 * H)], k * 2);
  }
  for (const [a, b, c, d] of faces) frente ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const nor = g.attributes.normal.array;                             // normais suavizadas: sem serrilha na costura
  for (let v = 0; v < 5; v++) {
    const c = nor.slice();
    for (let j = 1; j < N; j++) for (let i = 1; i < N; i++) {
      const k = j * M + i; if (!usa[k]) continue;
      const s3 = [0, 0, 0];
      for (const q of [k, k + 1, k - 1, k + M, k - M]) if (usa[q]) for (let e = 0; e < 3; e++) s3[e] += c[q * 3 + e];
      const l = Math.hypot(...s3) || 1; for (let e = 0; e < 3; e++) nor[k * 3 + e] = s3[e] / l;
    }
  }
  g.userData.alturaEm = (x, y) => {
    const i = Math.round(((x + W) / (2 * W)) * N), j = Math.round(((y + H) / (2 * H)) * N);
    return z[Math.max(0, Math.min(N, j)) * M + Math.max(0, Math.min(N, i))] * s;
  };
  return g;
}

/* ---------- estampa ---------- */
const T = 2048, PX = (x) => ((x + W) / (2 * W)) * T, PY = (y) => (1 - (y + H) / (2 * H)) * T, ESC = T / (2 * W);
const PEITO = { escudo: [0.36, 0.5], patch: [-0.36, 0.48] };

function estampa(frente, escudo) {
  const cv = document.createElement('canvas'); cv.width = cv.height = T;
  const c = cv.getContext('2d');
  const caminho = (pts, inicio = true) => pts.forEach(([x, y], i) => (i || !inicio ? c.lineTo(PX(x), PY(y)) : c.moveTo(PX(x), PY(y))));
  let g = c.createLinearGradient(0, 0, 0, T);
  g.addColorStop(0, '#0f5fee'); g.addColorStop(0.55, '#0c66f5'); g.addColorStop(1, '#0a45cf');
  c.fillStyle = g; c.fillRect(0, 0, T, T);
  // pinceladas do tecido
  for (let i = 0; i < 900; i++) {
    const x = acaso(i, 1) * T, y = acaso(i, 2) * T, l = 60 + acaso(i, 3) * 260;
    c.strokeStyle = acaso(i, 4) > 0.5 ? 'rgba(70,160,255,.16)' : 'rgba(6,30,160,.17)';
    c.lineWidth = 2 + acaso(i, 5) * 9; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y - l * 0.32); c.stroke();
  }
  // blocos em azul-marinho, como prédios
  for (let l = 0; l < 9; l++) for (let k = 0; k < 9; k++) {
    if (frente && l === 4) continue;
    const bx = (k + (l % 2) / 2) * 245 - 60, by = 330 + l * 205, s = l * 31 + k * 7 + (frente ? 0 : 500);
    for (let b = 0; b < 9; b++) {
      const h = 55 + acaso(s, b) * 135, y = by + acaso(s + 3, b) * 60, x = bx + b * 14;
      const f = c.createLinearGradient(0, y, 0, y + h);
      f.addColorStop(0, 'rgba(10,12,92,.95)'); f.addColorStop(0.6, 'rgba(10,18,120,.7)'); f.addColorStop(1, 'rgba(10,40,190,0)');
      c.fillStyle = f; c.fillRect(x, y, 15, h);
    }
  }
  // ombros e mangas em azul royal
  g = c.createLinearGradient(0, 0, 0, T * 0.6); g.addColorStop(0, '#1b20c4'); g.addColorStop(1, '#1418a6');
  c.fillStyle = g;
  for (const s of [1, -1]) {
    c.beginPath(); c.moveTo(PX(s * 0.2), 0);
    c.lineTo(PX(s * 0.24), PY(1.1)); c.quadraticCurveTo(PX(s * 0.66), PY(0.98), PX(s * 0.74), PY(0.5));
    c.lineTo(PX(s * 0.8), PY(-0.2)); c.lineTo(PX(s * 1.45), PY(-0.2)); c.lineTo(PX(s * 1.45), 0); c.fill();
    c.strokeStyle = 'rgba(5,8,80,.55)'; c.lineWidth = 5; c.beginPath();
    c.moveTo(PX(s * 0.24), PY(1.1)); c.quadraticCurveTo(PX(s * 0.66), PY(0.98), PX(s * 0.74), PY(0.5)); c.stroke();
    // punho: listras paralelas à boca da manga
    const nx = PUNHO_D[1] - PUNHO_F[1], ny = PUNHO_F[0] - PUNHO_D[0], n = Math.hypot(nx, ny);
    for (const [rec, cor, esp] of [[0.035, '#0b0e5c', 0.09], [0.022, '#ffffff', 0.03], [0.075, '#ffffff', 0.02]]) {
      const ox = (nx / n) * rec, oy = (ny / n) * rec, ex = PUNHO_F[0] - PUNHO_D[0], ey = PUNHO_F[1] - PUNHO_D[1];
      c.strokeStyle = cor; c.lineWidth = esp * ESC; c.beginPath();
      c.moveTo(PX(s * (PUNHO_D[0] - ex * 0.12 + ox)), PY(PUNHO_D[1] - ey * 0.12 + oy)); c.lineTo(PX(s * (PUNHO_F[0] + ex + ox)), PY(PUNHO_F[1] + ey + oy)); c.stroke();
    }
  }
  c.strokeStyle = 'rgba(5,10,90,.6)'; c.lineWidth = 6; c.beginPath(); caminho(barra.map(([x, y]) => [x, y + 0.045])); c.stroke();
  // sombra junto da gola
  c.strokeStyle = '#0b0e5c'; c.lineWidth = 0.11 * ESC; c.beginPath(); caminho(golaCurva(frente ? 0.72 : 1.08)); c.stroke();

  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (frente) {
    const [ex, ey] = PEITO.escudo, lw = 0.27 * ESC, lh = (lw * escudo.height) / escudo.width;
    c.drawImage(escudo, PX(ex) - lw / 2, PY(ey) - lh / 2, lw, lh);
    // patch da final, em desenho simplificado
    const [px, py] = PEITO.patch, r = 0.105 * ESC;
    c.save(); c.translate(PX(px), PY(py)); c.fillStyle = c.strokeStyle = '#fff';
    c.lineWidth = 6; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke();
    for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(r * 0.5, -5); c.lineTo(r * 0.88, -17); c.lineTo(r * 0.88, 13); c.lineTo(r * 0.5, 5); c.fill(); }
    c.beginPath(); c.arc(0, 0, r * 0.38, 0, 7); c.fill();
    c.font = '700 33px Saira, sans-serif'; const t = 'SUPER COPA';
    for (let i = 0; i < t.length; i++) { c.save(); c.rotate((i - (t.length - 1) / 2) * 0.27); c.fillText(t[i], 0, -r - 24); c.restore(); }
    c.fillText('PIONEER', 0, r + 28); c.font = '600 26px Saira, sans-serif'; c.fillText('2026', 0, r + 62); c.restore();
  } else {
    c.font = '800 660px Saira, sans-serif'; c.save(); c.translate(PX(0), PY(0.1)); c.scale(0.86, 1);
    c.lineJoin = 'round'; c.fillStyle = '#0b1a9c'; c.fillText('10', 14, 12); c.fillStyle = '#fff'; c.fillText('10', 0, 0); c.restore();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function malhaTecido() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
  c.fillStyle = '#888'; c.fillRect(0, 0, 64, 64);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { c.fillStyle = (i + j) % 2 ? '#a6a6a6' : '#6c6c6c'; c.beginPath(); c.arc(i * 8 + 4, j * 8 + 4, 2.7, 0, 7); c.fill(); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(62, 60); return t;
}

/* ---------- cena ---------- */
export async function montaCamisa({ palco, pontos, aoVirar }) {
  const escudo = new Image(); escudo.src = 'img/escudo.png';
  await Promise.all([escudo.decode(), document.fonts.load('800 60px Saira', '10').catch(() => {})]);

  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1;
  r.domElement.setAttribute('aria-hidden', 'true'); palco.append(r.domElement);
  const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.1, 50), camisa = new THREE.Group();
  cena.add(camisa, new THREE.HemisphereLight(0xe8f0ff, 0x2434b0, 1.1));
  const luz = (cor, f, x, y, z) => { const l = new THREE.DirectionalLight(cor, f); l.position.set(x, y, z); cena.add(l); };
  luz(0xffffff, 2.5, -3.4, 3, 3.2); luz(0xcfe0ff, 0.7, 4, 0.5, 3); luz(0xfff0d0, 1.6, 3.5, 2.5, -4); luz(0xffffff, 1.6, -4, 2, -3.5);

  const relevo = malhaTecido(), geo = {};
  for (const lado of ['frente', 'costas']) {
    const f = lado === 'frente'; geo[lado] = painel(f);
    camisa.add(
      new THREE.Mesh(geo[lado], new THREE.MeshStandardMaterial({ map: estampa(f, escudo), bumpMap: relevo, bumpScale: 0.6, roughness: 0.6 })),
      new THREE.Mesh(geo[lado], new THREE.MeshStandardMaterial({ color: 0x8fa6e8, roughness: 0.9, side: THREE.BackSide })),
    );
  }
  // gola redonda
  const anel = [
    ...golaCurva(0.72).map(([x, y]) => new THREE.Vector3(x, y, geo.frente.userData.alturaEm(x, y - 0.03))),
    ...golaCurva(1.08).reverse().slice(1, -1).map(([x, y]) => new THREE.Vector3(x, y, geo.costas.userData.alturaEm(x, y - 0.03))),
  ];
  for (const v of [anel[0], anel[24]]) v.z = 0;
  const linhaGola = new THREE.CatmullRomCurve3(anel, true);
  camisa.add(new THREE.Mesh(new THREE.TubeGeometry(linhaGola, 160, 0.026, 10, true), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 })));

  /* pontos clicáveis: posição na malha, normal e enquadramento */
  const alvo = {
    escudo: { p: [0.36, 0.42], giro: -0.32, zoom: 0.44 },
    estrela: { p: [0.36, 0.71], giro: -0.32, zoom: 0.36 },
    patch: { p: [-0.36, 0.48], giro: 0.32, zoom: 0.42 },
    numero: { p: [0, 0.1], giro: Math.PI, zoom: 0.72, costas: true },
  };
  for (const a of Object.values(alvo)) a.v = new THREE.Vector3(a.p[0], a.p[1], geo[a.costas ? 'costas' : 'frente'].userData.alturaEm(...a.p));

  let giro = reduz ? -0.35 : -1.5, giroAlvo = -0.35, zoom = 1, zoomAlvo = 1, foco = null, solto = 0, pulo = false, larg = 1, alt = 1, visivel = true;
  const olhar = new THREE.Vector3(), olharAlvo = new THREE.Vector3(), tmp = new THREE.Vector3(), n = new THREE.Vector3();
  const dist = () => { const a = larg / alt; return Math.max(3.3, 3.02 / a) / (2 * Math.tan((14 * Math.PI) / 180)) ; };

  function desenha(t = 0) {
    const k = reduz || pulo ? 1 : 0.07;
    const balanco = !foco && !reduz && solto <= 0 ? Math.sin(t / 2100) * 0.32 : 0;
    if (solto > 0) solto--;
    giro += (giroAlvo + balanco - giro) * k; zoom += (zoomAlvo - zoom) * k;
    camisa.rotation.y = giro; camisa.rotation.x = 0.03; camisa.updateMatrixWorld();
    if (foco) { olharAlvo.copy(alvo[foco].v).applyMatrix4(camisa.matrixWorld); olharAlvo.z = 0; } else olharAlvo.set(0, -0.04, 0);
    olhar.lerp(olharAlvo, k);
    cam.position.set(olhar.x, olhar.y, dist() * zoom); cam.lookAt(olhar); cam.updateMatrixWorld();
    for (const b of pontos) {
      const a = alvo[b.dataset.ponto]; tmp.copy(a.v).applyMatrix4(camisa.matrixWorld);
      n.set(0, 0, a.costas ? -1 : 1).applyEuler(camisa.rotation);
      const some = n.z < 0.25 || !!foco; tmp.project(cam);
      b.style.transform = `translate(${((tmp.x + 1) / 2) * larg}px,${((1 - tmp.y) / 2) * alt}px)`;
      b.classList.toggle('some', some); b.tabIndex = some ? -1 : 0;
    }
    r.render(cena, cam);
  }
  function mede() {
    larg = palco.clientWidth; alt = palco.clientHeight; r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.setSize(larg, alt); cam.aspect = larg / alt; cam.updateProjectionMatrix(); desenha(performance.now());
  }
  const roda = () => r.setAnimationLoop(visivel && !document.hidden ? desenha : null);
  const obsTam = new ResizeObserver(mede); obsTam.observe(palco); mede();
  const obsVis = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; roda(); }); obsVis.observe(palco);
  document.addEventListener('visibilitychange', roda); roda();

  /* arrastar para girar */
  let ini = null;
  palco.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; ini = { x: e.clientX, g: giroAlvo }; palco.setPointerCapture(e.pointerId); palco.classList.add('pega'); });
  palco.addEventListener('pointermove', (e) => { if (!ini) return; giroAlvo = ini.g + (e.clientX - ini.x) * 0.0095; solto = 240; });
  const larga = () => { ini = null; palco.classList.remove('pega'); };
  palco.addEventListener('pointerup', larga); palco.addEventListener('pointercancel', larga);

  const pertoDe = (g) => g + Math.round((giroAlvo - g) / (2 * Math.PI)) * 2 * Math.PI;   // caminho mais curto
  return {
    foca(nome) {
      foco = nome && alvo[nome] ? nome : null;
      giroAlvo = pertoDe(foco ? alvo[foco].giro : -0.35); zoomAlvo = foco ? alvo[foco].zoom : 1; solto = 0; aoVirar?.(foco);
    },
    gira() { foco = null; zoomAlvo = 1; giroAlvo += Math.PI; solto = 400; },
    quadro(t, g) { r.setAnimationLoop(null); if (g !== undefined) giroAlvo = giro = g; pulo = true; for (let i = 0; i < 3; i++) { solto = 9; desenha(t); } pulo = false; },
  };
}
