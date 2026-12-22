import { confirmar } from './_base.js';
// chamado quando o convidado volta do pagamento
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method !== 'POST') return res.status(405).json({ pago: false });
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    if (!/^[0-9a-f-]{36}$/.test(String(b.order_nsu))) return res.status(400).json({ pago: false });
    const reg = await confirmar({ order_nsu: b.order_nsu, transaction_nsu: b.transaction_nsu, slug: b.slug });
    if (!reg) return res.status(404).json({ pago: false });
    return res.status(200).json({ pago: reg.status === 'pago', nome: reg.nome, cotas: reg.cotas, modulo: reg.moduloNome });
  } catch { return res.status(500).json({ pago: false }); }
}
