import { COTA, MODULOS, redis, todos, contar } from './_base.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') return res.status(200).json({ tomadas: contar(await todos()) });
    if (req.method !== 'POST') return res.status(405).json({ erro: 'Método não permitido' });

    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const modulo = String(b.modulo || '');
    const cotas = Math.floor(Number(b.cotas));
    const nome = String(b.nome || '').trim().slice(0, 80);
    const recado = String(b.recado || '').trim().slice(0, 300);
    if (!MODULOS[modulo]) return res.status(400).json({ erro: 'Módulo inválido' });
    if (!(cotas >= 1)) return res.status(400).json({ erro: 'Quantidade inválida' });
    if (nome.length < 2) return res.status(400).json({ erro: 'Escreva seu nome' });

    // trava simples para não vender a mesma cota duas vezes ao mesmo tempo
    const trava = await redis('SET', 'trava', '1', 'NX', 'EX', 5);
    if (!trava) return res.status(409).json({ erro: 'Muita gente presenteando agora, tente de novo em instantes.' });
    try {
      const t = contar(await todos());
      const resta = MODULOS[modulo] - (t[modulo] || 0);
      if (cotas > resta) return res.status(409).json({ erro: resta ? `Agora restam só ${resta} cota(s) neste módulo.` : 'Este módulo acabou de ser completado.', tomadas: t });
      const reg = { modulo, moduloNome: String(b.moduloNome || modulo).slice(0, 80), cotas, valor: cotas * COTA, nome, recado, data: new Date().toISOString() };
      await redis('LPUSH', 'presentes', JSON.stringify(reg));
      t[modulo] = (t[modulo] || 0) + cotas;
      return res.status(200).json({ ok: true, tomadas: t });
    } finally { await redis('DEL', 'trava'); }
  } catch (e) {
    return res.status(500).json({ erro: 'Não foi possível registrar agora. Tente de novo.' });
  }
}
