/* ===== 5.9: Escala — calendário completo (supervisor, controlador e coordenador) =====
   Abre pelo menu lateral (computador) ou pelo menu ☰ (celular). Dados: acao=escalaCal (aba Escala + aba Técnicos).
   Duas visões: Grade (técnicos x dias do mês) e Calendário (mês com os totais de cada dia), e o painel do dia escolhido. */
const ESC_K = 'dp_esc';
const esc = Object.assign({ vis: '', tipo: '', busca: '', sup: '' }, (() => { try { return JSON.parse(localStorage.getItem(ESC_K) || '{}'); } catch (_) { return {}; } })(),
  { mes: '', dados: null, dia: '', carregando: false });
const escSalvar = () => { try { localStorage.setItem(ESC_K, JSON.stringify({ vis: esc.vis, sup: esc.sup })); } catch (_) {} };
const ESC_TIPOS = [
  ['trab', 'Trabalho', 'T'], ['extra', 'Extra', 'EX'], ['folga', 'Folga', 'F'], ['dayoff', 'Day off', 'D.O.'],
  ['ferias', 'Férias', 'FÉR'], ['afast', 'Afastado', 'AF'], ['outro', 'Outros', '?'], ['vazio', 'Sem escala', '–']
];
const ESC_TN = Object.fromEntries(ESC_TIPOS.map(x => [x[0], x[1]]));
const ESC_KV = [['trab', 'Trabalhando', 'wrench', 'kv-verde'], ['extra', 'Extras', 'star', 'kv-ciano'], ['folga', 'Folga', 'home', 'kv-azul'], ['dayoff', 'Day off', 'clock', 'kv-laranja'], ['ferias', 'Férias / afastados', 'calcheck', 'kv-roxo']];
const ESC_SEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const escMesNome = m => { const [y, mo] = m.split('-').map(Number); return MESES[mo - 1] + ' de ' + y; };
const escDiaBR = iso => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '';
const escAtivo = t => t === 'trab' || t === 'extra';
const escGrupo = t => t === 'afast' ? 'ferias' : t;            // card "Férias / afastados"

function abrirEscala(opener) {
  if (ehTec() || !state.cred) return;
  if (!esc.vis) esc.vis = window.matchMedia('(max-width: 700px)').matches ? 'cal' : 'grade';
  abrirDlg($('dlgEscala'), opener);
  document.querySelectorAll('#side [data-sd]').forEach(b => { const on = b.dataset.sd === 'esc'; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  const sig = (state.cred && state.cred.login) + '|' + (state.outras ? 1 : 0);   // outro usuário ou "Ver outras equipes" mudou: recarrega
  if (esc.sig !== sig) { esc.sig = sig; esc.dados = null; esc.dia = ''; if (!veOutras()) esc.sup = ''; }
  if (!esc.dados) escCarregar(''); else escDesenhar();
}
async function escCarregar(mes) {
  if (esc.carregando) return;
  esc.carregando = true;
  const box = $('eCorpo');
  if (!esc.dados) { box.innerHTML = ''; const sk = el('div', 'esc-load'); sk.innerHTML = '<i class="spin"></i>'; sk.appendChild(el('span', '', 'Carregando a escala...')); box.appendChild(sk); }
  else box.classList.add('esc-busy');
  try {
    await resolverUrl();
    const q = qAuth(new URLSearchParams({ acao: 'escalaCal' }));
    if (mes) q.set('mes', mes);
    if (papel() === 'supervisor' && state.outras) q.set('outras', '1');
    if (esc.sup && veOutras()) q.set('sups', esc.sup);
    const j = await postar(q, 60000);
    if (tratarEspecial(j)) return;
    if (!j || !j.ok) throw new Error((j && j.error) || 'Não foi possível carregar a escala.');
    esc.dados = j; esc.mes = j.mes;
    esc.dia = j.dias.some(d => d.iso === esc.dia) ? esc.dia : j.dias.some(d => d.iso === j.hoje) ? j.hoje : (j.dias[0] ? j.dias[0].iso : '');
    escDesenhar();
  } catch (e) {
    const msg = e && e.message === 'Ação desconhecida.' ? 'O Apps Script ainda não tem a Escala. Cole o Escala.gs e o Code.gs novos e publique uma nova versão da implantação.' : (e && e.message && e.message !== 'Failed to fetch' ? e.message : 'Sem conexão. Tente de novo.');
    box.innerHTML = ''; const v = el('div', 'esc-erro'); v.innerHTML = ic('alert'); v.appendChild(el('b', '', 'Não deu para abrir a escala')); v.appendChild(el('p', '', msg));
    const b = el('button', 'btn', 'Tentar de novo'); b.type = 'button'; b.onclick = () => escCarregar(esc.mes || mes); v.appendChild(b); box.appendChild(v);
  } finally { esc.carregando = false; box.classList.remove('esc-busy'); }
}
// pessoas depois da busca e da equipe (o filtro de tipo vale para o dia escolhido)
function escPessoas() {
  const d = esc.dados; if (!d) return [];
  const b = semAcento(esc.busca).trim(), i = d.dias.findIndex(x => x.iso === esc.dia);
  return d.pessoas.filter(p => (!b || semAcento(p.nome).includes(b)) && (!esc.tipo || (i >= 0 && escGrupo(p.t[i]) === esc.tipo)));
}
function escContar(i, lista) {
  const c = { trab: 0, extra: 0, folga: 0, dayoff: 0, ferias: 0, afast: 0, outro: 0, vazio: 0 };
  (lista || esc.dados.pessoas).forEach(p => { c[p.t[i]] = (c[p.t[i]] || 0) + 1; });
  return c;
}
function escDesenhar() {
  const d = esc.dados, box = $('eCorpo'); if (!d) return;
  box.innerHTML = '';
  const meses = d.meses || [], mi = meses.indexOf(esc.mes);
  $('eMes').textContent = escMesNome(esc.mes);
  $('ePrev').disabled = mi <= 0; $('eNext').disabled = mi < 0 || mi >= meses.length - 1;
  $('eHoje').disabled = esc.mes === d.hoje.slice(0, 7) && esc.dia === d.hoje;
  const eqs = Array.from(new Set(d.pessoas.map(p => p.sup).filter(Boolean)));
  $('eSub').textContent = d.pessoas.length + (d.pessoas.length === 1 ? ' técnico' : ' técnicos') + ' · ' + (esc.sup ? 'Equipe ' + tc(esc.sup) : eqs.length === 1 ? 'Equipe ' + tc(eqs[0]) : eqs.length + ' equipes');
  const iDia = d.dias.findIndex(x => x.iso === esc.dia);
  const diaObj = d.dias[iDia];

  // cards do dia escolhido
  const cont = iDia >= 0 ? escContar(iDia) : {};
  const kv = el('section', 'kpis kv5 esc-kv'); kv.setAttribute('aria-label', 'Resumo do dia');
  ESC_KV.forEach(([k, n, i, cor]) => {
    const v = k === 'ferias' ? (cont.ferias || 0) + (cont.afast || 0) : (cont[k] || 0);
    const b = el('button', 'kv ' + cor + (esc.tipo === k ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(esc.tipo === k));
    const h = el('span', 'kv-h'); h.innerHTML = '<span class="kv-ic">' + ic(i) + '</span>'; h.appendChild(el('span', 'kv-tt', n)); b.appendChild(h);
    const nn = el('span', 'kv-n'); nn.appendChild(el('b', '', String(v))); b.appendChild(nn);
    const pct = d.pessoas.length ? Math.round(v / d.pessoas.length * 100) : 0;
    const t = el('span', 'kv-t'); t.appendChild(el('span', k === 'trab' ? 'up' : 'neu', pct + '%')); t.appendChild(document.createTextNode(' em ' + (diaObj ? ESC_SEM[diaObj.sem].toLowerCase() + ' ' + escDiaBR(diaObj.iso) : '--'))); b.appendChild(t);
    b.title = esc.tipo === k ? 'Mostrar todos' : 'Mostrar só quem está em ' + n.toLowerCase() + ' no dia';
    b.onclick = () => { esc.tipo = esc.tipo === k ? '' : k; escDesenhar(); };
    kv.appendChild(b);
  });
  box.appendChild(kv);

  // barra: busca, equipe, visão, legenda
  const bar = el('div', 'esc-bar');
  const s = el('label', 'search esc-busca'); s.innerHTML = ic('search');
  const inp = el('input'); inp.type = 'search'; inp.placeholder = 'Pesquisar técnico'; inp.value = esc.busca; inp.setAttribute('aria-label', 'Pesquisar técnico na escala'); inp.autocomplete = 'off';
  inp.oninput = () => { esc.busca = inp.value; escCorpo(); };
  s.appendChild(inp); bar.appendChild(s);
  const lista = d.supervisores || [];
  if (veOutras() && lista.length > 1) {
    const sel = el('select', 'bsel esc-eq'); sel.setAttribute('aria-label', 'Equipe');
    [['', 'Todas as equipes']].concat(lista.map(n => [n, 'Equipe ' + tc(n)])).forEach(([v, n]) => { const o = el('option', '', n); o.value = v; sel.appendChild(o); });
    sel.value = esc.sup; sel.onchange = () => { esc.sup = sel.value; escSalvar(); esc.dados = null; escCarregar(esc.mes); };
    bar.appendChild(sel);
  }
  const tabs = el('div', 'tp-tabs esc-tabs'); tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Visão');
  [['grade', 'Grade', 'grid'], ['cal', 'Calendário', 'cal']].forEach(([k, n, i]) => {
    const b = el('button', esc.vis === k ? 'on' : ''); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(esc.vis === k));
    b.innerHTML = ic(i); b.appendChild(el('span', '', n));
    b.onclick = () => { esc.vis = k; escSalvar(); escDesenhar(); };
    tabs.appendChild(b);
  });
  bar.appendChild(tabs);
  box.appendChild(bar);
  const leg = el('div', 'esc-leg'); leg.setAttribute('aria-label', 'Legenda');
  ESC_TIPOS.filter(x => x[0] !== 'vazio').forEach(([k, n]) => { const x = el('span', 'esc-lg'); x.appendChild(el('i', 'esc-cor t-' + k)); x.appendChild(document.createTextNode(n)); leg.appendChild(x); });
  const fs = el('span', 'esc-lg'); fs.appendChild(el('i', 'esc-cor fim')); fs.appendChild(document.createTextNode('Fim de semana / feriado')); leg.appendChild(fs);
  box.appendChild(leg);

  const corpo = el('div', 'esc-area'); corpo.id = 'eArea'; box.appendChild(corpo);
  escCorpo();
}
function escCorpo() {
  const box = $('eArea'); if (!box) return;
  box.innerHTML = '';
  if (esc.vis === 'cal') escCalendario(box); else escGrade(box);
  escPainelDia(box);
}
// grade: técnicos x dias (primeira coluna e cabeçalho fixos)
function escGrade(box) {
  const d = esc.dados, l = escPessoas();
  const pn = el('section', 'tpanel esc-gp'); pn.setAttribute('aria-label', 'Grade da escala');
  if (!l.length) { pn.appendChild(el('div', 'tp-vazio', esc.busca || esc.tipo ? 'Ninguém com esse filtro.' : 'Nenhum técnico na escala deste mês.')); box.appendChild(pn); return; }
  const sc = el('div', 'esc-scroll'); sc.tabIndex = 0; sc.setAttribute('aria-label', 'Grade da escala (role para os lados)');
  const tb = el('table', 'esc-grade');
  const th = el('thead'), tr = el('tr');
  const c0 = el('th', 'esc-nm'); c0.scope = 'col'; c0.textContent = 'Técnico'; tr.appendChild(c0);
  d.dias.forEach(x => {
    const c = el('th', 'esc-dh' + (x.fim || x.feriado ? ' fim' : '') + (x.iso === d.hoje ? ' hoje' : '') + (x.iso === esc.dia ? ' sel' : '')); c.scope = 'col';
    const b = el('button', ''); b.type = 'button'; b.title = (x.feriado ? 'Feriado · ' : '') + ESC_SEM[x.sem] + ' ' + escDiaBR(x.iso) + ' · ver o dia';
    b.appendChild(el('small', '', ESC_SEM[x.sem].slice(0, 3))); b.appendChild(el('b', '', String(+x.iso.slice(8, 10))));
    b.onclick = () => { esc.dia = x.iso; escDesenhar(); };
    c.appendChild(b); tr.appendChild(c);
  });
  const cT = el('th', 'esc-tot'); cT.scope = 'col'; cT.textContent = 'Trab.'; cT.title = 'Dias de trabalho (inclui extra) no mês'; tr.appendChild(cT);
  const cF = el('th', 'esc-tot'); cF.scope = 'col'; cF.textContent = 'Folgas'; cF.title = 'Folgas e day off no mês'; tr.appendChild(cF);
  th.appendChild(tr); tb.appendChild(th);
  const bd = el('tbody');
  const agrupar = new Set(l.map(p => p.sup)).size > 1;
  let g = null;
  l.forEach(p => {
    if (agrupar && p.sup !== g) { g = p.sup; const r = el('tr', 'esc-grp'); const c = el('th', ''); c.colSpan = d.dias.length + 3; c.scope = 'colgroup'; c.textContent = p.sup ? 'Equipe ' + tc(p.sup) : 'Sem equipe'; r.appendChild(c); bd.appendChild(r); }
    const r = el('tr', '');
    const n = el('th', 'esc-nm'); n.scope = 'row';
    const av = el('span', 'tp-av', iniciais(p.nome)); av.style.setProperty('--h', tpHue(p.nome)); av.setAttribute('aria-hidden', 'true'); n.appendChild(av);
    const nb = el('span', 'esc-nb'); nb.appendChild(el('b', '', tc(p.nome))); nb.appendChild(el('small', '', p.semEscala ? 'não está na aba Escala' : (p.tipo ? tc(p.tipo) : ''))); n.appendChild(nb);
    r.appendChild(n);
    let nT = 0, nF = 0;
    d.dias.forEach((x, i) => {
      const t = p.t[i] || 'vazio', cod = p.c[i] || '';
      if (escAtivo(t)) nT++; if (t === 'folga' || t === 'dayoff') nF++;
      const c = el('td', 'esc-c' + (x.fim || x.feriado ? ' fim' : '') + (x.iso === d.hoje ? ' hoje' : '') + (x.iso === esc.dia ? ' sel' : ''));
      if (t !== 'vazio') { const s = el('span', 'esc-b t-' + t, cod.length > 5 ? cod.slice(0, 4) + '…' : cod); s.title = tc(p.nome) + ' · ' + ESC_SEM[x.sem] + ' ' + escDiaBR(x.iso) + ': ' + cod + ' (' + ESC_TN[t] + ')'; c.appendChild(s); }
      r.appendChild(c);
    });
    r.appendChild(el('td', 'esc-tot ok', String(nT))); r.appendChild(el('td', 'esc-tot', String(nF)));
    bd.appendChild(r);
  });
  tb.appendChild(bd); sc.appendChild(tb); pn.appendChild(sc); box.appendChild(pn);
  // centraliza o dia escolhido na rolagem lateral
  requestAnimationFrame(() => { const s = sc.querySelector('th.sel'), n = sc.querySelector('thead .esc-nm'); if (s) sc.scrollLeft = Math.max(0, s.offsetLeft - (n ? n.offsetWidth : 0) - 2 * s.offsetWidth); });
}
// calendário: mês com os totais de cada dia
function escCalendario(box) {
  const d = esc.dados, l = escPessoas();
  const pn = el('section', 'tpanel esc-cal'); pn.setAttribute('aria-label', 'Calendário da escala');
  const g = el('div', 'esc-cg');
  ESC_SEM.forEach((n, i) => g.appendChild(el('div', 'esc-cw' + (i === 0 || i === 6 ? ' fim' : ''), n)));
  const pri = d.dias[0];
  if (pri) for (let i = 0; i < pri.sem; i++) g.appendChild(el('div', 'esc-cd vazio'));
  d.dias.forEach((x, i) => {
    const c = escContar(i, l);
    const b = el('button', 'esc-cd' + (x.fim || x.feriado ? ' fim' : '') + (x.iso === d.hoje ? ' hoje' : '') + (x.iso === esc.dia ? ' sel' : '')); b.type = 'button';
    const top = el('span', 'esc-cn'); top.appendChild(el('b', '', String(+x.iso.slice(8, 10)))); if (x.feriado) top.appendChild(el('em', '', 'Feriado')); else if (x.iso === d.hoje) top.appendChild(el('em', '', 'Hoje')); b.appendChild(top);
    const ch = el('span', 'esc-cc');
    [['trab', c.trab], ['extra', c.extra], ['folga', c.folga + c.dayoff], ['ferias', c.ferias + c.afast]].forEach(([k, v]) => {
      if (!v) return; const s = el('span', 'esc-b t-' + k); s.appendChild(el('i', '', ({ trab: 'T', extra: 'EX', folga: 'F', ferias: 'FÉR' })[k])); s.appendChild(document.createTextNode(String(v))); ch.appendChild(s);
    });
    b.appendChild(ch);
    const tot = l.length, at = c.trab + c.extra;
    const bar = el('span', 'esc-cbar'); const fi = el('i'); fi.style.width = (tot ? Math.round(at / tot * 100) : 0) + '%'; bar.appendChild(fi); b.appendChild(bar);
    b.setAttribute('aria-label', ESC_SEM[x.sem] + ' ' + escDiaBR(x.iso) + (x.feriado ? ', feriado' : '') + ': ' + c.trab + ' trabalhando, ' + c.extra + ' extra, ' + (c.folga + c.dayoff) + ' folga ou day off, ' + (c.ferias + c.afast) + ' férias ou afastados');
    b.onclick = () => { esc.dia = x.iso; escDesenhar(); };
    g.appendChild(b);
  });
  pn.appendChild(g); box.appendChild(pn);
}
// painel do dia: quem está em cada situação
function escPainelDia(box) {
  const d = esc.dados, i = d.dias.findIndex(x => x.iso === esc.dia); if (i < 0) return;
  const x = d.dias[i], l = escPessoas();
  const pn = el('section', 'tpanel esc-dia'); pn.setAttribute('aria-label', 'Escala do dia');
  const h = el('div', 'tp-h');
  h.innerHTML = '<span class="tp-ic" aria-hidden="true">' + ic('users') + '</span>';
  const tt = el('div', 'tp-tt'); tt.appendChild(el('h2', '', ESC_SEM[x.sem] + ', ' + escDiaBR(x.iso) + (x.iso === d.hoje ? ' · hoje' : '')));
  tt.appendChild(el('p', '', x.feriado ? 'Feriado (muitas folgas na escala)' : x.fim ? 'Fim de semana' : 'Dia útil')); h.appendChild(tt);
  const nv = el('div', 'esc-dnav');
  const pv = el('button', 'esc-nav'); pv.type = 'button'; pv.innerHTML = ic('chev'); pv.setAttribute('aria-label', 'Dia anterior'); pv.disabled = i === 0; pv.onclick = () => { esc.dia = d.dias[i - 1].iso; escDesenhar(); };
  const nx = el('button', 'esc-nav'); nx.type = 'button'; nx.innerHTML = ic('chev'); nx.setAttribute('aria-label', 'Próximo dia'); nx.disabled = i === d.dias.length - 1; nx.onclick = () => { esc.dia = d.dias[i + 1].iso; escDesenhar(); };
  nv.appendChild(pv); nv.appendChild(nx); h.appendChild(nv);
  pn.appendChild(h);
  const cols = el('div', 'esc-cols');
  ESC_TIPOS.forEach(([k, n]) => {
    const ps = l.filter(p => (p.t[i] || 'vazio') === k); if (!ps.length) return;
    const c = el('div', 'esc-col');
    const hh = el('div', 'esc-colh'); hh.appendChild(el('i', 'esc-cor t-' + k)); hh.appendChild(el('b', '', n)); hh.appendChild(el('span', '', String(ps.length))); c.appendChild(hh);
    ps.forEach(p => {
      const it = el('div', 'esc-pi');
      const av = el('span', 'tp-av', iniciais(p.nome)); av.style.setProperty('--h', tpHue(p.nome)); av.setAttribute('aria-hidden', 'true'); it.appendChild(av);
      const nb = el('span', 'esc-nb'); nb.appendChild(el('b', '', tc(p.nome))); nb.appendChild(el('small', '', (p.c[i] || 'sem código') + (p.sup ? ' · ' + tc(p.sup) : ''))); it.appendChild(nb);
      c.appendChild(it);
    });
    cols.appendChild(c);
  });
  if (!cols.children.length) cols.appendChild(el('div', 'tp-vazio', 'Ninguém com esse filtro neste dia.'));
  pn.appendChild(cols); box.appendChild(pn);
}
$('ePrev').onclick = () => { const m = esc.dados.meses, i = m.indexOf(esc.mes); if (i > 0) escCarregar(m[i - 1]); };
$('eNext').onclick = () => { const m = esc.dados.meses, i = m.indexOf(esc.mes); if (i >= 0 && i < m.length - 1) escCarregar(m[i + 1]); };
$('eHoje').onclick = () => { const h = esc.dados && esc.dados.hoje; if (!h) return; esc.dia = h; if (esc.mes !== h.slice(0, 7)) escCarregar(h.slice(0, 7)); else escDesenhar(); };
$('eFechar').onclick = () => $('dlgEscala').close();
$('dlgEscala').addEventListener('close', () => { if (typeof sideAtualizar === 'function') sideAtualizar(); });
document.querySelectorAll('.escalabtn').forEach(b => b.addEventListener('click', () => abrirEscala(b)));
