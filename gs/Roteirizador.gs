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

function rotPermitido(a) { return a.usr.papel !== 'tecnico'; }
function rotNega() { return { ok: false, error: 'O Roteirizador é para supervisor, controlador e coordenador.' }; }

// técnicos ativos que o perfil alcança: { nomeKey: usuário }
function rotTecnicos(a, p) {
  const esc = escopoEquipes(a.usr, p.sups, a.ss), o = {};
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
  const tecnicos = Object.keys(tecs).map(k => {
    const u = tecs[k], e = escHoje ? escHoje[k] : null;
    return {
      nome: u.nome, sup: u.ref, tipo: u.tipo, tel: u.contato && u.contato.length >= 10 ? u.contato : '',
      carga: carga[k] || { ab: 0, atr: 0, play: 0, hoje: 0 }, concl: concl[k] || 0,
      esc: e ? { c: e.c, t: e.t, fora: !!ESC_FORA[e.t] } : null
    };
  }).sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));
  let pm = { ok: false, mapa: {} };
  try { pm = lerPrioridades(ss); } catch (e4) {}
  const fila = b.itens.filter(x => x.fila && x.id).map(x => { const c = Object.assign({}, x); c.temDesc = c.desc ? 1 : 0; delete c.desc; return pm.ok ? comPrio(c, c.id, pm) : c; });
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

/** acao=rotAgendar: p.lote = JSON [{ prot, tec }]. Recusa OS já agendada por outra pessoa (a não ser com p.forcar = '1'). */
function acaoRotAgendar(p, a) {
  if (!rotPermitido(a)) return rotNega();
  let lote = [];
  try { lote = JSON.parse(String(p.lote || '[]')); } catch (e) { return { ok: false, error: 'Pedido inválido.' }; }
  lote = (Array.isArray(lote) ? lote : []).slice(0, ROT_LOTE_MAX);
  if (!lote.length) return { ok: false, error: 'Nenhuma OS para agendar.' };
  const tecs = rotTecnicos(a, {}), b = lerBacklog(a.ss);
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
