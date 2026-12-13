# Produção Parcial

Painel de produção de técnicos de campo. Front-end em HTML, CSS e JavaScript puros (hospedado no GitHub Pages) e back-end em Google Apps Script lendo uma planilha Google. Histórico de mudanças: `CHANGELOG.md`.

## Perfis e o que cada um vê
| Perfil | Produção | Backlog | Outros |
|---|---|---|---|
| **Técnico** | só ele mesmo | só as OS dele ("Minhas OS") | sem filtros de equipe, sem Acessos |
| **Controlador** | só a equipe do supervisor indicado | backlog geral | Modo TV, exportar |
| **Supervisor** | só a **própria equipe** | backlog geral (pode filtrar por equipe) | Quem está logado, redefinir senha da equipe, visões salvas |
| **Coordenador** | todas as equipes (ou as escolhidas) | backlog geral | tudo do supervisor, para todas as equipes |

O filtro de equipe é aplicado **no servidor**: o parâmetro `sups` é validado contra o perfil e a resposta já vem só com técnicos, OS, prioridades, escala, comparativos e acessos permitidos (KPIs e totais calculados com o filtro).

## Estrutura de arquivos
```
index.html, styles.css, manifest.webmanifest, sw.js, icons/   front-end (suba tudo junto)
js/  config · estado · tema · util · api · producao · filtros · login · acessos · backlog · roteirizador · barra · tv · navegacao · visoes · alertas · pwa · main
gs/Codigo.gs      TODO o servidor (Apps Script) num arquivo só, dividido em seções "### Nome.gs":
                  Config · Cache · Auth · Producao · Backlog · Acessos · Escala · Prioridades · Visoes · Gestao · Roteirizador · Rastreio · Code · Testes
```
O servidor fica em `gs/Codigo.gs` (um arquivo só). No Apps Script deixe um único arquivo `.gs`, cole o conteúdo inteiro dele e publique. A ordem das seções dentro do arquivo importa: não mude. Os nomes `Producao.gs`, `Auth.gs` etc. citados abaixo são as seções do Codigo.gs. Os `js/*.js` são scripts clássicos com `defer`, na ordem do `index.html`, sem build. Eles compartilham o mesmo escopo global (não são módulos ES): a divisão é por responsabilidade, não isolamento.

## Configuração
- `js/config.js`: `URL_PADRAO` (URL do Web App), `URL_CSV` (mesma URL), `AUTO_MIN` (intervalo padrão de atualização, usado só se a aba Config não definir) e `TV_CFG` (rotação, rolagem e pausas do Modo TV).
- `js/config.js` → `API_VER` e `gs/Codigo.gs` → `API_VER`: versão do contrato app × servidor (7.1). Mude os dois juntos só quando um lado deixar de entender o outro.
- `sw.js`: troque `VERSAO` a cada publicação do front (é isso que dispara o aviso "Nova versão disponível").
- `Config.gs`: `VERSAO`, nomes das abas. `Auth.gs`: `SESSAO_H` (12 h), `SESSAO_LONGA_H` (30 dias), `HASH_ITER`, `TENT_MAX` (5), `TENT_BLOQ_S` (15 min), `SENHA_MIN`. `Acessos.gs`: `ACESSO_GRAVA_S`, `ACESSO_COTA_DIA`.

## Abas da planilha
Coordenador, Supervisor, Controlador e Técnicos: nome | vínculo (supervisor / coordenador / CEO) | Login | Senha | Ativo (NÃO = inativo). A migração acrescenta **SenhaHash**, **Sal** e **TrocarSenha**. Encerramentos, Encerramentos_Hoje, Base_Abertos, Metas, Sincronismo, Prioridades, Escala e **Auditoria** (criada sozinha; quem redefiniu senha de quem, sem a senha).

### Aba Config (coluna A = item, coluna B = valor)
| Item | Padrão | O que faz |
|---|---|---|
| Codigo de acesso | vazio | se preenchido, pede um código depois do login |
| Meta normal (por dia) · Meta observacao (por dia) · Meta do gap (1 a 4) · Meta padrao (por dia) | 4 · 2 · 1 · 5 | metas e referência do Gap |
| Titulo · Subtitulo | | textos do cabeçalho |
| Inicio expediente · Fim expediente | 08:00 · 18:00 | projeção do dia e alerta de meta |
| **Alerta meta (Sim/Nao)** | Sim | liga/desliga o alerta de técnico abaixo da meta |
| **Alerta meta limite (%)** | 80 | alerta quando a projeção fica abaixo de Meta I x este % (10 a 100) |
| **Alerta meta horario minimo** | 11:00 | só alerta depois deste horário (e depois de 1 h de expediente) |
| **Atualizacao tecnico/supervisor/coordenador/controlador (min)** | 5 | intervalo da atualização automática de cada perfil (1 a 30) |
| **Atualizacao tv (min)** | 3 | intervalo no Modo TV (1 a 15) |
| **Resumo email (Sim/Nao)** | Sim | resumo do fim do dia por e-mail para quem tem a coluna Email (Supervisor/Coordenador) |
| **Resumo email horario** | fim do expediente + 30 min | hora do resumo (vale depois de rodar `instalarGatilhos()`) |

Linha ausente ou vazia = valor padrão. O cache de configuração dura até 5 min (rode `limparCache()` para valer na hora).

## Regras
- **Classificação e níveis**: `classificarOS`, `calcularNivel`, `nivelDia` (Producao.gs). Nível de cor: ▼ atenção, ● observação, ✔ normal, ▲ acima da meta.
- **Prioridades**: cada linha da aba Prioridades é um pedido; cruzamento por protocolo (só dígitos) com `protocolo_novo` e `Código`. Pendente = ainda na Base_Abertos; atendida = ENCERRAMENTO no dia do pedido ou depois; cancelada; sem registro. Com filtro de equipes, canceladas e sem registro não aparecem (não pertencem a equipe).
- **Escala**: aba Escala (todos os dias); T = trabalho, F = folga, D.O. = day off, EXTRA = extra, FÉRIAS, INSS/atestado = afastado. Na produção de um dia a tela mostra só os escalados (botão **Mostrar todos** traz todo mundo); no fim de semana/feriado, T = escala.
- **Acessos**: online = atividade nos últimos 4 min. Presença agrupada em 4 propriedades, no máximo 1 gravação por ~80 s por usuário, contador diário, intervalo triplica acima de 70% da cota e sextuplica acima de 90%. Com a cota de 50.000 gravações/dia (conta Google comum) cabem ~97 usuários simultâneos o dia todo dentro de 70% da cota; em Workspace (500.000/dia), ~970. Rode `diagnosticoAcessos()`.
- **Roteirizador** (coordenador, supervisor, controlador): OS sem técnico, sugestão do técnico mais viável (escala de hoje › bairro › cidade › menor carga › limite por técnico, distribuída em conjunto), agendar (aba Roteirizador_Agenda, copia o protocolo) e regiões dos técnicos (aba Roteirizador_Regioes, bairro vazio = cidade inteira). O agendamento real continua no sistema de origem.
- **Encaminhar / WhatsApp**: a 1ª vez pergunta Aplicativo ou WhatsApp Web; a escolha fica no aparelho (menu ☰ › WhatsApp do Encaminhar).
- **Alerta de meta**: projeção linear = concluídos / fração do expediente. Faixa na Produção (supervisor e coordenador) e, se a pessoa aceitar, notificação do navegador (no máximo 1 por técnico por dia).
- **Atualização**: intervalo por perfil; pausa com a aba oculta, atualiza na hora ao voltar; "Atualizado em HH:MM" sempre visível e selo "Defasado" quando passa de 2 intervalos.

## Segurança
- **Login por POST** e **token de sessão**. Login e senha nunca vão na URL. O servidor guarda só o **hash do token** (PropertiesService) com papel, login e validade (12 h; 30 dias com "Manter conectado"). Todas as ações exigem o token (`SESSAO_EXPIRADA` leva ao login). "Sair" invalida o token no servidor. A cada chamada o usuário é revalidado na planilha: quem foi inativado perde a sessão.
- **O aparelho guarda só o token** e nome/papel; nunca a senha. "Manter conectado" só muda onde (localStorage x sessionStorage) e por quanto tempo. Chaves antigas `dp_cred`/`dp_sessao` são apagadas no primeiro carregamento. O cache local de respostas não tem login nem senha e é apagado ao sair.
- **Senhas com hash**: SHA-256 com sal por usuário e `HASH_ITER` iterações (4.000 desde a 7.1; contas antigas são regravadas sozinhas no login) (colunas SenhaHash e Sal), comparação em tempo constante. **Limitação**: o Apps Script não tem bcrypt/scrypt/PBKDF2; SHA-256 esticado é bem melhor que texto puro mas mais fraco que um KDF dedicado. Por isso há limite de tentativas e senha mínima de 8 caracteres com letras e números. Rode `benchmarkHash()` para medir o tempo do login.
- **Limite de tentativas**: 5 falhas por login => 15 min de bloqueio (CacheService), mensagem genérica que não revela se o login existe. O Apps Script não expõe o IP, então não há limite por origem.
- **Redefinição de senha**: supervisor (técnicos e controladores da equipe) e coordenador (todos, menos coordenadores) geram senha temporária, mostrada **uma vez** (em "Quem está logado"). A pessoa é desconectada e é **obrigada a trocar** no primeiro acesso. Auditoria na aba Auditoria, sem a senha.
- Sem credenciais no código: `LOGIN_TESTE` foi removido; os testes usam usuário simulado em memória (ou as propriedades `teste_login`/`teste_senha` do script, que não vão para o repositório).
- Não há senha ou segredo no repositório; a URL do Web App é pública, mas sem token não entrega dados.

## GPS Frota (8.0, API ZUQ)
Só gestores. Aba Técnicos com a coluna **Placa**; token da ZUQ na propriedade do script **`ZUQ_TOKEN`** (Apps Script › Configurações do projeto › Propriedades do script; nunca no repositório). Rode `testarZuq()` no editor para conferir quantos veículos vieram, técnicos sem placa e placas não encontradas. Na Produção a coluna OS Hoje vira GPS (bairro, cidade e hora de saída); a página GPS Frota mostra todos os veículos. Sem o token, nada muda.

## Novidades da 7.1 (resumo)
Minigráficos com dados reais (7 dias), cards neutros, celular com a lista primeiro, Curva do dia (Detalhes), aviso de OS vencendo em 1 h, resumo do fim do dia por e-mail, Próxima OS do técnico, contrato de versão app × servidor. Detalhes no `CHANGELOG.md`.

## Como publicar (nessa ordem)
1. **Backup**: copie a pasta atual para `backup-original/` (crie você mesmo; ela não vai no zip). 
2. **Servidor (`gs/Codigo.gs`)**: no Apps Script, deixe um único arquivo `.gs`, apague o conteúdo, cole o `gs/Codigo.gs` inteiro e salve. Implantar > Gerenciar implantações > Editar > **Nova versão** (mantém a mesma URL).
3. **Front** logo em seguida (o front antigo não conversa com o novo servidor, e vice-versa): suba `index.html`, `styles.css`, `manifest.webmanifest`, `sw.js`, `icons/` e `js/` **juntos**; troque `VERSAO` em `sw.js`. Faça 1 e 3 num horário de pouco uso: nos poucos minutos entre eles o painel mostra erro de login.
4. No editor do Apps Script rode: `testarClassificacao`, `testarNiveis`, `testarSeguranca`, `testarEscopo`.
5. **Migrar senhas**: rode `migrarSenhas()` uma vez (idempotente; confere o hash antes de limpar a senha em texto; registra no Logger quantas migrou). Enquanto a conta não for migrada o texto puro ainda vale (transição). Para senha nova de um login: `definirSenha('login', 'NovaSenha123', true)`.
6. Rode `instalarGatilhos()` (7.1: o resumo por e-mail passou para o fim do dia).
7. Opcional: `limparAcessosAntigos()` (propriedades da versão antiga) e linhas novas na aba Config.

## PWA
Instalável (manifest, ícones 192/512 e maskable, `display: standalone`, `start_url` relativo, serve em subpasta do GitHub Pages). O service worker guarda os arquivos estáticos (cache primeiro, versionado). Chamadas ao Apps Script (POST, outro domínio) vão sempre pela rede; offline o app abre o **último dado salvo no aparelho** com o aviso "Sem conexão". Nova versão: aparece "Nova versão disponível" com botão Atualizar. Instalar: item "Instalar aplicativo" no menu (iPhone: Compartilhar > Adicionar à Tela de Início).

## Paleta de cores (um significado por cor)
| Significado | Escuro | Claro | Sempre com |
|---|---|---|---|
| Marca/empresa (logo, linha de topo, barras de progresso) | `#ff8a1f` | igual | |
| Sucesso / normal | `#2be37c` | `#0b7a43` | ✔ |
| Atenção / observação / atrasada fora do play | `#ffb020` | `#8a4b00` | ● |
| Crítico / atraso / abaixo da meta | `#ff4a55` | `#b3202c` | ▼ e ícone de alerta |
| Prioridade | `#c77dff` | `#6b2bb3` | ★ |
| Escala | `#6ea0ff` | `#1f4fc4` | texto ESCALA |
| Extra | `#2bd4c0` | `#0a6b61` | texto EXTRA |
Duplicidades corrigidas: violeta era Prioridade **e** Extra (Extra agora é turquesa); laranja da marca era também "atrasada fora do play" e o KPI de alerta (agora âmbar); a caixa de ajuda do login usava laranja (agora azul). Tokens: `--marca`, `--sem-*` no fim de `styles.css`. Contraste calculado: todos os tokens e os fundos sólidos dos KPIs do tema claro ficam em 4,8:1 ou mais. `color-mix` tem cor sólida equivalente antes e só é aplicado em `@supports`.

## Testes
- Servidor (editor do Apps Script): `testarClassificacao`, `testarNiveis`, `testarSeguranca`, `testarEscopo` (prova que cada perfil não recebe dados fora do escopo, usando usuário simulado), `testarCache`, `testarPrioridades`, `testarControlador`, `testarLogin`, `diagnosticoAcessos`.
- **Checklist manual por perfil** (técnico, controlador, supervisor, coordenador): login e erro de login; sair e voltar; Produção (KPIs, linhas, Play, Concluídos, Mais detalhes, períodos, calendário, escala); Backlog (cartões, chips, busca com `status:` e `tipo:`, filtro por equipe, lista e detalhe da OS); Prioridades; Acessos e redefinição de senha (supervisor/coordenador); troca obrigatória de senha; visões salvas; alerta de meta; exportar CSV e imprimir/PDF (aviso de dados não oficiais aparece); tema claro/escuro; Modo TV (dica, pausa, saída por Esc e toque longo); celular em 360, 390, 430 e 520 px.
- **Depende de teste manual**: leitor de tela (TalkBack, VoiceOver, NVDA); notificações do navegador; TV real com controle remoto; iPhone/Safari (diálogos: rolagem do fundo travada e restaurada, foco inicial e retorno, Esc/teclado, rolagem interna com teclado aberto, giro da tela); Lighthouse (PWA); instalar em Android/iOS; Apps Script real e planilha real.


## Documentação adicional
`docs/ARQUITETURA.md`, `docs/PUBLICAR-E-RESTAURAR.md` (inclui `instalarGatilhos()`), `docs/LGPD-modelo.md`. CI: `.github/workflows/testes.yml`.
