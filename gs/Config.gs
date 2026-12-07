/**
 * PRODUÇÃO EQUIPE - Web App (Apps Script)
 * Contagem equivalente às fórmulas CONT.SES da planilha:
 *   Reab. Inst. = Atendente + Status=ENCERRAMENTO + Tipo Solicitação contém "INSTALAÇÃO FIBRA" + Reabertura=1
 *   Reab. Pend. = Atendente + Status=ENCERRAMENTO + Tipo Solicitação NÃO contém "INSTALAÇÃO FIBRA" + Reabertura=1
 *   Instalação  = Atendente + Status=ENCERRAMENTO + Tipo Solicitação contém "INSTALAÇÃO FIBRA"
 *   Pendência   = Atendente + Status=ENCERRAMENTO + Tipo Solicitação NÃO contém "INSTALAÇÃO FIBRA" nem Prestação de contas / Combustível, e sem Reabertura
 *   Concluídos  = Atendente + Status=ENCERRAMENTO + Tipo Solicitação NÃO contém "PRESTAÇÃO DE CONTAS" nem "COMBUSTÍVEL" (liberação de combustível)
 *   Reabertura (Reabertura=1) NÃO entra em Instalação, Pendência, Prest. de contas, Concluídos nem em atraso:
 *   o valor fica visível apenas nas colunas Reab. Inst. / Reab. Pend. (serviço que já tinha sido feito antes).
 *
 * O texto do tipo é normalizado antes de comparar (sem acento, maiúsculas, e espaço
 * não separável / hífen / espaço duplo viram um espaço só). Isso evita que pequenas
 * diferenças de formatação (comuns em Encerramentos_Hoje) joguem instalações em Pendência.
 *
 * As colunas são localizadas pelo NOME do cabeçalho (linha 1 de cada aba),
 * então não dependem de letras (AC, BG...) nem da ordem.
 *
 * DE ONDE VÊM OS DADOS (por filtro):
 *   Hoje                          -> somente a aba Encerramentos_Hoje (sem filtro de data)
 *   Ontem / Último dia com dados  -> somente a aba Encerramentos
 *   Mês, 7 dias, Personalizado,
 *   Todo o período                -> Encerramentos + Encerramentos_Hoje
 *
 * Produção mensal (calendário): periodo=cal + dias=aaaa-mm-dd,... + meses=aaaa-mm,...
 *   Usa as duas abas. Mês inteiro vale até hoje; a meta é por dia selecionado.
 *
 * Se a mesma OS (coluna Código) existir nas duas abas, vale a linha de Encerramentos_Hoje
 * e a da base é descartada, para não contar duas vezes.
 *
 * PLAY (aba Base_Abertos):
 *   Lista as solicitações ainda não atendidas. Colunas lidas pelo cabeçalho:
 *   responsavel, em_play (Sim/Não), tipo_solicitacao, protocolo_novo, nome_cliente, cidade.
 *   Por técnico (cruza com a aba Técnicos pelo nome em "responsavel"):
 *     play   = tem ao menos uma OS com em_play = Sim            (▶ em execução)
 *     parado = tem OS na base, mas nenhuma em play              (■ agendado, não iniciou)
 *     fim    = nada agendado, mas já encerrou ao menos uma OS   (⏳ ampulheta: terminou a agenda)
 *     vazio  = nada agendado E nenhuma OS encerrada             (👻 fantasma: sem atividade)
 *     na     = a aba Base_Abertos não existe / cabeçalho não reconhecido
 *   Cada item (OS) traz: tipo, protocolo, cliente, cidade, bairro, status (status_solicitacao), emp (empresa, mesma regra do Backlog),
 *   atr (1 = em atraso, coluna em_atraso) e pz (data_prazo em milissegundos).
 *   CONCLUÍDOS (conclItens): lista das OS concluídas de cada técnico no período, com cliente/cidade/bairro lidos pelo cabeçalho
 *   da aba de encerramentos (Cliente, Cidade, Bairro; se o nome for outro, qualquer cabeçalho que contenha a palavra).
 *   "Encerrou" (campo produziu) = qualquer ENCERRAMENTO no período (concluídos, prestação de contas ou reabertura).
 *   TÉCNICO ATIVO (campo ativo, usado na contagem do painel e na meta/Gap):
 *     Hoje      -> tem OS agendada (Base_Abertos) OU já encerrou alguma OS hoje
 *     Demais    -> encerrou ao menos uma OS no período
 *     Assim técnico ausente não precisa ser desativado na aba Técnicos para não pesar na contagem.
 *
 * LOGIN / PERFIS (abas Técnicos, Supervisor e Coordenador):
 *   Técnicos    : Técnico | Supervisor  | Login | Senha | Ativo
 *   Supervisor  : Supervisor | Coordenador | Login | Senha | Ativo
 *   Coordenador : Coordenador | CEO | Login | Senha | Ativo
 *   Controlador : Controlador | Supervisor   | Login | Senha | Ativo   (o "Supervisor" é a equipe do controlador)
 *   Colunas extras criadas pela migração: SenhaHash | Sal | TrocarSenha (a coluna Senha em texto é limpa por migrarSenhas()).
 *   Toda chamada (doPost) precisa do TOKEN de sessão (obtido em acao=login). O servidor valida e já devolve só o que o perfil pode ver:
 *     tecnico     -> só a própria produção e só as OS abertas em que ele é o responsável (agenda dele)
 *     controlador -> produção só da equipe do supervisor indicado na aba Controlador + backlog geral
 *     supervisor  -> produção só da própria equipe + backlog geral
 *     coordenador -> produção de todas as equipes (ou das equipes pedidas, validadas no servidor) + backlog geral
 *   Ativo = NÃO bloqueia o login e tira a pessoa das listas. Vazio conta como ativo.
 *
 * ESCALA (aba Escala, com todos os dias): a primeira linha com "COLABORADOR" (nas 40 primeiras) = cabeçalho; a partir da coluna
 *   seguinte, uma coluna por data (data real ou texto "1/nov."). Linhas que repetem COLABORADOR (outros blocos) são puladas.
 *   Só a janela de 120 dias para trás até 31 dias para a frente é lida (a aba pode ter o ano inteiro).
 *   Legenda da célula: T = trabalho · F = folga · D.O. = day off · contém EXTRA = extra · FÉRIAS · INSS / atestado / licença = afastado.
 *   PRODUÇÃO DE UM DIA (Hoje, Ontem ou um dia só): a lista mostra só os técnicos escalados no dia (T, EXTRA ou sem registro na aba).
 *     Quem está de F, D.O., férias ou afastado sai da lista, dos cards e do Gap, a não ser que tenha produzido ou tenha OS em play.
 *     O botão "Mostrar todos" na tela traz de volta todos os técnicos, independente da escala.
 *   Dia de escala = sábado, domingo ou feriado (dia útil com 30% ou mais de "F" na coluna). Nesses dias, T = técnico de ESCALA.
 *   EXTRA conta em qualquer dia. O filtro (parâmetro escala=aaaa-mm-dd) mostra só quem está de escala ou extra na data.
 *
 * ACESSOS (quem está logado): cada chamada autenticada grava o horário do usuário (PropertiesService, agrupado em poucas propriedades e no máx. 1 vez por ~80 s; ver Acessos.gs).
 *   Online = atividade há até 4 minutos. Supervisor vê a própria equipe e controladores; coordenador vê tudo (acao=acessos).
 *
 * PRIORIDADES (aba Prioridades: uma linha por pedido de prioridade; a mesma OS pode ter mais de um pedido):
 *   Colunas lidas pelo cabeçalho (a linha de cabeçalho é a que tem "SOLICITANTE", em qualquer uma das 15 primeiras linhas):
 *   protocolo (coluna sem título com números de 8+ dígitos, ou título "Protocolo"), SOLICITANTE, SETOR SOLICITANTE, JUSTIFICATIVA,
 *   RELATO JUSTIFICATIVA PRIORIDADE e DT REQUIS. (a data pode estar numa linha acima do título).
 *   Regra de identificação: o protocolo (só os dígitos) igual a protocolo_novo da Base_Abertos ou a Código dos encerramentos.
 *     pendente    = a OS ainda está na Base_Abertos (backlog / agenda do técnico)
 *     atendida    = a OS tem ENCERRAMENTO em Encerramentos / Encerramentos_Hoje no dia da solicitação ou depois (conta no dia do encerramento)
 *     cancelada   = só tem CANCELADO nas abas de encerramento
 *     sem registro= não está na Base_Abertos nem nas abas de encerramento (ex.: #N/A na planilha de pedidos)
 *   Importante: pedidos que forem apagados da aba Prioridades deixam de ser contados (o histórico vem da própria aba).
 *
 * METAS POR TIPO DE TÉCNICO (aba Metas + coluna Tipo da aba Técnicos):
 *   Tipo (Condominio / Instalador / Misto) define a meta diária de concluídas: Meta I a Meta IV.
 *   Dia produzido = dia em que o técnico encerrou ao menos uma OS. O GAP usa só os dias produzidos
 *   (no filtro Hoje, o técnico ativo conta 1 dia). Faixa de referência do GAP: Config > "Meta do gap (1 a 4)" (padrão 1 = Meta I).
 *   Técnico sem Tipo (ou Tipo que não está na aba Metas) usa Config > "Meta padrao (por dia)" (padrão 5).
 *
 * SINCRONISMO:
 *   Aba "Sincronismo" -> B2 = data/hora da última atualização de Encerramentos_Hoje
 *                        C2 = data/hora da última atualização de Encerramentos
 *                        A2 =  data/hora da última atualização de Base_Abertos (usada na página Backlog)
 *   O front usa B2 para exibir "última sincronização" e para colorir o alerta de Produção de Hoje
 *   (até 30 min verde, 31 a 60 min laranja, acima de 60 min vermelho).
 *
 * BACKLOG (página nova, chamada com ?pagina=backlog):
 *   Lê TODA a aba Base_Abertos (uma linha = uma OS aberta) e devolve as OS já classificadas:
 *     empresa   = prefixo do tipo (JEBNET - / DNET - / GIGANET - / EMX -); se não tiver, olha equipe_solicitacao
 *                 e cat_1; sem nenhum dos dois = INFOLINK
 *     categoria = Pendências, Instalações, Transferências, Retrabalhos, Serviço, Reativação, Troca de roteador,
 *                 Repetidor ou Outros (tudo que não se encaixa nas anteriores)
 *     atrasada  = coluna em_atraso = Sim
 *     em play   = coluna em_play = Sim
 *     na fila   = responsavel vazio ou "AGENDAMENTO ..." / "ROTEIRIZADOR ..." (ainda sem técnico definido)
 *   Só entram as OS da equipe "Gestão de OS" (coluna equipe_solicitacao, a AD): Infraestrutura, Faturamento etc. ficam de fora.
 *   Os totais e gráficos são montados no próprio navegador a partir dessa lista.
 *   Colunas lidas pelo cabeçalho (as que faltarem apenas ficam vazias): protocolo_novo, nome_cliente, numero_1,
 *   numero_2, cidade, bairro, rua, numero_casa, latitude, longitude, tipo_solicitacao, status_solicitacao,
 *   data_abertura, data_prazo, em_atraso, responsavel, em_play, cat_1..cat_5, atendente_origem,
 *   descricao_abertura, protocolo_os_original, equipe_solicitacao.
 */

const ABA_BASE = 'Encerramentos';
const ABA_HOJE = 'Encerramentos_Hoje';
const ABA_TEC = 'Técnicos';
const ABA_CFG = 'Config';
const ABA_SINC = 'Sincronismo';
const ABA_ABERTOS = 'Base_Abertos';
const ABA_SUP = 'Supervisor';
const ABA_COORD = 'Coordenador';
const ABA_CONTR = 'Controlador';    // Controlador | Supervisor | Login | Senha | Ativo
const ABA_REG = 'Encerramentos_Registro';   // 6.2: criada sozinha. Primeiro encerramento de cada OS (Código | Protocolo | Primeiro encerramento | Atendente | Registrado em)
const REG_DIAS = 60;                 // 6.2: dias guardados no registro (o resto é apagado sozinho)
const REG_INTERVALO_S = 300;         // 6.2: o registro é atualizado no máximo a cada 5 min (pela tela e pelo gatilho)
const ABA_ESC = 'Escala';            // escala de todos os dias, fins de semana, feriados e extras (ver o bloco ESCALA no topo)
const ABA_PRIO = 'Prioridades';     // pedidos de prioridade (ver o bloco PRIORIDADES no topo)
const ESC_FERIADO_PCT = 0.3;        // dia útil com 30% ou mais de "F." (folga/feriado) na escala conta como feriado
const LIMITE_PRIO_DIAS = 30;        // dias de prioridades atendidas enviadas para a tela
const LIMITE_PRIO_LISTA = 600;      // máx. de OS atendidas / sem registro detalhadas na resposta
const ABA_AUDIT = 'Auditoria';      // quem redefiniu senha de quem e quando (nunca grava a senha)
const VERSAO = '6.3 (computador: coluna Remarcações no lugar de Tempo Médio; Ações só com Desempenho)';
const ABA_METAS = 'Metas';          // Tipo | Meta I | Meta II | Meta III | Meta IV  (meta diária de concluídas por tipo de técnico)
// Tipos de OS que SEMPRE contam como concluídos (Pendência), mesmo que a coluna Reabertura venha = 1.
// Comparação por "contém", sem acento. Para desligar a regra, deixe a lista vazia: [].
const TIPOS_SEMPRE_CONTAM = ['REPETIDOR'];   // ex.: TROCA DE ULTRA REPETIDOR
const LIMITE_CONCL_ITENS = 400;   // máx. de OS concluídas detalhadas por técnico (evita resposta gigante em "Todo o período")
const CACHE_TTL_DADOS = 60;       // segundos: dados brutos das abas de encerramentos e abertos (a chave também leva o carimbo da aba Sincronismo)
const CACHE_TTL_CFG = 300;        // segundos: usuários, configuração e metas
const CACHE_PARTE = 30000;        // caracteres por pedaço (o CacheService aceita ~100 KB por chave; 30 mil caracteres ficam abaixo disso mesmo com acentos)
const CACHE_MAX_PARTES = 40;      // acima disso o dado não é guardado em cache (lê direto da planilha)

function lerConfig(ss) { return viaCache('cfg', CACHE_TTL_CFG, null, () => lerConfigRaw(ss)); }
// Hora do expediente em "HH:MM": aceita texto ("8:00", "08:00") ou célula de hora do Google Sheets
function horaCfg(ss, v, padrao) {
  try {
    if (v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, ss.getSpreadsheetTimeZone(), 'HH:mm');
    const m = String(v == null ? '' : v).trim().match(/^(\d{1,2})(?:[:h](\d{2}))?$/);
    if (m && +m[1] <= 24 && +(m[2] || 0) < 60) return ('0' + m[1]).slice(-2) + ':' + (m[2] || '00');
  } catch (e) {}
  return padrao;
}
function limitar(n, a, b) { return Math.min(b, Math.max(a, n)); }
function lerConfigRaw(ss) {
  const cfg = {};
  const sh = ss.getSheetByName(ABA_CFG);
  if (sh && sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(r => { cfg[chave(r[0])] = r[1]; });
  }
  const num = (k, fb) => { const t = String(cfg[k] == null ? '' : cfg[k]).trim().replace(',', '.'); const n = Number(t); return t !== '' && isFinite(n) ? n : fb; };   // linha ausente ou vazia = valor padrão
  return {
    codigo: String(cfg['codigo de acesso'] == null ? '' : cfg['codigo de acesso']).trim(),
    metaNormal: num('meta normal (por dia)', 4),
    metaObs: num('meta observacao (por dia)', 2),
    metaGap: Math.min(4, Math.max(1, Math.round(num('meta do gap (1 a 4)', 1)))),
    metaPadrao: num('meta padrao (por dia)', 5),
    titulo: cfg['titulo'] || 'Desempenho da Equipe',
    subtitulo: cfg['subtitulo'] || '',
    expedIni: horaCfg(ss, cfg['inicio expediente'], '08:00'),   // Config > "Inicio expediente" (padrão 08:00)
    expedFim: horaCfg(ss, cfg['fim expediente'], '18:00'),      // Config > "Fim expediente" (padrão 18:00)
    // Alerta de técnico abaixo da meta (Prompt 16). Linhas da aba Config (coluna A = nome, coluna B = valor):
    //   "Alerta meta (Sim/Nao)" · "Alerta meta limite (%)" · "Alerta meta horario minimo"
    alerta: {
      on: nomeKey(cfg['alerta meta (sim/nao)'] == null ? 'SIM' : cfg['alerta meta (sim/nao)']) !== 'NAO',
      pct: Math.min(100, Math.max(10, Math.round(num('alerta meta limite (%)', 80)))),
      horaMin: horaCfg(ss, cfg['alerta meta horario minimo'], '11:00')
    },
    // Intervalo de atualização automática, em minutos (Prompt 17). Linhas: "Atualizacao tecnico (min)", "... supervisor (min)",
    // "... coordenador (min)", "... controlador (min)", "... TV (min)". Limites: 1 a 30 min (TV: 1 a 15). Padrão 5 (TV: 3).
    intervalos: {
      tecnico: limitar(num('atualizacao tecnico (min)', 5), 1, 30),
      supervisor: limitar(num('atualizacao supervisor (min)', 5), 1, 30),
      coordenador: limitar(num('atualizacao coordenador (min)', 5), 1, 30),
      controlador: limitar(num('atualizacao controlador (min)', 5), 1, 30),
      tv: limitar(num('atualizacao tv (min)', 3), 1, 15)
    }
  };
}

/**
 * Lê a aba Sincronismo e devolve os horários em milissegundos (epoch).
 *   hoje = B2 (Encerramentos_Hoje)
 *   base = C2 (Encerramentos)
 * Aceita data/hora real da planilha ou texto "dd/mm/aaaa hh:mm".
 */
function lerSinc(ss) {
  const sh = ss.getSheetByName(ABA_SINC);
  if (!sh) return { hoje: null, base: null };
  const conv = v => {
    const d = v instanceof Date ? v : lerData(v);
    return d && !isNaN(d) ? d.getTime() : null;
  };
  return {
    hoje: conv(sh.getRange('B2').getValue()),
    base: conv(sh.getRange('C2').getValue()),
    abertos: conv(sh.getRange('A2').getValue())
  };
}
