import { confirmar } from './_base.js';
// aviso da InfinitePay; só vale depois de conferir com payment_check
export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') return res.status(405).json({ ok: false });
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    if (!/^[0-9a-f-]{36}$/.test(String(b.order_nsu))) return res.status(200).json({ ok: true });
    await confirmar({ order_nsu: b.order_nsu, transaction_nsu: b.transaction_nsu, slug: b.invoice_slug || b.slug });
  } catch {}
  res.status(200).json({ ok: true });
}
