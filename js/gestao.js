/* ============ GESTÃO (v4.0): histórico/tendência, ranking, sessões, auditoria e aparência ============ */
const gs = { aba: 'hist', dias: 30, dados: null, visao: 'dia' };
const nFmt = n => (n == null ? '-' : String(n).replace('.', ','));
function gsDataBr(iso) { const p = String(iso).split('-'); return p[2] + '/' + p[1]; }
function gsGrafico(dias) {
  const W = 640, H = 170, pad = 22, n = dias.length, max = Math.max(1, ...dias.map(d => d.c));
  const bw = (W - pad * 2) / n, svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('class', 'gs-svg'); svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Concluídos por dia nos últimos ' + n + ' dias. Total ' + dias.reduce((s, d) => s + d.c, 0) + '. A tabela abaixo traz os mesmos números.');
  let h = '<line x1="' + pad + '" x2="' + (W - pad) + '" y1="' + (H - 22) + '" y2="' + (H - 22) + '" class="gs-eixo"/>';
  dias.forEach((d, i) => {
    const bh = Math.round((H - 50) * d.c / max), x = pad + i * bw + bw * 0.14, w = Math.max(2, bw * 0.72);
    h += '<rect x="' + x.toFixed(1) + '" y="' + (H - 22 - bh) + '" width="' + w.toFixed(1) + '" height="' + bh + '" rx="2" class="gs-bar' + (d.util ? '' : ' fds') + '"><title>' + gsDataBr(d.d) + ': ' + d.c + ' concluídos' + (d.r ? ', ' + d.r + ' reaberturas' : '') + '</title></rect>';
    if (n <= 31 ? i % Math.ceil(n / 5) === 0 : i % Math.ceil(n / 5) === 0) h += '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (H - 6) + '" class="gs-tx" text-anchor="middle">' + gsDataBr(d.d) + '</text>';
  });
  h += '<text x="' + pad + '" y="12" class="gs-tx">máx. ' + max + '</text>';
  svg.innerHTML = h; return svg;
}
function gsTabela(cab, linhas) {
  const t = el('table', 'gs-tab'), th = el('thead'), tb = el('tbody'), r = el('tr');
  cab.forEach(c => { const x = el('th', '', c); x.scope = 'col'; r.appendChild(x); }); th.appendChild(r); t.appendChild(th);
  linhas.forEach(l => { const tr = el('tr'); l.forEach((c, i) => tr.appendChild(el(i ? 'td' : 'th', '', String(c)))); if (!l[0] && l[0] !== 0) return; tb.appendChild(tr); });
  t.appendChild(tb); const w = el('div', 'gs-scroll'); w.appendChild(t); return w;
}
function gsKpi(rot, val, sub) { const k = el('div', 'gs-kpi'); k.appendChild(el('span', '', rot)); k.appendChild(el('b', '', val)); if (sub) k.appendChild(el('small', '', sub)); return k; }
function gsDesenhar() {
  const d = gs.dados, box = $('gsCorpo'); if (!d) return; box.innerHTML = '';
  const r = d.resumo;
  if (gs.aba === 'hist') {
    const k = el('div', 'gs-kpis');
    k.appendChild(gsKpi('Concluídos', String(r.total), 'últimos ' + d.n + ' dias'));
    k.appendChild(gsKpi('Média por dia útil', nFmt(r.mediaDiaUtil)));
    k.appendChild(gsKpi('Reabertura', nFmt(r.taxaReab) + '%', r.reab + ' reaberturas'));
    const tnd = r.tendencia; const kt = gsKpi('Tendência', tnd == null ? '-' : (tnd > 0 ? '+' : '') + nFmt(tnd) + '%', 'metade final x inicial'); if (tnd != null) kt.classList.add(tnd >= 0 ? 'up' : 'down'); k.appendChild(kt);
    box.appendChild(k); box.appendChild(gsGrafico(d.dias));
    const sg = el('div', 'gsg gs-seg'); sg.setAttribute('role', 'group'); sg.setAttribute('aria-label', 'Agrupar por');
    [['dia', 'Dia'], ['sem', 'Semana'], ['mes', 'Mês']].forEach(([k2, n]) => { const b = el('button', gs.visao === k2 ? 'on' : '', n); b.type = 'button'; b.setAttribute('aria-pressed', String(gs.visao === k2)); b.onclick = () => { gs.visao = k2; gsDesenhar(); }; sg.appendChild(b); });
    box.appendChild(sg);
    const L = gs.visao === 'dia' ? d.dias.slice().reverse().map(x => [gsDataBr(x.d) + (x.util ? '' : ' (fds/feriado)'), x.c, x.r, x.n]) :
      (gs.visao === 'sem' ? d.semanas : d.meses).slice().reverse().map(x => [gs.visao === 'sem' ? 'Semana de ' + gsDataBr(x.k) : x.k.split('-').reverse().join('/'), x.c, x.r, x.dias + ' dias com produção']);
    box.appendChild(gsTabela(['Período', 'Concluídos', 'Reaberturas', gs.visao === 'dia' ? 'Técnicos ativos' : 'Atividade'], L));
  } else if (gs.aba === 'rank') {
    if (d.equipes.length > 1 || papel() === 'coordenador') { box.appendChild(el('h3', 'gs-h', 'Equipes')); box.appendChild(gsTabela(['Equipe', 'Concluídos', 'Técnicos', 'Por técnico/dia', 'Reab.'], d.equipes.map(e => [tc(e.equipe), e.c, e.tecnicos, nFmt(e.porTecDia), e.r]))); }
    box.appendChild(el('h3', 'gs-h', 'Técnicos')); box.appendChild(gsTabela(['Técnico', 'Equipe', 'Concluídos', 'Média/dia', 'Reab.'], d.ranking.map((t, i) => [(i + 1) + '. ' + tc(t.nome), tc(t.equipe), t.c, nFmt(t.media), t.r])));
  } else if (gs.aba === 'cmp') gsComparar(box, d);
}
/* 8.19: comparar períodos até a mesma data (semana x semana anterior · mês x mês anterior), com seta de subiu/caiu por técnico */
const gsVar = (a, b) => b ? Math.round((a - b) / b * 100) : (a ? null : 0);
function gsSeta(a, b) {
  const s = el('span', 'gs-var ' + (a > b ? 'up' : a < b ? 'down' : 'eq'));
  const v = gsVar(a, b);
  s.textContent = (a > b ? '▲ ' : a < b ? '▼ ' : '= ') + (a - b > 0 ? '+' : '') + (a - b) + (v == null ? '' : ' (' + (v > 0 ? '+' : '') + v + '%)');
  return s;
}
function gsComparar(box, d) {
  const c = d.comparar; if (!c) { box.appendChild(el('div', 'perro', 'Atualize o servidor para ver a comparação.')); return; }
  const j = c.janelas, br = x => gsDataBr(x);
  const sg = el('div', 'gsg gs-seg'); sg.setAttribute('role', 'group'); sg.setAttribute('aria-label', 'Comparar');
  gs.cmp = gs.cmp || 'sem';
  [['sem', 'Semana'], ['mes', 'Mês']].forEach(([k, n]) => { const b = el('button', gs.cmp === k ? 'on' : '', n); b.type = 'button'; b.setAttribute('aria-pressed', String(gs.cmp === k)); b.onclick = () => { gs.cmp = k; gsDesenhar(); }; sg.appendChild(b); });
  box.appendChild(sg);
  const A = gs.cmp + 'A', B = gs.cmp + 'B';
  const rA = br(j[A][0]) + ' a ' + br(j[A][1]), rB = br(j[B][0]) + ' a ' + br(j[B][1]);
  box.appendChild(el('p', 'gs-nota', (gs.cmp === 'sem' ? 'Esta semana' : 'Este mês') + ' (' + rA + ') comparado com ' + (gs.cmp === 'sem' ? 'a semana anterior' : 'o mês anterior') + ' até o mesmo dia (' + rB + '). Conta as OS concluídas.'));
  const k = el('div', 'gs-kpis');
  k.appendChild(gsKpi(gs.cmp === 'sem' ? 'Esta semana' : 'Este mês', String(c.total[A]), rA));
  k.appendChild(gsKpi(gs.cmp === 'sem' ? 'Semana anterior' : 'Mês anterior', String(c.total[B]), rB));
  const kv = gsKpi('Variação', '', ''); kv.querySelector('b').appendChild(gsSeta(c.total[A], c.total[B])); k.appendChild(kv);
  const sub = c.tecnicos.filter(t => t[A] > t[B]).length, cai = c.tecnicos.filter(t => t[A] < t[B]).length;
  k.appendChild(gsKpi('Técnicos', sub + ' subiram', cai + ' caíram'));
  box.appendChild(k);
  const l = c.tecnicos.slice().sort((x, y) => (y[A] - y[B]) - (x[A] - x[B]) || y[A] - x[A] || x.nome.localeCompare(y.nome));
  const t = el('table', 'gs-tab gs-cmp'), th = el('thead'), tb = el('tbody'), hr = el('tr');
  ['Técnico', 'Equipe', gs.cmp === 'sem' ? 'Esta semana' : 'Este mês', gs.cmp === 'sem' ? 'Anterior' : 'Mês anterior', 'Variação'].forEach(x => { const c2 = el('th', '', x); c2.scope = 'col'; hr.appendChild(c2); });
  th.appendChild(hr); t.appendChild(th);
  l.forEach(x => { const tr = el('tr'); tr.appendChild(el('th', '', tc(x.nome))); tr.appendChild(el('td', '', tc(x.equipe || ''))); tr.appendChild(el('td', '', String(x[A]))); tr.appendChild(el('td', '', String(x[B]))); const tv = el('td'); tv.appendChild(gsSeta(x[A], x[B])); tr.appendChild(tv); tb.appendChild(tr); });
  if (!l.length) { const tr = el('tr'); const td = el('td', '', 'Sem OS concluídas nos dois períodos.'); td.colSpan = 5; tr.appendChild(td); tb.appendChild(tr); }
  t.appendChild(tb); const w = el('div', 'gs-scroll'); w.appendChild(t); box.appendChild(w);
}
function gsCsvCmp() {
  const c = gs.dados && gs.dados.comparar; if (!c) return;
  const q = v => '"' + String(v).replace(/"/g, '""') + '"', j = c.janelas;
  const L = [['Técnico', 'Equipe', 'Semana atual (' + j.semA.join(' a ') + ')', 'Semana anterior (' + j.semB.join(' a ') + ')', 'Mês atual (' + j.mesA.join(' a ') + ')', 'Mês anterior (' + j.mesB.join(' a ') + ')'].map(q).join(';')];
  c.tecnicos.forEach(t => L.push([q(t.nome), q(t.equipe || ''), t.semA, t.semB, t.mesA, t.mesB].join(';')));
  baixarCSV('comparar-periodos-' + dataHoje() + '.csv', L.join('\n'));
}
async function gsCarregar() {
  const box = $('gsCorpo'); box.innerHTML = ''; const sk = el('div', 'skel'); sk.innerHTML = '<i></i><i></i><i></i>'; box.appendChild(sk);
  try {
    if (gs.aba === 'sess') return gsSessoes(); if (gs.aba === 'aud') return gsAuditoria();
    if (!gs.dados || gs.dados.n !== gs.dias) gs.dados = await buscarServidor(qPeriodoGs(), 40000);
    gsDesenhar();
  } catch (e) { box.innerHTML = ''; box.appendChild(el('div', 'perro', msgErro(e))); }
}
function qPeriodoGs() { const q = qAuth(new URLSearchParams({ acao: 'tendencia', dias: String(gs.dias) })); if (papel() === 'coordenador' && state.sups.length) q.set('sups', state.sups.join('|')); return q; }
async function gsSessoes() {
  const j = await buscarServidor(qAuth(new URLSearchParams({ acao: 'sessoes' })), 20000), box = $('gsCorpo'); box.innerHTML = '';
  box.appendChild(el('p', 'gs-nota', 'Dispositivos conectados agora. "Desconectar" encerra todas as sessões da pessoa (ela precisará entrar de novo).'));
  if (!j.itens.length) { box.appendChild(el('div', 'pvazio', 'Ninguém com sessão ativa.')); return; }
  j.itens.forEach(x => {
    const r = el('div', 'acrow'); const t = el('div', 'actxt'); t.appendChild(el('b', '', tc(x.nome))); t.appendChild(el('span', '', x.sessoes + (x.sessoes === 1 ? ' sessão' : ' sessões'))); r.appendChild(t);
    const b = el('button', 'btn ac-rd', 'Desconectar'); b.type = 'button'; b.setAttribute('aria-label', 'Desconectar ' + tc(x.nome));
    b.onclick = async () => { if (!window.confirm('Desconectar ' + tc(x.nome) + '?')) return; b.disabled = true; try { await buscarServidor(authObj({ acao: 'sessoes', modo: 'revogar', login: x.login }), 20000); gsSessoes(); } catch (e) { window.alert(msgErro(e)); b.disabled = false; } };
    r.appendChild(b); box.appendChild(r);
  });
}
async function gsAuditoria() {
  const j = await buscarServidor(qAuth(new URLSearchParams({ acao: 'auditoria' })), 20000), box = $('gsCorpo'); box.innerHTML = '';
  if (!j.itens.length) { box.appendChild(el('div', 'pvazio', 'Nenhum registro.')); return; }
  const f = ms => new Date(ms).toLocaleString('pt-BR', { timeZone: 'America/Fortaleza', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  box.appendChild(gsTabela(['Quando', 'Quem', 'Ação', 'Alvo'], j.itens.map(x => [f(x.quando), tc(x.quem), x.acao, tc(x.alvo)])));
}
function gsAbas() {
  const defs = [['hist', 'Histórico'], ['rank', 'Ranking'], ['cmp', 'Comparar']]; if (papel() === 'supervisor' || papel() === 'coordenador') defs.push(['sess', 'Sessões']); if (papel() === 'coordenador') defs.push(['aud', 'Auditoria']);
  const bx = $('gsAbas'); bx.innerHTML = '';
  defs.forEach(([k, n]) => { const b = el('button', 'chp' + (gs.aba === k ? ' on' : ''), n); b.type = 'button'; b.setAttribute('aria-pressed', String(gs.aba === k)); b.onclick = () => { gs.aba = k; gsAbas(); gsCarregar(); }; bx.appendChild(b); });
  const per = $('gsPer'); per.hidden = !(gs.aba === 'hist' || gs.aba === 'rank'); $('gsCsv').hidden = per.hidden && gs.aba !== 'cmp';
}
function gsCsv() {
  if (gs.aba === 'cmp') { gsCsvCmp(); return; }
  const d = gs.dados; if (!d) return;
  const q = v => '"' + String(v).replace(/"/g, '""') + '"', L = [['Data', 'Concluídos', 'Reaberturas', 'Técnicos ativos'].map(q).join(';')];
  d.dias.forEach(x => L.push([x.d, x.c, x.r, x.n].join(';')));
  L.push('', ['Técnico', 'Equipe', 'Concluídos', 'Média por dia', 'Reaberturas'].map(q).join(';'));
  d.ranking.forEach(t => L.push([q(t.nome), q(t.equipe), t.c, String(t.media).replace('.', ','), t.r].join(';')));
  baixarCSV('historico-' + gs.dias + 'd-' + dataHoje() + '.csv', L.join('\n'));
}
function gsAbrir(btn) { gs.dados = null; gs.aba = 'hist'; gsAbas(); abrirDlg($('dlgGestao'), btn); gsCarregar(); }
$('gestBtn').onclick = () => gsAbrir($('gestBtn')); $('bGestBtn').onclick = () => gsAbrir($('bGestBtn'));
$('gsPer').onchange = () => { gs.dias = +$('gsPer').value || 30; gs.dados = null; gsCarregar(); };
$('gsCsv').onclick = gsCsv; $('gsFechar').onclick = () => $('dlgGestao').close();

/* ---- aparência: tamanho do texto e densidade (só neste aparelho) ---- */
const APAR_K = 'dp_aparencia';
function aparAplicar() {
  const a = store.get(APAR_K, { fs: 'm', dens: 'conf' });
  document.documentElement.classList.toggle('fs-g', a.fs === 'g'); document.documentElement.classList.toggle('fs-gg', a.fs === 'gg');
  document.body.classList.toggle('dens-comp', a.dens === 'comp');
  document.querySelectorAll('#dlgApar [data-fs]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.fs === a.fs)));
  document.querySelectorAll('#dlgApar [data-dens]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.dens === a.dens)));
}
document.querySelectorAll('#dlgApar [data-fs]').forEach(b => b.onclick = () => { const a = store.get(APAR_K, {}); a.fs = b.dataset.fs; store.set(APAR_K, a); aparAplicar(); });
document.querySelectorAll('#dlgApar [data-dens]').forEach(b => b.onclick = () => { const a = store.get(APAR_K, {}); a.dens = b.dataset.dens; store.set(APAR_K, a); aparAplicar(); });
$('exibBtn').onclick = () => abrirDlg($('dlgApar'), $('exibBtn')); $('bExibBtn').onclick = () => abrirDlg($('dlgApar'), $('bExibBtn'));
$('aparFechar').onclick = () => $('dlgApar').close();
$('aparTour').onclick = () => { store.del('dp_tour'); $('dlgApar').close(); tourIniciar(); };
aparAplicar();

/* ---- primeiro acesso: passeio rápido (aparece uma vez por aparelho) ---- */
const TOUR = [['Produção', 'Cada linha é um técnico. Toque nela para ver as OS; a barra mostra o avanço até a meta.'], ['Backlog', 'Na aba Backlog ficam as OS abertas, com a cor de cada empresa. Use Encaminhar ou Copiar em cada OS.'], ['Menu', 'No menu (três linhas) estão Histórico e ranking, Aparência, Modo TV, Exportar e Manual.']];
let tourI = 0;
function tourIniciar() { tourI = 0; tourPasso(); abrirDlg($('dlgTour')); }
function tourPasso() { $('tourT').textContent = TOUR[tourI][0]; $('tourP').textContent = TOUR[tourI][1]; $('tourN').textContent = (tourI + 1) + ' de ' + TOUR.length; $('tourProx').textContent = tourI === TOUR.length - 1 ? 'Concluir' : 'Próximo'; }
$('tourProx').onclick = () => { if (tourI < TOUR.length - 1) { tourI++; tourPasso(); } else { store.set('dp_tour', 1); $('dlgTour').close(); } };
$('tourPular').onclick = () => { store.set('dp_tour', 1); $('dlgTour').close(); };
function tourSeNovo() { if (!store.get('dp_tour', 0) && state.user && !document.body.classList.contains('sem-login')) setTimeout(() => { if (!store.get('dp_tour', 0)) tourIniciar(); }, 1200); }

/* ---- comentários e pedido de troca de técnico, por OS (só registro na planilha; não altera o sistema de origem) ---- */
const com = { os: null };
function comCarregarOS(x) {
  com.os = x.id; $('oComLista').innerHTML = ''; $('oComTxt').value = ''; $('oComMsg').textContent = '';
  postar(authObj({ acao: 'comentario', modo: 'listar', os: String(x.id) }), 20000).then(j => {
    if (com.os !== x.id || !j || !j.ok) return;
    const f = ms => new Date(ms).toLocaleString('pt-BR', { timeZone: 'America/Fortaleza', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    j.itens.forEach(c => { const p = el('p', 'gs-com' + (c.tipo === 'reatribuir' ? ' reat' : '')); p.appendChild(el('b', '', tc(c.quem) + ' · ' + f(c.quando) + (c.tipo === 'reatribuir' ? ' · pedido de troca' : ''))); p.appendChild(document.createTextNode(' ' + c.texto)); $('oComLista').appendChild(p); });
  }).catch(() => {});
}
async function comEnviar(tipo) {
  const t = $('oComTxt').value.trim(), m = $('oComMsg'); if (!t) { m.textContent = 'Escreva o texto primeiro.'; return; }
  m.textContent = 'Enviando...';
  try { await buscarServidor(authObj({ acao: 'comentario', tipo: tipo, os: String(com.os), texto: t }), 20000); m.textContent = 'Registrado.'; comCarregarOS({ id: com.os }); }
  catch (e) { m.textContent = msgErro(e); }
}
$('oComEnv').onclick = () => comEnviar('comentario'); $('oComReat').onclick = () => comEnviar('reatribuir');
