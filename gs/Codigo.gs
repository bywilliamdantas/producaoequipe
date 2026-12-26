/* ============================================================
 * CURUJITO · Produção — SERVIDOR COMPLETO (todos os .gs em um só arquivo) · versão 8.25
 * Como usar: no Apps Script deixe um único arquivo .gs, apague todo o conteúdo dele, cole este arquivo inteiro,
 * salve e publique nova versão da implantação. A ordem das seções importa: não mude.
 * ============================================================ */


/* ################################################################
 * ### Config.gs
 * ################################################################ */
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
const VERSAO = '8.25 (Backlog: OS com técnico de folga · Avisos no app com Estou ciente · OS na mensagem · grupos, lembretes e histórico de mensagens · Mensagens em massa pelo WhatsApp com modelos · Importar Encerramentos do mês · Importação segura · backup diário das duas planilhas · Escala da gestão · Importar bases pelo app · cobertura da escala em níveis · meta do dia e técnico parado · comparar períodos · Mostrar todos e Ver outras equipes viram botões · Premiação e Saldo BH para gestores · escala do próprio técnico no mês atual · técnico ainda em casa no início do expediente · GPS manual pela aba GPS_Frota · protocolo real nas concluídas · data da remarcação · GPS Frota ZUQ · minigráficos reais · layout do celular · contrato de versão · senhas mais fortes · novidades)';
const ABA_METAS = 'Metas';          // Tipo | Meta I | Meta II | Meta III | Meta IV  (meta diária de concluídas por tipo de técnico)
// Tipos de OS que SEMPRE contam como concluídos (Pendência), mesmo que a coluna Reabertura venha = 1.
// Comparação por "contém", sem acento. Para desligar a regra, deixe a lista vazia: [].
const TIPOS_SEMPRE_CONTAM = ['REPETIDOR'];   // ex.: TROCA DE ULTRA REPETIDOR
const LIMITE_CONCL_ITENS = 400;   // máx. de OS concluídas detalhadas por técnico (evita resposta gigante em "Todo o período")
const CACHE_TTL_CARIMBO = 300;  // 6.5: segundos: dados com o carimbo da aba Sincronismo na chave (Encerramentos, Encerramentos_Hoje, Base_Abertos)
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
    // 8.19: cobertura da Escala (trabalhando ÷ escalados da equipe). Linhas: "Cobertura atencao (%)" 80 · "Cobertura ruim (%)" 70 ·
    // "Cobertura critico (%)" 60 · "Cobertura muito critico (%)" 50 · "Cobertura fim de semana (Sim/Nao)" Nao
    cob: {
      atencao: limitar(num('cobertura atencao (%)', 80), 1, 100), ruim: limitar(num('cobertura ruim (%)', 70), 1, 100),
      critico: limitar(num('cobertura critico (%)', 60), 1, 100), muito: limitar(num('cobertura muito critico (%)', 50), 1, 100),
      fds: nomeKey(cfg['cobertura fim de semana (sim/nao)'] == null ? 'NAO' : cfg['cobertura fim de semana (sim/nao)']) === 'SIM'
    },
    // 8.19: técnico parado na Produção (sem encerrar OS há X minutos no expediente). Linha: "Alerta tecnico parado (min)" (padrão 90)
    parado: limitar(num('alerta tecnico parado (min)', 90), 15, 480),
    // Intervalo de atualização automática, em minutos (Prompt 17). Linhas: "Atualizacao tecnico (min)", "... supervisor (min)",
    // "... coordenador (min)", "... controlador (min)", "... TV (min)". Limites: 1 a 30 min (TV: 1 a 15). Padrão 5 (TV: 3).
    intervalos: {
      tecnico: limitar(num('atualizacao tecnico (min)', 5), 1, 30),
      supervisor: limitar(num('atualizacao supervisor (min)', 5), 1, 30),
      coordenador: limitar(num('atualizacao coordenador (min)', 5), 1, 30),
      controlador: limitar(num('atualizacao controlador (min)', 5), 1, 30),
      tv: limitar(num('atualizacao tv (min)', 3), 1, 15)
    },
    // 7.1: resumo do fim do dia por e-mail. Linhas: "Resumo email (Sim/Nao)" e "Resumo email horario" (padrão: 30 min depois do fim do expediente)
    resumo: {
      on: nomeKey(cfg['resumo email (sim/nao)'] == null ? 'SIM' : cfg['resumo email (sim/nao)']) !== 'NAO',
      hora: horaCfg(ss, cfg['resumo email horario'], '')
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


/* ################################################################
 * ### Cache.gs
 * ################################################################ */
/* ---------- cache (CacheService) ----------
 * Guarda só os DADOS BRUTOS lidos das abas (nunca a resposta final de um usuário), então um perfil jamais vê dado de outro.
 * A chave leva o carimbo da aba Sincronismo: quando a planilha sincroniza, o carimbo muda e o cache antigo deixa de valer sozinho.
 * Qualquer erro de cache é ignorado: a leitura cai direto na planilha (o cache nunca derruba a resposta).
 */
let CACHE_LOG = null;   // nas funções de teste vira uma lista para registrar "cache" ou "planilha"
let _SINC = null;       // memória da leitura do Sincronismo durante uma requisição
function sincMemo(ss) { return _SINC || (_SINC = lerSinc(ss)); }

function cacheVer() {
  try {
    const c = CacheService.getScriptCache();
    let v = c.get('dp:ver');
    if (!v) { v = String(Date.now()); c.put('dp:ver', v, 21600); }
    return v;
  } catch (e) { return '0'; }
}
/** 7.1: versão separada para as abas de CADASTRO (Técnicos, Supervisor, Config, Metas, Escala, Prioridades...): são as que
 *  não têm o carimbo do Sincronismo. O "Atualizar" do app troca só esta versão; Encerramentos e Base_Abertos continuam no
 *  cache até a planilha sincronizar (o carimbo muda e o dado novo vale na hora), então vários toques não releem tudo. */
function cacheVerCad() {
  try {
    const c = CacheService.getScriptCache();
    let v = c.get('dp:verCad');
    if (!v) { v = String(Date.now()); c.put('dp:verCad', v, 21600); }
    return v;
  } catch (e) { return '0'; }
}
function cacheLer(chave) {
  const c = CacheService.getScriptCache();
  const v = c.get(chave);
  if (!v) return undefined;
  if (v.charAt(0) === 'I') return JSON.parse(v.slice(1));
  const n = Number(v.slice(1));
  if (!(n > 0)) return undefined;
  const ks = []; for (let i = 0; i < n; i++) ks.push(chave + ':' + i);
  const got = c.getAll(ks);
  let s = '';
  for (let i = 0; i < n; i++) { const parte = got[ks[i]]; if (parte == null) return undefined; s += parte; }
  return JSON.parse(s);
}
function cacheGravar(chave, obj, ttl) {
  const c = CacheService.getScriptCache();
  const s = JSON.stringify(obj);
  if (s.length <= CACHE_PARTE) { c.put(chave, 'I' + s, ttl); return; }
  const n = Math.ceil(s.length / CACHE_PARTE);
  if (n > CACHE_MAX_PARTES) return;                     // grande demais: não guarda
  const tudo = {};
  for (let i = 0; i < n; i++) tudo[chave + ':' + i] = s.slice(i * CACHE_PARTE, (i + 1) * CACHE_PARTE);
  c.putAll(tudo, ttl);
  c.put(chave, 'P' + n, ttl);                           // o índice é gravado por último
}
function viaCache(nome, ttl, carimbo, fn, revive) {
  // 6.5: com o carimbo do Sincronismo na chave, o dado antigo já deixa de valer quando a planilha sincroniza;
  // então ele pode ficar mais tempo guardado (menos leituras da planilha = atualização mais rápida)
  if (carimbo != null && ttl < CACHE_TTL_CARIMBO) ttl = CACHE_TTL_CARIMBO;
  const chave = 'dp1:' + cacheVer() + (carimbo == null ? '.' + cacheVerCad() : '') + ':' + nome + ':' + (carimbo == null ? 'x' : carimbo);
  try {
    const v = cacheLer(chave);
    if (v !== undefined) { if (CACHE_LOG) CACHE_LOG.push(nome + ': cache'); return revive ? revive(v) : v; }
  } catch (e) {}
  const r = fn();                                       // se a planilha falhar, o erro segue normalmente (nada foi guardado)
  try { cacheGravar(chave, r, ttl); } catch (e) {}
  if (CACHE_LOG) CACHE_LOG.push(nome + ': planilha');
  return r;
}
/** Rode manualmente para forçar a releitura das abas na próxima requisição. */
function limparCache() {
  try { CacheService.getScriptCache().removeAll(['dp:ver', 'dp:verCad']); Logger.log('Cache limpo: a próxima requisição lê direto da planilha.'); }
  catch (e) { Logger.log('Não foi possível limpar o cache: ' + e); }
}
/** 7.0: "Atualizar" no app (botão ou puxar para atualizar) manda fresco=1: a próxima leitura de TODAS as abas vem direto da
 *  planilha (técnicos ativos/inativos, supervisores, metas, config, escala, prioridades, encerramentos, abertos).
 *  7.1: troca só a versão das abas de cadastro (cacheVerCad), no máximo 1 vez a cada CACHE_FRESCO_S segundos: os pedidos do mesmo toque
 *  (Produção + Backlog + Escala) e o toque repetido aproveitam a mesma releitura e a planilha não é lida várias vezes. */
const CACHE_FRESCO_S = 15;
function cacheFresco() {
  try {
    const c = CacheService.getScriptCache(), ult = Number(c.get('dp:fresco') || 0), agora = Date.now();
    if (ult > 0 && agora - ult < CACHE_FRESCO_S * 1000) return;           // outro pedido do mesmo toque já fez a releitura
    c.put('dp:fresco', String(agora), 120);
    c.put('dp:verCad', String(agora), 21600);                             // 7.1: só as abas de cadastro (as com carimbo seguem o Sincronismo)
  } catch (e) {}
}
/** Diagnóstico: roda duas leituras seguidas e mostra de onde veio cada dado (cache ou planilha). */
function testarCache() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  [1, 2].forEach(n => {
    _SINC = null; CACHE_LOG = [];
    lerAbaC(ss, ABA_BASE); lerAbaC(ss, ABA_HOJE); lerAbertos(ss); lerBacklog(ss); lerUsuarios(ss, ABA_TEC); lerMetas(ss); lerConfig(ss);
    Logger.log('Leitura ' + n + ': ' + CACHE_LOG.join(' | '));
  });
  CACHE_LOG = null;
}


/* ################################################################
 * ### Auth.gs
 * ################################################################ */
/* ============================================================
 * AUTENTICAÇÃO, SESSÃO (token), SENHAS COM HASH, LIMITE DE TENTATIVAS E ESCOPO DE EQUIPE
 * ------------------------------------------------------------
 * - O login (POST acao=login) devolve um token aleatório. Só o HASH do token fica guardado (PropertiesService),
 *   com papel, login e validade. Todas as outras ações exigem o token (SESSAO_EXPIRADA se inválido/vencido).
 * - Senhas: SHA-256 com sal por usuário e várias iterações (colunas SenhaHash e Sal). Ver migrarSenhas().
 * - 5 falhas por login => bloqueio de 15 min (CacheService). O Apps Script não expõe o IP, então não há limite por origem.
 * ============================================================ */

const ERRO_LOGIN = 'Login ou senha inválidos.';
const ERRO_LOGIN_LIMITE = 'Login ou senha inválidos. Tente novamente em alguns minutos.';
const MSG_SESSAO = 'Sua sessão expirou. Entre novamente.';
const SESSAO_H = 12;              // validade normal do token (horas)
const SESSAO_LONGA_H = 24 * 30;   // validade com "Manter conectado" (30 dias)
const HASH_ITER = 4000;           // 7.1: era 1000. Contas antigas são regravadas sozinhas no próximo login. Rode benchmarkHash() para medir
const TENT_MAX = 5;               // falhas seguidas permitidas por login
const TENT_BLOQ_S = 15 * 60;      // bloqueio (segundos)
const SENHA_MIN = 8;              // tamanho mínimo de uma senha nova
// função (e não constante): o Apps Script carrega os arquivos em ordem e Config.gs pode vir depois deste
const gruposUsr = () => [['coordenador', ABA_COORD], ['supervisor', ABA_SUP], ['controlador', ABA_CONTR], ['tecnico', ABA_TEC]];

function ehAtivo(v) { return nomeKey(v) !== 'NAO'; }   // vazio = ativo; NÃO / NAO = inativo

/* ---------- leitura dos usuários ---------- */
/**
 * Lê uma aba de usuários. Colunas: 1ª = nome, 2ª = vínculo (supervisor / coordenador / CEO);
 * Login, Senha, Ativo, SenhaHash, Sal e TrocarSenha são localizados pelo cabeçalho.
 */
function lerUsuarios(ss, aba) { return viaCache('usr:' + aba, CACHE_TTL_CFG, null, () => lerUsuariosRaw(ss, aba)); }
function lerUsuariosRaw(ss, aba) {
  const sh = ss.getSheetByName(aba);
  if (!sh || sh.getLastRow() < 2) return [];
  const v = sh.getDataRange().getValues();
  const cab = v[0].map(chaveH);
  const ix = (nomes, fb) => { for (let i = 0; i < nomes.length; i++) { const k = cab.indexOf(nomes[i]); if (k >= 0) return k; } return fb; };
  const dica = aba === ABA_TEC ? [['tecnico', 'tecnicos', 'nome'], ['supervisor']]
             : aba === ABA_SUP ? [['supervisor', 'nome'], ['coordenador']]
             : aba === ABA_CONTR ? [['controlador', 'nome'], ['supervisor']]
             : [['coordenador', 'nome'], ['ceo']];
  const iNom = ix(dica[0], 0), iRef = ix(dica[1], 1);
  const iLog = ix(['login', 'usuario'], 2), iSen = ix(['senha'], 3), iAti = ix(['ativo', 'ativa'], 4);
  const iTip = ix(['tipo'], -1), iHash = ix(['senhahash', 'senha hash'], -1), iSal = ix(['sal'], -1), iTr = ix(['trocarsenha', 'trocar senha'], -1);
  const iCon = ix(['contato'], -1);     // aba Técnicos, coluna F (Contato): usada pelo botão Encaminhar (WhatsApp)
  const iPla = ix(['placa', 'placa do veiculo', 'placa veiculo', 'veiculo'], -1);   // 8.0: aba Técnicos, coluna Placa (GPS Frota / ZUQ)
  const iCasa = ix(['residencia zuq', 'residencia', 'casa zuq', 'casa'], -1);    // 8.11: nome do ponto de referência da casa do técnico na ZUQ
  const out = [];
  v.slice(1).forEach(r => {
    const nome = corrigeTexto(r[iNom]).trim();
    if (!nome) return;
    out.push({
      nome: nome,
      ref: corrigeTexto(r[iRef]).trim(),
      tipo: iTip >= 0 ? corrigeTexto(r[iTip]).trim() : '',
      login: String(r[iLog] == null ? '' : r[iLog]).trim(),
      senha: String(r[iSen] == null ? '' : r[iSen]).trim(),
      hash: iHash >= 0 ? String(r[iHash] == null ? '' : r[iHash]).trim() : '',
      sal: iSal >= 0 ? String(r[iSal] == null ? '' : r[iSal]).trim() : '',
      trocar: iTr >= 0 && nomeKey(r[iTr]) === 'SIM',
      ativo: ehAtivo(r[iAti]),
      contato: iCon >= 0 ? digitosOS(r[iCon]) : '',
      placa: iPla >= 0 ? placaKey(r[iPla]) : '',
      casa: iCasa >= 0 ? String(r[iCasa] == null ? '' : r[iCasa]).trim() : ''
    });
  });
  return out;
}
function temSenha(u) { return !!(u.hash || u.senha); }
/** 8.0: placa sem traço/espaço, maiúscula (ABC-1D23 = ABC1D23) */
function placaKey(v) { return String(v == null ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, ''); }

// Supervisores para o filtro: aba Supervisor (ativos) + supervisores citados na aba Técnicos que não estejam lá
function listaSupervisores(ss) {
  const vistos = {}, lista = [];
  const add = n => { const k = nomeKey(n); if (k && !vistos[k]) { vistos[k] = 1; lista.push(String(n).trim()); } };
  lerUsuarios(ss, ABA_SUP).forEach(u => { if (u.ativo) add(u.nome); });
  lerUsuarios(ss, ABA_TEC).forEach(u => { if (u.ativo) add(u.ref); });
  return lista.sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/* ---------- hash de senha ---------- */
function bytesHex(b) { return b.map(x => ('0' + (x < 0 ? x + 256 : x).toString(16)).slice(-2)).join(''); }
function sha256Hex(s) { return bytesHex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)); }
/**
 * LIMITAÇÃO: o Apps Script não tem bcrypt/scrypt/PBKDF2. Usamos SHA-256 iterado com sal único por usuário (hash esticado).
 * É bem melhor que texto puro, mas não tão forte quanto um KDF dedicado: por isso o limite de tentativas e as senhas mínimas de 8 caracteres.
 * Formato guardado em SenhaHash: "<iterações>$<hex>"; o sal fica na coluna Sal.
 */
function hashSenha(senha, sal, iter) {
  let h = sha256Hex(sal + ':' + senha);
  for (let i = 1; i < iter; i++) h = sha256Hex(h + sal + senha);
  return iter + '$' + h;
}
function novoSal() { return sha256Hex(Utilities.getUuid() + Math.random() + Date.now()).slice(0, 32); }
// comparação em tempo constante (percorre sempre o maior tamanho)
function igualConst(a, b) {
  a = String(a); b = String(b);
  let d = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
function conferirSenha(u, senha) {
  if (u.hash && u.sal) {
    const it = Number(String(u.hash).split('$')[0]) || HASH_ITER;
    return igualConst(hashSenha(senha, u.sal, it), u.hash);
  }
  if (u.senha) return igualConst(u.senha, senha);      // transição: conta ainda não migrada
  return false;
}
function senhaForte(s) {
  s = String(s == null ? '' : s);
  if (s.length < SENHA_MIN) return 'A senha precisa ter pelo menos ' + SENHA_MIN + ' caracteres.';
  if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) return 'Use letras e números na senha.';
  return '';
}
function senhaTemporaria() {
  const al = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const h = sha256Hex(Utilities.getUuid() + Math.random() + Date.now()) + sha256Hex(Utilities.getUuid());
  let s = '';
  for (let i = 0; i < 10; i++) s += al.charAt(parseInt(h.substr(i * 2, 2), 16) % al.length);
  return s + '7';       // garante ao menos um número
}
/** Rode no editor para medir o custo do hash (tempo de 1 login). */
function benchmarkHash() {
  const t = Date.now(); hashSenha('teste1234', 'sal', HASH_ITER);
  const ms = Date.now() - t, alvo = 400, sug = Math.max(1000, Math.round(HASH_ITER * alvo / Math.max(1, ms) / 500) * 500);
  Logger.log('Hash com ' + HASH_ITER + ' iterações levou ' + ms + ' ms. Para cerca de ' + alvo + ' ms por login, use HASH_ITER = ' + sug + '.');
}

/* ---------- limite de tentativas ---------- */
const limKey = l => 'lg:f:' + sha256Hex(String(l)).slice(0, 24);
function loginBloqueado(l) { try { return Number(CacheService.getScriptCache().get(limKey(l)) || 0) >= TENT_MAX; } catch (e) { return false; } }
function registrarFalha(l) {
  try { const c = CacheService.getScriptCache(), k = limKey(l); c.put(k, String(Number(c.get(k) || 0) + 1), TENT_BLOQ_S); } catch (e) {}
}
function zerarFalhas(l) { try { CacheService.getScriptCache().remove(limKey(l)); } catch (e) {} }

/* ---------- usuário ---------- */
function montarUsr(papel, u) {
  return {
    papel: papel, nome: u.nome, login: u.login, trocar: !!u.trocar,
    supervisor: papel === 'tecnico' || papel === 'controlador' ? u.ref : papel === 'supervisor' ? u.nome : '',
    coordenador: papel === 'supervisor' ? u.ref : papel === 'coordenador' ? u.nome : ''
  };
}
function usuarioPublico(u) { return { papel: u.papel, nome: u.nome, supervisor: u.supervisor, coordenador: u.coordenador, trocar: !!u.trocar }; }
function acharUsuario(ss, login) {          // { papel, u } ou null (só ativos com a senha preenchida)
  const l = chave(login);
  if (!l) return null;
  for (let g = 0; g < gruposUsr().length; g++) {
    const lista = lerUsuarios(ss, gruposUsr()[g][1]);
    for (let i = 0; i < lista.length; i++) if (lista[i].ativo && lista[i].login && chave(lista[i].login) === l) return { papel: gruposUsr()[g][0], u: lista[i], aba: gruposUsr()[g][1] };
  }
  return null;
}
/** Confere login + senha. Devolve o usuário (montarUsr) ou null. */
function autenticar(ss, login, senha) {
  const s = String(senha == null ? '' : senha);
  const a = acharUsuario(ss, login);
  if (!a || !s) { hashSenha(s, 'x', 50); return null; }       // gasta tempo parecido, para não revelar se o login existe
  if (!(temSenha(a.u) && conferirSenha(a.u, s))) return null;
  // 7.1: senha certa, mas guardada no formato antigo (texto puro ou hash com menos iterações): regrava com o hash atual.
  // Mantém a marca "TrocarSenha" e não muda a senha. Se falhar, o login segue normalmente.
  try {
    const itAtual = a.u.hash ? Number(String(a.u.hash).split('$')[0]) || 0 : 0;
    if (itAtual < HASH_ITER) gravarSenha(ss, a.aba, chave(login), s, !!a.u.trocar, true);
  } catch (e) {}
  return montarUsr(a.papel, a.u);
}
function negaLogin(msg) { return { ok: false, login: true, error: msg || ERRO_LOGIN }; }
function negaSessao() { return { ok: false, sessao: true, codigo: 'SESSAO_EXPIRADA', error: MSG_SESSAO }; }

/* ---------- sessão por token ---------- */
const hTok = t => sha256Hex(String(t));
function novoToken() { return sha256Hex(Utilities.getUuid() + Utilities.getUuid() + Math.random() + Date.now()) .slice(0, 32) + sha256Hex(Utilities.getUuid() + Math.random()).slice(0, 32); }
function criarSessao(usr, longa) {
  const token = novoToken(), h = hTok(token), horas = longa ? SESSAO_LONGA_H : SESSAO_H;
  const rec = { l: chave(usr.login), g: usr.papel, e: Date.now() + horas * 3600e3 };
  PropertiesService.getScriptProperties().setProperty('ses:' + h, JSON.stringify(rec));
  try { CacheService.getScriptCache().put('ses:' + h, JSON.stringify(rec), Math.min(21600, horas * 3600)); } catch (e) {}
  limparSessoesVencidas();
  return { token: token, expira: rec.e };
}
function sessaoDe(token) {
  if (!/^[0-9a-f]{64}$/.test(String(token || ''))) return null;
  const h = hTok(token);
  let s = null;
  try { s = CacheService.getScriptCache().get('ses:' + h); } catch (e) {}
  if (!s) { s = PropertiesService.getScriptProperties().getProperty('ses:' + h); }
  if (!s) return null;
  let rec = null; try { rec = JSON.parse(s); } catch (e) { return null; }
  return rec && rec.e > Date.now() ? rec : null;
}
function usuarioDaSessao(ss, token) {       // revalida na planilha: pessoa inativa ou removida perde a sessão na hora
  const rec = sessaoDe(token);
  if (!rec) return null;
  const a = acharUsuario(ss, rec.l);
  return a && a.papel === rec.g ? montarUsr(a.papel, a.u) : null;
}
function encerrarSessao(token) {
  if (!/^[0-9a-f]{64}$/.test(String(token || ''))) return;
  const h = hTok(token);
  try { PropertiesService.getScriptProperties().deleteProperty('ses:' + h); CacheService.getScriptCache().remove('ses:' + h); } catch (e) {}
}
function revogarSessoesDe(loginKey, manterToken) {
  const sp = PropertiesService.getScriptProperties(), props = sp.getProperties(), mantem = manterToken ? hTok(manterToken) : '';
  Object.keys(props).forEach(k => {
    if (k.indexOf('ses:') !== 0 || k === 'ses:' + mantem) return;
    try { if (JSON.parse(props[k]).l === loginKey) { sp.deleteProperty(k); CacheService.getScriptCache().remove(k); } } catch (e) {}
  });
}
function limparSessoesVencidas() {
  try {
    const sp = PropertiesService.getScriptProperties(), props = sp.getProperties(), agora = Date.now();
    Object.keys(props).forEach(k => { if (k.indexOf('ses:') === 0) { try { if (JSON.parse(props[k]).e <= agora) sp.deleteProperty(k); } catch (e) { sp.deleteProperty(k); } } });
  } catch (e) {}
}

/* ---------- login / sair ---------- */
function fazerLogin(p) {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), l = chave(p.login);
  if (!l || !p.senha) return negaLogin();
  if (loginBloqueado(l)) return negaLogin(ERRO_LOGIN_LIMITE);
  const usr = autenticar(ss, p.login, p.senha);
  if (!usr) { registrarFalha(l); return negaLogin(); }
  zerarFalhas(l);
  const s = criarSessao(usr, !!p.manter);
  registrarAcesso(l, true);
  return { ok: true, usuario: usuarioPublico(usr), token: s.token, expira: s.expira, trocar: !!usr.trocar };
}
function acaoSair(p) {
  const rec = sessaoDe(p.token);
  if (rec) marcarSaida(rec.l);
  encerrarSessao(p.token);
  return { ok: true };
}

/* ---------- autorização de cada chamada ---------- */
const ACOES_LIVRES_TROCA = { sair: 1, ping: 1, trocarSenha: 1 };   // permitidas enquanto a troca de senha for obrigatória
function autorizar(p, acao) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const usr = usuarioDaSessao(ss, p.token);
  if (!usr) return { erro: negaSessao() };
  if (usr.trocar && !ACOES_LIVRES_TROCA[acao || '']) return { erro: { ok: false, trocar: true, codigo: 'TROCAR_SENHA', error: 'Defina uma nova senha para continuar.' } };
  const cfg = lerConfig(ss);
  if (cfg.codigo && String(p.codigo || '').trim() !== cfg.codigo) {
    return { erro: { ok: false, auth: true, error: p.codigo ? 'Código incorreto.' : 'Informe o código de acesso.' } };
  }
  registrarAcesso(chave(usr.login), false);
  return { ss: ss, usr: usr, cfg: cfg, token: p.token };
}

/* ---------- gravar senha na planilha ---------- */
function colunaOuCria(sh, nome, cab) {
  let i = cab.indexOf(chaveH(nome));
  if (i >= 0) return i;
  const n = sh.getLastColumn() + 1;
  sh.getRange(1, n).setValue(nome);
  cab.push(chaveH(nome));
  return n - 1;
}
/** Grava hash+sal (e a marca TrocarSenha) na linha do login. Devolve true se gravou. limparTexto = apaga a coluna Senha. */
function gravarSenha(ss, aba, loginKey, senhaNova, trocar, limparTexto) {
  const sh = ss.getSheetByName(aba);
  if (!sh) return false;
  const v = sh.getDataRange().getValues(), cab = v[0].map(chaveH);
  const iLog = Math.max(cab.indexOf('login'), cab.indexOf('usuario'));
  if (iLog < 0) return false;
  let linha = -1;
  for (let i = 1; i < v.length; i++) if (chave(v[i][iLog]) === loginKey) { linha = i + 1; break; }
  if (linha < 0) return false;
  const iH = colunaOuCria(sh, 'SenhaHash', cab), iS = colunaOuCria(sh, 'Sal', cab), iT = colunaOuCria(sh, 'TrocarSenha', cab);
  const sal = novoSal();
  sh.getRange(linha, iH + 1).setValue(hashSenha(senhaNova, sal, HASH_ITER));
  sh.getRange(linha, iS + 1).setValue(sal);
  sh.getRange(linha, iT + 1).setValue(trocar ? 'Sim' : '');
  if (limparTexto) { const iSen = cab.indexOf('senha'); if (iSen >= 0) sh.getRange(linha, iSen + 1).setValue(''); }
  limparCache();
  return true;
}
/** Administrador: define a senha de um login (rode no editor). Ex.: definirSenha('fulano', 'NovaSenha123', true) */
function definirSenha(login, novaSenha, trocarNoPrimeiroAcesso) {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), a = acharUsuario(ss, login);
  if (!a) throw new Error('Login não encontrado (ou inativo).');
  const erro = senhaForte(novaSenha); if (erro) throw new Error(erro);
  if (!gravarSenha(ss, a.aba, chave(login), String(novaSenha), !!trocarNoPrimeiroAcesso, true)) throw new Error('Não consegui gravar a senha.');
  revogarSessoesDe(chave(login)); zerarFalhas(chave(login));
  Logger.log('Senha de ' + a.u.nome + ' definida' + (trocarNoPrimeiroAcesso ? ' (troca obrigatória no próximo acesso).' : '.'));
}
/**
 * MIGRAÇÃO (rode uma vez no editor; pode rodar de novo sem problema): para cada conta com Senha em texto e sem hash,
 * grava SenhaHash + Sal, CONFERE se o hash valida a senha e só então limpa a coluna Senha. Registra no Logger quantas migrou.
 */
function migrarSenhas() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let migradas = 0, jaFeitas = 0, falhas = 0;
  gruposUsr().forEach(g => {
    limparCache();
    lerUsuariosRaw(ss, g[1]).forEach(u => {
      if (!u.login) return;
      if (u.hash && u.sal) { jaFeitas++; return; }
      if (!u.senha) return;
      const k = chave(u.login), texto = u.senha;
      if (!gravarSenha(ss, g[1], k, texto, false, false)) { falhas++; return; }
      const x = lerUsuariosRaw(ss, g[1]).find(z => chave(z.login) === k);
      if (x && x.hash && x.sal && igualConst(hashSenha(texto, x.sal, Number(x.hash.split('$')[0]) || HASH_ITER), x.hash)) {
        gravarSenha(ss, g[1], k, texto, false, true) ;          // regrava (novo sal) já limpando a senha em texto
        migradas++;
      } else falhas++;
    });
  });
  limparCache();
  Logger.log('migrarSenhas: ' + migradas + ' conta(s) migrada(s), ' + jaFeitas + ' já estavam com hash, ' + falhas + ' falha(s).');
}

/* ---------- trocar senha (própria) e redefinir (supervisor / coordenador) ---------- */
function acaoTrocarSenha(a, p) {
  const l = chave(a.usr.login);
  if (loginBloqueado(l)) return { ok: false, error: ERRO_LOGIN_LIMITE };
  const atual = String(p.senhaAtual || ''), nova = String(p.senhaNova || '');
  const u = autenticar(a.ss, a.usr.login, atual);
  if (!u) { registrarFalha(l); return { ok: false, error: 'A senha atual não confere.' }; }
  zerarFalhas(l);
  const erro = senhaForte(nova); if (erro) return { ok: false, error: erro };
  if (nova === atual) return { ok: false, error: 'A nova senha precisa ser diferente da atual.' };
  const ac = acharUsuario(a.ss, a.usr.login);
  if (!ac || !gravarSenha(a.ss, ac.aba, l, nova, false, true)) return { ok: false, error: 'Não foi possível gravar a nova senha.' };
  revogarSessoesDe(l, a.token);
  return { ok: true };
}
function pessoaNoEscopo(usr, papelAlvo, u) {
  if (usr.papel === 'coordenador') return papelAlvo !== 'coordenador';
  if (usr.papel === 'supervisor') return (papelAlvo === 'tecnico' || papelAlvo === 'controlador') && nomeKey(u.ref) === nomeKey(usr.nome);
  return false;
}
function auditar(ss, quem, acao, alvo) {
  try {
    let sh = ss.getSheetByName(ABA_AUDIT);
    if (!sh) { sh = ss.insertSheet(ABA_AUDIT); sh.appendRow(['Data/hora', 'Quem', 'Papel', 'Ação', 'Alvo', 'Papel do alvo']); }
    sh.appendRow([new Date(), quem.nome, quem.papel, acao, alvo.nome, alvo.papel]);
  } catch (e) {}
}
function acaoRedefinirSenha(a, p) {
  if (a.usr.papel !== 'supervisor' && a.usr.papel !== 'coordenador') return { ok: false, error: 'Sem permissão.' };
  const papelAlvo = String(p.alvoPapel || ''), k = nomeKey(p.alvoNome);
  const g = gruposUsr().find(x => x[0] === papelAlvo);
  const u = g && k ? lerUsuarios(a.ss, g[1]).find(x => nomeKey(x.nome) === k && x.ativo) : null;
  if (!u || !u.login || !pessoaNoEscopo(a.usr, papelAlvo, u)) return { ok: false, error: 'Pessoa fora do seu alcance.' };
  const temp = senhaTemporaria();
  if (!gravarSenha(a.ss, g[1], chave(u.login), temp, true, true)) return { ok: false, error: 'Não foi possível redefinir.' };
  revogarSessoesDe(chave(u.login)); zerarFalhas(chave(u.login));
  auditar(a.ss, a.usr, 'Redefiniu senha', { nome: u.nome, papel: papelAlvo });      // nunca grava a senha
  return { ok: true, nome: u.nome, senhaTemporaria: temp };
}

/* ---------- ESCOPO DE EQUIPE (aplicado no servidor) ---------- */
/**
 * Quais equipes (supervisores) o perfil pode ver na PRODUÇÃO. Nunca confia no parâmetro:
 *   tecnico -> só ele mesmo · supervisor e controlador -> só a própria equipe · coordenador -> as pedidas (vazio = todas).
 * Devolve { set: {nomeKey:1} | null (todas), fixo: bool }.
 */
function escopoEquipes(usr, pedidas, ss) {
  if (usr.papel === 'coordenador') {
    const validas = {}; listaSupervisores(ss).forEach(n => { validas[nomeKey(n)] = 1; });
    const ped = String(pedidas || '').split('|').map(nomeKey).filter(Boolean).filter(k => validas[k]);
    return ped.length ? { set: ped.reduce((o, k) => { o[k] = 1; return o; }, {}), fixo: false }
                      : String(pedidas || '').trim() ? { set: {}, fixo: false } : { set: null, fixo: false };
  }
  const o = {}; if (usr.supervisor) o[nomeKey(usr.supervisor)] = 1;
  return { set: o, fixo: true };
}


/* ################################################################
 * ### Producao.gs
 * ################################################################ */
/* ---------- utilidades ---------- */
// Conserta texto com acento "quebrado" (ex.: INSTALAÃ‡ÃƒO -> INSTALAÇÃO), que acontece quando a
// exportação foi lida com a codificação errada. Texto normal passa direto, sem alteração.
const CP1252 = {0x20AC:0x80,0x201A:0x82,0x0192:0x83,0x201E:0x84,0x2026:0x85,0x2020:0x86,0x2021:0x87,0x02C6:0x88,0x2030:0x89,0x0160:0x8A,0x2039:0x8B,0x0152:0x8C,0x017D:0x8E,0x2018:0x91,0x2019:0x92,0x201C:0x93,0x201D:0x94,0x2022:0x95,0x2013:0x96,0x2014:0x97,0x02DC:0x98,0x2122:0x99,0x0161:0x9A,0x203A:0x9B,0x0153:0x9C,0x017E:0x9E,0x0178:0x9F};
function corrigeTexto(s) {
  s = String(s == null ? '' : s);
  if (!/[\u00C2\u00C3]/.test(s)) return s;
  try {
    let h = '';
    for (const ch of s) {
      let c = ch.codePointAt(0);
      if (CP1252[c]) c = CP1252[c];
      if (c > 255) return s;
      h += '%' + (c < 16 ? '0' : '') + c.toString(16);
    }
    return decodeURIComponent(h);
  } catch (e) { return s; }
}
function sa(s) { return corrigeTexto(s).normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function up(s) { return corrigeTexto(s).trim().toUpperCase(); }
function chave(s) { return sa(s).trim().toLowerCase(); }

// Normaliza o tipo: sem acento, maiúsculas, e qualquer sinal/espaço estranho
// (espaço não separável, hífen, ponto, espaço duplo) vira um único espaço.
function tipoLimpo(s) {
  return sa(corrigeTexto(s).toUpperCase()).replace(/[^A-Z0-9]+/g, ' ').trim();
}
function ehInstalacaoFibra(s) { return tipoLimpo(s).indexOf('INSTALACAO FIBRA') >= 0; }
// 6.9: tipo da OS concluída para o bloco "Produção por tipo" (Detalhes). A ordem importa.
//   inst = Instalação · reativ = Reativação · manut = Manutenção (Pendência) · transf = Transferência
//   repet = Instalação de repetidor · outros = o resto. (Cancelados = status CANCELADO: campo cancel do técnico)
function tipoProducao(s) {
  const t = tipoLimpo(s), tem = w => t.indexOf(w) >= 0;
  if (tem('TRANSFERENCIA')) return 'transf';
  if (tem('REATIVACAO')) return 'reativ';
  if (tem('REPETIDOR') && tem('INSTALACAO')) return 'repet';
  if (tem('INSTALACAO')) return 'inst';
  if (tem('PENDENCIA')) return 'manut';
  return 'outros';
}
// Prestação de contas e Liberação de combustível (abastecimento) seguem a mesma regra: ficam fora de Concluídos
// Tipos de OS que NÃO são contabilizados em lugar nenhum (Produção, Concluídos, Backlog): comparação por "contém", sem acento nem pontuação.
// Para incluir outro tipo, acrescente uma linha aqui (ex.: 'JEBNET INFORMACOES SOBRE TRANSFERENCIA DE ENDERECO').
const TIPOS_NAO_CONTAM = [
  'DNET INFORMACOES SOBRE TRANSFERENCIA DE ENDERECO'
];
function ehTipoNaoContado(s) {
  const t = tipoLimpo(s);
  for (let i = 0; i < TIPOS_NAO_CONTAM.length; i++) if (t.indexOf(TIPOS_NAO_CONTAM[i]) >= 0) return true;
  return false;
}
// Fora de Concluídos (e de Reabertura de Instalação/Pendência): prestação de contas, combustível e os tipos de TIPOS_NAO_CONTAM
function ehPrestacaoContas(s) {
  const t = tipoLimpo(s);
  return t.indexOf('PRESTACAO DE CONTAS') >= 0 || t.indexOf('COMBUSTIVEL') >= 0 || ehTipoNaoContado(s);
}

// Tipos que sempre contam como concluído (ver TIPOS_SEMPRE_CONTAM no topo)
function ehTipoSempreConta(s) {
  const t = tipoLimpo(s);
  for (let i = 0; i < TIPOS_SEMPRE_CONTAM.length; i++) if (t.indexOf(TIPOS_SEMPRE_CONTAM[i]) >= 0) return true;
  return false;
}
// Reabertura de verdade = coluna Reabertura = 1, exceto nos tipos que sempre contam
function ehReabertura(x) {
  return Number(String(x.re).replace(',', '.')) === 1 && !ehTipoSempreConta(x.tp);
}

// Classificação de UMA OS encerrada (fonte única da regra; usada por montar() e pelos testes).
//   cat: 'reabInst' | 'reabPend' | 'reabOutros' (reabertura) · 'outros' (prestação de contas / combustível) · 'inst' | 'pend' (contam como concluído)
function classificarOS(x) {
  const pc = ehPrestacaoContas(x.tp), inst = ehInstalacaoFibra(x.tp);
  // 6.2: reaberta e encerrada no MESMO DIA do primeiro encerramento (x.rd, ver marcarReabMesmoDia) conta também como concluída
  if (ehReabertura(x)) return { reab: true, concl: !!x.rd && !pc, cat: pc ? 'reabOutros' : inst ? 'reabInst' : 'reabPend', catC: inst ? 'inst' : 'pend' };
  if (pc) return { reab: false, concl: false, cat: 'outros' };
  return { reab: false, concl: true, cat: inst ? 'inst' : 'pend' };
}

/* ---------- metas por tipo de técnico ---------- */
function numPT(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  const t = String(v == null ? '' : v).trim().replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return isFinite(n) ? n : null;
}
// Aba Metas: Tipo | Meta I | Meta II | Meta III | Meta IV  ->  mapa['condominio'] = [3.5, 4.4, 5.5, 6.5]
function lerMetas(ss) { return viaCache('metas', CACHE_TTL_CFG, null, () => lerMetasRaw(ss)); }
function lerMetasRaw(ss) {
  const mapa = {}, sh = ss.getSheetByName(ABA_METAS);
  if (!sh || sh.getLastRow() < 2) return { ok: false, mapa: mapa };
  sh.getDataRange().getValues().slice(1).forEach(r => {
    const k = chave(r[0]);
    if (!k) return;
    const m = [1, 2, 3, 4].map(i => numPT(r[i]));
    if (m.some(x => x == null)) return;
    mapa[k] = m;
  });
  return { ok: Object.keys(mapa).length > 0, mapa: mapa };
}
// quantas metas (0 a 4) o valor já alcançou
function faixaMeta(v, metas) { let f = 0; metas.forEach(m => { if (v + 1e-9 >= m) f++; }); return f; }
// cor: abaixo de 1 de distância da Meta I = observação (laranja); mais longe = atenção (vermelho);
// Meta I = normal (verde); Meta II ou mais = acima (azul)
function nivelMeta(v, metas) {
  const f = faixaMeta(v, metas);
  if (f >= 2) return 'acima';
  if (f === 1) return 'normal';
  return v + 1e-9 >= metas[0] - 1 ? 'obs' : 'atencao';
}

// Cor da produção de um dia sem meta por tipo: até 2 = atenção · 3 = observação · 4 e 5 = normal · acima de 5 = acima
function nivelDia(c) { return c <= 2 ? 'atencao' : c === 3 ? 'obs' : c <= 5 ? 'normal' : 'acima'; }
// Nível (cor) do técnico. Única fonte da regra: o front só exibe o que vem daqui.
//   com metas do tipo -> nivelMeta da média por dia produzido
//   sem metas, período de um dia só -> nivelDia
//   sem metas, período longo -> metas Normal / Observação do período (aba Config)
function calcularNivel(o) {
  if (o.metas) return o.diasMeta ? nivelMeta(o.media, o.metas) : 'atencao';
  if (o.diario) return nivelDia(o.concl);
  return o.concl >= o.metaN ? 'normal' : o.concl >= o.metaO ? 'obs' : 'atencao';
}

function lerData(v) {
  if (v instanceof Date) return isNaN(v) ? null : v;
  if (v && typeof v === 'object' && typeof v.getTime === 'function') { const t = v.getTime(); return isNaN(t) ? null : new Date(t); }   // data vinda de outro contexto (testes)
  const m = String(v || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0));
  const i = String(v || '').match(/(\d{4})-(\d{2})-(\d{2})/);
  return i ? new Date(+i[1], +i[2] - 1, +i[3]) : null;
}
function dia(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function isoDia(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
const NOMES_MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

/**
 * Seleção do calendário (Produção mensal). Parâmetros:
 *   dias  = "2026-05-03,2026-05-10"   (dias avulsos)
 *   meses = "2026-04,2026-05"         (meses inteiros; no mês atual vale só até hoje)
 * Devolve o conjunto de dias (chaves yyyy-mm-dd), o menor/maior dia e o rótulo.
 */
function lerSelecao(p, hoje) {
  const set = {}, meses = [];
  String(p.meses || '').split(',').forEach(s => {
    const m = s.trim().match(/^(\d{4})-(\d{2})$/);
    if (!m) return;
    const y = +m[1], mo = +m[2] - 1, n = new Date(y, mo + 1, 0).getDate();
    meses.push({ y: y, mo: mo });
    for (let d = 1; d <= n; d++) { const dt = new Date(y, mo, d); if (dt <= hoje) set[isoDia(dt)] = 1; }
  });
  const chavesMeses = {};
  meses.forEach(x => { chavesMeses[x.y + '-' + ('0' + (x.mo + 1)).slice(-2)] = 1; });
  let avulsos = 0;
  String(p.dias || '').split(',').forEach(s => {
    const m = s.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return;
    const dt = new Date(+m[1], +m[2] - 1, +m[3]);
    if (dt > hoje) return;
    const k = isoDia(dt);
    if (!set[k]) { set[k] = 1; avulsos++; }
  });
  const chaves = Object.keys(set).sort();
  const partes = [];
  if (meses.length === 1) partes.push(NOMES_MES[meses[0].mo] + ' de ' + meses[0].y);
  else if (meses.length > 1) {
    const anos = Array.from(new Set(meses.map(x => x.y)));
    const todosDoAno = anos.length === 1 && meses.length === (anos[0] === hoje.getFullYear() ? hoje.getMonth() + 1 : 12);
    partes.push(todosDoAno ? 'Ano ' + anos[0] : meses.length + ' meses');
  }
  if (avulsos) partes.push(avulsos + (avulsos === 1 ? ' dia' : ' dias'));
  const iso2d = k => new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10));
  return {
    set: set, n: chaves.length,
    ini: chaves.length ? iso2d(chaves[0]) : null,
    fim: chaves.length ? iso2d(chaves[chaves.length - 1]) : null,
    rotulo: partes.length ? partes.join(' + ') : 'Calendário (sem seleção)'
  };
}
function br(d) { return Utilities.formatDate(d, Session.getScriptTimeZone(), 'dd/MM/yyyy'); }

/**
 * Lê uma aba de encerramentos e devolve as linhas já normalizadas.
 * Cada aba tem as colunas localizadas pelo próprio cabeçalho.
 */
// versão com cache (Encerramentos_Hoje usa o carimbo B2 do Sincronismo; Encerramentos usa C2)
// 6.5: memória por requisição (a mesma aba lida duas vezes no mesmo pedido não é lida/convertida de novo)
let _ABA_MEMO = {};
function lerAbaC(ss, nome) {
  if (_ABA_MEMO[nome]) return _ABA_MEMO[nome];
  return (_ABA_MEMO[nome] = lerAbaC0(ss, nome));
}
function lerAbaC0(ss, nome) {
  const s = sincMemo(ss);
  return viaCache('aba:' + nome, CACHE_TTL_DADOS, nome === ABA_HOJE ? s.hoje : s.base, () => lerAba(ss, nome),
    v => { (v.rows || []).forEach(x => { x.dt = x.dt ? new Date(x.dt) : null; x.dtr = x.dtr ? new Date(x.dtr) : null; }); return v; });
}
// 6.2: lerAbaC + marca das reaberturas feitas no mesmo dia do primeiro encerramento (x.rd). Use sempre esta.
function lerAbaR(ss, nome) {
  const v = lerAbaC(ss, nome);
  try { marcarReabMesmoDia(ss, v.rows, nome === ABA_HOJE); } catch (e) {}
  return v;
}
// 6.4: retrabalho pela coluna DT Conclusão. A mesma OS (Código; sem Código, Protocolo) com MAIS DE UM encerramento
// no MESMO DIA: o 1º encerramento do dia conta em Concluídos; cada encerramento seguinte é reabertura (retrabalho) e
// conta só em Reab. Inst. / Reab. Pend. (mesmo que a coluna Reabertura venha 0). Assim a OS conta uma vez em Concluídos
// e também nas reaberturas. A coluna "Data última reabertura" deixou de ser usada (não funcionava).
// OS com um único encerramento no dia e Reabertura = 1: vale o registro do sistema (aba Encerramentos_Registro), como na 6.2.
function marcarReabMesmoDia(ss, rows, ehHoje) {
  const hoje = isoDia(dia(new Date())), grupos = {};
  rows.forEach(x => {
    x.encDia = undefined;
    if (x.st !== 'ENCERRAMENTO') return;
    const id = x.cod || (x.prot ? 'p:' + x.prot : ''); if (!id) return;
    const dFim = x.dt ? isoDia(dia(x.dt)) : (ehHoje ? hoje : ''); if (!dFim) return;
    (grupos[id + '|' + dFim] || (grupos[id + '|' + dFim] = [])).push(x);
  });
  let reg = null;
  const registro = () => reg || (reg = lerRegistro(ss));
  Object.keys(grupos).forEach(k => {
    const g = grupos[k]; if (g.length < 2) return;
    g.sort((a, b) => (a.dt ? a.dt.getTime() : 0) - (b.dt ? b.dt.getTime() : 0));
    const p = g[0], dFim = k.slice(k.lastIndexOf('|') + 1);
    // 1º do dia já marcado como reabertura (Reabertura = 1 em todas as linhas): se o sistema não viu um encerramento
    // desta OS em OUTRO dia, ele é o encerramento original e conta em Concluídos
    if (ehReabertura(p)) {
      const r = registro()[p.cod] || (p.prot ? registro()['p:' + p.prot] : null);
      if (!(r && r.dt && isoDia(dia(new Date(r.dt))) !== dFim)) p.re = '0';
    }
    g.forEach((x, i) => {
      x.encDia = g.length; x.encOrdem = i + 1;
      x.encHoras = g.map(y => y.dt ? y.dt.getTime() : null);
      if (i === 0) return;
      x.re = '1'; x.rd = false; x.rdFonte = 'dia'; x.rdOrig = p.dt ? p.dt.getTime() : null;
    });
  });
  if (!rows.some(x => ehReabertura(x) && !x.encDia)) return;
  rows.forEach(x => {
    if (!ehReabertura(x) || x.encDia) return;
    const dFim = x.dt ? isoDia(dia(x.dt)) : (ehHoje ? hoje : '');
    const r = registro()[x.cod] || (x.prot ? registro()['p:' + x.prot] : null);
    if (r && r.dt) { x.rdOrig = r.dt; x.rd = isoDia(dia(new Date(r.dt))) === dFim; x.rdFonte = 'registro'; }
  });
}
/** 8.9: acha a coluna do protocolo REAL da OS (ex.: 20263995769 = ano + 7 dígitos) nas abas de encerramentos.
 *  Tenta os nomes conhecidos; se a coluna achada não tiver cara de protocolo (ex.: é o Código interno 4407948),
 *  procura a coluna cujos valores mais parecem protocolo (amostra de até 80 linhas). -1 = não achou. */
function colProtocolo(cab, dados, col) {
  const amostra = dados.slice(1, 81);
  const nota = j => { let n = 0, t = 0; amostra.forEach(r => { const v = digitosOS(r[j]); if (!v) return; t++; if (/^20\d{9}$/.test(v)) n++; }); return t ? n / t : 0; };
  const nomes = ['Protocolo', 'Protocolo Novo', 'protocolo_novo', 'Nº Protocolo', 'N° Protocolo', 'Numero Protocolo', 'Número do Protocolo', 'Protocolo OS', 'Protocolo da OS'];
  for (let i = 0; i < nomes.length; i++) { const k = col(nomes[i]); if (k >= 0 && nota(k) >= 0.5) return k; }
  let melhor = -1, mNota = 0.5;
  cab.forEach((c, j) => { const n = nota(j) + (String(c).indexOf('protoc') >= 0 ? 0.01 : 0); if (n > mNota) { mNota = n; melhor = j; } });
  if (melhor >= 0) return melhor;
  return col('Protocolo');           // sem amostra (aba vazia) ou formato diferente: mantém o comportamento anterior
}
// id para achar a OS na aba Prioridades: o Protocolo (quando a aba de encerramentos tem a coluna) ou o Código
function idPrio(x, pm) { return x.prot && pm && pm.mapa && pm.mapa[digitosOS(x.prot)] ? x.prot : x.cod; }
function lerAba(ss, nome) {
  const sh = ss.getSheetByName(nome);
  const dados = sh && sh.getLastRow() > 1 ? sh.getDataRange().getValues() : [];
  if (!dados.length) return { total: 0, rows: [] };

  const cab = dados[0].map(chave);
  const col = n => cab.indexOf(chave(n));
  const iAt = col('Atendente'), iSt = col('Status'), iTp = col('Tipo Solicitação'),
        iRe = col('Reabertura'), iDt = col('DT conclusão'), iAtr = col('Em atraso'), iCod = col('Código');
  const iProt = colProtocolo(cab, dados, col), iDtr = col('Data última reabertura');      // 6.2 / 8.9: protocolo real (ex.: 20263995769) e data da reabertura
  // cliente / cidade / bairro: tenta os nomes mais comuns e, se não achar, qualquer cabeçalho que contenha a palavra
  const acha = (nomes, contem) => {
    for (let i = 0; i < nomes.length; i++) { const k = col(nomes[i]); if (k >= 0) return k; }
    for (let j = 0; j < cab.length; j++) { if (contem.some(w => cab[j].indexOf(w) >= 0)) return j; }
    return -1;
  };
  const iCli = acha(['Cliente', 'Nome Cliente', 'Nome do Cliente', 'nome_cliente', 'Nome Completo Cliente'], ['cliente']);
  const iCid = acha(['Cidade'], ['cidade']);
  const iBai = acha(['Bairro'], ['bairro']);
  if (iAt < 0 || iSt < 0 || iTp < 0 || iRe < 0) {
    throw new Error('Cabeçalho da aba ' + nome + ' não reconhecido (precisa de Atendente, Status, Tipo Solicitação, Reabertura).');
  }

  const rows = dados.slice(1)
    .filter(r => iCod < 0 ? up(r[iAt]) : String(r[iCod]).trim() !== '')
    .map(r => ({
      at: up(r[iAt]),
      st: up(r[iSt]),
      tp: corrigeTexto(r[iTp]),
      re: String(r[iRe]).trim(),
      dt: iDt >= 0 ? lerData(r[iDt]) : null,
      atr: iAtr >= 0 ? up(r[iAtr]) : '',
      cod: iCod >= 0 ? String(r[iCod]).trim() : '',
      prot: iProt >= 0 ? String(r[iProt]).trim() : '',
      dtr: iDtr >= 0 ? lerData(r[iDtr]) : null,
      cli: iCli >= 0 ? corrigeTexto(r[iCli]).trim() : '',
      cid: iCid >= 0 ? corrigeTexto(r[iCid]).trim() : '',
      bai: iBai >= 0 ? corrigeTexto(r[iBai]).trim() : ''
    }));
  return { total: dados.length, rows: rows };
}

/**
 * Lê a aba Base_Abertos (solicitações ainda não atendidas) e agrupa por responsável.
 * Devolve { ok, mapa } onde mapa[nome] = { total, play: [...], agenda: [...] } (itens: {tipo, protocolo, cliente, cidade, bairro, status, emp}).
 * Cabeçalho aceita "em_play" ou "em play" (underscore e espaço são tratados igual).
 */
function nomeKey(s) { return sa(up(s)).replace(/\s+/g, ' '); }
function chaveH(s) { return chave(s).replace(/[_\s]+/g, ' '); }


/* 8.9: quando a OS foi remarcada.
 *  1) Se a Base_Abertos tiver uma coluna de data da remarcação (cabeçalho com "remarc" e "data"/"dt"/"hora"), usa ela.
 *  2) Senão, o sistema anota na aba Remarcacoes_Registro (criada sozinha) a 1ª vez que viu a OS com status de remarcação;
 *     quando a OS sai desse status, a linha sai junto (se for remarcada de novo, vale a nova data). */
const ABA_REM = 'Remarcacoes_Registro';
let REM_MEMO = null;
const ehStRemarc = st => /remarc|reagend|tratamento infra/i.test(sa(String(st || '')));
function colDataRemarc(cab) { return cab.findIndex(h => h.indexOf('remarc') >= 0 && /(^|\s)(data|dt|hora|quando)(\s|$)/.test(h)); }
function remarcRegistro(ss, dados, iSt, iProt) {
  if (REM_MEMO) return REM_MEMO;
  const atual = {};
  try {
    const agora = Date.now(), m = {};
    let sh = ss.getSheetByName(ABA_REM);
    const ult = sh ? sh.getLastRow() : 0;
    if (ult > 1) sh.getRange(2, 1, ult - 1, 2).getValues().forEach(r => { const p = digitosOS(r[0]), d = lerData(r[1]); if (p && d) m[p] = d.getTime(); });
    let mud = false;
    if (iSt >= 0 && iProt >= 0) dados.slice(1).forEach(r => {
      if (!ehStRemarc(r[iSt])) return;
      const p = digitosOS(r[iProt]); if (!p || atual[p]) return;
      if (m[p]) atual[p] = m[p]; else { atual[p] = agora; mud = true; }
    });
    if (Object.keys(m).some(p => !atual[p])) mud = true;
    if (mud) {
      if (!sh) { sh = ss.insertSheet(ABA_REM); sh.getRange(1, 1, 1, 2).setValues([['Protocolo', 'Remarcada em (visto pelo sistema)']]); }
      const ult2 = sh.getLastRow(); if (ult2 > 1) sh.getRange(2, 1, ult2 - 1, 2).clearContent();
      const rows = Object.keys(atual).map(p => [p, new Date(atual[p])]);
      if (rows.length) sh.getRange(2, 1, rows.length, 2).setValues(rows);
    }
  } catch (e) { try { registrarErro('remarcRegistro', e); } catch (e2) {} }
  REM_MEMO = atual;
  return atual;
}
function remarcDt(r, iDtRem, reg, prot) {
  if (iDtRem >= 0) { const v = msDataHora(r[iDtRem]); if (v) return v; }
  return reg[digitosOS(prot)] || null;
}
function lerAbertos(ss) { return viaCache('abertos', CACHE_TTL_DADOS, sincMemo(ss).abertos, () => lerAbertosRaw(ss)); }
function lerAbertosRaw(ss) {
  const sh = ss.getSheetByName(ABA_ABERTOS);
  if (!sh) return { ok: false, mapa: {} };
  if (sh.getLastRow() < 2) return { ok: true, mapa: {} };
  const dados = sh.getDataRange().getValues();
  const cab = dados[0].map(chaveH);
  const col = n => cab.indexOf(chaveH(n));
  const iResp = col('responsavel'), iPlay = col('em_play'), iTipo = col('tipo_solicitacao'),
        iProt = col('protocolo_novo'), iNome = col('nome_cliente'), iNome2 = col('nome_completo_cliente'), iCid = col('cidade'),
        iBai = col('bairro'), iSt = col('status_solicitacao'), iEq = col('equipe_solicitacao'), iC1 = col('cat_1'),
        iAtr = col('em_atraso'), iPz = col('data_prazo');
  const iMot = cab.findIndex(h => h.indexOf('motivo') >= 0);      // 6.4: coluna de motivo (ex.: motivo_remarcacao), se existir
  if (iResp < 0 || iPlay < 0) return { ok: false, mapa: {} };
  const iDtRem = colDataRemarc(cab), regRem = remarcRegistro(ss, dados, iSt, iProt);      // 8.9: quando foi remarcada

  const txt = (r, i) => i < 0 ? '' : corrigeTexto(r[i]).trim();
  const mapa = {};
  dados.slice(1).forEach(r => {
    const k = nomeKey(r[iResp]);
    if (!k) return;
    if (ehTipoNaoContado(txt(r, iTipo))) return;          // tipo que não é contabilizado (Play, agenda e Ativos)
    const m = mapa[k] || (mapa[k] = { total: 0, play: [], agenda: [] });
    m.total++;
    const tipoOS = txt(r, iTipo);
    const item = {
      tipo: tipoOS,
      protocolo: txt(r, iProt),
      cliente: txt(r, iNome) || txt(r, iNome2),
      cidade: txt(r, iCid),
      bairro: txt(r, iBai),
      status: txt(r, iSt),                                       // status_solicitacao (Agendado, Remarcação, Tratamento Infra...)
      mot: txt(r, iMot),                                         // 6.4: motivo (quando a Base_Abertos tem a coluna)
      emp: empresaDe(tipoOS, txt(r, iEq), txt(r, iC1)),          // mesma regra do Backlog
      atr: iAtr >= 0 && nomeKey(r[iAtr]) === 'SIM' ? 1 : 0,        // 1 = OS em atraso (coluna em_atraso = Sim)
      pz: iPz < 0 ? null : msDataHora(r[iPz]),                     // data_prazo em milissegundos (ou null)
      remDt: ehStRemarc(r[iSt]) ? remarcDt(r, iDtRem, regRem, r[iProt]) : null    // 8.9: data/hora da remarcação
    };
    if (nomeKey(r[iPlay]) === 'SIM') m.play.push(item);
    else m.agenda.push(item);   // agendado, ainda não iniciou
  });
  return { ok: true, mapa: mapa };
}

// 5.8: a data tem hora? (sem hora, a planilha guarda 00:00:00 e não serve para o Tempo Médio)
function temHora(d) { return d instanceof Date && !isNaN(d) && (d.getHours() || d.getMinutes() || d.getSeconds()); }
// 5.8: Tempo Médio = média dos intervalos entre encerramentos seguidos do mesmo dia; ult = último encerramento
function tempoEntreEnc(hs) {
  let soma = 0, n = 0, ult = null;
  Object.keys(hs || {}).forEach(k => {
    const l = hs[k].slice().sort((a, b) => a - b);
    for (let i = 1; i < l.length; i++) { const dm = (l[i] - l[i - 1]) / 60000; if (dm > 0 && dm < 600) { soma += dm; n++; } }
    if (l.length && (ult == null || l[l.length - 1] > ult)) ult = l[l.length - 1];
  });
  return { med: n ? Math.round(soma / n) : null, ult: ult };
}
// 5.7: status "Remarcação" (com ou sem acento, em qualquer caixa)
function ehRemarcacao(x) { return nomeKey(x && x.status).indexOf('REMARC') >= 0; }
// 6.4: cards Remarcações (Produção e Backlog): OS remarcadas = status com um destes termos (sem acento). Motivo:
// "Tratamento Infra" quando o status (ou a coluna de motivo da Base_Abertos, se existir) fala em INFRA; senão "Demais motivos".
const STATUS_REMARCADA = ['REMARC', 'REAGEND', 'TRATAMENTO INFRA'];
function ehRemarcada(st) { const k = nomeKey(st); return STATUS_REMARCADA.some(w => k.indexOf(w) >= 0); }
function remarcInfra(st, mot) { return (nomeKey(st) + ' ' + nomeKey(mot)).indexOf('INFRA') >= 0; }
// 5.7: supervisor pode ver a produção das outras equipes (o front manda outras=1 e, em sups, as equipes escolhidas).
// 8.15: virou um botão em cada página (Produção, Roteirizador, Escala, GPS, Premiação, Saldo BH, Buscar protocolo);
// cada página manda as próprias equipes. Sem sups = todas.
function supVeOutras(usr, p) { return usr.papel === 'supervisor' && String((p && p.outras) || '') === '1'; }
function escopoProducao(usr, p, ss) {
  if (supVeOutras(usr, p)) return escopoEquipes({ papel: 'coordenador' }, p.sups, ss);
  return escopoEquipes(usr, p.sups, ss);
}

/* ---------- principal ---------- */
function montar(p, a) {
  const ss = a.ss, usr = a.usr, cfg = a.cfg;
  const escopo = escopoProducao(usr, p, ss);              // equipes que o perfil pode ver (validado no servidor; o parâmetro nunca é confiado)

  // técnicos ativos (aba Técnicos: Técnico | Supervisor | Login | Senha | Ativo)
  // técnico logado enxerga só a si mesmo; controlador só a equipe dele; supervisor e coordenador recebem todos (o painel filtra por equipe)
  const tecs = [];
  const escIso = /^\d{4}-\d{2}-\d{2}$/.test(String(p.escala || '')) ? String(p.escala) : '';
  let esc = null, nEsc = 0, nExt = 0;
  if (usr.papel !== 'tecnico') { try { esc = lerEscala(ss); } catch (e) { esc = null; } }     // técnico não usa o filtro de escala
  const escDia = escIso && esc && esc.ok ? (esc.mapaDia(escIso) || {}) : null;
  const todosInat = usr.papel !== 'tecnico' && String(p.todos || '') === '1';   // 8.15: botão "Mostrar todos" (Produção): inclui os técnicos desativados
  lerUsuarios(ss, ABA_TEC).forEach(u => {
    if (!u.ativo && !todosInat) return;
    if (usr.papel === 'tecnico' && nomeKey(u.nome) !== nomeKey(usr.nome)) return;
    if (usr.papel !== 'tecnico' && escopo.set && !escopo.set[nomeKey(u.ref)]) return;          // supervisor / controlador: só a equipe; coordenador: as pedidas
    let escReg = null;
    if (escDia) {                                    // filtro de escala: só quem está de escala (TRA em dia de escala) ou de extra na data
      const e = escDia[nomeKey(u.nome)];
      if (!e || e.t === 'vazio' || !(e.t === 'extra' || (e.t === 'trab' && esc.datas.some(d => d.iso === escIso && d.escala)))) return;
      escReg = { tp: e.t === 'extra' ? 'extra' : 'escala', cod: e.c };
      if (e.t === 'extra') nExt++; else nEsc++;
    }
    tecs.push({ nome: up(u.nome), supervisor: u.ref, tipo: u.tipo, esc: escReg, tel: u.contato && u.contato.length >= 10 ? u.contato : '', inativo: !u.ativo });
  });

  const hoje = dia(new Date());
  const per = String(p.periodo || 'hoje');
  let pm = { ok: false, mapa: {} };
  try { pm = lerPrioridades(ss); } catch (e) {}      // sem a aba Prioridades (ou com erro) o painel funciona igual, sem marcas

  // quais abas entram, conforme o filtro
  const usaBase = per !== 'hoje';
  const usaHoje = per !== 'ontem' && per !== 'ultimo';

  try { registrarEncerramentosAuto(ss); } catch (e) {}      // 6.2: guarda o primeiro encerramento de cada OS (no máx. a cada 5 min)
  const base = usaBase ? lerAbaR(ss, ABA_BASE) : { total: 0, rows: [] };
  const hojeAba = usaHoje ? lerAbaR(ss, ABA_HOJE) : { total: 0, rows: [] };

  // linhas de Encerramentos_Hoje sem data de conclusão valem como "hoje"
  hojeAba.rows.forEach(x => { if (!x.dt) x.dt = hoje; });

  // se a mesma OS está nas duas abas, vale a de Encerramentos_Hoje
  const codsHoje = new Set(hojeAba.rows.filter(x => x.cod).map(x => x.cod));
  let linhas = base.rows.filter(x => !(x.cod && codsHoje.has(x.cod))).concat(hojeAba.rows);

  // período
  const datas = linhas.map(x => x.dt).filter(Boolean).map(dia);
  const minD = datas.length ? new Date(Math.min.apply(null, datas)) : hoje;
  const maxD = datas.length ? new Date(Math.max.apply(null, datas)) : hoje;
  let ini = minD, fim = maxD, rotulo = 'Todo o período da base', filtra = true, sel = null;
  const addDias = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  if (per === 'cal') { sel = lerSelecao(p, hoje); ini = sel.ini || hoje; fim = sel.fim || hoje; rotulo = sel.rotulo; filtra = false; }
  else if (per === 'tudo') { filtra = false; }
  else if (per === 'ultimo') { ini = fim = maxD; rotulo = 'Último dia com dados'; }
  else if (per === 'hoje') { ini = fim = hoje; rotulo = 'Hoje'; filtra = false; } // a aba já é só de hoje
  else if (per === 'ontem') { ini = fim = addDias(hoje, -1); rotulo = 'Ontem'; }
  else if (per === '7d') { ini = addDias(hoje, -6); fim = hoje; rotulo = 'Últimos 7 dias'; }
  else if (per === 'mes') { ini = new Date(hoje.getFullYear(), hoje.getMonth(), 1); fim = hoje; rotulo = 'Mês atual'; }
  else if (per === 'custom' && p.ini && p.fim) { ini = lerData(p.ini); fim = lerData(p.fim); rotulo = 'Personalizado'; }
  if (sel) {
    linhas = linhas.filter(x => x.dt && sel.set[isoDia(dia(x.dt))]);
  } else if (filtra) {
    linhas = linhas.filter(x => x.dt && dia(x.dt) >= ini && dia(x.dt) <= fim);
  }
  // no calendário a meta considera só os dias realmente selecionados (e não o intervalo todo)
  const nDias = sel ? Math.max(1, sel.n) : Math.max(1, Math.round((fim - ini) / 86400000) + 1);
  // período de um dia só (Hoje, Ontem ou início = fim): sem meta por tipo, o nível segue nivelDia
  const diario = per === 'hoje' || per === 'ontem' || !!(ini && fim && isoDia(ini) === isoDia(fim));
  // escala do dia (aba Escala): num período de um dia só, cada técnico ganha a situação na escala (T, F, D.O. ...)
  // e quem está de folga / day off / férias / afastado sai da lista padrão da tela (o botão "Mostrar todos" traz de volta)
  const escDiaIso = diario && !escIso && esc && esc.ok && ini ? isoDia(dia(ini)) : '';
  const escMapaDia = escDiaIso && esc.temDia(escDiaIso) ? esc.mapaDia(escDiaIso) : null;
  const leve = String(p.leve || '') === '1';   // resposta leve: sem as listas de OS (vêm sob demanda por acao=detalhe)

  // comparativo (Etapa 13): concluídos por técnico no dia anterior e no mesmo dia da semana passada (mesma regra de concluídos, aba Encerramentos)
  let cmpAnt = null, cmpSem = null;
  if (per === 'hoje' || per === 'ontem') {
    const diaBase = per === 'hoje' ? hoje : addDias(hoje, -1);
    const nomes = {}; tecs.forEach(t => { nomes[nomeKey(t.nome)] = 1; });
    try {
      const rb = lerAbaR(ss, ABA_BASE).rows;
      cmpAnt = concluidosPorTecnicoDia(rb, addDias(diaBase, -1), nomes);
      cmpSem = concluidosPorTecnicoDia(rb, addDias(diaBase, -7), nomes);
    } catch (e) { cmpAnt = cmpSem = null; }
  }

  // contagem por técnico
  const mapa = {};
  tecs.forEach(t => { mapa[nomeKey(t.nome)] = { dias: {}, reabInst: 0, reabPend: 0, inst: 0, pend: 0, concl: 0, outros: 0, reabOutros: 0, cancel: 0, atraso: 0, naBase: false, conclItens: [], reabItens: [], prioAtend: 0, hs: {}, tpProd: { inst: 0, reativ: 0, manut: 0, transf: 0, repet: 0, outros: 0 } }; });
  linhas.forEach(x => {
    const m = mapa[nomeKey(x.at)];
    if (!m) return;
    m.naBase = true;
    if (x.st === 'CANCELADO') m.cancel++;
    if (x.st !== 'ENCERRAMENTO') return;
    // controle por dia (dia produzido = ao menos um encerramento no dia)
    const kd = x.dt ? isoDia(dia(x.dt)) : '';
    const dd = kd ? (m.dias[kd] || (m.dias[kd] = { concl: 0, prod: 0, prio: 0 })) : { concl: 0, prod: 0, prio: 0 };
    dd.prod++;
    // 5.8: horários dos encerramentos (Tempo Médio e hora do último encerramento); só quando a data traz a hora
    if (kd && temHora(x.dt)) (m.hs[kd] || (m.hs[kd] = [])).push(x.dt.getTime());
    // prioridade atendida: o protocolo está na aba Prioridades e o encerramento é do dia do pedido ou depois
    const pmx = pm.ok ? pm.mapa[digitosOS(idPrio(x, pm))] : null;
    if (pmx && prioValeEnc(pmx, x.dt)) { m.prioAtend++; dd.prio++; }
    const cls = classificarOS(x);
    // Reabertura: conta só nas colunas de reabertura e sai de todo o resto
    // (Prestação de contas / combustível reabertos vão só para "Reab. prest. contas")
    if (cls.reab) {
      if (cls.cat === 'reabOutros') m.reabOutros++;
      else if (cls.cat === 'reabInst') m.reabInst++;
      else m.reabPend++;
      // 5.7: lista das reaberturas (aberta ao tocar em Reab. Inst. / Reab. Pend. na tela do técnico)
      if (m.reabItens.length < LIMITE_CONCL_ITENS) m.reabItens.push(comPrio({
        tipo: x.tp, protocolo: x.prot || x.cod, cliente: x.cli, cidade: x.cid, bairro: x.bai,
        status: x.rd ? 'Reaberta no mesmo dia' : 'Reaberta', emp: empresaDe(x.tp, '', ''), cat: cls.cat
      }, idPrio(x, pm), pm));
      if (!cls.concl) return;            // 6.2: reaberta no mesmo dia do primeiro encerramento segue e conta também em Concluídos
    }
    // Prestação de contas / combustível: só em "Outros tipos", fora de Instalação, Pendência e Concluídos
    const catC = cls.reab ? cls.catC : cls.cat;
    if (catC === 'outros') m.outros++;
    else {
      if (catC === 'inst') m.inst++; else m.pend++;
      m.concl++;
      m.tpProd[tipoProducao(x.tp)]++;                // 6.9: Produção por tipo (Detalhes)
      dd.concl++;
      // detalhe da OS concluída (aberto ao clicar no valor de Concluídos); limite de segurança por técnico
      if (m.conclItens.length < LIMITE_CONCL_ITENS) {
        m.conclItens.push(comPrio({
          tipo: x.tp, protocolo: x.prot || x.cod, cliente: x.cli, cidade: x.cid, bairro: x.bai,
          status: x.rd ? 'Concluído (reaberta no mesmo dia)' : 'Concluído', emp: empresaDe(x.tp, '', ''), cat: catC     // cat: inst | pend (5.7: Pendências / Instalações clicáveis)
        }, idPrio(x, pm), pm));
      }
    }
    if (x.atr.indexOf('SIM') === 0) m.atraso++;
  });

  const ab = lerAbertos(ss);

  const metaN = cfg.metaNormal * nDias, metaO = cfg.metaObs * nDias;
  const mt = lerMetas(ss);
  const tecnicos = tecs.map(t => {
    const m = mapa[nomeKey(t.nome)];
    const a = ab.mapa[nomeKey(t.nome)];
    const agendaN = a ? a.total : 0;
    const produziu = (m.concl + m.outros + m.reabInst + m.reabPend + m.reabOutros) > 0;
    const ativo = produziu || (per === 'hoje' && (!ab.ok || agendaN > 0));

    // metas do tipo (aba Metas) e métricas por dia produzido
    const metas = mt.mapa[chave(t.tipo)] || null;
    const diasArr = Object.keys(m.dias).sort().filter(k => m.dias[k].prod > 0).map(k => {
      const c = m.dias[k].concl;
      return { iso: k, d: k.slice(8, 10) + '/' + k.slice(5, 7), concl: c, prio: m.dias[k].prio || 0,
               faixa: metas ? faixaMeta(c, metas) : null, nivel: metas ? nivelMeta(c, metas) : null };
    });
    const diasProd = diasArr.length;
    const diasMeta = per === 'hoje' ? (ativo ? 1 : 0) : diasProd;      // dias que entram na meta / GAP
    const metaRef = metas ? metas[cfg.metaGap - 1] : cfg.metaPadrao;
    const metaPer = Math.round(metaRef * diasMeta * 100) / 100;
    const media = diasMeta ? Math.round(m.concl / diasMeta * 100) / 100 : 0;
    const nivel = calcularNivel({ metas: metas, diasMeta: diasMeta, media: media, concl: m.concl, diario: diario, metaN: metaN, metaO: metaO });
    const tk = nomeKey(t.nome);
    const playIt = a ? a.play.map(it => comPrio(it, it.protocolo, pm)) : [];       // OS em execução / agendadas, com a marca de prioridade
    const agIt = a ? a.agenda.map(it => comPrio(it, it.protocolo, pm)) : [];
    const eD = escMapaDia ? escMapaDia[tk] : null;
    const escSit = !escMapaDia ? undefined : (eD && eD.t !== 'vazio' ? eD.t : 'sem');      // 'sem' = não está na escala (continua aparecendo)
    const regTec = {
      nome: t.nome, supervisor: t.supervisor, tipo: t.tipo, tel: t.tel, inativo: t.inativo || undefined,   // 8.15: só com "Mostrar todos"
      reabInst: m.reabInst, reabPend: m.reabPend, inst: m.inst, pend: m.pend, concl: m.concl,
      outros: m.outros, reabOutros: m.reabOutros, cancel: m.cancel, atraso: m.atraso,
      tpProd: m.tpProd,                                                                 // 6.9: concluídos por tipo
      nivel: nivel,
      escTipo: t.esc ? t.esc.tp : undefined, escCod: t.esc ? t.esc.cod : undefined,    // só com o filtro de escala ligado
      escSit: escSit, escDiaCod: eD && eD.c ? eD.c : undefined,                         // escala do dia (só em período de um dia)
      // fora da escala do dia: folga / D.O. / férias / afastado e sem produção nem OS em play (quem trabalhou continua na lista)
      escFora: escSit && ESC_FORA[escSit] && !produziu && !playIt.length ? true : undefined,
      metasTipo: metas,                 // [Meta I, II, III, IV] ou null (sem Tipo / Tipo fora da aba Metas)
      metaRef: metaRef,                 // meta diária usada no GAP
      diasProd: diasProd, diasMeta: diasMeta,
      metaPer: metaPer,                 // meta do período = metaRef x dias produzidos
      gap: Math.round((m.concl - metaPer) * 100) / 100,
      media: media,
      dias: diasArr.slice(-62),         // detalhe diário (últimos 62 dias produzidos)
      semBase: !m.naBase,
      play: !ab.ok ? 'na' : agendaN ? (a.play.length ? 'play' : 'parado') : (produziu ? 'fim' : 'vazio'),
      produziu: produziu,
      // ativo: agendado (só no filtro Hoje) ou com encerramento no período; sem a base de abertos, em Hoje conta todos
      ativo: ativo,
      conclItens: m.conclItens,
      reabItens: m.reabItens,
      playItens: playIt,
      agendaItens: agIt,
      agenda: agendaN,
      // contadores para o detalhamento (a resposta leve não traz as listas): OS em atraso e prioridades
      playAtr: playIt.filter(x => x.atr).length, agendaAtr: agIt.filter(x => x.atr).length,
      prioPend: playIt.concat(agIt).filter(x => x.prio).length,   // prioridades ainda na agenda do técnico
      remarc: playIt.concat(agIt).filter(ehRemarcacao).length,     // 5.7: OS agendadas com ele com status Remarcação
      // 6.4: card Remarcações: OS remarcadas na agenda dele, por motivo (Tratamento Infra / demais)
      remInfra: playIt.concat(agIt).filter(x => ehRemarcada(x.status) && remarcInfra(x.status, x.mot)).length,
      remOut: playIt.concat(agIt).filter(x => ehRemarcada(x.status) && !remarcInfra(x.status, x.mot)).length,
      prioAtend: m.prioAtend                                       // prioridades atendidas por ele no período
    };
    const tmp = tempoEntreEnc(m.hs);
    regTec.tmMed = tmp.med;           // 5.8: minutos médios entre um encerramento e o próximo, no mesmo dia (null = sem hora suficiente)
    regTec.ultEnc = tmp.ult;          // 5.8: hora (ms) do último encerramento do período
    if (cmpAnt) { regTec.cmpOntem = cmpAnt[tk] || 0; regTec.cmpSemana = cmpSem[tk] || 0; }   // comparativo por técnico (o front soma os visíveis)
    return leve ? aliviarTecnico(regTec) : regTec;
  });

  const sinc = lerSinc(ss);

  const resp = {
    ok: true,
    usuario: usuarioPublico(usr),
    titulo: cfg.titulo, subtitulo: cfg.subtitulo,
    atualizado: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM HH:mm'),
    // horários da aba Sincronismo (milissegundos): B2 = Encerramentos_Hoje, C2 = Encerramentos
    hojeAtualizadoMs: sinc.hoje,
    baseAtualizadoMs: sinc.base,
    // em "Hoje" a aba pode estar vazia no começo do dia, isso é normal e não gera aviso
    abertosOk: ab.ok,
    baseVazia: per !== 'hoje' && !base.total && !hojeAba.total,
    periodo: { ini: br(ini), fim: br(fim), iniBR: br(ini), fimBR: br(fim), rotulo: rotulo },
    supervisores: usr.papel === 'tecnico' ? [] : usr.papel === 'coordenador' || supVeOutras(usr, p) ? listaSupervisores(ss) : supervisoresDoControlador(ss, usr),
    equipeFixa: usr.papel !== 'coordenador',            // true = o perfil não escolhe equipes (o servidor já limita)
    equipesTodas: usr.papel === 'supervisor' ? listaSupervisores(ss) : undefined,   // 8.15: lista do botão "Ver outras equipes" (cada página escolhe as suas)
    agoraMs: Date.now(),
    alerta: cfg.alerta, intervalos: cfg.intervalos,
    prioOk: pm.ok,
    escalaDatas: usr.papel === 'tecnico' || !esc || !esc.ok ? null : escalaDatasEscopo(esc, escopo, ss),      // datas do filtro de escala, contadas só no escopo
    escala: escIso ? { ok: !!(esc && esc.ok), data: escIso, nEscala: nEsc, nExtra: nExt } : null,
    escalaDia: escMapaDia ? { data: escDiaIso } : null,     // escala do dia aplicada à lista (o front esconde quem está fora)
    metas: { normal: metaN, obs: metaO },
    metaGap: cfg.metaGap,
    metasOk: mt.ok,
    tecnicos: tecnicos
  };
  // Etapa 13: comparativo do total (só Hoje e Ontem) e expediente para a projeção do dia
  if (cmpAnt) {
    const soma = o => Object.keys(o).reduce((a, k) => a + o[k], 0);
    resp.comparativo = { ontem: soma(cmpAnt), mesmoDiaSemanaPassada: soma(cmpSem), base: per };
  }
  resp.expediente = { ini: cfg.expedIni, fim: cfg.expedFim };
  resp.parado = cfg.parado;          // 8.19: minutos sem encerrar OS para o selo "Parado"
  return resp;
}

// Contagem de escala / extra por data, só das pessoas do escopo (o mapa completo da escala não sai do servidor)
function escalaDatasEscopo(esc, escopo, ss) {
  if (!escopo.set) return esc.datas;
  const nomes = {};
  lerUsuarios(ss, ABA_TEC).forEach(u => { if (u.ativo && escopo.set[nomeKey(u.ref)]) nomes[nomeKey(u.nome)] = 1; });
  return esc.datas.map(d => {
    let nE = 0, nX = 0; const dia = esc.mapaDia(d.iso) || {};
    Object.keys(nomes).forEach(k => { const e = dia[k]; if (!e) return; if (e.t === 'extra') nX++; else if (e.t === 'trab' && d.escala) nE++; });
    return { iso: d.iso, escala: d.escala, nEscala: nE, nExtra: nX };
  });
}
// Controlador: a lista de equipes do filtro tem só a equipe dele (nome como está na aba Supervisor / Técnicos)
function supervisoresDoControlador(ss, usr) {
  const k = nomeKey(usr.supervisor);
  const l = listaSupervisores(ss).filter(n => nomeKey(n) === k);
  return l.length ? l : (usr.supervisor ? [usr.supervisor] : []);
}
// Resposta leve (Etapa 8): troca as listas pesadas de OS por contadores
function aliviarTecnico(t) {
  const c = Object.assign({}, t);
  c.conclN = (t.conclItens || []).length; c.playN = (t.playItens || []).length; c.agendaN = (t.agendaItens || []).length;
  c.reabN = (t.reabItens || []).length;
  delete c.conclItens; delete c.playItens; delete c.agendaItens; delete c.reabItens;
  return c;
}
// Concluídos de um dia, por técnico (mesma regra de concluídos da tela). nomes = { nomeKey: 1 } dos técnicos visíveis
function concluidosPorTecnicoDia(rows, d, nomes) {
  const k = isoDia(d), r = {};
  rows.forEach(x => {
    if (!x.dt || x.st !== 'ENCERRAMENTO' || isoDia(dia(x.dt)) !== k) return;
    const n = nomeKey(x.at);
    if (!nomes[n] || !classificarOS(x).concl) return;
    r[n] = (r[n] || 0) + 1;
  });
  return r;
}

/* ---------- ações sob demanda (todas exigem o token) ---------- */
// acao=detalhe: tec, lista = concl | play | agenda | reab (+ mesmos filtros de período e equipes). Técnico só recebe a própria lista.
function acaoDetalhe(p, a) {
  const lista = String(p.lista || '');
  if (['concl', 'play', 'agenda', 'reab'].indexOf(lista) < 0) return { ok: false, error: 'Lista inválida.' };
  const r = montar(Object.assign({}, p, { leve: '0' }), a);
  if (!r.ok) return r;
  const k = nomeKey(p.tec);
  const t = (r.tecnicos || []).find(x => nomeKey(x.nome) === k);   // montar() já limita ao escopo do perfil
  const itens = !t ? [] : lista === 'concl' ? t.conclItens : lista === 'play' ? t.playItens : lista === 'reab' ? (t.reabItens || []) : t.agendaItens;
  return { ok: true, tec: String(p.tec || ''), lista: lista, itens: itens };
}
// acao=os: descrição de abertura de uma OS do Backlog (técnico só vê OS dele)
function acaoOS(p, a) {
  const id = String(p.id || '').trim();
  const b = lerBacklog(a.ss);
  if (!b.ok) return { ok: false, error: b.motivo };
  let x = b.itens.find(i => i.id === id);
  if (x && a.usr.papel === 'tecnico' && nomeKey(x.resp) !== nomeKey(a.usr.nome)) x = null;
  return { ok: true, id: id, desc: x ? x.desc : '' };
}
// acao=concluidosHoje: técnico só recebe as dele; com p.sups (validado) só os técnicos das equipes pedidas
function acaoConcluidosHoje(p, a) {
  const ch = concluidosHojeDetalhe(a.ss, a.usr.papel === 'tecnico' ? a.usr.nome : '', nomesDoEscopoBacklog(a, p));
  if (!ch) return { ok: false, error: 'Não foi possível ler os concluídos de hoje.' };
  return { ok: true, total: ch.total, itens: ch.itens };
}


/* ################################################################
 * ### Backlog.gs
 * ################################################################ */
/* ---------- BACKLOG (aba Base_Abertos) ---------- */
const EMPRESAS_PREFIXO = ['JEBNET', 'DNET', 'GIGANET', 'EMX'];   // o que não tiver prefixo é INFOLINK

// Empresa: 1) prefixo do tipo  2) equipe_solicitacao / cat_1  3) INFOLINK
function empresaDe(tipo, equipe, cat1) {
  const t = tipoLimpo(tipo);
  for (let i = 0; i < EMPRESAS_PREFIXO.length; i++) {
    const e = EMPRESAS_PREFIXO[i];
    if (t === e || t.indexOf(e + ' ') === 0) return e;
  }
  const x = ' ' + tipoLimpo(equipe) + ' | ' + tipoLimpo(cat1) + ' ';
  for (let i = 0; i < EMPRESAS_PREFIXO.length; i++) {
    if (x.indexOf(' ' + EMPRESAS_PREFIXO[i] + ' ') >= 0) return EMPRESAS_PREFIXO[i];
  }
  return 'INFOLINK';
}

// Categoria do backlog a partir do tipo (a ordem importa: Retrabalho vence Instalação/Pendência)
function categoriaDe(tipo) {
  const t = tipoLimpo(tipo);
  const tem = s => t.indexOf(s) >= 0;
  if (tem('RETRABALHO')) return 'retrab';
  if (tem('TRANSFERENCIA')) return 'transf';
  if (tem('REATIVACAO')) return 'reativ';
  if (tem('REPETIDOR')) return 'repet';
  if (tem('ROTEADOR') || tem('ROTEA')) return 'troca';
  if (tem('INSTALACAO FIBRA')) return 'inst';
  if (tem('PENDENCIA')) return 'pend';
  if (tem('SERVICO')) return 'serv';
  return 'outros';
}

// Aceita data/hora real da planilha, "aaaa-mm-dd hh:mm:ss(.ffffff)" ou "dd/mm/aaaa hh:mm"; devolve milissegundos
function msDataHora(v) {
  if (v instanceof Date) return isNaN(v) ? null : v.getTime();
  const s = String(v == null ? '' : v).trim();
  if (!s) return null;
  let m = s.match(/(\d{4})-(\d{2})-(\d{2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
  m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[\s,-]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
  return null;
}
function coordenada(v, max) {
  const n = parseFloat(String(v == null ? '' : v).replace(',', '.'));
  return isFinite(n) && Math.abs(n) <= max && n !== 0 ? n : null;
}
function ehFila(resp) {
  const k = nomeKey(resp);
  return !k || /^(AGENDAMENTO|ROTEIRIZADOR)(\s|$)/.test(k);
}

// Equipe do setor: contém "Gestão de OS" (aceita "Gestão de O.S", "DNET - Gestão de O.S", "Gestão De O.S - LB Jebnet"...)
function ehGestaoOS(eq) {
  return tipoLimpo(eq).replace(/ /g, '').indexOf('GESTAODEOS') >= 0;
}

// Tipos de OS que NÃO entram na soma do backlog (comparação por "contém", sem acento/pontuação)
const TIPOS_FORA_BACKLOG = [
  'VALIDACAO DE INVIABILIDADE TECNICA',
  'VERIFICACAO DE CAIXA',
  'VALIDACAO PRESTACAO DE CONTAS',
  'LIBERACAO DE COMBUSTIVEL'
];
function ehForaDoBacklog(tipo) {
  if (ehTipoNaoContado(tipo)) return true;           // tipos de TIPOS_NAO_CONTAM (Producao.gs)
  const t = tipoLimpo(tipo);
  for (let i = 0; i < TIPOS_FORA_BACKLOG.length; i++) {
    if (t.indexOf(TIPOS_FORA_BACKLOG[i]) >= 0) return true;
  }
  return false;
}

// Supervisor de cada técnico (aba Técnicos: A = nome, B = supervisor, E = ativo). Usado no filtro de supervisor do Backlog.
function lerSupervisoresTec(ss) {
  const mapa = {};
  lerUsuarios(ss, ABA_TEC).forEach(u => { if (u.ref) mapa[nomeKey(u.nome)] = u.ref; });
  return { mapa: mapa, lista: listaSupervisores(ss) };
}

// Contato (WhatsApp) dos técnicos, aba Técnicos coluna F. Devolve { nomeKey: só dígitos } apenas dos técnicos pedidos em "chaves" (lista de nomeKey).
// Número com menos de 10 dígitos (ou vazio) é ignorado.
// 1º tenta o nome idêntico (sem acento, maiúsculas, espaços). Se não achar, aceita o técnico que tenha o MESMO primeiro e o MESMO último
// nome (ignorando "de/da/do/dos/das/e"), mas só quando houver um único número possível: na dúvida não envia (evita mandar a OS para a pessoa errada).
const NOME_PARTICULAS = { DE: 1, DA: 1, DO: 1, DAS: 1, DOS: 1, E: 1 };
function nomeTokens(k) { return String(k || '').split(' ').filter(t => t && !NOME_PARTICULAS[t]); }
function acharContato(com, exato, k) {
  if (exato[k]) return { tel: exato[k].contato, como: 'nome idêntico' };
  const t = nomeTokens(k);
  if (t.length < 2) return null;
  const nums = {};
  com.forEach(u => { const tu = nomeTokens(nomeKey(u.nome)); if (tu.length >= 2 && tu[0] === t[0] && tu[tu.length - 1] === t[t.length - 1]) nums[u.contato] = u.nome; });
  const ks = Object.keys(nums);
  return ks.length === 1 ? { tel: ks[0], como: 'primeiro e último nome (' + nums[ks[0]] + ')' } : null;
}
function contatosTec(ss, chaves) {
  const quer = {}; (chaves || []).forEach(k => { if (k) quer[k] = 1; });
  const com = lerUsuarios(ss, ABA_TEC).filter(u => u.contato && u.contato.length >= 10);
  const exato = {};
  com.forEach(u => { const k = nomeKey(u.nome); if (!exato[k] || (u.ativo && !exato[k].ativo)) exato[k] = u; });
  const o = {};
  Object.keys(quer).forEach(k => { const r = acharContato(com, exato, k); if (r) o[k] = r.tel; });
  return o;
}
/** Diagnóstico (rode no editor do Apps Script): para cada responsável das OS abertas, diz se achou o contato e por quê. */
function diagnosticoContatos() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const tec = lerUsuarios(ss, ABA_TEC);
  const com = tec.filter(u => u.contato && u.contato.length >= 10);
  Logger.log('Aba Técnicos: ' + tec.length + ' linhas, ' + com.length + ' com contato válido (10+ dígitos).');
  const exato = {}; com.forEach(u => { exato[nomeKey(u.nome)] = u; });
  const vistos = {};
  lerBacklog(ss).itens.forEach(x => {
    if (x.fila || !x.resp) return;
    const k = nomeKey(x.resp); if (vistos[k]) return; vistos[k] = 1;
    const r = acharContato(com, exato, k);
    const linha = tec.filter(u => nomeKey(u.nome) === k)[0];
    Logger.log((r ? 'OK      ' : 'SEM CONTATO ') + x.resp + (r ? ' -> ' + r.tel + ' [' + r.como + ']' : (linha ? ' (está na aba, mas a coluna Contato está vazia ou com menos de 10 dígitos: "' + linha.contato + '")' : ' (nome não encontrado na aba Técnicos)')));
  });
}

function lerBacklog(ss) { return viaCache('backlog', CACHE_TTL_DADOS, sincMemo(ss).abertos, () => lerBacklogRaw(ss)); }
function lerBacklogRaw(ss) {
  const supT = lerSupervisoresTec(ss);
  const sh = ss.getSheetByName(ABA_ABERTOS);
  if (!sh) return { ok: false, motivo: 'A aba ' + ABA_ABERTOS + ' não foi encontrada.', itens: [] };
  if (sh.getLastRow() < 2) return { ok: true, itens: [] };
  const dados = sh.getDataRange().getValues();
  const cab = dados[0].map(chaveH);
  const col = n => cab.indexOf(chaveH(n));
  const I = {
    prot: col('protocolo_novo'), cli: col('nome_cliente'), cli2: col('nome_completo_cliente'),
    t1: col('numero_1'), t2: col('numero_2'), cid: col('cidade'), bai: col('bairro'), rua: col('rua'), num: col('numero_casa'),
    lat: col('latitude'), lon: col('longitude'), tipo: col('tipo_solicitacao'), st: col('status_solicitacao'),
    ab: col('data_abertura'), pz: col('data_prazo'), atr: col('em_atraso'), resp: col('responsavel'), play: col('em_play'),
    c1: col('cat_1'), c2: col('cat_2'), c3: col('cat_3'), c4: col('cat_4'), c5: col('cat_5'),
    at: col('atendente_origem'), desc: col('descricao_abertura'), orig: col('protocolo_os_original'), eq: col('equipe_solicitacao'),
    mot: cab.findIndex(h => h.indexOf('motivo') >= 0),         // 6.4: motivo da remarcação (ex.: motivo_remarcacao), se a aba tiver
    dtRem: colDataRemarc(cab)                                  // 8.9: data da remarcação (se a aba tiver)
  };
  const regRem = remarcRegistro(ss, dados, I.st, I.prot);
  if (I.tipo < 0 || I.atr < 0) {
    return { ok: false, motivo: 'Cabeçalho da aba ' + ABA_ABERTOS + ' não reconhecido (precisa de tipo_solicitacao e em_atraso).', itens: [] };
  }
  const txt = (r, i) => i < 0 ? '' : corrigeTexto(r[i]).trim();
  const itens = [];
  dados.slice(1).forEach(r => {
    const tipo = txt(r, I.tipo), prot = txt(r, I.prot);
    if (!tipo && !prot) return;                       // linha vazia
    if (ehForaDoBacklog(tipo)) return;                // tipos que não contam no backlog
    if (I.eq >= 0 && !ehGestaoOS(txt(r, I.eq))) return;   // só o setor Gestão de OS (coluna equipe_solicitacao = AD)
    const emp = empresaDe(tipo, txt(r, I.eq), txt(r, I.c1));
    const cats = [I.c1, I.c2, I.c3, I.c4, I.c5].map(i => txt(r, i)).filter(Boolean);
    const rua = txt(r, I.rua), num = txt(r, I.num);
    let desc = txt(r, I.desc).replace(/\s+/g, ' ');
    if (desc.length > 1200) desc = desc.slice(0, 1200) + '…';
    const resp = txt(r, I.resp);
    itens.push({
      id: prot,
      cli: txt(r, I.cli) || txt(r, I.cli2),
      t1: txt(r, I.t1), t2: txt(r, I.t2),
      cid: txt(r, I.cid), bai: txt(r, I.bai), end: (rua + (num && rua ? ', ' : '') + num).trim(),
      lat: coordenada(I.lat < 0 ? '' : r[I.lat], 90), lon: coordenada(I.lon < 0 ? '' : r[I.lon], 180),
      tipo: tipo.replace(/^\s*(JEBNET|DNET|GIGANET|EMX)\s*-\s*/i, ''),
      st: txt(r, I.st),
      ab: msDataHora(I.ab < 0 ? '' : r[I.ab]), pz: msDataHora(I.pz < 0 ? '' : r[I.pz]),
      atr: nomeKey(r[I.atr]) === 'SIM' ? 1 : 0,
      resp: resp, fila: ehFila(resp) ? 1 : 0,
      sup: supT.mapa[nomeKey(resp)] || '',
      play: I.play >= 0 && nomeKey(r[I.play]) === 'SIM' ? 1 : 0,
      emp: emp, cat: categoriaDe(tipo),
      cats: cats, at: txt(r, I.at), desc: desc, orig: txt(r, I.orig), eq: txt(r, I.eq), mot: txt(r, I.mot),
      remDt: ehStRemarc(r[I.st]) ? remarcDt(r, I.dtRem, regRem, prot) : null       // 8.9: data/hora da remarcação
    });
  });
  return { ok: true, itens: itens };
}

// Concluídos de hoje (aba Encerramentos_Hoje), mesma regra da produção: ENCERRAMENTO, sem prestação de contas, sem reabertura.
// Com "somenteNome" conta só as OS desse técnico (visão do técnico).
function concluidosHoje(ss, somenteNome, nomes) {
  try {
    const a = lerAbaR(ss, ABA_HOJE), k = somenteNome ? nomeKey(somenteNome) : '';
    return a.rows.filter(x => (!k || nomeKey(x.at) === k) && (!nomes || nomes[nomeKey(x.at)]) && x.st === 'ENCERRAMENTO' && !ehPrestacaoContas(x.tp) && (!ehReabertura(x) || x.rd)).length;
  } catch (e) { return null; }
}

// Detalhe dos concluídos de hoje: MESMA regra de concluidosHoje() (ENCERRAMENTO, sem prestação de contas, sem reabertura).
// Devolve { total, itens }; itens limitados a LIMITE_CONCL_HOJE_ITENS (o total continua sendo o real).
// Com "somenteNome" devolve só as OS desse técnico (visão do técnico). Em erro devolve null.
const LIMITE_CONCL_HOJE_ITENS = 600;
function concluidosHojeDetalhe(ss, somenteNome, nomes) {
  try {
    const a = lerAbaR(ss, ABA_HOJE), k = somenteNome ? nomeKey(somenteNome) : '';
    const l = a.rows.filter(x => (!k || nomeKey(x.at) === k) && (!nomes || nomes[nomeKey(x.at)]) && x.st === 'ENCERRAMENTO' && !ehPrestacaoContas(x.tp) && (!ehReabertura(x) || x.rd));
    let pm = null; try { pm = lerPrioridades(ss); } catch (e2) {}
    return {
      total: l.length,
      itens: l.slice(0, LIMITE_CONCL_HOJE_ITENS).map(x => comPrio({
        tipo: x.tp, protocolo: x.prot || x.cod, cliente: x.cli, cidade: x.cid, bairro: x.bai,
        tecnico: x.at, emp: empresaDe(x.tp, '', ''), cat: categoriaDe(x.tp), status: 'Concluído'
      }, idPrio(x, pm), pm))
    };
  } catch (e) { return null; }
}

/**
 * Equipes pedidas no filtro "Filtrar por supervisor" do Backlog (p.sups = nomes separados por |), validadas contra a lista real de supervisores.
 * O backlog é geral para supervisor, controlador e coordenador; o filtro só RESTRINGE. Técnico nunca usa filtro (só vê as OS dele).
 */
function supsBacklog(a, p) {
  if (a.usr.papel === 'tecnico') return [];
  const validas = {}; listaSupervisores(a.ss).forEach(n => { validas[nomeKey(n)] = 1; });
  return String(p.sups || '').split('|').map(nomeKey).filter(k => k && validas[k]);
}
// { nomeKey do técnico: 1 } dos técnicos das equipes filtradas, ou null quando não há filtro
function nomesDoEscopoBacklog(a, p) {
  const sups = supsBacklog(a, p);
  if (!sups.length) return null;
  const o = {};
  lerUsuarios(a.ss, ABA_TEC).forEach(u => { if (u.ativo && sups.indexOf(nomeKey(u.ref)) >= 0) o[nomeKey(u.nome)] = 1; });
  return o;
}

/* 8.25: quem tem OS aberta e hoje está de folga, day off, férias ou afastado na aba Escala.
   { ok, iso, fora: { nomeKey: { t: tipo, volta: 'aaaa-mm-dd' do próximo dia de trabalho/extra ou '' } }, sem: nº de responsáveis fora da aba ou com o dia vazio } */
function foraDaEscalaHoje(ss, nomes) {
  const iso = isoDia(dia(new Date())), r = { ok: false, iso: iso, fora: {}, sem: 0 };
  try {
    const e = lerEscala(ss), m = e && e.ok ? e.mapaDia(iso) : null;
    if (!m) return r;
    r.ok = true;
    const prox = e.dias.filter(d => d > iso).sort();
    nomes.forEach(k => {
      const x = m[k];
      if (!x || x.t === 'vazio') { r.sem++; return; }
      if (!ESC_FORA[x.t]) return;
      r.fora[k] = { t: x.t, volta: prox.find(d => { const y = e.mapaDia(d)[k]; return y && (y.t === 'trab' || y.t === 'extra'); }) || '' };
    });
  } catch (err) { r.ok = false; }                 // sem a Escala o Backlog funciona igual
  return r;
}

function montarBacklog(p, a) {
  const ss = a.ss, usr = a.usr;
  const b = lerBacklog(ss);
  if (!b.ok) return { ok: false, error: b.motivo };
  const tec = usr.papel === 'tecnico';
  const sups = supsBacklog(a, p), nomes = nomesDoEscopoBacklog(a, p);
  // técnico: só as OS abertas em que ele é o responsável; demais: backlog geral (restrito pelo filtro de equipes, se houver)
  const itens = tec ? b.itens.filter(x => nomeKey(x.resp) === nomeKey(usr.nome))
            : sups.length ? b.itens.filter(x => sups.indexOf(nomeKey(x.sup)) >= 0) : b.itens;
  const sinc = lerSinc(ss);
  const leve = String(p.leve || '') === '1';   // leve: OS sem a descrição (vem por acao=os) e sem a lista de concluídos (vem por acao=concluidosHoje)
  const ch = leve ? null : concluidosHojeDetalhe(ss, tec ? usr.nome : '', nomes);
  const lista0 = leve ? itens.map(x => { const c = Object.assign({}, x); c.temDesc = c.desc ? 1 : 0; delete c.desc; return c; }) : itens;
  let pm = { ok: false, mapa: {} };
  try { pm = lerPrioridades(ss); } catch (e) {}                       // sem a aba Prioridades (ou com erro) o backlog funciona igual, sem marcas
  const lista = pm.ok ? lista0.map(x => comPrio(x, x.id, pm)) : lista0;
  const resp = {
    ok: true,
    titulo: tec ? 'Minhas OS agendadas' : 'Backlog',
    usuario: usuarioPublico(usr),
    atualizado: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM HH:mm'),
    abertosAtualizadoMs: sinc.abertos,
    agoraMs: Date.now(),
    concluidosHoje: concluidosHoje(ss, tec ? usr.nome : '', nomes),
    supervisores: tec ? [] : lerSupervisoresTec(ss).lista,
    filtroSups: sups,
    alerta: a.cfg.alerta, intervalos: a.cfg.intervalos,
    itens: lista
  };
  resp.prioOk = !!pm.ok;                          // false = não existe a aba Prioridades (a tela esconde o bloco de prioridades)
  if (pm.ok) { const sp = situacaoPrioridades(ss, pm, b, tec ? usr.nome : '', sups); if (sp.ok) resp.prioridades = sp; }   // pedidos de prioridade: atendidas, canceladas, sem registro
  // contatos (WhatsApp) dos técnicos que aparecem nas OS abertas e nas prioridades atendidas: { nomeKey: dígitos }
  const quem = {}; lista.forEach(x => { if (!x.fila && x.resp) quem[nomeKey(x.resp)] = 1; });
  if (resp.prioridades) resp.prioridades.atend.forEach(x => { if (x.tec) quem[nomeKey(x.tec)] = 1; });
  resp.contatos = contatosTec(ss, Object.keys(quem));
  if (!tec) resp.escalaHoje = foraDaEscalaHoje(ss, Object.keys(lista.reduce((o, x) => { if (!x.fila && x.resp) o[nomeKey(x.resp)] = 1; return o; }, {})));   // 8.25
  if (ch) resp.concluidosHojeItens = ch.itens;   // lista do diálogo "Concluídos hoje" (campo opcional)
  if (leve) resp.concluidosHojeDet = true;       // avisa o front que a lista está disponível sob demanda
  return resp;
}


/* ################################################################
 * ### Acessos.gs
 * ################################################################ */
/* ============================================================
 * ACESSOS (presença: "Quem está logado") com poucas escritas
 * ------------------------------------------------------------
 * Para não estourar a cota de PropertiesService:
 *  - só grava quando o último registro do usuário é mais antigo que o intervalo (marca guardada no CacheService);
 *  - todos os usuários ficam agrupados em ACESSO_SHARDS propriedades (accs:0..3), uma escrita por gravação (e não uma por usuário);
 *  - um contador diário aproximado (CacheService) acompanha o uso; acima de 70% da cota o intervalo triplica, acima de 90% sextuplica.
 * Limite esperado: ~360 gravações/dia por usuário ativo (expediente de 8 h, uma gravação a cada ~80 s). Com a cota de 50.000/dia
 * (conta Google comum) cabem ~97 usuários simultâneos o dia todo dentro de 70% da cota (~138 em 100%); em Workspace (500.000/dia) ~970. Rode diagnosticoAcessos().
 * ============================================================ */
const ACESSO_ON_MS = 4 * 60000;      // online = última atividade há no máximo 4 minutos (a tela avisa a cada 90 s)
const ACESSO_GRAVA_S = 80;           // intervalo mínimo entre gravações do mesmo usuário (segundos)
const ACESSO_SHARDS = 4;
const ACESSO_COTA_DIA = 50000;       // gravações de propriedades por dia (conta comum). Em Workspace use 500000.

const shardDe = k => 'accs:' + (parseInt(sha256Hex(k).slice(0, 4), 16) % ACESSO_SHARDS);
const hojeKey = () => Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd');

function intervaloAcessoS() {
  try { return ACESSO_GRAVA_S * Number(CacheService.getScriptCache().get('acc:mult') || 1); } catch (e) { return ACESSO_GRAVA_S; }
}
function contarEscritaAcesso() {            // contador aproximado do dia (só cache: não gasta cota)
  try {
    const c = CacheService.getScriptCache(), ck = 'acc:wr:' + hojeKey(), n = Number(c.get(ck) || 0) + 1;
    c.put(ck, String(n), 90000);
    const uso = n / ACESSO_COTA_DIA;
    if (uso >= 0.9) c.put('acc:mult', '6', 21600); else if (uso >= 0.7) {
      c.put('acc:mult', '3', 21600);
      if (!c.get('acc:avisou')) { c.put('acc:avisou', '1', 3600); Logger.log('ATENÇÃO: gravações de acessos em ' + Math.round(uso * 100) + '% da cota diária. Intervalo aumentado automaticamente.'); }
    }
  } catch (e) {}
}
function gravarAcesso(k, saiu) {
  let lock = null;
  try {
    lock = LockService.getScriptLock();
    if (!lock.tryLock(1500)) return;                    // presença nunca atrasa nem derruba a resposta
    const sp = PropertiesService.getScriptProperties(), nome = shardDe(k);
    let obj = {}; try { obj = JSON.parse(sp.getProperty(nome) || '{}'); } catch (e) {}
    obj[k] = [Date.now(), saiu ? 1 : 0];
    sp.setProperty(nome, JSON.stringify(obj));
    contarEscritaAcesso();
  } catch (e) {} finally { try { if (lock) lock.releaseLock(); } catch (e2) {} }
}
function registrarAcesso(k, forcar) {
  try {
    const c = CacheService.getScriptCache(), ck = 'acc:l:' + k;
    if (!forcar && c.get(ck)) return;                   // gravou há menos que o intervalo
    c.put(ck, '1', intervaloAcessoS());
    gravarAcesso(k, false);
  } catch (e) {}
}
function marcarSaida(k) {
  try { CacheService.getScriptCache().remove('acc:l:' + k); } catch (e) {}
  gravarAcesso(k, true);
}
function lerAcessos() {
  const m = {};
  try {
    const props = PropertiesService.getScriptProperties().getProperties();
    Object.keys(props).forEach(n => { if (n.indexOf('accs:') === 0) { try { Object.assign(m, JSON.parse(props[n])); } catch (e) {} } });
  } catch (e) {}
  return m;
}

// Lista de técnicos e controladores com login: online agora e último acesso.
// Supervisor: só a equipe dele; coordenador: todos (ou as equipes pedidas em p.sups, validadas).
function acaoAcessos(p, a) {
  if (a.usr.papel !== 'supervisor' && a.usr.papel !== 'coordenador') return { ok: false, error: 'Sem permissão.' };
  const mapa = lerAcessos(), agora = Date.now();
  const esc = escopoEquipes(a.usr, p.sups, a.ss);
  const itens = [];
  [['tecnico', ABA_TEC], ['controlador', ABA_CONTR]].forEach(g => {
    lerUsuarios(a.ss, g[1]).forEach(u => {
      if (!u.ativo || !u.login) return;
      if (esc.set && !esc.set[nomeKey(u.ref)]) return;
      const r = mapa[chave(u.login)], t = r ? Number(r[0]) : null;
      itens.push({ nome: u.nome, papel: g[0], equipe: u.ref, ultimo: t, online: !!(t && !r[1] && agora - t <= ACESSO_ON_MS) });
    });
  });
  return { ok: true, agoraMs: agora, itens: itens, podeRedefinir: true };
}

/** Diagnóstico: uso estimado da cota de escrita de hoje e do intervalo em vigor. Rode no editor. */
function diagnosticoAcessos() {
  const c = CacheService.getScriptCache(), n = Number(c.get('acc:wr:' + hojeKey()) || 0), mapa = lerAcessos();
  Logger.log('Gravações de presença hoje (estimativa): ' + n + ' de ' + ACESSO_COTA_DIA + ' (' + Math.round(n / ACESSO_COTA_DIA * 100) + '%)');
  Logger.log('Usuários com registro: ' + Object.keys(mapa).length + ' | intervalo atual: ' + intervaloAcessoS() + ' s (multiplicador ' + (c.get('acc:mult') || 1) + ')');
  Logger.log('Estimativa de usuários simultâneos o dia todo: ~' + Math.floor(ACESSO_COTA_DIA * 0.7 / (8 * 3600 / ACESSO_GRAVA_S)) + ' (até 70% da cota).');
  if (n / ACESSO_COTA_DIA >= 0.7) Logger.log('AVISO: passou de 70% da cota; o intervalo foi aumentado automaticamente.');
}
/** Opcional: apaga as propriedades antigas "acc:<login>" (uma por usuário) da versão anterior. */
function limparAcessosAntigos() {
  const sp = PropertiesService.getScriptProperties(), props = sp.getProperties(); let n = 0;
  Object.keys(props).forEach(k => { if (k.indexOf('acc:') === 0) { sp.deleteProperty(k); n++; } });
  Logger.log(n + ' propriedade(s) antiga(s) removida(s).');
}


/* ################################################################
 * ### Escala.gs
 * ################################################################ */
/* ---------- ESCALA (aba Escala: todos os dias da semana) ---------- */
const MES_ABREV = { jan: 0, fev: 1, mar: 2, abr: 3, mai: 4, jun: 5, jul: 6, ago: 7, set: 8, out: 9, nov: 10, dez: 11 };
// cabeçalho de data: data real, "dd/mm/aaaa" ou "1/nov." (sem ano: o mais próximo de hoje). Devolve "aaaa-mm-dd" ou ''
function isoDataEscala(v) {
  if (v instanceof Date) return isNaN(v) ? '' : isoDia(dia(v));
  const t = String(v == null ? '' : v).trim();
  if (!t) return '';
  const l = lerData(t);
  if (l && /\d{1,2}\/\d{1,2}\/\d{4}/.test(t)) return isoDia(dia(l));
  const m = chave(t).match(/^(\d{1,2})\s*\/\s*([a-z]{3})/);
  if (!m || MES_ABREV[m[2]] == null) return '';
  const h = dia(new Date()); let y = h.getFullYear(); const mo = MES_ABREV[m[2]];
  if (mo - h.getMonth() > 6) y--; else if (h.getMonth() - mo > 6) y++;
  const d = new Date(y, mo, +m[1]);
  return d.getMonth() === mo ? isoDia(d) : '';
}
// tipo do código da célula (legenda: T = trabalho · F = folga · D.O. = day off · EXTRA = extra)
//   extra | trab | folga | dayoff | ferias | afast (INSS, atestado, licença...) | outro | vazio
function tipoEscala(cod) {
  const t = tipoLimpo(cod);
  if (!t) return 'vazio';
  if (t.indexOf('EXTRA') >= 0) return 'extra';
  if (t === 'T' || t === 'TRA' || t === 'TRABALHO' || t === 'ESCALA' || t === 'ESC') return 'trab';
  if (t === 'D O' || t === 'DO' || t.indexOf('DAY OFF') === 0 || t.indexOf('DAYOFF') === 0) return 'dayoff';
  if (t.indexOf('FERIAS') >= 0) return 'ferias';
  if (t === 'FOL' || t === 'F' || t.indexOf('F ') === 0 || t.indexOf('FOLGA') === 0) return 'folga';
  if (/^(INSS|AT |ATEST|AFAST|LICEN|FALTA|SUSPENS|BH |DECL|CARRO)/.test(t + ' ')) return 'afast';
  return 'outro';
}
// tipos que tiram o técnico da escala do dia (não está trabalhando)
const ESC_FORA = { folga: 1, dayoff: 1, ferias: 1, afast: 1 };
const ESC_JANELA_ANT = 120;   // dias antes de hoje guardados da escala (produção de dias passados)
const ESC_JANELA_POS = 31;    // dias depois de hoje guardados (escala futura)
const ESC_LISTA_POS = 14;     // datas futuras de escala/extra mostradas no filtro "Escala / extra"

function lerEscala(ss) { return prepEscala(viaCache('escala3', CACHE_TTL_DADOS, null, () => lerEscalaRaw(ss))); }   // 8.20: escala3 traz o bloco de cada pessoa
// o cache guarda a escala compacta; aqui ela ganha o acesso por dia (montado só para os dias usados)
function prepEscala(e) {
  if (!e || !e.ok) return e || { ok: false, datas: [] };
  const idx = {}; (e.dias || []).forEach((iso, i) => { idx[iso] = i; });
  const memo = {};
  e.temDia = iso => idx[iso] != null;
  e.mapaDia = iso => {                                  // { nomeKey: { c: código, t: tipo } } do dia (ou null fora da escala)
    if (memo[iso]) return memo[iso];
    const i = idx[iso]; if (i == null) return null;
    const cods = String(e.cods[i] || '').split('\u0001'), m = {};
    e.nomes.forEach((k, j) => { const c = cods[j] || ''; m[k] = { c: c, t: tipoEscala(c) }; });
    return (memo[iso] = m);
  };
  return e;
}
/** { ok, nomes: [nomeKey], dias: [iso], cods: [códigos do dia separados por \u0001, na ordem de nomes],
 *    datas: [{ iso, escala (dia de escala), nEscala, nExtra }] (só dias de escala ou com extra, para o filtro) } */
function lerEscalaRaw(ss) {
  const sh = ss.getSheetByName(ABA_ESC);
  if (!sh) return { ok: false, motivo: 'A aba ' + ABA_ESC + ' não foi encontrada.', datas: [] };
  const v = sh.getLastRow() < 2 ? [] : sh.getDataRange().getValues();
  let h = -1, iCol = -1;
  for (let i = 0; i < Math.min(v.length, 40) && h < 0; i++) { const k = v[i].findIndex(c => chaveH(c) === 'colaborador'); if (k >= 0) { h = i; iCol = k; } }
  if (h < 0) return { ok: false, motivo: 'Não achei a coluna COLABORADOR na aba ' + ABA_ESC + '.', datas: [] };
  // colunas de data do cabeçalho, só dentro da janela (a aba pode ter o ano inteiro); data repetida vale a primeira
  const hj = dia(new Date()), addD = n => isoDia(new Date(hj.getFullYear(), hj.getMonth(), hj.getDate() + n));
  const de = addD(-ESC_JANELA_ANT), ate = addD(ESC_JANELA_POS), ateLista = addD(ESC_LISTA_POS);
  const cols = [], vistos = {};
  for (let j = iCol + 1; j < v[h].length; j++) {
    const iso = isoDataEscala(v[h][j]);
    if (!iso || vistos[iso] || iso < de || iso > ate) continue;
    vistos[iso] = 1; cols.push({ j: j, iso: iso });
  }
  // pessoas: toda linha abaixo do cabeçalho com nome (a aba repete o cabeçalho COLABORADOR em cada bloco; essas linhas são puladas)
  // 8.20: guarda também o bloco de cada pessoa (rótulo da coluna B: SUPERVISORES, GESTORES, INFRA GIGANET...)
  const lin = {}, nomes = [], grp = {}, iRot = iCol >= 2 ? iCol - 2 : -1;
  let bloco = '', rot = '';
  v.slice(h + 1).forEach(r => {
    const k = nomeKey(r[iCol]);
    if (k && chaveH(k) === 'colaborador') { bloco = ''; rot = ''; return; }        // novo bloco
    const rr = iRot >= 0 ? String(r[iRot] == null ? '' : r[iRot]).replace(/\s+/g, ' ').trim() : '';
    if (rr) { rot = rr; if (!bloco) bloco = rr; }
    if (!k) return;
    if (!grp[k]) grp[k] = { b: bloco, r: rot };
    if (lin[k]) { cols.forEach(c => { if (!String(lin[k][c.j] == null ? '' : lin[k][c.j]).trim()) lin[k][c.j] = r[c.j]; }); return; }   // nome repetido: completa os vazios
    lin[k] = r.slice(); nomes.push(k);
  });
  const dias = [], cods = [], datas = [];
  cols.forEach(c => {
    let nF = 0, nExt = 0, nTra = 0;
    const lst = nomes.map(k => {
      const cod = corrigeTexto(lin[k][c.j]).replace(/\s+/g, ' ').replace(/\u0001/g, '').trim(), t = tipoEscala(cod);
      if (t === 'folga' && /^F\b/i.test(sa(cod))) nF++;
      if (t === 'extra') nExt++; if (t === 'trab') nTra++;
      return cod;
    });
    dias.push(c.iso); cods.push(lst.join('\u0001'));
    const d = new Date(+c.iso.slice(0, 4), +c.iso.slice(5, 7) - 1, +c.iso.slice(8, 10)), fim = d.getDay() === 0 || d.getDay() === 6;
    const escala = fim || (nomes.length > 0 && nF / nomes.length >= ESC_FERIADO_PCT);
    if ((!escala && !nExt) || c.iso > ateLista) return;   // dia comum sem extra (ou longe demais): fora da lista do filtro
    datas.push({ iso: c.iso, escala: escala, nEscala: escala ? nTra : 0, nExtra: nExt });
  });
  datas.sort((a, b) => a.iso < b.iso ? 1 : -1);
  return { ok: true, nomes: nomes, dias: dias, cods: cods, datas: datas, grp: grp };
}

/* ---------- 8.20: escala da gestão ----------
   Entra quem está na aba Escala num bloco SUPERVISORES / GESTORES / COORDENAÇÃO / CONTROLADORES (rótulo da coluna B)
   e também quem está nas abas Supervisor, Coordenador ou Controlador (mesmo nome da aba Escala).
   A função mostrada vem dessas abas; se não achar, vem do rótulo do bloco (ex.: Infra Giganet). Técnicos ficam de fora. */
const ESC_GESTAO_RE = /SUPERVIS|GESTOR|GESTAO|COORDEN|CONTROLAD|GERENT|GERENC/;
function escalaGestao(ss, e) {
  const pos = {}; e.nomes.forEach((k, i) => { pos[k] = i; });
  const tecs = {}; lerUsuarios(ss, ABA_TEC).forEach(u => { tecs[nomeKey(u.nome)] = 1; });
  const papel = {};
  [[ABA_COORD, 'Coordenador'], [ABA_CONTR, 'Controlador'], [ABA_SUP, 'Supervisor']].forEach(([aba, f]) => {
    try { lerUsuarios(ss, aba).forEach(u => { const k = nomeKey(u.nome); if (k && pos[k] != null && !papel[k]) papel[k] = f; }); } catch (x) {}
  });
  const out = [], visto = {};
  e.nomes.forEach(k => {
    if (visto[k] || tecs[k]) return;
    const g = (e.grp || {})[k] || { b: '', r: '' }, bl = nomeKey(g.b), ro = nomeKey(g.r);
    if (!papel[k] && !ESC_GESTAO_RE.test(bl) && !ESC_GESTAO_RE.test(ro)) return;
    visto[k] = 1;
    let func = papel[k];
    if (!func) {
      const r = ESC_GESTAO_RE.test(ro) || !ro ? bl : ro;          // sub-rótulo do bloco (ex.: INFRA GIGANET) quando não é o nome do bloco
      func = /SUPERVIS/.test(r) ? 'Supervisor' : /COORDEN/.test(r) ? 'Coordenador' : /CONTROLAD/.test(r) ? 'Controlador' : /GESTOR|GESTAO|GEREN/.test(r) ? 'Gestor' : tcGs(String(g.r || g.b || 'Gestão'));
    }
    out.push({ i: pos[k], nome: up(k), func: func });
  });
  const ord = { Coordenador: 0, Gestor: 1, Controlador: 2, Supervisor: 3 };
  return out.sort((x, y) => ((ord[x.func] != null ? ord[x.func] : 1.5) - (ord[y.func] != null ? ord[y.func] : 1.5)) || x.nome.localeCompare(y.nome));
}
const tcGs = s => String(s).toLowerCase().replace(/(^|\s)\S/g, m => m.toUpperCase());

/* ---------- 5.9: tela Escala (calendário completo) — gestores; 8.12: técnico só a própria escala do mês atual ----------
   acao=escalaCal&mes=aaaa-mm (+ sups / outras como na Produção). Devolve o mês pedido (ou o atual) com todos os
   técnicos ativos do alcance do perfil: código de cada dia (como está na aba) e o tipo (trab, folga, dayoff, ferias,
   afast, extra, outro, vazio). meses = meses disponíveis na janela da escala. */
function acaoEscalaCal(p, a) {
  // 8.12: o técnico também abre a Escala, mas recebe só a própria linha e só o mês atual (o servidor ignora mes/sups/outras)
  const tec = a.usr.papel === 'tecnico';
  const e = lerEscala(a.ss);
  if (!e || !e.ok) return { ok: false, error: (e && e.motivo) || 'A escala não está disponível.' };
  const escopo = tec ? null : escopoProducao(a.usr, p, a.ss);
  const pos = {}; e.nomes.forEach((k, i) => { pos[k] = i; });
  const tecs = [];
  lerUsuarios(a.ss, ABA_TEC).forEach(u => {
    if (tec) { if (nomeKey(u.nome) !== nomeKey(a.usr.nome)) return; }
    else if (!u.ativo) return;
    else if (escopo.set && !escopo.set[nomeKey(u.ref)]) return;
    const k = nomeKey(u.nome);
    tecs.push({ k: k, nome: up(u.nome), sup: u.ref, tipo: u.tipo || '', i: pos[k] });
  });
  const meses = []; e.dias.forEach(iso => { const m = iso.slice(0, 7); if (meses.indexOf(m) < 0) meses.push(m); });
  meses.sort();
  const hoje = isoDia(dia(new Date())), mHoje = hoje.slice(0, 7);
  if (tec && meses.indexOf(mHoje) < 0) return { ok: false, error: 'A escala deste mês ainda não está disponível. Fale com o seu supervisor.' };
  const mes = tec ? mHoje : /^\d{4}-\d{2}$/.test(String(p.mes || '')) && meses.indexOf(String(p.mes)) >= 0 ? String(p.mes) : meses.indexOf(mHoje) >= 0 ? mHoje : (meses[meses.length - 1] || mHoje);
  const idx = []; e.dias.forEach((iso, i) => { if (iso.slice(0, 7) === mes) idx.push(i); });
  idx.sort((x, y) => e.dias[x] < e.dias[y] ? -1 : 1);
  const colsDia = idx.map(i => String(e.cods[i] || '').split('\u0001'));
  const dias = idx.map((i, j) => {
    const iso = e.dias[i], d = new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
    let nF = 0; colsDia[j].forEach(c => { if (tipoEscala(c) === 'folga' && /^F\b/i.test(sa(c))) nF++; });
    const fim = d.getDay() === 0 || d.getDay() === 6;
    return { iso: iso, sem: d.getDay(), fim: fim, feriado: !fim && e.nomes.length > 0 && nF / e.nomes.length >= ESC_FERIADO_PCT };
  });
  // 7.0: dias seguidos de trabalho (T/extra) que vêm do mês anterior, para o alerta de sequência sem folga não "zerar" no dia 1
  const posDia = {}; e.dias.forEach((iso, i) => { posDia[iso] = i; });
  const cacheCol = {}, colDe = i => cacheCol[i] || (cacheCol[i] = String(e.cods[i] || '').split('\u0001'));
  const seqAntes = ti => {
    if (ti == null || !dias.length) return 0;
    const d0 = dias[0].iso; let d = new Date(+d0.slice(0, 4), +d0.slice(5, 7) - 1, +d0.slice(8, 10) - 1), n = 0;
    while (n < 31) { const i = posDia[isoDia(d)]; if (i == null) break; const t = tipoEscala(colDe(i)[ti] || ''); if (t !== 'trab' && t !== 'extra') break; n++; d.setDate(d.getDate() - 1); }
    return n;
  };
  const pessoas = tecs.map(t => {
    const c = colsDia.map(l => t.i == null ? '' : (l[t.i] || ''));
    return { nome: t.nome, sup: t.sup, tipo: t.tipo, semEscala: t.i == null ? true : undefined, c: c, t: c.map(tipoEscala), seqAnt: seqAntes(t.i) || undefined };
  }).sort((x, y) => (x.sup || '').localeCompare(y.sup || '') || x.nome.localeCompare(y.nome));
  if (tec) return { ok: true, tec: true, mes: mes, meses: [mes], hoje: hoje, dias: dias, pessoas: pessoas, supervisores: [] };
  // 8.20: escala da gestão (supervisores, coordenação, controladores e gestores), à parte dos técnicos
  const gestores = escalaGestao(a.ss, e).map(g => {
    const c = colsDia.map(l => l[g.i] || '');
    return { nome: g.nome, func: g.func, c: c, t: c.map(tipoEscala), seqAnt: seqAntes(g.i) || undefined };
  });
  return { ok: true, mes: mes, meses: meses, hoje: hoje, dias: dias, pessoas: pessoas, gestores: gestores, cob: lerConfig(a.ss).cob,
           supervisores: a.usr.papel === 'coordenador' || supVeOutras(a.usr, p) ? listaSupervisores(a.ss) : supervisoresDoControlador(a.ss, a.usr) };
}


/* ################################################################
 * ### Prioridades.gs
 * ################################################################ */
/* ---------- PRIORIDADES (aba Prioridades) ---------- */
function digitosOS(v) { return String(v == null ? '' : v).replace(/\D/g, ''); }
// Data/hora da aba Prioridades: Date, texto ou número serial do Sheets (dias desde 30/12/1899, sem fuso)
function msPrio(v) {
  if (typeof v === 'number' && v > 30000 && v < 80000) {
    const d = new Date(Math.round((v - 25569) * 864e5));
    return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()).getTime();
  }
  return msDataHora(v);
}
/**
 * Lê a aba Prioridades. Devolve { ok, n, mapa } onde mapa[protocolo só com dígitos] = { id, sol[], set[], jus[], rel, dt, n }.
 * A mesma OS pode ter vários pedidos: viram um registro só (n = quantidade de pedidos, dt = data do primeiro pedido).
 */
function lerPrioridades(ss) { return viaCache('prio', CACHE_TTL_DADOS, null, () => lerPrioridadesRaw(ss)); }
function lerPrioridadesRaw(ss) {
  const sh = ss.getSheetByName(ABA_PRIO);
  if (!sh) return { ok: false, n: 0, mapa: {}, motivo: 'A aba ' + ABA_PRIO + ' não foi encontrada.' };
  if (sh.getLastRow() < 2) return { ok: true, n: 0, mapa: {} };
  const v = sh.getDataRange().getValues();
  // linha do cabeçalho = a primeira (entre as 15 primeiras) que tem a célula "SOLICITANTE"
  let h = -1;
  for (let i = 0; i < Math.min(v.length, 15) && h < 0; i++) { if (v[i].some(c => chaveH(c) === 'solicitante')) h = i; }
  if (h < 0) h = 0;
  const ncol = v[h].length;
  // título da coluna: o da linha do cabeçalho ou, se estiver vazio, o da linha de cima (ex.: "DT REQUIS." fica uma linha acima)
  const cols = [];
  for (let j = 0; j < ncol; j++) cols.push(chaveH(v[h][j]) || (h > 0 ? chaveH(v[h - 1][j]) : ''));
  const exato = nomes => { for (let i = 0; i < nomes.length; i++) { const k = cols.indexOf(nomes[i]); if (k >= 0) return k; } return -1; };
  const contem = ws => { for (let j = 0; j < cols.length; j++) { if (cols[j] && ws.some(w => cols[j].indexOf(w) >= 0)) return j; } return -1; };
  let iProt = exato(['protocolo', 'protocolo novo', 'protocolo os', 'os', 'codigo']);
  if (iProt < 0) {                                   // coluna sem título: a que tem mais números de 8 ou mais dígitos
    let melhor = 0;
    for (let j = 0; j < ncol; j++) {
      let n = 0;
      for (let i = h + 1; i < Math.min(v.length, h + 60); i++) { if (/^\d{8,}$/.test(String(v[i][j]).trim())) n++; }
      if (n > melhor) { melhor = n; iProt = j; }
    }
  }
  if (iProt < 0) return { ok: false, n: 0, mapa: {}, motivo: 'Não achei a coluna do protocolo na aba ' + ABA_PRIO + '.' };
  const iSol = exato(['solicitante']), iSet = contem(['setor']), iJus = exato(['justificativa', 'motivo']),
        iRel = contem(['relato']), iDt = contem(['requis', 'data solicitacao', 'dt solicitacao']);
  const mapa = {}; let n = 0;
  for (let i = h + 1; i < v.length; i++) {
    const r = v[i], k = digitosOS(r[iProt]);
    if (k.length < 8) continue;
    const txt = j => j < 0 ? '' : corrigeTexto(r[j]).replace(/\s+/g, ' ').trim();
    const un = (arr, t) => { if (t && arr.indexOf(t) < 0) arr.push(t); };
    const dt = iDt < 0 ? null : msPrio(r[iDt]);
    let m = mapa[k];
    if (!m) { m = mapa[k] = { id: k, sol: [], set: [], jus: [], rel: '', dt: null, n: 0 }; n++; }
    m.n++;
    un(m.sol, txt(iSol)); un(m.set, txt(iSet)); un(m.jus, txt(iJus));
    const rel = txt(iRel); if (rel) m.rel = rel.length > 400 ? rel.slice(0, 400) + '…' : rel;   // vale o relato mais recente
    if (dt != null && (m.dt == null || dt < m.dt)) m.dt = dt;
  }
  return { ok: true, n: n, mapa: mapa };
}
// dados do pedido que vão junto da OS (compactos)
function prioInfo(m) { return { sol: m.sol.join(', '), set: m.set.join(', '), jus: m.jus.join(' / '), rel: m.rel, dt: m.dt, n: m.n }; }
// devolve a OS marcada como prioridade (prio = 1 e pr = dados do pedido); sem pedido, devolve a própria OS
function comPrio(item, id, pm) {
  const m = pm && pm.mapa ? pm.mapa[digitosOS(id)] : null;
  if (!m) return item;
  const c = Object.assign({}, item); c.prio = 1; c.pr = prioInfo(m);
  return c;
}
// o encerramento vale como atendimento se foi no dia do primeiro pedido ou depois
function prioValeEnc(m, dt) { return !!dt && (m.dt == null || dia(dt) >= dia(new Date(m.dt))); }

/**
 * Situação dos pedidos de prioridade (Backlog): cruza a aba Prioridades com a Base_Abertos e as abas de encerramento.
 *   pendente = ainda aberta (a tela conta pelas OS do backlog) · atendida = tem ENCERRAMENTO desde o pedido (lista dos últimos LIMITE_PRIO_DIAS dias)
 *   cancelada = só tem CANCELADO · sem registro = não está em nenhuma das bases
 * somenteNome (visão do técnico): só as atendidas por ele, sem canceladas nem sem registro.
 */
function situacaoPrioridades(ss, pm, bk, somenteNome, supsFiltro) {
  if (!pm || !pm.ok) return { ok: false };
  const ids = Object.keys(pm.mapa);
  const r = { ok: true, total: ids.length, atend: [], atendCortado: 0, cancel: 0, semReg: 0, semRegItens: [] };
  const abertas = {};
  (bk && bk.ok ? bk.itens : []).forEach(x => { const k = digitosOS(x.id); if (k) abertas[k] = 1; });
  try {
    const ab = lerAbertos(ss);
    if (ab.ok) Object.keys(ab.mapa).forEach(nm => { const m = ab.mapa[nm]; m.play.concat(m.agenda).forEach(it => { const k = digitosOS(it.protocolo); if (k) abertas[k] = 1; }); });
  } catch (e) {}
  const hoje = dia(new Date());
  const enc = {}, canc = {};
  const visita = (rows, ehHoje) => rows.forEach(x => {
    const k = digitosOS(idPrio(x, pm)), m = k && pm.mapa[k];
    if (!m) return;
    const dt = x.dt || (ehHoje ? hoje : null);
    if (x.st === 'ENCERRAMENTO' && prioValeEnc(m, dt)) {
      const d = dia(dt).getTime();
      if (!enc[k] || d < enc[k].d) enc[k] = { d: d, iso: isoDia(dia(dt)), at: x.at, tp: x.tp, cli: x.cli, cid: x.cid, bai: x.bai };
    } else if (x.st === 'CANCELADO') canc[k] = 1;
  });
  try {
    const base = lerAbaC(ss, ABA_BASE), hj = lerAbaC(ss, ABA_HOJE);
    const codsHoje = new Set(hj.rows.filter(x => x.cod).map(x => digitosOS(x.cod)));
    visita(base.rows.filter(x => !(x.cod && codsHoje.has(digitosOS(x.cod)))), false);   // vale a linha de Encerramentos_Hoje
    visita(hj.rows, true);
  } catch (e) { return { ok: false }; }
  const supT = lerSupervisoresTec(ss).mapa;
  const lim = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - (LIMITE_PRIO_DIAS - 1)).getTime();
  const quem = somenteNome ? nomeKey(somenteNome) : '';
  const filtroSup = supsFiltro && supsFiltro.length ? supsFiltro : null;
  if (filtroSup) r.filtrado = true;
  const atend = [];
  ids.forEach(k => {
    if (abertas[k]) return;
    const m = pm.mapa[k], e = enc[k];
    if (e) {
      if ((quem && nomeKey(e.at) !== quem) || e.d < lim) return;
      if (filtroSup && filtroSup.indexOf(nomeKey(supT[nomeKey(e.at)] || '')) < 0) return;      // filtro de equipes aplicado no servidor
      atend.push({ id: m.id, iso: e.iso, ms: e.d, tec: e.at, sup: supT[nomeKey(e.at)] || '', tipo: e.tp, cli: e.cli, cid: e.cid, bai: e.bai, emp: empresaDe(e.tp, '', ''), cat: categoriaDe(e.tp), pr: prioInfo(m) });
    } else if (!quem && !filtroSup) {          // cancelada / sem registro não pertencem a equipe nenhuma: somem quando há filtro de equipes
      if (canc[k]) r.cancel++;
      else { r.semReg++; if (r.semRegItens.length < 100) r.semRegItens.push({ id: m.id, pr: prioInfo(m) }); }
    }
  });
  atend.sort((a, b) => b.ms - a.ms || a.id.localeCompare(b.id));
  if (atend.length > LIMITE_PRIO_LISTA) { r.atendCortado = atend.length - LIMITE_PRIO_LISTA; atend.length = LIMITE_PRIO_LISTA; }
  r.atend = atend;
  return r;
}


/* ################################################################
 * ### Visoes.gs
 * ################################################################ */
/* ============================================================
 * VISÕES SALVAS (Prompt 13): conjuntos de filtros por usuário, guardados no servidor (até VISOES_MAX por pessoa).
 * Cada visão: { id, nome, f: { periodo, ini, fim, cal:{dias,meses}, ordem, dir, escala, sups:[nomeKey] } }
 * As equipes são validadas contra o escopo do perfil ao salvar e de novo a cada pedido de produção.
 * ============================================================ */
const VISOES_MAX = 10;
const visKey = usr => 'vis:' + chave(usr.login);

function visoesLer(usr) {
  try { const v = JSON.parse(PropertiesService.getScriptProperties().getProperty(visKey(usr)) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}
function visoesListar(a) { return { ok: true, visoes: visoesLer(a.usr), max: VISOES_MAX }; }
function filtroLimpo(f, a) {
  f = f || {};
  const per = ['hoje', 'ontem', 'ultimo', 'tudo', '7d', 'mes', 'custom', 'cal'].indexOf(f.periodo) >= 0 ? f.periodo : 'hoje';
  const ordens = ['sup', 'concl', 'atencao', 'reab', 'reabInst', 'reabPend', 'inst', 'pend', 'nome', 'play', 'gap'];
  const dt = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : '';
  const lst = (arr, re) => (Array.isArray(arr) ? arr : []).map(String).filter(x => re.test(x)).slice(0, 400);
  const esc = escopoEquipes(a.usr, (Array.isArray(f.sups) ? f.sups : []).join('|'), a.ss);
  let sups = (Array.isArray(f.sups) ? f.sups : []).map(nomeKey).filter(k => k && (!esc.set || esc.set[k]));
  if (a.usr.papel !== 'coordenador') sups = [];       // perfis com equipe fixa não guardam equipes
  return {
    periodo: per, ini: dt(f.ini), fim: dt(f.fim),
    cal: { dias: lst(f.cal && f.cal.dias, /^\d{4}-\d{2}-\d{2}$/), meses: lst(f.cal && f.cal.meses, /^\d{4}-\d{2}$/) },
    ordem: ordens.indexOf(f.ordem) >= 0 ? f.ordem : 'sup', dir: f.dir === 'asc' || f.dir === 'desc' ? f.dir : '',
    escala: dt(f.escala), sups: sups
  };
}
function visoesSalvar(a, p) {
  const nome = String(p.nome || '').replace(/\s+/g, ' ').trim().slice(0, 30);
  if (!nome) return { ok: false, error: 'Dê um nome para a visão.' };
  const l = visoesLer(a.usr).filter(v => nomeKey(v.nome) !== nomeKey(nome));   // mesmo nome = substitui
  if (l.length >= VISOES_MAX) return { ok: false, error: 'Limite de ' + VISOES_MAX + ' visões. Exclua uma para salvar outra.' };
  l.push({ id: Utilities.getUuid().slice(0, 8), nome: nome, f: filtroLimpo(p.f, a) });
  PropertiesService.getScriptProperties().setProperty(visKey(a.usr), JSON.stringify(l));
  return { ok: true, visoes: l, max: VISOES_MAX };
}
function visoesExcluir(a, p) {
  const l = visoesLer(a.usr).filter(v => v.id !== String(p.id || ''));
  PropertiesService.getScriptProperties().setProperty(visKey(a.usr), JSON.stringify(l));
  return { ok: true, visoes: l, max: VISOES_MAX };
}


/* ################################################################
 * ### Gestao.gs
 * ################################################################ */
/* ============================================================
 * GESTÃO (v4.0): histórico/tendência, comentários na OS, registro de erros, sessões, arquivamento,
 * backup e resumo diário por e-mail. Tudo dentro do Google Planilhas (nenhum banco externo).
 *
 * Abas criadas sozinhas quando necessário: Erros, Comentarios, Feriados (opcional, você cria: coluna Data).
 * Gatilhos: rode instalarGatilhos() UMA vez no editor (resumo diário 07:30, backup diário, arquivamento mensal).
 * ============================================================ */

const ABA_ERROS = 'Erros';
const ABA_COMENT = 'Comentarios';
const ABA_FERIADOS = 'Feriados';
const ABA_ARQUIVO = 'Encerramentos_Arquivo';
const TEND_MAX_DIAS = 120;

/* ---------- utilitários ---------- */
function abaOuCria(ss, nome, cab) {
  let sh = ss.getSheetByName(nome);
  if (!sh) { sh = ss.insertSheet(nome); sh.appendRow(cab); }
  return sh;
}
function semanaIso(d) {                       // segunda-feira da semana (aaaa-mm-dd)
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()), w = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - w); return isoDia(x);
}
function lerFeriados(ss) {
  const o = {};
  try {
    const sh = ss.getSheetByName(ABA_FERIADOS);
    if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().forEach(r => { const d = lerData(r[0]); if (d) o[isoDia(dia(d))] = 1; });
  } catch (e) {}
  return o;
}

/* ---------- registro de erros (aba Erros) ---------- */
function registrarErro(acao, msg, quem) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = abaOuCria(ss, ABA_ERROS, ['Data/hora', 'Ação', 'Quem', 'Mensagem']);
    sh.appendRow([new Date(), String(acao || ''), String(quem || ''), String(msg || '').slice(0, 500)]);
    if (sh.getLastRow() > 2000) sh.deleteRows(2, 500);          // mantém a aba enxuta
  } catch (e) {}
}

/* ---------- 7.1: curva do dia (concluídas hora a hora × média dos últimos dias) ----------
 * acao=curvaDia -> { hoje: [24 acumulados], media: [24 acumulados] | null, diasMedia, hora, ini, fim }
 * Só gestores e controlador, no escopo do perfil. A média usa até 10 dias anteriores do mesmo tipo (dia útil ou fim de
 * semana/feriado) com alguma conclusão. Encerramentos sem horário (só a data) ficam de fora da curva. */
const CURVA_DIAS = 10;
function acaoCurvaDia(p, a) {
  const ss = a.ss, usr = a.usr;
  if (usr.papel === 'tecnico') return { ok: false, error: 'Sem permissão.' };
  const esc = escopoEquipes(usr, p.sups, ss), tec = {};
  lerUsuarios(ss, ABA_TEC).forEach(u => { if (u.ativo && (!esc.set || esc.set[nomeKey(u.ref)])) tec[nomeKey(u.nome)] = 1; });
  const agora = new Date(), hoje = dia(agora), isoHj = isoDia(hoje), feriados = lerFeriados(ss);
  const base = lerAbaR(ss, ABA_BASE), hj = lerAbaR(ss, ABA_HOJE);
  const cods = new Set(hj.rows.filter(x => x.cod).map(x => x.cod));
  const linhas = base.rows.filter(x => !(x.cod && cods.has(x.cod))).concat(hj.rows);
  const lim = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 45), porDia = {};
  linhas.forEach(x => {
    const d = x.dt; if (!d || typeof d.getTime !== 'function' || isNaN(d.getTime()) || d < lim || x.st !== 'ENCERRAMENTO' || !tec[nomeKey(x.at)]) return;
    if (d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0) return;        // sem horário
    if (!classificarOS(x).concl) return;
    const k = isoDia(dia(d)); (porDia[k] = porDia[k] || new Array(24).fill(0))[d.getHours()]++;
  });
  const util = iso => { const dw = lerData(iso).getDay(); return !(dw === 0 || dw === 6 || feriados[iso]); };
  const acum = v => { let t = 0; return v.map(n => (t += n)); };
  const tipoHj = util(isoHj), ant = Object.keys(porDia).filter(k => k < isoHj && util(k) === tipoHj).sort().reverse().slice(0, CURVA_DIAS);
  let media = null;
  if (ant.length) { media = new Array(24).fill(0); ant.forEach(k => acum(porDia[k]).forEach((n, h) => { media[h] += n / ant.length; })); media = media.map(n => Math.round(n * 10) / 10); }
  return { ok: true, hoje: acum(porDia[isoHj] || new Array(24).fill(0)), media: media, diasMedia: ant.length, hora: agora.getHours(), ini: a.cfg.expedIni, fim: a.cfg.expedFim, util: tipoHj };
}

/* ---------- 8.0: GPS Frota (API ZUQ Performance) ----------
 * Configuração (uma vez):
 *   1) Aba Técnicos: coluna "Placa" com a placa do carro de cada técnico.
 *   2) Apps Script › Configurações do projeto › Propriedades do script › adicionar: ZUQ_TOKEN = (token da API da ZUQ).
 *   3) Rode testarZuq() no editor e autorize o acesso externo (o app chama https://app.zuq.com.br).
 * acao=gps (só gestores e controlador, no escopo do perfil) ->
 *   { ok, configurado, itens: [{ tec, sup, placa, lat, lng, gpsTime, ignicao, kmh, bairro, cidade, saida }], semPlaca: [...], semSinal: [...] }
 * "saida" = 1ª vez no dia em que o veículo ligou/andou (histórico p2p do rastreador). Guardada no cache do dia.
 * Bairro/cidade: geocodificação reversa do Google (Maps) com cache por ~500 m, para economizar a cota diária. */
const ZUQ_BASE = 'https://app.zuq.com.br';
const GPS_CACHE_S = 60;              // posição em tempo real: 1 consulta à ZUQ por minuto para todo mundo
const GPS_P2P_MAX = 6;               // no máximo 6 consultas de histórico (saída do dia) por pedido; o resto vem nos próximos
const GPS_GEO_MAX = 15;              // no máximo 15 endereços novos por pedido (cota do Google)
function zuqToken() { return String(PropertiesService.getScriptProperties().getProperty('ZUQ_TOKEN') || '').trim(); }
/** GET na ZUQ. A documentação diz "token no cabeçalho Authorization": tenta o token puro e, se recusar, "Bearer <token>";
 *  o formato que funcionou fica guardado. */
function zuqGet(caminho, params) {
  const tok = zuqToken(); if (!tok) throw new Error('ZUQ sem token');
  const qs = Object.keys(params || {}).filter(k => params[k] != null && params[k] !== '').map(k => encodeURIComponent(k) + '=' + encodeURIComponent(params[k])).join('&');
  const url = ZUQ_BASE + caminho + (qs ? '?' + qs : '');
  const props = PropertiesService.getScriptProperties(), pref = props.getProperty('ZUQ_AUTH_MODO');
  const modos = pref === 'bearer' ? ['bearer', 'puro'] : ['puro', 'bearer'];
  let ult = null;
  for (let i = 0; i < modos.length; i++) {
    const r = UrlFetchApp.fetch(url, { method: 'get', muteHttpExceptions: true, headers: { Authorization: (modos[i] === 'bearer' ? 'Bearer ' : '') + tok, Accept: 'application/json' } });
    const c = r.getResponseCode(); ult = r;
    if (c === 401 || c === 403) continue;
    if (c === 429) throw new Error('ZUQ: limite de consultas (429), tente em instantes');
    if (c >= 300) throw new Error('ZUQ respondeu ' + c);
    if (pref !== modos[i]) props.setProperty('ZUQ_AUTH_MODO', modos[i]);
    const t = r.getContentText(); return t ? JSON.parse(t) : null;
  }
  throw new Error('ZUQ recusou o token (' + (ult ? ult.getResponseCode() : '?') + ')');
}
/** posições em tempo real de toda a frota (cache de 1 min compartilhado) */
function zuqTempoReal() {
  const c = CacheService.getScriptCache(), k = 'zuq:rt';
  const em = c.get(k); if (em) { try { return JSON.parse(em); } catch (e) {} }
  const lista = zuqGet('/api/realtime/vehicles', {}) || [];
  const out = (Array.isArray(lista) ? lista : (lista.content || [])).map(x => {
    const v = x.vehicle || {}, d = x.driver || {};
    return {
      placa: placaKey(v.licensePlate || v.plate || v.placa || x.licensePlate || ''),
      placaTxt: String(v.licensePlate || v.plate || v.placa || x.licensePlate || ''),
      codigo: String(v.code || v.vehicleCode || ''),
      motorista: String(d.name || ''),
      lat: x.latitude == null ? null : Number(x.latitude), lng: x.longitude == null ? null : Number(x.longitude),
      gpsTime: x.gpsTime == null ? null : Number(x.gpsTime),
      ignicao: x.ignition == null ? null : !!x.ignition,
      kmh: x.speedKMH == null ? (x.speed == null ? null : Math.round(Number(x.speed) * 3.6)) : Math.round(Number(x.speedKMH))
    };
  }).filter(x => x.placa);
  try { c.put(k, JSON.stringify(out), GPS_CACHE_S); } catch (e) {}
  return out;
}
/** 1ª ignição/movimento do dia (ms) pelo histórico p2p; null = ainda não saiu hoje. Fica no cache do dia. */
function zuqSaidaHoje(placaTxt, placa, orcamento) {
  const c = CacheService.getScriptCache(), hoje = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'), k = 'zuq:sai:' + hoje + ':' + placa;
  const em = c.get(k);
  if (em) return em === '-' ? null : Number(em);
  if (orcamento.p2p <= 0) return undefined;                       // fica para o próximo pedido
  orcamento.p2p--;
  const agora = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss");
  const pts = zuqGet('/api/realtime/vehicle/p2p', { vehicle: placaTxt, start: hoje + 'T00:00:00', end: agora }) || [];
  let saida = null;
  (Array.isArray(pts) ? pts : []).forEach(p => {
    const t = Number(p.gpsTime); if (!t) return;
    const andou = p.ignition === true || Number(p.speedKMH || 0) > 3 || Number(p.speed || 0) > 1;
    if (andou && (saida == null || t < saida)) saida = t;
  });
  // achou: guarda até o fim do dia; ainda não saiu: pergunta de novo em 10 min
  try { c.put(k, saida == null ? '-' : String(saida), saida == null ? 600 : 21600); } catch (e) {}
  return saida;
}
/** bairro e cidade pela posição (cache por ~500 m durante 6 h) */
function gpsLugar(lat, lng, orcamento) {
  if (lat == null || lng == null) return null;
  const c = CacheService.getScriptCache(), k = 'geo:' + (Math.round(lat * 200) / 200).toFixed(3) + ',' + (Math.round(lng * 200) / 200).toFixed(3);
  const em = c.get(k); if (em) { try { return JSON.parse(em); } catch (e) {} }
  if (orcamento.geo <= 0) return undefined;
  orcamento.geo--;
  let out = { bairro: '', cidade: '' };
  try {
    const r = Maps.newGeocoder().setLanguage('pt-BR').reverseGeocode(lat, lng);
    const comps = (r && r.results && r.results[0] && r.results[0].address_components) || [];
    const pega = tipos => { for (let i = 0; i < comps.length; i++) if (tipos.some(t => comps[i].types.indexOf(t) >= 0)) return comps[i].long_name; return ''; };
    out = { bairro: pega(['sublocality_level_1', 'sublocality', 'neighborhood']), cidade: pega(['administrative_area_level_2', 'locality']) };
  } catch (e) { return undefined; }
  try { c.put(k, JSON.stringify(out), 21600); } catch (e) {}
  return out;
}
function acaoGps(p, a) {
  const ss = a.ss, usr = a.usr;
  if (usr.papel === 'tecnico') return { ok: false, error: 'Sem permissão.' };
  if (!zuqToken()) return gpsManual(ss, usr, p, a.cfg);                 // 8.10: sem token, usa a aba GPS_Frota (copiada da ZUQ)
  const esc = escopoProducao(usr, p, ss);                               // 8.15: supervisor com "Ver outras equipes" nesta página
  const tecs = lerUsuarios(ss, ABA_TEC).filter(u => u.ativo && (!esc.set || esc.set[nomeKey(u.ref)]));
  let rt;
  try { rt = zuqTempoReal(); } catch (e) { registrarErro('gps', e.message, usr.nome); return { ok: true, configurado: true, erro: e.message, itens: [], semPlaca: [] }; }
  const porPlaca = {}; rt.forEach(v => { porPlaca[v.placa] = v; });
  const orc = { p2p: GPS_P2P_MAX, geo: GPS_GEO_MAX }, itens = [], semPlaca = [];
  tecs.forEach(u => {
    if (!u.placa) { semPlaca.push(u.nome); return; }
    const v = porPlaca[u.placa];
    const it = { tec: u.nome, sup: u.ref, placa: v ? v.placaTxt : u.placa, achou: !!v, lat: null, lng: null, gpsTime: null, ignicao: null, kmh: null, bairro: '', cidade: '', saida: null, pendente: false };
    if (v) {
      it.lat = v.lat; it.lng = v.lng; it.gpsTime = v.gpsTime; it.ignicao = v.ignicao; it.kmh = v.kmh;
      const l = gpsLugar(v.lat, v.lng, orc); if (l) { it.bairro = l.bairro; it.cidade = l.cidade; } else if (l === undefined) it.pendente = true;
      try { const s = zuqSaidaHoje(v.placaTxt, v.placa, orc); if (s === undefined) it.pendente = true; else it.saida = s; } catch (e) { it.pendente = true; }
    }
    itens.push(it);
  });
  return { ok: true, configurado: true, agora: Date.now(), itens: itens, semPlaca: usr.papel === 'tecnico' ? [] : semPlaca };
}
/* ---------- 8.10: GPS manual (aba GPS_Frota) ----------
 * Enquanto não há ZUQ_TOKEN, a posição vem da aba GPS_Frota, preenchida com uma cópia do mapa ao vivo da ZUQ.
 * Colunas (pelo nome do cabeçalho): Placa · Motorista · Posição · Latitude · Longitude · Ignição · Em movimento ·
 * Velocidade · Rua · Bairro · Cidade · Posição (ms) · Capturado (ms). Os dados só mudam quando a aba é atualizada.
 * 8.11: + Residência · Ponto próximo · Distância (m) · Em casa · Em casa desde (ms) · Saiu de casa (ms) (relatório 5130 da ZUQ).
 *       Aba Técnicos, coluna "Residência ZUQ": nome do ponto de referência da casa do técnico. Em casa depois do início do
 *       expediente (Config › Inicio expediente, padrão 08:00) sem ter saído antes = atrasoCasa. */
const ABA_GPS = 'GPS_Frota';
function gpsLerAba(ss) {
  const sh = ss.getSheetByName(ABA_GPS); if (!sh || sh.getLastRow() < 2) return null;
  const v = sh.getDataRange().getValues(), cab = v[0].map(x => semAcentoGs(String(x)).toLowerCase().trim());
  const ix = nomes => { for (let i = 0; i < nomes.length; i++) { const j = cab.indexOf(nomes[i]); if (j >= 0) return j; } return -1; };
  const iP = ix(['placa']), iLa = ix(['latitude', 'lat']), iLo = ix(['longitude', 'lng']), iIg = ix(['ignicao']), iMv = ix(['em movimento', 'movimento']),
        iV = ix(['velocidade', 'velocidade (km/h)']), iR = ix(['rua', 'endereco']), iB = ix(['bairro']), iC = ix(['cidade']),
        iMs = ix(['posicao (ms)']), iPos = ix(['posicao', 'data e hora']), iCap = ix(['capturado (ms)']), iMot = ix(['motorista']),
        iEc = ix(['em casa']), iEcd = ix(['em casa desde (ms)']), iSai = ix(['saiu de casa (ms)']), iPoi = ix(['ponto proximo']), iDist = ix(['distancia (m)']), iRes = ix(['residencia']);
  if (iP < 0) return null;
  const sim = x => /^(sim|s|true|1|ligad)/i.test(String(x).trim());
  const num = x => { const n = Number(String(x).replace(',', '.')); return isFinite(n) && String(x).trim() !== '' ? n : null; };
  const hora = r => { const n = iMs >= 0 ? num(r[iMs]) : null; if (n) return n; const d = iPos >= 0 ? r[iPos] : ''; return d instanceof Date ? d.getTime() : null; };
  let cap = 0;
  const lista = v.slice(1).map(r => {
    if (iCap >= 0) { const c = num(r[iCap]); if (c && c > cap) cap = c; }
    return { placa: placaKey(r[iP]), placaTxt: String(r[iP] || '').trim(), motorista: iMot >= 0 ? String(r[iMot] || '') : '',
      lat: iLa >= 0 ? num(r[iLa]) : null, lng: iLo >= 0 ? num(r[iLo]) : null, gpsTime: hora(r),
      ignicao: iIg >= 0 ? sim(r[iIg]) : null, mov: iMv >= 0 ? sim(r[iMv]) : null, kmh: iV >= 0 ? num(r[iV]) : null,
      rua: iR >= 0 ? String(r[iR] || '').trim() : '', bairro: iB >= 0 ? String(r[iB] || '').trim() : '', cidade: iC >= 0 ? String(r[iC] || '').trim() : '',
      emCasa: iEc >= 0 ? sim(r[iEc]) : null, casaDesde: iEcd >= 0 ? num(r[iEcd]) : null, saida: iSai >= 0 ? num(r[iSai]) : null,
      poi: iPoi >= 0 ? String(r[iPoi] || '').trim() : '', dist: iDist >= 0 ? num(r[iDist]) : null, casa: iRes >= 0 ? String(r[iRes] || '').trim() : '' };
  }).filter(x => x.placa);
  if (!cap) lista.forEach(x => { if (x.gpsTime && x.gpsTime > cap) cap = x.gpsTime; });
  return { lista: lista, capturado: cap || null };
}
function semAcentoGs(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
/** 8.11: hora (ms) do início do expediente no dia da cópia (Config › Inicio expediente, padrão 08:00) */
function gpsInicioDia(ms, cfg) {
  const d = new Date(ms || Date.now()), m = String((cfg && cfg.expedIni) || '08:00').match(/^(\d{1,2}):(\d{2})/);
  d.setHours(m ? +m[1] : 8, m ? +m[2] : 0, 0, 0); return d.getTime();
}
function gpsManual(ss, usr, p, cfg) {
  const aba = gpsLerAba(ss);
  if (!aba) return { ok: true, configurado: false, itens: [], semPlaca: [] };
  const esc = escopoProducao(usr, p, ss);                               // 8.15: supervisor com "Ver outras equipes" nesta página
  const tecs = lerUsuarios(ss, ABA_TEC).filter(u => u.ativo && (!esc.set || esc.set[nomeKey(u.ref)]));
  const porPlaca = {}; aba.lista.forEach(v => { porPlaca[v.placa] = v; });
  const itens = [], semPlaca = [], ini = gpsInicioDia(aba.capturado, cfg);
  tecs.forEach(u => {
    if (!u.placa) { semPlaca.push(u.nome); return; }
    const v = porPlaca[u.placa];
    const it = { tec: u.nome, sup: u.ref, placa: v ? v.placaTxt : u.placa, achou: !!v, lat: null, lng: null, gpsTime: null, ignicao: null, kmh: null,
      bairro: '', cidade: '', rua: '', saida: null, pendente: false, manual: true, emCasa: null, casaDesde: null, casa: u.casa || '', atrasoCasa: false };
    if (v) {
      it.lat = v.lat; it.lng = v.lng; it.gpsTime = v.gpsTime; it.ignicao = v.ignicao; it.cidade = v.cidade; it.rua = v.rua;
      it.kmh = v.kmh; it.mov = v.mov;
      it.bairro = v.bairro || v.rua;
      // 8.11: casa do técnico (ponto de referência da ZUQ): em casa agora, desde quando e hora em que saiu hoje
      it.emCasa = v.emCasa; it.casaDesde = v.casaDesde; it.saida = v.saida; if (!it.casa) it.casa = v.casa;
      it.atrasoCasa = !!(v.emCasa && aba.capturado && aba.capturado >= ini && (!v.casaDesde || v.casaDesde < ini));
    }
    itens.push(it);
  });
  return { ok: true, configurado: true, manual: true, agora: aba.capturado, inicio: (cfg && cfg.expedIni) || '08:00', itens: itens, semPlaca: semPlaca };
}
/** Rode no editor depois de colocar o ZUQ_TOKEN: mostra quantos veículos vieram e quais técnicos estão sem placa ou sem veículo. */
function testarZuq() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!zuqToken()) { Logger.log('Falta a propriedade ZUQ_TOKEN (Configurações do projeto › Propriedades do script).'); return; }
  CacheService.getScriptCache().remove('zuq:rt');
  const rt = zuqTempoReal(), placas = {}; rt.forEach(v => { placas[v.placa] = v; });
  Logger.log('ZUQ OK: ' + rt.length + ' veículos (autenticação: ' + PropertiesService.getScriptProperties().getProperty('ZUQ_AUTH_MODO') + ').');
  const tecs = lerUsuariosRaw(ss, ABA_TEC).filter(u => u.ativo);
  const sem = tecs.filter(u => !u.placa).map(u => u.nome), naoAchou = tecs.filter(u => u.placa && !placas[u.placa]).map(u => u.nome + ' (' + u.placa + ')');
  Logger.log('Técnicos sem placa na aba Técnicos: ' + (sem.length ? sem.join(', ') : 'nenhum'));
  Logger.log('Placa não encontrada na ZUQ: ' + (naoAchou.length ? naoAchou.join(', ') : 'nenhuma'));
}

/* ---------- tendência / histórico / ranking ---------- */
/**
 * acao=tendencia&dias=30 -> série diária (concluídos, reaberturas, técnicos ativos), por equipe, dentro do escopo do perfil.
 * Devolve também agregados por semana e por mês, ranking de equipes e de técnicos e taxa de reabertura.
 * Técnico enxerga só a própria série.
 */
function acaoTendencia(p, a) {
  const ss = a.ss, usr = a.usr;
  const nd = Math.max(7, Math.min(TEND_MAX_DIAS, parseInt(p.dias, 10) || 30));
  const hoje = dia(new Date()), ini = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - (nd - 1));
  const esc = escopoEquipes(usr, p.sups, ss);
  const tec = {};                                   // nomeKey -> { nome, equipe }
  const todosInat = usr.papel !== 'tecnico' && String(p.todos || '') === '1';   // 8.15: botão "Mostrar todos" (Produção): inclui os técnicos desativados
  lerUsuarios(ss, ABA_TEC).forEach(u => {
    if (!u.ativo && !todosInat) return;
    if (usr.papel === 'tecnico' && nomeKey(u.nome) !== nomeKey(usr.nome)) return;
    if (usr.papel !== 'tecnico' && esc.set && !esc.set[nomeKey(u.ref)]) return;
    tec[nomeKey(u.nome)] = { nome: up(u.nome), equipe: u.ref };
  });
  const base = lerAbaR(ss, ABA_BASE), hj = lerAbaR(ss, ABA_HOJE);
  hj.rows.forEach(x => { if (!x.dt) x.dt = hoje; });
  const cods = new Set(hj.rows.filter(x => x.cod).map(x => x.cod));
  const linhas = base.rows.filter(x => !(x.cod && cods.has(x.cod))).concat(hj.rows);
  const feriados = lerFeriados(ss);

  const porDia = {}, porTec = {}, porEq = {};
  for (let i = 0; i < nd; i++) { const d = new Date(ini.getFullYear(), ini.getMonth(), ini.getDate() + i); porDia[isoDia(d)] = { d: isoDia(d), c: 0, r: 0, t: {} }; }
  linhas.forEach(x => {
    if (!x.dt || x.st !== 'ENCERRAMENTO') return;
    const t = tec[nomeKey(x.at)]; if (!t) return;
    const k = isoDia(dia(x.dt)), b = porDia[k]; if (!b) return;
    const c = classificarOS(x);
    const pt = porTec[t.nome] = porTec[t.nome] || { nome: t.nome, equipe: t.equipe, c: 0, r: 0, dias: {} };
    const pe = porEq[nomeKey(t.equipe)] = porEq[nomeKey(t.equipe)] || { equipe: t.equipe, c: 0, r: 0, tecs: {}, dias: {} };
    if (c.reab) { b.r++; pt.r++; pe.r++; if (!c.concl) return; }     // 6.2: reaberta no mesmo dia também conta
    if (!c.concl) return;
    b.c++; b.t[t.nome] = 1; pt.c++; pe.c++; pt.dias[k] = 1; pe.tecs[t.nome] = 1; pe.dias[k] = (pe.dias[k] || 0) + 1;
  });
  const dias = Object.keys(porDia).sort().map(k => {
    const b = porDia[k], dt = lerData(k), dow = dt.getDay();
    return { d: k, c: b.c, r: b.r, n: Object.keys(b.t).length, util: !(dow === 0 || dow === 6 || feriados[k]) };
  });
  const semanas = {}, meses = {};
  dias.forEach(x => {
    const sk = semanaIso(lerData(x.d)), mk = x.d.slice(0, 7);
    [[semanas, sk], [meses, mk]].forEach(([o, k]) => { const s = o[k] = o[k] || { k: k, c: 0, r: 0, dias: 0 }; s.c += x.c; s.r += x.r; if (x.c > 0) s.dias++; });
  });
  const utilComDado = dias.filter(x => x.util && x.c > 0);
  const totC = dias.reduce((s, x) => s + x.c, 0), totR = dias.reduce((s, x) => s + x.r, 0);
  const ranking = Object.keys(porTec).map(k => porTec[k]).map(t => ({ nome: t.nome, equipe: t.equipe, c: t.c, r: t.r, dias: Object.keys(t.dias).length, media: Object.keys(t.dias).length ? Math.round(t.c / Object.keys(t.dias).length * 10) / 10 : 0 }))
    .sort((x, y) => y.c - x.c || x.nome.localeCompare(y.nome)).slice(0, 50);
  const equipes = Object.keys(porEq).map(k => porEq[k]).map(e => ({ equipe: e.equipe, c: e.c, r: e.r, tecnicos: Object.keys(e.tecs).length, dias: Object.keys(e.dias).length,
    porTecDia: Object.keys(e.dias).length && Object.keys(e.tecs).length ? Math.round(e.c / Object.keys(e.dias).length / Object.keys(e.tecs).length * 10) / 10 : 0 }))
    .sort((x, y) => y.c - x.c);
  // 8.19: comparar períodos até a mesma data: semana atual (seg até hoje) x a anterior; mês atual (dia 1 até hoje) x o anterior
  const dSh = n => isoDia(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + n));
  const dow = (hoje.getDay() + 6) % 7, hojeIso = isoDia(hoje);
  const ultMesAnt = new Date(hoje.getFullYear(), hoje.getMonth(), 0).getDate();
  const jan = {
    semA: [dSh(-dow), hojeIso], semB: [dSh(-dow - 7), dSh(-7)],
    mesA: [isoDia(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), hojeIso],
    mesB: [isoDia(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), isoDia(new Date(hoje.getFullYear(), hoje.getMonth() - 1, Math.min(hoje.getDate(), ultMesAnt)))]
  };
  const cmpTec = {}, cmpTot = { semA: 0, semB: 0, mesA: 0, mesB: 0 };
  Object.keys(tec).forEach(k => { cmpTec[k] = { nome: tec[k].nome, equipe: tec[k].equipe, semA: 0, semB: 0, mesA: 0, mesB: 0 }; });
  linhas.forEach(x => {
    if (!x.dt || x.st !== 'ENCERRAMENTO') return;
    const ct = cmpTec[nomeKey(x.at)]; if (!ct) return;
    const k = isoDia(dia(x.dt)); if (k < jan.mesB[0] && k < jan.semB[0]) return;
    if (!classificarOS(x).concl) return;
    Object.keys(jan).forEach(j => { if (k >= jan[j][0] && k <= jan[j][1]) { ct[j]++; cmpTot[j]++; } });
  });
  const comparar = { janelas: jan, total: cmpTot,
    tecnicos: Object.keys(cmpTec).map(k => cmpTec[k]).filter(t => t.semA + t.semB + t.mesA + t.mesB > 0).sort((x, y) => (y.mesA - y.mesB) - (x.mesA - x.mesB) || x.nome.localeCompare(y.nome)) };
  const meio = Math.floor(utilComDado.length / 2);
  const soma = l => l.reduce((s, x) => s + x.c, 0);
  const antes = utilComDado.slice(0, meio), depois = utilComDado.slice(meio);
  const mAnt = antes.length ? soma(antes) / antes.length : 0, mDep = depois.length ? soma(depois) / depois.length : 0;
  return {
    ok: true, dias: dias, semanas: Object.keys(semanas).sort().map(k => semanas[k]), meses: Object.keys(meses).sort().map(k => meses[k]),
    ranking: ranking, equipes: equipes, comparar: comparar,
    resumo: { total: totC, reab: totR, taxaReab: totC + totR ? Math.round(totR / (totC + totR) * 1000) / 10 : 0,
      mediaDiaUtil: utilComDado.length ? Math.round(soma(utilComDado) / utilComDado.length * 10) / 10 : 0,
      tendencia: mAnt ? Math.round((mDep - mAnt) / mAnt * 1000) / 10 : null },
    n: nd
  };
}

/* ---------- comentários na OS (somente registro; não altera nada no sistema de origem) ---------- */
function acaoComentario(p, a) {
  const os = String(p.os || '').replace(/[^0-9A-Za-z\-]/g, '').slice(0, 30);
  if (!os) return { ok: false, error: 'OS inválida.' };
  const sh = abaOuCria(a.ss, ABA_COMENT, ['Data/hora', 'OS', 'Quem', 'Papel', 'Tipo', 'Texto']);
  if (String(p.modo || '') === 'listar') {
    const v = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues() : [];
    const itens = v.filter(r => String(r[1]) === os).slice(-30).map(r => ({ quando: new Date(r[0]).getTime(), quem: String(r[2]), papel: String(r[3]), tipo: String(r[4]), texto: String(r[5]) }));
    return { ok: true, itens: itens };
  }
  const texto = String(p.texto || '').trim().slice(0, 400), tipo = String(p.tipo || 'comentario') === 'reatribuir' ? 'reatribuir' : 'comentario';
  if (!texto) return { ok: false, error: 'Escreva o comentário.' };
  sh.appendRow([new Date(), os, a.usr.nome, a.usr.papel, tipo, texto.replace(/^[=+\-@]/, "'$&")]);     // evita fórmula injetada na planilha
  return { ok: true };
}

/* ---------- sessões ativas (supervisor e coordenador) ---------- */
function acaoSessoes(p, a) {
  if (a.usr.papel !== 'supervisor' && a.usr.papel !== 'coordenador') return { ok: false, error: 'Sem permissão.' };
  const sp = PropertiesService.getScriptProperties(), props = sp.getProperties(), agora = Date.now();
  const esc = escopoEquipes(a.usr, '', a.ss);
  const quem = {};
  lerUsuarios(a.ss, ABA_TEC).concat(lerUsuarios(a.ss, ABA_CONTR)).forEach(u => { if (u.login && (!esc.set || esc.set[nomeKey(u.ref)])) quem[chave(u.login)] = u.nome; });
  if (a.usr.papel === 'coordenador') [ABA_SUP].forEach(ab => lerUsuarios(a.ss, ab).forEach(u => { if (u.login) quem[chave(u.login)] = u.nome; }));
  if (String(p.modo || '') === 'revogar') {
    const l = chave(p.login);
    if (!quem[l]) return { ok: false, error: 'Pessoa fora do seu alcance.' };
    revogarSessoesDe(l);
    auditar(a.ss, a.usr, 'Encerrou sessões', { nome: quem[l], papel: '' });
    return { ok: true };
  }
  const cont = {};
  Object.keys(props).forEach(k => { if (k.indexOf('ses:') !== 0) return; try { const r = JSON.parse(props[k]); if (r.e > agora && quem[r.l]) cont[r.l] = (cont[r.l] || 0) + 1; } catch (e) {} });
  return { ok: true, itens: Object.keys(cont).map(l => ({ login: l, nome: quem[l], sessoes: cont[l] })).sort((x, y) => x.nome.localeCompare(y.nome)) };
}

/* ---------- trilha de auditoria (leitura, só coordenador) ---------- */
function acaoAuditoria(p, a) {
  if (a.usr.papel !== 'coordenador') return { ok: false, error: 'Sem permissão.' };
  const sh = a.ss.getSheetByName(ABA_AUDIT);
  const v = sh && sh.getLastRow() > 1 ? sh.getRange(Math.max(2, sh.getLastRow() - 99), 1, Math.min(100, sh.getLastRow() - 1), 6).getValues() : [];
  return { ok: true, itens: v.reverse().map(r => ({ quando: new Date(r[0]).getTime(), quem: String(r[1]), papel: String(r[2]), acao: String(r[3]), alvo: String(r[4]) })) };
}

/* ---------- rotinas agendadas ---------- */
/** 7.1: RESUMO DO FIM DO DIA por e-mail para cada supervisor/coordenador que tiver a coluna "Email" na própria aba.
 *  Usa as MESMAS regras do painel (montar e montarBacklog), então os números batem com a tela:
 *  concluídas × meta, gap, técnicos sem conclusão, os 3 que mais concluíram e o backlog (abertas, em atraso, sem técnico, remarcadas).
 *  Antes rodava às 7h30 (com o dia ainda vazio); agora roda depois do fim do expediente (ver instalarGatilhos).
 *  Aba Config: "Resumo email (Sim/Nao)" (padrão Sim) e "Resumo email horario" (padrão: fim do expediente + 30 min). */
function resumoDiarioEmail() {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), cfg = lerConfig(ss);
  if (cfg.resumo && cfg.resumo.on === false) return 0;
  const sist = { ss: ss, cfg: cfg, usr: { papel: 'coordenador', nome: 'Resumo automático', login: '' } };
  const prod = montar({ periodo: 'hoje' }, sist);
  let blk = null; try { blk = montarBacklog({}, sist); } catch (e) { registrarErro('resumoDiarioEmail', 'backlog: ' + e.message, ''); }
  let enviados = 0;
  [[ABA_SUP, 'supervisor'], [ABA_COORD, 'coordenador']].forEach(([aba, papel]) => {
    const sh = ss.getSheetByName(aba); if (!sh || sh.getLastRow() < 2) return;
    const v = sh.getDataRange().getValues(), cab = v[0].map(chaveH), iE = cab.indexOf('email');
    if (iE < 0) return;
    lerUsuarios(ss, aba).forEach(u => {
      if (!u.ativo) return;
      const linha = v.find((r, k) => k > 0 && nomeKey(r[0]) === nomeKey(u.nome)); const email = linha ? String(linha[iE] || '').trim() : '';
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return;
      const daEquipe = sup => papel === 'coordenador' || nomeKey(sup) === nomeKey(u.nome);
      const r = resumoDados(prod, blk, daEquipe);
      const titulo = papel === 'coordenador' ? 'todas as equipes' : 'equipe ' + tcS(u.nome);
      try {
        MailApp.sendEmail({ to: email, subject: 'Curujito · resumo do dia ' + br(new Date()) + ' · ' + titulo, body: resumoTexto(r, titulo), htmlBody: resumoHtml(r, titulo) });
        enviados++;
      } catch (e) { registrarErro('resumoDiarioEmail', e.message, u.nome); }
    });
  });
  return enviados;
}
const tcS = s => String(s || '').toLowerCase().replace(/(^|\s)\S/g, x => x.toUpperCase());
const n2 = x => (Math.round(x * 10) / 10).toString().replace('.', ',');
/** Números do resumo (testável sem e-mail). daEquipe(supervisor) diz se a linha entra. */
function resumoDados(prod, blk, daEquipe) {
  const tecs = (prod && prod.tecnicos || []).filter(t => t.ativo !== false && daEquipe(t.supervisor));
  const concl = tecs.reduce((a, t) => a + (Number(t.concl) || 0), 0), meta = tecs.reduce((a, t) => a + (Number(t.metaPer) || 0), 0);
  const top = tecs.filter(t => t.concl > 0).sort((a, b) => b.concl - a.concl || String(a.nome).localeCompare(String(b.nome))).slice(0, 3).map(t => ({ nome: t.nome, concl: t.concl }));
  const sem = tecs.filter(t => !(t.concl > 0) && !t.escFora).map(t => t.nome);
  const its = blk && Array.isArray(blk.itens) ? blk.itens.filter(x => daEquipe(x.sup)) : null;
  return {
    tecnicos: tecs.length, concl: concl, meta: meta, gap: meta ? Math.round((concl - meta) * 10) / 10 : null, pct: meta ? Math.round(concl / meta * 100) : null,
    abaixo: tecs.filter(t => t.metaPer && t.concl < t.metaPer).length, top: top, sem: sem,
    backlog: its ? { abertas: its.length, atraso: its.filter(x => x.atr).length, semTec: its.filter(x => x.fila).length, remarc: its.filter(x => ehRemarcada(x.st)).length } : null
  };
}
function resumoTexto(r, titulo) {
  const L = ['Resumo do dia ' + br(new Date()) + ' · ' + titulo, '',
    'Concluídas: ' + r.concl + (r.meta ? ' de ' + n2(r.meta) + ' na meta (' + r.pct + '%) · Gap ' + (r.gap > 0 ? '+' : '') + n2(r.gap) : ''),
    'Técnicos: ' + r.tecnicos + (r.meta ? ' · abaixo da meta: ' + r.abaixo : ''),
    'Mais concluíram: ' + (r.top.length ? r.top.map(t => tcS(t.nome) + ' (' + t.concl + ')').join(', ') : 'ninguém concluiu hoje'),
    'Sem nenhuma conclusão: ' + (r.sem.length ? r.sem.map(tcS).join(', ') : 'nenhum')];
  if (r.backlog) L.push('', 'Backlog agora: ' + r.backlog.abertas + ' abertas · ' + r.backlog.atraso + ' em atraso · ' + r.backlog.semTec + ' sem técnico · ' + r.backlog.remarc + ' remarcadas');
  L.push('', 'Abra o Curujito para o detalhe. (Para não receber: aba Config, "Resumo email (Sim/Nao)" = Nao.)');
  return L.join('\n');
}
function resumoHtml(r, titulo) {
  const e = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const card = (rot, val, sub, cor) => '<td style="padding:10px 12px;border:1px solid #e2e8f0;border-radius:10px;background:#fff;vertical-align:top"><div style="font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:.04em;font-weight:700">' + e(rot) + '</div><div style="font-size:24px;font-weight:800;color:' + (cor || '#0f172a') + '">' + e(val) + '</div><div style="font-size:12px;color:#64748b">' + e(sub || '') + '</div></td>';
  const corGap = r.gap == null ? '#0f172a' : r.gap >= 0 ? '#0a7a3c' : '#c81e3a';
  let h = '<div style="font-family:Arial,Helvetica,sans-serif;max-width:620px;color:#0f172a">';
  h += '<h2 style="margin:0 0 4px;font-size:18px">Resumo do dia ' + e(br(new Date())) + '</h2><div style="color:#64748b;margin-bottom:14px">' + e(titulo) + '</div>';
  h += '<table cellspacing="8" style="border-collapse:separate;width:100%"><tr>' + card('Concluídas', r.concl, r.meta ? 'de ' + n2(r.meta) + ' na meta (' + r.pct + '%)' : 'sem meta') + card('Gap', r.gap == null ? '–' : (r.gap > 0 ? '+' : '') + n2(r.gap), r.meta ? r.abaixo + ' abaixo da meta' : '', corGap) + card('Técnicos', r.tecnicos, r.sem.length + ' sem conclusão') + '</tr></table>';
  if (r.backlog) h += '<table cellspacing="8" style="border-collapse:separate;width:100%"><tr>' + card('Backlog', r.backlog.abertas, 'OS abertas agora') + card('Em atraso', r.backlog.atraso, '', r.backlog.atraso ? '#c81e3a' : '') + card('Sem técnico', r.backlog.semTec, '') + card('Remarcadas', r.backlog.remarc, '') + '</tr></table>';
  h += '<p style="margin:14px 0 4px;font-weight:700">Mais concluíram</p><p style="margin:0">' + (r.top.length ? r.top.map((t, i) => (i + 1) + 'º ' + e(tcS(t.nome)) + ' (' + t.concl + ')').join(' · ') : 'Ninguém concluiu hoje.') + '</p>';
  h += '<p style="margin:14px 0 4px;font-weight:700">Sem nenhuma conclusão</p><p style="margin:0">' + (r.sem.length ? r.sem.map(x => e(tcS(x))).join(', ') : 'Nenhum.') + '</p>';
  h += '<p style="margin:18px 0 0;font-size:12px;color:#94a3b8">Enviado pelo Curujito. Para não receber, na aba Config use "Resumo email (Sim/Nao)" = Nao.</p></div>';
  return h;
}
/** 8.21: cópia DIÁRIA da planilha do painel e da planilha das bases (ROTERIZAÇÃO GESTAO OS) na pasta "Backup Produção Parcial" do Drive.
 *  De cada planilha ficam as 14 cópias mais recentes e as 8 últimas de domingo; as demais vão para a lixeira do Drive.
 *  Se uma cópia falhar, a outra é feita do mesmo jeito; a falha vai para a aba Erros e o Google avisa o dono do script por e-mail. */
const BKP_DIAS = 14, BKP_DOMINGOS = 8;
function backupPlanilha() {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), ids = [ss.getId()], bases = impPlanilhaId(ss), falhas = [];
  if (ids.indexOf(bases) < 0) ids.push(bases);
  const it = DriveApp.getFoldersByName('Backup Produção Parcial'), pasta = it.hasNext() ? it.next() : DriveApp.createFolder('Backup Produção Parcial');
  const dataTxt = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd');
  ids.forEach(id => {
    try {
      const arq = DriveApp.getFileById(id), pref = arq.getName() + ' - backup ';
      arq.makeCopy(pref + dataTxt, pasta);                                    // a limpeza só acontece depois da cópia nova existir
      backupLimpar(pasta, pref);
    } catch (e) { falhas.push(id + ': ' + (e && e.message || e)); }
  });
  if (falhas.length) { registrarErro('backup', falhas.join(' | '), ''); throw new Error('Backup incompleto: ' + falhas.join(' | ')); }
  Logger.log('Backup feito: ' + ids.length + ' planilhas.');
}
// só mexe em arquivos com o nome exato "<planilha> - backup aaaammdd"
function backupLimpar(pasta, pref) {
  const f = pasta.getFiles(), l = [];
  while (f.hasNext()) {
    const x = f.next(), n = x.getName(), m = n.indexOf(pref) === 0 && n.slice(pref.length).match(/^(\d{4})(\d{2})(\d{2})$/);
    if (m) l.push({ x: x, d: m[0], c: x.getDateCreated().getTime(), dom: new Date(+m[1], +m[2] - 1, +m[3]).getDay() === 0 });
  }
  l.sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : b.c - a.c);
  let dom = 0;
  l.forEach((o, i) => { const domOk = o.dom && ++dom <= BKP_DOMINGOS; if (i >= BKP_DIAS && !domOk) o.x.setTrashed(true); });
}
/** Move para a aba Encerramentos_Arquivo as linhas de Encerramentos com mais de `dias` dias (padrão 400), para o painel continuar rápido. */
function arquivarAntigos(dias) {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(ABA_BASE);
  if (!sh || sh.getLastRow() < 2) return 0;
  const v = sh.getDataRange().getValues(), cab = v[0].map(chave), iDt = cab.indexOf(chave('DT conclusão'));
  if (iDt < 0) return 0;
  const lim = new Date(); lim.setDate(lim.getDate() - (dias || 400));
  const velhas = []; for (let i = v.length - 1; i >= 1; i--) { const d = lerData(v[i][iDt]); if (d && d < lim) velhas.push(i); }
  if (!velhas.length) return 0;
  const arq = ss.getSheetByName(ABA_ARQUIVO) || ss.insertSheet(ABA_ARQUIVO);
  if (arq.getLastRow() === 0) arq.appendRow(v[0]);
  // 7.1: em lote (antes era uma chamada à planilha por linha, o que estourava o tempo do Apps Script com muitas linhas)
  const w = v[0].length, sv = new Set(velhas), manter = [], mover = [];
  for (let i = 1; i < v.length; i++) (sv.has(i) ? mover : manter).push(v[i]);
  arq.getRange(arq.getLastRow() + 1, 1, mover.length, w).setValues(mover);
  if (manter.length) sh.getRange(2, 1, manter.length, w).setValues(manter);
  sh.deleteRows(manter.length + 2, mover.length);
  try { limparCache(); } catch (e) {}
  return velhas.length;
}
function instalarGatilhos() {
  ScriptApp.getProjectTriggers().forEach(t => { if (['resumoDiarioEmail', 'backupPlanilha', 'arquivarMensal', 'gatilhoRegistro'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('gatilhoRegistro').timeBased().everyMinutes(10).create();      // 6.2: registro do primeiro encerramento de cada OS
  // 7.1: resumo depois do fim do expediente (Config "Resumo email horario"; padrão fim do expediente + 30 min)
  const cfg = lerConfig(SpreadsheetApp.getActiveSpreadsheet()), hr = (cfg.resumo && cfg.resumo.hora) || cfg.expedFim || '18:00';
  let [hh, mm] = hr.split(':').map(Number); if (!(cfg.resumo && cfg.resumo.hora)) { mm += 30; if (mm >= 60) { mm -= 60; hh++; } }
  ScriptApp.newTrigger('resumoDiarioEmail').timeBased().everyDays(1).atHour(Math.min(23, hh)).nearMinute(mm).create();
  ScriptApp.newTrigger('backupPlanilha').timeBased().everyDays(1).atHour(3).create();
  ScriptApp.newTrigger('arquivarMensal').timeBased().onMonthDay(1).atHour(4).create();
}
function arquivarMensal() { arquivarAntigos(400); }


/* ################################################################
 * ### Roteirizador.gs
 * ################################################################ */
/* ============================================================
 * ROTEIRIZADOR (4.9): auxiliar para agendar as OS em aberto que ainda estão sem técnico.
 *  - OS sem técnico = Base_Abertos com responsável vazio, AGENDAMENTO ou ROTEIRIZADOR (mesma regra "fila" do Backlog).
 *  - Regiões dos técnicos: aba Roteirizador_Regioes (Técnico | Cidade | Bairro | Atualizado por | Atualizado em).
 *    Bairro vazio = a cidade inteira. Criada sozinha na primeira gravação.
 *  - Agendamentos feitos na tela: aba Roteirizador_Agenda (Data | Hora | Protocolo | Técnico | Supervisor | Empresa | Cidade | Bairro | Por).
 *    Servem para não agendar a mesma OS duas vezes e para somar na carga do técnico até o sistema de origem
 *    sincronizar a Base_Abertos (o agendamento de verdade continua sendo feito no sistema de origem).
 *  - Quem usa: supervisor, controlador e coordenador (técnico não). Os técnicos mostrados respeitam o escopo de equipe do perfil.
 * ============================================================ */
const ABA_ROT_REG = 'Roteirizador_Regioes';
const ABA_ROT_AGE = 'Roteirizador_Agenda';
const ROT_AGE_DIAS = 2;            // agendamentos de hoje e de ontem continuam valendo na tela
const ROT_LOTE_MAX = 300;          // máx. de OS por gravação em lote

/* ---------- 6.4: preferência de OS por técnico ----------
   Perfis (aba Roteirizador_Perfis: Técnico | Perfil | Atualizado por | Atualizado em; criada sozinha na 1ª gravação):
     misto      -> qualquer OS, menos PJ e condomínio
     instalador -> 1º instalações · 2º as demais (regra do misto: nada de PJ nem condomínio)
     condominio -> 1º PJ e condomínio · 2º instalações e transferências · 3º os demais serviços
   Sem perfil gravado vale o Tipo da aba Técnicos (Condominio / Instalador / Misto). */
const ABA_ROT_PERF = 'Roteirizador_Perfis';
const ROT_PERFIS = { misto: 'Misto', instalador: 'Instalador', condominio: 'Condomínio' };
// como o sistema reconhece uma OS de PJ ou de condomínio (tipo, categorias cat_1..cat_5, equipe e nome do cliente;
// comparação por palavra, sem acento). Para incluir outro termo, acrescente aqui.
const ROT_TERMOS_COND = ['CONDOMINIO', 'CONDOMINIAL', 'CONDOMINIOS'];
const ROT_TERMOS_PJ = ['PJ', 'PESSOA JURIDICA', 'EMPRESARIAL', 'CORPORATIVO', 'CORPORATIVA', 'LINK DEDICADO'];
const ROT_CLIENTE_PJ = ['LTDA', 'EIRELI', 'EPP', 'S A', 'CNPJ'];
function rotTemTermo(txt, termos) { const t = ' ' + tipoLimpo(txt) + ' '; return termos.some(w => t.indexOf(' ' + w + ' ') >= 0); }
// 'cond' | 'pj' | ''  (condomínio vem antes de PJ)
function rotSegmento(x) {
  const txt = [x.tipo, (x.cats || []).join(' '), x.eq].join(' ');
  if (rotTemTermo(txt + ' ' + (x.cli || ''), ROT_TERMOS_COND)) return 'cond';
  if (rotTemTermo(txt, ROT_TERMOS_PJ) || rotTemTermo(x.cli || '', ROT_CLIENTE_PJ)) return 'pj';
  return '';
}
function rotPerfilDoTipo(tipo) {
  const k = chave(tipo);
  return k.indexOf('condom') >= 0 ? 'condominio' : k.indexOf('instal') >= 0 ? 'instalador' : 'misto';
}
/** perfis gravados: { nomeKey: 'misto' | 'instalador' | 'condominio' } */
function rotPerfisGravados(ss) {
  const m = {};
  rotLinhas(ss, ABA_ROT_PERF).forEach(r => { const k = nomeKey(r[0]), v = chave(r[1]).replace(/[^a-z]/g, ''); if (k && ROT_PERFIS[v]) m[k] = v; });
  return m;
}

function rotPermitido(a) { return a.usr.papel !== 'tecnico'; }
function rotNega() { return { ok: false, error: 'O Roteirizador é para supervisor, controlador e coordenador.' }; }

// técnicos ativos que o perfil alcança: { nomeKey: usuário }
function rotTecnicos(a, p) {
  const esc = escopoProducao(a.usr, p, a.ss), o = {};                   // 8.15: supervisor com "Ver outras equipes" nesta página
  lerUsuarios(a.ss, ABA_TEC).forEach(u => {
    if (!u.ativo) return;
    if (esc.set && !esc.set[nomeKey(u.ref)]) return;
    const k = nomeKey(u.nome); if (!o[k]) o[k] = u;
  });
  return o;
}

function rotAba(ss, nome, cab) {
  let sh = ss.getSheetByName(nome);
  if (!sh) { sh = ss.insertSheet(nome); sh.getRange(1, 1, 1, cab.length).setValues([cab]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
function rotLinhas(ss, nome) {
  const sh = ss.getSheetByName(nome);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues();
}

/** regiões: [{ tec, cid, bai }] (bai '' = cidade inteira) */
function rotRegioes(ss) {
  return rotLinhas(ss, ABA_ROT_REG).map(r => ({ tec: corrigeTexto(r[0]).trim(), cid: corrigeTexto(r[1]).trim(), bai: corrigeTexto(r[2]).trim() }))
    .filter(x => x.tec && x.cid);
}

/** agendamentos recentes: [{ d, h, prot, tec, sup, emp, cid, bai, por }] */
function rotAgenda(ss) {
  const hj = dia(new Date()), lim = isoDia(new Date(hj.getFullYear(), hj.getMonth(), hj.getDate() - (ROT_AGE_DIAS - 1)));
  const fmt = v => v instanceof Date ? isoDia(dia(v)) : String(v || '').trim();
  const hh = v => v instanceof Date ? Utilities.formatDate(v, Session.getScriptTimeZone(), 'HH:mm') : String(v || '').trim();
  return rotLinhas(ss, ABA_ROT_AGE).map(r => ({
    d: fmt(r[0]), h: hh(r[1]), prot: digitosOS(r[2]) || String(r[2] || '').trim(), tec: corrigeTexto(r[3]).trim(), sup: corrigeTexto(r[4]).trim(),
    emp: String(r[5] || '').trim(), cid: corrigeTexto(r[6]).trim(), bai: corrigeTexto(r[7]).trim(), por: corrigeTexto(r[8]).trim()
  })).filter(x => x.prot && x.d >= lim);
}

/** acao=roteirizador: OS sem técnico, técnicos do escopo (carga, escala de hoje, contato), regiões e agendamentos */
function acaoRoteirizador(p, a) {
  if (!rotPermitido(a)) return rotNega();
  const ss = a.ss, b = lerBacklog(ss);
  if (!b.ok) return { ok: false, error: b.motivo };
  const tecs = rotTecnicos(a, p);
  // carga atual de cada técnico (OS abertas em que ele é o responsável)
  const hj = dia(new Date()), fimHoje = hj.getTime() + 864e5, carga = {};
  const locais = {};
  b.itens.forEach(x => {
    if (x.cid) { const lk = x.cid + '\u0001' + (x.bai || ''); locais[lk] = 1; }
    if (x.fila) return;
    const k = nomeKey(x.resp); if (!tecs[k]) return;
    const c = carga[k] || (carga[k] = { ab: 0, atr: 0, play: 0, hoje: 0 });
    c.ab++; if (x.atr) c.atr++; if (x.play) c.play++; if (x.pz && x.pz < fimHoje) c.hoje++;
  });
  let escHoje = null;
  try { const e = lerEscala(ss); if (e && e.ok) escHoje = e.mapaDia(isoDia(hj)); } catch (e2) {}
  let concl = {};
  try {
    lerAbaR(ss, ABA_HOJE).rows.forEach(x => { if (x.st === 'ENCERRAMENTO' && !ehPrestacaoContas(x.tp) && (!ehReabertura(x) || x.rd)) { const k = nomeKey(x.at); if (tecs[k]) concl[k] = (concl[k] || 0) + 1; } });
  } catch (e3) { concl = {}; }
  const perfis = rotPerfisGravados(ss);
  const tecnicos = Object.keys(tecs).map(k => {
    const u = tecs[k], e = escHoje ? escHoje[k] : null;
    const auto = rotPerfilDoTipo(u.tipo);
    return {
      nome: u.nome, sup: u.ref, tipo: u.tipo, tel: u.contato && u.contato.length >= 10 ? u.contato : '',
      pref: perfis[k] || auto, prefAuto: auto, prefGravado: perfis[k] ? 1 : 0,       // 6.4: preferência de OS
      carga: carga[k] || { ab: 0, atr: 0, play: 0, hoje: 0 }, concl: concl[k] || 0,
      esc: e ? { c: e.c, t: e.t, fora: !!ESC_FORA[e.t] } : null
    };
  }).sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));
  let pm = { ok: false, mapa: {} };
  try { pm = lerPrioridades(ss); } catch (e4) {}
  const fila = b.itens.filter(x => x.fila && x.id).map(x => { const c = Object.assign({}, x); c.temDesc = c.desc ? 1 : 0; delete c.desc; c.seg = rotSegmento(x); return pm.ok ? comPrio(c, c.id, pm) : c; });
  return {
    ok: true,
    usuario: usuarioPublico(a.usr),
    atualizado: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM HH:mm'),
    abertosAtualizadoMs: lerSinc(ss).abertos,
    agoraMs: Date.now(),
    escalaOk: !!escHoje,
    supervisores: a.usr.papel === 'coordenador' ? listaSupervisores(ss) : [],
    filtroSups: a.usr.papel === 'coordenador' ? Object.keys(escopoEquipes(a.usr, p.sups, ss).set || {}) : [],
    tecnicos: tecnicos,
    fila: fila,
    locais: Object.keys(locais).map(s => s.split('\u0001')),
    regioes: rotRegioes(ss),
    agenda: rotAgenda(ss),
    intervalos: a.cfg.intervalos
  };
}

/** acao=rotRegioes: troca as regiões de UM técnico. p.tec = nome, p.regs = JSON [{ cid, bai }] */
function acaoRotRegioes(p, a) {
  if (!rotPermitido(a)) return rotNega();
  const tecs = rotTecnicos(a, {}), k = nomeKey(p.tec);
  if (!k || !tecs[k]) return { ok: false, error: 'Técnico fora da sua equipe ou inativo.' };
  let regs = [];
  try { regs = JSON.parse(String(p.regs || '[]')); } catch (e) { return { ok: false, error: 'Regiões inválidas.' }; }
  const vistos = {};
  regs = (Array.isArray(regs) ? regs : []).map(r => ({ cid: String(r && r.cid || '').replace(/\s+/g, ' ').trim().slice(0, 80), bai: String(r && r.bai || '').replace(/\s+/g, ' ').trim().slice(0, 80) }))
    .filter(r => { const c = nomeKey(r.cid) + '|' + nomeKey(r.bai); if (!r.cid || vistos[c]) return false; vistos[c] = 1; return true; }).slice(0, 400);
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = rotAba(a.ss, ABA_ROT_REG, ['Técnico', 'Cidade', 'Bairro', 'Atualizado por', 'Atualizado em']);
    const v = sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues() : [];
    const resto = v.filter(r => nomeKey(r[0]) !== k && String(r[0] || '').trim());
    const agora = new Date(), nome = tecs[k].nome;
    const novas = resto.concat(regs.map(r => [nome, r.cid, r.bai, a.usr.nome, agora]));
    if (v.length) sh.getRange(2, 1, v.length, 5).clearContent();
    if (novas.length) sh.getRange(2, 1, novas.length, 5).setValues(novas);
  } finally { lock.releaseLock(); }
  return { ok: true, regioes: rotRegioes(a.ss) };
}

/** 6.4: acao=rotPerfil: grava a preferência de OS de UM técnico. p.tec = nome, p.perfil = misto | instalador | condominio
 *  ('' ou 'auto' = volta ao Tipo da aba Técnicos). */
function acaoRotPerfil(p, a) {
  if (!rotPermitido(a)) return rotNega();
  const tecs = rotTecnicos(a, {}), k = nomeKey(p.tec);
  if (!k || !tecs[k]) return { ok: false, error: 'Técnico fora da sua equipe ou inativo.' };
  const v = chave(p.perfil).replace(/[^a-z]/g, '');
  if (v && v !== 'auto' && !ROT_PERFIS[v]) return { ok: false, error: 'Preferência inválida.' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = rotAba(a.ss, ABA_ROT_PERF, ['Técnico', 'Perfil', 'Atualizado por', 'Atualizado em']);
    const l = sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues() : [];
    const resto = l.filter(r => String(r[0] || '').trim() && nomeKey(r[0]) !== k);
    if (v && v !== 'auto') resto.push([tecs[k].nome, ROT_PERFIS[v], a.usr.nome, new Date()]);
    if (l.length) sh.getRange(2, 1, l.length, 4).clearContent();
    if (resto.length) sh.getRange(2, 1, resto.length, 4).setValues(resto);
  } finally { lock.releaseLock(); }
  const auto = rotPerfilDoTipo(tecs[k].tipo), g = rotPerfisGravados(a.ss)[k];
  return { ok: true, tec: tecs[k].nome, pref: g || auto, prefAuto: auto, prefGravado: g ? 1 : 0 };
}

/** acao=rotAgendar: p.lote = JSON [{ prot, tec }]. Recusa OS já agendada por outra pessoa (a não ser com p.forcar = '1'). */
function acaoRotAgendar(p, a) {
  if (!rotPermitido(a)) return rotNega();
  let lote = [];
  try { lote = JSON.parse(String(p.lote || '[]')); } catch (e) { return { ok: false, error: 'Pedido inválido.' }; }
  lote = (Array.isArray(lote) ? lote : []).slice(0, ROT_LOTE_MAX);
  if (!lote.length) return { ok: false, error: 'Nenhuma OS para agendar.' };
  const tecs = rotTecnicos(a, p), b = lerBacklog(a.ss);                // 8.15: técnicos das equipes que o supervisor escolheu ver no Roteirizador
  const porProt = {}; (b.itens || []).forEach(x => { if (x.id) porProt[digitosOS(x.id) || x.id] = x; });
  const forcar = String(p.forcar || '') === '1';
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  const feitos = [], recusados = [];
  try {
    const ja = {}; rotAgenda(a.ss).forEach(x => { ja[x.prot] = x; });
    const sh = rotAba(a.ss, ABA_ROT_AGE, ['Data', 'Hora', 'Protocolo', 'Técnico', 'Supervisor', 'Empresa', 'Cidade', 'Bairro', 'Por']);
    const agora = new Date(), d = isoDia(dia(agora)), h = Utilities.formatDate(agora, Session.getScriptTimeZone(), 'HH:mm');
    const linhas = [], mudar = {};
    lote.forEach(it => {
      const prot = digitosOS(it && it.prot) || String(it && it.prot || '').trim(), k = nomeKey(it && it.tec);
      if (!prot) return;
      if (!tecs[k]) { recusados.push({ prot: prot, motivo: 'técnico fora da sua equipe' }); return; }
      const os = porProt[prot];
      if (!os) { recusados.push({ prot: prot, motivo: 'OS não está mais em aberto' }); return; }
      const ant = ja[prot];
      if (ant && !forcar && nomeKey(ant.tec) !== k) { recusados.push({ prot: prot, motivo: 'já agendada para ' + ant.tec + (ant.por ? ' por ' + ant.por : '') + ' às ' + ant.h }); return; }
      if (ant) mudar[prot] = 1;                                     // reagendar: troca a linha antiga
      linhas.push([d, h, prot, tecs[k].nome, tecs[k].ref, os.emp || '', os.cid || '', os.bai || '', a.usr.nome]);
      feitos.push(prot);
    });
    if (Object.keys(mudar).length) rotApagar(sh, mudar);
    if (linhas.length) sh.getRange(sh.getLastRow() + 1, 1, linhas.length, 9).setValues(linhas);
  } finally { lock.releaseLock(); }
  return { ok: true, feitos: feitos, recusados: recusados, agenda: rotAgenda(a.ss) };
}

/** acao=rotDesfazer: p.prot = protocolo (apaga o agendamento feito na tela; não mexe no sistema de origem) */
function acaoRotDesfazer(p, a) {
  if (!rotPermitido(a)) return rotNega();
  const prot = digitosOS(p.prot) || String(p.prot || '').trim();
  if (!prot) return { ok: false, error: 'Protocolo inválido.' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { const sh = a.ss.getSheetByName(ABA_ROT_AGE); if (sh) { const m = {}; m[prot] = 1; rotApagar(sh, m); } }
  finally { lock.releaseLock(); }
  return { ok: true, agenda: rotAgenda(a.ss) };
}
// apaga (de baixo para cima) as linhas da agenda com estes protocolos
function rotApagar(sh, protos) {
  if (sh.getLastRow() < 2) return;
  const v = sh.getRange(2, 3, sh.getLastRow() - 1, 1).getValues();
  for (let i = v.length - 1; i >= 0; i--) { const pr = digitosOS(v[i][0]) || String(v[i][0] || '').trim(); if (protos[pr]) sh.deleteRow(i + 2); }
}

/** TESTE pelo editor do Apps Script (selecione testarRoteirizador e clique em Executar). Só lê, não grava nada.
 *  Mostra no registro quantas OS estão sem técnico, quantos técnicos, regiões e agendamentos o Roteirizador encontrou. */
function testarRoteirizador() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const a = { ss: ss, usr: { papel: 'coordenador', nome: 'TESTE DO EDITOR', login: 'teste', supervisor: '' }, cfg: lerConfig(ss) };
  const r = acaoRoteirizador({}, a);
  if (!r.ok) { Logger.log('RESULTADO: FALHOU - ' + r.error); return; }
  Logger.log('OS sem técnico: ' + r.fila.length);
  Logger.log('Técnicos ativos: ' + r.tecnicos.length + ' (escala de hoje ' + (r.escalaOk ? 'encontrada' : 'NÃO encontrada') + ')');
  Logger.log('Regiões cadastradas: ' + r.regioes.length + ' · Agendamentos de hoje/ontem: ' + r.agenda.length);
  const porCid = {}; r.fila.forEach(x => { const c = x.cid || '(sem cidade)'; porCid[c] = (porCid[c] || 0) + 1; });
  Object.keys(porCid).sort().forEach(c => Logger.log('  ' + c + ': ' + porCid[c] + ' OS'));
  Logger.log('RESULTADO: Roteirizador OK');
}


/* ################################################################
 * ### Rastreio.gs
 * ################################################################ */
/* ---------- 6.1: RASTREAR OS e MAPA DOS TIPOS DE OS ----------
   acao=rastrear  modo=prot&prots=123,456,...      → onde cada protocolo está, quem encerrou, quando e se conta como concluído (e por quê)
                  modo=dia&tec=NOME&data=aaaa-mm-dd → todos os encerramentos do técnico no dia, com o mesmo diagnóstico
   acao=tiposOS                                    → todos os tipos de OS das abas de encerramentos e da base de abertos,
                                                      com a quantidade e como o sistema trata cada um
   Mesmo alcance da Produção: técnico só vê o que é dele; supervisor / controlador a equipe; coordenador as equipes pedidas.
   Atendentes que não estão na aba Técnicos aparecem para os gestores (é justamente um dos motivos de uma OS não contar). */
const RASTREIO_MAX = 60;

// técnicos ativos da aba Técnicos: nomeKey -> { nome, sup, ativo }  (inclui inativos, para explicar o motivo)
function rastreioTecs(ss) {
  const m = {};
  lerUsuarios(ss, ABA_TEC).forEach(u => { m[nomeKey(u.nome)] = { nome: up(u.nome), sup: u.ref, ativo: !!u.ativo }; });
  return m;
}
// nome parecido (mesmo primeiro e último nome): ajuda a achar atendente escrito diferente na base
function nomeParecido(a, b) {
  const x = nomeKey(a).split(' '), y = nomeKey(b).split(' ');
  return x.length > 1 && y.length > 1 && x[0] === y[0] && x[x.length - 1] === y[y.length - 1];
}
function fmtDH(d) {
  if (!(d instanceof Date) || isNaN(d)) return '';
  return Utilities.formatDate(d, Session.getScriptTimeZone(), temHora(d) ? 'dd/MM/yyyy HH:mm' : 'dd/MM/yyyy');
}
// diagnóstico de UMA linha de encerramento (mesma regra de montar())
function diagnosticoEnc(x, aba, dupHoje, tecs) {
  const t = tecs[nomeKey(x.at)];
  const cls = classificarOS(x);
  const motivos = [];
  let conta = true;
  if (dupHoje) { conta = false; motivos.push('Repetida: a mesma OS também está em ' + ABA_HOJE + ', e vale a linha de lá.'); }
  if (x.st !== 'ENCERRAMENTO') { conta = false; motivos.push('Status "' + (x.st || 'vazio') + '": só ENCERRAMENTO conta como concluído' + (x.st === 'CANCELADO' ? ' (cancelada vai para "Cancelados").' : '.')); }
  if (!t) { conta = false; motivos.push('O atendente "' + (x.at || 'vazio') + '" não está na aba Técnicos: a OS não entra na produção de ninguém.'); }
  else if (!t.ativo) { conta = false; motivos.push('O técnico está inativo na aba Técnicos.'); }
  if (!x.dt && aba !== ABA_HOJE) { conta = false; motivos.push('Sem data de conclusão: fica fora dos filtros por data (Ontem, Mês, Calendário...).'); }
  if (x.st === 'ENCERRAMENTO') {
    const nomeReab = cls.cat === 'reabInst' ? 'Reab. Inst.' : cls.cat === 'reabPend' ? 'Reab. Pend.' : 'Reab. prest. contas';
    const orig = x.rdOrig ? Utilities.formatDate(new Date(x.rdOrig), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm') : '';
    // 6.4: OS com mais de um encerramento no mesmo dia (coluna DT Conclusão)
    const hrs = x.encDia > 1 ? (x.encHoras || []).map(h => h ? Utilities.formatDate(new Date(h), Session.getScriptTimeZone(), 'HH:mm') : '?').join(', ') : '';
    if (x.encDia > 1) motivos.push('A OS teve ' + x.encDia + ' encerramentos neste dia (' + hrs + '); este é o ' + x.encOrdem + 'º.');
    if (x.encDia > 1 && x.encOrdem > 1 && cls.reab) {
      conta = false;
      motivos.push('Retrabalho: encerrada de novo no mesmo dia' + (orig ? ' (1º encerramento às ' + orig.slice(-5) + ')' : '') + '. Conta em ' + nomeReab + ', não em Concluídos (a OS já contou em Concluídos no 1º encerramento do dia).');
    }
    else if (cls.reab && cls.concl) motivos.push('Reaberta no mesmo dia do primeiro encerramento' + (orig ? ' (' + orig + ', registro do sistema)' : '') + ': conta em Concluídos e também em ' + nomeReab);
    else if (cls.reab) {
      conta = false;
      motivos.push('Reabertura (coluna Reabertura = 1): conta em ' + nomeReab + ', não em Concluídos' + (x.rdFonte ? ', porque o primeiro encerramento foi em outro dia' + (orig ? ' (' + orig + ')' : '') : '') + '.');
      if (!x.rdFonte) motivos.push('Não há outro encerramento desta OS no mesmo dia (coluna DT Conclusão) nem no registro do sistema, então ela conta como reabertura de outro dia.');
    }
    else if (cls.cat === 'outros') { conta = false; motivos.push(ehTipoNaoContado(x.tp) ? 'Tipo na lista TIPOS_NAO_CONTAM: não é contabilizado em lugar nenhum.' : 'Prestação de contas / combustível: fica fora de Concluídos (aparece em "Prest. de contas").'); }
  }
  if (conta && !cls.reab) motivos.push('Conta como concluído (' + (cls.cat === 'inst' ? 'Instalação' : 'Pendência') + ')' + (x.dt ? ' no dia ' + Utilities.formatDate(x.dt, Session.getScriptTimeZone(), 'dd/MM') : ' hoje') + (t ? ' para ' + t.nome : '') + '.');
  return {
    origem: aba, cod: x.cod, prot: x.prot || '', tec: x.at, tecCad: t ? t.nome : '', sup: t ? t.sup : '', st: x.st, tipo: x.tp, reab: x.re,
    dt: x.dt ? x.dt.getTime() : null, dtTxt: fmtDH(x.dt) || (aba === ABA_HOJE ? 'hoje (sem data)' : 'sem data'),
    cli: x.cli, cid: x.cid, bai: x.bai, cat: cls.cat, conta: conta, motivos: motivos
  };
}
function rastreioPode(a, escopo, tecs, nomeAt) {
  if (a.usr.papel === 'tecnico') return nomeKey(nomeAt) === nomeKey(a.usr.nome);
  const t = tecs[nomeKey(nomeAt)];
  if (!t) return true;                                         // atendente fora da aba Técnicos: gestor vê (é o motivo de não contar)
  return !escopo.set || !!escopo.set[nomeKey(t.sup)];
}
function acaoRastrear(p, a) {
  const ss = a.ss, modo = String(p.modo || 'prot');
  const tecs = rastreioTecs(ss), escopo = escopoProducao(a.usr, p, ss);
  // 6.1: lista de técnicos do alcance (campo "Técnico" da aba Técnico e dia)
  if (modo === 'tecs') {
    const l = Object.keys(tecs).map(k => tecs[k]).filter(t => t.ativo && rastreioPode(a, escopo, tecs, t.nome)).map(t => ({ nome: t.nome, sup: t.sup }));
    l.sort((x, y) => x.nome.localeCompare(y.nome));
    return { ok: true, modo: 'tecs', tecnicos: l };
  }
  const base = lerAbaR(ss, ABA_BASE), hj = lerAbaR(ss, ABA_HOJE);
  const codsHoje = new Set(hj.rows.filter(x => x.cod).map(x => x.cod));          // mesma regra de montar(): código igual nas duas abas
  const todas = base.rows.map(x => ({ x: x, aba: ABA_BASE })).concat(hj.rows.map(x => ({ x: x, aba: ABA_HOJE })));
  const chaveOS = v => digitosOS(v) || String(v || '').trim();
  const diag = o => diagnosticoEnc(o.x, o.aba, o.aba === ABA_BASE && !!o.x.cod && codsHoje.has(o.x.cod), tecs);

  if (modo === 'dia') {
    const tec = String(p.tec || '').trim(), iso = String(p.data || '');
    if (!tec || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return { ok: false, error: 'Informe o técnico e a data.' };
    if (!rastreioPode(a, escopo, tecs, tec)) return { ok: false, error: 'Esse técnico não está no seu alcance.' };
    const hojeIso = isoDia(dia(new Date()));
    const doDia = o => o.x.dt ? isoDia(dia(o.x.dt)) === iso : (o.aba === ABA_HOJE && iso === hojeIso);
    const exato = todas.filter(o => nomeKey(o.x.at) === nomeKey(tec) && doDia(o)).map(diag);
    const parecidos = todas.filter(o => nomeKey(o.x.at) !== nomeKey(tec) && nomeParecido(o.x.at, tec) && doDia(o)).map(diag);
    exato.sort((u, v) => (u.dt || 0) - (v.dt || 0));
    return { ok: true, modo: 'dia', tec: up(tec), data: iso, itens: exato, parecidos: parecidos,
             resumo: { total: exato.length, contam: exato.filter(x => x.conta).length } };
  }

  const pedidos = Array.from(new Set(String(p.prots || '').split(/[\s,;|]+/).map(s => s.trim()).filter(Boolean))).slice(0, RASTREIO_MAX);
  if (!pedidos.length) return { ok: false, error: 'Informe ao menos um protocolo.' };
  const porCod = {};
  todas.forEach(o => {                                  // 6.2: acha pelo Protocolo (o número do cliente) ou pelo Código
    const ks = [chaveOS(o.x.cod), chaveOS(o.x.prot)].filter(Boolean);
    Array.from(new Set(ks)).forEach(k => (porCod[k] = porCod[k] || []).push(o));
  });
  let abertos = {};
  try { const b = lerBacklog(ss); if (b.ok) b.itens.forEach(i => { const k = chaveOS(i.id); if (k) abertos[k] = i; }); } catch (e) { abertos = {}; }
  const res = pedidos.map(pr => {
    const k = chaveOS(pr);
    const enc = (porCod[k] || []).filter(o => rastreioPode(a, escopo, tecs, o.x.at)).map(diag);
    const ab = abertos[k];
    const aberta = ab && rastreioPode(a, escopo, tecs, ab.resp || '') ? { st: ab.st, resp: ab.resp, tipo: ab.tipo, cli: ab.cli, cid: ab.cid, bai: ab.bai, play: ab.play, atr: ab.atr, pz: ab.pz } : null;
    const oculto = !enc.length && !aberta && ((porCod[k] || []).length || ab);
    return { prot: pr, enc: enc, aberta: aberta, oculto: !!oculto, conta: enc.some(x => x.conta) };
  });
  return { ok: true, modo: 'prot', itens: res };
}

// ---------- mapa dos tipos de OS (Configurações) ----------
function regraTipo(tp) {
  if (ehTipoNaoContado(tp)) return { k: 'nao', n: 'Não contabilizado', d: 'Está em TIPOS_NAO_CONTAM: não entra em Concluídos, em Reaberturas, no Play/agenda nem no Backlog.' };
  if (ehPrestacaoContas(tp)) return { k: 'outros', n: 'Fora de Concluídos', d: 'Prestação de contas / combustível: não soma em Concluídos nem na meta; aparece em "Prest. de contas" (e "Reab. prest. contas" quando reaberta).' };
  if (ehInstalacaoFibra(tp)) return { k: 'inst', n: 'Concluído · Instalação', d: 'Conta em Concluídos, na meta e na coluna Instalação. Com Reabertura = 1 vai para Reab. Inst. (mais de um encerramento da OS no mesmo dia: o 1º conta em Concluídos e os seguintes em Reab. Inst.)' + (ehTipoSempreConta(tp) ? ' (este tipo conta mesmo reaberto).' : '') };
  return { k: 'pend', n: 'Concluído · Pendência', d: 'Conta em Concluídos, na meta e na coluna Pendência. Com Reabertura = 1 vai para Reab. Pend. (mais de um encerramento da OS no mesmo dia: o 1º conta em Concluídos e os seguintes em Reab. Pend.)' + (ehTipoSempreConta(tp) ? ' Este tipo está em TIPOS_SEMPRE_CONTAM: conta mesmo com Reabertura = 1.' : '') };
}
function acaoTiposOS(p, a) {
  if (a.usr.papel === 'tecnico') return { ok: false, error: 'O mapa dos tipos de OS é só para os gestores.' };
  const ss = a.ss, mapa = {};
  const add = (tp, campo, x) => {
    const k = tipoLimpo(tp); if (!k) return;
    const m = mapa[k] || (mapa[k] = { tipo: String(tp).trim(), enc: 0, encOk: 0, reab: 0, canc: 0, abertos: 0, ult: null });
    if (campo === 'enc') {
      if (x.st === 'ENCERRAMENTO') { m.enc++; if (ehReabertura(x)) { m.reab++; if (x.rd && !ehPrestacaoContas(x.tp)) m.encOk++; } else if (!ehPrestacaoContas(x.tp)) m.encOk++; }
      else if (x.st === 'CANCELADO') m.canc++;
      if (x.dt && (!m.ult || x.dt > m.ult)) m.ult = x.dt;
    } else m.abertos++;
  };
  [lerAbaR(ss, ABA_BASE), lerAbaR(ss, ABA_HOJE)].forEach(t => t.rows.forEach(x => add(x.tp, 'enc', x)));
  // base de abertos: tipo cru (antes do filtro do backlog), para mostrar também o que fica fora do Backlog
  try {
    const sh = ss.getSheetByName(ABA_ABERTOS);
    if (sh && sh.getLastRow() > 1) {
      const v = sh.getDataRange().getValues(), cab = v[0].map(chaveH), it = cab.indexOf(chaveH('tipo_solicitacao'));
      if (it >= 0) v.slice(1).forEach(r => { const tp = corrigeTexto(r[it]).trim(); if (tp) add(tp, 'ab'); });
    }
  } catch (e) {}
  const tipos = Object.keys(mapa).map(k => {
    const m = mapa[k], r = regraTipo(m.tipo);
    return { tipo: m.tipo, regra: r.k, regraN: r.n, regraD: r.d, sempre: ehTipoSempreConta(m.tipo) || undefined,
             backlog: ehForaDoBacklog(m.tipo) ? 'fora' : categoriaDe(m.tipo),
             enc: m.enc, encOk: m.encOk, reab: m.reab, canc: m.canc, abertos: m.abertos, ult: m.ult ? m.ult.getTime() : null };
  }).sort((x, y) => (y.enc + y.abertos) - (x.enc + x.abertos) || x.tipo.localeCompare(y.tipo));
  return { ok: true, tipos: tipos, listas: { naoContam: TIPOS_NAO_CONTAM, sempreContam: TIPOS_SEMPRE_CONTAM, foraBacklog: TIPOS_FORA_BACKLOG } };
}

/* ---------- 6.2: REGISTRO DO PRIMEIRO ENCERRAMENTO ----------
   A exportação de encerrados guarda só o ÚLTIMO encerramento da OS: se ela é reaberta, a linha passa a ter Reabertura = 1
   e a data do novo encerramento, e o encerramento da manhã some. Para saber se a reabertura foi no mesmo dia, o sistema
   guarda aqui o primeiro encerramento de cada OS que aparece em Encerramentos_Hoje (Reabertura = 0).
   Atualiza sozinho: pela tela (no máximo a cada 5 min) e pelo gatilho gatilhoRegistro (a cada 10 min, ver instalarGatilhos). */
let REG_MEMO = null;
function regVer() { try { return PropertiesService.getScriptProperties().getProperty('reg:ver') || '0'; } catch (e) { return '0'; } }
// o carimbo inclui o tamanho da aba: linha acrescentada à mão no registro também vale na hora
function lerRegistro(ss) {
  const sh = ss.getSheetByName(ABA_REG), car = regVer() + ':' + (sh ? sh.getLastRow() : 0);
  if (REG_MEMO && REG_MEMO.car === car) return REG_MEMO.m;
  REG_MEMO = { car: car, m: viaCache('reg', CACHE_TTL_DADOS, car, () => lerRegistroRaw(ss)) };
  return REG_MEMO.m;
}
function lerRegistroRaw(ss) {
  const sh = ss.getSheetByName(ABA_REG), m = {};
  if (!sh || sh.getLastRow() < 2) return m;
  sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues().forEach(r => {
    const cod = String(r[0] == null ? '' : r[0]).trim(); if (!cod) return;
    const d = lerData(r[2]); if (!d) return;
    const o = { dt: d.getTime(), at: String(r[3] || '') };
    if (!m[cod]) m[cod] = o;
    const p = String(r[1] == null ? '' : r[1]).trim(); if (p && !m['p:' + p]) m['p:' + p] = o;
  });
  return m;
}
function registrarEncerramentosAuto(ss) {
  // 6.5: com o gatilho gatilhoRegistro rodando (últimos 15 min), a tela não faz esse trabalho (resposta mais rápida)
  try { const tg = Number(PropertiesService.getScriptProperties().getProperty('reg:trig') || 0); if (tg && Date.now() - tg < 15 * 60000) return; } catch (e) {}
  const c = CacheService.getScriptCache();
  if (c.get('reg:run')) return;
  c.put('reg:run', '1', REG_INTERVALO_S);
  registrarEncerramentos(ss);
}
function gatilhoRegistro() {
  try { PropertiesService.getScriptProperties().setProperty('reg:trig', String(Date.now())); } catch (e) {}
  registrarEncerramentos(SpreadsheetApp.getActiveSpreadsheet());
  try { msgMedirPlay(SpreadsheetApp.getActiveSpreadsheet()); } catch (e) {}      // 8.24: quem entrou em play depois da mensagem
}
/** Guarda o primeiro encerramento de cada OS nova de Encerramentos_Hoje. Devolve quantas linhas gravou. */
function registrarEncerramentos(ss) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return 0;
  try {
    let sh = ss.getSheetByName(ABA_REG);
    if (!sh) { sh = ss.insertSheet(ABA_REG); sh.getRange(1, 1, 1, 5).setValues([['Código', 'Protocolo', 'Primeiro encerramento', 'Atendente', 'Registrado em']]); try { sh.setFrozenRows(1); } catch (e) {} }
    const reg = lerRegistroRaw(ss), agora = new Date(), novas = [];
    lerAba(ss, ABA_HOJE).rows.forEach(x => {
      if (x.st !== 'ENCERRAMENTO' || !x.cod || reg[x.cod] || ehReabertura(x)) return;
      reg[x.cod] = 1;
      novas.push([x.cod, x.prot || '', x.dt || agora, x.at, agora]);
    });
    if (novas.length) sh.getRange(sh.getLastRow() + 1, 1, novas.length, 5).setValues(novas);
    // limpeza diária: guarda só os últimos REG_DIAS dias
    const props = PropertiesService.getScriptProperties(), hj = isoDia(dia(agora));
    if (props.getProperty('reg:limpo') !== hj && sh.getLastRow() > 1) {
      const lim = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - REG_DIAS);
      const v = sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues();
      const fica = v.filter(r => { const d = lerData(r[2]); return d && d >= lim; });
      if (fica.length < v.length) {
        sh.getRange(2, 1, v.length, 5).clearContent();
        if (fica.length) sh.getRange(2, 1, fica.length, 5).setValues(fica);
      }
      props.setProperty('reg:limpo', hj);
    }
    if (novas.length) { props.setProperty('reg:ver', String(Date.now())); REG_MEMO = null; }
    return novas.length;
  } finally { lock.releaseLock(); }
}


/* ################################################################
 * ### Code.gs
 * ################################################################ */
/**
 * PONTO DE ENTRADA do Web App.
 *  - doPost: todas as ações (login, montar, detalhe, os, concluidosHoje, acessos, ping, sair, visões, senhas).
 *    O corpo é JSON (enviado como text/plain pelo front, para não gerar preflight no Apps Script) e leva o token de sessão.
 *  - doGet: só diagnóstico público, sem nenhum dado. Login e senha NUNCA viajam na URL.
 */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (String(p.acao || '') === 'diagnostico') return json({ ok: true, servico: 'Produção Parcial', versao: VERSAO, metodo: 'POST com token' });
  return json({ ok: false, error: 'Use POST. Este endereço não entrega dados por GET.' });
}

function doPost(e) {
  let p = {};
  try {
    try { p = JSON.parse((e && e.postData && e.postData.contents) || '{}') || {}; } catch (x) { return json({ ok: false, error: 'Pedido inválido.' }); }
    _SINC = null; _ABA_MEMO = {};
    return json(rotear(p));
  } catch (err) {
    // 7.1: o usuário vê uma mensagem clara com um código; o detalhe técnico fica só na aba Erros (procure pelo código)
    const msg = String(err && err.message || err), cod = 'E' + Date.now().toString(36).toUpperCase().slice(-6);
    try { registrarErro(String((p && p.acao) || ''), '[' + cod + '] ' + msg, ''); } catch (x) {}
    const visivel = /^(Cabeçalho da aba|A aba |Aba )/.test(msg);          // erro de configuração da planilha: vale mostrar
    return json({ ok: false, codigo: cod, error: (visivel ? msg + ' ' : 'Não foi possível concluir agora. Tente de novo em instantes. ') + '(código ' + cod + ')' });
  }
}

function rotear(p) {
  const acao = String(p.acao || (p.pagina === 'backlog' ? 'backlog' : 'montar'));
  if (acao === 'login') return fazerLogin(p);
  if (acao === 'sair') return acaoSair(p);
  const a = autorizar(p, acao);
  if (a.erro) return a.erro;
  if (String(p.fresco || '') === '1' && acao !== 'ping') { cacheFresco(); a.cfg = lerConfig(a.ss); }   // 7.0: "Atualizar" lê tudo de novo da planilha
  switch (acao) {
    case 'ping': return { ok: true, ms: Date.now() };
    case 'montar': return montar(p, a);
    case 'backlog': return montarBacklog(p, a);
    case 'detalhe': return acaoDetalhe(p, a);
    case 'os': return acaoOS(p, a);
    case 'concluidosHoje': return acaoConcluidosHoje(p, a);
    case 'acessos': return acaoAcessos(p, a);
    case 'trocarSenha': return acaoTrocarSenha(a, p);
    case 'redefinirSenha': return acaoRedefinirSenha(a, p);
    case 'visoesListar': return visoesListar(a);
    case 'visoesSalvar': return visoesSalvar(a, p);
    case 'visoesExcluir': return visoesExcluir(a, p);
    case 'tendencia': return acaoTendencia(p, a);
    case 'comentario': return acaoComentario(p, a);
    case 'sessoes': return acaoSessoes(p, a);
    case 'auditoria': return acaoAuditoria(p, a);
    case 'roteirizador': return acaoRoteirizador(p, a);
    case 'rotRegioes': return acaoRotRegioes(p, a);
    case 'rotAgendar': return acaoRotAgendar(p, a);
    case 'rotDesfazer': return acaoRotDesfazer(p, a);
    case 'rotPerfil': return acaoRotPerfil(p, a);            // 6.4: preferência de OS do técnico
    case 'escalaCal': return acaoEscalaCal(p, a);           // 5.9: tela Escala (gestores)
    case 'premio': return acaoPremio(p, a);                 // 8.14: Premiação (gestores; técnico ainda não)
    case 'bh': return acaoBh(p, a);                         // 8.14: Saldo BH (gestores; técnico ainda não)
    case 'importar': return acaoImportar(p, a);             // 8.19: gestores sobem as bases pelo app
    case 'rastrear': return acaoRastrear(p, a);             // 6.1: buscar protocolo / técnico e dia
    case 'tiposOS': return acaoTiposOS(p, a);
    case 'mensagens': return acaoMensagens(p, a);         // 8.23: mensagens em massa pelo WhatsApp (gestores)
    case 'curvaDia': return acaoCurvaDia(p, a);           // 7.1: curva do dia (gestores)
    case 'gps': return acaoGps(p, a);                      // 8.0: GPS Frota (ZUQ)               // 6.1: mapa dos tipos de OS (gestores)
    default: return { ok: false, error: 'Ação desconhecida.' };
  }
}

/** 7.1: versão do contrato com o app (js/config.js → API_VER). Mude só quando o app antigo deixar de entender o servidor. */
const API_VER = 2;
function json(o) {
  if (o && typeof o === 'object' && !Array.isArray(o)) o.api = API_VER;
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}


/* ################################################################
 * ### Testes.gs
 * ################################################################ */
/* ---------- SIMULADOR ----------
 * Os diagnósticos NÃO usam login nem senha: criam um usuário FICTÍCIO em memória (sem token, sem aba) e chamam as mesmas
 * funções do servidor. Nenhuma credencial fica no código. Para testar o login real, grave nas Propriedades do script
 * (Configurações do projeto > Propriedades do script) teste_login e teste_senha: elas não vão para o repositório.
 */
function ctxSim(papel, nome, supervisor) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return { ss: ss, cfg: lerConfig(ss), token: '', usr: { papel: papel, nome: nome || 'SIMULADO', login: 'simulado', trocar: false, supervisor: supervisor || '', coordenador: '' } };
}
const simCoord = () => ctxSim('coordenador', 'SIMULADO', '');

/**
 * Testes de classificação com casos fixos (não usam a planilha). Selecione "testarClassificacao", Executar, Registro de execução.
 */
function testarClassificacao() {
  const casos = [
    ['Instalação Fibra normal',            { tp: 'INSTALAÇÃO FIBRA', re: '0' },                'inst',       true],
    ['Instalação Fibra reaberta',          { tp: 'INSTALAÇÃO FIBRA', re: '1' },                'reabInst',   false],
    ['Pendência normal',                   { tp: 'PENDÊNCIA - SEM CONEXÃO', re: '' },          'pend',       true],
    ['Pendência reaberta',                 { tp: 'PENDÊNCIA - SEM CONEXÃO', re: '1' },         'reabPend',   false],
    ['Prestação de contas',                { tp: 'PRESTAÇÃO DE CONTAS', re: '0' },              'outros',     false],
    ['Prestação de contas reaberta',       { tp: 'PRESTAÇÃO DE CONTAS', re: '1' },              'reabOutros', false],
    ['Liberação de combustível',           { tp: 'LIBERAÇÃO DE COMBUSTÍVEL', re: '0' },          'outros',     false],
    ['Tipo com hífen e espaço duplo',      { tp: 'JEBNET -  INSTALAÇÃO   FIBRA - NOVA', re: '0' }, 'inst',      true],
    ['Tipo com espaço não separável',      { tp: 'INSTALAÇÃO\u00A0FIBRA', re: '0' },            'inst',       true],
    ['REPETIDOR com Reabertura=1 conta',   { tp: 'TROCA DE ULTRA REPETIDOR', re: '1' },         'pend',       true],
    ['Reabertura com vírgula decimal',     { tp: 'PENDÊNCIA', re: '1,0' },                      'reabPend',   false],
    ['Tipo com acento quebrado',           { tp: 'INSTALAÃ‡ÃƒO FIBRA', re: '0' },              'inst',       true],
    ['DNET - Informações sobre transferência de endereço não conta', { tp: 'DNET - INFORMAÇÕES SOBRE TRANSFERÊNCIA DE ENDEREÇO', re: '0' }, 'outros', false],
    ['DNET - Informações sobre transferência reaberta não conta',     { tp: 'DNET - INFORMAÇÕES SOBRE TRANSFERÊNCIA DE ENDEREÇO', re: '1' }, 'reabOutros', false],
    ['Outro tipo de transferência continua contando',                 { tp: 'DNET - TRANSFERÊNCIA DE ENDEREÇO', re: '0' }, 'pend', true]
  ];
  let falhas = 0;
  casos.forEach(c => {
    const r = classificarOS(c[1]);
    const ok = r.cat === c[2] && r.concl === c[3];
    if (!ok) falhas++;
    Logger.log((ok ? 'OK     ' : 'FALHOU ') + c[0] + ' | esperado: ' + c[2] + '/' + c[3] + ' | obtido: ' + r.cat + '/' + r.concl);
  });
  Logger.log(falhas ? 'RESULTADO: ' + falhas + ' caso(s) FALHARAM' : 'RESULTADO: todos os ' + casos.length + ' casos OK');
}

/** Testes das cores (nivelMeta, nivelDia e calcularNivel) com valores fixos. */
function testarNiveis() {
  const M = [3.5, 4.4, 5.5, 6.5];
  const casos = [
    ['nivelMeta 0 com metas',          () => nivelMeta(0, M),    'atencao'],
    ['nivelMeta 2,4 (Meta I - 1,1)',   () => nivelMeta(2.4, M),  'atencao'],
    ['nivelMeta 2,5 (Meta I - 1)',     () => nivelMeta(2.5, M),  'obs'],
    ['nivelMeta 3,4',                  () => nivelMeta(3.4, M),  'obs'],
    ['nivelMeta 3,5 (Meta I)',         () => nivelMeta(3.5, M),  'normal'],
    ['nivelMeta 4,3',                  () => nivelMeta(4.3, M),  'normal'],
    ['nivelMeta 4,4 (Meta II)',        () => nivelMeta(4.4, M),  'acima'],
    ['nivelMeta 9',                    () => nivelMeta(9, M),    'acima'],
    ['nivelDia 0',                     () => nivelDia(0),        'atencao'],
    ['nivelDia 2',                     () => nivelDia(2),        'atencao'],
    ['nivelDia 3',                     () => nivelDia(3),        'obs'],
    ['nivelDia 4',                     () => nivelDia(4),        'normal'],
    ['nivelDia 5',                     () => nivelDia(5),        'normal'],
    ['nivelDia 6',                     () => nivelDia(6),        'acima'],
    ['dia único sem meta, 3 concl.',   () => calcularNivel({ metas: null, diario: true, concl: 3, metaN: 4, metaO: 2 }),   'obs'],
    ['dia único sem meta, 7 concl.',   () => calcularNivel({ metas: null, diario: true, concl: 7, metaN: 4, metaO: 2 }),   'acima'],
    ['período longo sem meta, 5/8/2',  () => calcularNivel({ metas: null, diario: false, concl: 5, metaN: 8, metaO: 2 }),  'obs'],
    ['período longo sem meta, 9/8/2',  () => calcularNivel({ metas: null, diario: false, concl: 9, metaN: 8, metaO: 2 }),  'normal'],
    ['período longo sem meta, 1/8/2',  () => calcularNivel({ metas: null, diario: false, concl: 1, metaN: 8, metaO: 2 }),  'atencao'],
    ['com metas, média 4',             () => calcularNivel({ metas: M, diasMeta: 2, media: 4, concl: 8, diario: true }),  'normal'],
    ['com metas, sem dias produzidos', () => calcularNivel({ metas: M, diasMeta: 0, media: 0, concl: 0, diario: true }),   'atencao']
  ];
  let falhas = 0;
  casos.forEach(c => {
    const obtido = c[1]();
    const ok = obtido === c[2];
    if (!ok) falhas++;
    Logger.log((ok ? 'OK     ' : 'FALHOU ') + c[0] + ' | esperado: ' + c[2] + ' | obtido: ' + obtido);
  });
  Logger.log(falhas ? 'RESULTADO: ' + falhas + ' caso(s) FALHARAM' : 'RESULTADO: todos os ' + casos.length + ' casos OK');
}

/** Diagnóstico: selecione "testar", clique em Executar e abra o "Registro de execução". */
function testar() {
  ['hoje', 'mes', 'tudo'].forEach(per => {
    const r = montar({ periodo: per }, simCoord());
    Logger.log('--- ' + per + ': ' + r.periodo.rotulo + ' (' + r.periodo.iniBR + ' a ' + r.periodo.fimBR + ') | TOTAL Concl=' + r.tecnicos.reduce((a, t) => a + t.concl, 0));
  });

  const r = montar({ periodo: 'tudo' }, simCoord());
  r.tecnicos.forEach(t => Logger.log([t.nome, 'ReabI=' + t.reabInst, 'ReabP=' + t.reabPend, 'Inst=' + t.inst, 'Pend=' + t.pend, 'Concl=' + t.concl].join(' | ')));

  // --- diagnóstico do sincronismo ---
  const s = lerSinc(SpreadsheetApp.getActiveSpreadsheet());
  const fmt = ms => ms ? Utilities.formatDate(new Date(ms), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm') + ' (há ' + Math.round((Date.now() - ms) / 60000) + ' min)' : 'NÃO LIDO (confira a aba Sincronismo, célula B2/C2)';
  Logger.log('Sincronismo B2 (Encerramentos_Hoje): ' + fmt(s.hoje));
  Logger.log('Sincronismo C2 (Encerramentos): ' + fmt(s.base));

  // --- diagnóstico das abas ---
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  [ABA_BASE, ABA_HOJE].forEach(nome => {
    const sh = ss.getSheetByName(nome);
    if (!sh) { Logger.log('Aba ' + nome + ' NÃO encontrada (confira o nome exato).'); return; }
    const v = sh.getDataRange().getValues();
    const cab = v[0].map(chave);
    Logger.log(nome + ': ' + (v.length - 1) + ' linhas | ' + v[0].length + ' colunas | Status na coluna ' + (cab.indexOf('status') + 1) + ' | Atendente na ' + (cab.indexOf('atendente') + 1));
    const iSt = cab.indexOf('status'), cont = {};
    v.slice(1).forEach(l => { const k = String(l[iSt]).slice(0, 25); cont[k] = (cont[k] || 0) + 1; });
    Logger.log(nome + ' - valores de Status: ' + JSON.stringify(cont).slice(0, 400));
  });
}

/** Diagnóstico dos tipos: mostra como cada "Tipo Solicitação" dos encerramentos foi classificado. */
function testarTipos() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  [ABA_BASE, ABA_HOJE].forEach(nome => {
    const a = lerAba(ss, nome), cont = {};
    a.rows.filter(x => x.st === 'ENCERRAMENTO').forEach(x => {
      const k = JSON.stringify(String(x.tp)) + ' -> ' + (ehInstalacaoFibra(x.tp) ? 'INSTALAÇÃO' : 'PENDÊNCIA');
      cont[k] = (cont[k] || 0) + 1;
    });
    Logger.log('=== ' + nome + ' (tipos dos ENCERRAMENTO) ===');
    Object.keys(cont).sort().forEach(k => Logger.log(cont[k] + 'x  ' + k));
  });
}

/** Diagnóstico do Backlog: mostra o total por empresa x categoria e as OS que caíram em "Outros". */
function testarBacklog() {
  const b = lerBacklog(SpreadsheetApp.getActiveSpreadsheet());
  if (!b.ok) { Logger.log('Backlog indisponível: ' + b.motivo); return; }
  const mat = {}, outros = {};
  b.itens.forEach(x => {
    const k = x.emp + ' | ' + x.cat;
    mat[k] = (mat[k] || 0) + 1;
    if (x.cat === 'outros') outros[x.tipo] = (outros[x.tipo] || 0) + 1;
  });
  Logger.log('OS abertas lidas: ' + b.itens.length + ' | em atraso: ' + b.itens.filter(x => x.atr).length + ' | em play: ' + b.itens.filter(x => x.play).length + ' | na fila: ' + b.itens.filter(x => x.fila).length);
  Object.keys(mat).sort().forEach(k => Logger.log(mat[k] + 'x  ' + k));
  Logger.log('Tipos que caíram em OUTROS: ' + JSON.stringify(outros));
  const s = lerSinc(SpreadsheetApp.getActiveSpreadsheet());
  Logger.log('Sincronismo A2 (Base_Abertos): ' + (s.abertos ? Utilities.formatDate(new Date(s.abertos), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm') : 'vazio (opcional)'));
}

/** Diagnóstico do Play: mostra o status de cada técnico e as OS em execução. */
function testarPlay() {
  const r = montar({ periodo: 'hoje' }, simCoord());
  Logger.log('Base_Abertos lida: ' + (r.abertosOk ? 'SIM' : 'NÃO (aba ausente ou sem colunas responsavel / em_play)'));
  r.tecnicos.forEach(t => {
    Logger.log([t.nome, t.play, 'ativo=' + t.ativo, 'produziu=' + t.produziu, 'agenda=' + t.agenda].concat(t.playItens.map(p => p.tipo + ' #' + p.protocolo + ' ' + p.cliente + ' (' + p.cidade + ')')).join(' | '));
  });
}

/**
 * Diagnóstico das instalações: para cada aba mostra, entre os ENCERRAMENTO de instalação,
 * quais valores existem na coluna Reabertura e para onde cada OS foi (Instalação ou Reab. Inst.).
 * Selecione "testarInstalacoes", clique em Executar e abra o Registro de execução.
 */
function testarInstalacoes() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  [ABA_BASE, ABA_HOJE].forEach(nome => {
    const a = lerAba(ss, nome);
    const enc = a.rows.filter(x => x.st === 'ENCERRAMENTO');
    const inst = enc.filter(x => ehInstalacaoFibra(x.tp));
    const cont = {};
    inst.forEach(x => { const k = JSON.stringify(x.re); cont[k] = (cont[k] || 0) + 1; });
    Logger.log('=== ' + nome + ': ' + enc.length + ' encerramentos | ' + inst.length + ' de instalação ===');
    Logger.log('Valores da coluna Reabertura nas instalações: ' + JSON.stringify(cont));
    const reab = inst.filter(x => Number(String(x.re).replace(',', '.')) === 1).length;
    Logger.log('-> vão para Instalação: ' + (inst.length - reab) + ' | vão para Reab. Inst.: ' + reab);
  });
}

/**
 * Diagnóstico da aba Encerramentos_Hoje: mostra o cabeçalho, os valores de Status e os
 * Tipos Solicitação (os 25 mais frequentes), com a classificação de cada um.
 */
function testarHoje() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(ABA_HOJE);
  if (!sh || sh.getLastRow() < 2) { Logger.log('Aba ' + ABA_HOJE + ' vazia ou não encontrada.'); return; }
  const v = sh.getDataRange().getValues();
  Logger.log('Cabeçalho: ' + JSON.stringify(v[0]));
  const cab = v[0].map(chave);
  const iSt = cab.indexOf('status'), iTp = cab.indexOf(chave('Tipo Solicitação'));
  Logger.log('Coluna Status = ' + (iSt + 1) + ' | Coluna Tipo Solicitação = ' + (iTp + 1) + ' | linhas = ' + (v.length - 1));
  const st = {}, tp = {};
  v.slice(1).forEach(r => {
    const a = up(r[iSt]); st[a] = (st[a] || 0) + 1;
    const k = JSON.stringify(String(r[iTp])) + ' -> ' + (ehInstalacaoFibra(r[iTp]) ? 'INSTALAÇÃO' : 'PENDÊNCIA');
    tp[k] = (tp[k] || 0) + 1;
  });
  Logger.log('Status: ' + JSON.stringify(st));
  Object.keys(tp).sort((a, b) => tp[b] - tp[a]).slice(0, 25).forEach(k => Logger.log(tp[k] + 'x  ' + k));
}

/** Diagnóstico dos concluídos: mostra as colunas de cliente/cidade/bairro lidas e um exemplo de OS por técnico. */
function testarConcluidos() {
  const r = montar({ periodo: 'hoje' }, simCoord());
  r.tecnicos.slice(0, 5).forEach(t => {
    Logger.log(t.nome + ' | concl=' + t.concl + ' | itens=' + t.conclItens.length + ' | ex.: ' + JSON.stringify(t.conclItens[0] || null));
  });
}

/** Diagnóstico do login: quem tem login e senha (ou hash) preenchidos. Se existirem as propriedades teste_login / teste_senha, testa o login real. */
function testarLogin() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  gruposUsr().forEach(g => {
    const l = lerUsuarios(ss, g[1]);
    const com = l.filter(u => u.login && temSenha(u));
    Logger.log(g[1] + ': ' + l.length + ' pessoas | ' + com.length + ' com login e senha | ' + l.filter(u => u.hash).length + ' com hash | ' + l.filter(u => !u.ativo).length + ' inativas');
    com.forEach(u => Logger.log('   ' + u.login + ' -> ' + u.nome + (u.hash ? ' [hash]' : ' [texto: rode migrarSenhas]') + (u.ativo ? '' : ' (INATIVO)')));
  });
  const pr = PropertiesService.getScriptProperties(), l = pr.getProperty('teste_login'), s = pr.getProperty('teste_senha');
  if (!l || !s) { Logger.log('Login real não testado (defina teste_login e teste_senha nas Propriedades do script para testar).'); return; }
  const r = autenticar(ss, l, s);
  Logger.log('Teste com o login das Propriedades: ' + (r ? 'OK como ' + r.papel + ' (' + r.nome + ')' : 'FALHOU'));
}

/** Teste de segurança (não usa a planilha): hash, comparação, regra de senha e limite de tentativas. */
function testarSeguranca() {
  const casos = [];
  const sal = 'saldeteste', h = hashSenha('Abc12345', sal, 50);
  casos.push(['hash confere a senha certa', conferirSenha({ hash: h, sal: sal, senha: '' }, 'Abc12345'), true]);
  casos.push(['hash recusa senha errada', conferirSenha({ hash: h, sal: sal, senha: '' }, 'abc12345'), false]);
  casos.push(['conta não migrada aceita texto puro', conferirSenha({ hash: '', sal: '', senha: 'x1y2z3w4' }, 'x1y2z3w4'), true]);
  casos.push(['conta migrada NÃO aceita texto puro', conferirSenha({ hash: h, sal: sal, senha: 'Abc12345' }, 'Abc12345'), true]);
  casos.push(['igualConst iguais', igualConst('abc', 'abc'), true]);
  casos.push(['igualConst tamanhos diferentes', igualConst('abc', 'abcd'), false]);
  casos.push(['senha curta recusada', senhaForte('a1') !== '', true]);
  casos.push(['senha sem número recusada', senhaForte('abcdefghij') !== '', true]);
  casos.push(['senha boa aceita', senhaForte('abcdefg1') === '', true]);
  casos.push(['senha temporária é forte', senhaForte(senhaTemporaria()) === '', true]);
  const k = 'zz-teste-limite'; zerarFalhas(k);
  for (let i = 0; i < TENT_MAX - 1; i++) registrarFalha(k);
  casos.push([(TENT_MAX - 1) + ' falhas ainda não bloqueiam', loginBloqueado(k), false]);
  registrarFalha(k);
  casos.push([TENT_MAX + ' falhas bloqueiam', loginBloqueado(k), true]);
  zerarFalhas(k);
  casos.push(['login correto zera o contador', loginBloqueado(k), false]);
  casos.push(['token malformado é recusado', sessaoDe('abc') === null, true]);
  let falhas = 0;
  casos.forEach(c => { const ok = c[1] === c[2]; if (!ok) falhas++; Logger.log((ok ? 'OK     ' : 'FALHOU ') + c[0]); });
  Logger.log(falhas ? 'RESULTADO: ' + falhas + ' FALHA(S)' : 'RESULTADO: todos os ' + casos.length + ' casos OK');
}

/** Teste de ESCOPO (simulador): cada perfil só recebe dados do próprio alcance, mesmo pedindo outras equipes. */
function testarEscopo() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const tecs = lerUsuarios(ss, ABA_TEC).filter(u => u.ativo), sups = listaSupervisores(ss);
  const falhas = [];
  const confere = (nome, ok) => { Logger.log((ok ? 'OK     ' : 'FALHOU ') + nome); if (!ok) falhas.push(nome); };
  if (!tecs.length || sups.length < 2) { Logger.log('Preciso de técnicos ativos e de ao menos 2 equipes para provar o escopo.'); return; }
  const outra = e => sups.find(s => nomeKey(s) !== nomeKey(e));
  // técnico
  const t = tecs[0], rt = montar({ periodo: 'tudo', sups: sups.join('|') }, ctxSim('tecnico', t.nome, t.ref));
  confere('técnico recebe só ele mesmo', rt.tecnicos.length <= 1 && rt.tecnicos.every(x => nomeKey(x.nome) === nomeKey(t.nome)));
  confere('técnico não recebe lista de equipes', rt.supervisores.length === 0);
  // supervisor e controlador: equipe fixa, mesmo pedindo outra
  ['supervisor', 'controlador'].forEach(papel => {
    const eq = sups[0], o = outra(eq);
    const r = montar({ periodo: 'tudo', sups: o }, ctxSim(papel, 'SIMULADO', eq));
    confere(papel + ' só vê a própria equipe (pediu outra)', r.tecnicos.every(x => nomeKey(x.supervisor) === nomeKey(eq)));
    confere(papel + ' lista só a própria equipe', r.supervisores.length <= 1);
    const b = montarBacklog({ sups: o }, ctxSim(papel, 'SIMULADO', eq));
    confere(papel + ': backlog filtrado traz só OS da equipe pedida', b.itens.every(x => nomeKey(x.sup) === nomeKey(o)));
  });
  // coordenador: pedidas valem; inexistente não devolve nada
  const c1 = montar({ periodo: 'tudo', sups: sups[0] }, simCoord());
  confere('coordenador com 1 equipe vê só ela', c1.tecnicos.every(x => nomeKey(x.supervisor) === nomeKey(sups[0])));
  const c0 = montar({ periodo: 'tudo', sups: 'EQUIPE QUE NAO EXISTE' }, simCoord());
  confere('coordenador com equipe inexistente não recebe técnicos', c0.tecnicos.length === 0);
  const ca = montar({ periodo: 'tudo' }, simCoord());
  confere('coordenador sem filtro vê todos os técnicos ativos', ca.tecnicos.length === tecs.length);
  // acessos: supervisor só da equipe
  const ac = acaoAcessos({ sups: outra(sups[0]) }, ctxSim('supervisor', sups[0], sups[0]));
  confere('acessos do supervisor só da equipe dele', ac.itens.every(x => nomeKey(x.equipe) === nomeKey(sups[0])));
  Logger.log(falhas.length ? 'RESULTADO: ' + falhas.length + ' FALHA(S)' : 'RESULTADO: escopo OK nos 4 perfis');
}

/**
 * Diagnóstico de uma OS: mostra em qual aba ela está e por que entra (ou não) em Concluídos.
 * Troque o protocolo abaixo, selecione "testarProtocolo", clique em Executar e abra o Registro de execução.
 */
const PROTOCOLO_TESTE = '20263949575';
function testarProtocolo() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let achou = 0;
  [ABA_BASE, ABA_HOJE].forEach(nome => {
    const a = lerAba(ss, nome);
    a.rows.filter(x => x.cod.indexOf(PROTOCOLO_TESTE) >= 0).forEach(x => {
      achou++;
      const ehPC = ehPrestacaoContas(x.tp);
      let destino;
      if (x.st !== 'ENCERRAMENTO') destino = 'NÃO CONTA: Status = ' + JSON.stringify(x.st) + ' (precisa ser ENCERRAMENTO)';
      else if (ehReabertura(x)) destino = 'NÃO CONTA em Concluídos: Reabertura = 1 (vai para Reab. ' + (ehPC ? 'prest. contas' : ehInstalacaoFibra(x.tp) ? 'Inst.' : 'Pend.') + ')';
      else if (ehPC) destino = 'NÃO CONTA em Concluídos: tipo é prestação de contas / combustível';
      else destino = 'CONTA em Concluídos como ' + (ehInstalacaoFibra(x.tp) ? 'Instalação' : 'Pendência');
      const tec = lerUsuarios(ss, ABA_TEC).filter(u => nomeKey(u.nome) === nomeKey(x.at));
      Logger.log(nome + ' | Atendente=' + JSON.stringify(x.at) + (tec.length ? ' (encontrado na aba Técnicos)' : ' (NÃO encontrado na aba Técnicos!)') +
        ' | Status=' + JSON.stringify(x.st) + ' | Tipo=' + JSON.stringify(x.tp) + ' | Reabertura=' + JSON.stringify(x.re) +
        ' | Data=' + (x.dt ? br(x.dt) : 'sem data') + '\n   -> ' + destino);
    });
  });
  if (!achou) Logger.log('Protocolo ' + PROTOCOLO_TESTE + ' não encontrado em Encerramentos nem em Encerramentos_Hoje (confira a coluna Código).');
}

/** Diagnóstico das metas: mostra a aba Metas lida e o Tipo/meta de cada técnico. */
function testarMetas() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const mt = lerMetas(ss);
  Logger.log('Aba Metas lida: ' + (mt.ok ? 'SIM' : 'NÃO (confira o nome da aba e os valores Meta I a IV)'));
  Object.keys(mt.mapa).forEach(k => Logger.log('   ' + k + ' -> ' + mt.mapa[k].join(' / ')));
  const cfg = lerConfig(ss);
  Logger.log('Faixa usada no GAP: Meta ' + cfg.metaGap + ' | meta padrão (sem tipo): ' + cfg.metaPadrao);
  lerUsuarios(ss, ABA_TEC).forEach(u => {
    const m = mt.mapa[chave(u.tipo)];
    Logger.log(u.nome + ' | Tipo=' + JSON.stringify(u.tipo) + ' | ' + (m ? 'metas ' + m.join(' / ') : 'SEM META (tipo vazio ou fora da aba Metas)'));
  });
}

/** Diagnóstico das prioridades: mostra como a aba Prioridades foi lida e a situação de cada pedido (pendente, atendida, cancelada, sem registro). */
function testarPrioridades() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const pm = lerPrioridadesRaw(ss);
  if (!pm.ok) { Logger.log('Aba Prioridades: ' + pm.motivo); return; }
  Logger.log('Pedidos únicos lidos: ' + pm.n);
  const b = lerBacklogRaw(ss), sp = situacaoPrioridades(ss, pm, b, '');
  if (!sp.ok) { Logger.log('Não consegui cruzar com as bases.'); return; }
  const abertas = {}; (b.itens || []).forEach(x => { abertas[digitosOS(x.id)] = 1; });
  Logger.log('Pendentes (no backlog): ' + Object.keys(pm.mapa).filter(k => abertas[k]).length + ' | atendidas (30 dias): ' + sp.atend.length + ' | canceladas: ' + sp.cancel + ' | sem registro: ' + sp.semReg);
  sp.atend.slice(0, 15).forEach(a => Logger.log('  atendida ' + a.iso + ' #' + a.id + ' por ' + a.tec));
  sp.semRegItens.slice(0, 15).forEach(a => Logger.log('  sem registro #' + a.id + ' (' + a.pr.jus + ')'));
}

/** Diagnóstico da aba Controlador: quem tem login, qual equipe enxerga e quantos técnicos ativos há nela. */
function testarControlador() {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), tecs = lerUsuarios(ss, ABA_TEC).filter(u => u.ativo);
  lerUsuarios(ss, ABA_CONTR).forEach(u => {
    const n = tecs.filter(t => nomeKey(t.ref) === nomeKey(u.ref)).length;
    Logger.log(u.nome + ' | equipe (supervisor): ' + u.ref + ' | ' + n + ' técnicos ativos' + (u.login && temSenha(u) ? '' : ' | SEM login/senha: não consegue entrar') + (u.ativo ? '' : ' | INATIVO'));
  });
}


/* ################################################################
 * ### Premiacao.gs (8.14) — página Premiação, só gestores por enquanto
 * Fonte: o arquivo BASE_PREMIO (.xlsx ou planilha Google) da pasta "PREMIAÇÃO" do Drive (CURUJITO › PREMIAÇÃO).
 *   Aba RELATORIO CONTROLADORIA: um colaborador por linha (colunas: Ind. Retrabalho | COLABORADOR | Equipe |
 *     RET. COM DESCONTO | IND. 4% | RET. | RETIRADA | INSTALAÇÃO | MANUTENÇÃO | AT. | P.V | D.A. | ATESTADO | D.U |
 *     D.C. | MED. | valor | Resultado). O VALOR e o RESULTADO da controladoria são o oficial; o servidor só refaz a
 *     conta pela Tabela de Metas para mostrar o detalhamento (nível, meta, pontos extras, quanto faltou).
 *   Aba TABELA DE METAS: Equipe | Nível (PRATA, OURO, PLATINA, DIAMANTE) | Valor | Meta/dia | AE | meta por dias (31 … 11).
 * Outra pasta: aba Config, linha "Pasta premiacao" com o link ou o id da pasta. Basta trocar o arquivo na pasta
 * (o mais recente com "PREMIO" no nome vale); a leitura fica em cache até o arquivo mudar.
 * Técnico: ainda não (o servidor recusa). A equipe de cada colaborador vem da aba Técnicos (pelo nome).
 * ################################################################ */
const PREMIO_PASTA_PADRAO = '1mso6PCbC8Fu3z9Y7UWbLkgt6X8dWfTv3';
const PREMIO_NIVEIS = ['PRATA', 'OURO', 'PLATINA', 'DIAMANTE'];
const PREMIO_VALOR_PONTO_INST = 3;            // concessão proporcional da Instalação (R$ por ponto válido), regra da planilha

function premioPastaId(ss) {
  let v = '';
  try {
    const sh = ss.getSheetByName(ABA_CFG);
    if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(r => { if (chave(r[0]) === 'pasta premiacao') v = String(r[1] || '').trim(); });
  } catch (e) {}
  const m = v.match(/folders\/([\w-]{10,})/) || v.match(/^([\w-]{10,})$/);
  return m ? m[1] : PREMIO_PASTA_PADRAO;
}
function premioArquivo(ss) {
  const pasta = DriveApp.getFolderById(premioPastaId(ss));
  const it = pasta.getFiles(); let melhor = null;
  while (it.hasNext()) {
    const f = it.next(), n = nomeKey(f.getName()), mt = String(f.getMimeType() || '');
    if (n.indexOf('PREMIO') < 0 && n.indexOf('PREMIACAO') < 0) continue;
    if (!(/\.XLSX$/.test(n) || /spreadsheetml|google-apps\.spreadsheet/.test(mt))) continue;
    if (!melhor || f.getLastUpdated().getTime() > melhor.getLastUpdated().getTime()) melhor = f;
  }
  return melhor;
}
// .xlsx -> { nomeDaAba: [[...linhas]] } sem serviço avançado: o xlsx é um zip de XML (planilhas, textos compartilhados)
function xlsxEntidades(s) {
  return String(s).replace(/&(#x?[0-9a-fA-F]+|amp|lt|gt|quot|apos);/g, (m, e) => e === 'amp' ? '&' : e === 'lt' ? '<' : e === 'gt' ? '>' : e === 'quot' ? '"' : e === 'apos' ? "'"
    : String.fromCharCode(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)));
}
function xlsxTexto(xml) { const out = []; String(xml).replace(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g, (m, t) => { out.push(xlsxEntidades(t)); return m; }); return out.join(''); }
function xlsxColuna(ref) { const l = String(ref).replace(/[^A-Z]/g, ''); let n = 0; for (let i = 0; i < l.length; i++) n = n * 26 + (l.charCodeAt(i) - 64); return n - 1; }
function xlsxAbas(blob) {
  const z = blob.copyBlob(); z.setContentType('application/zip');
  const arq = {}; Utilities.unzip(z).forEach(b => { arq[String(b.getName()).replace(/^\/+/, '')] = b; });
  const ler = n => arq[n] ? arq[n].getDataAsString('UTF-8') : '';
  const sst = []; ler('xl/sharedStrings.xml').replace(/<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>/g, (m, si) => { sst.push(xlsxTexto(si)); return m; });
  const rels = {}; ler('xl/_rels/workbook.xml.rels').replace(/<Relationship\b[^>]*>/g, m => {
    const id = (m.match(/\bId="([^"]+)"/) || [])[1], t = (m.match(/\bTarget="([^"]+)"/) || [])[1];
    if (id && t) rels[id] = t.charAt(0) === '/' ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '');
    return m;
  });
  const abas = {};
  ler('xl/workbook.xml').replace(/<(?:\w+:)?sheet\b[^>]*>/g, m => {
    const nome = xlsxEntidades((m.match(/\bname="([^"]*)"/) || [])[1] || ''), rid = (m.match(/\br:id="([^"]+)"/) || m.match(/\bid="([^"]+)"/) || [])[1];
    const xml = ler(rels[rid] || ''); if (!xml) return m;
    const linhas = [];
    xml.replace(/<(?:\w+:)?row\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?row>/g, (mr, ra, corpo) => {
      const rn = +((ra.match(/\br="(\d+)"/) || [])[1] || (linhas.length + 1)) - 1, lin = [];
      corpo.replace(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g, (mc, ca, cc) => {
        const ref = (ca.match(/\br="([A-Z]+\d+)"/) || [])[1], t = (ca.match(/\bt="(\w+)"/) || [])[1] || 'n';
        const col = ref ? xlsxColuna(ref) : lin.length;
        const vx = cc ? ((cc.match(/<(?:\w+:)?v>([\s\S]*?)<\/(?:\w+:)?v>/) || [])[1]) : undefined;
        let val = '';
        if (t === 's') val = vx != null ? (sst[+vx] || '') : '';
        else if (t === 'inlineStr') val = cc ? xlsxTexto((cc.match(/<(?:\w+:)?is>([\s\S]*?)<\/(?:\w+:)?is>/) || [])[1] || '') : '';
        else if (t === 'str' || t === 'e') val = vx != null ? xlsxEntidades(vx) : '';
        else if (t === 'b') val = vx === '1';
        else val = vx != null && vx !== '' ? Number(vx) : '';
        lin[col] = val; return mc;
      });
      for (let i = 0; i < lin.length; i++) if (lin[i] === undefined) lin[i] = '';
      linhas[rn] = lin; return mr;
    });
    for (let i = 0; i < linhas.length; i++) if (!linhas[i]) linhas[i] = [];
    abas[nome] = linhas; return m;
  });
  return abas;
}
// número de célula: 618 · "R$ 618,00" · "1.234,5" · "1,94%" (vira 0,0194) · "-" / vazio = null
function premioNum(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  let s = String(v == null ? '' : v).trim(); if (!s || /^-+$/.test(s)) return null;
  const pct = /%$/.test(s); s = s.replace(/[^\d,.\-]/g, '');
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s); return s && isFinite(n) ? (pct ? n / 100 : n) : null;
}
function premioAba(abas, testes) {
  const nomes = Object.keys(abas);
  for (let i = 0; i < testes.length; i++) { const k = nomes.find(n => testes[i](nomeKey(n))); if (k) return abas[k]; }
  return null;
}
function premioLerMetas(v) {
  const metas = [];
  if (!v) return metas;
  let hi = -1;
  for (let i = 0; i < v.length && hi < 0; i++) { const l = (v[i] || []).map(x => nomeKey(x)).join('|'); if (l.indexOf('PREMIA') >= 0 || (l.indexOf('VALOR') >= 0 && l.indexOf('META') >= 0)) hi = i; }
  if (hi < 0) return metas;
  const dias = {}; (v[hi] || []).forEach((c, j) => { const n = premioNum(c); if (n != null && n === Math.round(n) && n >= 1 && n <= 31) dias[n] = j; });
  for (let i = hi + 1; i < v.length; i++) {
    const r = v[i] || [], eq = nomeKey(r[0]), nv = nomeKey(r[1]);
    if (!eq || PREMIO_NIVEIS.indexOf(nv) < 0) continue;
    const pd = {}; Object.keys(dias).forEach(d => { const n = premioNum(r[dias[d]]); if (n != null) pd[d] = n; });
    metas.push({ equipe: eq, nivel: nv, valor: premioNum(r[2]) || 0, metaDia: premioNum(r[3]) || 0, ae: premioNum(r[4]) || 0, dias: pd });
  }
  return metas;
}
const PREMIO_COLS = [['indice', [], 0], ['nome', ['COLABORADOR :', 'COLABORADOR', 'COLABORADORES', 'NOME'], 1], ['equipe', ['EQUIPE'], 2],
  ['retDesc', ['RET. COM DESCONTO', 'RET COM DESCONTO'], 3], ['ind4', ['IND. 4% DO TOTAL', 'IND 4% DO TOTAL', 'IND. 4%'], 4], ['ret', ['RET.', 'RET', 'RETRABALHO'], 5],
  ['retirada', ['RETIRADA'], 6], ['instalacao', ['INSTALACAO'], 7], ['manutencao', ['MANUTENCAO'], 8], ['at', ['AT.', 'AT'], 9], ['pv', ['P.V', 'P.V.', 'PV'], 10],
  ['da', ['D.A.', 'D.A', 'DA'], 11], ['atestado', ['ATESTADO'], 12], ['du', ['D.U', 'D.U.', 'DU'], 13], ['dc', ['D.C.', 'D.C', 'DC'], 14], ['med', ['MED.', 'MED', 'MEDIA'], 15],
  ['valor', ['VALOR'], 16], ['resultado', ['RESULTADO'], 17]];
function premioLerColabs(v) {
  const out = []; if (!v) return out;
  let hi = -1;
  for (let i = 0; i < v.length && hi < 0; i++) if ((v[i] || []).some(c => nomeKey(c).indexOf('COLABORADOR') >= 0)) hi = i;
  if (hi < 0) return out;
  const cab = (v[hi] || []).map(c => nomeKey(c)), ix = {};
  PREMIO_COLS.forEach(([k, nomes, fb]) => { let j = -1; for (let n = 0; n < nomes.length && j < 0; n++) j = cab.indexOf(nomes[n]); ix[k] = j >= 0 ? j : fb; });
  const IGN = ['COLABORADOR', 'TOTAL', 'AUXILIAR', 'EQUIPE INTERNA', 'FALTA', 'ATESTADO'];
  for (let i = hi + 1; i < v.length; i++) {
    const r = v[i] || [], nome = corrigeTexto(r[ix.nome]).replace(/\s+/g, ' ').trim(), nk = nomeKey(nome);
    if (!nome || IGN.some(w => nk.indexOf(w) >= 0)) continue;
    if (r[ix.indice] === '' || r[ix.indice] == null) continue;      // como no relatório: linha sem o índice não é colaborador
    const g = k => premioNum(r[ix[k]]);
    out.push({ nome: nome, equipe: corrigeTexto(r[ix.equipe]).trim().toUpperCase(), indice: g('indice'), retDesc: g('retDesc'), ind4: g('ind4'), ret: g('ret'),
      retirada: g('retirada'), instalacao: g('instalacao'), manutencao: g('manutencao'), at: g('at'), pv: g('pv'), da: g('da'), atestado: g('atestado'),
      du: g('du'), dc: g('dc'), med: g('med'), valor: g('valor'), resultadoTx: corrigeTexto(r[ix.resultado]).trim() });
  }
  return out;
}
// conta pela Tabela de Metas (só para o detalhamento; o valor oficial é o da planilha)
function premioCalc(c, metas) {
  const eq = nomeKey(c.equipe), dias = Math.round(c.dc || 0), pf = c.pv || 0;
  const me = metas.filter(m => m.equipe === eq);
  if (!me.length) return { semMeta: true };
  if (dias < 11) return { poucosDias: true, dias: dias };
  const lv = PREMIO_NIVEIS.map(n => me.find(m => m.nivel === n)).filter(Boolean).map(m => ({ m: m, meta: m.dias[dias] || 0 })).filter(x => x.meta > 0);
  let at = null; lv.forEach(x => { if (pf >= x.meta) at = x; });          // o maior nível alcançado (as metas crescem de Prata a Diamante)
  const prox = lv.find(x => x.meta > pf) || null;
  const r = { dias: dias };
  if (at) {
    const extras = Math.max(0, pf - at.meta);
    Object.assign(r, { nivel: at.m.nivel, meta: at.meta, extras: extras, valorBase: at.m.valor, ae: at.m.ae, valorExtras: extras * at.m.ae, total: at.m.valor + extras * at.m.ae });
  }
  if (prox) r.prox = { nivel: prox.m.nivel, meta: prox.meta, faltou: Math.max(0, prox.meta - pf), valor: prox.m.valor };
  return r;
}
function premioClassificar(c, calc) {
  const k = nomeKey(c.resultadoTx);
  let res = k.indexOf('CONCESS') >= 0 ? 'concessao' : k.indexOf('NAO ATINGIDO') >= 0 ? 'nao' : k.indexOf('PREMIO') >= 0 ? 'premio' : '';
  if (!res) res = calc.semMeta ? 'sem' : (c.valor || 0) > 0 ? 'premio' : 'nao';
  let det = 'faltou';
  const desc = Math.max(0, (c.ret || 0) - (c.ind4 || 0)), validos = Math.max(0, (c.pv || 0) - desc);
  if (res === 'sem') det = 'sem';
  else if (calc.nivel && (res === 'premio' || res === 'concessao')) det = 'nivel';
  else if ((c.valor || 0) > 0 && nomeKey(c.equipe).indexOf('INSTALA') === 0 && Math.abs((c.valor || 0) - validos * PREMIO_VALOR_PONTO_INST) < 0.06) det = 'proporcional';
  else if ((c.valor || 0) > 0) det = 'controladoria';
  const diverge = det === 'nivel' && res === 'premio' && Math.abs((c.valor || 0) - calc.total) > 1;
  return { resultado: res, det: det, descontados: desc, validos: validos, diverge: diverge };
}
function premioMontar(f) {
  const mt = String(f.getMimeType() || '');
  let abas;
  if (/google-apps\.spreadsheet/.test(mt)) { abas = {}; SpreadsheetApp.openById(f.getId()).getSheets().forEach(s => { abas[s.getName()] = s.getDataRange().getValues(); }); }
  else abas = xlsxAbas(f.getBlob());
  const ctrl = premioAba(abas, [n => n.indexOf('CONTROLADORIA') >= 0, n => (n.indexOf('PREMI') >= 0 || n.indexOf('RELATORIO') >= 0) && n.indexOf('META') < 0]);
  const tab = premioAba(abas, [n => n.indexOf('META') >= 0]);
  if (!ctrl) return { ok: false, motivo: 'O arquivo ' + f.getName() + ' não tem a aba RELATORIO CONTROLADORIA. Abas: ' + Object.keys(abas).join(', ') + '.' };
  const metas = premioLerMetas(tab), colabs = premioLerColabs(ctrl);
  if (!colabs.length) return { ok: false, motivo: 'Nenhum colaborador encontrado na aba de controladoria do arquivo ' + f.getName() + '.' };
  colabs.forEach(c => { const calc = premioCalc(c, metas); c.calc = calc; Object.assign(c, premioClassificar(c, calc)); });
  return { ok: true, arquivo: f.getName(), atualizado: f.getLastUpdated().getTime(), semMetas: !metas.length,
    equipesMeta: metas.reduce((o, m) => { if (o.indexOf(m.equipe) < 0) o.push(m.equipe); return o; }, []), colabs: colabs };
}
function lerPremio(ss) {
  let f;
  try { f = premioArquivo(ss); } catch (e) { return { ok: false, motivo: 'Não consegui abrir a pasta da premiação no Drive (' + (e && e.message || e) + '). Confira se ela está compartilhada com a conta do Apps Script.' }; }
  if (!f) return { ok: false, motivo: 'Nenhum arquivo BASE_PREMIO (.xlsx ou planilha) na pasta PREMIAÇÃO do Drive.' };
  return viaCache('premio', CACHE_TTL_ARQ, f.getId() + '@' + f.getLastUpdated().getTime(), () => premioMontar(f));
}
// equipe (supervisor) de cada colaborador pela aba Técnicos: nome igual; senão 1º + último nome, se só um bater
function premioEquipes(ss) {
  const tecs = lerUsuarios(ss, ABA_TEC), porNome = {}, porPU = {};
  tecs.forEach(u => {
    const k = nomeKey(u.nome); if (!k) return;
    if (!porNome[k] || (u.ativo && !porNome[k].ativo)) porNome[k] = u;
    const t = k.split(' '); const pu = t[0] + ' ' + t[t.length - 1];
    (porPU[pu] = porPU[pu] || []).push(u);
  });
  return nome => {
    const k = nomeKey(nome); if (porNome[k]) return porNome[k];
    const t = k.split(' '), l = porPU[t[0] + ' ' + t[t.length - 1]];
    return l && l.length === 1 ? l[0] : null;
  };
}
function acaoPremio(p, a) {
  if (a.usr.papel === 'tecnico') return { ok: false, error: 'A Premiação ainda não está liberada para técnicos.' };
  const d = lerPremio(a.ss);
  if (!d || !d.ok) return { ok: false, error: (d && d.motivo) || 'A premiação não está disponível.' };
  const escopo = escopoProducao(a.usr, p, a.ss), achar = premioEquipes(a.ss);
  let semEquipe = 0;
  const itens = [];
  d.colabs.forEach(c => {
    const u = achar(c.nome), sup = u ? u.ref : '';
    if (!u) semEquipe++;
    if (escopo.set && !(sup && escopo.set[nomeKey(sup)])) return;     // supervisor / controlador: só a equipe; coordenador: as pedidas (ou todas)
    itens.push(Object.assign({}, c, { sup: sup, tecTipo: u ? u.tipo : '' }));
  });
  return { ok: true, arquivo: d.arquivo, atualizado: d.atualizado, semMetas: d.semMetas, itens: itens,
    semEquipe: a.usr.papel === 'coordenador' && !escopo.set ? semEquipe : 0,
    supervisores: a.usr.papel === 'coordenador' || supVeOutras(a.usr, p) ? listaSupervisores(a.ss) : supervisoresDoControlador(a.ss, a.usr) };
}
/** Rode no editor para conferir a leitura do arquivo da premiação (Executar › testarPremio; veja o Registro de execução). */
function testarPremio() {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), f = premioArquivo(ss);
  if (!f) { Logger.log('RESULTADO: FALHA — nenhum arquivo de premiação na pasta ' + premioPastaId(ss)); return; }
  const d = premioMontar(f);
  if (!d.ok) { Logger.log('RESULTADO: FALHA — ' + d.motivo); return; }
  const cont = {}; d.colabs.forEach(c => { cont[c.resultado] = (cont[c.resultado] || 0) + 1; });
  const div = d.colabs.filter(c => c.diverge).map(c => c.nome + ' (planilha ' + c.valor + ' × conta ' + c.calc.total + ')');
  Logger.log('Arquivo: ' + d.arquivo + ' · colaboradores: ' + d.colabs.length + ' · ' + JSON.stringify(cont) + ' · equipes com meta: ' + d.equipesMeta.join(', '));
  Logger.log('Exemplo: ' + JSON.stringify(d.colabs[0]));
  if (div.length) Logger.log('Valor diferente da conta (confira): ' + div.join('; '));
  Logger.log('RESULTADO: OK');
}

/* ################################################################
 * ### BancoHoras.gs (8.14) — página Saldo BH, só gestores por enquanto
 * Fonte: os relatórios "Resumo do Banco de Horas" (Fortes Ponto) da pasta "BH" do Drive (CURUJITO › BH), um arquivo por
 * empresa (GINFO, IFT, INFOLINK, TFE, TWE…). O arquivo de CPF da pasta é ignorado (não é lido).
 * Linha de cada colaborador: Código | Nome | Saldo anterior | Crédito período | Débito período | Diferença (C-D) |
 *   Crédito total | Débito total | Saldo atual — horas "HH:MM" com C (crédito) ou D (débito).
 * .xls (formato antigo do Excel): o Apps Script não lê; o servidor faz uma cópia convertida para planilha Google, lê e
 * manda a cópia para a lixeira (Drive avançado, se estiver ativo no projeto; senão a API do Drive pelo UrlFetch).
 * A leitura fica em cache até algum arquivo da pasta mudar. Outra pasta: aba Config, linha "Pasta banco de horas".
 * ################################################################ */
const CACHE_TTL_ARQ = 21600;   // 6 h: Premiação e Saldo BH (a chave leva a data de cada arquivo; trocou o arquivo, lê de novo)
const BH_PASTA_PADRAO = '1PKstNoHpji2va0iv5G6zyMbKs0o_ygbf';
const GSHEET_MIME = 'application/vnd.google-apps.spreadsheet';

function bhPastaId(ss) {
  let v = '';
  try {
    const sh = ss.getSheetByName(ABA_CFG);
    if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(r => { const k = chave(r[0]); if (k === 'pasta banco de horas' || k === 'pasta bh') v = String(r[1] || '').trim(); });
  } catch (e) {}
  const m = v.match(/folders\/([\w-]{10,})/) || v.match(/^([\w-]{10,})$/);
  return m ? m[1] : BH_PASTA_PADRAO;
}
function bhArquivos(ss) {
  const it = DriveApp.getFolderById(bhPastaId(ss)).getFiles(), l = [];
  while (it.hasNext()) {
    const f = it.next(), n = nomeKey(f.getName()), mt = String(f.getMimeType() || '');
    if (n.indexOf('CPF') >= 0) continue;                                   // lista de CPF: não é relatório de saldo (e não deve ser lida)
    if (!(/\.XLSX?$/.test(n) || /ms-excel|spreadsheetml|google-apps\.spreadsheet/.test(mt))) continue;
    l.push(f);
  }
  return l.sort((a, b) => a.getName().localeCompare(b.getName()));
}
// .xls -> cópia temporária como planilha Google (lida e enviada para a lixeira)
function bhConverterXls(f) {
  let id = '';
  const nome = 'tmp-curujito-bh-' + f.getName();
  if (typeof Drive !== 'undefined' && Drive && Drive.Files && Drive.Files.copy) {
    const c = Drive.Files.copy({ name: nome, title: nome, mimeType: GSHEET_MIME }, f.getId(), { supportsAllDrives: true });
    id = c && c.id;
  } else {
    const r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + f.getId() + '/copy?supportsAllDrives=true&fields=id', {
      method: 'post', contentType: 'application/json', payload: JSON.stringify({ name: nome, mimeType: GSHEET_MIME }),
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw new Error('o Drive não converteu ' + f.getName() + ' (HTTP ' + r.getResponseCode() + '): ' + String(r.getContentText()).slice(0, 160));
    id = JSON.parse(r.getContentText()).id;
  }
  if (!id) throw new Error('o Drive não converteu ' + f.getName());
  try {
    const out = [];
    SpreadsheetApp.openById(id).getSheets().forEach(s => { const v = s.getDataRange().getDisplayValues(); v.forEach(l => out.push(l)); });
    return out;
  } finally { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) {} }
}
function bhLinhas(f) {
  const mt = String(f.getMimeType() || ''), n = nomeKey(f.getName());
  if (/google-apps\.spreadsheet/.test(mt)) { const out = []; SpreadsheetApp.openById(f.getId()).getSheets().forEach(s => s.getDataRange().getDisplayValues().forEach(l => out.push(l))); return out; }
  if (/spreadsheetml/.test(mt) || /\.XLSX$/.test(n)) { const out = []; const ab = xlsxAbas(f.getBlob()); Object.keys(ab).forEach(k => ab[k].forEach(l => out.push(l.map(x => String(x == null ? '' : x))))); return out; }
  return bhConverterXls(f);
}
// "3028:39" -> minutos; "00:41C" crédito (+), "02:46D" débito (−); outra coisa -> null
function bhMin(s) {
  const m = String(s == null ? '' : s).trim().match(/^(-)?(\d{1,5}):(\d{2})\s*([CD])?$/i);
  if (!m) return null;
  const v = (+m[2]) * 60 + (+m[3]);
  return (m[1] || (m[4] && m[4].toUpperCase() === 'D')) ? -v : v;
}
function bhParse(linhas, arquivo) {
  const r = { arquivo: arquivo, empresa: '', periodo: '', gerado: '', itens: [] };
  linhas.forEach(l0 => {
    const l = (l0 || []).map(x => String(x == null ? '' : x).trim()), cel = l.filter(Boolean);
    if (!cel.length) return;
    const k0 = nomeKey(cel[0]);
    if (k0 === 'EMPRESA:' || k0 === 'EMPRESA') { if (cel[1]) r.empresa = cel[1]; return; }
    const per = cel.join(' ').match(/Per[ií]odo:\s*(\d{2}\/\d{2}\/\d{4}\s*a\s*\d{2}\/\d{2}\/\d{4})/i); if (per) { r.periodo = per[1].replace(/\s+/g, ' '); return; }
    const ger = cel.join(' ').match(/(\d{1,2} de [a-zç]+ de \d{4}).*?(\d{2}:\d{2}):\d{2}.*Fim/i); if (ger) { r.gerado = ger[1] + ' às ' + ger[2]; return; }
    if (!/^\d{3,}$/.test(cel[0]) || cel.length < 3) return;           // linha de colaborador: começa pelo código
    const horas = cel.slice(2).filter(x => bhMin(x) != null);
    if (horas.length < 7) return;
    const h = horas.slice(-7).map(bhMin);
    r.itens.push({ codigo: cel[0], nome: corrigeTexto(cel[1]).replace(/\s+/g, ' ').trim(), saldoAnt: h[0], credPer: h[1], debPer: h[2], dif: h[3], credTot: h[4], debTot: h[5], saldo: h[6] });
  });
  if (!r.empresa) r.empresa = String(arquivo || '').replace(/\.[^.]+$/, '');
  r.empresa = r.empresa.replace(/\s+NOVO$/i, '').trim();
  return r;
}
function lerBh(ss) {
  let arqs;
  try { arqs = bhArquivos(ss); } catch (e) { return { ok: false, motivo: 'Não consegui abrir a pasta do banco de horas no Drive (' + (e && e.message || e) + ').' }; }
  if (!arqs.length) return { ok: false, motivo: 'Nenhum relatório de banco de horas (.xls, .xlsx ou planilha) na pasta BH do Drive.' };
  const carimbo = arqs.map(f => f.getId().slice(-6) + f.getLastUpdated().getTime()).join('.');
  const montar = () => {
    const empresas = [], erros = [];
    arqs.forEach(f => {
      try { const e = bhParse(bhLinhas(f), f.getName()); e.atualizado = f.getLastUpdated().getTime(); empresas.push(e); bhEmpMemo(f.getId(), e.empresa); }
      catch (e) { erros.push(f.getName() + ': ' + (e && e.message || e)); }
    });
    if (!empresas.length) return { ok: false, motivo: 'Não consegui ler os relatórios do banco de horas. ' + erros.join(' · ') };
    return { ok: true, empresas: empresas, erros: erros };
  };
  // a conversão dos .xls leva alguns segundos: um pedido por vez monta; os outros esperam e pegam do cache
  let lock = null;
  try { lock = LockService.getScriptLock(); lock.waitLock(45000); } catch (e) { lock = null; }
  try { return viaCache('bh', CACHE_TTL_ARQ, carimbo, montar); }
  finally { try { if (lock) lock.releaseLock(); } catch (e) {} }
}
function acaoBh(p, a) {
  if (a.usr.papel === 'tecnico') return { ok: false, error: 'O Saldo BH ainda não está liberado para técnicos.' };
  const d = lerBh(a.ss);
  if (!d || !d.ok) return { ok: false, error: (d && d.motivo) || 'O banco de horas não está disponível.' };
  const escopo = escopoProducao(a.usr, p, a.ss), achar = premioEquipes(a.ss);
  const itens = [], vistos = {};
  let semEquipe = 0;
  d.empresas.forEach(e => e.itens.forEach(c => {
    const u = achar(c.nome), sup = u ? u.ref : '';
    if (!u) semEquipe++;
    if (escopo.set && !(sup && escopo.set[nomeKey(sup)])) return;
    if (u) vistos[nomeKey(u.nome)] = 1;
    itens.push(Object.assign({ empresa: e.empresa, sup: sup, ativo: u ? u.ativo : null }, c));
  }));
  // técnicos ativos da equipe que não aparecem em nenhum relatório
  const semRegistro = [];
  lerUsuarios(a.ss, ABA_TEC).forEach(u => {
    if (!u.ativo || vistos[nomeKey(u.nome)]) return;
    if (escopo.set && !escopo.set[nomeKey(u.ref)]) return;
    semRegistro.push(u.nome);
  });
  return { ok: true, empresas: d.empresas.map(e => ({ empresa: e.empresa, arquivo: e.arquivo, periodo: e.periodo, gerado: e.gerado, atualizado: e.atualizado, n: e.itens.length })),
    erros: d.erros || [], itens: itens, semRegistro: semRegistro, semEquipe: a.usr.papel === 'coordenador' && !escopo.set ? semEquipe : 0 };
}
/** Rode no editor para conferir a leitura dos relatórios do banco de horas (Executar › testarBh; veja o Registro de execução). */
function testarBh() {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), arqs = bhArquivos(ss);
  if (!arqs.length) { Logger.log('RESULTADO: FALHA — nenhum relatório na pasta ' + bhPastaId(ss)); return; }
  let falhou = false;
  arqs.forEach(f => {
    try {
      const e = bhParse(bhLinhas(f), f.getName());
      const tot = e.itens.reduce((s, c) => s + (c.saldo || 0), 0);
      Logger.log(f.getName() + ': empresa ' + e.empresa + ' · período ' + e.periodo + ' · ' + e.itens.length + ' colaboradores · saldo somado ' + tot + ' min' + (e.itens[0] ? ' · ex.: ' + JSON.stringify(e.itens[0]) : ''));
      if (!e.itens.length) falhou = true;
    } catch (err) { falhou = true; Logger.log(f.getName() + ': ERRO ' + (err && err.message || err)); }
  });
  if (!falhou) { const d = lerBh(ss); Logger.log('Leitura guardada para o app: ' + (d && d.ok ? 'sim' : 'não (' + (d && d.motivo) + ')')); }
  Logger.log('RESULTADO: ' + (falhou ? 'FALHA' : 'OK'));
}
/** 8.14: rode no editor (Executar › autorizarAcessos) para conceder de uma vez todos os acessos que o projeto usa
 *  (Drive completo: ler as pastas PREMIAÇÃO e BH e converter os .xls; serviços externos; planilha; e-mail; gatilhos). */
function autorizarAcessos() {
  try { ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL); } catch (e) { throw e; }
  Logger.log('RESULTADO: OK — todos os acessos estão autorizados');
}


/* ################################################################
 * ### Importar.gs (8.19)
 * ################################################################ */
/* ---------- IMPORTAR BASES PELO APP (gestores: supervisor, coordenador, controlador) ----------
 * O app lê o arquivo exportado (Elleven / sistema interno) no próprio aparelho e manda as linhas em partes.
 * Encerradas de hoje -> aba "BASE CONCL VOALLE" · Abertas -> aba "BASE RELATORIO", na planilha das bases
 * (padrão ROTERIZAÇÃO GESTAO OS; a aba Config pode trocar em "Planilha das bases" = ID ou link).
 * Como na rotina manual: limpa TODO o conteúdo da aba, grava o arquivo inteiro (com o cabeçalho) e marca a hora
 * em CAIXAS TECNICOS (Z12 = abertos, Z13 = encerrados). As abas Encerramentos_Hoje e Base_Abertos leem por IMPORTRANGE.
 * Os valores vão como texto, igual a colar: a planilha reconhece números e datas sozinha.
 * Banco de horas: o relatório (.xls/.xlsx do Fortes Ponto) vai para a pasta BH do Drive; o arquivo anterior da MESMA
 * empresa vai para a lixeira do Drive (dá para recuperar por 30 dias). Toda importação fica na aba Auditoria. */
const IMP_PLANILHA_PADRAO = '1NYpUvdrBojR_pQBHRP_O8TbAJRot2M6gFfpSsL2rPsM';
const IMP_ABA_HORA = 'CAIXAS TECNICOS';
const IMP_BASES = {
  encerradas: { aba: 'BASE CONCL VOALLE', hora: 'Z13', nome: 'Encerradas de hoje', chaves: ['codigo', 'status', 'atendente', 'dt conclusao', 'tipo solicitacao'] },
  abertas: { aba: 'BASE RELATORIO', hora: 'Z12', nome: 'Abertas', chaves: ['protocolo novo', 'status solicitacao', 'responsavel', 'data prazo'] },
  // 8.22: a aba Encerramentos fica na planilha do próprio painel; o mês inteiro é trocado pelo arquivo
  mes: { aba: ABA_BASE, painel: true, nome: 'Encerramentos do mês', chaves: ['codigo', 'status', 'atendente', 'dt conclusao', 'tipo solicitacao', 'reabertura'] }
};
// período coberto pela aba (menor e maior DT conclusão), para o app avisar se o arquivo novo cobre menos dias
function impPeriodo(sh) {
  try {
    const n = sh.getLastRow() - 1; if (n < 1) return null;
    const c = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(impCab).indexOf('dt conclusao'); if (c < 0) return null;
    let de = '', ate = '';
    sh.getRange(2, c + 1, n, 1).getValues().forEach(r => { const d = r[0] ? lerData(r[0]) : null; if (!d || isNaN(d)) return; const k = isoDia(dia(d)); if (!de || k < de) de = k; if (k > ate) ate = k; });
    return de ? { de: de, ate: ate } : null;
  } catch (e) { return null; }
}
const impHoraMes = () => { try { return Number(PropertiesService.getScriptProperties().getProperty('impHoraMes')) || ''; } catch (e) { return ''; } };
const IMP_MAX_LINHAS = 60000;
const impCab = x => semAcentoGs(corrigeTexto(String(x == null ? '' : x))).toLowerCase().replace(/[_\s]+/g, ' ').trim();
function impPlanilhaId(ss) {
  try {
    const sh = ss.getSheetByName(ABA_CFG);
    if (sh && sh.getLastRow() > 1) {
      const v = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().find(r => chave(r[0]) === 'planilha das bases');
      const m = v && String(v[1] || '').match(/[-\w]{25,}/);
      if (m) return m[0];
    }
  } catch (e) {}
  return IMP_PLANILHA_PADRAO;
}
function impHora(ssB, cel) {
  try { const sh = ssB.getSheetByName(IMP_ABA_HORA); if (!sh) return ''; const v = sh.getRange(cel).getValue(); return v instanceof Date ? v.getTime() : ''; } catch (e) { return ''; }
}
function bhEmpMemo(id, empresa) {
  try {
    const pr = PropertiesService.getScriptProperties(), m = JSON.parse(pr.getProperty('bhEmp') || '{}');
    if (m[id] === empresa) return;
    m[id] = empresa; pr.setProperty('bhEmp', JSON.stringify(m));
  } catch (e) {}
}
function bhEmpMapa() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('bhEmp') || '{}'); } catch (e) { return {}; } }
function impInfo(a) {
  const out = { ok: true, bases: {}, bh: [] };
  let ssB = null;
  try { ssB = SpreadsheetApp.openById(impPlanilhaId(a.ss)); out.planilha = ssB.getName(); }
  catch (e) { out.erroPlanilha = 'Não consegui abrir a planilha das bases (' + (e && e.message || e) + ').'; }
  Object.keys(IMP_BASES).forEach(k => {
    const b = IMP_BASES[k], r = { nome: b.nome, aba: b.aba };
    const livro = b.painel ? a.ss : ssB;
    if (livro) {
      const sh = livro.getSheetByName(b.aba);
      if (!sh) r.erro = 'A aba ' + b.aba + ' não existe na planilha ' + (b.painel ? 'do painel.' : 'das bases.');
      else { r.linhas = Math.max(0, sh.getLastRow() - 1); r.hora = b.painel ? impHoraMes() : impHora(ssB, b.hora); if (b.painel) r.periodo = impPeriodo(sh); }
    }
    out.bases[k] = r;
  });
  try {
    const mp = bhEmpMapa();
    out.bh = bhArquivos(a.ss).map(f => ({ nome: f.getName(), empresa: mp[f.getId()] || '', hora: f.getLastUpdated().getTime() }));
  } catch (e) { out.erroBh = 'Não consegui abrir a pasta do banco de horas (' + (e && e.message || e) + ').'; }
  return out;
}
// valida o cabeçalho do arquivo: as colunas-chave precisam existir e a ordem tem de bater com a da aba (as fórmulas usam a posição)
function impValidar(b, cab, sh) {
  const novo = cab.map(impCab);
  const faltam = b.chaves.filter(c => novo.indexOf(c) < 0);
  if (faltam.length) return 'Este arquivo não parece ser a base de ' + b.nome.toLowerCase() + ': faltam as colunas ' + faltam.join(', ') + '. Confira se escolheu o relatório certo.';
  if (sh.getLastRow() >= 1 && sh.getLastColumn() >= 1) {
    const atual = sh.getRange(1, 1, 1, Math.min(sh.getLastColumn(), 300)).getValues()[0].map(impCab);
    let fim = atual.length; while (fim > 0 && !atual[fim - 1]) fim--;
    const fora = [];
    for (let i = 0; i < Math.min(fim, novo.length); i++) if (atual[i] && novo[i] !== atual[i]) fora.push((i + 1) + 'ª coluna: era "' + atual[i] + '", veio "' + (novo[i] || '(vazia)') + '"');
    if (fora.length) return 'As colunas do arquivo não estão na mesma ordem da aba ' + b.aba + ' (' + fora.slice(0, 3).join(' · ') + (fora.length > 3 ? ' · e mais ' + (fora.length - 3) : '') + '). Exporte o relatório no modelo de sempre.';
  }
  return '';
}
// 8.22: texto que começa com "=" entra como texto (não vira fórmula); célula do Sheets aceita até 50 mil letras
const impTexto = s => { const t = s.length > 49900 ? s.slice(0, 49900) + '…' : s; return t[0] === '=' ? "'" + t : t; };
function impGravar(sh, linha0, linhas, nCol) {
  if (!linhas.length) return;
  const v = linhas.map(l => { const r = new Array(nCol); for (let i = 0; i < nCol; i++) { const x = l[i]; r[i] = x == null ? '' : typeof x === 'number' ? x : impTexto(String(x)); } return r; });
  if (sh.getMaxColumns() < nCol) sh.insertColumnsAfter(sh.getMaxColumns(), nCol - sh.getMaxColumns());
  if (sh.getMaxRows() < linha0 + v.length - 1) sh.insertRowsAfter(sh.getMaxRows(), linha0 + v.length - 1 - sh.getMaxRows());
  sh.getRange(linha0, 1, v.length, nCol).setValues(v);
}
// 8.21: aba temporária da importação: uma linha do arquivo por célula, em JSON (o valor volta exatamente como veio, sem o Sheets converter nada)
// 8.22: linha comprida (descrição e checklist grandes) ocupa mais de uma célula; os pedaços seguintes começam com "|" para o Sheets não converter
const impAbaTmp = base => 'IMPORTANDO_' + String(base).toUpperCase();
const IMP_CEL = 45000;
function impGuardar(tmp, linha0, linhas) {
  if (!linhas.length) return;
  let w = 1;
  const v = linhas.map(l => {
    const s = JSON.stringify(l), r = [s.slice(0, IMP_CEL)];
    for (let i = IMP_CEL; i < s.length; i += IMP_CEL) r.push('|' + s.slice(i, i + IMP_CEL));
    w = Math.max(w, r.length); return r;
  });
  v.forEach(r => { while (r.length < w) r.push(''); });
  if (tmp.getMaxRows() < linha0 + v.length - 1) tmp.insertRowsAfter(tmp.getMaxRows(), linha0 + v.length - 1 - tmp.getMaxRows());
  if (tmp.getMaxColumns() < w) tmp.insertColumnsAfter(tmp.getMaxColumns(), w - tmp.getMaxColumns());
  tmp.getRange(linha0, 1, v.length, w).setValues(v);
}
const impReler = (tmp, n) => tmp.getRange(1, 1, n, Math.max(1, tmp.getLastColumn())).getValues().map(r => JSON.parse(r.map((x, i) => i ? String(x).slice(1) : String(x)).join('')));
// 8.21: grava por cima do que está na aba e só depois apaga a sobra (a aba nunca fica vazia)
const IMP_BLOCO = 5000;
function impTrocar(sh, tudo, nCol) {
  const linAntes = sh.getLastRow(), colAntes = sh.getLastColumn();
  for (let i = 0; i < tudo.length; i += IMP_BLOCO) impGravar(sh, 1 + i, tudo.slice(i, i + IMP_BLOCO), nCol);
  if (linAntes > tudo.length) sh.getRange(tudo.length + 1, 1, linAntes - tudo.length, Math.max(colAntes, nCol)).clearContent();
  if (colAntes > nCol) sh.getRange(1, nCol + 1, tudo.length, colAntes - nCol).clearContent();
  SpreadsheetApp.flush();
}
function acaoImportar(p, a) {
  if (a.usr.papel === 'tecnico') return { ok: false, error: 'Só gestores importam as bases.' };
  const modo = String(p.modo || 'info');
  if (modo === 'info') return impInfo(a);
  if (modo === 'bh') return impBh(p, a);
  const b = IMP_BASES[String(p.base || '')]; if (!b) return { ok: false, error: 'Base desconhecida.' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, error: 'Outra importação está em andamento. Tente de novo em instantes.' };
  try {
    const ssB = b.painel ? a.ss : SpreadsheetApp.openById(impPlanilhaId(a.ss)), sh = ssB.getSheetByName(b.aba);
    if (!sh) return { ok: false, error: 'A aba ' + b.aba + ' não existe na planilha ' + (b.painel ? 'do painel.' : 'das bases.') };
    const cache = CacheService.getScriptCache(), ck = 'imp:' + p.base;
    const linhas = Array.isArray(p.linhas) ? p.linhas : [];
    if (modo === 'inicio') {
      const cab = Array.isArray(p.cab) ? p.cab : [], total = parseInt(p.total, 10) || 0;
      if (!cab.length) return { ok: false, error: 'O arquivo está sem cabeçalho.' };
      if (total < 1) return { ok: false, error: 'O arquivo não tem nenhuma linha de dados.' };
      if (total > IMP_MAX_LINHAS) return { ok: false, error: 'Arquivo grande demais (' + total + ' linhas).' };
      const erro = impValidar(b, cab, sh); if (erro) return { ok: false, error: erro };
      // 8.21: as partes ficam numa aba temporária escondida; a aba de verdade só muda no fim, com o arquivo completo
      const job = { id: Utilities.getUuid().slice(0, 8), quem: a.usr.nome, total: total, nCol: cab.length, gravadas: 0 };
      cache.remove(ck);                                                       // uma importação anterior desta base que ficou pela metade deixa de valer
      const tmp = ssB.getSheetByName(impAbaTmp(p.base)) || ssB.insertSheet(impAbaTmp(p.base));
      try { tmp.hideSheet(); } catch (e) {}
      tmp.clearContents();
      impGuardar(tmp, 1, [cab]);
      impGuardar(tmp, 2, linhas); job.gravadas = linhas.length;
      SpreadsheetApp.flush();
      cache.put(ck, JSON.stringify(job), 1800);
      return { ok: true, job: job.id, gravadas: job.gravadas, total: total };
    }
    if (modo === 'fim') {                                                     // a resposta se perdeu na rede e o app repetiu o pedido: devolve o mesmo resultado
      const feito = JSON.parse(cache.get(ck + ':ok') || 'null');
      if (feito && feito.job === String(p.job || '')) return feito.resp;
    }
    const job = JSON.parse(cache.get(ck) || 'null');
    if (!job || job.id !== String(p.job || '')) return { ok: false, error: 'A importação foi interrompida. A base anterior continua valendo. Escolha o arquivo de novo.' };
    const tmp = ssB.getSheetByName(impAbaTmp(p.base));
    if (!tmp) return { ok: false, error: 'A importação foi interrompida. A base anterior continua valendo. Escolha o arquivo de novo.' };
    if (modo === 'parte') {
      const desde = parseInt(p.desde, 10);
      if (linhas.length && desde + linhas.length === job.gravadas) return { ok: true, gravadas: job.gravadas, total: job.total };   // parte repetida: já está guardada
      if (desde !== job.gravadas) return { ok: false, error: 'Parte fora de ordem. A base anterior continua valendo. Escolha o arquivo de novo.' };
      impGuardar(tmp, 2 + desde, linhas); job.gravadas += linhas.length;
      SpreadsheetApp.flush();
      cache.put(ck, JSON.stringify(job), 1800);
      return { ok: true, gravadas: job.gravadas, total: job.total };
    }
    if (modo === 'fim') {
      const guardadas = Math.max(0, tmp.getLastRow() - 1);
      if (job.gravadas !== job.total || guardadas !== job.total) return { ok: false, error: 'Faltaram linhas (' + Math.min(job.gravadas, guardadas) + ' de ' + job.total + '). A base anterior continua valendo. Importe de novo.' };
      const tudo = impReler(tmp, job.total + 1);   // lê e confere tudo antes de mexer na aba
      try { impTrocar(sh, tudo, job.nCol); }
      catch (e1) {
        try { impTrocar(sh, tudo, job.nCol); }                                // falha passageira do Google: tenta mais uma vez
        catch (e2) {
          registrarErro('importar', 'Troca da aba ' + b.aba + ': ' + (e2 && e2.message || e2), a.usr.nome);
          return { ok: false, error: 'O Google falhou bem na hora de gravar a aba ' + b.aba + ', e ela pode estar incompleta. Importe de novo agora.' };
        }
      }
      const agora = new Date(), resp = { ok: true, linhas: Math.max(0, sh.getLastRow() - 1), hora: agora.getTime() };
      if (b.painel) {                                                         // Sincronismo!C2 é fórmula (maior DT conclusão): não mexe nela; limpa o cache para o painel reler a aba já
        try { PropertiesService.getScriptProperties().setProperty('impHoraMes', String(agora.getTime())); } catch (e) {}
        limparCache();
      } else try { const hs = ssB.getSheetByName(IMP_ABA_HORA); if (hs) hs.getRange(b.hora).setValue(agora); } catch (e) {}
      cache.put(ck + ':ok', JSON.stringify({ job: job.id, resp: resp }), 1800);
      cache.remove(ck);
      try { ssB.deleteSheet(tmp); } catch (e) {}
      auditar(a.ss, a.usr, 'Importou ' + b.nome.toLowerCase(), { nome: job.total + ' linhas', papel: b.aba });
      try { cacheFresco(); } catch (e) {}
      return resp;
    }
    return { ok: false, error: 'Modo desconhecido.' };
  } finally { lock.releaseLock(); }
}
// banco de horas: o arquivo vai para a pasta BH; o anterior da mesma empresa vai para a lixeira
function impBh(p, a) {
  const nome = String(p.nome || '').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 120);
  if (!/\.xlsx?$/i.test(nome)) return { ok: false, error: 'Envie o relatório em .xls ou .xlsx.' };
  if (nomeKey(nome).indexOf('CPF') >= 0) return { ok: false, error: 'Esse arquivo parece ser a lista de CPF, não o relatório de saldo.' };
  const b64 = String(p.b64 || ''); if (!b64 || b64.length > 14e6) return { ok: false, error: 'Arquivo vazio ou grande demais.' };
  const mime = /\.xlsx$/i.test(nome) ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/vnd.ms-excel';
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, error: 'Outra importação está em andamento. Tente de novo em instantes.' };
  try {
    const pasta = DriveApp.getFolderById(bhPastaId(a.ss));
    const f = pasta.createFile(Utilities.newBlob(Utilities.base64Decode(b64), mime, nome));
    let e;
    try { e = bhParse(bhLinhas(f), f.getName()); }
    catch (x) { f.setTrashed(true); return { ok: false, error: 'Não consegui ler o arquivo (' + (x && x.message || x) + ').' }; }
    if (!e.itens.length) { f.setTrashed(true); return { ok: false, error: 'Este arquivo não parece ser o Resumo do Banco de Horas (nenhum colaborador com saldo).' }; }
    bhEmpMemo(f.getId(), e.empresa);
    const mp = bhEmpMapa(), alvo = nomeKey(e.empresa), trocados = [];
    bhArquivos(a.ss).forEach(o => {
      if (o.getId() === f.getId()) return;
      let emp = mp[o.getId()];
      if (!emp) { try { emp = bhParse(bhLinhas(o), o.getName()).empresa; bhEmpMemo(o.getId(), emp); } catch (x) { return; } }
      if (nomeKey(emp) === alvo) { o.setTrashed(true); trocados.push(o.getName()); }
    });
    auditar(a.ss, a.usr, 'Importou banco de horas', { nome: e.empresa + ' (' + e.itens.length + ' colaboradores)', papel: nome });
    return { ok: true, empresa: e.empresa, periodo: e.periodo, colaboradores: e.itens.length, substituidos: trocados };
  } finally { lock.releaseLock(); }
}


/* ################################################################
 * ### Mensagens.gs
 * ################################################################ */
/* ============================================================
 * MENSAGENS (8.23): mensagens em massa para os técnicos pelo WhatsApp, com modelos prontos. Só gestores.
 * ------------------------------------------------------------
 * O servidor NÃO envia nada: entrega os técnicos do escopo (contato e números de hoje), guarda os modelos e registra
 * para quem o gestor marcou como enviada. O envio é feito no WhatsApp do próprio gestor, uma conversa por vez.
 * 8.24: o aviso no Curujito é a exceção: vai de uma vez para todos e aparece quando o técnico abre o app.
 * Abas criadas sozinhas: Mensagens_Modelos, Mensagens_Envios (sem texto e sem telefone), Mensagens_Avisos (com o texto do aviso),
 * Mensagens_Grupos e Mensagens_Lembretes.
 * ============================================================ */
const ABA_MSG_MOD = 'Mensagens_Modelos';
const ABA_MSG_ENV = 'Mensagens_Envios';
const MSG_CATS = ['Meta', 'Agenda', 'Aviso', 'Reconhecimento', 'Geral'];
const MSG_TEXTO_MAX = 1500, MSG_TIT_MAX = 50, MSG_MOD_MAX = 100, MSG_LOTE_MAX = 300, MSG_ENV_LER = 3000;
const MSG_MOD_CAB = ['ID', 'Título', 'Categoria', 'Texto', 'Para todos', 'Login', 'Criado por', 'Atualizado em'];
// Play antes / Play em: situação do técnico na Base_Abertos na hora do registro e quando apareceu em play depois (até 1 h)
const MSG_ENV_CAB = ['Data/hora', 'ID', 'Técnico', 'Supervisor', 'Mensagem', 'Quem', 'Papel', 'Lote', 'Canal', 'Play antes', 'Play em'];
const ABA_MSG_AV = 'Mensagens_Avisos';        // 8.24: um por técnico (aviso no app e confirmação "Estou ciente" do WhatsApp)
const MSG_AV_CAB = ['Data/hora', 'Lote', 'Técnico', 'Título', 'Texto', 'Quem', 'Login', 'Vale até', 'Canal', 'Ciente em', 'Retirado em'];
const ABA_MSG_GRP = 'Mensagens_Grupos', MSG_GRP_CAB = ['ID', 'Login', 'Nome', 'Técnicos', 'Atualizado em'];
const ABA_MSG_LEM = 'Mensagens_Lembretes', MSG_LEM_CAB = ['ID', 'Login', 'Nome', 'Hora', 'Dias', 'Modelo', 'Quem recebe', 'Canal', 'Ativo', 'Atualizado em'];
const MSG_GRP_MAX = 30, MSG_LEM_MAX = 20, MSG_AV_TXT_MAX = 4000, MSG_LISTA_MAX = 10, MSG_HIST_DIAS = 92, MSG_JANELA = 3600000;
const MSG_SEGS = ['todos', 'falta', 'zero', 'ocioso', 'atr', 'prio', 'meta', 'sem'];
const MSG_INICIAIS = [
  ['Falta pouco para a meta', 'Meta', '{saudacao}, Dr {nome}!\n\nVocê já concluiu *{concluidas}* OS hoje e faltam *{faltam}* para a meta. Vamos com tudo! 💪'],
  ['Iniciar o play', 'Agenda', '{saudacao}, Dr {nome}!\n\nVocê tem *{agenda}* OS na agenda e nenhuma em play agora. Consegue iniciar a próxima e me dar um retorno?'],
  ['OS em atraso', 'Agenda', '{saudacao}, Dr {nome}!\n\n⚠️ Você está com *{atrasadas}* OS em atraso. Priorize essas antes das demais e me avise se tiver algum impedimento.'],
  ['Parabéns pela meta', 'Reconhecimento', '{saudacao}, Dr {nome}!\n\nMeta batida: *{concluidas}* OS concluídas hoje. Parabéns pelo trabalho! 👏'],
  ['Encerrar as OS no sistema', 'Aviso', '{saudacao}, Dr {nome}!\n\nAntes de finalizar o dia, confira se todas as suas OS foram encerradas no sistema. Obrigado!'],
  ['Aviso geral', 'Geral', '{saudacao}, equipe!\n\n*Aviso:* '],
  // 8.24
  ['Atrasadas, com a lista', 'Agenda', '{saudacao}, Dr {nome}!\n\n⚠️ Estas OS estão em atraso. Priorize antes das demais:\n\n{lista_atrasadas}\n\nMe avise se tiver algum impedimento.'],
  ['Prioridades, com a lista', 'Agenda', '{saudacao}, Dr {nome}!\n\n⭐ Estas OS são prioridade hoje:\n\n{lista_prioridades}\n\nMe confirme quando iniciar.'],
  ['Mensagem de início do dia', 'Agenda', '{saudacao}, Dr {nome}!\n\nVocê tem *{agenda}* OS na agenda, *{atrasadas}* em atraso. Inicie o play ao chegar no primeiro cliente. Bom trabalho!']
];
const MSG_INI_VER = '2', MSG_INI_ANTES = 6;       // planilha criada na 8.23 tem os 6 primeiros: a 8.24 só acrescenta os novos
// tudo entra como texto (apóstrofo na frente): nada vira fórmula, data ou número na planilha
const msgTxt = v => "'" + String(v == null ? '' : v);
const msgLer = v => String(v == null ? '' : v).replace(/^'/, '');

function msgModAba(ss) {
  let sh = ss.getSheetByName(ABA_MSG_MOD);
  if (sh && msgIniOk()) return sh;
  const novos = MSG_INICIAIS.map((m, i) => ['mod-inicial-' + (i + 1), msgTxt(m[0]), m[1], msgTxt(m[2]), 'Sim', '', 'Curujito', new Date()]).slice(sh ? MSG_INI_ANTES : 0);
  if (!sh) sh = rotAba(ss, ABA_MSG_MOD, MSG_MOD_CAB);
  sh.getRange(sh.getLastRow() + 1, 1, novos.length, 8).setValues(novos);
  PropertiesService.getScriptProperties().setProperty('msgIni', MSG_INI_VER);
  return sh;
}
function msgIniOk() { return PropertiesService.getScriptProperties().getProperty('msgIni') === MSG_INI_VER; }
/** Quem pode editar/excluir: o dono, o coordenador e, nos modelos que vieram prontos (sem dono), qualquer gestor. */
function msgPodeEditar(usr, m) { return !m.dono || m.dono === chave(usr.login) || (m.todos && usr.papel === 'coordenador'); }
function msgModelos(a) {
  const eu = chave(a.usr.login);
  return rotLinhas(a.ss, ABA_MSG_MOD).map((r, i) => ({ linha: i + 2, id: String(r[0]), titulo: msgLer(r[1]), cat: String(r[2] || 'Geral'), texto: msgLer(r[3]), todos: nomeKey(r[4]) === 'SIM', dono: chave(msgLer(r[5])), por: msgLer(r[6]) }))
    .filter(m => m.id && m.titulo && (m.todos || m.dono === eu));
}
function msgModPublico(a) {
  return msgModelos(a).map(m => ({ id: m.id, titulo: m.titulo, cat: m.cat, texto: m.texto, todos: m.todos, por: m.por, pronto: !m.dono, ed: msgPodeEditar(a.usr, m) }));
}
/** envios de hoje por técnico: { nomeKey: { n, ms, tit, por } }; ids = envios já gravados (o app pode repetir o pedido) */
function msgEnvios(ss) {
  const sh = ss.getSheetByName(ABA_MSG_ENV), hj = isoDia(new Date()), mapa = {}, ids = {};
  if (!sh || sh.getLastRow() < 2) return { mapa: mapa, ids: ids };
  const ult = sh.getLastRow(), de = Math.max(2, ult - MSG_ENV_LER + 1);
  sh.getRange(de, 1, ult - de + 1, 7).getValues().forEach(r => {
    ids[String(r[1])] = 1;
    const d = new Date(r[0]); if (isNaN(d) || isoDia(d) !== hj) return;
    const k = nomeKey(msgLer(r[2])), x = mapa[k] || (mapa[k] = { n: 0, ms: 0 });
    x.n++; (x.tits || (x.tits = [])).push(msgLer(r[4])); if (d.getTime() >= x.ms) { x.ms = d.getTime(); x.tit = msgLer(r[4]); x.por = msgLer(r[5]); }
  });
  return { mapa: mapa, ids: ids };
}

/** acao=mensagens. Gestor: listar | salvar | excluir | registrar | aviso | avisoRetirar | historico | grupoSalvar | grupoExcluir |
 *  lembretes | lembreteSalvar | lembreteExcluir. Técnico: só meusAvisos e ciente (os dele). */
function acaoMensagens(p, a) {
  const modo = String(p.modo || 'listar');
  if (a.usr.papel === 'tecnico') {
    if (modo === 'meusAvisos') return msgMeusAvisos(p, a);
    if (modo === 'ciente') return msgCiente(p, a);
    return { ok: false, error: 'As mensagens são para supervisor, controlador e coordenador.' };
  }
  switch (modo) {
    case 'salvar': case 'excluir': return msgGravarModelo(p, a, modo);
    case 'registrar': return msgRegistrar(p, a);
    case 'aviso': return msgAviso(p, a);
    case 'avisoRetirar': return msgRetirar(p, a);
    case 'historico': return msgHistorico(p, a);
    case 'grupoSalvar': case 'grupoExcluir': return msgGrupo(p, a, modo);
    case 'lembretes': return { ok: true, lembretes: msgLembretes(a) };
    case 'lembreteSalvar': case 'lembreteExcluir': return msgLembrete(p, a, modo);
    case 'listar': break;
    default: return { ok: false, error: 'Ação desconhecida.' };
  }
  if (!a.ss.getSheetByName(ABA_MSG_MOD) || !msgIniOk()) {
    const lock = LockService.getScriptLock(); lock.waitLock(20000);
    try { msgModAba(a.ss); } finally { lock.releaseLock(); }
  }
  // mesmas regras da Produção de hoje (escopo, meta, agenda, escala)
  const m = montar({ periodo: 'hoje', sups: p.sups, outras: p.outras }, a), env = msgEnvios(a.ss).mapa;
  const entra = {}; lerUsuarios(a.ss, ABA_TEC).forEach(u => { if (u.ativo && u.login) entra[nomeKey(u.nome)] = 1; });
  const lista = l => l.sort((x, y) => (x.pz || 9e15) - (y.pz || 9e15)).slice(0, MSG_LISTA_MAX).map(x => ({ id: x.protocolo, cli: x.cliente, bai: x.bairro, cid: x.cidade, pz: x.pz }));
  return {
    ok: true, cats: MSG_CATS, modelos: msgModPublico(a), abertosOk: m.abertosOk, expediente: m.expediente, grupos: msgGrupos(a), lembretes: msgLembretes(a),
    tecnicos: m.tecnicos.map(t => {
      const os = (t.playItens || []).concat(t.agendaItens || []);
      return {
        nome: t.nome, sup: t.supervisor, tipo: t.tipo, tel: t.tel, log: entra[nomeKey(t.nome)], concl: t.concl, meta: t.metaRef, play: t.play, agenda: t.agenda,
        atr: (t.playAtr || 0) + (t.agendaAtr || 0), prio: t.prioPend || 0, remarc: t.remarc || 0, fora: t.escFora ? t.escSit : undefined, env: env[nomeKey(t.nome)],
        osAtr: lista(os.filter(x => x.atr)), osPrio: lista(os.filter(x => x.prio))
      };
    })
  };
}

function msgGravarModelo(p, a, modo) {
  const id = String(p.id || ''), tit = String(p.titulo || '').replace(/\s+/g, ' ').trim(), txt = String(p.texto || '').replace(/\r\n?/g, '\n').trim();
  if (modo === 'salvar') {
    if (!tit) return { ok: false, error: 'Dê um título para o modelo.' };
    if (!txt) return { ok: false, error: 'Escreva a mensagem do modelo.' };
    if (tit.length > MSG_TIT_MAX) return { ok: false, error: 'O título passa de ' + MSG_TIT_MAX + ' letras.' };
    if (txt.length > MSG_TEXTO_MAX) return { ok: false, error: 'A mensagem passa de ' + MSG_TEXTO_MAX + ' letras.' };
  }
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  let novo = id;
  try {
    const sh = msgModAba(a.ss), todos = msgModelos(a), m = id ? todos.find(x => x.id === id) : null;
    if (id && !m) return { ok: false, error: 'Esse modelo não existe mais. Atualize a tela.' };
    if (m && !msgPodeEditar(a.usr, m)) return { ok: false, error: 'Só quem criou (ou o coordenador) pode mudar este modelo.' };
    if (modo === 'excluir') {
      if (!m) return { ok: false, error: 'Modelo inválido.' };
      sh.deleteRow(m.linha);
    } else {
      if (!m && todos.length >= MSG_MOD_MAX) return { ok: false, error: 'Limite de ' + MSG_MOD_MAX + ' modelos. Exclua um para salvar outro.' };
      if (!m) novo = 'mod-' + Utilities.getUuid().slice(0, 12);
      const dono = m ? m.dono : chave(a.usr.login);
      const paraTodos = !dono || String(p.todos || '') === '1';          // modelo que já veio pronto (sem dono) é sempre de todos
      const linha = [novo, msgTxt(tit), MSG_CATS.indexOf(p.cat) >= 0 ? p.cat : 'Geral', msgTxt(txt), paraTodos ? 'Sim' : 'Não', msgTxt(dono), msgTxt(m ? m.por : a.usr.nome), new Date()];
      sh.getRange(m ? m.linha : sh.getLastRow() + 1, 1, 1, 8).setValues([linha]);
    }
  } finally { lock.releaseLock(); }
  return { ok: true, id: novo, modelos: msgModPublico(a) };
}

/** p.lote = JSON [{ id, tec, tit, ms }]. Repetir o mesmo lote não duplica. */
function msgRegistrar(p, a) {
  const lote = msgJson(p.lote).slice(0, MSG_LOTE_MAX);
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { return { ok: true, gravados: msgGravarEnvios(a, p, lote, 'WhatsApp') }; } finally { lock.releaseLock(); }
}
function msgJson(v) { try { const l = JSON.parse(String(v || '[]')); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
const msgIdLimpo = v => String(v || '').replace(/[^\w-]/g, '').slice(0, 40);
const msgLoteDoEnvio = id => String(id).replace(/^env-/, '').replace(/-\d+$/, '');
function msgEmPlay(ss) { const ab = lerAbertos(ss); return k => ab.ok ? !!(ab.mapa[k] && ab.mapa[k].play.length) : null; }
function msgEnvAba(ss) {
  const sh = rotAba(ss, ABA_MSG_ENV, MSG_ENV_CAB);
  if (sh.getLastColumn() < MSG_ENV_CAB.length) sh.getRange(1, 1, 1, MSG_ENV_CAB.length).setValues([MSG_ENV_CAB]);      // aba criada na 8.23
  return sh;
}
// chame com a trava ligada
function msgGravarEnvios(a, p, lote, canal) {
  const tecs = rotTecnicos(a, p), agora = Date.now(), sh = msgEnvAba(a.ss), ids = msgEnvios(a.ss).ids, play = msgEmPlay(a.ss), linhas = [];
  lote.forEach(x => {
    const id = msgIdLimpo(x && x.id), k = nomeKey(x && x.tec), t = tecs[k];
    if (!id || !t || ids['env-' + id]) return;
    ids['env-' + id] = 1;
    const ms = Number(x.ms), quando = ms > agora - 86400000 && ms <= agora ? ms : agora, pl = play(k);
    linhas.push([new Date(quando), 'env-' + id, msgTxt(t.nome), msgTxt(t.ref), msgTxt(String(x.tit || 'Mensagem avulsa').slice(0, MSG_TIT_MAX)), msgTxt(a.usr.nome), a.usr.papel, msgTxt(msgLoteDoEnvio(id)), canal, pl == null ? '' : pl ? 'Sim' : 'Não', '']);
  });
  if (linhas.length) sh.getRange(sh.getLastRow() + 1, 1, linhas.length, MSG_ENV_CAB.length).setValues(linhas);
  return linhas.length;
}
/** Marca quem não estava em play na hora da mensagem e apareceu em play até 1 h depois (roda no gatilho de 10 min e no histórico). */
function msgMedirPlay(ss) {
  const sh = ss.getSheetByName(ABA_MSG_ENV); if (!sh || sh.getLastRow() < 2 || sh.getLastColumn() < 11) return;
  const ult = sh.getLastRow(), de = Math.max(2, ult - 599), agora = Date.now(), v = sh.getRange(de, 1, ult - de + 1, 11).getValues();
  const falta = []; v.forEach((r, i) => { const ms = new Date(r[0]).getTime(); if (r[9] === 'Não' && !r[10] && agora - ms <= MSG_JANELA && agora >= ms) falta.push(i); });
  if (!falta.length) return;
  const play = msgEmPlay(ss); falta.forEach(i => { if (play(nomeKey(msgLer(v[i][2])))) sh.getRange(de + i, 11).setValue(new Date()); });
}

/* ---------- 8.24: avisos no app e confirmação ("Estou ciente") ---------- */
function msgAvisos(ss) {
  const sh = ss.getSheetByName(ABA_MSG_AV); if (!sh || sh.getLastRow() < 2) return [];
  const ult = sh.getLastRow(), de = Math.max(2, ult - MSG_ENV_LER + 1), ms = v => { const d = v ? new Date(v) : null; return d && !isNaN(d) ? d.getTime() : 0; };
  return sh.getRange(de, 1, ult - de + 1, MSG_AV_CAB.length).getValues().map((r, i) => ({ linha: de + i, ms: ms(r[0]), lote: msgLer(r[1]), k: nomeKey(msgLer(r[2])), tit: msgLer(r[3]), txt: msgLer(r[4]), quem: msgLer(r[5]), login: chave(msgLer(r[6])), ate: ms(r[7]), canal: String(r[8]), ciente: ms(r[9]), fora: ms(r[10]) }));
}
/** p.canal = app (aparece no Curujito de todos, na hora) | wa (só abre pelo link da mensagem). p.itens = JSON [{ tec, txt }] */
function msgAviso(p, a) {
  const lote = msgIdLimpo(p.lote), app = String(p.canal) !== 'wa', tit = String(p.titulo || 'Aviso').replace(/\s+/g, ' ').trim().slice(0, MSG_TIT_MAX) || 'Aviso';
  const itens = msgJson(p.itens).slice(0, MSG_LOTE_MAX), tecs = rotTecnicos(a, p), dias = Math.min(30, Math.max(1, Number(p.dias) || 7));
  if (lote.length < 8 || !itens.length) return { ok: false, error: 'Pedido inválido.' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const ja = msgAvisos(a.ss).filter(x => x.lote === lote);
    if (ja.length && ja[0].login !== chave(a.usr.login)) return { ok: false, error: 'Pedido inválido.' };
    const ag = new Date(), ate = new Date(ag.getFullYear(), ag.getMonth(), ag.getDate() + dias), linhas = [], env = [], fora = [], vistos = {};
    ja.forEach(x => { vistos[x.k] = 1; });
    itens.forEach((x, i) => {
      const k = nomeKey(x && x.tec), t = tecs[k], txt = String(x && x.txt || '').trim().slice(0, MSG_AV_TXT_MAX);
      if (!t || !t.login || !txt) { fora.push(String(x && x.tec || '')); return; }
      env.push({ id: lote + '-' + i, tec: t.nome, tit: tit });
      if (vistos[k]) return; vistos[k] = 1;
      linhas.push([ag, msgTxt(lote), msgTxt(t.nome), msgTxt(tit), msgTxt(txt), msgTxt(a.usr.nome), msgTxt(a.usr.login), ate, app ? 'app' : 'wa', '', '']);
    });
    if (linhas.length) { const sh = rotAba(a.ss, ABA_MSG_AV, MSG_AV_CAB); sh.getRange(sh.getLastRow() + 1, 1, linhas.length, MSG_AV_CAB.length).setValues(linhas); }
    if (app) msgGravarEnvios(a, p, env, 'Curujito');
    if (!env.length) return { ok: false, error: 'Nenhum dos técnicos marcados pode receber o aviso.' };
    return { ok: true, enviados: env.length, fora: fora };
  } finally { lock.releaseLock(); }
}
function msgMeusAvisos(p, a) {
  const k = nomeKey(a.usr.nome), ag = Date.now(), link = msgIdLimpo(p.lote);
  return { ok: true, avisos: msgAvisos(a.ss).filter(x => x.k === k && !x.fora && (x.lote === link || (x.canal === 'app' && !x.ciente && x.ate > ag)))
    .map(x => ({ lote: x.lote, tit: x.tit, txt: x.txt, quem: x.quem, ms: x.ms, ciente: x.ciente })) };
}
function msgCiente(p, a) {
  const k = nomeKey(a.usr.nome), lote = msgIdLimpo(p.lote), lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const x = msgAvisos(a.ss).find(y => y.k === k && y.lote === lote);
    if (!x) return { ok: false, error: 'Este aviso não está mais disponível.' };
    if (!x.ciente) a.ss.getSheetByName(ABA_MSG_AV).getRange(x.linha, 10).setValue(new Date());
  } finally { lock.releaseLock(); }
  return { ok: true };
}
function msgRetirar(p, a) {
  const lote = msgIdLimpo(p.lote), lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const l = msgAvisos(a.ss).filter(x => x.lote === lote);
    if (!l.length) return { ok: false, error: 'Aviso não encontrado.' };
    if (l[0].login !== chave(a.usr.login) && a.usr.papel !== 'coordenador') return { ok: false, error: 'Só quem enviou (ou o coordenador) pode retirar o aviso.' };
    const sh = a.ss.getSheetByName(ABA_MSG_AV); l.forEach(x => { if (!x.fora) sh.getRange(x.linha, 11).setValue(new Date()); });
  } finally { lock.releaseLock(); }
  return { ok: true };
}

/** Histórico por envio: quem recebeu, quem confirmou e o que aconteceu até 1 h depois. p.de / p.ate = aaaa-mm-dd */
function msgHistorico(p, a) {
  const data = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) : null, hj = dia(new Date());
  const ate = data(p.ate) || hj; let de = data(p.de) || hj;
  const lim = new Date(ate.getFullYear(), ate.getMonth(), ate.getDate() - MSG_HIST_DIAS + 1); if (de < lim) de = lim;
  const sh = a.ss.getSheetByName(ABA_MSG_ENV); if (!sh || sh.getLastRow() < 2) return { ok: true, lotes: [] };
  msgEnvAba(a.ss); try { msgMedirPlay(a.ss); } catch (e) {}
  const tecs = rotTecnicos(a, p), fim = new Date(ate.getFullYear(), ate.getMonth(), ate.getDate() + 1), agora = Date.now(), eu = chave(a.usr.login);
  const env = sh.getRange(2, 1, sh.getLastRow() - 1, MSG_ENV_CAB.length).getValues().filter(r => { const d = new Date(r[0]); return !isNaN(d) && d >= de && d < fim && tecs[nomeKey(msgLer(r[2]))]; });
  if (!env.length) return { ok: true, lotes: [] };
  const av = {}; msgAvisos(a.ss).forEach(x => { av[x.lote + '|' + x.k] = x; });
  // encerramentos com hora, por técnico (sem repetir a OS que está nas duas abas)
  const enc = {}, vis = {};
  lerAbaR(a.ss, ABA_HOJE).rows.concat(lerAbaR(a.ss, ABA_BASE).rows).forEach(x => {
    if (x.st !== 'ENCERRAMENTO' || !temHora(x.dt) || x.dt < de || (x.cod && vis[x.cod])) return;
    if (x.cod) vis[x.cod] = 1; const k = nomeKey(x.at); (enc[k] || (enc[k] = [])).push(x.dt.getTime());
  });
  const lotes = {};
  env.forEach(r => {
    const ms = new Date(r[0]).getTime(), k = nomeKey(msgLer(r[2])), lote = msgLer(r[7]) || msgLoteDoEnvio(r[1]), x = av[lote + '|' + k];
    const l = lotes[lote] || (lotes[lote] = { lote: lote, ms: ms, tit: msgLer(r[4]), quem: msgLer(r[5]), canal: String(r[8] || 'WhatsApp'), conf: 0, itens: [] });
    if (ms < l.ms) l.ms = ms;
    if (x) { l.conf = 1; if (x.fora) l.retirado = 1; if (x.canal === 'app' && (x.login === eu || a.usr.papel === 'coordenador')) l.pode = 1; }
    const h = enc[k];
    l.itens.push({ nome: tecs[k].nome, sup: tecs[k].ref, ms: ms, ciente: x ? x.ciente : 0, conf: x ? 1 : 0, enc: h ? h.filter(y => y > ms && y <= ms + MSG_JANELA).length : 0,
      play: r[9] === 'Sim' ? 'ja' : r[10] ? 'deu' : r[9] === 'Não' ? 'nao' : '', fim: agora - ms >= MSG_JANELA ? 1 : 0 });
  });
  return { ok: true, lotes: Object.keys(lotes).map(k => lotes[k]).sort((x, y) => y.ms - x.ms).slice(0, 200) };
}

/* ---------- 8.24: grupos salvos e lembretes (de cada gestor) ---------- */
function msgMeus(a, aba) { const eu = chave(a.usr.login); return rotLinhas(a.ss, aba).map((r, i) => ({ linha: i + 2, r: r })).filter(x => String(x.r[0]) && chave(msgLer(x.r[1])) === eu); }
function msgGrupos(a) { return msgMeus(a, ABA_MSG_GRP).map(x => ({ id: String(x.r[0]), nome: msgLer(x.r[2]), tecs: msgJson(msgLer(x.r[3])) })); }
function msgLembretes(a) {
  return msgMeus(a, ABA_MSG_LEM).map(x => ({ id: String(x.r[0]), nome: msgLer(x.r[2]), hora: msgLer(x.r[3]), dias: msgLer(x.r[4]).split(',').map(Number), modelo: String(x.r[5]), alvo: String(x.r[6]), canal: String(x.r[7]), ativo: String(x.r[8]) === 'Sim' }));
}
/** grava ou apaga uma linha do próprio gestor. linha(id) monta os valores. */
function msgGravarMeu(a, aba, cab, max, p, excluir, linha) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const l = msgMeus(a, aba), x = p.id ? l.find(y => String(y.r[0]) === String(p.id)) : null;
    if ((p.id || excluir) && !x) return 'Este item não existe mais. Atualize a tela.';
    if (excluir) { a.ss.getSheetByName(aba).deleteRow(x.linha); return ''; }
    if (!x && l.length >= max) return 'Limite de ' + max + '. Exclua um para salvar outro.';
    const sh = rotAba(a.ss, aba, cab); sh.getRange(x ? x.linha : sh.getLastRow() + 1, 1, 1, cab.length).setValues([linha(x ? String(x.r[0]) : 'm' + Utilities.getUuid().slice(0, 12))]);
    return '';
  } finally { lock.releaseLock(); }
}
function msgGrupo(p, a, modo) {
  const ex = modo === 'grupoExcluir', nome = String(p.nome || '').replace(/\s+/g, ' ').trim().slice(0, 40), tecs = msgJson(p.tecs).map(x => String(x).slice(0, 80)).slice(0, MSG_LOTE_MAX);
  if (!ex && (!nome || !tecs.length)) return { ok: false, error: !nome ? 'Dê um nome para o grupo.' : 'Marque os técnicos do grupo.' };
  const e = msgGravarMeu(a, ABA_MSG_GRP, MSG_GRP_CAB, MSG_GRP_MAX, p, ex, id => [id, msgTxt(a.usr.login), msgTxt(nome), msgTxt(JSON.stringify(tecs)), new Date()]);
  return e ? { ok: false, error: e } : { ok: true, grupos: msgGrupos(a) };
}
function msgLembrete(p, a, modo) {
  const ex = modo === 'lembreteExcluir', nome = String(p.nome || '').replace(/\s+/g, ' ').trim().slice(0, 50), dias = String(p.dias || '').split(',').filter(x => /^[0-6]$/.test(x));
  if (!ex) {
    if (!nome) return { ok: false, error: 'Dê um nome para o lembrete.' };
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(p.hora || ''))) return { ok: false, error: 'Escolha o horário.' };
    if (!dias.length) return { ok: false, error: 'Escolha pelo menos um dia.' };
    if (!msgModelos(a).some(m => m.id === p.modelo)) return { ok: false, error: 'Escolha o modelo da mensagem.' };
    if (MSG_SEGS.indexOf(p.alvo) < 0 && !msgGrupos(a).some(g => 'g:' + g.id === p.alvo)) return { ok: false, error: 'Escolha quem recebe.' };
  }
  const e = msgGravarMeu(a, ABA_MSG_LEM, MSG_LEM_CAB, MSG_LEM_MAX, p, ex, id => [id, msgTxt(a.usr.login), msgTxt(nome), msgTxt(p.hora), msgTxt(dias.join(',')), p.modelo, p.alvo, p.canal === 'app' ? 'app' : 'wa', String(p.ativo) === '0' ? 'Não' : 'Sim', new Date()]);
  return e ? { ok: false, error: e } : { ok: true, lembretes: msgLembretes(a) };
}
