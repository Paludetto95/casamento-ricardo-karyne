// Módulos e cotas (mantenha igual à lista do index.html)
export const COTA = 250;
export const MODULOS = {
  'aereo-geladeira': 3, 'cristaleira': 5, 'aereo-simples': 2, 'nicho-micro': 3,
  'aereo-coifa': 3, 'aereo-final': 3, 'balcao-pia': 4, 'gaveteiro': 4,
  'torre-forno': 4, 'balcao-estreito': 1, 'balcao-final': 2, 'tampo': 6
};
// nomes definidos no servidor (o navegador não escolhe o texto que vai para o pagamento)
export const NOMES = {
  'aereo-geladeira': 'Armário sobre a geladeira', 'cristaleira': 'Cristaleira', 'aereo-simples': 'Aéreo de uma porta',
  'nicho-micro': 'Nicho do micro-ondas', 'aereo-coifa': 'Aéreo da coifa', 'aereo-final': 'Aéreo de duas portas',
  'balcao-pia': 'Balcão da pia', 'gaveteiro': 'Gaveteiro', 'torre-forno': 'Torre do forno',
  'balcao-estreito': 'Balcão estreito', 'balcao-final': 'Balcão do canto', 'tampo': 'Tampo de madeira'
};
// limpa texto livre: sem caracteres de controle, sem < >, tamanho máximo
export const limpa = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
// comparação de senha em tempo constante
import crypto from 'node:crypto';
export function senhaOk(dada) {
  const certa = process.env.ADMIN_SENHA || '';
  if (!certa || typeof dada !== 'string') return false;
  const a = crypto.createHash('sha256').update(dada).digest(), b = crypto.createHash('sha256').update(certa).digest();
  return crypto.timingSafeEqual(a, b);
}
export const ipDe = req => String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim();
export const hashIp = ip => crypto.createHash('sha256').update('rk-' + ip).digest('hex').slice(0, 16);
export const HANDLE = process.env.INFINITEPAY_HANDLE || '';
const RESERVA_MIN = 30; // cotas pendentes ficam reservadas por 30 min

// Banco: Vercel Blob privado (um arquivo JSON com todos os presentes)
import { put, get, del } from '@vercel/blob';
const ARQ = 'presentes/dados.json', TRAVA = 'presentes/trava.json';
const opc = { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true };
async function lerJson(caminho) {
  try {
    const r = await get(caminho, { access: 'private', useCache: false });
    if (!r || !r.stream) return null;
    return JSON.parse(await new Response(r.stream).text());
  } catch (e) { if (/not.?found/i.test(String(e?.name) + String(e?.message))) return null; throw e; }
}
export async function todos() { return (await lerJson(ARQ)) || []; }
async function gravar(lista) { await put(ARQ, JSON.stringify(lista), opc); }
// trava simples para duas pessoas não gravarem ao mesmo tempo
export async function comTrava(fn) {
  for (let i = 0; i < 12; i++) {
    try { await put(TRAVA, JSON.stringify({ em: Date.now() }), { ...opc, allowOverwrite: false }); break; }
    catch (e) {
      const t = await lerJson(TRAVA).catch(() => null);
      if (t && Date.now() - t.em > 15000) { await del(TRAVA).catch(() => {}); continue; }
      if (i === 11) throw new Error('ocupado');
      await new Promise(r => setTimeout(r, 400));
    }
  }
  try { const lista = await todos(); const out = await fn(lista); return out; }
  finally { await del(TRAVA).catch(() => {}); }
}
export { gravar };
export async function salvarReg(reg) { return comTrava(async lista => { const i = lista.findIndex(x => x.id === reg.id); if (i >= 0) lista[i] = reg; else lista.push(reg); await gravar(lista); }); }
export async function lerReg(id) { return (await todos()).find(x => x.id === id) || null; }
// conta cotas pagas + pendentes ainda dentro da reserva
export function contar(lista) {
  const t = {}, agora = Date.now();
  lista.forEach(x => {
    const vale = x.status === 'pago' || (x.status !== 'cancelado' && agora - Date.parse(x.data) < RESERVA_MIN * 60000);
    if (vale) t[x.modulo] = (t[x.modulo] || 0) + x.cotas;
  });
  return t;
}
// confere direto com a InfinitePay (o webhook não é assinado)
export async function confirmar({ order_nsu, transaction_nsu, slug }) {
  if (!order_nsu || !transaction_nsu || !slug || !HANDLE) return null;
  const reg = await lerReg(String(order_nsu));
  if (!reg) return null;
  if (reg.status === 'pago') return reg;
  if (!/^[\w-]{6,80}$/.test(String(transaction_nsu)) || !/^[\w-]{3,80}$/.test(String(slug))) return reg;
  const r = await fetch('https://api.checkout.infinitepay.io/payment_check', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ handle: HANDLE, order_nsu: reg.id, transaction_nsu: String(transaction_nsu), slug: String(slug) })
  });
  const j = await r.json().catch(() => ({}));
  const pago = Number(j.paid_amount ?? j.amount ?? 0);
  if (j.paid === true && pago >= reg.valor * 100) {
    Object.assign(reg, { status: 'pago', pagoEm: new Date().toISOString(), forma: j.capture_method || '', valorPago: (j.paid_amount ?? j.amount ?? reg.valor * 100) / 100, transacao: String(transaction_nsu) });
    await salvarReg(reg);
  }
  return reg;
}
