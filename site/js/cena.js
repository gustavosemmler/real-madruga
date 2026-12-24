// Junta camisa e campo, cuida da luz, da câmera e do voo até os detalhes.
import * as THREE from '../vendor/three.module.js';
import { criaCamisa } from './camisa.js';
import { criaCampo, CLIMA, suave } from './campo.js';

const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ALTURA = 2.1, TAN = Math.tan((14 * Math.PI) / 180);  // altura da camisa no campo e meia abertura da lente

// movimento com início e fim macios, igual em qualquer taxa de quadros
class Mola {
  constructor(x, tempo) { this.x = this.alvo = x; this.v = 0; this.tempo = tempo; }
  passo(dt, ja) {
    if (ja) { this.x = this.alvo; this.v = 0; return this.x; }
    const o = 2 / this.tempo, k = o * dt, e = 1 / (1 + k + 0.48 * k * k + 0.235 * k ** 3), d = this.x - this.alvo, m = (this.v + o * d) * dt;
    this.v = (this.v - o * m) * e; this.x = this.alvo + (d + m) * e; return this.x;
  }
}
const respira = () => new Promise((r) => setTimeout(r));   // devolve a vez ao navegador entre as etapas pesadas

export async function montaCena({ palco, pontos, clima = 'noite' }) {
  const escudo = new Image(); escudo.src = 'img/escudo.png';
  await Promise.all([escudo.decode(), ...['800 60px Saira', 'italic 800 60px Saira', '700 30px Saira'].map((f) => document.fonts.load(f, 'REAL 10').catch(() => {}))]);
  const leve = matchMedia('(max-width: 860px), (pointer: coarse)').matches;
  const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  r.debug.checkShaderErrors = false; r.toneMapping = THREE.NeutralToneMapping; r.domElement.setAttribute('aria-hidden', 'true');
  const nitidez = Math.min(leve ? 8 : 16, r.capabilities.getMaxAnisotropy());

  const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.1, 400); cena.fog = new THREE.FogExp2(0x2b3a8c, 0.0085);
  let larg = palco.clientWidth, alt = palco.clientHeight;
  const retrato = () => larg <= alt, distancia = () => { const a = larg / alt; return (retrato() ? Math.max(6.9, 3.7 / a) : Math.max(4.4, 3 / (0.56 * a))) / (2 * TAN); };

  const camisa = await criaCamisa({ escudo, nitidez, malha: leve ? 150 : 190, respira });
  const corpo = new THREE.Group(); corpo.position.y = ALTURA; corpo.add(camisa.grupo); cena.add(corpo);
  const campo = criaCampo({ leve, nitidez, distancia: distancia(), aspecto: larg / alt }); cena.add(campo.ceu, campo.mundo); await respira();

  // reflexo do tecido: um estúdio simples com três painéis de luz
  { const e = new THREE.Scene(), g = new THREE.PMREMGenerator(r), caixa = (c, i, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
    e.background = new THREE.Color('#33417f'); caixa('#ffffff', 7, -5, 4, 4, 4, 4); caixa('#cfe0ff', 4, 6, 1, 2, 2, 6); caixa('#ffffff', 6, 0, 6, -4, 8, 2); caixa('#1d3a22', 1, 0, -5, 0, 14, 14);
    const mapa = g.fromScene(e, 0.03).texture; for (const m of camisa.tecidos) m.envMap = mapa; g.dispose(); }

  const chave = new THREE.DirectionalLight(), cheia = new THREE.DirectionalLight(), contra = new THREE.DirectionalLight(), contra2 = new THREE.DirectionalLight(), ceu = new THREE.HemisphereLight();
  chave.position.set(-3.6, 4.2, 5); cheia.position.set(5, 1.5, 4); contra.position.set(4.5, 5, -5); contra2.position.set(-5, 5, -5); cena.add(chave, cheia, contra, contra2, ceu);
  palco.prepend(r.domElement);

  // cores de cada clima, já convertidas, e a mistura do momento
  const CORES = ['topo', 'meio', 'horiz', 'nuvem', 'chao', 'casas', 'gramado', 'borda'], LUZES = ['chave', 'cheia', 'contra', 'ceu'];
  const conv = (c) => ({ ...c, ...Object.fromEntries(CORES.map((k) => [k, new THREE.Color(c[k])])), ...Object.fromEntries(LUZES.map((k) => [k, { c: new THREE.Color(c[k][0]), i: c[k][1] }])) });
  const C = { dia: conv(CLIMA.dia), noite: conv(CLIMA.noite), estudio: conv(CLIMA.estudio) }, cor = Object.fromEntries(CORES.map((k) => [k, new THREE.Color()])), aux = new THREE.Color();
  const mix = (a, b, k) => a + (b - a) * k, tres = (k, n, f) => mix(mix(C.dia[k], C.noite[k], n), C.estudio[k], f);
  function ilumina(n, f) {
    for (const k of CORES) cor[k].lerpColors(C.dia[k], C.noite[k], n).lerp(C.estudio[k], f);
    for (const [l, k] of [[chave, 'chave'], [cheia, 'cheia'], [contra, 'contra'], [contra2, 'contra'], [ceu, 'ceu']]) { l.color.lerpColors(C.dia[k].c, C.noite[k].c, n).lerp(C.estudio[k].c, f); l.intensity = mix(mix(C.dia[k].i, C.noite[k].i, n), C.estudio[k].i, f); }
    ceu.groundColor.copy(cor.chao); cena.fog.color.copy(cor.horiz);
    cena.fog.density = Math.exp(mix(Math.log(mix(C.dia.nevoa, C.noite.nevoa, n)), Math.log(C.estudio.nevoa), f));   // a névoa chega do fundo para a frente
    const e = tres('ambiente', n, f); for (const m of camisa.tecidos) m.envMapIntensity = e;
  }

  /* detalhes: ponto na camisa, giro e aproximação */
  const alvo = {
    camisa: { p: [0, -0.04], giro: -0.42, zoom: 0.97, solta: true },
    estrela: { p: [0.36, 0.72], marca: [0.53, 0.71], giro: -0.3, zoom: 0.36 },
    escudo: { p: [0.36, 0.46], marca: [0.36, 0.17], giro: -0.3, zoom: 0.44 },
    patch: { p: [-0.36, 0.46], marca: [-0.36, 0.17], giro: 0.3, zoom: 0.44 },
    numero: { p: [0, 0.1], marca: [0, -0.42], giro: Math.PI - 0.28, zoom: 0.8, costas: true },
  };
  for (const a of Object.values(alvo)) { a.v = camisa.ponto(...a.p, a.costas); a.m = camisa.ponto(...(a.marca ?? a.p), a.costas); }

  const giro = new Mola(reduz ? -0.4 : -2.6, 0.5), zoom = new Mola(reduz ? 1 : 1.22, 0.95), estudio = new Mola(0, 0.62), noite = new Mola(clima === 'noite' ? 1 : 0, 0.7);
  const olhoX = new Mola(0, 0.85), olhoY = new Mola(ALTURA, 0.85), camY = new Mola(1.35, 0.85), sx = new Mola(0.64, 0.85), sy = new Mola(0.5, 0.85), px = new Mola(0, 0.6), py = new Mola(0, 0.6);
  giro.alvo = -0.4; zoom.alvo = 1;
  let foco = null, solto = 0, visivel = true, antes = 0, pulo = false, lentos = 0, qualidade = Math.min(devicePixelRatio, leve ? 1.75 : 2);
  const tmp = new THREE.Vector3(), nrm = new THREE.Vector3();

  function enquadra() {                  // onde a camisa fica na tela, em cada formato
    const r2 = retrato();
    sx.alvo = r2 ? 0.5 : foco ? 0.37 : larg / alt > 1.2 ? 0.655 : 0.62; sy.alvo = r2 ? (foco ? 0.25 : 0.305) : foco ? 0.5 : 0.485;
    zoom.alvo = foco ? alvo[foco].zoom * (r2 && !alvo[foco].solta ? 0.8 : 1) : 1;
  }
  function desenha(ms = 0) {
    const t = ms / 1000, dt = Math.min(0.1, Math.max(0.001, t - antes)), ja = reduz || pulo; antes = t;
    const vivo = !reduz && solto <= 0 && (!foco || alvo[foco].solta); if (solto > 0) solto -= dt;
    const g0 = giro.alvo; if (vivo) giro.alvo += Math.sin(t / 2.3) * 0.26; const g = giro.passo(dt, ja); giro.alvo = g0;
    const f = suave(0, 1, estudio.passo(dt, ja)), n = noite.passo(dt, ja);
    corpo.rotation.set(0.03, g, 0); corpo.position.y = ALTURA + (reduz ? 0 : Math.sin(t * 1.1) * 0.03 * (1 - f)); corpo.updateMatrixWorld();
    if (foco) { tmp.copy(alvo[foco].v).applyMatrix4(corpo.matrixWorld); olhoX.alvo = alvo[foco].solta ? 0 : tmp.x; olhoY.alvo = tmp.y; camY.alvo = tmp.y; } else { olhoX.alvo = 0; olhoY.alvo = ALTURA; camY.alvo = 1.35; }
    const X = olhoX.passo(dt, ja), Y = olhoY.passo(dt, ja), D = distancia() * zoom.passo(dt, ja), qx = px.passo(dt, ja) * (1 - f * 0.75), qy = py.passo(dt, ja) * (1 - f * 0.75);
    cam.position.set(X + qx, camY.passo(dt, ja) + qy, D); cam.lookAt(X, Y, 0);
    cam.setViewOffset(larg, alt, (0.5 - sx.passo(dt, ja)) * larg, (0.5 - sy.passo(dt, ja)) * alt, larg, alt); cam.updateMatrixWorld();
    ilumina(n, f); campo.atualiza(t, n, f, cor, g, !reduz);
    for (const b of pontos) {
      const a = alvo[b.dataset.ponto]; tmp.copy(a.m).applyMatrix4(corpo.matrixWorld); nrm.set(0, 0, a.costas ? -1 : 1).applyEuler(corpo.rotation);
      const some = nrm.z < 0.3 || !!foco || f > 0.15; tmp.project(cam);
      b.style.transform = `translate(${((tmp.x + 1) / 2) * larg}px,${((1 - tmp.y) / 2) * alt}px)`;
      b.classList.toggle('some', some); b.tabIndex = some ? -1 : 0;
    }
    r.render(cena, cam);
    // aparelho lento: baixa a resolução em vez de travar
    if (!document.hidden && dt < 0.099) { lentos = dt > 0.03 ? lentos + 1 : Math.max(0, lentos - 0.5); if (lentos > 40 && qualidade > 0.8) { qualidade = Math.max(0.8, qualidade * 0.78); lentos = -40; r.setPixelRatio(qualidade); } }
  }
  function mede() {
    const w = palco.clientWidth, h = palco.clientHeight; if (!w || !h) return;
    const primeira = larg <= alt !== w <= h || !r.domElement.style.width; larg = w; alt = h; r.setPixelRatio(qualidade); r.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); enquadra();
    if (primeira) { sx.x = sx.alvo; sy.x = sy.alvo; } desenha(antes * 1000 + 1);
  }
  const roda = () => r.setAnimationLoop(visivel && !document.hidden ? desenha : null);
  new ResizeObserver(mede).observe(palco); mede();
  new IntersectionObserver(([e]) => { visivel = e.isIntersecting; roda(); }).observe(palco);
  document.addEventListener('visibilitychange', roda); roda();

  /* arrastar gira a camisa. No computador, o cenário acompanha de leve o mouse. */
  let ini = null;
  palco.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; ini = { x: e.clientX, g: giro.alvo }; palco.setPointerCapture(e.pointerId); palco.classList.add('pega'); });
  palco.addEventListener('pointermove', (e) => { if (ini) { giro.alvo = ini.g + (e.clientX - ini.x) * 0.0085; solto = 5; } });
  const larga = () => { ini = null; palco.classList.remove('pega'); };
  palco.addEventListener('pointerup', larga); palco.addEventListener('pointercancel', larga);
  if (!reduz && matchMedia('(pointer: fine)').matches) addEventListener('pointermove', (e) => { px.alvo = (e.clientX / innerWidth - 0.5) * 0.7; py.alvo = (0.5 - e.clientY / innerHeight) * 0.24; }, { passive: true });

  const volta = 2 * Math.PI, pertoDe = (g) => g + Math.round((giro.alvo - g) / volta) * volta;   // caminho mais curto
  return {
    foca(nome) { foco = alvo[nome] ? nome : null; estudio.alvo = foco ? 1 : 0; giro.alvo = pertoDe(foco ? alvo[foco].giro : -0.4); solto = 0; enquadra(); if (reduz) desenha(antes * 1000 + 1); },
    vira(costas) { giro.alvo = pertoDe(-0.4) + (costas ? Math.PI : 0); solto = 0; },
    clima(nome) { noite.alvo = nome === 'noite' ? 1 : 0; },
    // para testes: pula as animações e desenha um quadro parado
    pronto(t = 0) { pulo = true; desenha(t); desenha(t + 1); pulo = false; },
    info: () => ({ qualidade, triangulos: r.info.render.triangles, chamadas: r.info.render.calls }),
  };
}
