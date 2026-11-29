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

