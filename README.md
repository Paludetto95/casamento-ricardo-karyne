# Casamento Ricardo & Karyne

Site do casamento (09/01/2027): convite com abertura animada, contagem regressiva, presentes em cotas na cozinha planejada e local do evento.

- `index.html`: site estático
- `js/cozinha.js`: cena da cozinha e fluxo das cotas
- `api/presentes.js`: registra os presentes (Upstash Redis via Vercel)
- `api/exportar.js`: planilha dos presentes, em `/api/exportar?senha=...` (variável `ADMIN_SENHA`)
