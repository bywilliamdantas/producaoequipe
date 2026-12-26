# Histórico de mudanças (CHANGELOG)

Legenda: **[removido]** = não existe mais · **[substituído]** = trocado por algo novo · **[mantido]** = continua valendo. O guia atual está no `README.md`.






## 8.25 (26/12/2026): OS com técnico de folga no Backlog (app + Apps Script)
- Card novo **Técnico de folga** (só gestores): quantas OS abertas estão com quem hoje está de folga, day off, férias ou afastado na aba Escala.
- Tocar no card abre o bloco **Técnicos de folga com OS**: um cartão por técnico com a situação, o dia da volta, a equipe, quantas estão em atraso ou vencem antes da volta e quantas estão em play. **Ver as OS** filtra a lista; **Copiar protocolos** copia todos, um por linha.
- Na lista, a OS mostra a etiqueta com a situação e a volta do técnico. O filtro de equipes e o das empresas valem aqui também.
- Quem tem OS e não está na aba Escala (ou está com o dia vazio) não entra na conta; a tela avisa quantos são.
- O app não troca o técnico: o remanejamento continua no sistema de origem.
- **Publicar:** colar o `gs/Codigo.gs` e Nova versão. Não precisa rodar `instalarGatilhos()`.
## 8.24 (24/12/2026): avisos no Curujito, OS na mensagem, sugestões, grupos, histórico, lembretes e imagem (app + Apps Script)
- **OS dentro da mensagem:** campos `{lista_atrasadas}` e `{lista_prioridades}` com protocolo, cliente, bairro e prazo (até 10 por técnico, prazo mais próximo primeiro). Três modelos novos: Atrasadas com a lista, Prioridades com a lista e Mensagem de início do dia.
- **Sugestões:** cartões no topo com quem está sem play, a 1 OS da meta, com atraso, com prioridade ou com a meta batida. Um toque marca o grupo e escolhe o modelo. Quem já recebeu aquele modelo hoje e quem está de folga ficam de fora.
- **Grupos salvos** (de cada gestor): guardar os técnicos marcados e marcar de novo com um toque.
- **Aviso no Curujito:** vai para todos de uma vez, sem WhatsApp. Aparece quando o técnico abre o app (e a cada 3 minutos com ele aberto), com **Estou ciente** ou Ver depois. Vale de 1 a 30 dias e pode ser retirado. **Com o app fechado não chega notificação no celular.**
- **Confirmação no WhatsApp** (opcional): a mensagem leva um link do Curujito; o técnico entra com o login dele e toca em Estou ciente.
- **Histórico:** envios de hoje, 7, 30 ou 90 dias, com busca por técnico ou mensagem, quem confirmou, quem falta e o **resultado até 1 hora depois** (deu play, encerrou OS). O play é medido pelo gatilho de 10 minutos e depende das bases importadas.
- **Lembretes:** nome, horário, dias, modelo, quem recebe e por onde. No horário aparece uma faixa com a mensagem pronta para conferir; só com o Curujito aberto (ou aberto até 2 horas depois).
- **Imagem:** comunicado com o texto, escala de hoje ou foto, pelo menu de compartilhar do aparelho (ou baixar/copiar no computador).
- Abas novas, criadas sozinhas: **Mensagens_Avisos** (guarda o texto do aviso), **Mensagens_Grupos** e **Mensagens_Lembretes**. A Mensagens_Envios ganha 4 colunas.
- **Publicar:** colar o `gs/Codigo.gs` e Nova versão. Não precisa rodar `instalarGatilhos()` se o gatilho `gatilhoRegistro` já existe.
## 8.23 (24/12/2026): mensagens em massa pelo WhatsApp (app + Apps Script)
- Nova tela **Mensagens** (Operação › Mensagens e ☰ Menu; só gestores): marcar os técnicos, escolher ou escrever a mensagem e enviar em fila pelo WhatsApp do gestor.
- **Quem recebe:** grupos prontos com os números de hoje (abaixo da meta, sem conclusão, OS sem play, em atraso, com prioridade, meta batida, sem mensagem hoje), busca, marcar por equipe ou um a um. Quem está de folga fica escondido até marcar "Incluir de folga". Sem contato na aba Técnicos não dá para marcar.
- **Modelos:** criar, editar, excluir e separar por categoria; para todos os gestores ou só para quem criou. Vêm 6 prontos. Campos que mudam para cada técnico (nome, saudação, concluídas, meta, faltam, agenda, atraso...) e prévia de cada mensagem.
- **Fila:** abre a conversa de cada técnico com o texto pronto; o gestor aperta enviar no WhatsApp, volta e um toque confirma e abre o próximo. Dá para pular, pausar e retomar no mesmo dia, mesmo se o app fechar. **O WhatsApp não permite que o app envie sozinho.**
- "Recebeu HH:MM" indica o que o gestor confirmou, não a entrega no WhatsApp.
- Abas novas, criadas sozinhas: **Mensagens_Modelos** e **Mensagens_Envios** (sem telefone e sem o texto).
- **Publicar:** colar o `gs/Codigo.gs` e Nova versão. Não precisa rodar `instalarGatilhos()`.
## 8.22 (22/12/2026): importar a base Encerramentos do mês (app + Apps Script)
- **Importar bases › Encerramentos do mês:** troca a aba **Encerramentos** da planilha do painel pelo arquivo exportado (.xlsx, .xls ou .csv), com a mesma proteção das outras bases (só troca com o arquivo completo).
- Antes de trocar, o app mostra o **período do arquivo** e avisa se ele cobre menos dias que a base atual, se é de um mês novo, ou se um arquivo do mês foi escolhido em "Encerradas de hoje".
- O painel relê a aba logo depois da importação. A célula C2 do Sincronismo (fórmula) não é alterada.
- Textos com quebra de linha (checklist) entram na célula certa; colados à mão, viravam linhas soltas.
- **[corrigido]** texto começado com "=" não vira mais fórmula, e linhas muito compridas não são mais recusadas (vale para todas as bases).
- **Publicar:** colar o `gs/Codigo.gs` e Nova versão. Não precisa rodar `instalarGatilhos()`.
## 8.21.2 (22/12/2026): opções da lista de técnicos no menu ☰ (só app)
- **Mostrar todos, Outras equipes, Colunas, Exportar CSV e Imprimir** ficam no botão ☰ no canto direito do painel Técnicos. **[substituído]** os cinco botões soltos no cabeçalho.
- O número no ☰ mostra quantas opções estão ligadas (todos, outras equipes, colunas ocultas).
- Em telas largas o cabeçalho cabe numa linha só. Sem mudança no Apps Script.
## 8.21.1 (22/12/2026): cabeçalho do painel Técnicos organizado (só app)
- Duas linhas fixas: título com as ações (**Colunas, CSV, Imprimir**) e, embaixo, as abas (**Visão Geral, Detalhes, Ranking**) à esquerda e os filtros (**Mostrar todos, Outras equipes**) à direita. No celular, Colunas fica ao lado do título e os filtros embaixo das abas.
- Só muda a organização: os botões fazem o mesmo de antes. Sem mudança no Apps Script.
## 8.21 (22/12/2026): importação segura, backup diário e lista mais alta no celular (app + Apps Script)
- **Importar bases:** o arquivo vai para uma aba temporária escondida (`IMPORTANDO_...`) e só substitui a base quando chega completo. **[substituído]** antes a aba era limpa no começo do envio. Se a internet cair no meio, a base anterior continua valendo.
- Internet oscilando: o app repete a mesma parte até 3 vezes; o servidor reconhece a repetição e não duplica linhas.
- **Leitor de planilhas** isolado (`js/importar-leitor.js`, Web Worker): sem acesso à sessão nem à tela, com limite de 90 s por arquivo. A biblioteca ainda é a SheetJS 0.18.5; falta trocar o arquivo `js/lib/xlsx.full.min.js` pela 0.20.3 oficial.
- **[corrigido]** datas de arquivos do Excel chegavam 1 segundo a menos (10:00:00 virava 09:59:59 e meia-noite caía no dia anterior).
- **Backup diário** (3h) da planilha do painel **e** da planilha das bases (ROTERIZAÇÃO GESTAO OS). Ficam as 14 cópias mais recentes e as 8 últimas de domingo de cada uma. **[substituído]** o backup semanal só da planilha do painel. Falha no backup vai para a aba Erros.
- **Produção no celular:** a barra "Meta do dia" ficou compacta e a lista de técnicos volta a começar na 1ª tela.
- **Publicar:** colar o `gs/Codigo.gs`, Nova versão e rodar **`instalarGatilhos()`** uma vez (muda o backup de semanal para diário). Para conferir, rode `backupPlanilha()`.
## 8.20 (18/12/2026): escala da gestão (app + Apps Script)
- A tela Escala ganhou a seção **Escala da gestão**, abaixo da grade dos técnicos: quem está nos blocos SUPERVISORES e GESTORES da aba Escala (rótulo da coluna B), e quem está nas abas Supervisor, Coordenador ou Controlador com o mesmo nome da aba Escala.
- A função vem dessas abas; quando o nome não está lá, vem do rótulo do bloco (Supervisor, Gestor, Infra Giganet...).
- O painel do dia mostra a "Gestão no dia"; o texto para copiar e enviar pelo WhatsApp e o CSV também trazem a gestão; dá para abrir a ficha do mês de cada gestor.
- A gestão fica fora da cobertura, dos cards e dos pontos de atenção dos técnicos. Os blocos AUX, PALMARES, A e B continuam de fora. Técnico não vê a gestão.
## 8.19 (17/12/2026): importar bases, cobertura da escala, meta do dia, técnico parado, backlog em blocos, comparar períodos (app + Apps Script)
- **Importar bases** (Sistema › Importar bases e ☰ Menu; só gestores): o gestor escolhe o arquivo exportado (.xlsx, .xls ou .csv) e o app grava na planilha das bases, como na rotina manual (limpa a aba inteira e grava com o cabeçalho), marcando a hora em CAIXAS TECNICOS (Z12 abertos, Z13 encerrados).
  - Encerradas de hoje → aba BASE CONCL VOALLE; Abertas → aba BASE RELATORIO (planilha ROTERIZAÇÃO GESTAO OS; a aba Config pode trocar em "Planilha das bases").
  - Antes de limpar, confere se as colunas-chave existem e se a ordem das colunas é a mesma da aba; se não for, recusa sem mexer em nada.
  - Banco de horas: os relatórios do Fortes Ponto vão para a pasta BH do Drive; o anterior da mesma empresa vai para a lixeira do Drive.
  - Cada importação fica na aba Auditoria. O leitor de planilhas (SheetJS 0.18.5, Apache-2.0) vem junto do app em js/lib e só carrega ao importar.
- **Escala — cobertura em níveis:** trabalhando ÷ técnicos escalados da equipe, por dia: até 80% Atenção, até 70% Ruim, até 60% Crítico, até 50% Muito crítico. Fins de semana e feriados ficam de fora, a não ser que a Config peça. Config: "Cobertura atencao (%)", "Cobertura ruim (%)", "Cobertura critico (%)", "Cobertura muito critico (%)", "Cobertura fim de semana (Sim/Nao)". **[substituído]** o alerta antigo "cobertura baixa" (75% da média).
- **Produção:** barra "Meta do dia" (concluídas x meta da equipe, quanto falta, projeção até o fim do expediente, quantos na meta e quantos parados); "faltam X" embaixo das concluídas de cada técnico; selo **Parado há…** para quem tem OS na agenda, não está em Play e não encerra há 90 min (Config: "Alerta tecnico parado (min)").
- **Backlog:** nova ordem padrão **Por prazo (em blocos)**: Atrasadas · Vencem em até 4 h · Vencem hoje · Amanhã · Próximos dias · Sem prazo.
- **Histórico e ranking › Comparar:** esta semana x a anterior e este mês x o anterior, até o mesmo dia, com ▲/▼ por técnico e CSV.
- Premiação e Saldo BH continuam só para gestores.
## 8.18 — seção Sistema e títulos menores (só app)
- Relatórios, Exibição, Ajustes e Ajuda ficaram dentro da nova seção **Sistema**, que começa oculta (igual a Consultas).
- Títulos das seções do menu lateral ficaram menores e mais discretos.
## 8.17 — seções do menu lateral recolhíveis (só app)
- Operação, Equipe e Consultas ganharam uma setinha para mostrar ou ocultar a seção. Consultas começa oculta; a escolha fica guardada no aparelho.
- Com a seção fechada, a tela aberta no momento continua à vista.
## 8.16 — menu lateral reorganizado (só app, sem mudança no Apps Script)
- Telas agrupadas com títulos: **Operação** (Produção primeiro, Backlog, Roteirizador, GPS Frota), **Equipe** (Escala, Premiação, Saldo BH) e **Consultas** (Buscar protocolo, Tipos de OS). Grupos sem nenhuma tela visível somem (ex.: técnico).
- Tipos de OS virou tela do menu (gestores) e saiu de Configurações.
- Contadores: Backlog mostra as OS atrasadas; GPS Frota mostra os técnicos ainda em casa depois do início do expediente.
- Exibição ficou só com Aparência e Modo TV; Tema, Estilo de fundo e Cor de destaque foram para dentro da Aparência.
- Removido "Equipes do backlog" (já coberto pelo botão Outras equipes).
- Relatórios: Histórico e ranking e Quem está logado. Exportar CSV e Imprimir viraram botões na própria tela (Produção, ao lado de Colunas; Backlog ganhou Imprimir ao lado de Exportar CSV). No celular continuam no ☰ Menu.
- Configurações → **Ajustes** (avisos, notificações, WhatsApp). Instalar aplicativo e Atualizar versão foram para **Ajuda**.

## 8.15 (17/12/2026): "Mostrar todos" e "Ver outras equipes" viram botões
**Mostrar todos** saiu da seção Exibição (menu lateral e ☰) e virou um botão ao lado de **Detalhes** no painel Técnicos da Produção (gestores). Ligado, mostra todos os técnicos, **inclusive os desativados** na aba Técnicos (com o selo "Desativado") e os fora da escala do dia.
**Ver outras equipes** (supervisor) saiu da seção Exibição e virou o botão **Outras equipes** em cada página: na Produção ao lado de **Ranking**; no topo do Roteirizador; ao lado de "Equipes" no Backlog (abre o filtro de Equipes do Backlog, que já mostra todas); e no topo de Escala, GPS Frota, Premiação, Saldo BH e Buscar protocolo.
- Vale **só para a página em que foi ligado** (cada página guarda a sua escolha; antes ligava para todas).
- O botão abre a lista para **escolher quais equipes** ver (Todas, Só a minha, ou marcar uma a uma); a equipe do supervisor sempre aparece. O número no botão mostra quantas estão marcadas.
- No Roteirizador, o supervisor também pode agendar para os técnicos das equipes que escolheu ver.
**Servidor (`gs/Codigo.gs`) mudou**: `todos=1` no montar (inclui desativados, só gestores); GPS Frota e Roteirizador passam a aceitar as equipes escolhidas pelo supervisor; o montar manda a lista de equipes para o botão. Colar, salvar e Implantar › Gerenciar implantações › Editar › Nova versão.
**Arquivos**: `gs/Codigo.gs`, `index.html`, `js/outras.js` (novo), `js/producao.js`, `js/painel.js`, `js/util.js`, `js/api.js`, `js/filtros.js`, `js/visual.js`, `js/backlog.js`, `js/escala.js`, `js/gps.js`, `js/premio.js`, `js/bh.js`, `js/rastreio.js`, `js/roteirizador.js`, `styles.css`, `sw.js`, `testes-locais/v815.js` (novo), `.github/workflows/testes.yml`, `CHANGELOG.md`.

## 8.14 (17/12/2026): Premiação e Saldo BH para os gestores
A opção **Premiação** do menu (lateral e ☰) passa a abrir a página de premiação para **supervisor, controlador e coordenador**. Para o técnico continua "Em breve" (o servidor também recusa).
**Fonte**: o arquivo BASE_PREMIO (.xlsx ou planilha Google) da pasta **CURUJITO › PREMIAÇÃO** no Drive (abas RELATORIO CONTROLADORIA e TABELA DE METAS). Para atualizar, basta trocar o arquivo na pasta (vale o mais recente com "PREMIO" no nome). Outra pasta: aba Config, linha `Pasta premiacao` com o link da pasta.
**Tela** (baseada no index de consulta de prêmios, no visual do app): total da premiação, premiados, concessões, não atingiram e fora da premiação (cards = filtro); níveis alcançados (Diamante, Platina, Ouro, Prata); busca, equipe (Misto, Instalação…) e ordem (valor, pontuação, mais perto do próximo nível, nome); lista com nível, pontos, quanto falta para o próximo nível, valor e resultado. Tocar no técnico abre a ficha: Retrabalho, Produção, Resultados e o Detalhamento (meta do nível, pontos extras × AE, total; ou pontos válidos × R$ 3,00 na concessão proporcional; ou quanto faltou). Botão para copiar o resumo e exportar CSV.
**Regras**: valor e resultado são os da controladoria; a conta pela Tabela de Metas só explica (se a conta der diferente da planilha, aparece um alerta). Supervisor e controlador veem a própria equipe; coordenador, todas (ou as do filtro). A equipe vem da aba Técnicos pelo nome; quem não for encontrado aparece "sem equipe" só para o coordenador. Equipe sem meta (ex.: JEBnet, resultado "-") aparece como "Fora da premiação".
Diferenças do index de referência: o CPF e a lista completa não ficam públicos (o servidor só entrega a equipe de quem pediu); o texto "concedido por ter ficado muito perto" saiu; nomes parecidos não são mais misturados.
**Saldo BH** (mesmo esquema, só gestores; técnico continua "Em breve"): lê os relatórios "Resumo do Banco de Horas" (Fortes Ponto) da pasta **CURUJITO › BH**, um por empresa (GINFO, IFT, INFOLINK, TFE, TWE). O arquivo de CPF da pasta é ignorado. Como os relatórios são .xls (formato antigo), o servidor faz uma cópia convertida para planilha Google, lê e manda a cópia para a lixeira; a leitura fica em cache até algum arquivo da pasta mudar. Outra pasta: aba Config, linha `Pasta banco de horas`.
Tela: saldo somado da equipe; com crédito, com débito, crédito de 10 h ou mais e zerados (cards = filtro); busca, empresa e ordem (maior crédito, maior débito, nome); lista com saldo anterior e saldo atual (+ crédito em verde, − débito em vermelho). Tocar no técnico abre a ficha (período: crédito, débito, diferença; acumulado: crédito total, débito total, saldo) com "Copiar resumo"; exportar CSV. Técnicos ativos da equipe que não aparecem em nenhum relatório são listados no fim.
**Servidor (`gs/Codigo.gs`) mudou**: colar, salvar, rodar `testarPremio` e `testarBh` (conferem a leitura dos arquivos reais) e Implantar › Gerenciar implantações › Editar › Nova versão.
**Arquivos**: `gs/Codigo.gs`, `index.html`, `js/premio.js` e `js/bh.js` (novos), `js/util.js`, `js/visual.js`, `styles.css`, `sw.js`, `testes-locais/v814.js`, `testes-locais/v814bh.js` e `testes-locais/dados/` (novos), `.github/workflows/testes.yml`, `CHANGELOG.md`.

## 8.13 (16/12/2026): menu na barra de baixo (celular) e barra que "travava"
**Só no celular, para todos os perfis**: o menu ☰ saiu do topo e virou o botão **Menu** na barra de baixo, junto de Produção, Pesquisar, Filtros e Backlog/Minhas OS. Ele abre o mesmo menu da tela em uso, como uma folha logo acima da barra (o seletor de Tema também abre ali).
**Correção**: com uma tela como Escala/Minha escala, GPS Frota, Buscar protocolo ou Tipos de OS aberta, tocar em Produção ou Backlog na barra de baixo não fazia nada (o app ficava preso na tela). Agora a barra sai da tela e vai para a opção tocada; Filtros e Pesquisar também.
O servidor não mudou (não precisa publicar o Apps Script). Computador e tablet continuam como estavam.
**Arquivos**: `index.html`, `js/barra.js`, `js/tema.js`, `styles.css`, `sw.js`, `CHANGELOG.md`.

## 8.12 (16/12/2026): "Minha escala" para o técnico · Premiação e Saldo BH (em breve)
O técnico passa a ver a opção **Minha escala** no menu (lateral e ☰). Regras, garantidas pelo servidor: ele recebe **só a própria linha** da aba Escala e **só o mês atual** (pedidos de outro mês, de outra equipe ou "ver outras equipes" são ignorados). A tela mostra Hoje e Amanhã, o calendário do mês dele com os códigos (T, F, D.O., férias...), dias de trabalho, folgas, maior sequência, fins de semana trabalhados e a próxima folga, com botão para copiar. Não há troca de mês, exportação, grade da equipe nem painel do dia.
Para os gestores nada muda.
**Premiação e Saldo BH (seções novas, em implementação)**: aparecem no menu lateral e no menu ☰ para todos os perfis, com o selo "Em breve". Ao tocar, abre um aviso "Em implementação · em breve estará disponível", com o que a seção vai mostrar (texto diferente para técnico e para gestor).
**Servidor (`gs/Codigo.gs`) mudou**: colar o Codigo.gs, salvar e Implantar › Gerenciar implantações › Editar › Nova versão. Não precisa rodar `instalarGatilhos()`.
**Arquivos**: `gs/Codigo.gs`, `index.html`, `js/escala.js`, `js/visual.js`, `styles.css`, `sw.js`, `testes-locais/v812.js` (novo), `testes-locais/v59.js`, `.github/workflows/testes.yml`, `CHANGELOG.md`.

## 8.11 (14/12/2026): técnico ainda em casa no início do expediente
**Casa do técnico**: nova coluna **Residência ZUQ (L)** na aba Técnicos, com o nome do ponto de referência da casa do técnico na ZUQ (preenchida a partir de onde cada carro passou as noites nos últimos 7 dias). A aba **GPS_Frota** ganhou Residência, Ponto próximo, Distância (m), Em casa, Em casa desde e Saiu de casa (do relatório de pontos de referência da ZUQ).
**Na Produção (coluna GPS)**: quem está em casa depois do início do expediente (Config › Inicio expediente, padrão 08:00) sem ter saído no dia aparece em vermelho como **"Ainda em casa após 08:00"**; quem saiu mostra **"Saiu 07:41"**. **GPS Frota**: novos resumos **Em casa após 08:00** e **Em casa** (clicáveis), quem está em atraso aparece primeiro e a coluna "Saiu de casa" volta a ter a hora.
Vale para o GPS pela aba GPS_Frota (cópia da ZUQ): o retrato é o da hora da cópia.
**Servidor (`gs/Codigo.gs`) mudou**: colar o Codigo.gs, salvar e Implantar › Gerenciar implantações › Editar › Nova versão. Não precisa rodar `instalarGatilhos()`.
**Arquivos**: `gs/Codigo.gs`, `js/gps.js`, `styles.css`, `sw.js`, `testes-locais/v811.js` (novo), `.github/workflows/testes.yml`, `CHANGELOG.md`.

## 8.10 (14/12/2026): GPS pela aba GPS_Frota (sem a API da ZUQ)
Enquanto o token da API da ZUQ não chega, a coluna **GPS** da Produção e a página **GPS Frota** usam a aba nova **GPS_Frota**: uma cópia do mapa ao vivo da ZUQ (placa, posição, ignição, em movimento, velocidade, rua, bairro, cidade e hora da posição). O cruzamento com o técnico é pela coluna **Placa (K)** da aba Técnicos.
Não é tempo real: a posição só muda quando a aba GPS_Frota é atualizada. A célula mostra "Posição HH:MM" no lugar de "Saiu HH:MM", a página GPS Frota avisa a hora da cópia e o "Sem sinal" é contado a partir dela. Quando o `ZUQ_TOKEN` for gravado, o sistema volta sozinho para a API em tempo real (a aba deixa de ser lida).
**Servidor (`gs/Codigo.gs`) mudou**: colar o Codigo.gs, salvar e Implantar › Gerenciar implantações › Editar › Nova versão. Não precisa rodar `instalarGatilhos()`.
**Arquivos**: `gs/Codigo.gs`, `js/gps.js`, `styles.css`, `sw.js`, `testes-locais/v810.js` (novo), `.github/workflows/testes.yml`, `CHANGELOG.md`.

## 8.9.1 (14/12/2026): URL do servidor sempre atualizada
O app guardava o `js/config.js` no cache: quando a URL do servidor era trocada no GitHub, o app continuava chamando a implantação antiga (com o código antigo) até sair uma versão nova do app. Agora o `config.js` vem sempre da rede quando há internet (sem internet, usa o guardado).
**Arquivos**: `sw.js`, `CHANGELOG.md`.

## 8.9 (14/12/2026): protocolo real, data da remarcação, Encaminhar da Produção e colunas
**Protocolo real nas OS concluídas** (Produção, listas de Concluídos/Reaberturas, Concluídos de hoje do Backlog, Buscar protocolo): o servidor agora confere se a coluna de protocolo tem mesmo cara de protocolo (ano + 7 dígitos, ex.: 20263995769). Se a coluna "Protocolo" trouxer o código interno, ele procura sozinho a coluna certa (Protocolo Novo, protocolo_novo, Nº Protocolo… ou a que tiver esses números).
**Data e hora da remarcação**: as OS em Remarcação mostram "Remarcada hoje às 09:40" (verde quando foi hoje) ou "Remarcada 12/12 às 16:05", no cartão do Backlog e nas listas da Produção. Vem da coluna de data da remarcação da Base_Abertos, se existir; senão o sistema anota sozinho, na aba nova **Remarcacoes_Registro**, a primeira vez que viu a OS remarcada (a precisão depende da frequência de atualização da base).
**Encaminhar das OS em aberto na Produção**: mesma janela do Backlog, com Todas, Prioridades, Em atraso e Vencendo 1h–4h e a seleção das OS.
**Colunas da Produção**: Técnico, GPS, Status, Concluídas, Em Aberto, Remarcações e Produtividade (última). Sai a coluna Ações (o nome do técnico continua abrindo os detalhes e o Status abre as OS). A coluna GPS fica fixa no lugar de OS Hoje; sem a ZUQ configurada mostra "GPS não configurado".
**Servidor (`gs/Codigo.gs`) mudou**: colar o Codigo.gs, salvar e Implantar › Gerenciar implantações › Editar › Nova versão. Não precisa rodar `instalarGatilhos()`.
**Arquivos**: `gs/Codigo.gs`, `js/painel.js`, `js/gps.js`, `js/producao.js`, `js/backlog.js`, `js/util.js`, `styles.css`, `sw.js`, `testes-locais/v89.js` (novo), `.github/workflows/testes.yml`, `CHANGELOG.md`.

## 8.8 (14/12/2026): topo transparente nas telas principais
**Backlog, Produção e Roteirizador**: o topo (título, Atualizado em e botões) ficou transparente, igual ao da Escala, GPS Frota e Buscar protocolo, mostrando o fundo com as ondas; o título ganhou o traço de destaque ao lado (computador) e saiu a legenda embaixo do nome da tela (Escala, Produção, Backlog, Roteirizador, GPS Frota, Buscar protocolo, Tipos de OS). Ao rolar a página, o topo ganha um vidro fosco leve para o conteúdo não passar por baixo dos botões.
**Arquivos**: `styles.css`, `js/tema.js`, `sw.js`, `CHANGELOG.md`.

## 8.7 (14/12/2026): todos os cards no padrão novo
Revisão das telas no visual novo (tema escuro): os blocos de números da **Produção › Detalhes** (Resultado da equipe, Técnicos por meta, Situação do dia, Quem precisa de atenção, Play e agenda, Produção por tipo) e do **Backlog** (Prioridades, Vencendo em 4h, Remarcações) ganharam cor própria, degradê e borda luminosa; os **cartões de OS** (Backlog, Produção e Roteirizador), as **janelas** (detalhes do técnico, filtros etc.), as abas do **Roteirizador** e a **Carga da equipe** perderam os cantos antigos e seguem o novo padrão.
**Arquivos**: `styles.css`, `sw.js`, `CHANGELOG.md`.

## 8.6 (14/12/2026): saudação com Dr e Encaminhar com opções
**Encaminhar** (Backlog): sai o botão Enviar prioridades; fica só **Encaminhar**, e dentro dele as opções **Todas** (padrão), **Prioridades**, **Em atraso** e **Vencendo 1h · 2h · 3h · 4h** (OS que vencem em até essas horas), cada uma com a quantidade. Tudo a partir do filtro atual da tela, por técnico, marcando as OS que vão.
A saudação das mensagens do Encaminhar / Enviar prioridades agora vem com **Dr** antes do primeiro nome do técnico: "Bom dia, Dr Wellison!".
**Arquivos**: `index.html`, `styles.css`, `js/util.js`, `js/backlog.js`, `js/manual-dados.js`, `sw.js`, `CHANGELOG.md`.

## 8.5 (14/12/2026): mensagem do WhatsApp mais enxuta
**Encaminhar / Enviar prioridades**: a mensagem começa com a saudação pela hora (**Bom dia / Boa tarde / Boa noite**) e o primeiro nome do técnico. O que é igual em todas as OS vai uma vez só no topo: técnico, tipo e status (quando iguais) e o aviso de atraso ("⚠️ Todas em atraso, priorizar!" ou "⚠️ 1 em atraso, priorizar!"). Cada OS vem numerada só com o que muda (tipo e status se forem diferentes, prazo, cliente, endereço, justificativa da prioridade). Sai a linha repetida "*PRIORIDADE*" em Enviar prioridades e "Atraso: Sim/Não". Quando a mensagem é dividida, as partes seguintes dizem "parte 2 de 3" sem repetir a saudação. O **Copiar** de uma OS continua igual.
**Arquivos**: `js/util.js`, `js/manual-dados.js`, `sw.js`, `CHANGELOG.md`.

## 8.4 (14/12/2026): visual novo e 4 estilos de fundo
**Visual novo (padrão, tema escuro)**, seguindo a referência "Painel Corujito em Neon": cards com cor própria (Geral roxo, Infolink azul, DNET laranja, Giganet verde, Jebnet rosa; Em atraso vermelho, Em play e Concluídos verde, Sem técnico e Remarcações azul; na Produção cada card na sua cor), com degradê, borda luminosa e curva no canto. Na Produção a curva é a série real dos últimos 7 dias. Fundo com brilhos e ondas, menu ativo, abas e botões principais em degradê roxo-azul, painéis com borda luminosa e login no mesmo padrão. O Curujito segue a cor de destaque, sem mudar o formato.
**Estilo de fundo** (Exibição › Estilo de fundo e no menu do Tema): **Midnight Navy** (padrão: #071426 · #0B1930 · #102344), **Graphite Dark** (#101318 · #191F29 · #252D39), **Black Amethyst** (#090711 · #17102B · #251344) e **Deep Ocean** (#071719 · #0B252C · #103640). As cores de destaque continuam e combinam com qualquer fundo. Guardado no aparelho e aplicado antes de a tela aparecer. Tema claro não muda.
**Servidor**: não mudou.
**Arquivos**: `index.html`, `styles.css`, `js/tema.js`, `js/visual.js`, `js/util.js`, `js/painel.js`, `sw.js`, `CHANGELOG.md`.

## 8.3 (14/12/2026): cor de destaque à escolha
**Cor de destaque**: em Exibição › Cor de destaque (menu lateral) e no menu do Tema (celular), escolha entre **Azul** (padrão), **Roxo**, **Rosa**, **Laranja**, **Verde** e **Grafite** (tudo em cinza neutro, sem brilho colorido; Curujito prateado). Muda o destaque do app inteiro (botões, menu ativo, cards, molduras neon, faixa de situação, login), nos temas escuro e claro. O **Curujito** troca de cor junto (logo, login e ícone da aba). As cores de alerta continuam fixas (vermelho atraso, âmbar atenção, verde ok). A escolha fica guardada no aparelho e é aplicada antes de a tela aparecer.
**Por dentro**: as cores de destaque do `styles.css` viraram `hsl()` que gira para a matiz escolhida (`--ah0`/`--ahk`); com Azul o visual é idêntico ao da 8.2 (conferido pixel a pixel). Novas imagens `icons/curujito-<cor>-96/192.webp` e `icons/icon-<cor>-192.png` (roxo, rosa, laranja, verde, grafite).
**Servidor**: não mudou.
**Arquivos**: `index.html`, `styles.css`, `js/tema.js`, `js/visual.js`, `sw.js`, `icons/` (15 imagens novas), `CHANGELOG.md`.

## 8.2 (13/12/2026): faixa de situação no padrão do site
**Faixa "Escala de ... · em escala · extra" / "Produção de hoje" / "Filtro: ..."** (Produção, Backlog e Roteirizador): saiu o cartão verde chapado e entrou o painel neon igual ao resto do site: fundo escuro com moldura e cantos neon, ícone em bloco azul, divisória ao lado do título, "Atualizado em" com bolinha de situação e o tempo da última sincronização numa pílula (verde até 30 min, âmbar de 31 a 60 min, vermelha acima de 60). "Voltar para hoje" em botão contornado. Tema claro acompanha.
**Servidor**: não mudou.
**Arquivos**: `styles.css`, `sw.js`, `CHANGELOG.md`.

## 8.1 (13/12/2026): colunas da Produção, linha do técnico e filtro de dias na Escala
**Produção · Colunas** (só gestores e controlador): botão **Colunas** ao lado de Visão Geral / Detalhes / Ranking para ocultar ou mostrar Status, OS Hoje (ou GPS), Concluídas, Em Aberto, Produtividade, Remarcações e Ações. O Técnico fica sempre. A escolha fica guardada neste aparelho; o número no botão mostra quantas estão ocultas e "Mostrar todas" volta ao padrão. As colunas que sobram ocupam a largura toda.
**Produção · embaixo do nome**: a função fica numa linha (com o selo Escala / Extra ao lado) e os alertas vão para a linha de baixo, com texto: "1 atraso", "2 prioridades" (antes eram só ícone e número, misturados com a função).
**Escala · nomes sem corte**: no celular os cards do dia ficam 2 por linha (o último inteiro) e mostram o nome completo (Trabalhando, Extras, Folga, Day off, Férias / afastados); Equipe e Ordenar ficam um por linha, com o texto inteiro.
**Escala · filtro de dias**: Todos os dias · Seg a sex · Fim de semana. Vale para a Grade (só as colunas desses dias; Trab. e Folgas contam só esses dias) e para o Calendário (no fim de semana, sábado e domingo lado a lado). O dia escolhido pula para o 1º dia visível. A escolha fica guardada.
**Servidor**: não mudou (não precisa colar o Codigo.gs).
**Arquivos**: `index.html`, `js/painel.js`, `js/escala.js`, `styles.css`, `sw.js`, `CHANGELOG.md`.

## 8.0 (13/12/2026): GPS Frota (rastreio ZUQ)
**GPS Frota** (só gestores: coordenador, supervisor e controlador): novo item no menu lateral e no menu ☰. Página com o resumo da frota (Veículos, Em movimento, Parados ligados, Desligados, Saíram hoje, Sem sinal; cada card filtra a lista), busca por técnico, placa, bairro ou cidade e, para cada técnico: placa, situação do veículo, bairro · cidade, "posição há X min", **hora em que saiu de casa** (1ª vez que o carro ligou ou andou no dia) e botão para ver no Google Maps. Atualiza sozinha a cada 1 min enquanto está aberta.
**Produção**: para gestores, a coluna **OS Hoje virou GPS**: bairro em cima e, embaixo, "Saiu 07:30 · cidade", com bolinha de situação (verde andando, âmbar parado ligado, cinza desligado, vazada sem sinal). No celular a linha fica discreta logo abaixo do nome e do status. Tocar na célula abre o local no mapa. O técnico continua vendo OS Hoje.
**Sem o token da ZUQ** o app fica exatamente como na 7.9 (coluna OS Hoje), e a página GPS Frota mostra como configurar.
**Servidor (`gs/Codigo.gs`) mudou**: nova ação `gps` (lê a API ZUQ Performance com cache de 1 min, bairro/cidade pelo Google Maps com cache de 6 h, saída do dia com cache), coluna **Placa** lida na aba Técnicos e a função de editor `testarZuq()`. Contrato app × servidor continua `API_VER = 2` (com o servidor antigo o GPS só não aparece).
**Configuração (uma vez)**: (1) aba Técnicos: coluna **Placa** (ex.: ABC-1D23; traço, espaço e minúsculas não importam); (2) Apps Script › Configurações do projeto › Propriedades do script › `ZUQ_TOKEN` = token da API ZUQ (nunca no GitHub); (3) cole o Codigo.gs, salve e rode `testarZuq()` (autorize o acesso a serviço externo quando o Google pedir); (4) Implantar › Gerenciar implantações › Editar › Nova versão. Não precisa rodar `instalarGatilhos()`.
**Arquivos**: `gs/Codigo.gs`, `js/gps.js` (novo), `js/painel.js`, `js/visual.js`, `js/util.js`, `js/api.js`, `index.html`, `styles.css`, `sw.js`, `testes-locais/run.js`, `testes-locais/v80.js` (novo), `.github/workflows/testes.yml`, `README.md`, `CHANGELOG.md`.

## 7.9 (13/12/2026): "Aplicar filtros" confiável em todos os aparelhos
**Aplicar filtros / Equipes**: o envio das janelas de filtro agora é tratado pelo próprio app em todos os navegadores. Em alguns aparelhos (apps instalados em certos Android e navegadores antigos) o "Aplicar" recarregava a página e o filtro se perdia.
**Retorno visível**: ao aplicar aparece um aviso rápido no rodapé ("Filtros aplicados · Dezembro de 2026 · Minha equipe"; ou "Nada mudou nos filtros").
**Codigo.gs**: só o comentário do cabeçalho corrigido para "versão 7.1" (o código não mudou; não precisa republicar).
**Arquivos**: `js/util.js`, `js/filtros.js`, `js/backlog.js`, `styles.css`, `sw.js`, `gs/Codigo.gs` (comentário), `CHANGELOG.md`.

## 7.8 (10/12/2026): aviso de servidor só quando importa
**Aviso "O servidor está sendo atualizado"**: só aparece quando falha algo essencial (login, Produção ou Backlog) com um servidor de versão anterior, e some sozinho em 10 s (depois de fechado, não volta por 5 min). Funções extras que o servidor antigo não tem (Curva do dia, minigráficos, histórico) ficam apenas ocultas, sem aviso. Antes o aviso aparecia a cada função extra e ficava preso na tela.
**Lembrete**: para ter tudo da 7.1 em diante (Curva do dia, senhas mais fortes, resumo do fim do dia), a implantação usada pelo app precisa estar com o `gs/Codigo.gs` atual: Implantar › Gerenciar implantações › Editar › Nova versão.
**Servidor**: não mudou.
**Arquivos**: `js/util.js`, `sw.js`, `CHANGELOG.md`.

## 7.7 (10/12/2026): card selecionado bem visível
**Card selecionado** (1º toque filtra, 2º toque volta): borda neon mais grossa, brilho forte, fundo levemente aceso, card um pouco elevado e selo ✓ no canto. A cor acompanha o card (vermelho em Em atraso, verde em Em play / Concluídos hoje, âmbar em Pendências, cor da empresa nos cards de empresa). Enquanto um card está selecionado, os outros do mesmo grupo ficam apagados (continuam clicáveis). Vale para os cards da Produção, Backlog, Roteirizador, empresas e blocos do Detalhes.
**Roteirizador**: "Sem técnico" (visão padrão) deixou de aparecer como selecionado sem ninguém ter tocado.
**Servidor**: não mudou (não precisa colar o Codigo.gs).
**Arquivos**: `styles.css`, `js/roteirizador.js`, `sw.js`, `CHANGELOG.md`.

## 7.6 (10/12/2026): nova disposição dos cards
**Mesma anatomia em todos os cards**: (1) ícone em bloco + nome inteiro (quebra em até 2 linhas, sem "…"); (2) número em destaque, com as barras dos últimos 7 dias à direita no computador; (3) detalhe ou variação em pílula embaixo.
**Celular**: Produção (gestor), Backlog e Roteirizador com 2 cards por linha (o card que sobra ocupa a linha inteira); técnico com Pendências / Instalações / Play em 3 colunas com ícone, nome inteiro e número; cards de empresa com o nome inteiro.
**Servidor**: não mudou (não precisa colar o Codigo.gs).
**Arquivos**: `styles.css`, `sw.js`, `CHANGELOG.md`.

## 7.5 (10/12/2026): estilo "painel neon" em toda a aplicação
**Cards** (Produção, Backlog, Roteirizador, Detalhes, técnico): borda neon com brilho, filetes diagonais nos cantos, ícone em bloco com degradê, título em maiúsculas com divisória vertical, número grande, variação em "pílula" (verde = alta, vermelha = queda) e barras dos últimos 7 dias onde há dado real. Cards de alerta mantêm a cor da situação (vermelho, âmbar, verde); empresas mantêm a cor delas.
**Restante da aplicação**: painéis (Técnicos, blocos do Backlog, Roteirizador, Carga da equipe, Curva do dia, Próxima OS, Detalhes), menu lateral, janelas, login, cartões de OS (moldura mais leve), abas selecionadas em degradê neon, campos com borda neon ao focar e barra inferior do celular no mesmo padrão. Tema claro: mesma moldura, sem o brilho escuro.
**Servidor**: não mudou (não precisa colar o Codigo.gs).
**Arquivos**: `styles.css`, `sw.js`, `CHANGELOG.md`.

## 7.4 (10/12/2026): paleta Neon Cyber Blue
**Nova paleta** (futurista, digital, vibrante): fundo #05080F com grade digital sutil, superfícies #0B1220, linhas #142B48, destaque em degradê #008CFF → #00C8FF e neon #00C8FF em ícones, links, minigráficos e Curva do dia. Login com cartão de borda neon e botão Entrar em degradê. Tema claro: só o azul de destaque mudou. Vermelho, verde, âmbar e as cores das empresas continuam com o mesmo significado. Cor do app instalado (barra do navegador) #05080F.
**Empresas do Backlog com o mesmo ícone** (o que era do DNET); o card Geral mantém a grade.
**Servidor**: não mudou (não precisa colar o Codigo.gs).
**Arquivos**: `styles.css`, `index.html`, `manifest.webmanifest`, `sw.js`, `js/backlog.js`, `CHANGELOG.md`.

## 7.3 (10/12/2026): design mais limpo
**Menu lateral à esquerda** (computador), recolhível pela seta. **[removido]** a coruja antes do título das telas no computador (a marca já está no menu); com o menu recolhido e no celular ela continua no topo.
**Menos azul cheio**: no Roteirizador o azul cheio fica só em "Agendar sugestões"; os "Agendar" dos cartões têm contorno.
**Roteirizador**: a coluna principal (empresas, filtros e OS) fica num painel, como o painel Técnicos da Produção; os grupos por cidade/bairro ficam mais leves dentro dele.
**Cartões dos blocos** (Detalhes da Produção, Remarcações, Em atraso, Prioridades, Vencendo em 4h): fundo neutro; a cor fica no ícone, no número e na barra.
**Rótulos sem caixa alta** nos cards ("Técnicos Ativos" em vez de "TÉCNICOS ATIVOS"), um pouco maiores. Nomes das empresas continuam em maiúsculas.
**Servidor**: não mudou (não precisa colar o Codigo.gs).
**Arquivos**: `styles.css`, `sw.js`, `js/roteirizador.js`, `CHANGELOG.md`.

## 7.2 (10/12/2026): telas no mesmo padrão e Roteirizador ajustado
**Escala, Buscar protocolo e Tipos de OS abrem como página**, igual a Produção, Backlog e Roteirizador: ocupam a área da tela, o menu lateral continua ativo e marca a tela atual, sem fundo escurecido e sem o X. Topo com a coruja e o título no mesmo tamanho das outras telas. Para sair, escolha outra tela no menu (ou na barra inferior, no celular). **[removido]** o modo "janela por cima" dessas três telas.
**Roteirizador**: cards de resumo mais baixos; card com valor 0 sem cor de alerta; "Definir regiões" sem a moldura tracejada (faixa âmbar no topo); cartão da OS com borda neutra e a cor só na faixa da esquerda (situação do prazo); Prioridade indicada só pela etiqueta ★ (saiu o contorno roxo); "Carga da equipe" com o título numa linha e a dica embaixo.
**Servidor**: não mudou (não precisa colar o Codigo.gs). **Publicar**: suba `styles.css`, `sw.js` e `js/` (util, escala, rastreio, navegacao, roteirizador, visual, barra, api).
**Arquivos**: `styles.css`, `sw.js`, `js/util.js`, `js/escala.js`, `js/rastreio.js`, `js/navegacao.js`, `js/roteirizador.js`, `js/visual.js`, `js/barra.js`, `js/api.js`, `testes-locais/ui-smoke.py`, `CHANGELOG.md`.

## 7.1 (10/12/2026): análise aplicada (design, desempenho, segurança e novidades)
**Minigráficos reais**: os gráficos dos cards eram desenhados com números aleatórios (sempre subindo, até em "Remarcações 0" e "Gap −2,5"). **[removido]** o desenho inventado. **[substituído]** por barras dos **últimos 7 dias de verdade** (mesma ação do Histórico, no escopo do usuário; a última barra é hoje, parcial) em **OS Concluídas**, **Técnicos Ativos** e **Produtividade** (média por técnico) e no card **Gap** do técnico. Passar o mouse no card mostra os valores. Os outros cards ficaram sem gráfico.
**Cards com cor só quando significa algo**: fundo neutro, sem degradê nem brilho, ícone no azul de destaque. Vermelho, âmbar e verde só em Em atraso, Gap, Pendências, Em play e Concluídos hoje; com valor **0** o card volta ao neutro. Empresas do Backlog mantêm a cor da empresa (só no ícone e na faixa).
**Celular · Produção**: os 6 cards viraram uma **faixa compacta de 3 colunas**: os técnicos aparecem já na primeira tela. Sem a aba Prioridades, o card Prioridades **some** (antes mostrava "sem a aba Prioridades" para todo mundo).
**Celular · Backlog**: a **lista de OS vem logo depois da busca**; os gráficos (Por tipo, Por status, Tempo de atraso, Por cidade, Por técnico, Comparativo) ficam recolhidos no botão **Ver análise do backlog**. Cards de empresa mais baixos.
**Sem linhas zeradas**: Por tipo de OS e o Comparativo por empresa escondem os tipos com 0 (botão "Mostrar N tipos zerados").
**Textos**: plural certo ("1 agendada", "1 ativo · 1 concluída"); "↑ 100% do time" sem a seta (não é tendência); cards de empresa sem "↑ 0 em atraso" em vermelho ("nenhuma em atraso"); "OS hoje" diz "+1 vs ontem"; o aviso "sem validade oficial para premiação" foi para o rodapé da tela (continua no login e no Sobre).
**Login no tema claro**: o login segue o tema escolhido (ou o do aparelho).
**Mais leve**: mascote em WebP (293 KB → 9 KB no login, 25 KB → 4 KB no topo), ícones do app comprimidos (−80%), o conteúdo do Manual (75 KB) só carrega ao abrir a Ajuda. `styles.css` limpo de regras mortas e declarações sobrescritas (sem mudar o visual: conferido tela a tela). **[removido]** `js/sw.js` (cópia antiga), `manual/js/` (cópia antiga do manual), `http.log`. A arte original da coruja foi para `docs/arte/`.
**Atualizar mais leve no servidor**: o "Atualizar" relê só as abas de **cadastro** (Técnicos, Supervisor, Config, Metas, Escala, Prioridades...). Encerramentos e Base_Abertos seguem o carimbo do Sincronismo (dado novo vale na hora em que a planilha sincroniza). Vários técnicos puxando para atualizar não fazem mais a planilha inteira ser relida.
**Contrato de versão**: toda resposta do servidor leva `api`. Se o app e o servidor estiverem em versões diferentes durante a publicação, aparece "O servidor está sendo atualizado" ou "O sistema foi atualizado · Atualizar app" em vez de erro de login.
**Erros**: o usuário vê "Não foi possível concluir agora... (código E…)"; o detalhe técnico fica só na aba **Erros**, com o mesmo código.
**Senhas**: hash com **4.000 iterações** (era 1.000). Quem entra com hash antigo ou senha ainda em texto é **regravado sozinho** no login (mesma senha, mantém a marca de troca obrigatória).
**Arquivamento** (`arquivarAntigos`) em lote: antes era uma chamada à planilha por linha e podia estourar o tempo do Apps Script.
**Novidades**
- **Curva do dia** (aba Detalhes, gestores e controlador): concluídas hora a hora × a média dos últimos 10 dias do mesmo tipo, com a linha da meta e "no ritmo de hoje, o dia fecha perto de N". Nova ação `curvaDia`.
- **OS vencendo em menos de 1 h**: aviso forte (uma vez por OS) no sino e no navegador. Para gestores o backlog se atualiza a cada 10 min em segundo plano para o aviso sair na hora.
- **Resumo do fim do dia por e-mail** (`resumoDiarioEmail`, reescrito): antes saía às 7h30, com o dia vazio. Agora sai depois do fim do expediente, com os mesmos números do painel: concluídas × meta, gap, quem mais concluiu, quem não concluiu e o backlog (abertas, em atraso, sem técnico, remarcadas), em HTML. Config: **Resumo email (Sim/Nao)** e **Resumo email horario**.
- **Técnico · Próxima OS**: cartão na Produção com a OS em execução (ou a de prazo mais próximo), protocolo copiável, endereço, botão **Rota** (Google Maps) e **Ver a OS**.
**Testes**: `testes-locais/v71.js` (novo) e `testes-locais/ui-smoke.py` (novo, teste de tela: 3 perfis, claro e escuro, celular e computador), ambos na verificação automática do GitHub.
**Publicar**: cole o `gs/Codigo.gs` e publique **nova versão**; suba o front inteiro (`index.html`, `styles.css`, `sw.js`, `js/`, `icons/`); no editor rode **`instalarGatilhos()`** uma vez (muda o horário do resumo por e-mail).
**Arquivos**: `gs/Codigo.gs`, `index.html`, `styles.css`, `sw.js`, `js/config.js`, `js/util.js`, `js/painel.js`, `js/backlog.js`, `js/producao.js`, `js/visual.js`, `js/manual.js`, `js/notificacoes.js`, `icons/` (curujito-192.webp e curujito-96.webp novos; curujito.png e curujito-128.png saíram), `testes-locais/run.js`, `testes-locais/e2e.js`, `testes-locais/v71.js`, `testes-locais/ui-smoke.py`, `.github/workflows/testes.yml`, `README.md`, `CHANGELOG.md`.

## 7.0 (10/12/2026): "Atualizar" sincroniza tudo com a planilha · Escala completa
**Atualizar de verdade**: antes, ativar ou desativar um técnico (coluna Ativo da aba Técnicos) só aparecia depois de fechar e abrir o app, porque o servidor guardava as abas Técnicos, Supervisor, Config, Metas, Escala e Prioridades por até 5 min e o botão só pedia de novo o que estava guardado. Agora o botão **Atualizar** (Produção, Backlog e Roteirizador), o **puxar para atualizar** e o novo Atualizar da Escala mandam `fresco=1`: o servidor relê **todas** as abas direto da planilha (no máx. 1 releitura a cada 15 s, compartilhada pelos pedidos do mesmo toque). Se a tela já estava carregando, ela recarrega de novo ao terminar; o Backlog também é atualizado, e as outras telas (Produção, Roteirizador, Escala) recarregam ao abrir. A atualização automática continua igual.
**Escala**: abre na hora com a última escala guardada no aparelho e se atualiza sozinha (também ao reabrir depois de 1 min); botões **Atualizar** e **Exportar o mês (CSV)** no topo, com "atualizada às hh:mm"; bloco **Pontos de atenção**: técnicos com **7+ dias seguidos sem folga** (conta também o fim do mês anterior), **dias com cobertura baixa** (menos de 75% da média de trabalhando dos dias úteis ou dos fins de semana/feriados do mês) e **técnicos ativos fora da aba Escala**, cada um tocável para filtrar ou ir ao dia; **Ordenar** (equipe e nome, nome, mais dias de trabalho, mais folgas, maior sequência); busca também pela equipe; na grade, coluna **Seq.** (maior sequência sem folga), destaque vermelho a partir do 7º dia seguido e rodapé fixo **Trabalhando** com a quantidade de cada dia; no calendário, alerta nos dias de cobertura baixa; **ficha do técnico** (toque no nome): dias de trabalho, folgas, maior sequência, sábados e domingos trabalhados, próxima folga, totais por tipo e o mês dele em calendário, com Copiar; **painel do dia** com "x de y trabalhando", aviso de cobertura baixa, selo do dia de sequência, **Copiar** e **Compartilhar** (WhatsApp, e-mail...); teclado: ← → trocam o dia e PageUp/PageDown o mês.
Servidor: `cacheFresco()` e o campo `seqAnt` por técnico em `escalaCal`. **Cole o `gs/Codigo.gs` e publique nova versão da implantação.**
**Arquivos**: `gs/Codigo.gs`, `index.html`, `styles.css`, `sw.js`, `js/util.js`, `js/navegacao.js`, `js/filtros.js`, `js/barra.js`, `js/roteirizador.js`, `js/escala.js`, `testes-locais/v70.js` (novo), `.github/workflows/testes.yml`, `CHANGELOG.md`.

## 6.9 (09/12/2026): Produção por tipo com os tipos de OS
No bloco **Produção por tipo** (Detalhes da Produção, gestor e controlador) os cards agora são: **Instalação**, **Reativação** (tipo com "Reativação"), **Manutenção** (tipo com "Pendência"), **Transferência** (tipo com "Transferência"), **Inst. repetidor** (instalação de repetidor), **Outros** (o que não entrou nos anteriores) e **Cancelados** (OS com status **CANCELADO**, como antes). Saíram Reab. Inst., Prest. de contas e Reab. prest. contas. Os cards de tipo contam as OS concluídas (somam o total de Concluídos; OS concluída de tipo Cancelamento entra em Outros); tocar abre os técnicos de cada tipo.
Servidor: nova função `tipoProducao()` (ordem: Transferência, Reativação, Instalação de repetidor, Instalação, Pendência, Outros) e o campo `tpProd` por técnico. **Cole o `gs/Codigo.gs` e publique nova versão da implantação.**
**Arquivos**: `gs/Codigo.gs`, `js/producao.js`, `sw.js`, `testes-locais/v69.js` (novo), `.github/workflows/testes.yml`, `CHANGELOG.md`.

## 6.8 (09/12/2026): Detalhes da Produção (gestor e controlador) no padrão Remarcações
A aba **Detalhes** do painel Técnicos (supervisor, coordenador e controlador) virou blocos no padrão do bloco Remarcações do Backlog: cada bloco com ícone, título e contagem, e cartões coloridos com número, %, detalhe e barra. **Tocar num cartão abre logo abaixo a lista dos técnicos daquele grupo** (iniciais, equipe, situação e barra de progresso); tocar no técnico abre a ficha dele; tocar de novo (ou no X) fecha.
Blocos: **Resultado da equipe** (Concluídos e % da meta, Gap, Técnicos ativos, Média por técnico × meta por técnico, Média por dia trabalhado, Projeção do dia), **Técnicos por meta** (barra + Abaixo da Meta I a Meta IV, com quanto falta para a próxima meta), **Situação do dia** (Em atenção, Em observação, Normal, Acima), **Quem precisa de atenção** (Perto da próxima meta, Abaixo da Meta I, Sem agenda e sem conclusão + listas Mais perto da próxima meta e Abaixo da Meta I · maior distância), **Play e agenda** (Em play, Ociosos, Agenda concluída, Sem OS, Concluídos em atraso), **Produção por tipo** (com os técnicos que mais fizeram cada tipo), **Prioridades** (Pendentes, Atendidas, atendidas por dia) e **Escala**. A aba Detalhes do técnico não mudou.
**Arquivos**: `js/producao.js`, `styles.css`, `sw.js`, `gs/Codigo.gs` (só a versão), `CHANGELOG.md`.

## 6.7 (09/12/2026): Backlog mais enxuto, Encaminhar novo, escolher as outras equipes na Produção
**Backlog · cards**: saíram **OS abertas** (o mesmo número do card Geral) e **Taxa de atraso**; a taxa agora aparece dentro do card **Em atraso** ("x% do total"). Ficaram Em atraso, Em play, Sem técnico, Concluídos hoje e Remarcações. Nas telas de concluídas e de prioridades nada mudou.
**Backlog · bloco da busca**: a faixa dos filtros ativos (OS no filtro, Equipe, Limpar, Enviar prioridades, Encaminhar, Ver lista) passou para dentro do bloco da busca; **Equipes** e **Ordenar** com o mesmo tamanho.
**Encaminhar e Enviar prioridades**: tela nova: resumo (OS, técnicos, sem contato), um cartão por técnico com iniciais, quantidade e situação do WhatsApp (cadastrado / sem contato), botão verde de enviar e **Copiar texto**; quem não tem contato vai para o fim. Em Enviar prioridades: "Todas", contador "x de y" e a lista de OS (com cliente, bairro e cidade) que abre e fecha pela setinha.
**Produção · Ver outras equipes (supervisor)**: a lista fica sempre em **blocos por supervisor** (a equipe dele primeiro), mesmo ordenando por coluna; cada bloco abre e fecha pela seta. Nova barra **Outras equipes** acima do painel Técnicos: escolha quais supervisores ver (o supervisor logado não aparece na lista: a equipe dele sempre vem), com Todas, Nenhuma e Recolher / Expandir equipes.
**Servidor**: só a versão em `gs/Codigo.gs` (opcional colar).
**Arquivos**: `index.html`, `styles.css`, `sw.js`, `js/backlog.js`, `js/util.js`, `js/painel.js`, `js/producao.js`, `gs/Codigo.gs`, `CHANGELOG.md`.

## 6.6 (09/12/2026): Backlog com os blocos Em atraso e Vencendo em 4h
**Bloco Em atraso** (abre ao tocar no card Em atraso ou Taxa de atraso, no padrão do bloco Remarcações): **Em play** (atrasadas em play), **Não iniciadas** (fora do play, com técnico), **Prioridades** (atrasadas com pedido de prioridade) e **Sem técnico** (atrasadas sem nenhum técnico), com quantidade, %, técnicos e barra; tocar num cartão mostra só aquelas OS (tocar de novo volta).
**Bloco Vencendo em 4h** (sempre visível, logo abaixo de Prioridades): total, Em play, Não iniciadas, Prioridades e Sem técnico, e a lista **Por horário** (até 1h, 1 a 2h, 2 a 3h, 3 a 4h). Tocar leva a tela toda só para aquelas OS, como os cards.
**Chips de situação removidos**: saíram os botões abaixo da busca (Todas, Em atraso, Atrasadas em play, Atrasadas fora do play, Prioridades, Em play, Sem técnico, Vencem em 4h); os cards e os blocos fazem esse papel.
**Servidor**: só a versão em `gs/Codigo.gs` (opcional colar).
**Arquivos**: `index.html`, `styles.css`, `sw.js`, `js/backlog.js`, `gs/Codigo.gs`, `CHANGELOG.md`.

## 6.5 (09/12/2026): status dos técnicos, atualização mais rápida, Backlog mais organizado
**Status do técnico (painel Técnicos)**: **Em Play** = iniciou alguma OS · **Ocioso** = tem OS na caixa, mas não está executando nenhuma · **Sem OS** = nada agendado. O status **"Sem base" saiu** (aparecia para quem ainda não tinha encerramento, mesmo em execução). Folga, Day off, Férias e Afastado continuam vindo da escala do dia.
**Atualizar mais rápido**: o servidor não lê nem converte de novo a mesma aba no mesmo pedido; os dados com o carimbo da aba Sincronismo ficam guardados 5 min (antes 1 min) — quando a planilha sincroniza o carimbo muda e o dado novo vale na hora; com o gatilho `gatilhoRegistro` rodando, a tela não faz mais o registro dos encerramentos durante o pedido.
**Puxar para atualizar (celular)**: no lugar da frase aparece o símbolo de atualizar, que gira conforme o dedo desce; ao soltar ele fica girando até os dados chegarem e some, com a página voltando ao normal.
**Backlog · busca e filtros**: busca, Equipes, Ordenar e os chips de situação num painel só; cada chip com a cor da situação (atraso vermelho, em play verde, prioridades roxo...), contagem em selo e o marcado preenchido na cor; no celular os chips ficam numa linha que rola para o lado. "Vencem em 4h:" sem os dois-pontos.
**Backlog · Prioridades**: no mesmo padrão do bloco Remarcações (cartões com número, %, detalhe e barra; lista das atendidas por dia embaixo).
**Backlog · Por técnico**: na mesma linha de Por tipo de OS e Por status (computador); Tempo de atraso e Por cidade na linha de baixo.
**Menu lateral**: saiu o item **Início** (era o mesmo que Produção); Produção ficou na posição dela.
**Servidor em um arquivo só**: a pasta `gs/` agora tem só o `gs/Codigo.gs` (todos os .gs juntos, em seções). No Apps Script deixe um único arquivo, cole o Codigo.gs inteiro e publique nova versão da implantação. Os testes locais (`testes-locais/run.js`) leem esse arquivo.
**Arquivos**: `gs/Codigo.gs`, `testes-locais/run.js`, `README.md`, `index.html`, `styles.css`, `sw.js`, `js/painel.js`, `js/backlog.js`, `js/navegacao.js`, `CHANGELOG.md`.

## 6.4 (09/12/2026): retrabalho pela DT Conclusão, preferência de OS no Roteirizador, cards Remarcações
**Regra do retrabalho (reabertura no mesmo dia)**: a coluna "Data última reabertura" **deixou de ser usada**. Agora o sistema olha a coluna **DT Conclusão**: se a mesma OS (mesmo Código; sem Código, o Protocolo) tem **mais de um encerramento no mesmo dia**, o **1º encerramento do dia conta em Concluídos** (e na meta) e **cada encerramento seguinte conta como retrabalho** em Reab. Inst. / Reab. Pend. (mesmo que a coluna Reabertura venha 0). Assim a OS conta uma vez em Concluídos e também nas reaberturas. OS com um único encerramento no dia e Reabertura = 1 segue a regra de antes (registro do sistema `Encerramentos_Registro`; sem registro, só reabertura). Vale na Produção, Concluídos de hoje do Backlog, Roteirizador, histórico/ranking e Buscar protocolo (que mostra "A OS teve N encerramentos neste dia (horários); este é o Xº").
**Roteirizador · preferência de OS por técnico**: em **Técnicos e regiões** cada técnico ganhou o campo **Preferência de OS** (gestor e controlador definem): **Misto** = qualquer OS, menos PJ e condomínio · **Instalador** = 1º instalações, 2º as demais (sem PJ nem condomínio) · **Condomínio** = 1º PJ e condomínio, 2º instalações e transferências, 3º demais serviços. **Automático** usa o Tipo da aba Técnicos. Na sugestão, entre os técnicos da região, vence quem tem a OS como preferência primária (depois secundária, terciária; depois região e carga). OS de PJ / condomínio ganham a etiqueta **PJ** ou **Condomínio** no cartão; a sugestão mostra o nível (preferência primária, secundária...) e o seletor de técnico mostra "1ª pref." / "fora do perfil". Gravado na aba nova **Roteirizador_Perfis** (criada sozinha). Como o sistema reconhece PJ e condomínio: termos no tipo, categorias (cat_1 a cat_5), equipe e nome do cliente (`ROT_TERMOS_COND`, `ROT_TERMOS_PJ`, `ROT_CLIENTE_PJ` em `gs/Roteirizador.gs`).
**Backlog · Ordens de serviço**: campo **Ordenar** no próprio bloco (o mesmo do topo, os dois ficam iguais), com **Técnico (A a Z)**; ordenada por técnico, cada técnico ganha um título com o nome e a quantidade de OS.
**Backlog · card Remarcações**: novo card (por último na fila de cards). Tocar nele funciona como os outros cards (a tela toda mostra só as OS remarcadas; tocar de novo volta) e abre o bloco **Remarcações** com **Tratamento Infra** × **Demais motivos** (quantidade, %, em atraso, técnicos; tocar filtra) e a lista dos motivos. Remarcada = status Remarcação, Reagendado ou Tratamento Infra (`STATUS_REMARCADA` em `gs/Producao.gs`). Se a Base_Abertos tiver uma coluna com "motivo" no nome (ex.: `motivo_remarcacao`), ela vira o motivo detalhado e aparece no cartão da OS.
**Produção · card Remarcações** (supervisor, controlador e coordenador): OS remarcadas na agenda dos técnicos, com "x infra · y demais"; tocar mostra só os técnicos com remarcações. No celular fica logo abaixo de Técnicos Ativos e OS Concluídas, na largura do card Produtividade. A coluna Remarcações do painel Técnicos (computador) continua como antes (só status Remarcação).
**Servidor**: `gs/Producao.gs`, `gs/Rastreio.gs`, `gs/Roteirizador.gs`, `gs/Backlog.gs`, `gs/Code.gs`, `gs/Config.gs`. **Cole os seis e publique nova versão da implantação.**
**Servidor em um arquivo só (opcional)**: `gs-unico/Codigo.gs` junta todos os .gs, na ordem certa. No Apps Script, apague os .gs antigos, deixe um só arquivo, cole o Codigo.gs inteiro e publique. Nas próximas versões basta colar esse arquivo de novo.
**Arquivos**: os seis `.gs` acima, `index.html`, `styles.css`, `sw.js`, `js/backlog.js`, `js/roteirizador.js`, `js/producao.js`, `js/painel.js`, `testes-locais/v62.js`, `testes-locais/v64.js` (novo), `testes-locais/roteirizador.js`, `.github/workflows/testes.yml`, `CHANGELOG.md`.

## 6.3 (07/12/2026): coluna Remarcações no painel Técnicos (computador)
**Painel Técnicos — visualização no computador (supervisor, controlador e coordenador)**: a coluna **Tempo Médio** foi trocada pela coluna **Remarcações** (OS agendadas com o técnico com status Remarcação; clique no número para ver a lista; dá para ordenar pelo cabeçalho). Na coluna **Ações** ficou só o botão **Desempenho** (saiu a setinha). No celular nada mudou.
**Técnico · Demais informações**: em **Reabertura Instalações** e **Reabertura Pendências** o ícone fica centralizado em cima do nome, e o nome numa linha só.
**Servidor**: só a versão em `gs/Config.gs` (opcional colar).
**Arquivos**: `js/painel.js`, `styles.css`, `sw.js`, `gs/Config.gs`, `CHANGELOG.md`.

## 6.2 (07/12/2026): reabertura no mesmo dia conta como concluída; protocolo correto
**Regra da reabertura**: a OS reaberta e encerrada de novo **no mesmo dia** do primeiro encerramento continua contando em **Concluídos** (e na meta) e também em **Reab. Inst. / Reab. Pend.**. Reaberta em outro dia: segue só em reaberturas, como antes. Vale na Produção, nos Concluídos de hoje do Backlog, no Roteirizador, no histórico/ranking, no resumo por e-mail e na Buscar protocolo.
**Como o sistema sabe o primeiro encerramento** (as duas formas): (1) **registro do sistema** — nova aba `Encerramentos_Registro` (criada sozinha) guarda o primeiro encerramento de cada OS que aparece em Encerramentos_Hoje com Reabertura = 0; atualiza pela tela (no máximo a cada 5 min) e pelo gatilho `gatilhoRegistro` (a cada 10 min; rode `instalarGatilhos()` uma vez); guarda 60 dias. (2) **planilha** — se a coluna "Data última reabertura" vier preenchida, a reabertura no mesmo dia da conclusão conta. O registro só vale daqui para frente (encerramentos anteriores a 6.2 não têm o horário da manhã guardado).
**Protocolo correto**: as abas de encerramentos passam a ler a coluna **Protocolo** (antes o sistema mostrava o "Código" interno, ex.: 4407948 no lugar de 20263978613). Corrigido na Buscar protocolo (Técnico e dia mostra o protocolo; a busca aceita protocolo ou código), nas listas de Concluídos / Reaberturas e nos Concluídos de hoje do Backlog. As prioridades passam a ser achadas também pelo Protocolo.
**Servidor**: `gs/Producao.gs`, `gs/Rastreio.gs`, `gs/Backlog.gs`, `gs/Roteirizador.gs`, `gs/Gestao.gs`, `gs/Prioridades.gs`, `gs/Config.gs`. **Cole os sete, publique nova versão e rode `instalarGatilhos()` uma vez.**
**Arquivos**: os sete `.gs` acima, `js/rastreio.js`, `sw.js`, `testes-locais/v62.js`, `.github/workflows/testes.yml`, `CHANGELOG.md`.

## 6.1 (07/12/2026): Buscar protocolo e Tipos de OS
**Buscar protocolo** (menu lateral e menu ☰, todos os perfis): cole um ou vários protocolos e veja, para cada um, se está encerrado (aba Encerramentos ou Encerramentos de hoje), quem encerrou, data e hora, tipo, status, reabertura, cliente, cidade/bairro e equipe, se **contou como concluído** e, quando não contou, o **motivo** (reabertura, prestação de contas/combustível, tipo não contabilizado, status diferente de ENCERRAMENTO, atendente fora da aba Técnicos ou inativo, sem data, linha repetida). Mostra também se a OS ainda está aberta na base. Aba **Técnico e dia**: todos os encerramentos do técnico num dia, quantos contaram e por que os outros não, e encerramentos com o nome escrito parecido. Técnico só vê as OS dele; supervisor/controlador a equipe; coordenador as equipes do filtro.
**Tipos de OS** (Configurações, só gestores): todos os tipos encontrados nas abas de encerramentos e na base de abertos, com quantas foram encerradas, quantas contaram, reabertas, canceladas e abertas, a regra de cada um (Concluído · Instalação, Concluído · Pendência, Fora de Concluídos, Não contabilizado), onde entra no Backlog e as listas configuradas (TIPOS_NAO_CONTAM, TIPOS_SEMPRE_CONTAM, TIPOS_FORA_BACKLOG).
**Correções da 6.1**: o botão Fechar de Buscar protocolo não funcionava (o id repetia o de outro botão do Roteirizador); o campo Técnico da aba Técnico e dia agora traz a lista do servidor (aba Técnicos, no alcance do perfil), mesmo sem a Produção carregada.
**Correção do topo fixo (6.0)**: o menu ☰ voltou a abrir por cima da tela (o recorte do topo fixo escondia o menu) e rola por dentro quando é maior que a tela.
**Servidor**: novo `gs/Rastreio.gs` (ações `rastrear` e `tiposOS`), rota em `gs/Code.gs`, versão em `gs/Config.gs`. **Crie o arquivo Rastreio no Apps Script, cole os três e publique nova versão da implantação.**
**Arquivos**: `index.html`, `styles.css`, `sw.js`, `js/rastreio.js` (novo), `js/visual.js`, `gs/Rastreio.gs` (novo), `gs/Code.gs`, `gs/Config.gs`, `testes-locais/run.js`, `testes-locais/v61.js`, `.github/workflows/testes.yml`, `README.md`, `CHANGELOG.md`.

## 6.0 (07/12/2026): topo fixo, sem barra de rolagem, cards num só padrão
**Backlog**: saiu a faixa "Prioridades / Atualizado em / há X min" (a hora continua no "Atualizado em" do topo).
**Barra de rolagem**: escondida em todas as telas (a página continua rolando com o dedo, a roda do mouse ou o trackpad). A grade da Escala mantém a rolagem lateral.
**Topo fixo**: título, "Atualizado em" e os botões (tela cheia, atualizar, sino, tema e menu) ficam presos no alto ao rolar, como o menu lateral, no computador e no celular.
**Cards**: todos os cards (Produção, técnico, Backlog, Roteirizador e Escala) seguem o padrão dos cards de empresa do Backlog (Geral, Infolink...): fundo escuro tingido pela cor do card, borda colorida, filete luminoso em cima, ícone em quadrado colorido, nome em maiúsculas, número grande e gráfico na cor do card.
**Servidor**: só a versão em `gs/Config.gs` (opcional colar).
**Arquivos**: `styles.css`, `sw.js`, `js/backlog.js`, `gs/Config.gs`, `CHANGELOG.md`.

## 5.9 (07/12/2026): tela Escala, status Em Play / Ocioso
**Status do técnico (painel Técnicos)**: **Em Play** quando ele iniciou alguma OS; **Ocioso** quando não. Folga, Day off, Férias e Afastado continuam vindo da escala do dia. Saiu a linha da hora embaixo do status.
**Técnicos Ativos**: o total é sempre a equipe inteira, inclusive quem está de folga, day off, férias ou afastado (ex.: 15 / 19, e não 15 / 15).
**Abas do painel**: tocar de novo em **Detalhes** ou **Ranking** desmarca e volta para a **Visão Geral**.
**Escala (nova tela)**: no menu lateral (computador) e no menu ☰ (celular), só para supervisor, controlador e coordenador (o técnico não vê). Mostra o mês inteiro da aba Escala: cards do dia escolhido (Trabalhando, Extras, Folga, Day off, Férias/afastados — tocar filtra), busca por técnico, escolha de equipe (coordenador ou "Ver outras equipes"), visão **Grade** (técnicos × dias, com o código de cada dia, fins de semana/feriados destacados, totais de trabalho e folga no mês) e **Calendário** (mês com os totais de cada dia), navegação de mês e dia, botão Hoje e o painel do dia com quem está em cada situação.
**Servidor**: nova ação `escalaCal` (`gs/Escala.gs` + rota em `gs/Code.gs`); `gs/Config.gs` com a versão. **Cole os três e publique nova versão da implantação.**
**Arquivos**: `index.html`, `styles.css`, `sw.js`, `js/escala.js` (novo), `js/painel.js`, `js/visual.js`, `gs/Escala.gs`, `gs/Code.gs`, `gs/Config.gs`, `testes-locais/v59.js`, `.github/workflows/testes.yml`, `CHANGELOG.md`.

## 5.8 (07/12/2026): visual novo (painel de operações)
**Visual geral (Produção, Backlog e Roteirizador; computador e celular; tema escuro e claro)**: fundo azul-marinho, cartões em degradê com ícone, título, número grande, tendência e gráfico; seções no mesmo painel com ícone em destaque; abas e chips em pílula; menu lateral flutuante com o item atual em azul; botão de tela cheia no topo (computador). O ícone (coruja) e os nomes continuam os mesmos.
**Produção (supervisor, controlador e coordenador)**: cards do topo trocados por **Técnicos Ativos** (x / total e % do time), **OS Concluídas** (vs ontem), **Em Andamento** (em play e agendadas), **Prioridades** (pendentes na agenda) e **Produtividade** (% da meta e Gap). Tocar num card mostra só aqueles técnicos.
**Painel Técnicos** com as abas **Visão Geral** (tabela), **Detalhes** (o antigo "Mais detalhes") e **Ranking**. Colunas: Técnico (iniciais, nome e tipo), **Status** (pelo Play: Em campo / Agendado / Agenda concluída / Sem agenda / fora da escala, com a hora do último encerramento), **OS Hoje** (concluídas + em aberto, com a diferença para ontem), **Concluídas**, **Em Aberto**, **Produtividade** (anel com % da meta), **Tempo Médio** (média entre encerramentos seguidos no mesmo dia) e **Ações** (desempenho e OS do técnico). Colunas ordenáveis; agrupa por equipe na ordem padrão. No celular cada técnico vira um cartão. Reaberturas, Instalação e Pendência saíram da linha e ficam ao abrir o técnico.
**Técnico**: a tela dele (cards + Demais informações) continua igual, só com o acabamento novo.
**Servidor**: `tmMed` e `ultEnc` por técnico (`gs/Producao.gs`); `gs/Config.gs` com a versão. **Cole os dois e publique nova versão da implantação.** O Tempo Médio só aparece quando a data de conclusão da planilha traz a hora.
**Arquivos**: `index.html`, `styles.css`, `sw.js`, `js/painel.js` (novo), `js/producao.js`, `gs/Producao.gs`, `gs/Config.gs`, `testes-locais/v58.js`, `.github/workflows/testes.yml`, `CHANGELOG.md`.

## 5.7 (07/12/2026): técnico com "Demais informações", supervisor vê outras equipes, celular sem botão Atualizar
**Celular**: saiu o botão Atualizar; puxar a tela para baixo atualiza a tela aberta (e deixa as outras marcadas para atualizar ao abrir; o Backlog atualiza junto por causa do sino). Ao puxar, o zoom volta ao tamanho normal. Corrigido o zoom que ficava "torto" (tela menor que o celular): nada mais passa da largura da tela (o cartão de OS do Roteirizador empurrava a página) e, ao soltar o zoom perto de 100%, a tela encaixa de volta.
**Supervisor**: nova opção **Ver outras equipes** no menu ☰ da Produção (e no menu lateral, em Exibição). Ligada, mostra todas as equipes e libera Filtros > Equipes para escolher; desligada, volta só à equipe dele. Vale só para a Produção. O servidor só aceita outras equipes com a opção ligada (`outras=1`).
**Técnico (Produção)**: a tabela deu lugar ao painel **Demais informações** (recolhível): Em Caixa, Prioridades e Remarcações; embaixo Reabertura Instalações e Reabertura Pendências. Tudo clicável: Concluídos, Gap (metas e desempenho), Pendências, Instalações e Play nos cards; e cada número do painel abre as OS daquele número.
**Servidor**: `remarc` (OS agendadas com o técnico com status Remarcação), lista de reaberturas (`detalhe` com `lista=reab`), categoria `cat` nas OS concluídas, `escopoProducao` (supervisor com `outras=1`). **É preciso colar o `gs/Producao.gs` novo (e o `gs/Config.gs`) e publicar nova versão da implantação.**
**Arquivos**: `index.html`, `styles.css`, `sw.js`, `js/api.js`, `js/util.js`, `js/filtros.js`, `js/barra.js`, `js/producao.js`, `js/navegacao.js`, `js/visual.js`, `gs/Producao.gs`, `gs/Config.gs`, `testes-locais/v57.js`, `.github/workflows/testes.yml`, `CHANGELOG.md`.

## 5.6 (07/12/2026): telas mais limpas e pasta gs/
**Backlog**: ao tocar em Concluídos não aparece mais a faixa "OS concluídas hoje / Atualizado em / há X min" (a barra "Voltar às abertas" continua).
**Produção**: saíram as abas Todos / Abaixo da meta / Em play / Pendências; os cards continuam filtrando.
**Roteirizador**: saiu a faixa "OS em aberto sem técnico / Base atualizada em".
**Técnico no celular**: Concluídos e Gap lado a lado, do mesmo tamanho.
**Roteirizador**: saiu a legenda abaixo do título ("N OS sem técnico · N técnicos"); "Definir regiões" virou um card ao lado dos outros (celular, tablet e computador), com o número de técnicos sem região.
**Menu lateral (computador)**: seta na borda para ocultar ou mostrar; a escolha fica guardada no aparelho.
**Organização**: os arquivos `.gs` foram para a pasta `gs/` (só no repositório; no Apps Script nada muda). `testes-locais/run.js` passou a lê-los de lá.
**Arquivos**: `index.html`, `styles.css`, `sw.js`, `js/backlog.js`, `js/roteirizador.js`, `js/visual.js`, `js/manual-dados.js`, `manual/js/manual-dados.js`, `gs/*.gs` (só movidos), `testes-locais/run.js`, `README.md`, `docs/`, `CHANGELOG.md`.

## 5.5.2 (05/12/2026): título do Backlog limpo
**Backlog / Minhas OS**: saiu a linha abaixo do título ("Todas as empresas · N OS abertas" e, no técnico, "Agendadas para você"); os números continuam nos cards.
**Arquivos**: `styles.css`, `sw.js`, `CHANGELOG.md`.

## 5.5.1 (05/12/2026): nome do app instalado
**App instalado**: o nome no ícone (Android, iPhone e computador) passou a ser **Curujito** (`manifest.webmanifest` e metas `application-name` / `apple-mobile-web-app-title`). A aba do navegador continua mostrando a tela (Produção, Backlog, Roteirizador).
**Arquivos**: `index.html`, `manifest.webmanifest`, `sw.js`, `CHANGELOG.md`.

## 5.5 (05/12/2026): cards do celular, nome "Produção" e "Concluídos" por extenso
**Celular**: os cards do Backlog e do Roteirizador (Em atraso, Taxa de atraso, OS abertas, Em play, Sem técnico, Concluídos hoje, Pendentes, Técnicos, Cidades…) não cortam mais o texto: ícone e número em cima, nome inteiro embaixo. No computador nada mudou.
**Nome**: "Produção Parcial" virou **Produção** no topo, na aba do navegador, no Modo TV, no Sobre e no nome do app instalado. Na tela de login o título saiu (fica a marca CURUJITO).
**Lista**: cabeçalho **Concluídos** por extenso também para supervisor, coordenador e controlador (como no técnico).
**Arquivos**: `index.html`, `styles.css`, `js/api.js`, `js/tv.js`, `manifest.webmanifest`, `sw.js`, `CHANGELOG.md`.

## 5.4.1 (05/12/2026): barra inferior do técnico
**Técnico (celular)**: na barra inferior, o botão ao lado de Filtros passou de "Backlog" para **Minhas OS** (igual ao menu). Demais perfis continuam com "Backlog".
**Arquivos**: `index.html`, `sw.js`, `CHANGELOG.md`.

## 5.4 (05/12/2026): ajustes no acesso do técnico
**Técnico**: saiu o card **Ativos** da Produção; na lista, o cabeçalho ao lado de Play mostra **Concluídos** por extenso (no celular era "Concl."). No celular, o "Atualizado em" começa alinhado ao título (Produção Parcial, Minhas OS…), em todos os perfis.
**Avisar OS perto de vencer**: o botão saiu da tela do Backlog/Minhas OS e virou opção do menu: no menu lateral fica em **Configurações** (junto de Notificações) para todos os perfis, e no menu ☰ do celular fica junto de Notificações. Aparece enquanto o navegador ainda não tiver recebido a permissão de aviso (mesma regra do botão antigo).
**Arquivos**: `index.html`, `styles.css`, `js/api.js`, `js/visual.js`, `js/notificacoes.js`, `sw.js`, `CHANGELOG.md`. Nenhum `.gs` mudou.

## 5.3 (05/12/2026): menu ☰ dentro do menu lateral, Backlog sem o card de atualização e marca centralizada
**Menu lateral** (computador): o menu ☰ saiu do topo e todas as opções foram para o menu lateral, organizadas em grupos que abrem e fecham (um aberto por vez, lembrado no aparelho): Início, Backlog/Minhas OS, Produção, Roteirizador · **Relatórios** (Quem está logado, Histórico e ranking, Exportar CSV, Imprimir ou salvar PDF) · **Exibição** (Mostrar todos da escala, Equipes do backlog, Aparência, Tema Auto/Claro/Escuro direto no menu, Modo TV) · **Configurações** (Notificações, WhatsApp do Encaminhar, Instalar aplicativo, Atualizar versão) · **Ajuda** (Manual, Sobre). **Sair** fica ao lado do usuário, no rodapé. Cada perfil continua vendo só o que já via. No celular o ☰ continua igual.
**Backlog**: o card "OS em aberto / Atualizado em" saiu; a hora da última atualização da base de abertos fica discreta no "Atualizado em" do topo, com "há X min" e o ponto verde/âmbar/vermelho (igual à Produção). As telas de Concluídas hoje e Prioridades continuam com a faixa.
**Topo**: coruja e título (Produção Parcial, Backlog, Minhas OS, Roteirizador) centralizados na vertical, lado a lado.
**Arquivos**: `index.html`, `styles.css`, `js/visual.js`, `js/backlog.js`, `sw.js`, `CHANGELOG.md`. Nenhum `.gs` mudou.

## 5.2 (05/12/2026): sino com lista de notificações, menu à direita e tela principal mais limpa
**Notificações**: o sino abre a lista de notificações (OS que vencem em 4 h e técnicos/equipes abaixo da projeção da Meta I), com **Ler todas**, **Excluir** (uma ou todas) e **Ativar/Desativar notificações**. Tocar numa notificação abre a OS ou o técnico. O número do sino mostra as não lidas. Lidas e excluídas ficam guardadas no aparelho, por usuário (3 dias).
**Tema no celular**: o seletor Automático/Claro/Escuro abria fora da tela; agora abre sempre dentro da área visível.
**Menu**: o ☰ foi para o lado direito em todas as telas e o menu lateral do computador foi para a direita. Quem está logado aparece só no menu (topo do ☰ no celular e rodapé do menu lateral no computador), não mais embaixo do título.
**Topo**: coruja e "Produção Parcial" alinhados pela linha dos pés da coruja. O card "Produção de hoje" saiu; a hora da última atualização fica discreta no "Atualizado em" (com "há X min" e o ponto verde/âmbar/vermelho conforme a idade da sincronização). Filtros de outro período continuam mostrando a faixa com "Voltar para hoje".
**Aviso** "Dados do sistema, sem validade oficial para premiação": só no acesso do técnico.
**Escala do dia**: o card "Mostrar todos" saiu da tela principal e virou um liga/desliga no menu lateral (computador) e no menu ☰ (Exibição).
**Alerta de meta**: o card amarelo saiu da tela principal; o aviso está na lista do sino.
**Tabela** (computador): cabeçalhos sem abreviação ("Reabertura / Instalação", "Reabertura / Pendência"); nova coluna **Em Caixa** antes de Concluídos (OS em aberto na agenda do técnico, cores: 0 a 2 vermelho, 3 laranja, 4 e 5 verde, acima de 5 azul; tocar no valor lista as OS; ordenável pelo cabeçalho). No celular o valor aparece no resumo recolhível da linha. Saíram os chips Ativos / Concl. / Meta / Gap da linha da equipe (os números continuam nos cards).
**Arquivos**: `index.html`, `styles.css`, `js/notificacoes.js` (novo), `js/producao.js`, `js/visual.js`, `js/alertas.js`, `js/api.js`, `js/tema.js`, `sw.js`, `CHANGELOG.md`. Nenhum `.gs` mudou.

## 5.1 (05/12/2026): mascote CURUJITO
**Marca**: a coruja **CURUJITO** (recortada da imagem original, com fundo transparente) entrou no lugar do G. INFO DIGITAL no menu lateral (coruja + **CURUJITO** e, abaixo, **Gestão Inteligente**), no topo de todas as telas (Produção, Backlog/Minhas OS e Roteirizador) e no login (acima de "Produção Parcial").
**Ícone do aplicativo**: a coruja sem fundo (`icons/icon-192.png`, `icons/icon-512.png`, também usada na aba do navegador); versões com fundo midnight para o ícone adaptável do Android (`icon-maskable-512.png`) e para o iPhone (`apple-touch-icon.png`), que exigem fundo. Arquivos da mascote: `icons/curujito.png` (512) e `icons/curujito-128.png`.
**Arquivos**: `index.html`, `styles.css`, `icons/*`, `sw.js`, `CHANGELOG.md`. Nenhum `.gs` mudou.

## 5.0 (05/12/2026): visual Midnight Blue e menu do técnico mais enxuto
**Visual**: fundo midnight blue, azul elétrico na navegação e nas ações, cards com profundidade e gráficos discretos. Cada empresa tem cor e ícone próprios no card (GERAL roxo, INFOLINK azul, DNET laranja, GIGANET verde-água, JEBNET rosa). Os indicadores do Backlog e da Produção ganharam fundo na cor do significado (atraso vermelho, taxa âmbar, play verde-água, concluídos verde). Tabela, chips e botões no mesmo padrão. O tema claro continua funcionando.
**Menu lateral** (computador): Início, Backlog (Minhas OS para o técnico), Produção, Roteirizador, Equipe (Quem está logado), Relatórios (Histórico e ranking) e Configurações (Aparência), com o usuário logado no rodapé. No celular continua a barra inferior.
**Topo**: menu ☰ à esquerda, "Atualizado em HH:MM" com ponto verde (âmbar quando são dados guardados), Atualizar, sino com o número de OS que vencem em 4 h (toque abre o Backlog já filtrado) e lua para alternar claro/escuro.
**Login** novo: fundo com ondas e pontos, cartão com brilho azul, ícones e textos de ajuda nos campos, sem a marca G. INFO.
**Ícone do aplicativo**: novo, hexágono azul.
**Técnico**: no menu ☰ saiu a seção **Dados** inteira (Exportar CSV, Imprimir, Histórico e ranking); em Exibição saíram **WhatsApp do Encaminhar** e **Modo TV**; **Backlog** passou a se chamar **Minhas OS**.
**Arquivos**: `index.html`, `styles.css`, `js/visual.js` (novo), `js/util.js`, `js/backlog.js`, `js/tema.js`, `manifest.webmanifest`, `icons/*`, `sw.js`, `CHANGELOG.md`. Nenhum `.gs` mudou.

## 4.9 (05/12/2026): Roteirizador e Encaminhar lembrando o WhatsApp
**Encaminhar**: na primeira vez o sistema pergunta se o WhatsApp abre pelo **Aplicativo** (WhatsApp Desktop / app do celular) ou pelo **WhatsApp Web**. A escolha fica salva no aparelho e, nas próximas, o Encaminhar abre **direto na conversa do técnico**, sem a página intermediária do wa.me (o WhatsApp Web reaproveita sempre a mesma aba). Para trocar: menu ☰ › **WhatsApp do Encaminhar**. Vale para todos os botões Encaminhar (cartão, detalhe da OS, listas, prioridades, Play).
**Roteirizador** (menu ☰; só **coordenador, supervisor e controlador**; o técnico não vê o item e o servidor recusa o acesso):
- **A agendar**: OS em aberto sem técnico (responsável vazio, AGENDAMENTO ou ROTEIRIZADOR), com resumo clicável (sem técnico, em atraso, com sugestão, sem região, prioridades), empresas com as cores do Backlog, filtros por categoria, cidade e bairro, busca, agrupamento (cidade, bairro, empresa, categoria, técnico sugerido) e ordenação. Protocolo copiável com um toque, igual ao Backlog; "…" abre o detalhe da OS.
- **Sugestão do técnico mais viável** em cada OS: escalado hoje (aba Escala) › atende o bairro › atende a cidade › menor carga (OS na carteira + agendadas aqui) › abaixo do **limite por técnico**. A distribuição é feita em conjunto (cada OS sugerida conta na carga do técnico), então a lista sai balanceada. Dá para trocar o técnico em cada OS (lista ordenada: na região, outros, fora da escala).
- **Agendar** (uma OS, o grupo ou todas as sugestões): grava na aba **Roteirizador_Agenda** e **copia o protocolo** para agendar no sistema de origem. Não deixa duas pessoas agendarem a mesma OS (opção "Agendar mesmo assim"). Aviso com **Enviar ao técnico** e **Desfazer**.
- **Carga da equipe**: barra por técnico (carteira, agendadas aqui, sugeridas, limite); tocar mostra só as OS sugeridas para ele. Coordenador escolhe a equipe.
- **Técnicos e regiões**: carga, atraso, vencem hoje, concluídas hoje e escala de cada técnico; **editar regiões** (cidade inteira ou bairros, com a contagem de OS sem técnico); atalho **Bairros sem técnico na região** para atribuir com um toque. Grava na aba **Roteirizador_Regioes**.
- **Agendadas**: o que foi agendado hoje/ontem, por técnico, com "Aguardando o sistema" ou "No sistema", copiar todos os protocolos pendentes e encaminhar a cada técnico as OS dele.
**Arquivos**: `Roteirizador.gs` (novo), `Code.gs`, `index.html`, `styles.css`, `js/roteirizador.js` (novo), `js/util.js`, `js/backlog.js`, `js/navegacao.js`, `js/barra.js`, `js/main.js`, `js/login.js`, `js/api.js`, `sw.js`, `testes-locais/run.js`, `testes-locais/roteirizador.js` (novo), `README.md`, `CHANGELOG.md`.
**Publicar**: no Apps Script crie o arquivo **Roteirizador.gs**, atualize o **Code.gs** e faça uma nova versão da implantação; publique o front inteiro (com `js/roteirizador.js`). As abas Roteirizador_Regioes e Roteirizador_Agenda são criadas sozinhas na primeira gravação.

## 4.8 (04/12/2026): escala de todos os dias e protocolo copiável
**Escala**: a aba agora se chama **Escala** (antes Escala_FDS) e tem todos os dias. Legenda: **T** = trabalho, **F** = folga, **D.O.** = day off, **EXTRA** = extra, **FÉRIAS**, **INSS** / atestado / licença = afastado. O cabeçalho COLABORADOR pode estar em qualquer uma das 40 primeiras linhas; os cabeçalhos repetidos de cada bloco são pulados; só a janela de 120 dias para trás até 31 dias para a frente é lida (a aba tem o ano inteiro).
**Produção de um dia** (Hoje, Ontem ou um dia escolhido; supervisor, controlador e coordenador): a lista, os cards e o **Gap** mostram só os técnicos escalados no dia. Quem está de F, D.O., férias ou afastado sai, **a não ser que tenha produzido ou tenha OS em play** (aí continua, com o selo FOLGA / D.O. / FÉRIAS / AFASTADO). Técnico que não aparece na aba Escala continua na lista. Uma faixa acima do filtro rápido mostra quantos estão fora e o botão **Mostrar todos** (e **Só escalados** para voltar). O alerta de meta também ignora quem está fora da escala. Mês e períodos longos não mudam.
**Filtro Escala / extra**: lista só as datas de escala dos últimos 120 dias até 14 dias à frente.
**Protocolo**: o **#** saiu da frente do número da OS (cartão do Backlog, detalhe da OS, lista do Encaminhar, texto do WhatsApp e notificação). Um toque no protocolo (cartão do Backlog, detalhe da OS e cartões de Play/Concluídos da Produção) copia o número e mostra "Copiado ✓", sem abrir o cartão.
**Notificações (menu ☰, em Exibição, na Produção e no Backlog)**: item **Notificações** com chave de liga/desliga, que vale para os avisos de "OS perto do vencimento" e "Abaixo da meta" neste aparelho. Se o navegador ainda não perguntou, tocar pede a permissão e já liga; se o navegador bloqueou, o item mostra "Bloqueadas no navegador" e explica como liberar. O menu fica aberto ao tocar, para ver a chave mudar. A escolha fica salva no aparelho.
**Arquivos**: `Escala.gs`, `Producao.gs`, `Config.gs`, `index.html`, `styles.css`, `js/producao.js`, `js/alertas.js`, `js/util.js`, `js/backlog.js`, `js/api.js`, `js/tema.js`, `sw.js`, `README.md`, `CHANGELOG.md`.
**Publicar**: copie os 3 `.gs` alterados para o Apps Script e faça uma nova implantação; publique o front. Na planilha, a aba precisa se chamar exatamente **Escala**.

## 4.7 (04/12/2026): correção da rolagem nos Filtros e Equipes
**Correção**: os diálogos **Filtros** (Produção) e **Equipes** (Backlog) não rolavam: uma regra de CSS do 4.5 anulava o limite de altura e o conteúdo passava do tamanho da tela. Agora a folha tem a altura da tela, só o miolo rola (com o dedo, roda do mouse ou teclado) e o cabeçalho (X e Limpar) e o rodapé (resumo e Aplicar filtros) ficam sempre visíveis, inclusive com o calendário de Trocar mês aberto e com o teclado do celular aberto.
**Arquivos**: `styles.css`, `sw.js`, `CHANGELOG.md`. Nenhum `.gs` mudou.

## 4.6 (04/12/2026): Equipes do Backlog no mesmo modelo dos Filtros
**Equipes (Backlog)**: mesmo visual do novo diálogo de Filtros: um só X no topo com o link **Limpar** ao lado; seção **Supervisores** com texto de ajuda; rodapé fixo com o resumo do que está marcado ("Todas as equipes (2)", o nome de até duas equipes ou "3 de 5 equipes") e um único botão **Aplicar filtros**. No celular abre como folha de baixo para cima. Subtítulo conforme o perfil (coordenador: "Backlog das equipes marcadas"; supervisor/controlador: "Backlog das equipes que você acompanha"). A lista continua mostrando só as equipes que o usuário logado alcança; o técnico segue sem o botão.
**Arquivos**: `index.html`, `styles.css` (estilos do 4.5 agora pela classe `.fsheet`, usada pelos dois diálogos), `js/backlog.js`, `js/util.js`, `sw.js`, `CHANGELOG.md`. Nenhum `.gs` mudou.

## 4.5 (04/12/2026): Filtros da Produção reorganizados e adaptados a cada perfil
**Cabeçalho**: um só X para fechar (o "Fechar" duplicado saiu) e o **Limpar** virou um link discreto ao lado dele. Subtítulo conforme o perfil: coordenador "Período, equipes e ordenação"; supervisor/controlador "Período, técnicos e ordenação" (ou "Período e ordenação" quando não há escala); técnico "Período da sua produção".
**Seções numeradas** (só as que valem para quem está logado; numeração automática): **Período** → **Equipes** (só coordenador) → **Técnicos** (só quando há datas de escala/extra; nunca para o técnico) → **Ordenar por** (não aparece para o técnico).
**Período**: seletor único **Hoje / Mês / Outro dia**. Hoje mostra o ponto verde "atualizada ao vivo"; Mês mostra o mês escolhido com o link **Trocar mês** (abre o calendário, que continua aceitando vários meses ou dias); Outro dia mostra um campo de data. Visão salva com período antigo (7 dias, todo o período etc.) continua valendo e aparece descrita.
**Técnicos**: **Todos | Escala / extra**, com texto de ajuda que muda conforme a escolha; com mais de uma data de escala aparece o campo do dia. Escolher um período volta para Todos.
**Ordenar por**: três opções de marcar com uma linha de explicação (coordenador: Supervisor A–Z, Mais concluídos, Técnico A–Z; supervisor/controlador: Minha equipe, Mais concluídos, Técnico A–Z). Se a ordem atual veio do cabeçalho da tabela, ela aparece como quarta opção.
**Visões salvas** no fim, separadas por uma linha, com contador e campo + **Salvar** na mesma linha (não aparece para o técnico).
**Rodapé fixo** com o resumo do que está escolhido e um único botão **Aplicar filtros**. No celular o diálogo abre como folha de baixo para cima. Botões com 44 px ou mais; azul só no selecionado e na ação principal; temas escuro e claro.
**Arquivos**: `index.html`, `styles.css`, `js/filtros.js`, `js/visoes.js`, `js/util.js`, `sw.js`, `testes-locais/ui.py`, `CHANGELOG.md`. Nenhum `.gs` mudou.

## 4.4 (04/12/2026): celular mais limpo e cards da Produção clicáveis
**Celular, Produção (supervisor, controlador e coordenador)**: o campo **Pesquisar técnico** e o botão **Filtros** saíram da tela e viraram botões da barra inferior, na ordem Produção, Pesquisar, Filtros, Backlog. Tocar em Pesquisar abre o campo no topo já com o teclado; se a busca ficar vazia o campo some de novo, e com busca ativa o botão ganha um ponto azul. No Backlog o botão Pesquisar não aparece (ele tem a própria busca). Técnico e computador sem mudança.
**Todos os perfis**: os cards da Produção ficaram clicáveis como os do Backlog: Concluídos (técnicos com OS concluídas), Gap (abaixo da meta), Ativos, Pendências, Instalações e Play mostram só os técnicos daquele card; clicar de novo volta a Todos. Quando o filtro não encontra ninguém aparece "Limpar busca e filtros".
**Arquivos**: `index.html`, `styles.css`, `js/barra.js`, `js/producao.js`, `sw.js`, `CHANGELOG.md`. Nenhum `.gs` mudou.

## 4.3 (03/12/2026): acesso do técnico mais limpo
**Técnico**: sem os botões Encaminhar, Copiar e Exportar CSV; no Backlog (Minhas OS) só o card **Geral** (sem cards por empresa) e sem o comparativo por empresa; na Produção o card **Ativos** saiu e o **Gap** ocupa a largura do Concluídos; a linha do supervisor (Ativos, Concl., Meta, Gap) deixou de aparecer na lista. No celular o filtro saiu da tela e virou botão da barra inferior, **entre Produção e Backlog** (em todos os perfis a ordem agora é Produção, Filtros/Equipes, Backlog; no computador o filtro continua na tela).
**Todos os perfis**: o ícone do Backlog / Minhas OS no topo agora mostra as duas camadas, igual ao botão da barra inferior.
**Manual**: imagens e textos regenerados para essas mudanças.
**Arquivos**: `index.html`, `styles.css`, `js/backlog.js`, `js/producao.js`, `js/manual-dados.js`, `manual/img/*`, `sw.js`, `CHANGELOG.md`. Nenhum `.gs` mudou.

## 4.2 (03/12/2026): manual novo, todo atualizado
**Manual (tela)**: regenerado do zero com o visual atual, para os 4 perfis (coordenador 31 seções, supervisor 30, controlador 27, técnico 22), com bolinhas numeradas ligadas aos passos. Seções novas: Histórico e ranking, Aparência e passeio, Comentários e pedido de troca, Sessões, Auditoria, cartão da OS novo e Equipes.
**Correção**: no celular, a barra de busca do Backlog não encolhe mais ao lado do botão Equipes e da ordenação (os controles quebram de linha).
**Gerador**: `testes-locais/manual/` (`servidor-manual.js` com dados fictícios + `gerar_manual.py`) refaz as imagens e o `js/manual-dados.js` quando o visual mudar. Veja `testes-locais/LEIA.txt`.
**Arquivos**: `js/manual-dados.js`, `manual/img/*`, `styles.css`, `sw.js`, `CHANGELOG.md`. Nenhum `.gs` mudou.

## 4.1 (03/12/2026): cartão da OS padronizado e botão Equipes
**Design**: todo cartão de OS segue a mesma ordem: (1) protocolo e as ações Encaminhar e Copiar; (2) etiquetas de empresa, categoria e Em play; (3) cliente; (4) grade **Local / Técnico / Tipo** com rótulo fixo; (5) linha de situação (prazo, status, prioridade). O aviso "Em atraso" não se repete quando o prazo já diz "Atrasada há...". Valores longos viram reticências em vez de invadir o vizinho. **Botão Equipes** com a mesma altura e acabamento da busca e dos filtros (48 px, 52 px no computador); a ordenação voltou a ter a setinha.
**Arquivos**: `js/backlog.js` (`osCard`), `styles.css`, `sw.js`. Nenhum `.gs` mudou.

## 4.0 (03/12/2026): gestão (histórico, ranking, comentários, sessões, rotinas) mantendo o Google Planilhas
**Funcionalidade (tela)**: menu **Histórico e ranking** (14 a 90 dias): KPIs, gráfico diário acessível, tabela por dia/semana/mês, ranking de equipes e técnicos, taxa de reabertura, média por dia útil (fim de semana e aba Feriados fora), tendência e **Exportar CSV** (abre no Excel). Supervisor e coordenador ganham **Sessões** (desconectar alguém); coordenador ganha **Auditoria**. **Aparência**: tamanho do texto e densidade (por aparelho). **Passeio** no primeiro acesso. **Comentários e pedido de troca de técnico** em cada OS (só registro; a troca é feita no sistema de origem). Carregamento com esqueleto.
**Servidor (novo `Gestao.gs`)**: ações `tendencia`, `comentario`, `sessoes`, `auditoria`; aba **Erros** (todo erro do servidor); `arquivarAntigos` (aba Encerramentos_Arquivo); `backupPlanilha` (pasta no Drive, 8 últimas); `resumoDiarioEmail` (coluna Email nas abas Supervisor/Coordenador); `instalarGatilhos()` agenda tudo. **Publique o Code.gs e o Gestao.gs numa nova versão da implantação** e rode `instalarGatilhos()` uma vez.
**Infra**: CI do GitHub Actions (`.github/workflows/testes.yml`), pasta `docs/` (arquitetura, publicar e restaurar, modelo de aviso LGPD). Testes novos: `testes-locais/gestao.js` (21) e `ui3.py` (28).
**Arquivos**: `Gestao.gs`, `Code.gs`, `js/gestao.js`, `js/api.js`, `js/backlog.js`, `index.html`, `styles.css`, `sw.js`.

## 3.1 (03/12/2026): aviso de atraso no encaminhamento e botão Copiar no cartão da OS
**Funcionalidade**: toda OS em atraso passa a levar, logo abaixo do número, a linha **"OS EM ATRASO, PRIORIZAR!"** (em negrito, com ⚠️). Vale para Encaminhar (uma OS, lista, prioridades, agenda Play) e para Copiar resumo, porque os dois usam o mesmo texto (`osTexto` em `util.js`). OS sem atraso não mudam. Botão **Copiar** (ícone) ao lado do ícone de enviar no cartão de cada OS do Backlog; vira ✓ por 1,6 s ao copiar. **Correção**: a etiqueta de categoria da OS estava sem texto legível no visual novo.
**Arquivos**: `js/util.js`, `js/backlog.js`, `styles.css`, `sw.js`. Nenhum `.gs` mudou.

## 3.0 (03/12/2026): versão designer (só front-end)
**Design**: card-herói **Concluídos** com a meta do dia (barra, % e quanto falta); **Gap** com texto de situação; cartões menores de Ativos, Pendências, Instalações e Play. Técnicos com avatar de iniciais, selos junto ao nome, situação do Play e barra de progresso até a meta; grupo da equipe com chips (Ativos, Concl., Meta, Gap). Celular: cartão por técnico (Meta/Gap sob o nome, Play e Concluídos à direita) e barra inferior flutuante. Fonte **Inter** **[substituiu]** Barlow Semi Condensed.
**Funcionalidade**: abas rápidas **Todos / Abaixo da meta / Em play / Pendências** com contagem (respeitam busca e equipe; "Limpar busca e filtros" volta para Todos).
**Backlog**: **cada empresa com a sua cor** (faixa no topo do cartão, ponto no nome, barra e etiqueta nas OS), usando o matiz de `EMP_H`. Para trocar a cor de uma empresa, edite o número dela em `js/backlog.js`.
**Arquivos**: `index.html`, `styles.css` (seção VERSÃO DESIGNER), `js/producao.js`, `js/filtros.js`, `sw.js`; testes `testes-locais/ui.py` ajustados à nova ordem das colunas. Nenhum `.gs` mudou.

## 2.3 (03/12/2026): novo visual (só front-end)
**Design**: fundo e cartões neutros com um único azul de destaque; verde, âmbar e vermelho só onde significam algo (concluído, pendência, gap/atraso), em fundo suave com texto escuro (claro no tema escuro). **[substituído]** os blocos coloridos fortes, o brilho (glow) e o laranja da marca. KPIs: ícone em círculo, número grande e rótulo legível; só **Concluídos** e **Gap** (no Backlog, **Em atraso** e **Taxa de atraso**) ficam coloridos; no celular os cards ficam em 3 colunas. Tabela: cabeçalho discreto, Concluídos em pílula colorida e barra lateral com a situação da linha. Os dois temas usam a mesma paleta (tokens `--nv-*` no fim do `styles.css`): texto com 5,6:1 a 17,1:1 no claro e 6,0:1 a 16,2:1 no escuro (mínimo WCAG 4,5:1); bordas de campo com 3,6:1 e 4,3:1 (mínimo 3:1).
**Login**: passa a respeitar o tema claro/escuro; rótulo acima do campo; erro com ícone junto ao campo.
**Arquivos**: `styles.css` (seção NOVO VISUAL no fim), `index.html` (login e dois ícones em traço: `i-playo`, `i-tick`), `js/backlog.js` (ícones dos KPIs), `js/tema.js` (cor da barra do navegador), `sw.js` (versão). Nenhum `.gs` mudou: não precisa publicar nova versão do Apps Script. Teste `testes-locais/ui.py` atualizado para a nova regra dos KPIs.

## 2.2.1 (02/12/2026): Encaminhar achando o contato do técnico
**Correção**: o botão **Encaminhar** mostrava "Sem contato cadastrado" mesmo com o número na coluna F da aba Técnicos quando o nome do responsável na OS não era idêntico ao da aba (ex.: sobrenome a mais/a menos). `contatosTec` (Backlog.gs) agora tenta o nome idêntico e, se não achar, o técnico com o mesmo primeiro e último nome, só quando houver um único número possível. Nova função `diagnosticoContatos()` para rodar no editor do Apps Script: lista cada responsável das OS abertas e diz se achou o contato e por quê. Só o `Backlog.gs` mudou: publique **nova versão** da implantação.

## 2.2 (02/12/2026): Manual de utilização por perfil e ajustes de layout
**Funcionalidade**: item **Manual** no menu (Produção e Backlog) abre o manual com abas **Coordenador, Supervisor, Controlador e Técnico** (abre já no seu perfil), índice, passo a passo numerado e prints com marcações numeradas (os números da imagem são os do texto). Arquivos novos: `js/manual.js`, `js/manual-dados.js` (conteúdo) e `manual/img/` (prints com dados fictícios). Nenhum `.gs` mudou.
**Correções**: a barra do botão Fechar cobria o título dos diálogos (ex.: "Filtros"); título do Backlog quebrava e cortava botões; faixa de prioridades espremia a tela; diálogo de seleção de prioridades com estilo quebrado; botão ambíguo renomeado para **Enviar prioridades**.

## 2.1 (30/11/2026): Encaminhar pelo WhatsApp, botão Fechar no topo e prioridades no padrão das concluídas
**Funcionalidade**: coluna **F (Contato)** da aba Técnicos lida pelo servidor (`contato`, enviada só dos técnicos que aparecem na tela); botão **Encaminhar** (WhatsApp do técnico responsável) na listagem do Backlog, na faixa de filtros, na tela de Prioridades, no Play/Agendadas da Produção e no detalhe da OS (ao lado de Copiar); lista com mais de um técnico abre a escolha, cada técnico recebe só as OS dele (mensagens longas são divididas em partes). **[substituído]** o texto de "Copiar resumo" por um texto padrão organizado, o mesmo do Encaminhar (`osTexto` em `util.js`).
**Usabilidade**: botão **Fechar** fixo no canto superior direito de todos os diálogos (exceto troca obrigatória de senha e código de acesso); **[substituído]** o diálogo de Prioridades pela tela de Prioridades no padrão das OS concluídas (a página passa a mostrar só as prioridades; abas Pendentes, Atendidas, Sem registro; "Voltar às abertas"); card **OS abertas** clicável (zera os filtros, mantém a equipe e leva à lista); ícone de avião de papel em cada OS da lista (encaminha só aquela OS); botão **Prioridades** (encaminha só as prioridades pendentes, por técnico, marcando todas ou só algumas).

## 2.0 (28/11/2026): segurança, design, funcionalidade, usabilidade e documentação (28 prompts)
**Segurança**: login por POST com token de sessão (só o hash do token no servidor) **[substituiu]** GET com login/senha na URL; o aparelho não guarda mais a senha **[removido]** `dp_cred`, `dp_sessao`, `getCred`; senhas com hash e sal + `migrarSenhas()` e `definirSenha()`; **[removido]** `LOGIN_TESTE` (testes com usuário simulado); limite de 5 tentativas / 15 min; filtro de equipe no servidor (supervisor agora vê só a própria equipe); código dividido em arquivos (`.gs` e `js/`).
**Design**: tabela enxuta no celular (Técnico, Concluídos, Meta/Gap, Play; resto em resumo recolhível; no máximo 2 selos + "+N"); KPIs com Concluídos e Gap em destaque (Backlog: Em atraso e Taxa de atraso); **[removido]** a fonte IBM Plex (fica só a Barlow Semi Condensed); **[removido]** o rodapé nas telas (fica no login e em Sobre); tokens semânticos de cor; fallback de `color-mix`.
**Funcionalidade**: visões salvas (servidor + local, até 10); busca do Backlog por status e tipo (`status:atrasada`, `tipo:instalação`); Exportar e Imprimir **[saíram]** do diálogo de Filtros e foram para o menu; alerta de técnico abaixo da meta; intervalo de atualização por perfil e TV (aba Config) com "Atualizado em" e selo de defasagem; PWA; presença (Acessos) com cota monitorada.
**Usabilidade**: botão de atualizar fora do menu e menu em seções; barra inferior com "Filtros"/"Equipes" e contador; redefinição de senha pelo supervisor/coordenador com troca obrigatória; login com erros por campo; aviso de dados não oficiais em todas as telas e na impressão; Modo TV com dica, pausa e tempo da próxima tela; diálogos com trava de rolagem, foco e fallback para iOS.

---

# Histórico anterior (versões 1.x)

> Itens já **[removidos]**: o ranking com medalhas e a faixa vermelha "Dados sem atualizar há..." / chip "Dados de HH:MM" (removidos na versão de 21/11); "Salvar credenciais" virou "Salvar" e depois a senha deixou de ser guardada (2.0). O texto abaixo é o histórico original, mantido como estava.

# Produção Parcial — versão final (21 etapas do roteiro)

## O que tem na pasta
| Arquivo | Para quê | Onde colocar |
|---|---|---|
| `Code.gs` | Back-end (Apps Script) | Apps Script > cole no lugar do atual > **Implantar > Gerenciar implantações > Editar > Nova versão** |
| `index.html`, `styles.css`, `app.js` | Front-end | Suba **os três juntos**, na mesma pasta do site (GitHub Pages) |
| `backup-original/` | Seus arquivos de antes da Etapa 1 | Guarde para voltar atrás ou para a auditoria |

A configuração (`URL_PADRAO`, `URL_CSV`, `AUTO_MIN`) está no topo do `app.js`, com a mesma URL de antes. O Modo TV tem o seu bloco `TV_CFG` logo abaixo.

## Ordem para publicar (importante)
1. Publique o **Code.gs** primeiro (nova versão). O front novo funciona com o Code.gs antigo, mas só mostra tudo com o novo.
2. Suba os 3 arquivos do front.
3. No editor do Apps Script rode `testarClassificacao` e `testarNiveis` (devem terminar com "todos os ... casos OK") e `testarCache` (a 2ª leitura deve vir do cache).
4. Opcional, aba **Config**: linhas `Inicio expediente` e `Fim expediente` (ex.: 08:00 e 18:00). Sem elas o painel usa 08:00 e 18:00 para a projeção do dia.

## O que mudou, etapa por etapa
| # | Etapa | Resultado | Onde |
|---|---|---|---|
| 1 | Selo "Em atraso" | Play (executando e agendado) e Backlog, supervisor e técnico; tem texto e ícone | Code.gs `lerAbertos` (campos `atr`, `pz`); `seloAtraso()` |
| 2 | Concluídos hoje (Backlog) | KPI clicável (mouse, Enter, Espaço); chips de empresa, busca, lista por técnico | Code.gs `concluidosHojeDetalhe`; `abrirConcluidosHoje()` |
| 3 | Limpeza | URL antiga, 39 regras de CSS sem uso, `corSup`/`MATIZES`, 3 ícones sem uso, rodapé único (template). `dlgCodigo` mantido. Fontes: as duas ficam (IBM Plex é reserva na pilha) | |
| 4 | 3 arquivos | `index.html` + `styles.css` + `app.js`, mesma ordem de antes, tela idêntica | |
| 5 | CSS consolidado | 11 seções; 641 linhas viraram 1.327 (reformatado, uma regra por linha). Removidas 122 declarações que nunca valiam (mesmo seletor e propriedade, regra posterior sempre vence). 27 regras mudaram de seção para não alterar a cascata. Estilo calculado de todos os elementos conferido em 48 estados: idêntico | |
| 6 | Regras no servidor | `classificarOS`, `calcularNivel`, `nivelDia` no Code.gs; o front só recalcula se o Code.gs for o antigo. Testes `testarClassificacao` (12 casos) e `testarNiveis` (21 casos) | |
| 7 | Cache no servidor | CacheService só dos dados brutos, em pedaços de 30 mil caracteres, chave com o carimbo do Sincronismo, TTL 60 s (usuários/config/metas: 5 min). `limparCache()` e `testarCache()` | |
| 8 | Detalhes sob demanda | `leve=1`; ações `detalhe`, `os`, `concluidosHoje`; "Carregando..." com erro e "Tentar de novo" | |
| 9 | Cache local | Última resposta por usuário e filtro, "Dados de HH:MM, atualizando...", "dados de há X min", apaga ao sair, puxar para atualizar, aviso offline | |
| 10 | Ordenar pelo cabeçalho, vazios com ação, busca com destaque | Setinha, sincronizado com o menu; botões "Limpar busca e filtros" / "Limpar filtros"; destaque com `<mark>` sem innerHTML | |
| 11 | Ranking e equipes | Medalhas (empate = mesma medalha) e linha por equipe com Ativos, Concl., Meta e Gap, recolhível; KPIs somam tudo | |
| 12 | Gráfico por dia | SVG no diálogo do técnico, cores de nível, linhas Meta I a IV, toque mostra data e valor | |
| 13 | Comparativo e projeção | "+12% vs ontem" (toque alterna para a semana passada); projeção linear no técnico e em Mais detalhes | |
| 14 | Exportar e compartilhar | CSV (`;`, BOM, vírgula decimal) da Produção e do Backlog; imprimir/PDF em preto sobre branco; "Copiar resumo" + compartilhar | |
| 15 | Backlog por técnico | Bloco com "Sem técnico", filtro cruzado, "Ver todos"; some no perfil técnico | |
| 16 | Alertas | Faixa vermelha com a sincronização acima de 60 min; chip "Vencem em 4h"; contador no título da aba; notificação só se você aceitar | |
| 17 | Acessibilidade | Contraste, símbolo do nível (▼ ● ✔ ▲) e nível por extenso, tabela com roles corretos (nome do técnico é o botão), foco no título e retorno do foco, alvos de 44 px, animações só no que está ao vivo | |
| 18 | Tema claro | Todas as cores viraram variáveis; alternador Automático/Claro/Escuro (sol/lua); aplicado antes de pintar; escuro idêntico ao anterior | |
| 19 | Barra inferior | Até 520 px: Produção, Backlog e Filtros; some com diálogo ou teclado abertos; respeita a área segura | |
| 20 | Modo TV | Sem login na URL; relógio e "Atualizado em"; escala 1,4x; tela cheia; rotação a cada 30 s; rolagem automática; sai com Esc ou toque longo no canto superior direito e volta à tela e aos filtros de antes | |
| 21 | Auditoria | Veja abaixo | |

## Etapa 21: auditoria final
**Dados preservados** (original x final, mesmos dados simulados, celular e desktop): Reab. Inst., Reab. Pend., Instalação, Pendência, Concluídos, Play (4 estados), Meta/Gap, Ativos, Mais detalhes, filtros, cartões de empresa, 6 KPIs, chips, tipo, status, tempo de atraso, cidade, comparativo por empresa, lista e detalhe da OS (ligar, WhatsApp, mapa): **sem perda**. As únicas diferenças são os itens novos (medalha, "Exportar CSV", selo "Em atraso").
**Código:** sem erro no console; todo id usado no JS existe no HTML; nenhuma função definida e nunca chamada; `Code.gs` e `app.js` passam na checagem de sintaxe; 50 testes do servidor passam (resultado igual ao Code.gs original em todos os períodos e perfis, fora os campos novos).
**Compatibilidade:** front novo + Code.gs antigo funciona (sem comparativo, sem projeção, sem clique em Concluídos hoje, listas completas); Code.gs novo + front antigo também.
**Contraste:** ajustes no tema escuro: `#6b7da3`→`#7f93b8`, `#5d6c8c`→`#8396ba`, vermelho do chip `#ff4a55`→`#ff7a84`, botões azuis `#2f7bff`→`#1f63e6`, botão laranja do login clareado/escurecido para 4,5:1. Restam só 2 avisos que são falsos positivos (dias do calendário desabilitados) e KPIs coloridos no tema claro, conferidos a olho.

### Mudanças extras que você não pediu (pequenas, para o roteiro funcionar)
- `resolverUrl()` não faz mais um pedido extra ao Apps Script quando `URL_CSV` é igual a `URL_PADRAO` (era uma chamada a mais por requisição).
- `concluidosHojeItens` traz também `status: "Concluído"` para o cartão ficar igual ao dos Concluídos da Produção.
- Comparativo: cada técnico leva `cmpOntem`/`cmpSemana`, para a soma respeitar busca e equipes selecionadas.

### Riscos e o que NÃO consegui testar
- **Não testei com a sua planilha real nem no Apps Script de verdade.** Usei um simulador (50 testes) e navegador automatizado com dados fictícios. Faça o checklist abaixo com o seu login.
- Leitor de tela (TalkBack, VoiceOver, NVDA), notificações do navegador, tela cheia e rotação por 10 minutos em TV real: só dá para validar no aparelho.
- Cache do servidor: trocar senha ou meta demora até 5 minutos para valer (rode `limparCache()` para forçar).
- `color-mix` (KPIs do tema claro) pede navegador de 2023 em diante; em navegador antigo cai numa cor sólida escura.
- Medalhas: empate recebe a mesma medalha e a seguinte pula (1º, 1º, 3º). Se preferir sem pular, é uma linha em `medalhas()`.
- Projeção usa o relógio de Fortaleza do aparelho; aparece só depois de 1 h de expediente e antes do fim.

## Checklist rápido para você (nos 3 perfis: técnico, supervisor, coordenador)
1. Login, Sair e código de acesso (se ativo na aba Config).
2. Produção: KPIs, linhas, Play e Concluídos (cartões), Mais detalhes, todos os períodos e o calendário.
3. Backlog: cartões de empresa, KPIs, chips, tipo, status, atraso, cidade, comparativo, lista e detalhe da OS.
4. Selo "Em atraso", Concluídos hoje, "Por técnico", "Vencem em 4h", exportar CSV, tema claro, barra inferior no celular, Modo TV.

Fora deste roteiro, para depois: segurança (POST ou token, hash de senha, limite de tentativas, remover `LOGIN_TESTE`, filtro de equipe no servidor) e PWA.


---

# Novidades desta versão (pedido de 21/11/2026)

| Pedido | Resultado | Onde |
|---|---|---|
| Selo "Em atraso" ao lado do status (supervisor e técnico) | **Já estava nesta versão** (Etapa 1) e foi conferido: cartões do Play/agenda, lista e detalhe da OS do Backlog. Não foi alterado. | `seloAtraso()` |
| "Concluídos hoje" clicável no Backlog | **Já estava** (Etapa 2) e foi conferido. Não foi alterado. | `abrirConcluidosHoje()` |
| Atrasadas em Play x fora do Play (Backlog) | Dois chips novos: **Atrasadas em play** e **Atrasadas fora do play**, com contagem e filtro (respeitam empresa, supervisor e busca). | `blChips()`, `BLP.sit` |
| Prioridades | Nova aba **Prioridades** lida pelo `Code.gs`. OS marcada com selo violeta "Prioridade" no Backlog, no Play/agenda do técnico e nos concluídos; estrela com a quantidade na linha do técnico; bloco **Prioridades** no Backlog (pendentes, em atraso, atendidas hoje, 30 dias, atendidas por dia nos últimos 7 dias, lista); e linhas em "Mais detalhes" e no detalhe do técnico. | `lerPrioridades`, `situacaoPrioridades`, `blPrio()` |
| Aba Controlador | Novo perfil **controlador**: vê só a equipe do supervisor indicado (filtrado no servidor) e o **backlog geral**. | `autenticar`, `montar` |
| Detalhamento do técnico e do supervisor | Detalhe do técnico: bloco **Metas** com todas as metas (atingida ou quanto falta), barra, faixa atual e próxima; play, atrasadas e prioridades da agenda. "Mais detalhes": quantos técnicos em cada meta. | `blocoMetas()` |

## Regras das prioridades
- Cada linha da aba Prioridades é um pedido. O protocolo (só os dígitos) é cruzado com `protocolo_novo` (Base_Abertos) e `Código` (encerramentos). Mais de um pedido para a mesma OS conta como **uma** prioridade.
- **Pendente**: a OS ainda está na Base_Abertos. **Atendida**: tem ENCERRAMENTO no dia do primeiro pedido ou depois (conta no dia do encerramento). **Cancelada**: só tem CANCELADO. **Sem registro**: não está em nenhuma base (ex.: `#N/A`).
- Cabeçalho: a linha com "SOLICITANTE" (nas 15 primeiras linhas); a coluna do protocolo pode ficar sem título. "DT REQUIS." pode estar na linha de cima.
- **Atenção:** o histórico vem da própria aba. Se pedidos encerrados forem apagados dela, deixam de ser contados como atendidos.
- A tela mostra atendidas dos últimos 30 dias. Sem a aba Prioridades, nada some: só não aparecem as marcas.

## Aba Controlador
Colunas: Controlador | Supervisor | Login | Senha | Ativo. O nome em "Supervisor" precisa ser igual ao da aba Técnicos (acento e maiúsculas não importam). Quem está sem login/senha não consegue entrar.

## Para publicar
1. Cole o novo `Code.gs` e publique **nova versão** da implantação. 2. Suba `index.html`, `styles.css` e `app.js` juntos. 3. Rode `testarPrioridades` e `testarControlador` no editor. 4. `limparCache()` se quiser ver mudanças de planilha na hora.

Testado com simulador (dados fictícios + os pedidos reais da planilha) e navegador automatizado. **Não testado no Apps Script real nem com a sua planilha completa.**

---

# Novidades (escala, login e acessos)

| Pedido | Resultado | Onde |
|---|---|---|
| Aba **Escala_FDS** | Em **Filtros**, o campo "Escala e extra (fim de semana / feriado)" lista as datas da aba. Ao escolher uma data, a produção vai para esse dia e a tela mostra só quem está de **ESCALA** (selo azul) ou **EXTRA** (selo violeta), com o código da célula no detalhe do técnico e as contagens em "Mais detalhes". Disponível para supervisor, coordenador e controlador (o controlador continua só com a equipe dele). Técnico não vê o filtro. | `lerEscala`, `escOpcoes()` |
| Botão do login | "Salvar credenciais" virou **Salvar**. | `index.html` |
| Quem está logado | Ícone de pessoas no topo (só supervisor e coordenador): **online agora** e **último acesso** de técnicos e controladores, com filtros. Supervisor vê a própria equipe; coordenador vê todos. Atualiza sozinho a cada 30 s. | `acaoAcessos`, `acDesenhar()` |

## Regras da escala (ajuste em `tipoEscala` / `ESC_FERIADO_PCT` no Code.gs se precisar)
- Cabeçalho: a linha com **COLABORADOR**; as colunas seguintes são as datas (data real ou texto `1/nov.`).
- Célula com **EXTRA** = extra (qualquer dia). **TRA** = escala, mas só em sábado, domingo ou feriado (dia útil com 30% ou mais de células "F." na coluna). **FOL**, **F. ESCALAVEL**, **F. OBRIGATORIA** = folga; **FÉRIAS** não aparece.
- Entendi "F." como folga. Se for feriado trabalhado, me avise para trocar a regra.
- O nome do colaborador precisa ser igual ao da aba Técnicos (acento e maiúsculas não importam).

## Regras dos acessos
- Cada chamada autenticada grava o horário (PropertiesService, no máximo 1 vez por 45 s). A tela aberta e visível avisa a cada 90 s. **Online** = atividade nos últimos 4 minutos. "Sair" marca offline na hora; fechar a aba só cai para offline em até 4 min.
- Aparecem só técnicos e controladores **ativos e com login e senha**.
- Na primeira publicação todos aparecem como "Nunca acessou" até entrarem.

---

# Novidades (menu, login e limpeza)
- **Ranking removido:** sumiram as medalhas 1º/2º/3º ao lado do nome do técnico.
- **Faixa vermelha "Dados sem atualizar há..." e chip "Dados de HH:MM, atualizando..." removidos** (Produção e Backlog).
- **Menu de 3 barrinhas** no canto superior direito, igual na Produção e no Backlog, mesma cor e ordem: Atualizar dados, Quem está logado (supervisor/coordenador), Modo TV, Tema, [Filtrar por supervisor, só no Backlog], Backlog ou Produção, Sair. No celular, Backlog/Produção ficam só na barra inferior (como antes).
- **Login repaginado** conforme o modelo: duas colunas no desktop, uma coluna no celular. Campos sem texto interno; "Manter conectado" (igual ao botão Salvar); "Esqueceu sua senha?" orienta procurar o supervisor responsável para redefinir senha ou usuário.
