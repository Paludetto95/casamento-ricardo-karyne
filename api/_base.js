// Módulos e cotas (mantenha igual à lista do index.html)
export const COTA = 250;
export const MODULOS = {
  'aereo-geladeira': 3, 'cristaleira': 5, 'aereo-simples': 2, 'nicho-micro': 3,
  'aereo-coifa': 3, 'aereo-final': 3, 'balcao-pia': 4, 'gaveteiro': 4,
  'torre-forno': 4, 'balcao-estreito': 1, 'balcao-final': 2, 'tampo': 6
};

// Banco: Upstash Redis (Vercel > Storage > Upstash for Redis). Variáveis criadas pela integração.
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
  const l = await redis('LRANGE', 'presentes', 0, -1);
  return (l || []).map(x => JSON.parse(x)).reverse();
}
export function contar(lista) {
  const t = {};
  lista.forEach(x => { t[x.modulo] = (t[x.modulo] || 0) + x.cotas; });
  return t;
}
