/* ============================================================
 * GESTÃO (v4.0): histórico/tendência, comentários na OS, registro de erros, sessões, arquivamento,
 * backup e resumo diário por e-mail. Tudo dentro do Google Planilhas (nenhum banco externo).
 *
 * Abas criadas sozinhas quando necessário: Erros, Comentarios, Feriados (opcional, você cria: coluna Data).
 * Gatilhos: rode instalarGatilhos() UMA vez no editor (resumo diário 07:30, backup semanal, arquivamento mensal).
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
  lerUsuarios(ss, ABA_TEC).forEach(u => {
    if (!u.ativo) return;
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
  const meio = Math.floor(utilComDado.length / 2);
  const soma = l => l.reduce((s, x) => s + x.c, 0);
  const antes = utilComDado.slice(0, meio), depois = utilComDado.slice(meio);
  const mAnt = antes.length ? soma(antes) / antes.length : 0, mDep = depois.length ? soma(depois) / depois.length : 0;
  return {
    ok: true, dias: dias, semanas: Object.keys(semanas).sort().map(k => semanas[k]), meses: Object.keys(meses).sort().map(k => meses[k]),
    ranking: ranking, equipes: equipes,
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
/** Resumo do dia por e-mail para cada supervisor/coordenador que tiver a coluna "Email" na própria aba. */
function resumoDiarioEmail() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const hj = lerAbaR(ss, ABA_HOJE), tecs = lerUsuarios(ss, ABA_TEC).filter(u => u.ativo);
  const por = {}; hj.rows.forEach(x => { if (x.st !== 'ENCERRAMENTO') return; const c = classificarOS(x); if (c.concl) por[nomeKey(x.at)] = (por[nomeKey(x.at)] || 0) + 1; });
  let enviados = 0;
  [[ABA_SUP, 'supervisor'], [ABA_COORD, 'coordenador']].forEach(([aba, papel]) => {
    const sh = ss.getSheetByName(aba); if (!sh || sh.getLastRow() < 2) return;
    const v = sh.getDataRange().getValues(), cab = v[0].map(chaveH), iE = cab.indexOf('email');
    if (iE < 0) return;
    lerUsuarios(ss, aba).forEach((u, i) => {
      const linha = v.find((r, k) => k > 0 && nomeKey(r[0]) === nomeKey(u.nome)); const email = linha ? String(linha[iE] || '').trim() : '';
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return;
      const eq = tecs.filter(t => papel === 'coordenador' || nomeKey(t.ref) === nomeKey(u.nome));
      const total = eq.reduce((s, t) => s + (por[nomeKey(t.nome)] || 0), 0), zero = eq.filter(t => !(por[nomeKey(t.nome)] > 0)).map(t => t.nome);
      const corpo = 'Resumo de ' + br(new Date()) + '\nConcluídas até agora: ' + total + '\nTécnicos: ' + eq.length + '\nSem nenhuma conclusão: ' + (zero.length ? zero.join(', ') : 'nenhum') + '\n\nAbra o painel para o detalhe.';
      try { MailApp.sendEmail(email, 'Produção Parcial - resumo do dia', corpo); enviados++; } catch (e) { registrarErro('resumoDiarioEmail', e.message, u.nome); }
    });
  });
  return enviados;
}
/** Cópia da planilha inteira numa pasta "Backup Produção Parcial" do Drive (mantém as 8 últimas). */
function backupPlanilha() {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), arq = DriveApp.getFileById(ss.getId());
  const it = DriveApp.getFoldersByName('Backup Produção Parcial'), pasta = it.hasNext() ? it.next() : DriveApp.createFolder('Backup Produção Parcial');
  arq.makeCopy(ss.getName() + ' - backup ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd'), pasta);
  const f = pasta.getFiles(), l = []; while (f.hasNext()) l.push(f.next());
  l.sort((x, y) => y.getDateCreated() - x.getDateCreated()).slice(8).forEach(x => x.setTrashed(true));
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
  velhas.slice().reverse().forEach(i => arq.appendRow(v[i]));
  velhas.forEach(i => sh.deleteRow(i + 1));                       // do fim para o começo, os índices não mudam
  try { limparCache(); } catch (e) {}
  return velhas.length;
}
function instalarGatilhos() {
  ScriptApp.getProjectTriggers().forEach(t => { if (['resumoDiarioEmail', 'backupPlanilha', 'arquivarMensal', 'gatilhoRegistro'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('gatilhoRegistro').timeBased().everyMinutes(10).create();      // 6.2: registro do primeiro encerramento de cada OS
  ScriptApp.newTrigger('resumoDiarioEmail').timeBased().everyDays(1).atHour(7).nearMinute(30).create();
  ScriptApp.newTrigger('backupPlanilha').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(3).create();
  ScriptApp.newTrigger('arquivarMensal').timeBased().onMonthDay(1).atHour(4).create();
}
function arquivarMensal() { arquivarAntigos(400); }
