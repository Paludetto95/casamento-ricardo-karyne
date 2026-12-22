import { COTA, MODULOS, HANDLE, todos, contar, salvarReg, comTrava, gravar } from './_base.js';
import crypto from 'node:crypto';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') return res.status(200).json({ tomadas: contar(await todos()), pagamento: !!HANDLE });
    if (req.method !== 'POST') return res.status(405).json({ erro: 'Método não permitido' });

    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const modulo = String(b.modulo || '');
    const cotas = Math.floor(Number(b.cotas));
    const nome = String(b.nome || '').trim().slice(0, 80);
    const recado = String(b.recado || '').trim().slice(0, 300);
    if (!MODULOS[modulo]) return res.status(400).json({ erro: 'Módulo inválido' });
    if (!(cotas >= 1)) return res.status(400).json({ erro: 'Quantidade inválida' });
    if (nome.length < 2) return res.status(400).json({ erro: 'Escreva seu nome' });

    let reg, t, cheio = null;
    try {
      await comTrava(async lista => {
        t = contar(lista);
        const resta = MODULOS[modulo] - (t[modulo] || 0);
        if (cotas > resta) { cheio = resta; return; }
        reg = { id: crypto.randomUUID(), modulo, moduloNome: String(b.moduloNome || modulo).slice(0, 80), cotas, valor: cotas * COTA, nome, recado, status: 'pendente', data: new Date().toISOString() };
        lista.push(reg); await gravar(lista);
        t[modulo] = (t[modulo] || 0) + cotas;
      });
    } catch (e) { if (e.message === 'ocupado') return res.status(409).json({ erro: 'Muita gente presenteando agora, tente de novo em instantes.' }); throw e; }
    if (cheio !== null) return res.status(409).json({ erro: cheio ? `Agora restam só ${cheio} cota(s) neste módulo.` : 'Este módulo acabou de ser completado.', tomadas: t });

    // link de pagamento com o valor exato (InfinitePay Checkout)
    let link = '';
    if (HANDLE) {
      const origem = `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
      const chave = process.env.INFINITEPAY_API_KEY; // opcional: permite repassar as taxas do parcelamento
      const r = await fetch('https://api.checkout.infinitepay.io/links', {
        method: 'POST', headers: { 'content-type': 'application/json', ...(chave ? { 'X-Api-Key': chave } : {}) },
        body: JSON.stringify({
          handle: HANDLE, order_nsu: reg.id,
          items: [{ quantity: cotas, price: COTA * 100, description: `Presente de casamento - cota ${reg.moduloNome}` }],
          redirect_url: `${origem}/?presente=ok`, webhook_url: `${origem}/api/webhook`,
          customer: { name: nome },
          ...(chave ? { options: { assured_installments: 0 } } : {}) // 0 = convidado paga as taxas de parcelamento
        })
      });
      const j = await r.json().catch(() => ({}));
      link = j.url || j.link || j.checkout_url || '';
      if (link) { reg.link = link; await salvarReg(reg); }
    }
    return res.status(200).json({ ok: true, tomadas: t, link });
  } catch (e) {
    return res.status(500).json({ erro: 'Não foi possível registrar agora. Tente de novo.' });
  }
}
