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
    at: col('atendente_origem'), desc: col('descricao_abertura'), orig: col('protocolo_os_original'), eq: col('equipe_solicitacao')
  };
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
      cats: cats, at: txt(r, I.at), desc: desc, orig: txt(r, I.orig), eq: txt(r, I.eq)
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
  if (ch) resp.concluidosHojeItens = ch.itens;   // lista do diálogo "Concluídos hoje" (campo opcional)
  if (leve) resp.concluidosHojeDet = true;       // avisa o front que a lista está disponível sob demanda
  return resp;
}
