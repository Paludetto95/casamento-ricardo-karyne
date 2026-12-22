import { confirmar } from './_base.js';
// aviso da InfinitePay; só vale depois de conferir com payment_check
export default async function handler(req, res) {
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    await confirmar({ order_nsu: b.order_nsu, transaction_nsu: b.transaction_nsu, slug: b.invoice_slug || b.slug });
  } catch {}
  res.status(200).json({ ok: true });
}
