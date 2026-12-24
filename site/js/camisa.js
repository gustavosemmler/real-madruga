// Camisa em 3D: a malha sai do molde (contorno), é "inflada" como tecido e recebe a estampa desenhada em canvas.
import * as THREE from '../vendor/three.module.js';

const W = 1.45, H = 1.4;                 // meia largura e meia altura do molde

/* ---------- molde ---------- */
// curva quadrática amostrada
const curva = (a, c, b, n = 14) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
});
const GOLA = [0.29, 1.2], PUNHO_F = [1.36, 0.3], PUNHO_D = [1.0, 0.1], AXILA = [0.75, 0.56], BARRA = [0.76, -1.24];
const ombro = [...curva(GOLA, [0.62, 1.14], [0.84, 0.98]), ...curva([0.84, 0.98], [1.08, 0.78], PUNHO_F)];
const lado = [...curva(PUNHO_D, [0.86, 0.34], AXILA), ...curva(AXILA, [0.67, -0.3], BARRA)];
const costuras = [ombro, lado];          // gola, punho e barra ficam abertas
const espelha = (p) => p.map(([x, y]) => [-x, y]);
const barra = curva(BARRA, [0, -1.33], [-BARRA[0], BARRA[1]], 24);
const golaCurva = (fundo) => curva([-GOLA[0], GOLA[1]], [0, fundo], GOLA, 24);
const FUNDO_F = 0.78, FUNDO_C = 1.08;    // profundidade da gola na frente e nas costas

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
// distância até a linha, ponto mais próximo e direção para fora do tecido
const perto = (x, y, linha, fecha) => {
  let m = Infinity, r = null;
  for (let i = 0; i < linha.length - (fecha ? 0 : 1); i++) {
    const a = linha[i], b = linha[(i + 1) % linha.length], dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
    if (l < 1e-12) continue;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l));
    const px = a[0] + dx * t, py = a[1] + dy * t, d = Math.hypot(x - px, y - py);
    if (d < m) { m = d; const c = Math.sqrt(l); r = [d, px, py, -dy / c, dx / c]; }
  }
  return r;
};
export const suave = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const acaso = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export const ruido = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), u = suave(0, 1, x - i), v = suave(0, 1, y - j);
  return (acaso(i, j) * (1 - u) + acaso(i + 1, j) * u) * (1 - v) + (acaso(i, j + 1) * (1 - u) + acaso(i + 1, j + 1) * u) * v;
};
// sorteio com semente: a cena sai sempre igual
export const sorteio = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

function painel(frente, N) {
  const p = contorno(frente ? FUNDO_F : FUNDO_C), M = N + 1, passo = (2 * W) / N, s = frente ? 1 : -1;
  const pos = [], ok = [], usa = new Uint8Array(M * M), preso = new Uint8Array(M * M), faces = [];
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const x = -W + (2 * W * i) / N, y = -H + (2 * H * j) / N;
    pos.push([x, y]); ok.push(dentro(x, y, p));
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * M + i, q = [a, a + 1, a + M + 1, a + M];
    if (q.some((k) => ok[k])) { q.forEach((k) => (usa[k] = 1)); faces.push(q); }
  }
  const nor = new Float32Array(M * M * 3), u = new Float32Array(M * M);
  for (let k = 0; k < M * M; k++) {
    if (!usa[k]) continue;
    if (!ok[k]) { const q = perto(pos[k][0], pos[k][1], p, true); pos[k] = [q[1], q[2]]; }   // encosta na borda
    const sx = pos[k][0] < 0 ? -1 : 1;
    const c = costuras.map((l) => perto(Math.abs(pos[k][0]), pos[k][1], l)).reduce((a, b) => (b[0] < a[0] ? b : a));
    if (c[0] < 0.12 * passo) { preso[k] = 1; pos[k] = [c[1] * sx, c[2]]; nor.set([c[3] * sx, c[4], 0], k * 3); }
    else u[k] = c[0] * 0.4;
  }
  for (const [cx, cy] of [BARRA, PUNHO_F, PUNHO_D, GOLA]) for (const sx of [1, -1]) {   // os cantos do molde caem exatos na malha
    let m = Infinity, q = -1; for (let k = 0; k < M * M; k++) if (usa[k] && !ok[k]) { const d = Math.hypot(pos[k][0] - cx * sx, pos[k][1] - cy); if (d < m) { m = d; q = k; } }
    pos[q] = [cx * sx, cy]; preso[q] = 1; u[q] = 0; if (!nor[q * 3] && !nor[q * 3 + 1]) nor.set([sx, 0, 0], q * 3);
  }
  // perto da costura a distância até ela é menor que um passo da malha: mede de verdade, para a borda sair lisa
  const dist = new Float32Array(M * M * 4).fill(passo);
  for (let k = 0; k < M * M; k++) if (usa[k] && ok[k] && !preso[k]) [1, -1, M, -M].forEach((dk, v) => {
    const q = k + dk; if (ok[q] || !usa[q]) return; let a = 0, b = 1; const x = -W + ((k % M) * 2 * W) / N, y = -H + (Math.floor(k / M) * 2 * H) / N, X = v < 2 ? (dk * 2 * W) / N : 0, Y = v > 1 ? (Math.sign(dk) * 2 * H) / N : 0;
    for (let i = 0; i < 7; i++) { const m = (a + b) / 2; if (dentro(x + X * m, y + Y * m, p)) a = m; else b = m; }
    dist[k * 4 + v] = Math.max(0.04, b) * passo;
  });
  // enche o tecido: resolve a equação de uma membrana presa nas costuras. A raiz dela é um volume redondo, sem vinco.
  const viz = [1, -1, M, -M], w = 1.92;
  for (let v = 0; v < 260; v++) for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const k = j * M + i; if (!usa[k] || preso[k]) continue;
    let soma = 1, n = 0;
    const lados = (a, b, da, db) => { const A = usa[a], B = usa[b]; if (A && B) { const x = 2 / (da * (da + db)), y = 2 / (db * (da + db)); soma += x * u[a] + y * u[b]; n += x + y; } else if (A) { soma += u[a] / (da * da); n += 1 / (da * da); } else if (B) { soma += u[b] / (db * db); n += 1 / (db * db); } };
    lados(i < N ? k + 1 : -1, i > 0 ? k - 1 : -1, dist[k * 4], dist[k * 4 + 1]); lados(j < N ? k + M : -1, j > 0 ? k - M : -1, dist[k * 4 + 2], dist[k * 4 + 3]);
    u[k] += w * (soma / n - u[k]);
  }
  const P = new Float32Array(M * M * 3), U = new Float32Array(M * M * 2), z = new Float32Array(M * M), idx = [];
  const dobra = (x, y) => {                                          // puxa da axila para o centro e cai solta na barra
    const ax = Math.abs(x);
    const puxa = Math.sin((ax * 0.75 + y * 1.1) * 15 + ruido(x * 3, y * 3) * 5) * suave(-0.5, 0.5, y) * suave(1.05, 0.55, y) * suave(0.2, 0.7, ax);
    const cai = (ruido(x * 5.2 + y * 0.8 + 9 * s, y * 1.1) - 0.5) * suave(0.4, -1.1, y) * 2.4;
    const geral = (ruido(x * 2.6 - y * 1.7 + 4 * s, y * 2.2 + x) - 0.5) * 1.3;
    return puxa * 0.024 + cai * 0.066 + geral * 0.05;
  };
  for (let k = 0; k < M * M; k++) {
    if (!usa[k]) continue;
    const [x, y] = pos[k], g = (frente ? 0.5 : 0.42) * (1 + 0.75 * suave(0.8, 1.15, Math.abs(x))), raiz = Math.sqrt(Math.max(0, 2 * u[k]));
    const peso = suave(0, 0.3, raiz);
    z[k] = g * raiz + dobra(x, y) * peso;
    if (!preso[k]) {
      const i = k % M, j = (k - i) / M, e = 0.012;
      const dif = (a, b, t, v) => { const A = usa[a] && t[0], B = usa[b] && t[1], da = dist[k * 4 + v], db = dist[k * 4 + v + 1]; return A && B ? (u[a] - u[b]) / (da + db) : A ? (u[a] - u[k]) / da : B ? (u[k] - u[b]) / db : 0; };
      const gx = dif(k + 1, k - 1, [i < N, i > 0], 0), gy = dif(k + M, k - M, [j < N, j > 0], 2);
      const fx = ((dobra(x + e, y) - dobra(x - e, y)) / (2 * e)) * peso * raiz, fy = ((dobra(x, y + e) - dobra(x, y - e)) / (2 * e)) * peso * raiz;
      const v = [-g * gx - fx, -g * gy - fy, Math.max(raiz, 1e-3)], l = Math.hypot(...v);
      nor.set([v[0] / l, v[1] / l, (v[2] / l) * s], k * 3);
    }
    P.set([x, y, z[k] * s], k * 3);
    U.set([(s * x + W) / (2 * W), (y + H) / (2 * H)], k * 2);
  }
  for (let v = 0; v < 6; v++) {                                      // alisa a luz junto da costura
    const c = nor.slice();
    for (let j = 1; j < N; j++) for (let i = 1; i < N; i++) {
      const k = j * M + i; if (!usa[k] || preso[k]) continue;
      const r = [c[k * 3] * 2, c[k * 3 + 1] * 2, c[k * 3 + 2] * 2];
      for (const d of viz) if (usa[k + d]) for (let e = 0; e < 3; e++) r[e] += c[(k + d) * 3 + e];
      const l = Math.hypot(...r) || 1; for (let e = 0; e < 3; e++) nor[k * 3 + e] = r[e] / l;
    }
  }
  for (const [a, b, c, d] of faces) frente ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  g.setIndex(idx);
  g.userData.alturaEm = (x, y) => {
    const i = Math.round(((x + W) / (2 * W)) * N), j = Math.round(((y + H) / (2 * H)) * N);
    return z[Math.max(0, Math.min(N, j)) * M + Math.max(0, Math.min(N, i))] * s;
  };
  return g;
}

/* ---------- estampa ---------- */
const T = 2048, PX = (x) => ((x + W) / (2 * W)) * T, PY = (y) => (1 - (y + H) / (2 * H)) * T, ESC = T / (2 * W);
const PEITO = { escudo: [0.36, 0.5], patch: [-0.36, 0.48] };

function pinceladas(c, r, n, cores, larg, comp) {
  c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = r() * T * 1.2 - T * 0.1, y = r() * T * 1.1, ang = -1.12 + (r() - 0.5) * 0.35, l = comp[0] + r() * comp[1], cor = cores[(r() * cores.length) | 0], fios = 4 + ((r() * 9) | 0);
    for (let f = 0; f < fios; f++) {                                 // cada pincelada tem vários fios, como cerda
      const o = (f - fios / 2) * larg, a = r() * l * 0.35, b = l * (0.65 + r() * 0.35), nx = -Math.sin(ang), ny = Math.cos(ang);
      c.strokeStyle = `rgba(${cor},${0.05 + r() * 0.2})`; c.lineWidth = 1 + r() * larg * 1.2;
      c.beginPath(); c.moveTo(x + nx * o + Math.cos(ang) * a, y + ny * o + Math.sin(ang) * a); c.lineTo(x + nx * o + Math.cos(ang) * b, y + ny * o + Math.sin(ang) * b); c.stroke();
    }
  }
}
// manchas em azul-marinho: barras verticais finas, desencontradas, como na camisa de jogo
function manchas(c, r, frente) {
  for (let l = 0; l < 10; l++) for (let k = 0; k < 7; k++) {
    const x = -0.92 + k * 0.31 + (l % 2) * 0.15 + (r() - 0.5) * 0.15, y = 1.02 - l * 0.245 + (r() - 0.5) * 0.12;
    const meio = frente && Math.abs(x) < 0.5 && y < 0.22 && y > -0.3; // na frente, a barriga é mais limpa
    if (r() < (meio ? 0.72 : 0.2)) continue;
    const barras = 7 + ((r() * 10) | 0), tam = 0.7 + r() * 0.75, cx = PX(x), cy = PY(y), pende = (r() - 0.35) * 5;
    for (let b = 0; b < barras; b++) {
      const e = Math.sin(((b + 0.7) / (barras + 0.4)) * Math.PI), lg = 5 + r() * 11, h = (46 + r() * 150) * tam * (0.4 + e * 0.8);
      const bx = cx + (b - barras / 2) * 10.5 * tam, by = cy - h * (0.35 + r() * 0.35) + b * pende, sobe = r() < 0.3;
      const g = c.createLinearGradient(0, by, 0, by + h), forte = 0.7 + r() * 0.3;
      g.addColorStop(0, `rgba(14,16,104,${sobe ? 0 : forte})`); g.addColorStop(0.55, `rgba(16,24,132,${forte * 0.85})`); g.addColorStop(1, `rgba(12,40,180,${sobe ? forte * 0.8 : 0})`);
      c.fillStyle = g; c.fillRect(bx, by, lg, h);
    }
  }
}

// gola em ribana branca com dois frisos azul-marinho
function ribana(c, fundo, esc, caminho) {
  c.lineCap = 'butt'; c.lineJoin = 'round';
  for (const [cor, esp] of [['#0b0e5c', 0.176], ['#f7f8ff', 0.15], ['#0b0e5c', 0.078], ['#f7f8ff', 0.046]]) { c.strokeStyle = cor; c.lineWidth = esp * esc; c.beginPath(); caminho(golaCurva(fundo)); c.stroke(); }
}
function avessoTecido(frente) {
  const S = 1024, k = S / T, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d');
  c.fillStyle = '#4a66d2'; c.fillRect(0, 0, S, S); const caminho = (pts) => pts.forEach(([x, y], i) => (i ? c.lineTo(PX(x) * k, PY(y) * k) : c.moveTo(PX(x) * k, PY(y) * k)));
  ribana(c, frente ? FUNDO_F : FUNDO_C, ESC * k, caminho);
  if (!frente) { c.fillStyle = '#f2f4ff'; c.fillRect((PX(0) - 58) * k, (PY(0.98)) * k, 116 * k, 62 * k); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function estampa(frente, escudo) {
  const cv = document.createElement('canvas'); cv.width = cv.height = T;
  const c = cv.getContext('2d'), r = sorteio(frente ? 7 : 19);
  const caminho = (pts) => pts.forEach(([x, y], i) => (i ? c.lineTo(PX(x), PY(y)) : c.moveTo(PX(x), PY(y))));
  let g = c.createLinearGradient(0, 0, 0, T);
  g.addColorStop(0, '#0d4fe0'); g.addColorStop(0.5, '#0f66f4'); g.addColorStop(1, '#0a45d4');
  c.fillStyle = g; c.fillRect(0, 0, T, T);
  pinceladas(c, r, 150, ['60,160,255', '20,70,225', '95,185,255'], 9, [260, 620]);
  manchas(c, r, frente);
  pinceladas(c, r, 190, ['70,170,255', '12,50,200', '20,95,245', '130,205,255'], 5, [120, 420]);

  // ombros e mangas em azul royal
  g = c.createLinearGradient(0, 0, 0, T * 0.6); g.addColorStop(0, '#1c24cf'); g.addColorStop(1, '#1319ad');
  for (const s of [1, -1]) {
    c.save(); c.beginPath(); c.moveTo(PX(s * 0.2), 0);
    c.lineTo(PX(s * 0.24), PY(1.1)); c.quadraticCurveTo(PX(s * 0.66), PY(0.98), PX(s * 0.74), PY(0.5));
    c.lineTo(PX(s * 0.8), PY(-0.2)); c.lineTo(PX(s * 1.45), PY(-0.2)); c.lineTo(PX(s * 1.45), 0); c.closePath();
    c.fillStyle = g; c.fill(); c.clip(); pinceladas(c, r, 60, ['70,90,255', '10,12,120'], 6, [160, 420]); c.restore();
    c.strokeStyle = 'rgba(5,8,80,.5)'; c.lineWidth = 4; c.beginPath();
    c.moveTo(PX(s * 0.24), PY(1.1)); c.quadraticCurveTo(PX(s * 0.66), PY(0.98), PX(s * 0.74), PY(0.5)); c.stroke();
    // punho: listras paralelas à boca da manga
    const nx = PUNHO_D[1] - PUNHO_F[1], ny = PUNHO_F[0] - PUNHO_D[0], n = Math.hypot(nx, ny);
    for (const [rec, cor, esp] of [[0.035, '#0b0e5c', 0.09], [0.022, '#ffffff', 0.03], [0.075, '#ffffff', 0.02]]) {
      const ox = (nx / n) * rec, oy = (ny / n) * rec, ex = PUNHO_F[0] - PUNHO_D[0], ey = PUNHO_F[1] - PUNHO_D[1];
      c.strokeStyle = cor; c.lineWidth = esp * ESC; c.beginPath();
      c.moveTo(PX(s * (PUNHO_D[0] - ex * 0.12 + ox)), PY(PUNHO_D[1] - ey * 0.12 + oy)); c.lineTo(PX(s * (PUNHO_F[0] + ex + ox)), PY(PUNHO_F[1] + ey + oy)); c.stroke();
    }
  }
  // bainha em ponto duplo
  c.strokeStyle = 'rgba(5,10,90,.45)'; c.lineWidth = 3; c.setLineDash([9, 5]);
  for (const o of [0.045, 0.057]) { c.beginPath(); caminho(barra.map(([x, y]) => [x, y + o])); c.stroke(); }
  c.setLineDash([]);
  ribana(c, frente ? FUNDO_F : FUNDO_C, ESC, caminho);

  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (frente) {
    const [ex, ey] = PEITO.escudo, lw = 0.27 * ESC, lh = (lw * escudo.height) / escudo.width;
    c.save(); c.shadowColor = 'rgba(4,8,70,.55)'; c.shadowBlur = 9; c.shadowOffsetY = 3; c.imageSmoothingQuality = 'high';
    c.drawImage(escudo, PX(ex) - lw / 2, PY(ey) - lh / 2, lw, lh); c.restore();
    // patch da final, em desenho simplificado
    const [px, py] = PEITO.patch, R = 0.105 * ESC;
    c.save(); c.translate(PX(px), PY(py)); c.fillStyle = c.strokeStyle = '#fff';
    c.lineWidth = 6; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke();
    for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(R * 0.5, -5); c.lineTo(R * 0.88, -17); c.lineTo(R * 0.88, 13); c.lineTo(R * 0.5, 5); c.fill(); }
    c.beginPath(); c.arc(0, 0, R * 0.38, 0, 7); c.fill();
    c.font = '700 33px Saira, sans-serif'; const t = 'SUPER COPA';
    for (let i = 0; i < t.length; i++) { c.save(); c.rotate((i - (t.length - 1) / 2) * 0.27); c.fillText(t[i], 0, -R - 24); c.restore(); }
    c.fillText('PIONEER', 0, R + 28); c.font = '600 26px Saira, sans-serif'; c.fillText('2026', 0, R + 62); c.restore();
  } else {
    c.font = '800 660px Saira, sans-serif'; c.save(); c.translate(PX(0), PY(0.1)); c.scale(0.86, 1);
    c.fillStyle = '#0b1a9c'; c.fillText('10', 14, 12); c.fillStyle = '#fff'; c.fillText('10', 0, 0); c.restore();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function malhaTecido() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
  c.fillStyle = '#888'; c.fillRect(0, 0, 64, 64);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { c.fillStyle = (i + j) % 2 ? '#a6a6a6' : '#6c6c6c'; c.beginPath(); c.arc(i * 8 + 4, j * 8 + 4, 2.7, 0, 7); c.fill(); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(62, 60); return t;
}

/* ---------- montagem ---------- */
export async function criaCamisa({ escudo, nitidez = 8, malha = 190, respira = async () => {} }) {
  const grupo = new THREE.Group(), geo = {}, relevo = malhaTecido(), tecidos = [];
  relevo.anisotropy = nitidez;
  for (const nome of ['frente', 'costas']) {
    const f = nome === 'frente'; geo[nome] = painel(f, malha); await respira();
    const map = estampa(f, escudo); map.anisotropy = nitidez; await respira();
    const fora = new THREE.MeshPhysicalMaterial({ map, bumpMap: relevo, bumpScale: 0.45, roughness: 0.62, sheen: 0.12, sheenRoughness: 0.5, sheenColor: 0x4f86ff, fog: false });
    const avesso = new THREE.MeshStandardMaterial({ map: avessoTecido(f), roughness: 0.95, side: THREE.BackSide, fog: false });
    tecidos.push(fora, avesso); grupo.add(new THREE.Mesh(geo[nome], fora), new THREE.Mesh(geo[nome], avesso));
  }
  // gola redonda
  const z = (lado, x, y) => geo[lado].userData.alturaEm(x, y - 0.03);
  const anel = [
    ...golaCurva(FUNDO_F).map(([x, y]) => new THREE.Vector3(x, y, z('frente', x, y))),
    ...golaCurva(FUNDO_C).reverse().slice(1, -1).map(([x, y]) => new THREE.Vector3(x, y, z('costas', x, y))),
  ];
  for (const v of [anel[0], anel[24]]) v.z = 0;
  const linha = new THREE.CatmullRomCurve3(anel, true), branco = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, fog: false });
  tecidos.push(branco); grupo.add(new THREE.Mesh(new THREE.TubeGeometry(linha, 200, 0.013, 10, true), branco));
  return { grupo, tecidos, ponto: (x, y, costas) => new THREE.Vector3(x, y, geo[costas ? 'costas' : 'frente'].userData.alturaEm(x, y)) };
}
