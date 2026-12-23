/* Cozinha renderizada: foto + câmera cinematográfica */
const cfg = JSON.parse(document.getElementById('lista-presentes').textContent);
const LISTA = cfg.presentes;
const PIX = cfg.pix || {};
const IW = 1599, IH = 1198; // coordenadas da foto
const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 0 });

/* polígonos de cada módulo na foto */
const AREAS = {
  'aereo-geladeira': [[75, 0], [528, 0], [528, 272], [75, 190]],
  'cristaleira': [[538, 128], [802, 205], [802, 505], [538, 522]],
  'aereo-simples': [[815, 212], [925, 248], [925, 528], [815, 530]],
  'nicho-micro': [[925, 248], [1057, 285], [1057, 527], [925, 528]],
  'aereo-coifa': [[1057, 285], [1172, 318], [1172, 470], [1057, 470]],
  'aereo-final': [[1172, 318], [1280, 346], [1280, 545], [1172, 541]],
  'balcao-pia': [[545, 800], [845, 765], [845, 1078], [545, 1165]],
  'gaveteiro': [[983, 742], [1110, 722], [1110, 958], [983, 1000]],
  'torre-forno': [[1110, 722], [1238, 705], [1238, 905], [1110, 950]],
  'balcao-estreito': [[1238, 705], [1270, 700], [1270, 890], [1238, 902]],
  'balcao-final': [[1365, 690], [1437, 675], [1437, 835], [1365, 852]],
  'tampo': [[542, 744], [845, 713], [1438, 662], [1438, 678], [845, 760], [542, 806]]
};

const raiz = document.getElementById('cozinha');
const cenaEl = raiz.querySelector('.cena');
const camEl = raiz.querySelector('.camera');
const svg = raiz.querySelector('svg.areas');
const painel = raiz.querySelector('.painel');
const dica = raiz.querySelector('.etiqueta');
const listaEl = document.getElementById('lista-modulos');

/* ---------- cotas e armazenamento ---------- */
const COTA = cfg.cota || 250;
LISTA.forEach(p => p.cotas = Math.max(1, Math.round(p.valor / COTA)));
let tomadas = {};            // id -> cotas já presenteadas
let modoDemo = false;
const LS = 'rk-presentes-demo';
const lerDemo = () => { try { return JSON.parse(localStorage.getItem(LS) || '[]'); } catch { return []; } };
async function carregar() {
  try {
    const r = await fetch('/api/presentes', { headers: { accept: 'application/json' } });
    if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) throw 0;
    tomadas = (await r.json()).tomadas || {};
  } catch {
    modoDemo = true; tomadas = {};
  }
  atualizarTudo();
}
async function salvar(reg) {
  if (!modoDemo) {
    const r = await fetch('/api/presentes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(reg) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.erro || 'Não foi possível registrar agora. Tente de novo.');
    tomadas = j.tomadas || tomadas;
    atualizarTudo(); return j;
  } else {
    const l = lerDemo(); l.push({ ...reg, data: new Date().toISOString() });
    try { localStorage.setItem(LS, JSON.stringify(l)); } catch {}
  }
  atualizarTudo();
}
const resta = p => Math.max(0, p.cotas - (tomadas[p.id] || 0));

/* ---------- progresso e lista ---------- */
const totalCotas = LISTA.reduce((s, p) => s + p.cotas, 0);
function atualizarTudo() {
  const feitas = LISTA.reduce((s, p) => s + Math.min(p.cotas, tomadas[p.id] || 0), 0);
  const pct = Math.round(feitas / totalCotas * 100);
  document.querySelector('#presentes .prog div').style.width = pct + '%';
  document.querySelector('#presentes .prog').setAttribute('aria-valuenow', pct);
  document.querySelector('#presentes .meta').textContent =
    `${feitas} de ${totalCotas} cotas presenteadas`;
  listaEl.innerHTML = '';
  LISTA.forEach(p => {
    const r = resta(p), b = document.createElement('button');
    b.type = 'button'; b.className = 'mod' + (r ? '' : ' feito');
    b.innerHTML = `<span>${p.nome}<small>${p.cotas - r} de ${p.cotas} cotas presenteadas</small></span><b>${r ? `${brl(COTA)}<small> /cota</small>` : 'Completo'}</b>`;
    b.addEventListener('click', () => { if (imersivo()) { escolher(p.id); return; } raiz.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => escolher(p.id), 450); });
    listaEl.appendChild(b);
  });
  Object.entries(polys).forEach(([id, pg]) => {
    const p = LISTA.find(q => q.id === id), f = !resta(p);
    pg.classList.toggle('feito', f); pontos[id]?.classList.toggle('feito', f);
  });
  if (atual && painel.classList.contains('on') && pn.ok.hidden) preencher(LISTA.find(q => q.id === atual));
}

/* ---------- áreas, pontos e máscara de destaque ---------- */
const NS = 'http://www.w3.org/2000/svg';
const el = (n, a, pai) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); pai && pai.appendChild(e); return e; };
svg.setAttribute('viewBox', `0 0 ${IW} ${IH}`);
const defs = el('defs', {}, svg);
const mask = el('mask', { id: 'furo' }, defs);
el('rect', { x: 0, y: 0, width: IW, height: IH, fill: '#fff' }, mask);
const furo = el('polygon', { points: '', fill: '#000' }, mask);
el('filter', { id: 'suave' }, defs).appendChild(el('feGaussianBlur', { stdDeviation: 6 }));
furo.setAttribute('filter', 'url(#suave)');
const sombra = el('rect', { class: 'sombra', x: -50, y: -50, width: IW + 100, height: IH + 100, mask: 'url(#furo)' }, svg);
const polys = {}, centros = {}, caixas = {}, pontos = {};
Object.entries(AREAS).forEach(([id, pts]) => {
  const p = LISTA.find(q => q.id === id); if (!p) return;
  const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
  caixas[id] = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  centros[id] = [caixas[id].x + caixas[id].w / 2, caixas[id].y + caixas[id].h / 2];
  const pg = el('polygon', { points: pts.map(q => q.join(',')).join(' '), class: 'area', tabindex: -1 }, svg);
  pg.dataset.id = id; polys[id] = pg;
  const g = el('g', { class: 'pt', transform: `translate(${centros[id][0]} ${id === 'tampo' ? 700 : centros[id][1]})` }, svg);
  g.dataset.id = id; pontos[id] = g;
  const esc = el('g', { class: 'esc' }, g);
  el('circle', { r: 75, class: 'toque' }, esc); el('circle', { r: 26, class: 'anel' }, esc); el('circle', { r: 11, class: 'miolo' }, esc);
});

/* ---------- painel ---------- */
const $ = q => painel.querySelector(q);
const pn = {
  nome: $('h3'), desc: $('.desc'), valor: $('.valor'), total: $('.total'), cotas: $('.cotas'), resta: $('.resta'),
  form: $('.form'), out: $('.step output'), menos: $('.menos'), mais: $('.mais'), erro: $('.erro'), confirmar: $('.confirmar'),
  ok: $('.ok'), obrigado: $('.obrigado'), pagar: $('.pagar'), pix: $('.pix'), nota: $('.nota'), voltar: $('.voltar'), demo: $('.aviso-demo')
};
let qtd = 1;
function preencher(p) {
  const r = resta(p);
  pn.nome.textContent = p.nome; pn.desc.textContent = p.descricao;
  pn.valor.innerHTML = `${brl(COTA)}<small>por cota</small>`;
  pn.total.textContent = `Valor total do módulo: ${brl(p.valor)} (${p.cotas} ${p.cotas > 1 ? 'cotas' : 'cota'})`;
  pn.cotas.innerHTML = Array.from({ length: p.cotas }, (_, i) => `<i class="${i < p.cotas - r ? 'tomada' : ''}"></i>`).join('');
  pn.resta.textContent = r ? (r === p.cotas ? 'Nenhuma cota presenteada ainda' : r === 1 ? 'Resta 1 cota' : `Restam ${r} cotas`) : 'Este módulo já foi completado. Obrigado! Escolha outro para nos ajudar.';
  pn.form.hidden = !r;
  qtd = Math.min(Math.max(1, qtd), Math.max(1, r)); mostrarQtd(r);
  pn.demo.hidden = !modoDemo;
}
function mostrarQtd(r) {
  pn.out.textContent = qtd; pn.menos.disabled = qtd <= 1; pn.mais.disabled = qtd >= r;
  pn.confirmar.textContent = `Confirmar ${qtd} ${qtd > 1 ? 'cotas' : 'cota'} · ${brl(qtd * COTA)}`;
}
pn.menos.addEventListener('click', () => { qtd--; mostrarQtd(resta(LISTA.find(q => q.id === atual))); });
pn.mais.addEventListener('click', () => { qtd++; mostrarQtd(resta(LISTA.find(q => q.id === atual))); });
pn.form.addEventListener('submit', async e => {
  e.preventDefault();
  const p = LISTA.find(q => q.id === atual); if (!p) return;
  const nome = pn.form.nome.value.trim(), recado = pn.form.recado.value.trim();
  if (nome.length < 2) { pn.erro.textContent = 'Escreva seu nome para registrarmos o presente.'; pn.erro.hidden = false; pn.form.nome.focus(); return; }
  const n = qtd;
  pn.erro.hidden = true; pn.confirmar.disabled = true; pn.confirmar.textContent = 'Registrando…';
  try {
    const resp = await salvar({ modulo: p.id, moduloNome: p.nome, cotas: n, valor: n * COTA, nome, recado });
    const cotasTxt = `${n} ${n > 1 ? 'cotas' : 'cota'}`, link = resp?.link || p.link || cfg.linkCota;
    pn.form.hidden = true; pn.ok.hidden = false;
    pn.obrigado.textContent = `Obrigado, ${nome.split(' ')[0]}! Agora é só concluir o pagamento ${n > 1 ? 'das suas' : 'da sua'} ${cotasTxt} no módulo ${p.nome}. Elas aparecem na cozinha assim que o pagamento for confirmado.`;
    if (link) { pn.pagar.hidden = false; pn.pagar.href = link; pn.pagar.target = resp?.link ? '_self' : '_blank'; pn.pagar.removeAttribute('aria-disabled'); pn.pagar.textContent = 'Ir para o pagamento'; }
    else { pn.pagar.hidden = false; pn.pagar.removeAttribute('href'); pn.pagar.setAttribute('aria-disabled', 'true'); pn.pagar.textContent = 'Link de pagamento em breve'; }
    pn.pix.hidden = !PIX.chave;
    pn.nota.textContent = (resp?.link ? 'O valor das suas cotas já vem preenchido. Pague com Pix ou cartão e você volta para cá. ' : (!p.link && cfg.linkCota && n > 1 ? `No pagamento, escolha a quantidade ${n}. ` : '')) +
      (PIX.chave ? `Ou faça um Pix para ${PIX.chave}${PIX.nome ? ' (' + PIX.nome + ')' : ''}.` : '');
    pn.form.reset();
  } catch (err) { pn.erro.textContent = err.message || 'Não foi possível registrar agora.'; pn.erro.hidden = false; }
  pn.confirmar.disabled = false; mostrarQtd(resta(p));
});
function abrirPainel(p) {
  qtd = 1; pn.ok.hidden = true; pn.erro.hidden = true; preencher(p);
  painel.hidden = false; requestAnimationFrame(() => painel.classList.add('on'));
  setTimeout(() => painel.focus({ preventScroll: true }), 500);
}
function fecharPainel() { painel.classList.remove('on'); setTimeout(() => { if (!painel.classList.contains('on')) painel.hidden = true; }, 450); }
pn.pix.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(PIX.chave); pn.pix.textContent = 'Chave Pix copiada'; }
  catch { pn.pix.textContent = PIX.chave; }
  setTimeout(() => pn.pix.textContent = 'Copiar chave Pix', 2500);
});

/* ---------- câmera ---------- */
let W = 1, H = 1, atual = null, hover = null;
const v = { s: 1, x: 0, y: 0, r: 0 };        // estado aplicado
let anim = null, t0Pan = performance.now();
const imersivo = () => matchMedia('(max-width: 760px), (max-aspect-ratio: 4/5), (max-height: 520px) and (pointer: coarse)').matches;
const movel = () => W / H < 1 && !raiz.classList.contains('cheio');
const cheioAtivo = () => raiz.classList.contains('cheio');
const sMin = () => Math.max(W / IW, H / IH);
let pan = { x: 0, y: 0 }; // arrasto com o dedo na tela cheia
const prende = (x, y, s) => ({
  x: IW * s <= W ? (W - IW * s) / 2 : Math.min(0, Math.max(W - IW * s, x)),
  y: IH * s <= H ? (H - IH * s) / 2 : Math.min(0, Math.max(H - IH * s, y))
});
function geral() {
  const s = sMin();
  const p = prende((W - IW * s) / 2 + pan.x, (H - IH * s) / 2 + pan.y, s);
  return { s, x: p.x, y: p.y, r: 0 };
}
function foco(id) {
  const b = caixas[id], cheio = raiz.classList.contains('cheio'), ehMovel = W / H < 1 && !cheio;
  const visW = ehMovel || cheio ? W : W - Math.min(380, W * .42) - 24;
  const visH = ehMovel ? H * .5 : H;
  const pad = id === 'tampo' ? 1.08 : id === 'balcao-estreito' ? 4 : 1.7;
  let s = Math.min(visW / (b.w * pad), visH / (b.h * pad));
  s = Math.max(Math.max(W / IW, H / IH), Math.min(s, 3.2));
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const p = prende(visW / 2 - cx * s, visH / 2 - cy * s, s);
  return { s, x: p.x, y: p.y, r: 0 };
}
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeSaida = t => 1 - Math.pow(1 - t, 4);
function irPara(dest, dur, tipo) { anim = { de: { ...v }, para: dest, t0: performance.now(), dur, tipo, dir: Math.sign((dest.x - v.x) || 1) }; }
function aplicar(blur = 0) {
  camEl.style.transform = `translate3d(${v.x}px,${v.y}px,0) scale(${v.s}) rotateY(${v.r}deg)`;
  camEl.style.filter = blur > .05 ? `blur(${blur.toFixed(2)}px)` : '';
}
function quadro(now) {
  requestAnimationFrame(quadro);
  let blur = 0;
  if (anim) {
    const k = Math.min(1, (now - anim.t0) / anim.dur);
    const e = anim.tipo === 'volta' ? easeSaida(k) : ease(k);
    const para = anim.tipo === 'volta' ? geral(now - t0Pan) : anim.para;
    // zoom em escala logarítmica (movimento de câmera natural)
    v.s = Math.exp(Math.log(anim.de.s) + (Math.log(para.s) - Math.log(anim.de.s)) * e);
    // mantém o ponto focal deslizando em linha reta
    const f = (a, b) => a + (b - a) * e;
    const cxA = (W / 2 - anim.de.x) / anim.de.s, cyA = (H / 2 - anim.de.y) / anim.de.s;
    const cxB = (W / 2 - para.x) / para.s, cyB = (H / 2 - para.y) / para.s;
    const cx = f(cxA, cxB), cy = f(cyA, cyB);
    v.x = W / 2 - cx * v.s; v.y = H / 2 - cy * v.s;
    const arco = Math.sin(Math.PI * k);
    if (anim.tipo === 'volta') { v.s *= 1 + arco * .035; blur = arco * 1.6; v.r = -anim.dir * arco * 2.2; }
    else { blur = arco * 1.1; v.r = anim.dir * arco * 2.5; }
    // não deixa a borda da foto aparecer
    v.s = Math.max(v.s, sMin());
    const p = prende(v.x, v.y, v.s); v.x = p.x; v.y = p.y;
    if (k >= 1) { anim = null; v.r = 0; if (tipoFim) tipoFim(); }
  } else if (!atual) {
    Object.assign(v, geral());
  }
  aplicar(blur);
}
let tipoFim = null;

async function telaCheia() {
  // tela cheia em pé (sem forçar rotação); quem quiser deita o celular com a rotação automática
  try { if (raiz.requestFullscreen && !document.fullscreenElement) await Promise.race([raiz.requestFullscreen({ navigationUI: 'hide' }), new Promise((_, n) => setTimeout(n, 1500))]); } catch {}
}
/* ---------- tutorial ---------- */
const tut = raiz.querySelector('.tutorial');
const jaViu = () => { try { return localStorage.getItem('rk-tutorial') === '1'; } catch { return false; } };
function mostrarTutorial() { if (!tut) return; tut.hidden = false; requestAnimationFrame(() => tut.classList.add('on')); tut.querySelector('.comecar')?.focus({ preventScroll: true }); }
function fecharTutorial() { if (!tut) return; tut.classList.remove('on'); setTimeout(() => tut.hidden = true, 300); try { localStorage.setItem('rk-tutorial', '1'); } catch {} }
tut?.querySelector('.comecar')?.addEventListener('click', e => { e.stopPropagation(); fecharTutorial(); });
tut?.addEventListener('click', e => e.stopPropagation());
raiz.querySelector('.ajuda')?.addEventListener('click', e => { e.stopPropagation(); mostrarTutorial(); });
function sairTelaCheia() {
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch {}
  raiz.classList.remove('pedir-giro');
}
// histórico: tela cheia = 1 passo, módulo aberto = mais 1 (o voltar do celular desfaz um de cada vez)
let passos = 0;
const empurra = tipo => { try { history.pushState({ cozinha: tipo }, ''); passos++; } catch {} };
function medir() { W = cenaEl.clientWidth; H = cenaEl.clientHeight; camEl.style.width = IW + 'px'; camEl.style.height = IH + 'px'; ajustaPontos(); }
const lugar = document.createElement('div'); lugar.className = 'cozinha-lugar'; raiz.before(lugar);
function entrarCheio(forcar = false, auto = false) {
  if (cheioAtivo() || (!forcar && !imersivo())) return false;
  const r = raiz.getBoundingClientRect();
  lugar.style.height = r.height + 'px'; // segura o espaço na página
  raiz.classList.add('cheio'); document.documentElement.classList.add('trava-rolagem');
  // o cartão cresce até ocupar a tela, como parte do site
  try {
    raiz.animate([
      { clipPath: `inset(${Math.max(0, r.top)}px ${Math.max(0, innerWidth - r.right)}px ${Math.max(0, innerHeight - r.bottom)}px ${Math.max(0, r.left)}px round 18px)` },
      { clipPath: 'inset(0px 0px 0px 0px round 0px)' }
    ], { duration: 650, easing: 'cubic-bezier(.4,0,.2,1)' });
  } catch {}
  pan = { x: 0, y: 0 }; if (!auto) telaCheia(); empurra('geral'); medir();
  if (!jaViu()) setTimeout(mostrarTutorial, 250);
  Object.assign(v, geral());
  return true;
}
function fecharCheioAgora() {
  if (!cheioAtivo()) return;
  if (atual) { polys[atual].classList.remove('sel'); atual = null; raiz.classList.remove('focado'); fecharPainel(); }
  sairTelaCheia();
  raiz.classList.remove('cheio'); document.documentElement.classList.remove('trava-rolagem');
  lugar.style.height = '0px';
  try { raiz.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 }); } catch {}
  pan = { x: 0, y: 0 }; medir(); anim = null; Object.assign(v, geral());
}
function fecharCheio() { if (passos > 0) history.go(-passos); else fecharCheioAgora(); }
addEventListener('popstate', () => {
  if (passos > 0) passos--;
  if (atual && cheioAtivo() && passos >= 1) voltarAgora();
  else if (cheioAtivo()) { passos = 0; fecharCheioAgora(); }
});
raiz.querySelector('.abrir-cheio')?.addEventListener('click', e => { e.stopPropagation(); entrarCheio(true); });
raiz.querySelector('.fechar-cheio')?.addEventListener('click', e => { e.stopPropagation(); fecharCheio(); });

function escolher(id) {
  const p = LISTA.find(x => x.id === id); if (!p || !caixas[id]) { p && abrirPainel(p); return; }
  if (atual) polys[atual].classList.remove('sel');
  entrarCheio();
  if (cheioAtivo() && !atual) empurra('modulo');
  atual = id; tipoFim = null;
  raiz.classList.add('focado'); destacar(null);
  furo.setAttribute('points', polys[id].getAttribute('points'));
  polys[id].classList.add('sel');
  requestAnimationFrame(() => { medir(); irPara(foco(id), 1500, 'ida'); });
  abrirPainel(p);
}
function voltarAgora() {
  if (!atual) return;
  polys[atual].classList.remove('sel'); atual = null;
  raiz.classList.remove('focado'); fecharPainel();
  t0Pan = performance.now();
  requestAnimationFrame(() => { medir(); irPara(geral(), 1500, 'volta'); });
}
function voltar() { if (cheioAtivo() && passos >= 2) history.back(); else voltarAgora(); }
pn.voltar.addEventListener('click', voltar);
raiz.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (atual) voltar(); else if (cheioAtivo()) fecharCheio(); });

/* ---------- interação ---------- */
function destacar(id) {
  if (hover === id) return;
  if (hover) polys[hover].classList.remove('hover');
  hover = id; if (id) polys[id].classList.add('hover');
  cenaEl.style.cursor = id ? 'pointer' : '';
  if (!id) dica.classList.remove('on');
}
const alvoId = e => e.target.closest?.('[data-id]')?.dataset.id || null;
cenaEl.addEventListener('pointermove', e => {
  if (atual || e.pointerType === 'touch') return;
  const id = alvoId(e); destacar(id);
  if (id) {
    const p = LISTA.find(q => q.id === id), r = cenaEl.getBoundingClientRect();
    dica.innerHTML = `<b>${p.nome}</b><span>${resta(p) ? `${p.cotas} ${p.cotas > 1 ? 'cotas' : 'cota'} de ${brl(COTA)} · total ${brl(p.valor)}` : 'Completo'}</span>`;
    let x = e.clientX - r.left + 16, y = e.clientY - r.top + 14;
    if (x > W - 230) x -= 250;
    dica.style.transform = `translate(${x}px,${y}px)`; dica.classList.add('on');
  }
});
cenaEl.addEventListener('pointerleave', () => destacar(null));
let arrasto = null, arrastou = false;
cenaEl.addEventListener('pointerdown', e => {
  if (cheioAtivo() && !document.fullscreenElement && imersivo()) telaCheia();
  if (!cheioAtivo() || atual || e.target.closest('button')) return;
  const g = geral(); arrasto = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, s: g.s }; arrastou = false;
});
addEventListener('pointermove', e => {
  if (!arrasto) return;
  const dx = e.clientX - arrasto.x, dy = e.clientY - arrasto.y;
  if (!arrastou && Math.hypot(dx, dy) < 8) return;
  arrastou = true; raiz.classList.add('arrastou');
  // limita o arrasto às bordas da foto
  const s = arrasto.s, mx = Math.max(0, (IW * s - W) / 2), my = Math.max(0, (IH * s - H) / 2);
  pan.x = Math.max(-mx, Math.min(mx, arrasto.px + dx)); pan.y = Math.max(-my, Math.min(my, arrasto.py + dy));
}, { passive: true });
addEventListener('pointerup', () => { arrasto = null; setTimeout(() => arrastou = false, 0); });
cenaEl.addEventListener('click', e => {
  if (arrastou) return;
  if (e.target.closest('.painel')) return;
  const id = alvoId(e);
  if (atual) { if (id && id !== atual) escolher(id); else if (!id) voltar(); return; }
  if (id) escolher(id);
  else if (imersivo() && !cheioAtivo()) entrarCheio(); // toque na cena abre tudo em tela cheia
});

/* ---------- tamanho ---------- */
function ajustaPontos() { const k = Math.min(2.6, Math.max(1, .55 / sMin())); Object.values(pontos).forEach(g => g.querySelector('.esc')?.setAttribute('transform', `scale(${k})`)); }
const redim = () => {
  W = cenaEl.clientWidth; H = cenaEl.clientHeight;
  ajustaPontos();
  camEl.style.width = IW + 'px'; camEl.style.height = IH + 'px';
  if (!anim) Object.assign(v, atual ? foco(atual) : geral(performance.now() - t0Pan));
  aplicar();
};
new ResizeObserver(redim).observe(cenaEl); redim();
requestAnimationFrame(quadro);
carregar();

/* ---------- volta do pagamento ---------- */
(async () => {
  const q = new URLSearchParams(location.search);
  if (q.get('presente') !== 'ok' || !q.get('order_nsu')) return;
  const aviso = document.createElement('div'); aviso.className = 'aviso-pago'; aviso.setAttribute('role', 'status');
  aviso.innerHTML = '<b>Conferindo seu pagamento…</b>'; document.body.appendChild(aviso);
  requestAnimationFrame(() => aviso.classList.add('on'));
  let txt = 'Recebemos seu retorno. Se o pagamento foi concluído, ele aparece para nós em instantes. Obrigado!';
  try {
    const r = await fetch('/api/confirmar', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ order_nsu: q.get('order_nsu'), transaction_nsu: q.get('transaction_nsu'), slug: q.get('slug') }) });
    const j = await r.json();
    const esc = t => String(t ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    if (j.pago) txt = `<b>Pagamento confirmado!</b> Obrigado, ${esc(String(j.nome).split(' ')[0])}! Suas ${j.cotas > 1 ? j.cotas + ' cotas' : 'cota'} no módulo ${esc(j.modulo)} já ${j.cotas > 1 ? 'estão' : 'está'} na nossa cozinha. 💚`;
  } catch {}
  aviso.innerHTML = txt + '<button type="button" aria-label="Fechar">×</button>';
  aviso.querySelector('button').onclick = () => aviso.remove();
  history.replaceState(null, '', location.pathname + '#presentes');
  carregar();
})();

/* ---------- entra sozinho ao rolar até a cozinha (celular) ---------- */
{
  let armado = true;
  new IntersectionObserver(([en]) => {
    if (en.intersectionRatio === 0) { armado = true; return; }
    if (!armado || cheioAtivo() || !imersivo()) return;
    if (document.body.classList.contains('travado') || document.getElementById('env')) return; // envelope ainda aberto
    if (en.intersectionRatio >= .98) { armado = false; entrarCheio(false, true); }
  }, { threshold: [0, .5, .98, 1] }).observe(raiz);
}
