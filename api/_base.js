// Módulos e cotas (mantenha igual à lista do index.html)
export const COTA = 250;
export const MODULOS = {
  'aereo-geladeira': 3, 'cristaleira': 5, 'aereo-simples': 2, 'nicho-micro': 3,
  'aereo-coifa': 3, 'aereo-final': 3, 'balcao-pia': 4, 'gaveteiro': 4,
  'torre-forno': 4, 'balcao-estreito': 1, 'balcao-final': 2, 'tampo': 6
};
export const HANDLE = process.env.INFINITEPAY_HANDLE || '';
const RESERVA_MIN = 30; // cotas pendentes ficam reservadas por 30 min

// Banco: Upstash Redis (Vercel > Storage > Upstash for Redis)
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
export async function redis(...cmd) {
  if (!URL_ || !TOKEN) throw new Error('Banco de dados não configurado');
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}
export async function todos() {
  const ids = await redis('LRANGE', 'presentes:ids', 0, -1);
  if (!ids || !ids.length) return [];
  const vals = await redis('MGET', ...ids.map(i => 'presente:' + i));
  return vals.filter(Boolean).map(x => JSON.parse(x));
}
export const salvarReg = reg => redis('SET', 'presente:' + reg.id, JSON.stringify(reg));
export async function lerReg(id) { const v = await redis('GET', 'presente:' + id); return v ? JSON.parse(v) : null; }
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
  const r = await fetch('https://api.checkout.infinitepay.io/payment_check', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ handle: HANDLE, order_nsu: reg.id, transaction_nsu: String(transaction_nsu), slug: String(slug) })
  });
  const j = await r.json().catch(() => ({}));
  if (j.paid === true) {
    Object.assign(reg, { status: 'pago', pagoEm: new Date().toISOString(), forma: j.capture_method || '', valorPago: (j.paid_amount ?? j.amount ?? reg.valor * 100) / 100, transacao: String(transaction_nsu) });
    await salvarReg(reg);
  }
  return reg;
}
