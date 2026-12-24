// Abertura: liga a cena 3D aos botões, à ficha dos detalhes, ao dia/noite e ao menu.
import { acha, reais, poe, abreCarrinho, tamanhos } from './loja.js';

const $ = (id) => document.getElementById(id);
const palco = $('palco'), secao = $('inicio'), detalhe = $('detalhe'), topo = $('topo'), girar = $('girar'), menu = $('abre-menu');
const pontos = [...palco.querySelectorAll('.ponto')], fundo = [topo, ...document.querySelectorAll('main > section:not(.abertura), footer, .chamada, .faixa')];
const DETALHES = {
  camisa: { nome: 'Camisa', titulo: 'Camisa da final', texto: 'A camisa oficial da decisão da Super Copa Pioneer 2026, em edição limitada.', dados: [['Edição', 'Limitada'], ['Tamanhos', 'P ao GG'], ['Competição', 'Super Copa Pioneer'], ['Entrega', 'Sede, Correios ou motoboy']] },
  estrela: { nome: 'Estrela', titulo: 'A estrela', texto: 'Dourada e com “1ª Divisão 2024” gravado, ela marca o título da elite de Taboão da Serra.', dados: [['Título', '1ª Divisão'], ['Ano', '2024']] },
  escudo: { nome: 'Escudo', titulo: 'O escudo', texto: 'Coroa, faixa azul e o rosto do Seu Madruga no meio. Embaixo, a data em que tudo começou.', dados: [['Fundação', '29/04/2010'], ['Cidade', 'Taboão da Serra']] },
  patch: { nome: 'Patch da final', titulo: 'O patch da final', texto: 'A Super Copa Pioneer 2026 foi a edição de 10 anos. O Madruga chegou à decisão e terminou vice-campeão.', dados: [['Edição', '10 anos'], ['Campanha', 'Vice-campeão']] },
  numero: { nome: 'Camisa 10', titulo: 'A camisa 10', texto: 'As costas da camisa da final. A tiragem é limitada e não será produzida de novo.', dados: [['Número', '10'], ['Tiragem', 'Limitada']] },
};
const ORDEM = Object.keys(DETALHES), camisa = acha('camisa');
let cena = null, falhou = false, pendente = null, atual = null, origem = null, costas = false;

/* ---------- ficha ---------- */
$('ficha-preco').textContent = reais(camisa.preco);
$('ficha-form').prepend(tamanhos(camisa, 'tam-ficha'));
$('ficha-form').addEventListener('submit', (e) => { e.preventDefault(); poe('camisa', new FormData(e.target).get('tam-ficha')); abreCarrinho(); });

function preenche(nome) {
  const d = DETALHES[nome], seguinte = ORDEM[(ORDEM.indexOf(nome) + 1) % ORDEM.length];
  $('ficha-titulo').textContent = d.titulo; $('ficha-texto').textContent = d.texto;
  $('ficha-dados').replaceChildren(...d.dados.map(([a, b]) => { const g = document.createElement('div'), t = document.createElement('dt'), v = document.createElement('dd'); t.textContent = a; v.textContent = b; g.append(t, v); return g; }));
  $('proximo-nome').textContent = DETALHES[seguinte].nome; $('proximo').dataset.vai = seguinte;
  const f = $('ficha'); f.scrollTop = 0; f.classList.remove('troca'); void f.offsetWidth; f.classList.add('troca');
}
function mostra(nome) {
  const abrindo = !atual; atual = nome; preenche(nome); cena.foca(nome);
  if (abrindo) { scrollTo({ top: 0, behavior: 'instant' }); document.documentElement.classList.add('em-detalhe'); detalhe.hidden = false; fundo.forEach((e) => (e.inert = true)); }
  $('ficha-titulo').focus({ preventScroll: true });
}
function esconde() {
  if (!atual) return;
  atual = null; costas = false; rotulo(); cena.foca(null); detalhe.hidden = true; document.documentElement.classList.remove('em-detalhe'); fundo.forEach((e) => (e.inert = false));
  origem?.focus({ preventScroll: true });
}
// o botão "voltar" do celular fecha o detalhe em vez de sair do site
function abre(nome, botao) {
  if (falhou) { location.hash = '#loja'; return; }
  if (!cena) { pendente = [nome, botao]; return; }
  if (!atual) { origem = botao; history.pushState({ detalhe: nome }, ''); } else history.replaceState({ detalhe: nome }, '');
  mostra(nome);
}
const fecha = () => { if (history.state?.detalhe) history.back(); else esconde(); };
if (history.state?.detalhe) history.replaceState(null, '');
addEventListener('popstate', (e) => { if (e.state?.detalhe && cena) mostra(e.state.detalhe); else esconde(); });

addEventListener('click', (e) => { const b = e.target.closest('[data-abre]'); if (b) abre(b.dataset.abre, b); });
$('proximo').addEventListener('click', () => abre($('proximo').dataset.vai));
$('voltar').addEventListener('click', fecha);
$('foto-real').addEventListener('click', (e) => { e.preventDefault(); fecha(); setTimeout(() => document.querySelector('.produto.camisa').scrollIntoView(), 60); });
addEventListener('keydown', (e) => {
  if ($('carrinho').open) return;
  if (e.key === 'Escape') { if (atual) fecha(); else menuAberto(false); }
  if (atual && e.key === 'ArrowRight' && !e.target.closest('input')) abre($('proximo').dataset.vai);
});

/* ---------- controles da abertura ---------- */
const rotulo = () => { girar.querySelector('span').textContent = costas ? 'Ver a frente' : 'Ver as costas'; };
girar.addEventListener('click', () => { costas = !costas; cena?.vira(costas); rotulo(); });
const climas = [...document.querySelectorAll('[data-clima]')];
climas.forEach((b) => b.addEventListener('click', () => {
  const c = b.dataset.clima; climas.forEach((x) => x.setAttribute('aria-pressed', x === b)); secao.classList.toggle('dia', c === 'dia'); topo.classList.toggle('dia', c === 'dia'); cena?.clima(c);
}));

/* ---------- topo e menu ---------- */
const menuAberto = (v) => { topo.classList.toggle('aberto', v); menu.setAttribute('aria-expanded', v); };
menu.addEventListener('click', () => menuAberto(!topo.classList.contains('aberto')));
$('menu').addEventListener('click', (e) => { if (e.target.closest('a')) menuAberto(false); });
new IntersectionObserver(([e]) => topo.classList.toggle('solido', !e.isIntersecting), { rootMargin: '-90px 0px 0px' }).observe($('sentinela'));

/* ---------- cena ---------- */
try {
  const { montaCena } = await import('./cena.js');
  cena = await montaCena({ palco, pontos, clima: secao.classList.contains('dia') ? 'dia' : 'noite' });
  if (costas) cena.vira(true); if (secao.classList.contains('dia')) cena.clima('dia');
  palco.classList.add('pronto'); window.__cena = cena;
  if (pendente) abre(...pendente);
} catch (erro) {
  // sem WebGL: mostra a foto no lugar do 3D
  console.warn('Cena 3D indisponível', erro);
  falhou = true; palco.querySelector('canvas')?.remove(); palco.querySelector('.reserva').hidden = false;
  document.querySelectorAll('.ponto, .controles, .chamada .vazado, .produto [data-abre]').forEach((b) => (b.hidden = true));
  if (pendente) location.hash = '#loja';
}
