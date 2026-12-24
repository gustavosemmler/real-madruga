// Liga a camisa em 3D aos botões e à ficha da abertura.
const $ = (id) => document.getElementById(id);
const palco = $('palco'), secao = $('inicio'), ficha = $('ficha'), girar = $('girar');
const pontos = [...palco.querySelectorAll('.ponto')];
const HISTORIA = {
  escudo: ['O escudo', 'Coroa, faixa azul e o rosto do Seu Madruga no meio. Embaixo, a data em que tudo começou: 29 de abril de 2010.'],
  estrela: ['A estrela', 'Dourada e com “1ª Divisão 2024” gravado, ela marca o título da elite de Taboão da Serra.'],
  patch: ['A final', 'O patch da Super Copa Pioneer 2026, a edição de 10 anos. O Madruga chegou à decisão e terminou vice-campeão.'],
  numero: ['A camisa 10', 'As costas da camisa da final. A tiragem é limitada e não será produzida de novo.'],
};
let camisa = null, origem = null, costas = false;

function abre(nome, botao) {
  origem = botao; [$('ficha-titulo').textContent, $('ficha-texto').textContent] = HISTORIA[nome];
  ficha.hidden = false; secao.classList.add('focado'); camisa.foca(nome); $('ficha-titulo').focus({ preventScroll: true });
}
function fecha() {
  if (ficha.hidden) return;
  ficha.hidden = true; secao.classList.remove('focado'); camisa.foca(null); costas = false; girar.textContent = 'Ver as costas'; origem?.focus({ preventScroll: true });
}
pontos.forEach((b) => b.addEventListener('click', () => abre(b.dataset.ponto, b)));
$('fecha-ficha').addEventListener('click', fecha);
addEventListener('keydown', (e) => { if (e.key === 'Escape') fecha(); });
girar.addEventListener('click', () => { camisa?.gira(); costas = !costas; girar.textContent = costas ? 'Ver a frente' : 'Ver as costas'; });

try {
  const { montaCamisa } = await import('./camisa.js');
  camisa = await montaCamisa({ palco, pontos });
  palco.classList.add('pronto');
  window.__camisa = camisa;
} catch (erro) {
  // sem WebGL: mostra a foto no lugar do 3D
  console.warn('Camisa 3D indisponível', erro);
  palco.querySelector('canvas')?.remove(); palco.querySelector('.reserva').hidden = false;
  pontos.forEach((b) => (b.hidden = true)); girar.hidden = true;
}
