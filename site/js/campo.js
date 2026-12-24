// O campo de várzea em volta da camisa: gramado, gol, muro pintado, refletores e as casas subindo o morro.
// Tudo é gerado por código. Nada aqui é foto nem modelo baixado.
import * as THREE from '../vendor/three.module.js';
import { ruido, sorteio, suave } from './camisa.js';

const tela = (w, h, pinta) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; pinta(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
const FUNDO = -30;                       // linha do gol
const morro = (x, z) => { const k = Math.max(0, (-z - 42) / 60); return 14 * k ** 0.85 * (0.7 + 0.55 * ruido(x * 0.032 + 3, z * 0.02 + 9)); };

function gramado(nitidez) {
  const LX = 60, LZ = 66, S = 2048;
  const mapa = tela(S, S, (c) => {
    const px = S / LX, pz = S / LZ, X = (x) => (x + LX / 2) * px, Z = (z) => (z + LZ / 2) * pz, r = sorteio(3);
    for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? '#3f7d36' : '#4b8c3f'; c.fillRect(0, (i * S) / 14, S, S / 14 + 1); }
    for (let i = 0; i < 2600; i++) { const x = r() * S, y = r() * S, R = 6 + r() * 46; c.fillStyle = r() > 0.5 ? 'rgba(30,70,28,.07)' : 'rgba(130,160,80,.06)'; c.beginPath(); c.ellipse(x, y, R, R * 0.6, 0, 0, 7); c.fill(); }
    // terra aparecendo onde se pisa mais
    const terra = (x, z, R, n) => { for (let i = 0; i < n; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * R, g = 0.3 + r() * 1.5, cx = X(x + Math.cos(a) * d * 1.5), cy = Z(z + Math.sin(a) * d); const f = c.createRadialGradient(cx, cy, 0, cx, cy, g * px); f.addColorStop(0, 'rgba(148,108,66,.2)'); f.addColorStop(1, 'rgba(148,108,66,0)'); c.fillStyle = f; c.fillRect(cx - g * px, cy - g * px, g * px * 2, g * px * 2); } };
    terra(0, FUNDO + 2, 4.5, 200); terra(0, -1, 3.2, 70); terra(-19, -8, 4, 60); terra(20, -14, 4, 60);
    c.strokeStyle = 'rgba(248,250,255,.92)'; c.lineWidth = 0.14 * px;
    const ret = (x0, z0, x1, z1) => c.strokeRect(X(x0), Z(z0), (x1 - x0) * px, (z1 - z0) * pz);
    ret(-23, FUNDO, 23, 30); ret(-10, FUNDO, 10, FUNDO + 9); ret(-5, FUNDO, 5, FUNDO + 3.6);
    c.beginPath(); c.moveTo(X(-23), Z(0)); c.lineTo(X(23), Z(0)); c.stroke();
    c.beginPath(); c.ellipse(X(0), Z(0), 6.4 * px, 6.4 * pz, 0, 0, 7); c.stroke();
    c.beginPath(); c.ellipse(X(0), Z(FUNDO + 9), 3.4 * px, 3 * pz, 0, 0, Math.PI); c.stroke();
    for (let i = 0; i < 1500; i++) { c.fillStyle = `rgba(50,95,40,${r() * 0.35})`; c.fillRect(r() * S, r() * S, 2 + r() * 9, 1 + r() * 3); } // cal falhada
  });
  mapa.anisotropy = nitidez;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(LX, LZ), new THREE.MeshLambertMaterial({ map: mapa }));
  m.rotation.x = -Math.PI / 2; return m;
}

function grama(n, ate, dist, aspecto) {                 // tufos perto da câmera
  const g = new THREE.BufferGeometry(), r = sorteio(11), o = new THREE.Object3D(), c = new THREE.Color();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.01, 0, 0, 0.01, 0, 0, 0.004, 1, 0.1, 0.01, 0, 0, -0.01, 0, 0, 0.004, 1, 0.1], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial(), n);
  for (let i = 0; i < n; i++) {
    const z = ate - (r() ** 1.25) * (ate + 9), larg = (dist - z) * 0.249 * aspecto * 1.25 + 0.5, longe = suave(-9, 2, z);
    o.position.set((r() - 0.5) * 2 * larg, 0, z); o.rotation.set((r() - 0.5) * 0.5, r() * 6.3, (r() - 0.5) * 0.5); o.scale.set(0.8 + r() * 0.5, (0.02 + r() * 0.036) * (0.3 + 0.7 * longe), 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, c.setHSL(0.27 + r() * 0.05, 0.42 + r() * 0.12, 0.13 + r() * 0.1));
  }
  return m;
}

function bairro(leve) {
  const r = sorteio(42), cx = leve ? 30 : 64, E = leve ? 0.62 : 0.74, casas = [], luzes = [], caixas = [], o = new THREE.Object3D(), c = new THREE.Color(), g = new THREE.Group();
  const cores = ['#b3603f', '#a8583a', '#c07a55', '#9f9084', '#b8aa9c', '#e9e2d4', '#f1ead9', '#7fb0cf', '#e6c56f', '#d98f7a', '#8fb98a', '#5a86c4', '#cfc6ba'];
  for (let z = -42; z > -104; z -= 3.5 * E) for (let x = -cx; x < cx; x += 4.1 * E) {
    if (r() < 0.1) continue;
    const w = (3 + r() * 1.6) * E, d = (2.8 + r() * 1.2) * E, andares = 1 + ((r() * 2.6) | 0), h = (andares * 2.5 + r() * 0.5) * E, X = x + (r() - 0.5) * 1.6, Z = z + (r() - 0.5) * 1.4, y = morro(X, Z);
    casas.push([X, y + h / 2 - 1, Z, w, h + 2, d, cores[(r() * cores.length) | 0], (r() - 0.5) * 0.2]);
    for (let a = 0; a < andares; a++) for (let k = 0; k < 2; k++) if (r() < 0.75) luzes.push([X + (k ? 0.24 : -0.24) * w + (r() - 0.5) * 0.3 * E, y + (1.35 + a * 2.5) * E, Z + d / 2 + 0.09, (0.6 + r() * 0.35) * E, (0.75 + r() * 0.25) * E, r()]);
    if (r() < 0.34) caixas.push([X + (r() - 0.5) * w * 0.5, y + h + 0.4 * E, Z + (r() - 0.5) * d * 0.4]);
  }
  const mCasa = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), casas.length);
  casas.forEach(([x, y, z, w, h, d, cor, a], i) => { o.position.set(x, y, z); o.scale.set(w, h, d); o.rotation.set(0, a, 0); o.updateMatrix(); mCasa.setMatrixAt(i, o.matrix); mCasa.setColorAt(i, c.set(cor)); });
  const acesa = luzes.filter((l) => l[5] < 0.52), apagada = luzes.filter((l) => l[5] >= 0.52);
  const janelas = (lista, mat, pinta) => { const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, lista.length); o.rotation.set(0, 0, 0); lista.forEach(([x, y, z, w, h, s], i) => { o.position.set(x, y, z); o.scale.set(w, h, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, pinta(s)); }); return m; };
  const mAcesa = janelas(acesa, new THREE.MeshBasicMaterial(), (s) => c.set(s < 0.32 ? '#ffc873' : s < 0.42 ? '#ffe9c4' : '#bcd8ff'));
  const mApagada = janelas(apagada, new THREE.MeshLambertMaterial(), () => c.set('#46505f'));
  const mCaixa = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.62, 0.5, 0.9, 12), new THREE.MeshLambertMaterial(), caixas.length);
  o.scale.setScalar(E); caixas.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.updateMatrix(); mCaixa.setMatrixAt(i, o.matrix); mCaixa.setColorAt(i, c.set('#2f74dc')); });
  // copas de árvore no meio das casas e atrás do muro
  const arv = []; for (let i = 0; i < (leve ? 46 : 90); i++) { const frente = i % 3 === 0, x = (r() - 0.5) * 2 * cx, z = frente ? -39.4 - r() * 2 : -46 - r() * 55, R = (frente ? 0.9 : 1.1) + r() * 1.1; arv.push([x, morro(x, z) + R * 0.6 + (frente ? 1.3 : 1.2), z, R]); }
  const mArv = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshLambertMaterial(), arv.length * 7);
  { const p = mArv.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.82 + 0.36 * ruido(p.getX(i) * 2.6 + 5, p.getY(i) * 2.6 + p.getZ(i) * 2.1 + 5); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } }
  arv.forEach(([x, y, z, R], i) => { for (let k = 0; k < 7; k++) { o.position.set(x + (r() - 0.5) * R * 1.9, y + (r() - 0.35) * R * 1.1, z + (r() - 0.5) * R); o.scale.setScalar(R * (0.36 + r() * 0.36)); o.rotation.set(r() * 6, r() * 6, 0); o.updateMatrix(); mArv.setMatrixAt(i * 7 + k, o.matrix); mArv.setColorAt(i * 7 + k, c.setHSL(0.26 + r() * 0.06, 0.4, 0.19 + r() * 0.13)); } });
  const chao = new THREE.PlaneGeometry(260, 90, 70, 30); chao.rotateX(-Math.PI / 2); chao.translate(0, 0, -80);
  { const p = chao.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, morro(p.getX(i), p.getZ(i)) - 0.05); chao.computeVertexNormals(); }
  const mChao = new THREE.Mesh(chao, new THREE.MeshLambertMaterial({ color: '#6f7a4c' }));
  g.add(mCasa, mAcesa, mApagada, mCaixa, mArv, mChao);
  return { g, escurece: [mCasa, mApagada, mCaixa, mArv].map((m) => m.material), acesa: mAcesa.material, chao: mChao.material };
}

function beirada(nitidez) {              // muro pintado, alambrado e gol
  const g = new THREE.Group(), mats = [];
  const muro = tela(4096, 128, (c, w, h) => {
    c.fillStyle = '#1a35c9'; c.fillRect(0, 0, w, h); c.fillStyle = '#f4f6ff'; c.fillRect(0, 0, w, 13); c.fillStyle = '#ffc21a'; c.fillRect(0, 13, w, 5);
    const r = sorteio(5); for (let i = 0; i < 420; i++) { c.fillStyle = r() > 0.5 ? 'rgba(8,14,80,.10)' : 'rgba(150,170,255,.08)'; c.fillRect(r() * w, 18 + r() * h, 4 + r() * 60, 2 + r() * 40); }
    c.font = 'italic 800 condensed 80px Saira, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = '#f4f6ff';
    for (const [t, x] of [['DESDE 2010', -7.2], ['REAL MADRUGA', 7.9], ['TABOÃO DA SERRA', 21], ['REAL MADRUGA', 32]]) c.fillText(t, ((x + 37) / 74) * w, 72);
  });
  muro.anisotropy = nitidez;
  const mMuro = new THREE.MeshLambertMaterial({ map: muro }), parede = new THREE.Mesh(new THREE.PlaneGeometry(74, 2.3), mMuro); parede.position.set(0, 1.15, FUNDO - 5);
  const losango = (vezes, cor, esp) => { const t = tela(64, 64, (c) => { c.strokeStyle = cor; c.lineWidth = esp; c.beginPath(); for (const o of [-64, 0, 64]) { c.moveTo(o, 0); c.lineTo(o + 64, 64); c.moveTo(o + 64, 0); c.lineTo(o, 64); } c.stroke(); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...vezes); t.anisotropy = nitidez; return t; };
  const mTela = new THREE.MeshLambertMaterial({ map: losango([200, 11], '#c8d0dc', 5), transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
  const alamb = new THREE.Mesh(new THREE.PlaneGeometry(74, 4), mTela); alamb.position.set(0, 4.2, FUNDO - 5);
  const mFerro = new THREE.MeshLambertMaterial({ color: '#b9c2cf' }), estaca = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 6.3, 6), mFerro, 19), o = new THREE.Object3D();
  for (let i = 0; i < 19; i++) { o.position.set(-37 + i * 4.11, 3.15, FUNDO - 4.95); o.updateMatrix(); estaca.setMatrixAt(i, o.matrix); }
  g.add(parede, alamb, estaca);
  // gol
  const mTrave = new THREE.MeshLambertMaterial({ color: '#ffffff' }), mRede = new THREE.MeshLambertMaterial({ map: losango([26, 9], '#ffffff', 4), transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
  const tubo = (a, b, R = 0.065) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, A.distanceTo(B), 10), mTrave); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); g.add(m); };
  const l = 3.4, a = 2.44, f = FUNDO;
  tubo([-l, 0, f], [-l, a, f]); tubo([l, 0, f], [l, a, f]); tubo([-l, a, f], [l, a, f]);
  for (const s of [-l, l]) { tubo([s, a, f], [s, a, f - 0.8], 0.03); tubo([s, a, f - 0.8], [s, 0, f - 1.9], 0.03); }
  const face = (pts, uv) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex([0, 1, 2, 0, 2, 3]); q.computeVertexNormals(); g.add(new THREE.Mesh(q, mRede)); };
  face([[-l, 0, f - 1.9], [l, 0, f - 1.9], [l, a, f - 0.8], [-l, a, f - 0.8]], [0, 0, 1, 0, 1, 1, 0, 1]);
  for (const s of [-l, l]) face([[s, 0, f], [s, 0, f - 1.9], [s, a, f - 0.8], [s, a, f]], [0, 0, 0.25, 0, 0.25, 1, 0, 1]);
  mats.push(mMuro, mTela, mFerro, mTrave, mRede);
  return { g, mats };
}

function bandeiras() {
  const g = new THREE.Group(), geo = new THREE.PlaneGeometry(2.7, 1.7, 14, 4), base = geo.attributes.position.array.slice(), mats = [];
  const panos = [['#1a35c9', '#ffffff'], ['#ffffff', '#1a35c9'], ['#1a35c9', '#ffc21a']].map(([a, b]) => new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: tela(160, 100, (c, w, h) => { c.fillStyle = a; c.fillRect(0, 0, w, h); c.fillStyle = b; c.beginPath(); c.moveTo(20, 0); c.lineTo(62, 0); c.lineTo(140, h); c.lineTo(98, h); c.fill(); }) }));
  const mPau = new THREE.MeshLambertMaterial({ color: '#d9dde6' }), pau = new THREE.CylinderGeometry(0.04, 0.04, 7.4, 6);
  [-23, -15.5, -8.5, 7.5, 14, 21.5, 28].forEach((x, i) => {
    const h = (i % 3) * 0.7, p = new THREE.Mesh(pau, mPau), b = new THREE.Mesh(geo, panos[i % 3]); p.position.set(x, 3.7 + h, FUNDO - 5.6); b.position.set(x + 1.38, 6.5 + h, FUNDO - 5.6); g.add(p, b);
  });
  mats.push(...panos, mPau);
  return { g, mats, balanca(t) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = base[i * 3] + 1.35, k = x / 2.7; p.setZ(i, Math.sin(x * 2.6 - t * 5.2) * 0.26 * k); p.setY(i, base[i * 3 + 1] - k * k * 0.22 + Math.sin(x * 1.7 - t * 3.7) * 0.07 * k); } p.needsUpdate = true; geo.computeVertexNormals(); } };
}

function refletores() {
  const g = new THREE.Group(), mPoste = new THREE.MeshLambertMaterial({ color: '#8b94a6' }), mLamp = new THREE.MeshBasicMaterial({ fog: false, transparent: true, toneMapped: false }), brilhos = [];
  const halo = tela(256, 256, (c) => { const f = c.createRadialGradient(128, 128, 0, 128, 128, 128); f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(0.07, 'rgba(235,242,255,.75)'); f.addColorStop(0.22, 'rgba(170,196,255,.24)'); f.addColorStop(0.55, 'rgba(110,140,255,.06)'); f.addColorStop(1, 'rgba(90,120,255,0)'); c.fillStyle = f; c.fillRect(0, 0, 256, 256); });
  const mHalo = new THREE.SpriteMaterial({ map: halo, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
  const mFacho = new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  for (const [x, z, alt] of [[-16.5, FUNDO - 3, 12.5], [15.5, FUNDO - 3, 12.5], [-34, -14, 14], [36, -16, 14]]) {
    const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, alt, 8), mPoste); poste.position.set(x, alt / 2, z);
    const cab = new THREE.Group(); cab.position.set(x, alt, z); cab.lookAt(0, 0, 2);
    const chapa = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.5, 0.16), mPoste); chapa.position.z = -0.12; cab.add(chapa);
    for (let i = 0; i < 8; i++) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.29, 16), mLamp); l.position.set(-1.12 + (i % 4) * 0.75, i < 4 ? 0.36 : -0.36, 0); cab.add(l); }
    const s = new THREE.Sprite(mHalo); s.position.set(x, alt, z + 0.9); s.scale.setScalar(17); brilhos.push(s);
    const f = new THREE.PlaneGeometry(1, 1, 14, 10), p = f.attributes.position, tinta = new Float32Array(p.count * 3), lx = x < 0 ? -1 : 1;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i) + 0.5, b = 0.5 - p.getY(i), bx = x * 0.1 + lx * (a * 19 - 8), bz = -2 - a * 9, k = Math.sin(a * Math.PI) ** 2 * (1 - b) ** 1.7;
      p.setXYZ(i, x + (a - 0.5) * 2.6 * lx + (bx - x) * b, alt * (1 - b), z + (bz - z) * b); tinta.set([0.5 * k, 0.6 * k, 0.95 * k], i * 3);
    }
    f.setAttribute('color', new THREE.BufferAttribute(tinta, 3));
    g.add(poste, cab, s, new THREE.Mesh(f, mFacho));
  }
  return { g, mPoste, mLamp, mHalo, mFacho };
}

function sombras() {                     // de noite são quatro, uma por refletor. De dia, uma só, comprida.
  const plano = (t) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); m.rotation.x = -Math.PI / 2; return m; };
  const mancha = (c, x, y, rx, ry, ang, a) => { c.save(); c.translate(x, y); c.rotate(ang); c.scale(rx, ry); const f = c.createRadialGradient(0, 0, 0, 0, 0, 1); f.addColorStop(0, `rgba(2,8,20,${a})`); f.addColorStop(0.6, `rgba(2,8,20,${a * 0.45})`); f.addColorStop(1, 'rgba(2,8,20,0)'); c.fillStyle = f; c.fillRect(-1, -1, 2, 2); c.restore(); };
  const noite = plano(tela(512, 512, (c) => { for (const [a, l] of [[0.95, 1], [2.2, 1], [0.35, 0.8], [2.8, 0.8]]) mancha(c, 256 + Math.cos(a) * 105 * l, 256 + Math.sin(a) * 105 * l, 150 * l, 44, a, 0.42); mancha(c, 256, 256, 92, 44, 0, 0.6); })); noite.scale.set(9, 9, 1);
  const dia = plano(tela(512, 512, (c) => { mancha(c, 330, 236, 170, 60, -0.12, 0.75); mancha(c, 256, 256, 96, 50, 0, 0.6); })); dia.scale.set(8, 8, 1);
  noite.position.y = dia.position.y = 0.02;
  return { noite, dia };
}

const VS = 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }';
const FS = `
varying vec3 vDir; uniform vec3 topo, meio, horiz, nuvem; uniform float noite, t;
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
void main(){
  vec3 d = normalize(vDir); float h = max(d.y, 0.);
  vec3 c = mix(horiz, meio, smoothstep(0., .24, h)); c = mix(c, topo, smoothstep(.14, .6, h));
  vec2 q = d.xz / (d.y + .16) * 1.25 + vec2(t * .008, t * .002);
  float n = smoothstep(.46, .8, fbm(q));
  c = mix(c, nuvem, n * mix(.75, .32, noite) * smoothstep(.03, .2, h));
  vec2 g = vec2(atan(d.x, -d.z) * 190., d.y * 210.), id = floor(g); float e = h2(id);
  float estrela = step(.975, e) * smoothstep(.3, 0., length(fract(g) - .5 - (vec2(h2(id + 3.), h2(id + 8.)) - .5) * .5));
  c += estrela * noite * (1. - n) * smoothstep(.12, .4, h) * (.15 + .6 * h2(id + 5.));
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;

export const CLIMA = {
  dia: { topo: '#4f8fdf', meio: '#a9cdf2', horiz: '#f8e3c6', nuvem: '#fff6ea', nevoa: 0.0062, chave: ['#fff0d2', 3.1], cheia: ['#dfeaff', 0.75], contra: ['#ffdca6', 1.8], ceu: ['#dcebff', 1.25], chao: '#8a9a62', casas: '#ffffff', gramado: '#ffffff', borda: '#ffffff', ambiente: 0.5 },
  noite: { topo: '#050920', meio: '#101d5e', horiz: '#2b3a8c', nuvem: '#3a4aa0', nevoa: 0.0085, chave: ['#edf3ff', 2.9], cheia: ['#9fb8ff', 0.6], contra: ['#dbe6ff', 3.2], ceu: ['#4059c4', 0.75], chao: '#16302c', casas: '#3a4484', gramado: '#a3c0ae', borda: '#c9d0ee', ambiente: 0.4 },
  estudio: { topo: '#e6ebf7', meio: '#e6ebf7', horiz: '#e6ebf7', nuvem: '#e6ebf7', nevoa: 0.62, chave: ['#ffffff', 2.3], cheia: ['#e8efff', 0.5], contra: ['#ffffff', 1.2], ceu: ['#ffffff', 0.7], chao: '#9fb0dc', casas: '#ffffff', gramado: '#ffffff', borda: '#ffffff', ambiente: 0.36 },
};

export function criaCampo({ leve, nitidez, distancia, aspecto }) {
  const mundo = new THREE.Group(), pasto = gramado(nitidez), tufos = grama(leve ? 16000 : 46000, aspecto > 1 ? 1.6 : distancia - 4.4, distancia, Math.max(aspecto, 0.5)), casas = bairro(leve), borda = beirada(nitidez), pano = bandeiras(), luz = refletores(), sombra = sombras();
  const terreno = new THREE.Mesh(new THREE.PlaneGeometry(320, 200), new THREE.MeshLambertMaterial({ color: '#6b7a4a' })); terreno.rotation.x = -Math.PI / 2; terreno.position.y = -0.03;
  const uni = { topo: { value: new THREE.Color() }, meio: { value: new THREE.Color() }, horiz: { value: new THREE.Color() }, nuvem: { value: new THREE.Color() }, noite: { value: 1 }, t: { value: 0 } };
  const ceu = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: uni, side: THREE.BackSide, depthWrite: false, fog: false })); ceu.renderOrder = -1; ceu.frustumCulled = false;
  mundo.add(terreno, pasto, tufos, casas.g, borda.g, pano.g, luz.g, sombra.noite, sombra.dia);
  const claros = [pasto.material, tufos.material, terreno.material], beira = [...borda.mats, ...pano.mats], lampOff = new THREE.Color('#aab3c4'), lampOn = new THREE.Color(1, 1, 1), jOff = new THREE.Color('#5d6878'), jOn = new THREE.Color(1.5, 1.4, 1.25), terra = new THREE.Color('#6b7a4a');
  return {
    mundo, ceu,
    // n: 0 dia, 1 noite. f: 0 campo, 1 estúdio
    atualiza(t, n, f, cor, giro, mexe) {
      for (const k of ['topo', 'meio', 'horiz', 'nuvem']) uni[k].value.copy(cor[k]);
      uni.noite.value = n * (1 - f); if (mexe) { uni.t.value = t; pano.balanca(t); }
      for (const m of claros) m.color.copy(cor.gramado); for (const m of beira) m.color.copy(cor.borda); terreno.material.color.multiply(terra);
      for (const m of casas.escurece) m.color.copy(cor.casas); casas.chao.color.set('#6f7a4c').multiply(cor.casas);
      casas.acesa.color.lerpColors(jOff, jOn, n); luz.mLamp.color.lerpColors(lampOff, lampOn, n); luz.mPoste.color.set('#8b94a6').multiply(cor.casas).multiplyScalar(1 + n);
      const some = Math.max(0, 1 - f * 2.4); luz.mHalo.opacity = n * some; luz.mLamp.opacity = some; luz.mFacho.opacity = n * some * 0.42;
      const larg = 0.45 + 0.55 * Math.abs(Math.cos(giro)); sombra.noite.scale.x = 9 * larg; sombra.dia.scale.x = 8 * larg;
      sombra.noite.material.opacity = n * some; sombra.dia.material.opacity = (1 - n) * some;
      mundo.visible = f < 0.985;
    },
  };
}
export { suave };
