import { todos, comTrava, gravar, senhaOk } from './_base.js';

// Uso: /api/exportar?senha=SUA_SENHA  (variável ADMIN_SENHA na Vercel)
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!senhaOk(req.query.senha)) { await new Promise(r => setTimeout(r, 1500)); return res.status(401).send('Senha inválida'); }
  if (req.query.remover) { // apaga um registro (ex.: teste): /api/exportar?senha=...&remover=ID
    await comTrava(async l => { await gravar(l.filter(x => x.id !== req.query.remover)); });
    return res.status(200).send('Removido');
  }
  const lista = (await todos()).sort((a, b) => a.data.localeCompare(b.data));
  // evita fórmulas maliciosas ao abrir no Excel/Sheets (=, +, -, @)
  const esc = v => { let t = String(v ?? ''); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; };
  const data = d => d ? new Date(d).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '';
  const linhas = [['ID', 'Data', 'Nome', 'Módulo', 'Cotas', 'Valor (R$)', 'Status', 'Pago em', 'Forma', 'Recado'].map(esc).join(';')];
  lista.forEach(x => linhas.push([x.id, data(x.data), x.nome, x.moduloNome, x.cotas, x.valor, x.status === 'pago' ? 'Pago' : 'Pendente', data(x.pagoEm), x.forma, x.recado].map(esc).join(';')));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="presentes-ricardo-e-karyne.csv"');
  res.status(200).send('\uFEFF' + linhas.join('\n'));
}
