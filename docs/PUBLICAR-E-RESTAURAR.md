# Publicar, agendar e restaurar

## Publicar uma versão
1. Front-end: suba os arquivos para o GitHub (a Pages publica sozinha). Troque `VERSAO` em `sw.js`.
2. Servidor: cole TODOS os `.gs` da pasta `gs/` no projeto do Apps Script (inclusive o novo **Gestao.gs**) e faça **Implantar > Gerenciar implantações > Editar > Nova versão**. Sem isso o painel não vê as novidades.

## Agendamentos (uma vez só)
No editor do Apps Script, execute `instalarGatilhos()` e autorize. Cria: resumo diário por e-mail (07:30), backup diário (03:00), arquivamento mensal (dia 1, 04:00) e, desde a 6.2, o registro do primeiro encerramento de cada OS (a cada 10 min, aba Encerramentos_Registro).
- E-mail: coloque uma coluna **Email** nas abas Supervisor e/ou Coordenador.
- Backup: cópia da planilha do painel e da planilha das bases (ROTERIZAÇÃO GESTAO OS) na pasta "Backup Produção Parcial" do Drive (de cada uma, as 14 mais recentes e as 8 últimas de domingo).
- Arquivamento: move para `Encerramentos_Arquivo` as linhas com mais de 400 dias.

## Restaurar
Abra a cópia mais recente da pasta de backup, copie as abas necessárias de volta (ou use a cópia como planilha principal e reimplante o Apps Script nela).
Erros do servidor ficam na aba **Erros**; quem redefiniu senha ou desconectou alguém fica em **Auditoria**.
