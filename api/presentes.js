import { COTA, MODULOS, NOMES, HANDLE, todos, contar, salvarReg, comTrava, gravar, limpa, ipDe, hashIp } from './_base.js';
import crypto from 'node:crypto';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') return res.status(200).json({ tomadas: contar(await todos()), pagamento: !!HANDLE });
    if (req.method !== 'POST') return res.status(405).json({ erro: 'Método não permitido' });

    // só aceita pedidos vindos do próprio site
    const origem = req.headers.origin || '';
    if (origem && !/^https:\/\/casamento-ricardo-karyne[\w-]*\.vercel\.app$/.test(origem)) return res.status(403).json({ erro: 'Origem não permitida' });
    let b;
    try { b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}); } catch { return res.status(400).json({ erro: 'Pedido inválido' }); }
    if (typeof b !== 'object' || Array.isArray(b) || b === null) return res.status(400).json({ erro: 'Pedido inválido' });
    const modulo = String(b.modulo || '');
    const cotas = Number(b.cotas);
    const nome = limpa(b.nome, 80);
    const recado = limpa(b.recado, 300);
    if (!Object.prototype.hasOwnProperty.call(MODULOS, modulo)) return res.status(400).json({ erro: 'Módulo inválido' });
    if (!Number.isInteger(cotas) || cotas < 1 || cotas > MODULOS[modulo]) return res.status(400).json({ erro: 'Quantidade inválida' });
    if (nome.length < 2) return res.status(400).json({ erro: 'Escreva seu nome' });
    const ip = hashIp(ipDe(req));

    let reg, t, cheio = null;
    try {
      await comTrava(async lista => {
        t = contar(lista);
        // anti-abuso: no máximo 6 pedidos sem pagamento por conexão a cada 30 min
        const recentes = lista.filter(x => x.ip === ip && x.status === 'pendente' && Date.now() - Date.parse(x.data) < 30 * 60000).length;
        if (recentes >= 6) { cheio = -1; return; }
        const resta = MODULOS[modulo] - (t[modulo] || 0);
        if (cotas > resta) { cheio = resta; return; }
        reg = { id: crypto.randomUUID(), modulo, moduloNome: NOMES[modulo], cotas, ip, valor: cotas * COTA, nome, recado, status: 'pendente', data: new Date().toISOString() };
        lista.push(reg); await gravar(lista);
        t[modulo] = (t[modulo] || 0) + cotas;
      });
    } catch (e) { if (e.message === 'ocupado') return res.status(409).json({ erro: 'Muita gente presenteando agora, tente de novo em instantes.' }); throw e; }
    if (cheio === -1) return res.status(429).json({ erro: 'Muitos pedidos sem pagamento em pouco tempo. Conclua um pagamento ou tente de novo mais tarde.' });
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
