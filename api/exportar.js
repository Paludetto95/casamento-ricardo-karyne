import { todos } from './_base.js';

// Uso: /api/exportar?senha=SUA_SENHA  (defina ADMIN_SENHA nas variáveis da Vercel)
export default async function handler(req, res) {
  const senha = process.env.ADMIN_SENHA;
  if (!senha || req.query.senha !== senha) return res.status(401).send('Senha inválida');
  const lista = await todos();
  const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const linhas = [['Data', 'Nome', 'Módulo', 'Cotas', 'Valor (R$)', 'Recado'].map(esc).join(';')];
  lista.forEach(x => linhas.push([
    new Date(x.data).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }), x.nome, x.moduloNome, x.cotas, x.valor, x.recado
  ].map(esc).join(';')));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="presentes-ricardo-e-karyne.csv"');
  res.status(200).send('\uFEFF' + linhas.join('\n'));
}
