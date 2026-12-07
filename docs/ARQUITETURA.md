# Arquitetura

- **Front-end**: HTML/CSS/JS puro (sem build), publicado no GitHub Pages. PWA (`sw.js`, `manifest.webmanifest`). A cada publicação, troque `VERSAO` em `sw.js`.
- **Back-end**: Google Apps Script ligado à planilha (Web App, só POST com token de sessão). O escopo de equipe é aplicado no servidor (`escopoEquipes`); o front nunca decide o que o perfil pode ver.
- **Dados**: abas da própria planilha (Encerramentos, Encerramentos_Hoje, Base_Abertos, Técnicos, Supervisor, Coordenador, Controlador, Metas, Config...).
- **Abas criadas sozinhas**: Auditoria, Erros, Comentarios, Encerramentos_Arquivo. Opcional: Feriados (coluna Data).

## Arquivos do servidor (pasta `gs/`)
Code.gs (rota) · Auth.gs (login, sessão, escopo) · Producao.gs (painel) · Backlog.gs · Acessos.gs · Escala.gs · Prioridades.gs · Visoes.gs · **Gestao.gs** (histórico, comentários, sessões, auditoria, erros, arquivamento, backup, e-mail) · Config.gs · Cache.gs · Testes.gs

## Testes
`node testes-locais/run.js` e `node testes-locais/gestao.js` simulam o Apps Script em memória. `testes-locais/LEIA.txt` explica os testes de tela.
