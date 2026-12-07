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
    if (cls.reab && cls.concl) motivos.push('Reaberta no mesmo dia do primeiro encerramento' + (orig ? ' (' + orig + ', ' + (x.rdFonte === 'registro' ? 'registro do sistema' : 'planilha') + ')' : '') + ': conta em Concluídos e também em ' + nomeReab);
    else if (cls.reab) {
      conta = false;
      motivos.push('Reabertura (coluna Reabertura = 1): conta em ' + nomeReab + ', não em Concluídos' + (x.rdFonte ? ', porque o primeiro encerramento foi em outro dia' + (orig ? ' (' + orig + ')' : '') : '') + '.');
      if (!x.rdFonte) motivos.push('O sistema não tem o horário do primeiro encerramento desta OS (o registro começou na versão 6.2 e a planilha não traz a "Data última reabertura"), então não dá para saber se foi no mesmo dia.');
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
  if (ehInstalacaoFibra(tp)) return { k: 'inst', n: 'Concluído · Instalação', d: 'Conta em Concluídos, na meta e na coluna Instalação. Com Reabertura = 1 vai para Reab. Inst. (se reaberta e encerrada no mesmo dia do primeiro encerramento, conta nos dois)' + (ehTipoSempreConta(tp) ? ' (este tipo conta mesmo reaberto).' : '') };
  return { k: 'pend', n: 'Concluído · Pendência', d: 'Conta em Concluídos, na meta e na coluna Pendência. Com Reabertura = 1 vai para Reab. Pend. (se reaberta e encerrada no mesmo dia do primeiro encerramento, conta nos dois)' + (ehTipoSempreConta(tp) ? ' Este tipo está em TIPOS_SEMPRE_CONTAM: conta mesmo com Reabertura = 1.' : '') };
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
  const c = CacheService.getScriptCache();
  if (c.get('reg:run')) return;
  c.put('reg:run', '1', REG_INTERVALO_S);
  registrarEncerramentos(ss);
}
function gatilhoRegistro() { registrarEncerramentos(SpreadsheetApp.getActiveSpreadsheet()); }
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
