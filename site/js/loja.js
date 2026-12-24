// Loja: catálogo, carrinho salvo no aparelho e pedido pelo WhatsApp.
const ZAP = '5512981054932';
const TAM = ['P', 'M', 'G', 'GG'];
// preco: null = a consultar
export const PRODUTOS = [
  { id: 'camisa', nome: 'Camisa da final 2026', preco: 159.99, tam: TAM, foto: 'camisa', w: 544, h: 696, alt: 'Camisa azul da final pendurada na rede do gol', txt: 'Oficial da Super Copa Pioneer, em edição limitada. Preço à vista no Pix; cartão, consulte.', em3d: true },
  { id: 'copo', nome: 'Copo térmico', preco: 65, foto: 'copo', w: 360, h: 425, alt: 'Copo térmico azul com o escudo gravado', txt: 'Com tampa, abridor e escudo gravado.' },
  { id: 'bone', nome: 'Boné RM', preco: null, foto: 'bone', w: 300, h: 375, alt: 'Boné branco com as letras RM bordadas', txt: 'Letras RM em alto-relevo.' },
  { id: 'conjunto', nome: 'Conjunto azul-marinho', preco: null, tam: TAM, foto: 'conjunto', w: 544, h: 680, alt: 'Agasalho azul-marinho com meio zíper e escudo no peito', txt: 'Meio zíper, recortes brancos e escudo no peito. Feito pela Moype.' },
];
const MAX = 20, CHAVE = 'madruga-carrinho-v1';
const $ = (id) => document.getElementById(id);
export const reais = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const acha = (id) => PRODUTOS.find((p) => p.id === id);
const el = (tag, props = {}, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e; };

// o que vem do aparelho é conferido: só entra item que existe no catálogo
function carrega() {
  try {
    const d = JSON.parse(localStorage.getItem(CHAVE));
    return Array.isArray(d) ? d.filter((i) => { const p = acha(i?.id); return p && Number.isInteger(i.n) && i.n > 0 && i.n <= MAX && (p.tam ? p.tam.includes(i.tam) : !i.tam); }).map(({ id, tam, n }) => ({ id, tam: tam ?? null, n })) : [];
  } catch { return []; }
}
let carrinho = carrega();
const salva = () => { try { localStorage.setItem(CHAVE, JSON.stringify(carrinho)); } catch { /* sem armazenamento: vale só nesta visita */ } };

export function tamanhos(p, nome) {
  const f = el('fieldset', { className: 'tamanhos' }, el('legend', { textContent: 'Tamanho' }));
  p.tam.forEach((t) => f.append(el('label', {}, el('input', { type: 'radio', name: nome, value: t, checked: t === 'M' }), el('span', { textContent: t }))));
  return f;
}
function vitrine() {
  $('produtos').append(...PRODUTOS.map((p) => {
    const form = el('form');
    if (p.tam) form.append(tamanhos(p, `tam-${p.id}`));
    const acoes = el('div', { className: 'acoes' }, el('button', { className: 'botao', type: 'submit', textContent: 'Pôr no carrinho', ariaLabel: `Pôr no carrinho: ${p.nome}` }));
    if (p.em3d) { const b = el('button', { className: 'botao vazado', type: 'button', textContent: 'Ver em 3D' }); b.dataset.abre = p.id; acoes.append(b); }
    form.append(acoes);
    form.addEventListener('submit', (e) => { e.preventDefault(); poe(p.id, p.tam ? new FormData(form).get(`tam-${p.id}`) : null); });
    return el('article', { className: `produto ${p.id} surge` },
      el('div', { className: 'foto' }, el('img', { src: `img/${p.foto}.webp`, alt: p.alt, width: p.w, height: p.h, loading: 'lazy' })),
      el('div', { className: 'info' }, el('h3', { textContent: p.nome }), el('p', { textContent: p.txt }),
        el('p', { className: p.preco ? 'preco' : 'preco consulta', textContent: p.preco ? reais(p.preco) : 'Preço no WhatsApp' }), form));
  }));
}
let some;
export function poe(id, tam) {
  const p = acha(id), i = carrinho.find((x) => x.id === id && x.tam === tam);
  if (i) i.n = Math.min(MAX, i.n + 1); else carrinho.push({ id, tam, n: 1 });
  desenha(); $('aviso').textContent = `${p.nome}${tam ? `, tamanho ${tam},` : ''} foi para o carrinho.`;
  clearTimeout(some); some = setTimeout(() => ($('aviso').textContent = ''), 2600);
}
export const abreCarrinho = () => { if (!$('carrinho').open) $('carrinho').showModal(); };

function desenha() {
  salva();
  const total = carrinho.reduce((s, i) => s + (acha(i.id).preco ?? 0) * i.n, 0), consulta = carrinho.some((i) => acha(i.id).preco === null), qtd = carrinho.reduce((s, i) => s + i.n, 0);
  $('qtd').textContent = qtd; $('abre-carrinho').setAttribute('aria-label', `Carrinho, ${qtd} ${qtd === 1 ? 'item' : 'itens'}`);
  $('itens').replaceChildren(...(carrinho.length ? carrinho.map((i) => {
    const p = acha(i.id), nome = p.nome + (i.tam ? `, ${i.tam}` : ''), chave = `${i.id}-${i.tam ?? ''}`;
    const muda = (d) => {
      i.n = Math.min(MAX, i.n + d); if (i.n < 1) carrinho = carrinho.filter((x) => x !== i); desenha();
      ($('itens').querySelector(`[data-passo="${chave}${d}"]`) ?? $('fecha-carrinho')).focus();   // o foco continua no mesmo botão
    };
    const passo = (d, sinal, rotulo) => { const b = el('button', { type: 'button', textContent: sinal, ariaLabel: `${rotulo}: ${nome}`, onclick: () => muda(d) }); b.dataset.passo = `${chave}${d}`; return b; };
    return el('li', {}, el('img', { src: `img/${p.foto}.webp`, alt: '' }), el('div', {}, el('b', { textContent: p.nome }), el('span', { textContent: [i.tam && `Tamanho ${i.tam}`, p.preco === null ? 'A consultar' : reais(p.preco * i.n)].filter(Boolean).join(', ') })),
      el('div', { className: 'passo' }, passo(-1, '−', 'Tirar um'), el('span', { textContent: i.n }), passo(1, '+', 'Pôr mais um')));
  }) : [el('li', { className: 'vazio', textContent: 'O carrinho está vazio. Escolha algo na loja.' })]));
  $('total').textContent = total || !consulta ? reais(total) : 'A consultar';
  const entrega = document.querySelector('[name=entrega]:checked').value;
  $('obs').textContent = [consulta && total ? 'Há itens com preço a consultar.' : '', entrega === 'Retirar na sede' ? '' : 'O frete é combinado no WhatsApp.'].filter(Boolean).join(' ');
  const linhas = carrinho.map((i) => { const p = acha(i.id); return `• ${i.n}x ${p.nome}${i.tam ? ` (tam. ${i.tam})` : ''}: ${p.preco === null ? 'preço a consultar' : reais(p.preco * i.n)}`; });
  const msg = ['Oi! Quero fazer um pedido pelo site do Real Madruga:', '', ...linhas, '', `Total: ${total || !consulta ? reais(total) : 'a consultar'}${consulta && total ? ' + itens a consultar' : ''}`, `Entrega: ${entrega}`].join('\n');
  const zap = $('fechar-pedido');
  if (carrinho.length) { zap.href = `https://wa.me/${ZAP}?text=${encodeURIComponent(msg)}`; zap.removeAttribute('aria-disabled'); }
  else { zap.removeAttribute('href'); zap.setAttribute('aria-disabled', 'true'); }
}
$('abre-carrinho').addEventListener('click', abreCarrinho);
$('fecha-carrinho').addEventListener('click', () => $('carrinho').close());
$('carrinho').addEventListener('click', (e) => { if (e.target === $('carrinho')) $('carrinho').close(); });
$('entrega').addEventListener('change', desenha);
vitrine(); desenha();
