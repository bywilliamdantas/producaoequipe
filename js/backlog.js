/* ============ BACKLOG (aba Base_Abertos) ============ */
const BL_K = 'dp_blk_v1';
const EMP_H = { GERAL: 265, INFOLINK: 215, DNET: 28, GIGANET: 160, JEBNET: 330, EMX: 190 };
const EMP_BASE = ['GERAL', 'INFOLINK', 'DNET', 'GIGANET', 'JEBNET'];
const CATS = [
  { k: 'pend',   n: 'Pendências',        s: 'Pend.',   i: 'clock',  h: 35 },
  { k: 'inst',   n: 'Instalações',       s: 'Inst.',   i: 'bars',   h: 215 },
  { k: 'transf', n: 'Transferências',    s: 'Transf.', i: 'swap',   h: 280 },
  { k: 'retrab', n: 'Retrabalhos',       s: 'Retrab.', i: 'redo',   h: 350 },
  { k: 'serv',   n: 'Serviço',           s: 'Serviço', i: 'wrench', h: 170 },
  { k: 'reativ', n: 'Reativação',        s: 'Reativ.', i: 'power',  h: 130 },
  { k: 'troca',  n: 'Troca de roteador', s: 'Troca',   i: 'wifi',   h: 195 },
  { k: 'repet',  n: 'Repetidor',         s: 'Repet.',  i: 'signal', h: 50 },
  { k: 'outros', n: 'Outros',            s: 'Outros',  i: 'dots',   h: 225 }
];
const catDe = k => CATS.find(c => c.k === k) || CATS[CATS.length - 1];
const AGB = [{ n: 'Até 1 dia', h: 48 }, { n: '1 a 3 dias', h: 30 }, { n: '3 a 6 dias', h: 12 }, { n: 'Mais de 6 dias', h: 350 }];
const SIT_N = { atraso: 'Em atraso', atrplay: 'Atrasadas em play', atrfora: 'Atrasadas fora do play', prio: 'Prioridades', play: 'Em play', fila: 'Sem técnico', venc4: 'Vencem em 4h' };
const ST_H = { 'abertura': 215, 'andamento': 160, 'agendado': 190, 'reagendado': 38, 'remarcacao': 18, 'tratamento infra': 280, 'inviabilidade tecnica': 350 };

const bl = Object.assign({ emp: 'GERAL', ordem: 'atraso' }, store.get(BL_K, {}));
Object.assign(bl, { f: {}, busca: '', limite: 30, verCid: false, verTec: false, dados: null, itens: [], cidN: {}, ultima: 0, carregando: false, now: Date.now() });
const blSalvar = () => store.set(BL_K, { emp: bl.emp, ordem: bl.ordem, sup: bl.f.sup || '' });
{ const sv = store.get(BL_K, {}).sup; if (Array.isArray(sv) && sv.length) bl.f.sup = sv; }
const emBacklog = () => document.body.classList.contains('v-blk');
const pct1 = n => n.toFixed(1).replace('.', ',') + '%';
const hueDe = (s, mapa) => { const k = semAcento(s); if (mapa && mapa[k] != null) return mapa[k]; let h = 0; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return (h * 47) % 360; };
const empH = e => EMP_H[e] != null ? EMP_H[e] : hueDe(e);
const empNome = e => e === 'GERAL' ? 'Geral' : e;

function dur(ms) {
  const m = Math.max(1, Math.floor(Math.abs(ms) / 60000));
  if (m < 60) return m + ' min';
  const h = Math.floor(m / 60);
  if (h < 24) return h + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : '');
  const d = Math.floor(h / 24);
  return d + 'd' + (h % 24 ? ' ' + (h % 24) + 'h' : '');
}
function fmtFull(ms) {
  if (!ms) return '—';
  const p = {};
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms)).forEach(x => p[x.type] = x.value);
  return p.day + '/' + p.month + '/' + p.year + ' ' + p.hour + ':' + p.minute;
}

// OS com prazo nas próximas 4 horas e ainda não atrasada
const vence4 = x => !x.atr && !!x.pz && x.pz > bl.now && x.pz - bl.now <= 4 * 3600e3;
function blPrep(x) {
  x.cidK = semAcento(x.cid).trim() || '_sem';
  x.cidN = x.cid ? tc(x.cid) : 'Sem cidade';
  x.stN = x.st || 'Sem status';
  x.tecK = x.fila ? '_fila' : (nk(x.resp) || '_fila');                  // chave do bloco Por técnico (fila = sem técnico)
  x.tecNome = x.fila ? 'Sem técnico' : (x.resp ? tc(x.resp) : 'Sem técnico');
  x.resp = x.resp || '';
  x._s = semAcento([x.id, x.cli, x.tipo, x.cid, x.bai, x.end, x.resp, x.emp, x.st, x.at, x.orig].join(' ')) + ' ' + (String(x.t1 || '') + String(x.t2 || '')).replace(/\D/g, '');
  return x;
}

/* ----- filtros cruzados: cada bloco ignora o próprio filtro, para mostrar as alternativas ----- */
function agBucket(x) {
  if (!x.atr) return null;
  const d = x.pz ? Math.max(0, bl.now - x.pz) / 864e5 : 0;
  return d < 1 ? '0' : d < 3 ? '1' : d < 6 ? '2' : '3';
}
const BLP = {
  cat: (x, v) => x.cat === v,
  st: (x, v) => x.stN === v,
  cid: (x, v) => x.cidK === v,
  tec: (x, v) => x.tecK === v,
  ag: (x, v) => agBucket(x) === v,
  sup: (x, v) => Array.isArray(v) ? v.includes(nk(x.sup)) : nk(x.sup) === nk(v),
  sit: (x, v) => v === 'atraso' ? !!x.atr : v === 'atrplay' ? !!x.atr && !!x.play : v === 'atrfora' ? !!x.atr && !x.play : v === 'prio' ? !!x.prio : v === 'play' ? !!x.play : v === 'fila' ? !!x.fila : v === 'venc4' ? vence4(x) : true
};
/* Busca: texto livre (protocolo, cliente, cidade, técnico, status, tipo...) e, opcionalmente, campo específico:
   status:atrasada   tipo:instalação   (valor com espaço entre aspas: tipo:"troca de endereço") */
function blBuscaParse(txt) {
  const r = { livre: '', status: [], tipo: [] };
  r.livre = semAcento(String(txt || '').replace(/\b(status|tipo):("[^"]*"|\S*)/gi, (m, k, v) => { v = semAcento(v.replace(/^"|"$/g, '')).trim(); if (v) r[k.toLowerCase()].push(v); return ' '; })).replace(/\s+/g, ' ').trim();
  return r;
}
const blBuscaOK = (x, b) =>
  (!b.livre || x._s.indexOf(b.livre) >= 0) &&
  b.status.every(v => semAcento(x.stN).indexOf(v) >= 0 || (v.length >= 4 && 'atrasada'.indexOf(v) === 0 && !!x.atr)) &&   // status:atrasada também pega a marca de atraso
  b.tipo.every(v => semAcento(x.tipo).indexOf(v) >= 0);
function blFiltrar(skip, semEmp) {
  const b = blBuscaParse(bl.busca);
  const ks = Object.keys(bl.f).filter(k => bl.f[k] && k !== skip);
  return bl.itens.filter(x =>
    (semEmp || bl.emp === 'GERAL' || x.emp === bl.emp) &&
    ks.every(k => BLP[k](x, bl.f[k])) &&
    blBuscaOK(x, b));
}
function agrupa(arr, key) {
  const m = new Map();
  arr.forEach(x => {
    const k = key(x); if (k == null) return;
    let g = m.get(k); if (!g) { g = { n: 0, a: 0 }; m.set(k, g); }
    g.n++; if (x.atr) g.a++;
  });
  return m;
}
function blEmpresas() {
  const ext = Array.from(new Set(bl.itens.map(x => x.emp))).filter(e => EMP_BASE.indexOf(e) < 0).sort();
  return EMP_BASE.concat(ext);
}
function blToggle(dim, v) {
  bl.f[dim] = bl.f[dim] === v ? '' : v;
  bl.limite = 30;
  blRender();
}

/* ----- carregamento ----- */
function blAviso(msg, retry) {
  const box = $('bAviso'); box.innerHTML = '';
  if (!msg) return;
  const b = el('div', 'banner', msg); b.setAttribute('role', 'alert');
  if (retry) { const bt = el('button', '', 'Tentar de novo'); bt.type = 'button'; bt.onclick = () => carregarBacklog(); b.appendChild(bt); }
  box.appendChild(b);
}
function blEsqueleto() {
  $('bEmps').innerHTML = ''; $('bKpis').innerHTML = '';
  for (let i = 0; i < 5; i++) { const s = el('div', 'skelb'); if (i === 0) s.style.gridColumn = '1/-1'; $('bEmps').appendChild(s); }
}
// coloca uma resposta do backlog (nova ou guardada) em uso
function blAplicar(j) {
  bl.dados = j;
  bl.itens = j.itens.map(blPrep);
  bl.cidN = {}; bl.tecN = {}; bl.itens.forEach(x => { bl.cidN[x.cidK] = x.cidN; bl.tecN[x.tecK] = x.tecNome; });
}
async function carregarBacklog() {
  if (bl.carregando || !state.cred) return;
  bl.carregando = true;
  document.body.classList.add('loading');
  if (!bl.dados) {
    const g = lcLer(lcKeyBlk(), false);
    if (g) { definirUsuario(g.d.usuario); blAplicar(g.d); bl.dadosEm = g.t; bl.doCache = true; blRender(); }
    else blEsqueleto();
  }
  blAviso('');
  blFrescor();
  await resolverUrl();
  if (!urlValida(SCRIPT_URL)) {
    bl.carregando = false; document.body.classList.remove('loading');
    $('bEmps').innerHTML = '';
    blAviso('Falta configurar a URL do Apps Script no arquivo index.html.');
    return;
  }
  const q = qAuth(new URLSearchParams({ acao: 'backlog' }));
  if (bl.f.sup && bl.f.sup.length) q.set('sups', (Array.isArray(bl.f.sup) ? bl.f.sup : [bl.f.sup]).join('|'));   // filtro de equipes aplicado no servidor
  q.set('leve', '1');     // OS sem a descrição (vem ao abrir a OS) e sem a lista de concluídos (vem ao clicar no KPI)
  try {
    const j = await postar(q, 60000);
    if (tratarEspecial(j)) { bl.carregando = false; document.body.classList.remove('loading'); return; }
    if (!j || !j.ok) throw new Error((j && j.error) || 'Resposta inválida.');
    if (!Array.isArray(j.itens)) throw new Error('O Apps Script ainda está na versão antiga. Cole o novo Code.gs e publique uma nova versão da implantação.');
    if (j.usuario) definirUsuario(j.usuario);
    lcGravar(lcKeyBlk(), j, LC + lcUser() + ':blk:');                 // guarda a resposta crua (antes de blPrep acrescentar campos de busca)
    blAplicar(j);
    bl.ultima = Date.now(); bl.offline = false; bl.dadosEm = bl.ultima; bl.doCache = false;
    blRender();
  } catch (e) {
    if (!bl.dados) { $('bEmps').innerHTML = ''; }
    const abortou = e && e.name === 'AbortError';
    const rede = abortou || !e || !e.message || e.message === 'Failed to fetch';
    bl.offline = !!(bl.dados && rede);
    if (bl.dados && rede) blAviso('Sem conexão, mostrando dados de ' + hhmm(bl.dadosEm) + '.', true);
    else blAviso(abortou ? 'A conexão demorou demais.' : (e && e.message && e.message !== 'Failed to fetch' ? e.message : 'Não foi possível carregar o backlog.'), true);
  } finally {
    bl.carregando = false;
    document.body.classList.remove('loading');
    blFrescor();
  }
}

/* ----- banner de atualização ----- */
function blModo() {
  const m = $('bModo'), d = bl.dados; if (!d) return;
  // mesma régua da produção: até 30 min verde, 31 a 60 laranja, acima de 60 vermelho (se Sincronismo!B1 existir)
  const ms = d.abertosAtualizadoMs, idade = ms ? (Date.now() - Number(ms)) / 60000 : null;
  const nivel = idade == null || isNaN(idade) ? '' : idade <= 30 ? '' : idade <= 60 ? ' sync-warn' : ' sync-bad';
  m.innerHTML = ''; m.className = 'modo hoje' + nivel;
  m.appendChild(el('span', 'dot'));
  const mi = el('span', 'mi'); mi.innerHTML = ic('stack'); m.appendChild(mi);
  const t = el('div', 'mt');
  t.appendChild(el('b', '', 'OS em aberto'));
  const up = el('span', 'up');
  up.appendChild(document.createTextNode('Atualizado em '));
  up.appendChild(el('em', '', fmtStamp(ms) || d.atualizado || '--'));
  t.appendChild(up); m.appendChild(t);
  const sd2 = chipDefasado(bl.ultima); if (sd2) m.appendChild(sd2);
  const v = el('span', 'live');
  v.innerHTML = ic('refresh') + (idade != null && !isNaN(idade) ? 'há ' + (idade < 1 ? '<1' : idade < 60 ? Math.floor(idade) : Math.floor(idade / 60) + 'h' + String(Math.floor(idade % 60)).padStart(2, '0')) + (idade < 60 ? ' min' : '') : 'Ao vivo');
  m.appendChild(v);
}

/* ----- desenho ----- */
function blRender() {
  const d = bl.dados; if (!d) return;
  bl.now = Date.now();
  blFrescor();
  if (blEmpresas().indexOf(bl.emp) < 0) bl.emp = 'GERAL';
  // supervisor salvo que não existe mais: remove o filtro
  if (bl.f.sup) { const ok = blSupervisores().map(nk), f = (Array.isArray(bl.f.sup) ? bl.f.sup : [nk(bl.f.sup)]).filter(k => ok.includes(k)); bl.f.sup = f.length ? f : ''; }
  const totEmp = bl.itens.filter(x => (bl.emp === 'GERAL' || x.emp === bl.emp) && (!bl.f.sup || BLP.sup(x, bl.f.sup))).length;
  $('bTitulo').textContent = ehTec() ? 'Minhas OS' : 'Backlog';
  $('bSub').textContent = ehTec()
    ? 'Agendadas para você' + (bl.emp === 'GERAL' ? '' : ' · ' + empNome(bl.emp)) + ' · ' + totEmp + ' OS'
    : (bl.emp === 'GERAL' ? 'Todas as empresas' : empNome(bl.emp)) + (bl.f.sup ? ' · ' + supResumo(bl.f.sup, blSupervisores()) : '') + ' · ' + totEmp + ' OS abertas';
  $('bFiltBtn').classList.toggle('on', !!bl.f.sup); $('bMenuBtn').classList.toggle('on', !!bl.f.sup);
  blSalvar();
  blEmps(); blKpis(); blPrio(); blChips(); blStrip();
  blTipo(); blStatus(); blAging(); blCidades(); blTecnicos(); blMatriz(); blLista(); blModo();
  tituloAba(); botaoNotif(); notificarVencimentos();
  $('bOrdem').value = bl.ordem;
  bnavAtualizar();
}

/* ----- filtro de supervisor do Backlog ----- */
function blSupervisores() {
  const d = bl.dados && bl.dados.supervisores;
  const l = Array.isArray(d) && d.length ? d : Array.from(new Set(bl.itens.map(x => x.sup).filter(Boolean)));
  return l.slice().sort((a, b) => a.localeCompare(b, 'pt-BR'));
}
$('bFiltBtn').onclick = () => {
  bfSel = new Set(Array.isArray(bl.f.sup) ? bl.f.sup : []);
  mselDesenhar($('bfBox'), blSupervisores(), bfSel);
  abrirDlg($('dlgBFiltro'));
};
$('bfFechar').onclick = () => $('dlgBFiltro').close();
$('bfLimpar').onclick = () => { bfSel.clear(); mselDesenhar($('bfBox'), blSupervisores(), bfSel); };
$('bfForm').addEventListener('submit', () => {
  const antes = JSON.stringify(bl.f.sup || []);
  bl.f.sup = bfSel.size ? Array.from(bfSel) : ''; bl.limite = 30;
  setTimeout(() => { if (antes !== JSON.stringify(bl.f.sup || [])) carregarBacklog(); else blRender(); }, 0);   // o filtro é aplicado no servidor
});

function blEmps() {
  const base = blFiltrar(null, true), box = $('bEmps'); box.innerHTML = '';
  blEmpresas().forEach(e => {
    const l = e === 'GERAL' ? base : base.filter(x => x.emp === e);
    const tot = l.length, at = l.filter(x => x.atr).length, pc = tot ? at / tot * 100 : 0;
    const b = el('button', 'ecard' + (e === 'GERAL' ? ' geral' : '') + (bl.emp === e ? ' on' : '')); b.type = 'button';
    b.style.setProperty('--h', empH(e));
    b.setAttribute('aria-pressed', String(bl.emp === e));
    b.setAttribute('aria-label', empNome(e) + ': ' + tot + ' OS, ' + at + ' em atraso');
    b.appendChild(el('span', 'en', empNome(e)));
    b.appendChild(el('b', 'ev', String(tot)));
    const ea = el('span', 'ea'); ea.innerHTML = ic('alert'); ea.appendChild(document.createTextNode(at + ' em atraso · ' + pct1(pc))); b.appendChild(ea);
    const eb = el('i', 'eb'), u = el('u'); u.style.width = pc.toFixed(1) + '%'; eb.appendChild(u); b.appendChild(eb);
    b.onclick = () => { bl.emp = (bl.emp === e && e !== 'GERAL') ? 'GERAL' : e; blSalvar(); bl.limite = 30; blRender(); };
    box.appendChild(b);
  });
}

function blKpis() {
  const l = blFiltrar(), tot = l.length, at = l.filter(x => x.atr).length, pl = l.filter(x => x.play).length, fi = l.filter(x => x.fila).length;
  const ch = bl.dados.concluidosHoje;
  const defs = [
    ['', 'stack', String(tot), 'OS abertas'],
    ['bad dest', 'alert', String(at), 'Em atraso'],
    ['warn dest', 'percent', tot ? pct1(at / tot * 100) : '0%', 'Taxa de atraso'],
    ['ok', 'play', String(pl), 'Em play'],
    ['inst', 'queue', String(fi), 'Sem técnico'],
    ['pur', 'check', ch == null ? '--' : String(ch), 'Concluídos hoje']
  ];
  const box = $('bKpis'); box.innerHTML = '';
  const temLista = ch != null && (Array.isArray(bl.dados.concluidosHojeItens) || bl.dados.concluidosHojeDet === true);   // Code.gs antigo: só o número, sem clique
  defs.forEach(([c, i, v, lb]) => {
    const k = el('div', 'kpi' + (c ? ' ' + c : '')); k.innerHTML = ic(i);
    k.appendChild(el('b', '', v)); k.appendChild(el('span', '', lb));
    if (c === 'pur' && temLista) {
      k.classList.add('clk');
      k.setAttribute('role', 'button'); k.tabIndex = 0;
      k.title = 'Ver OS concluídas hoje';
      k.setAttribute('aria-label', 'Concluídos hoje: ' + v + '. Ver a lista de OS');
      k.addEventListener('click', abrirConcluidosHoje);
      k.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirConcluidosHoje(); } });
    }
    box.appendChild(k);
  });
}

function blChips() {
  const l = blFiltrar('sit'), box = $('bChips'); box.innerHTML = '';
  const defs = [['todas', 'Todas', 'list', l.length], ['atraso', 'Em atraso', 'alert', l.filter(x => x.atr).length],
    ['atrplay', 'Atrasadas em play', 'play', l.filter(x => x.atr && x.play).length],
    ['atrfora', 'Atrasadas fora do play', 'stop', l.filter(x => x.atr && !x.play).length]]
    .concat(bl.dados && bl.dados.prioOk ? [['prio', 'Prioridades', 'star', l.filter(x => x.prio).length]] : [])
    .concat([['play', 'Em play', 'play', l.filter(x => x.play).length], ['fila', 'Sem técnico', 'queue', l.filter(x => x.fila).length],
    ['venc4', 'Vencem em 4h:', 'clock', l.filter(vence4).length]]);
  defs.forEach(([s, n, i, c]) => {
    const on = s === 'todas' ? !bl.f.sit : bl.f.sit === s;
    const b = el('button', 'chp' + (on ? ' on' : '')); b.type = 'button'; b.dataset.s = s; b.setAttribute('aria-pressed', String(on));
    b.innerHTML = ic(i); b.appendChild(document.createTextNode(n)); b.appendChild(el('b', '', String(c)));
    b.onclick = () => { bl.f.sit = s === 'todas' || bl.f.sit === s ? '' : s; bl.limite = 30; blRender(); };
    box.appendChild(b);
  });
}

function facetaNome(k, v) {
  return k === 'cat' ? catDe(v).n : k === 'st' ? v : k === 'cid' ? (bl.cidN[v] || v) : k === 'tec' ? (v === '_fila' ? 'Sem técnico' : 'Técnico: ' + ((bl.tecN && bl.tecN[v]) || v)) : k === 'ag' ? 'Atraso: ' + AGB[+v].n : k === 'sup' ? 'Equipe: ' + supResumo(v, blSupervisores()) : SIT_N[v] || v;
}
function limparTudo() {
  bl.f = {}; bl.busca = ''; $('bBusca').value = ''; bl.limite = 30; blRender();
}
function blStrip() {
  const box = $('bStrip'); box.innerHTML = '';
  const ativos = Object.keys(bl.f).filter(k => bl.f[k] && !(k === 'sit' && bl.f[k] === 'todas'));
  if (!ativos.length && !bl.busca.trim()) return;
  const cnt = el('span', 'cnt'); cnt.appendChild(el('b', '', String(blFiltrar().length))); cnt.appendChild(document.createTextNode(' OS no filtro')); box.appendChild(cnt);
  ativos.forEach(k => {
    const c = el('button', 'fchip'); c.type = 'button';
    c.appendChild(document.createTextNode(facetaNome(k, bl.f[k]))); c.insertAdjacentHTML('beforeend', ic('x'));
    c.setAttribute('aria-label', 'Remover filtro ' + facetaNome(k, bl.f[k]));
    c.onclick = () => { bl.f[k] = ''; bl.limite = 30; blRender(); };
    box.appendChild(c);
  });
  const lp = el('button', 'fbtn', 'Limpar'); lp.type = 'button'; lp.onclick = limparTudo; box.appendChild(lp);
  const go = el('button', 'fbtn go', 'Ver lista'); go.type = 'button'; go.onclick = () => $('bLista').scrollIntoView({ behavior: 'smooth', block: 'start' }); box.appendChild(go);
}

function bRow(o) {
  const b = el('button', 'brow' + (o.on ? ' on' : '') + (o.dim ? ' dim' : '') + (!o.n ? ' zero' : '')); b.type = 'button';
  b.style.setProperty('--h', o.h); b.setAttribute('aria-pressed', String(!!o.on));
  const bi = el('span', 'bi'); if (o.ic) bi.innerHTML = ic(o.ic); else bi.appendChild(el('i', 'dot')); b.appendChild(bi);
  b.appendChild(el('span', 'bn', o.nome));
  const bv = el('span', 'bv');
  if (o.a > 0) { const at = el('span', 'at'); at.title = 'Em atraso'; at.innerHTML = ic('alert'); at.appendChild(document.createTextNode(String(o.a))); bv.appendChild(at); }
  bv.appendChild(el('b', '', String(o.n))); b.appendChild(bv);
  const bb = el('span', 'bb'), u = el('u'); u.style.width = (o.n && o.max ? Math.max(3, o.n / o.max * 100) : 0).toFixed(1) + '%'; bb.appendChild(u); b.appendChild(bb);
  b.onclick = o.click; return b;
}

function blTipo() {
  const l = blFiltrar('cat'), g = agrupa(l, x => x.cat), box = $('bTipo'); box.innerHTML = '';
  $('bTipoN').textContent = l.length + ' OS';
  const rows = CATS.filter(c => c.k !== 'outros' || g.has('outros') || bl.f.cat === 'outros');
  const max = Math.max(1, ...rows.map(c => (g.get(c.k) || { n: 0 }).n));
  rows.forEach(c => {
    const v = g.get(c.k) || { n: 0, a: 0 };
    box.appendChild(bRow({ h: c.h, ic: c.i, nome: c.n, n: v.n, a: v.a, max, on: bl.f.cat === c.k, dim: !!bl.f.cat && bl.f.cat !== c.k, click: () => blToggle('cat', c.k) }));
  });
}

function blStatus() {
  const l = blFiltrar('st'), g = agrupa(l, x => x.stN), box = $('bSt'); box.innerHTML = '';
  $('bStN').textContent = l.length + ' OS';
  const ent = Array.from(g.entries()).sort((a, b) => b[1].n - a[1].n);
  if (bl.f.st && !g.has(bl.f.st)) ent.push([bl.f.st, { n: 0, a: 0 }]);
  if (!ent.length) { box.appendChild(el('div', 'bempty', 'Nenhuma OS neste filtro.')); return; }
  const bar = el('div', 'sbar');
  ent.filter(e => e[1].n).forEach(([k, v]) => { const i = el('i'); i.style.flex = String(v.n); i.style.setProperty('--h', hueDe(k, ST_H)); i.title = k + ': ' + v.n; bar.appendChild(i); });
  box.appendChild(bar);
  const max = Math.max(1, ent[0][1].n);
  ent.forEach(([k, v]) => box.appendChild(bRow({ h: hueDe(k, ST_H), nome: k, n: v.n, a: v.a, max, on: bl.f.st === k, dim: !!bl.f.st && bl.f.st !== k, click: () => blToggle('st', k) })));
}

function blAging() {
  const l = blFiltrar('ag').filter(x => x.atr), box = $('bAg'); box.innerHTML = '';
  $('bAgN').textContent = l.length + ' em atraso';
  if (!l.length && !bl.f.ag) { box.appendChild(el('div', 'bempty', 'Nenhuma OS em atraso neste filtro.')); return; }
  const cont = [0, 0, 0, 0]; l.forEach(x => { cont[+agBucket(x)]++; });
  const max = Math.max(1, ...cont), wrap = el('div', 'age');
  AGB.forEach((a, i) => {
    const b = el('button', 'agc' + (bl.f.ag === String(i) ? ' on' : '') + (bl.f.ag && bl.f.ag !== String(i) ? ' dim' : '')); b.type = 'button';
    b.style.setProperty('--h', a.h); b.setAttribute('aria-pressed', String(bl.f.ag === String(i)));
    b.appendChild(el('b', '', String(cont[i])));
    const c = el('i', 'col'); c.style.height = (cont[i] ? Math.max(8, cont[i] / max * 96) : 4) + 'px'; b.appendChild(c);
    b.appendChild(el('span', '', a.n));
    b.onclick = () => blToggle('ag', String(i));
    wrap.appendChild(b);
  });
  box.appendChild(wrap);
}

function blCidades() {
  const l = blFiltrar('cid'), g = agrupa(l, x => x.cidK), box = $('bCid'); box.innerHTML = '';
  const ent = Array.from(g.entries()).sort((a, b) => b[1].n - a[1].n || (bl.cidN[a[0]] || '').localeCompare(bl.cidN[b[0]] || '', 'pt-BR'));
  $('bCidN').textContent = ent.length + (ent.length === 1 ? ' cidade' : ' cidades');
  if (!ent.length) { box.appendChild(el('div', 'bempty', 'Nenhuma OS neste filtro.')); return; }
  const TOP = 8;
  let show = bl.verCid ? ent : ent.slice(0, TOP);
  if (!bl.verCid && bl.f.cid && !show.some(e => e[0] === bl.f.cid)) { const s = ent.find(e => e[0] === bl.f.cid); if (s) show = show.concat([s]); }
  const max = Math.max(1, ent[0][1].n);
  show.forEach(([k, v]) => box.appendChild(bRow({ h: 200, ic: 'pin', nome: bl.cidN[k] || k, n: v.n, a: v.a, max, on: bl.f.cid === k, dim: !!bl.f.cid && bl.f.cid !== k, click: () => blToggle('cid', k) })));
  if (ent.length > TOP) {
    const m = el('button', 'bmore', bl.verCid ? 'Ver menos' : 'Ver todas (' + ent.length + ')'); m.type = 'button';
    m.onclick = () => { bl.verCid = !bl.verCid; blCidades(); }; box.appendChild(m);
  }
}

function blTecnicos() {
  const sec = $('bTecSec');
  if (ehTec()) { sec.hidden = true; return; }          // o técnico só tem as próprias OS
  sec.hidden = false;
  const l = blFiltrar('tec'), g = agrupa(l, x => x.tecK), box = $('bTec'); box.innerHTML = '';
  const nome = k => k === '_fila' ? 'Sem técnico' : ((bl.tecN && bl.tecN[k]) || k);
  const ent = Array.from(g.entries()).sort((a, b) => b[1].n - a[1].n || nome(a[0]).localeCompare(nome(b[0]), 'pt-BR'));
  $('bTecN').textContent = ent.length + (ent.length === 1 ? ' responsável' : ' responsáveis');
  if (!ent.length) { box.appendChild(el('div', 'bempty', 'Nenhuma OS neste filtro.')); return; }
  const TOP = 8;
  let show = bl.verTec ? ent : ent.slice(0, TOP);
  if (!bl.verTec && bl.f.tec && !show.some(e => e[0] === bl.f.tec)) { const s = ent.find(e => e[0] === bl.f.tec); if (s) show = show.concat([s]); }
  const max = Math.max(1, ent[0][1].n);
  show.forEach(([k, v]) => box.appendChild(bRow({ h: k === '_fila' ? 190 : 215, ic: k === '_fila' ? 'queue' : 'wrench', nome: nome(k), n: v.n, a: v.a, max, on: bl.f.tec === k, dim: !!bl.f.tec && bl.f.tec !== k, click: () => blToggle('tec', k) })));
  if (ent.length > TOP) {
    const m = el('button', 'bmore', bl.verTec ? 'Ver menos' : 'Ver todos (' + ent.length + ')'); m.type = 'button';
    m.onclick = () => { bl.verTec = !bl.verTec; blTecnicos(); }; box.appendChild(m);
  }
}

function blMatriz() {
  const l = blFiltrar('cat', true), emps = blEmpresas(), box = $('bMx'); box.innerHTML = '';
  const cell = {}; let max = 1;
  l.forEach(x => { [x.emp, 'GERAL'].forEach(e => { const k = x.cat + '|' + e; cell[k] = (cell[k] || 0) + 1; if (e !== 'GERAL') max = Math.max(max, cell[k]); }); });
  const rows = CATS.filter(c => c.k !== 'outros' || emps.some(e => cell['outros|' + e]));
  const t = el('table', 'mx'); t.setAttribute('role', 'grid');
  const hr = el('tr'); hr.appendChild(el('th', '', 'Tipo'));
  emps.forEach(e => hr.appendChild(el('th', '', empNome(e)))); t.appendChild(el('thead')).appendChild(hr);
  const tb = el('tbody');
  const botao = (v, e, k) => {
    const td = el('td'), b = el('button', v ? '' : 'z', String(v)); b.type = 'button';
    if (v) { b.style.setProperty('--a', (e === 'GERAL' ? .1 + .25 * Math.min(1, v / (max * 3)) : .12 + .5 * v / max).toFixed(2)); b.style.setProperty('--c', empH(e)); }
    if (bl.emp === e && k && bl.f.cat === k) b.classList.add('on');
    b.setAttribute('aria-label', empNome(e) + (k ? ' · ' + catDe(k).n : ' · total') + ': ' + v);
    b.onclick = () => { const ja = bl.emp === e && k && bl.f.cat === k; bl.emp = e; blSalvar(); bl.f.cat = ja ? '' : (k || ''); bl.limite = 30; blRender(); };
    td.appendChild(b); return td;
  };
  rows.forEach(c => {
    const tr = el('tr'), n = el('td', 'cn'); n.innerHTML = '<span class="l"></span><span class="s"></span>';
    n.firstChild.textContent = c.n; n.lastChild.textContent = c.s; tr.appendChild(n);
    emps.forEach(e => tr.appendChild(botao(cell[c.k + '|' + e] || 0, e, c.k)));
    tb.appendChild(tr);
  });
  const sep = el('tr', 'sep'); sep.appendChild(el('td')); tb.appendChild(sep);
  const tot = el('tr', 'tot'); tot.appendChild(el('td', 'cn', 'Total'));
  const atr = el('tr'); atr.appendChild(el('td', 'cn', 'Em atraso'));
  emps.forEach(e => {
    const le = e === 'GERAL' ? l : l.filter(x => x.emp === e), a = le.filter(x => x.atr).length;
    const td = el('td'), b = el('button', '', String(le.length)); b.type = 'button';
    b.onclick = () => { bl.emp = e; blSalvar(); bl.f.cat = ''; bl.limite = 30; blRender(); };
    td.appendChild(b); tot.appendChild(td);
    const ta = el('td'), ba = el('button', 'at', String(a)); ba.type = 'button'; ba.tabIndex = -1;
    ta.appendChild(ba); atr.appendChild(ta);
  });
  tb.appendChild(tot); tb.appendChild(atr); t.appendChild(tb); box.appendChild(t);
}

/* ----- lista ----- */
const BIG = 9e15;
const SORTS = {
  atraso: (a, b) => (b.atr - a.atr) || ((a.pz == null ? BIG : a.pz) - (b.pz == null ? BIG : b.pz)),
  prazo: (a, b) => (a.pz == null ? BIG : a.pz) - (b.pz == null ? BIG : b.pz),
  antigas: (a, b) => (a.ab == null ? BIG : a.ab) - (b.ab == null ? BIG : b.ab),
  recentes: (a, b) => (b.ab || 0) - (a.ab || 0),
  cidade: (a, b) => a.cidN.localeCompare(b.cidN, 'pt-BR') || SORTS.atraso(a, b),
  tecnico: (a, b) => (a.fila - b.fila) || a.resp.localeCompare(b.resp, 'pt-BR') || SORTS.atraso(a, b)
};
function sitOS(x) {
  if (x.atr) return 'bad';
  if (x.pz && x.pz >= bl.now && x.pz - bl.now < 864e5) return 'warn';
  return 'ok';
}
function prazoTxt(x) {
  if (x.atr) return x.pz && x.pz < bl.now ? 'Atrasada há ' + dur(bl.now - x.pz) : 'Em atraso';
  if (!x.pz) return 'Sem prazo';
  return x.pz >= bl.now ? 'Vence em ' + dur(x.pz - bl.now) : 'Prazo ' + fmtStamp(x.pz);
}
function tecTxt(x) { return x.resp ? tc(x.resp) : 'Sem responsável'; }

// destaca o termo pesquisado sem innerHTML: só nós de texto e <mark> (ignora acentos e maiúsculas)
function realce(no, texto, termo) {
  texto = String(texto == null ? '' : texto);
  const q = semAcento(termo || '').trim();
  if (!q) { no.appendChild(document.createTextNode(texto)); return no; }
  let norm = ''; const mapa = [];
  for (let i = 0; i < texto.length; i++) { const n = semAcento(texto[i]); for (let k = 0; k < n.length; k++) { norm += n[k]; mapa.push(i); } }
  let pos = 0, ult = 0;
  while ((pos = norm.indexOf(q, pos)) >= 0) {
    const ini = mapa[pos], fim = mapa[pos + q.length - 1] + 1;
    if (ini >= ult) { if (ini > ult) no.appendChild(document.createTextNode(texto.slice(ult, ini))); no.appendChild(el('mark', 'hl', texto.slice(ini, fim))); ult = fim; }
    pos += q.length;
  }
  if (ult < texto.length) no.appendChild(document.createTextNode(texto.slice(ult)));
  return no;
}
const blTermos = () => blBuscaParse(bl.busca);
// vários termos no mesmo campo: destaca o primeiro que aparecer (sem innerHTML)
function realceVarios(no, texto, termos) {
  const t = (termos || []).filter(Boolean).find(v => semAcento(texto).indexOf(v) >= 0);
  return realce(no, texto, t || '');
}
function osCard(x) {
  const bt = blTermos();
  const s = sitOS(x), c = catDe(x.cat);
  const r = el('div', 'os ' + s + (x.prio ? ' prio' : '')); r.tabIndex = 0; r.setAttribute('role', 'button');
  r.setAttribute('aria-label', 'OS ' + x.id + ', ' + (x.cli || 'sem cliente') + ', ' + prazoTxt(x));
  const top = el('div', 'os-top');
  top.appendChild(realce(el('span', 'os-id'), '#' + x.id, bt.livre));
  const p = el('span', 'opill'); p.style.setProperty('--h', c.h); p.innerHTML = ic(c.i); p.appendChild(document.createTextNode(c.n)); top.appendChild(p);
  if (x.play) { const pl = el('span', 'os-play'); pl.title = 'Em play'; pl.innerHTML = ic('play'); top.appendChild(pl); }
  const et = el('span', 'etag', x.emp); et.style.setProperty('--h', empH(x.emp)); top.appendChild(et);
  r.appendChild(top);
  r.appendChild(realce(el('div', 'os-cli'), x.cli ? tc(x.cli) : 'Cliente não informado', bt.livre));
  const sub = el('div', 'os-sub'); sub.innerHTML = ic('pin'); sub.appendChild(realce(el('span'), [x.cidN !== 'Sem cidade' ? x.cidN : '', x.bai ? tc(x.bai) : ''].filter(Boolean).join(' · ') || 'Sem endereço', bt.livre)); r.appendChild(sub);
  r.appendChild(realceVarios(el('div', 'os-tipo'), x.tipo, bt.tipo.concat(bt.livre)));
  const bot = el('div', 'os-bot');
  const tg = el('span', 'tag ' + s); tg.innerHTML = ic(s === 'bad' ? 'alert' : 'clock'); tg.appendChild(document.createTextNode(prazoTxt(x))); bot.appendChild(tg);
  bot.appendChild(realceVarios(el('span', 'tag st'), x.stN, bt.status.concat(bt.livre)));
  if (x.atr) bot.appendChild(seloAtraso('tag'));
  if (x.prio) bot.appendChild(seloPrio('tag'));
  const tec = el('span', 'os-tec' + (x.fila ? ' fila' : '')); tec.innerHTML = ic(x.fila ? 'queue' : 'wrench'); tec.appendChild(realce(el('span'), tecTxt(x), bt.livre)); bot.appendChild(tec);
  r.appendChild(bot);
  const abrir = () => abrirOS(x);
  r.addEventListener('click', abrir);
  r.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } });
  return r;
}

function blLista() {
  const l = blFiltrar().slice().sort(SORTS[bl.ordem] || SORTS.atraso), box = $('bOs'); box.innerHTML = '';
  const n = Math.min(l.length, bl.limite);
  $('bListN').textContent = l.length ? 'Mostrando ' + n + ' de ' + l.length : '';
  if (!l.length) {
    const v = el('div', 'bempty', 'Nenhuma OS encontrada.');
    if (Object.keys(bl.f).some(k => bl.f[k]) || bl.busca.trim()) { const b = el('button', 'btn vz-btn', 'Limpar filtros'); b.type = 'button'; b.onclick = limparTudo; v.appendChild(b); }
    box.appendChild(v);
  }
  l.slice(0, n).forEach(x => box.appendChild(osCard(x)));
  const m = $('bMais'); m.hidden = l.length <= n;
  m.textContent = 'Mostrar mais ' + Math.min(30, l.length - n) + ' (restam ' + (l.length - n) + ')';
}
$('bMais').onclick = () => { bl.limite += 30; blLista(); };
const fmtDH = ms => { if (!ms) return ''; const p = {}; new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(Number(ms))).forEach(x => p[x.type] = x.value); return p.day + '/' + p.month + '/' + p.year + ' ' + p.hour + ':' + p.minute; };
// mesma lista filtrada e ordenada da tela (todas as OS, não só as que estão visíveis na página)
function csvBacklog() {
  const cab = ['protocolo', 'empresa', 'tipo', 'status', 'atraso', 'prazo', 'cliente', 'cidade', 'bairro', 'técnico'];
  const l = blFiltrar().slice().sort(SORTS[bl.ordem] || SORTS.atraso).map(x => [x.id, x.emp, x.tipo, x.stN, x.atr ? 'Sim' : 'Não', fmtDH(x.pz), x.cli ? tc(x.cli) : '', x.cid ? tc(x.cid) : '', x.bai ? tc(x.bai) : '', x.resp ? tc(x.resp) : 'Sem técnico']);
  return csvTexto(cab, l);
}
$('bCsv').onclick = () => { if (bl.dados) baixarCSV('backlog-' + dataHoje() + '.csv', csvBacklog()); };

/* ----- detalhe da OS ----- */
function resumoOS(x) {
  const end = [x.end, x.bai ? tc(x.bai) : '', x.cid ? tc(x.cid) : ''].filter(Boolean).join(', ');
  return ['OS #' + x.id, 'Tipo: ' + (x.tipo || '-'), 'Cliente: ' + (x.cli ? tc(x.cli) : '-'), 'Endereço: ' + (end || '-'),
    'Prazo: ' + (fmtDH(x.pz) || '-'), 'Status: ' + x.stN, 'Atraso: ' + (x.atr ? 'Sim' : 'Não'), 'Técnico: ' + tecTxt(x)].join('\n');
}
async function copiarTexto(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (_) {}
  try { const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;left:-999px'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (_) { return false; }
}
function abrirOS(x) {
  const s = sitOS(x), c = catDe(x.cat);
  $('oTipo').textContent = x.tipo || c.n;
  $('oSub').textContent = '#' + x.id + ' · ' + x.emp + ' · ' + c.n;
  const ch = $('oChips'); ch.innerHTML = '';
  const t1 = el('span', 'tag ' + s); t1.innerHTML = ic(s === 'bad' ? 'alert' : 'clock'); t1.appendChild(document.createTextNode(prazoTxt(x))); ch.appendChild(t1);
  ch.appendChild(el('span', 'tag st', x.stN));
  if (x.atr) ch.appendChild(seloAtraso('tag'));
  if (x.prio) ch.appendChild(seloPrio('tag'));
  if (x.play) { const p = el('span', 'tag ok'); p.innerHTML = ic('play'); p.appendChild(document.createTextNode('Em play')); ch.appendChild(p); }
  if (x.fila) { const f = el('span', 'tag st'); f.innerHTML = ic('queue'); f.appendChild(document.createTextNode('Sem técnico')); ch.appendChild(f); }

  const ac = $('oActs'); ac.innerHTML = '';
  const digs = v => String(v || '').replace(/\D/g, '');
  const tel = digs(x.t1) || digs(x.t2);
  const link = (cls, icone, txt, href) => { const a = el('a', 'oact ' + cls); a.innerHTML = ic(icone); a.appendChild(document.createTextNode(txt)); a.href = href; if (/^https/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; } ac.appendChild(a); };
  if (tel.length >= 10) {
    link('', 'phone', 'Ligar', 'tel:' + tel);
    link('wa', 'chat', 'WhatsApp', 'https://wa.me/' + (tel.length <= 11 ? '55' + tel : tel));
  }
  const endTxt = [x.end, x.bai ? tc(x.bai) : '', x.cid ? tc(x.cid) : ''].filter(Boolean).join(', ');
  if (x.lat != null && x.lon != null) link('mp', 'pin', 'Mapa', 'https://www.google.com/maps/search/?api=1&query=' + x.lat + ',' + x.lon);
  else if (endTxt) link('mp', 'pin', 'Mapa', 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(endTxt));

  { // Etapa 14c: copia o resumo e, se o aparelho suportar, abre o compartilhamento nativo (WhatsApp, etc.)
    const b = el('button', 'oact cp'); b.type = 'button'; b.innerHTML = ic('copy'); const tx = document.createTextNode('Copiar resumo'); b.appendChild(tx);
    b.onclick = async () => {
      const t = resumoOS(x), ok = await copiarTexto(t);
      tx.nodeValue = ok ? 'Copiado' : 'Não copiou'; b.classList.toggle('feito', ok);
      setTimeout(() => { tx.nodeValue = 'Copiar resumo'; b.classList.remove('feito'); }, 2000);
      if (navigator.share) { try { await navigator.share({ title: 'OS #' + x.id, text: t }); } catch (_) {} }
    };
    ac.appendChild(b);
  }
  const dl = $('oDet'); dl.innerHTML = '';
  const par = (k, v) => { if (v == null || v === '') return; dl.appendChild(el('dt', '', k)); dl.appendChild(el('dd', '', String(v))); };
  par('Cliente', x.cli ? tc(x.cli) : '');
  par('Telefone 1', x.t1); if (x.t2 && x.t2 !== x.t1) par('Telefone 2', x.t2);
  par('Endereço', endTxt);
  par('Aberta em', fmtFull(x.ab));
  par('Aberta há', x.ab ? dur(bl.now - x.ab) : '');
  par('Prazo', fmtFull(x.pz));
  par('Responsável', x.fila ? (x.resp ? tc(x.resp) + ' (fila)' : 'Sem responsável') : tc(x.resp));
  par('Aberta por', x.at ? tc(x.at) : '');
  par('Equipe', x.eq);
  par('Classificação', (x.cats || []).join(' › '));
  par('OS original', x.orig);
  const pb = $('oPrioBox'); pb.hidden = !(x.prio && x.pr);
  if (x.prio && x.pr) {
    const pd = $('oPrioDet'); pd.innerHTML = '';
    const pp = (k, v) => { if (v == null || v === '') return; pd.appendChild(el('dt', '', k)); pd.appendChild(el('dd', '', String(v))); };
    pp('Justificativa', x.pr.jus); pp('Pedido por', x.pr.sol); pp('Setor', x.pr.set);
    pp('Solicitada em', fmtFull(x.pr.dt) === '—' ? '' : fmtFull(x.pr.dt));
    if (x.pr.n > 1) pp('Pedidos de prioridade', x.pr.n);
    $('oPrioRel').textContent = x.pr.rel || ''; $('oPrioRel').hidden = !x.pr.rel;
  }
  const precisaDesc = x.desc === undefined && x.temDesc;     // resposta leve: a descrição vem do servidor
  $('oDescBox').hidden = !(x.desc || precisaDesc);
  $('oDesc').textContent = x.desc || '';
  $('oDescAux').innerHTML = '';
  $('osBox').scrollTop = 0;
  abrirDlg($('dlgOS'));
  if (precisaDesc) comCarregando($('oDescAux'), async ativo => {
    const j = await buscarServidor(qAuth(new URLSearchParams({ acao: 'os', id: x.id })));
    x.desc = j.desc || '';
    if (ativo()) { $('oDesc').textContent = x.desc; $('oDescBox').hidden = !x.desc; }
  });
}
$('oFechar').onclick = () => $('dlgOS').close();


/* ----- Prioridades no Backlog (aba Prioridades): pendentes, atendidas por dia e lista ----- */
const prSt = { aba: 'pend', dia: '' };
const prPend = () => blFiltrar('sit').filter(x => x.prio);                       // mesmos filtros dos chips
const prAtend = () => ((bl.dados && bl.dados.prioridades && bl.dados.prioridades.atend) || [])
  .filter(x => (bl.emp === 'GERAL' || x.emp === bl.emp) && (!bl.f.sup || BLP.sup(x, bl.f.sup)));
function isoMenos(n) {                                                           // dataHoje() menos n dias, yyyy-mm-dd
  const [y, m, d] = dataHoje().split('-').map(Number), t = new Date(Date.UTC(y, m - 1, d - n));
  return t.getUTCFullYear() + '-' + pad2(t.getUTCMonth() + 1) + '-' + pad2(t.getUTCDate());
}
const rotDia = iso => { const h = dataHoje(); return iso === h ? 'Hoje' : iso === isoMenos(1) ? 'Ontem' : iso.slice(8, 10) + '/' + iso.slice(5, 7); };
function blPrio() {
  const sec = $('bPrioSec'), d = bl.dados;
  if (!d || !d.prioOk) { sec.hidden = true; return; }
  sec.hidden = false;
  const pend = prPend(), atend = prAtend(), sp = d.prioridades || {}, hoje = dataHoje();
  $('bPrioN').textContent = pend.length + (pend.length === 1 ? ' pendente' : ' pendentes');
  const k = $('bPrioKpi'); k.innerHTML = '';
  const tile = (cls, v, lb, aba) => {
    const b = el('button', 'prt ' + cls); b.type = 'button'; b.appendChild(el('b', '', String(v))); b.appendChild(el('span', '', lb));
    b.setAttribute('aria-label', lb + ': ' + v + '. Ver lista'); b.onclick = () => abrirPrio(aba, ''); k.appendChild(b);
  };
  tile('pend', pend.length, 'Pendentes', 'pend');
  tile('bad', pend.filter(x => x.atr).length, 'Pendentes em atraso', 'pend');
  tile('ok', atend.filter(x => x.iso === hoje).length, 'Atendidas hoje', 'atend');
  tile('ok', atend.length, 'Atendidas (30 dias)', 'atend');
  if (!ehTec() && sp.semReg) tile('dim', sp.semReg, 'Sem registro', 'semreg');
  // atendidas por dia: últimos 7 dias
  const dias = []; for (let i = 6; i >= 0; i--) dias.push(isoMenos(i));
  const cont = dias.map(iso => atend.filter(x => x.iso === iso).length), max = Math.max(1, ...cont);
  $('bPrioCap').textContent = 'Atendidas por dia (últimos 7 dias)';
  const box = $('bPrioDia'); box.innerHTML = '';
  const wrap = el('div', 'age prdias');
  dias.forEach((iso, i) => {
    const b = el('button', 'agc'); b.type = 'button'; b.style.setProperty('--h', 280);
    b.setAttribute('aria-label', rotDia(iso) + ': ' + cont[i] + ' atendidas');
    b.appendChild(el('b', '', String(cont[i])));
    const c = el('i', 'col'); c.style.height = (cont[i] ? Math.max(8, cont[i] / max * 96) : 4) + 'px'; b.appendChild(c);
    b.appendChild(el('span', '', rotDia(iso)));
    b.onclick = () => abrirPrio('atend', iso);
    wrap.appendChild(b);
  });
  box.appendChild(wrap);
}
$('bPrioVer').onclick = () => abrirPrio('pend', '');
function prCard(x, rot, extra) {
  return cartaoOS({ tipo: x.tipo, protocolo: x.id, cliente: x.cli ? tc(x.cli) : '', cidade: x.cid ? tc(x.cid) : '', bairro: x.bai ? tc(x.bai) : '',
    tecnico: x.fila ? 'Sem técnico' : (x.resp || x.tec || ''), emp: x.emp, status: x.stN, atr: x.atr, prio: 1, pr: x.pr }, rot, extra);
}
function abrirPrio(aba, dia) { prSt.aba = aba; prSt.dia = dia || ''; prDesenhar(); $('prBox').scrollTop = 0; abrirDlg($('dlgPrio')); }
function prDesenhar() {
  const pend = prPend(), atend = prAtend(), sp = (bl.dados && bl.dados.prioridades) || {};
  const abas = [['pend', 'Pendentes', pend.length], ['atend', 'Atendidas', atend.length]];
  if (!ehTec()) abas.push(['semreg', 'Sem registro', sp.semReg || 0]);
  if (!abas.some(a => a[0] === prSt.aba)) prSt.aba = 'pend';
  const cb = $('prChips'); cb.innerHTML = '';
  abas.forEach(([k, n, c]) => {
    const b = el('button', 'chp' + (prSt.aba === k ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(prSt.aba === k));
    b.appendChild(document.createTextNode(n)); b.appendChild(el('b', '', String(c)));
    b.onclick = () => { prSt.aba = k; prSt.dia = ''; prDesenhar(); }; cb.appendChild(b);
  });
  const box = $('prLista'); box.innerHTML = '';
  const vazio = t => { const v = el('div', 'pvazio'); v.innerHTML = ic('star'); v.appendChild(el('b', '', t)); box.appendChild(v); };
  if (prSt.aba === 'pend') {
    $('prSub').textContent = pend.length + (pend.length === 1 ? ' prioridade pendente' : ' prioridades pendentes') + ' · ' + pend.filter(x => x.atr).length + ' em atraso';
    if (!pend.length) return vazio('Nenhuma prioridade pendente');
    pend.slice().sort(SORTS.atraso).forEach(x => {
      const c = prCard(x, 'Pendente', 'ag'); c.classList.add('clk'); c.tabIndex = 0; c.setAttribute('role', 'button');
      c.addEventListener('click', () => abrirOS(x));
      c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirOS(x); } });
      box.appendChild(c);
    });
  } else if (prSt.aba === 'atend') {
    const l = prSt.dia ? atend.filter(x => x.iso === prSt.dia) : atend;
    $('prSub').textContent = l.length + (l.length === 1 ? ' prioridade atendida' : ' prioridades atendidas') + (prSt.dia ? ' em ' + rotDia(prSt.dia) : ' nos últimos 30 dias') +
      (sp.atendCortado ? ' (lista cortada: faltam ' + sp.atendCortado + ')' : '');
    if (prSt.dia) { const lp = el('button', 'fbtn', 'Ver todos os dias'); lp.type = 'button'; lp.onclick = () => { prSt.dia = ''; prDesenhar(); }; box.appendChild(lp); }
    if (!l.length) return vazio('Nenhuma prioridade atendida');
    const g = new Map(); l.forEach(x => { if (!g.has(x.iso)) g.set(x.iso, []); g.get(x.iso).push(x); });
    Array.from(g.keys()).sort().reverse().forEach(iso => {
      const arr = g.get(iso), hd = el('div', 'chg'); hd.appendChild(el('b', '', rotDia(iso) + ' · ' + iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4))); hd.appendChild(el('span', '', arr.length + ' OS')); box.appendChild(hd);
      arr.forEach(x => box.appendChild(prCard(Object.assign({}, x, { cli: x.cli, stN: 'Concluído' }), 'Atendida', 'cc')));
    });
  } else {
    const l = sp.semRegItens || [];
    $('prSub').textContent = (sp.semReg || 0) + ' sem registro · ' + (sp.cancel || 0) + ' canceladas (não entram nas contas)';
    if (!l.length) return vazio('Nada sem registro');
    l.forEach(x => {
      const c = cartaoOS({ protocolo: x.id, tipo: 'Não está na base de abertos nem nos encerramentos', prio: 1, pr: x.pr }, 'Sem registro', 'ag'); box.appendChild(c);
    });
  }
}
$('prFechar').onclick = () => $('dlgPrio').close();

/* ----- Concluídos hoje (Backlog) ----- */
const chSt = { emp: 'GERAL', busca: '', cat: '', tec: '', cid: '', prio: false, verTec: false, verCid: false };
const chCat = p => p.cat || 'outros', chTec = p => nk(p.tecnico) || '_sem', chCid = p => semAcento(p.cidade).trim() || '_sem';
// cada bloco ignora o próprio filtro (skip), para mostrar as alternativas, igual ao Backlog
function chFiltrados(ignoraEmp, skip) {
  const q = semAcento(chSt.busca).trim();
  return (bl.dados.concluidosHojeItens || []).filter(p =>
    (ignoraEmp || chSt.emp === 'GERAL' || p.emp === chSt.emp) &&
    (skip === 'cat' || !chSt.cat || chCat(p) === chSt.cat) &&
    (skip === 'tec' || !chSt.tec || chTec(p) === chSt.tec) &&
    (skip === 'cid' || !chSt.cid || chCid(p) === chSt.cid) &&
    (skip === 'prio' || !chSt.prio || p.prio) &&
    (!q || semAcento([p.protocolo, p.cliente, p.cidade, p.tecnico, p.tipo].join(' ')).indexOf(q) >= 0));
}
function chTog(k, v) { chSt[k] = chSt[k] === v ? '' : v; chDesenhar(); }
function chSecao(titulo, icone, nota) {
  const s = el('section', 'bsec'), h = el('h2'); h.innerHTML = ic(icone); h.appendChild(document.createTextNode(titulo));
  if (nota) h.appendChild(el('small', '', nota));
  s.appendChild(h); const c = el('div'); s.appendChild(c); return { s: s, c: c };
}
function chTop(box, ent, nomeDe, icone, hue, chave, verKey) {          // linhas com "Ver todos", como Por técnico / Por cidade do Backlog
  const TOP = 8; let show = chSt[verKey] ? ent : ent.slice(0, TOP);
  if (!chSt[verKey] && chSt[chave] && !show.some(e => e[0] === chSt[chave])) { const x = ent.find(e => e[0] === chSt[chave]); if (x) show = show.concat([x]); }
  const max = Math.max(1, ent[0] ? ent[0][1] : 1);
  show.forEach(([k, n]) => box.appendChild(bRow({ h: hue(k), ic: icone(k), nome: nomeDe(k), n: n, a: 0, max: max, on: chSt[chave] === k, dim: !!chSt[chave] && chSt[chave] !== k, click: () => chTog(chave, k) })));
  if (ent.length > TOP) {
    const m = el('button', 'bmore', chSt[verKey] ? 'Ver menos' : 'Ver todos (' + ent.length + ')'); m.type = 'button';
    m.onclick = () => { chSt[verKey] = !chSt[verKey]; chDesenhar(); }; box.appendChild(m);
  }
}
function chContar(l, fn) { const m = new Map(); l.forEach(p => { const k = fn(p); m.set(k, (m.get(k) || 0) + 1); }); return m; }
function chDesenhar() {
  const todos = bl.dados.concluidosHojeItens || [], l = chFiltrados(false), base = chFiltrados(true);
  const total = bl.dados.concluidosHoje != null ? Number(bl.dados.concluidosHoje) : todos.length;
  const emps = ['GERAL'].concat(Array.from(new Set(todos.map(p => p.emp))).sort());
  if (emps.indexOf(chSt.emp) < 0) chSt.emp = 'GERAL';
  const filtrando = chSt.emp !== 'GERAL' || chSt.busca.trim() || chSt.cat || chSt.tec || chSt.cid || chSt.prio;
  $('chSub').textContent = (filtrando ? l.length + ' de ' + total : String(total)) + (total === 1 ? ' OS concluída hoje' : ' OS concluídas hoje') +
    (!filtrando && todos.length < total ? ' (mostrando ' + todos.length + ')' : '');
  const cb = $('chChips'); cb.innerHTML = '';
  emps.forEach(e => {
    const n = e === 'GERAL' ? base.length : base.filter(p => p.emp === e).length;
    const b = el('button', 'chp' + (chSt.emp === e ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(chSt.emp === e));
    b.appendChild(document.createTextNode(empNome(e))); b.appendChild(el('b', '', String(n)));
    b.onclick = () => { chSt.emp = e; chDesenhar(); };
    cb.appendChild(b);
  });
  // especificações das OS encerradas (clicar filtra a lista de baixo)
  const secs = $('chSecs'); secs.innerHTML = '';
  if (todos.length) {
    const lt = chFiltrados(false, 'cat'), gt = chContar(lt, chCat);                    // por tipo de OS
    const st = chSecao('Por tipo de OS', 'grid', lt.length + ' OS');
    const rows = CATS.filter(c => gt.has(c.k) || chSt.cat === c.k), maxT = Math.max(1, ...rows.map(c => gt.get(c.k) || 0));
    rows.forEach(c => st.c.appendChild(bRow({ h: c.h, ic: c.i, nome: c.n, n: gt.get(c.k) || 0, a: 0, max: maxT, on: chSt.cat === c.k, dim: !!chSt.cat && chSt.cat !== c.k, click: () => chTog('cat', c.k) })));
    if (!rows.length) st.c.appendChild(el('div', 'bempty', 'Nenhuma OS neste filtro.'));
    secs.appendChild(st.s);
    if (!ehTec()) {                                                                    // por técnico
      const le = chFiltrados(false, 'tec'), ge = chContar(le, chTec), nomes = {};
      le.forEach(p => { nomes[chTec(p)] = p.tecnico ? tc(p.tecnico) : 'Sem técnico'; });
      const ent = Array.from(ge.entries()).sort((a, b) => b[1] - a[1] || (nomes[a[0]] || '').localeCompare(nomes[b[0]] || '', 'pt-BR'));
      const sc = chSecao('Por técnico', 'wrench', ent.length + (ent.length === 1 ? ' responsável' : ' responsáveis'));
      if (ent.length) chTop(sc.c, ent, k => nomes[k] || k, k => k === '_sem' ? 'queue' : 'wrench', k => k === '_sem' ? 190 : 215, 'tec', 'verTec'); else sc.c.appendChild(el('div', 'bempty', 'Nenhuma OS neste filtro.'));
      secs.appendChild(sc.s);
    }
    const lc = chFiltrados(false, 'cid'), gc = chContar(lc, chCid), cn = {};            // por cidade
    lc.forEach(p => { cn[chCid(p)] = p.cidade ? tc(p.cidade) : 'Sem cidade'; });
    const entc = Array.from(gc.entries()).sort((a, b) => b[1] - a[1] || (cn[a[0]] || '').localeCompare(cn[b[0]] || '', 'pt-BR'));
    const scd = chSecao('Por cidade', 'pin', entc.length + (entc.length === 1 ? ' cidade' : ' cidades'));
    if (entc.length) chTop(scd.c, entc, k => cn[k] || k, () => 'pin', () => 200, 'cid', 'verCid'); else scd.c.appendChild(el('div', 'bempty', 'Nenhuma OS neste filtro.'));
    secs.appendChild(scd.s);
    const lp = chFiltrados(false, 'prio'), np = lp.filter(p => p.prio).length;         // prioridades
    if (np || chSt.prio) {
      const sp = chSecao('Prioridades', 'star', np + (np === 1 ? ' atendida' : ' atendidas'));
      sp.c.appendChild(bRow({ h: 300, ic: 'star', nome: 'Prioridades atendidas', n: np, a: 0, max: Math.max(1, lp.length), on: chSt.prio, dim: false, click: () => { chSt.prio = !chSt.prio; chDesenhar(); } }));
      secs.appendChild(sp.s);
    }
  }
  // lista das OS, embaixo
  $('chListaH').textContent = l.length ? 'Quais OS (' + l.length + ')' : '';
  const box = $('chLista'); box.innerHTML = '';
  if (!l.length) {
    const v = el('div', 'pvazio'); v.innerHTML = ic('check');
    v.appendChild(el('b', '', filtrando ? 'Nenhuma OS neste filtro' : 'Nenhuma OS concluída hoje'));
    box.appendChild(v); return;
  }
  const g = new Map();
  l.forEach(p => { const k = p.tecnico || 'Sem técnico'; if (!g.has(k)) g.set(k, []); g.get(k).push(p); });
  Array.from(g.entries()).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'pt-BR')).forEach(([nome, arr]) => {
    const hd = el('div', 'chg'); hd.appendChild(el('b', '', tc(nome))); hd.appendChild(el('span', '', arr.length + (arr.length === 1 ? ' OS' : ' OS')));
    box.appendChild(hd);
    arr.forEach(p => box.appendChild(cartaoOS(p, 'Concluído', 'cc')));
  });
}
function abrirConcluidosHoje() {
  if (!bl.dados) return;
  chSt.emp = 'GERAL'; chSt.busca = ''; chSt.cat = chSt.tec = chSt.cid = ''; chSt.prio = false; chSt.verTec = chSt.verCid = false; $('chBusca').value = '';
  $('chBox').scrollTop = 0;
  if (Array.isArray(bl.dados.concluidosHojeItens)) { chDesenhar(); abrirDlg($('dlgCH')); return; }
  if (!bl.dados.concluidosHojeDet) return;
  $('chSub').textContent = 'Carregando...'; $('chChips').innerHTML = '';
  abrirDlg($('dlgCH'));
  comCarregando($('chLista'), async ativo => {
    const j = await buscarServidor(qAuth(new URLSearchParams({ acao: 'concluidosHoje' })));
    if (!ativo()) return;
    bl.dados.concluidosHojeItens = Array.isArray(j.itens) ? j.itens : [];
    $('chLista').innerHTML = '';
    chDesenhar();
  });
}
$('chBusca').addEventListener('input', e => { chSt.busca = e.target.value; chDesenhar(); });
$('chFechar').onclick = () => $('dlgCH').close();
