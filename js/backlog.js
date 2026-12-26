/* ============ BACKLOG (aba Base_Abertos) ============ */
const BL_K = 'dp_blk_v1';
const EMP_H = { GERAL: 265, INFOLINK: 215, DNET: 28, GIGANET: 160, JEBNET: 330, EMX: 190 };
const EMP_IC = { GERAL: 'grid' };   // 7.4: todas as empresas com o mesmo ícone (o do DNET); Geral mantém a grade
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
const SIT_N = { atraso: 'Em atraso', atrplay: 'Atrasadas em play', atrfora: 'Atrasadas fora do play', prio: 'Prioridades', play: 'Em play', fila: 'Sem técnico', venc4: 'Vencem em 4h', remarc: 'Remarcações', folga: 'Técnico de folga' };
/* 6.4: Remarcações = OS com status Remarcação, Reagendado ou Tratamento Infra (mesma regra do servidor, STATUS_REMARCADA).
   Motivo: Tratamento Infra (status ou coluna de motivo com INFRA) ou Demais motivos. */
const ST_REMARCADA = ['remarc', 'reagend', 'tratamento infra'];
const REM_N = { infra: 'Tratamento Infra', outros: 'Demais motivos' };
const ST_H = { 'abertura': 215, 'andamento': 160, 'agendado': 190, 'reagendado': 38, 'remarcacao': 18, 'tratamento infra': 280, 'inviabilidade tecnica': 350 };

const bl = Object.assign({ emp: 'GERAL', ordem: 'blocos' }, store.get(BL_K, {}));
// 8.19: a lista passa a vir em blocos por prazo; quem estava no padrão antigo ("Mais atrasadas") muda uma vez só
if (bl.ordem === 'atraso' && !bl.blocos819) bl.ordem = 'blocos';
bl.blocos819 = 1;
Object.assign(bl, { f: {}, busca: '', limite: 30, verCid: false, verTec: false, dados: null, itens: [], cidN: {}, ultima: 0, carregando: false, now: Date.now() });
const blSalvar = () => store.set(BL_K, { emp: bl.emp, ordem: bl.ordem, sup: bl.f.sup || '', blocos819: 1 });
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
  const stk = semAcento(x.st || '');
  x.rem = ST_REMARCADA.some(w => stk.indexOf(w) >= 0) ? 1 : 0;                       // 6.4: OS remarcada
  x.remM = x.rem ? ((stk + ' ' + semAcento(x.mot || '')).indexOf('infra') >= 0 ? 'infra' : 'outros') : '';
  x.remDet = x.rem ? (x.mot ? tc(x.mot) : x.stN) : '';                               // motivo detalhado (coluna de motivo ou o status)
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
  rm: (x, v) => x.remM === v,
  at: (x, v) => blGrupo(x, v),                                                      // 6.6: grupos do bloco Em atraso
  v4: (x, v) => blGrupo(x, v),                                                      // 6.6: grupos do bloco Vencendo em 4h
  v4h: (x, v) => !!x.pz && String(Math.min(3, Math.floor(Math.max(0, x.pz - bl.now) / 3600e3))) === v,                                                       // 6.4: motivo da remarcação
  sup: (x, v) => x.concl ? true : Array.isArray(v) ? v.includes(nk(x.sup)) : nk(x.sup) === nk(v),
  sit: (x, v) => v === 'atraso' ? !!x.atr : v === 'atrplay' ? !!x.atr && !!x.play : v === 'atrfora' ? !!x.atr && !x.play : v === 'prio' ? !!x.prio : v === 'play' ? !!x.play : v === 'fila' ? !!x.fila : v === 'venc4' ? vence4(x) : v === 'remarc' ? !!x.rem : v === 'folga' ? !!x.fora : true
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
// 6.6: Em play · Não iniciadas (fora do play, com técnico) · Prioridades · Sem técnico
const GRP_N = { play: 'Em play', fora: 'Não iniciadas', prio: 'Prioridades', fila: 'Sem técnico' };
const V4H_N = ['Vencem em até 1h', 'Vencem em 1 a 2h', 'Vencem em 2 a 3h', 'Vencem em 3 a 4h'];
function blGrupo(x, v) { return v === 'play' ? !!x.play : v === 'fora' ? !x.play && !x.fila : v === 'prio' ? !!x.prio : v === 'fila' ? !!x.fila : true; }
function blFiltrar(skip, semEmp) {
  const b = blBuscaParse(bl.busca);
  const ks = Object.keys(bl.f).filter(k => bl.f[k] && !(Array.isArray(skip) ? skip.indexOf(k) >= 0 : k === skip));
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
  const ext = Array.from(new Set(bl.itens.map(x => x.emp))).filter(e => e && EMP_BASE.indexOf(e) < 0).sort();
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
  bl.itensAbertos = j.itens.map(blPrep);
  blMarcarFora(j);                                 // 8.25
  if (bl.modo === 'concl') {                       // atualização automática com a tela das concluídas aberta: mantém nelas
    if (Array.isArray(j.concluidosHojeItens)) bl.itens = blItensConcl();
    else { bl.itens = []; setTimeout(() => { bl.modo = 'abertas'; blModoConcl(true, true); }, 0); }
  } else if (bl.modo === 'prio') bl.itens = blItensPrio();
  else bl.itens = bl.itensAbertos;
  blReindex();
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
    if (typeof proxDesenhar === 'function') proxDesenhar();          // 7.1: Próxima OS do técnico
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
  // 5.3: "OS em aberto" não mostra mais o card; a hora fica discreta no "Atualizado em" do topo (igual à Produção)
  // 5.6: a tela das OS concluídas também não mostra mais o card (a faixa "OS concluídas hoje" e o "Atualizado em" do topo já indicam)
  // 6.0: a faixa "Prioridades" também saiu; a hora fica no "Atualizado em" do topo
  m.innerHTML = ''; m.className = 'modo'; return;
  // mesma régua da produção: até 30 min verde, 31 a 60 laranja, acima de 60 vermelho (se Sincronismo!B1 existir)
  const ms = d.abertosAtualizadoMs, idade = ms ? (Date.now() - Number(ms)) / 60000 : null;
  const nivel = idade == null || isNaN(idade) ? '' : idade <= 30 ? '' : idade <= 60 ? ' sync-warn' : ' sync-bad';
  m.innerHTML = ''; m.className = 'modo hoje' + nivel;
  m.appendChild(el('span', 'dot'));
  const mi = el('span', 'mi'); mi.innerHTML = ic('stack'); m.appendChild(mi);
  const t = el('div', 'mt');
  t.appendChild(el('b', '', bl.modo === 'concl' ? 'OS concluídas hoje' : bl.modo === 'prio' ? 'Prioridades' : 'OS em aberto'));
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
    : (bl.emp === 'GERAL' ? 'Todas as empresas' : empNome(bl.emp)) + (bl.f.sup ? ' · ' + supResumo(bl.f.sup, blSupervisores()) : '') + ' · ' + totEmp + (bl.modo === 'concl' ? ' OS concluídas hoje' : bl.modo === 'prio' ? (bl.prAba === 'pend' ? ' prioridades pendentes' : bl.prAba === 'atend' ? ' prioridades atendidas' : ' prioridades sem registro') : ' OS abertas');
  const concl = bl.modo === 'concl';
  const semAb = concl || (bl.modo === 'prio' && bl.prAba !== 'pend');
  $('bConclBar').hidden = !concl; $('bStSec').hidden = semAb; $('bAgSec').hidden = semAb;      // status e tempo de atraso não se aplicam a OS concluídas
  $('bFiltBtn').classList.toggle('on', !!bl.f.sup); $('bMenuBtn').classList.toggle('on', !!bl.f.sup);
  if (typeof outrasPintarTodos === 'function') outrasPintarTodos();     // 8.15: botão "Outras equipes" do Backlog
  if (typeof sdContadores === 'function') sdContadores();             // 8.16: OS atrasadas no menu lateral
  if (bl.modo === 'abertas') blSalvar();
  blPrioBar(); blEmps(); blKpis(); blPrio(); blAtraso(); blVence4(); blStrip();      // 6.6: sem os chips de situação (os cards e os blocos fazem esse papel)
  blRemarc(); blFolga(); blTipo(); blStatus(); blAging(); blCidades(); blTecnicos(); blMatriz(); blLista(); blModo();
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
  bfResumo();
  abrirDlg($('dlgBFiltro'));
};
$('bfFechar').onclick = () => $('dlgBFiltro').close();
$('bfLimpar').onclick = () => { bfSel.clear(); mselDesenhar($('bfBox'), blSupervisores(), bfSel); bfResumo(); };
// resumo do rodapé: quais equipes ficam no backlog (só as equipes que o usuário logado alcança)
function bfResumo() {
  const l = blSupervisores(), n = bfSel.size;
  const nomes = l.filter(x => bfSel.has(nk(x))).map(tc);
  $('bfResumo').textContent = !n ? 'Todas as equipes' + (l.length ? ' (' + l.length + ')' : '') : n <= 2 ? nomes.join(' · ') : n + ' de ' + l.length + ' equipes';
  $('bfSubt').textContent = papel() === 'coordenador' ? 'Backlog das equipes marcadas' : 'Backlog das equipes que você acompanha';
}
$('bfBox').addEventListener('click', () => setTimeout(bfResumo, 0));
$('bfForm').addEventListener('submit', () => {
  const antes = JSON.stringify(bl.f.sup || []);
  bl.f.sup = bfSel.size ? Array.from(bfSel) : ''; bl.limite = 30;
  const mudou = antes !== JSON.stringify(bl.f.sup || []);
  setTimeout(() => { if (mudou) carregarBacklog(); else blRender(); }, 0);   // o filtro é aplicado no servidor
  toastRapido(mudou ? 'Equipes aplicadas' + ($('bfResumo').textContent ? ' · ' + $('bfResumo').textContent : '') : 'Nada mudou nas equipes');   // 7.9
});

function blEmps() {
  const base = blFiltrar(null, true), box = $('bEmps'); box.innerHTML = '';
  blEmpresas().filter(e => !ehTec() || e === 'GERAL').forEach(e => {
    const l = e === 'GERAL' ? base : base.filter(x => x.emp === e);
    const tot = l.length, at = l.filter(x => x.atr).length, pc = tot ? at / tot * 100 : 0;
    const b = el('button', 'ecard' + (e === 'GERAL' ? ' geral' : '') + (bl.emp === e ? ' on' : '')); b.type = 'button';
    b.style.setProperty('--h', empH(e));
    b.setAttribute('aria-pressed', String(bl.emp === e));
    b.setAttribute('aria-label', empNome(e) + ': ' + tot + ' OS, ' + at + ' em atraso');
    const en = el('span', 'en'); const ei = el('i', 'eic'); ei.innerHTML = ic(EMP_IC[e] || 'wifi'); en.appendChild(ei); en.appendChild(document.createTextNode(empNome(e))); b.appendChild(en);
    b.appendChild(el('b', 'ev', String(tot)));
    const ea = el('span', 'ea' + (at ? '' : ' zero')); ea.innerHTML = at ? ic('alert') : ''; ea.appendChild(document.createTextNode(at ? at + ' em atraso · ' + pct1(pc) : (tot ? 'nenhuma em atraso' : 'sem OS abertas'))); b.appendChild(ea);   // 7.1: sem seta (não é tendência); vermelho só quando há atraso
    const eb = el('i', 'eb'), u = el('u'); u.style.width = pc.toFixed(1) + '%'; eb.appendChild(u); b.appendChild(eb);
    b.onclick = () => { bl.emp = (bl.emp === e && e !== 'GERAL') ? 'GERAL' : e; blSalvar(); bl.limite = 30; blRender(); };
    box.appendChild(b);
  });
}

const SIT_KPI = { 'Em atraso': 'atraso', 'Taxa de atraso': 'atraso', 'Em play': 'play', 'Sem técnico': 'fila', 'Remarcações': 'remarc', 'Técnico de folga': 'folga' };   // card -> mesmo filtro do chip de situação
function blKpiSit(sit) {           // como em "Concluídos": zera os outros filtros (a equipe fica), preenche a tela com o grupo e volta ao topo; tocar de novo desfaz
  const sup = bl.f.sup, ja = bl.f.sit === sit;
  bl.f = sup ? { sup: sup } : {}; if (!ja) bl.f.sit = sit;
  bl.busca = ''; $('bBusca').value = ''; bl.limite = 30; window.scrollTo(0, 0);
  blRender();
}
// card "OS abertas": mesmo padrão dos outros cards (zera os filtros, a equipe fica) e leva à lista de OS para consultar as informações
function blKpiAbertas() {
  const sup = bl.f.sup;
  bl.f = sup ? { sup: sup } : {};
  bl.busca = ''; $('bBusca').value = ''; bl.limite = 30;
  blRender();
  $('bLista').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function blKpis() {
  const l = blFiltrar(), tot = l.length, at = l.filter(x => x.atr).length, pl = l.filter(x => x.play).length, fi = l.filter(x => x.fila).length;
  const ch = bl.dados.concluidosHoje;
  const abertasN = bl.itensAbertos.filter(x => (bl.emp === 'GERAL' || x.emp === bl.emp) && (!bl.f.sup || BLP.sup(x, bl.f.sup))).length;
  const emOutro = bl.modo !== 'abertas';
  const defs = bl.modo === 'prio' ? [
    ['pur dest', 'star', String(tot), bl.prAba === 'pend' ? 'Pendentes' : bl.prAba === 'atend' ? 'Atendidas' : 'Sem registro'],
    ['ok dest', 'wrench', String(new Set(l.map(x => x.tecK)).size), 'Técnicos'],
    ['bad', 'alert', String(at), 'Em atraso'],
    ['plk', 'pin', String(new Set(l.map(x => x.cidK)).size), 'Cidades'],
    ['inst', 'queue', String(fi), 'Sem técnico'],
    ['', 'stack', String(abertasN), 'OS abertas']
  ] : bl.modo === 'concl' ? [
    ['pur dest', 'check', String(tot), 'Concluídas hoje'],
    ['ok dest', 'wrench', String(new Set(l.map(x => x.tecK)).size), 'Técnicos'],
    ['warn', 'clock', String(l.filter(x => x.cat === 'pend').length), 'Pendências'],
    ['inst', 'bars', String(l.filter(x => x.cat === 'inst').length), 'Instalações'],
    ['plk', 'pin', String(new Set(l.map(x => x.cidK)).size), 'Cidades'],
    ['', 'stack', String(abertasN), 'OS abertas']
  ] : [
    ['bad dest', 'alert', String(at), 'Em atraso'],                                     // 6.7: sem OS abertas (= card Geral) e sem Taxa de atraso (vai dentro do Em atraso)
    ['ok', 'playo', String(pl), 'Em play'],
    ['inst', 'queue', String(fi), 'Sem técnico'],
    ['pur', 'tick', ch == null ? '--' : String(ch), 'Concluídos hoje'],
    ['rmc', 'redo', String(l.filter(x => x.rem).length), 'Remarcações']               // 6.4: OS remarcadas (toque: só elas, com o motivo)
  ];
  const eh = bl.dados.escalaHoje, comFolga = !emOutro && !ehTec() && !!eh;      // servidor antigo: sem o card
  if (comFolga) defs.push(['fga', 'home', eh.ok && eh.iso === dataHoje() ? String(l.filter(x => x.fora).length) : '--', 'Técnico de folga']);   // 8.25
  const box = $('bKpis'); box.innerHTML = '';
  box.classList.toggle('k7', defs.length === 7); box.classList.toggle('k5', defs.length === 5); box.classList.toggle('k6f', comFolga);
  const temLista = ch != null && (Array.isArray(bl.dados.concluidosHojeItens) || bl.dados.concluidosHojeDet === true);   // Code.gs antigo: só o número, sem clique
  defs.forEach(([c, i, v, lb]) => {
    const k = el('div', 'kpi' + (c ? ' ' + c : '') + (v === '0' ? ' zero' : '')); k.innerHTML = ic(i);   // 7.1: zero = sem cor de alerta
    k.appendChild(el('b', '', v)); k.appendChild(el('span', '', lb));
    const kb = el('i', 'kbg'); kb.innerHTML = ic(i === 'stack' ? 'doc' : i === 'queue' ? 'person' : i === 'playo' ? 'playo' : i === 'tick' ? 'tick' : i); k.appendChild(kb);   // 5.0: ilustração discreta à direita
    if (lb === 'Em atraso' && !emOutro) k.appendChild(el('small', 'krm', (tot ? pct1(at / tot * 100) : '0%') + ' do total'));   // 6.7: taxa de atraso
    if (lb === 'Remarcações') { const rm = l.filter(x => x.rem), ni = rm.filter(x => x.remM === 'infra').length; k.appendChild(el('small', 'krm', ni + ' Trat. Infra · ' + (rm.length - ni) + ' demais')); }
    if (lb === 'Técnico de folga') k.appendChild(el('small', 'krm', v === '--' ? 'Escala sem o dia de hoje' : nTecs(l.filter(x => x.fora)) + ' com OS'));
    k.dataset.g = 'icone';     // 7.1: sem minigráfico ilustrativo (não havia série real por trás)
    const sitK = emOutro ? '' : (SIT_KPI[lb] || ''), sitOn = !!sitK && bl.f.sit === sitK;      // Em atraso, Taxa de atraso, Em play e Sem técnico: clicáveis como os Concluídos
    const acao = bl.modo !== 'prio' && c === 'pur' && temLista ? () => blModoConcl(true) : emOutro && lb === 'OS abertas' ? () => blModoConcl(false) : sitK ? () => blKpiSit(sitK) : !emOutro && lb === 'OS abertas' ? blKpiAbertas : null;
    if (acao) {
      k.classList.add('clk');
      k.setAttribute('role', 'button'); k.tabIndex = 0;
      if (sitK) {
        k.setAttribute('aria-pressed', String(sitOn));
        k.title = sitOn ? 'Voltar a todas as OS abertas' : 'Ver as informações das OS: ' + lb.toLowerCase();
        k.setAttribute('aria-label', lb + ': ' + v + '. ' + (sitOn ? 'Voltar a todas as OS abertas' : 'Ver as informações destas OS'));
      } else if (!emOutro && lb === 'OS abertas') {
        k.title = 'Ver as informações das OS abertas';
        k.setAttribute('aria-label', lb + ': ' + v + '. Ver as informações destas OS');
      } else {
      k.title = emOutro ? 'Voltar às OS abertas' : 'Ver as informações das OS concluídas hoje';
      k.setAttribute('aria-label', lb + ': ' + v + '. ' + (emOutro ? 'Voltar às OS abertas' : 'Ver as informações das OS concluídas'));
      }
      k.addEventListener('click', acao);
      k.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); acao(); } });
    }
    box.appendChild(k);
  });
}

function blChips() {
  const box = $('bChips'); if (!box) return;              // 6.6: os chips saíram da tela
  const l = blFiltrar('sit'); box.innerHTML = '';
  const defs = [['todas', 'Todas', 'list', l.length], ['atraso', 'Em atraso', 'alert', l.filter(x => x.atr).length],
    ['atrplay', 'Atrasadas em play', 'play', l.filter(x => x.atr && x.play).length],
    ['atrfora', 'Atrasadas fora do play', 'stop', l.filter(x => x.atr && !x.play).length]]
    .concat(bl.dados && bl.dados.prioOk ? [['prio', 'Prioridades', 'star', l.filter(x => x.prio).length]] : [])
    .concat([['play', 'Em play', 'play', l.filter(x => x.play).length], ['fila', 'Sem técnico', 'queue', l.filter(x => x.fila).length],
    ['venc4', 'Vencem em 4h', 'clock', l.filter(vence4).length]]);
  (bl.modo === 'concl' ? defs.filter(d => d[0] === 'todas' || d[0] === 'prio') : bl.modo === 'prio' && bl.prAba !== 'pend' ? defs.filter(d => d[0] === 'todas') : defs).forEach(([s, n, i, c]) => {
    const on = s === 'todas' ? !bl.f.sit : bl.f.sit === s;
    const b = el('button', 'chp' + (on ? ' on' : '')); b.type = 'button'; b.dataset.s = s; b.setAttribute('aria-pressed', String(on));
    b.innerHTML = ic(i); b.appendChild(document.createTextNode(n)); b.appendChild(el('b', '', String(c)));
    b.onclick = () => { bl.f.sit = s === 'todas' || bl.f.sit === s ? '' : s; bl.limite = 30; blRender(); };
    box.appendChild(b);
  });
}

function facetaNome(k, v) {
  return k === 'at' ? 'Atrasadas: ' + (GRP_N[v] || v) : k === 'v4' ? 'Vencendo: ' + (GRP_N[v] || v) : k === 'v4h' ? (V4H_N[+v] || v) : k === 'rm' ? 'Motivo: ' + (REM_N[v] || v) : k === 'cat' ? catDe(v).n : k === 'st' ? v : k === 'cid' ? (bl.cidN[v] || v) : k === 'tec' ? (v === '_fila' ? 'Sem técnico' : 'Técnico: ' + ((bl.tecN && bl.tecN[v]) || v)) : k === 'ag' ? 'Atraso: ' + AGB[+v].n : k === 'sup' ? 'Equipe: ' + supResumo(v, blSupervisores()) : SIT_N[v] || v;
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
  if (blPodeEnc()) box.appendChild(botaoEnc('fbtn enc'));                           // 8.6: um botão só (as opções ficam dentro)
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

/* 7.1: linhas zeradas ficam escondidas; um botão mostra / esconde (vale para Por tipo e Comparativo) */
function zerosBtn(box, n, nome, redesenhar) {
  if (!n && !bl.verZeros) return;
  const b = el('button', 'zeros-tog', bl.verZeros ? 'Esconder os zerados' : 'Mostrar ' + n + (n === 1 ? ' ' + nome.replace(/s$/, '') + ' zerado' : ' ' + nome + ' zerados')); b.type = 'button';
  b.onclick = () => { bl.verZeros = !bl.verZeros; blTipo(); blMatriz(); };
  box.appendChild(b);
  return b;
}
function blTipo() {
  const l = blFiltrar('cat'), g = agrupa(l, x => x.cat), box = $('bTipo'); box.innerHTML = '';
  $('bTipoN').textContent = l.length + ' OS';
  const todas = CATS.filter(c => c.k !== 'outros' || g.has('outros') || bl.f.cat === 'outros');
  const rows = bl.verZeros ? todas : todas.filter(c => (g.get(c.k) || { n: 0 }).n > 0 || bl.f.cat === c.k);   // 7.1: sem linhas zeradas
  const max = Math.max(1, ...rows.map(c => (g.get(c.k) || { n: 0 }).n));
  if (!rows.length) box.appendChild(el('p', 'pvazio', 'Nenhuma OS neste filtro.'));
  rows.forEach(c => {
    const v = g.get(c.k) || { n: 0, a: 0 };
    box.appendChild(bRow({ h: c.h, ic: c.i, nome: c.n, n: v.n, a: v.a, max, on: bl.f.cat === c.k, dim: !!bl.f.cat && bl.f.cat !== c.k, click: () => blToggle('cat', c.k) }));
  });
  zerosBtn(box, todas.length - rows.length, 'tipos', blTipo);
}

/* 6.6: cartão no padrão do bloco Remarcações (ícone, nome, número, %, detalhe e barra) */
function rmTile(h, i, lb, n, de, sub, on, dim, click) {
  const b = el('button', 'rm-tile' + (on ? ' on' : '') + (dim ? ' dim' : '')); b.type = 'button'; b.style.setProperty('--h', h);
  b.setAttribute('aria-pressed', String(!!on));
  const p = de ? Math.round(n / de * 100) : 0;
  const hd = el('span', 'rm-th'); hd.innerHTML = ic(i); hd.appendChild(document.createTextNode(lb)); b.appendChild(hd);
  const nv = el('span', 'rm-tn'); nv.appendChild(el('b', '', String(n))); nv.appendChild(el('small', '', p + '%')); b.appendChild(nv);
  b.appendChild(el('span', 'rm-ts', sub));
  const pb = el('i', 'rm-pb'); const fi = el('i'); fi.style.width = Math.min(100, p) + '%'; pb.appendChild(fi); b.appendChild(pb);
  b.title = on ? 'Voltar a todas' : 'Ver só: ' + lb; b.onclick = click;
  return b;
}
const nTecs = l => { const n = new Set(l.filter(x => !x.fila && x.tecK).map(x => x.tecK)).size; return n + (n === 1 ? ' técnico' : ' técnicos'); };
/* 6.6: bloco Em atraso (aparece ao tocar no card Em atraso / Taxa de atraso): Em play, Não iniciadas, Prioridades e Sem técnico */
function blAtraso() {
  const sec = $('bAtrSec'); if (!sec) return;
  const on = bl.modo === 'abertas' && bl.f.sit === 'atraso';
  sec.hidden = !on; if (!on) return;
  const l = blFiltrar('at').filter(x => x.atr), box = $('bAtr'); box.innerHTML = '';
  $('bAtrN').textContent = l.length + (l.length === 1 ? ' OS em atraso' : ' OS em atraso');
  if (!l.length) { box.appendChild(el('div', 'bempty', 'Nenhuma OS em atraso neste filtro.')); return; }
  const t = el('div', 'rm-tiles pr-tiles');
  const G = [['play', 145, 'play', 'atrasadas em play'], ['fora', 25, 'stop', 'fora do play, ainda não iniciadas'],
    ['prio', 270, 'star', 'com pedido de prioridade'], ['fila', 215, 'queue', 'sem nenhum técnico']];
  G.forEach(([k, h, i, s]) => {
    if (k === 'prio' && !(bl.dados && bl.dados.prioOk)) return;
    const g = l.filter(x => blGrupo(x, k));
    t.appendChild(rmTile(h, i, GRP_N[k], g.length, l.length, s + (k === 'fila' ? '' : ' · ' + nTecs(g)), bl.f.at === k, !!bl.f.at && bl.f.at !== k, () => blToggle('at', k)));
  });
  box.appendChild(t);
}
/* 6.6: bloco Vencendo em 4h (fica abaixo de Prioridades): total, Em play, Não iniciadas, Prioridades, Sem técnico e as faixas de horas */
function blVence4() {
  const sec = $('bV4Sec'); if (!sec) return;
  const on = bl.modo === 'abertas' && (!bl.f.sit || bl.f.sit === 'venc4');
  sec.hidden = !on; if (!on) return;
  const ativo = bl.f.sit === 'venc4';
  const l = blFiltrar(['sit', 'v4', 'v4h']).filter(vence4), box = $('bV4'); box.innerHTML = '';
  $('bV4N').textContent = l.length + (l.length === 1 ? ' OS vence nas próximas 4h' : ' OS vencem nas próximas 4h');
  if (!l.length) { box.appendChild(el('div', 'bempty', 'Nenhuma OS vence nas próximas 4 horas.')); return; }
  const abrir = (k, v) => {                     // tocar: a tela toda mostra só essas OS (como os cards); tocar de novo volta
    if (!ativo) { blKpiSit('venc4'); if (k) { bl.f[k] = v; blRender(); } return; }
    if (!k) { blKpiSit('venc4'); return; }
    blToggle(k, v);
  };
  const t = el('div', 'rm-tiles pr-tiles');
  t.appendChild(rmTile(38, 'clock', 'Vencendo em 4h', l.length, l.length, nTecs(l), ativo && !bl.f.v4 && !bl.f.v4h, false, () => abrir('', '')));
  [['play', 145, 'play', 'em play'], ['fora', 25, 'stop', 'ainda não iniciadas'], ['prio', 270, 'star', 'com pedido de prioridade'], ['fila', 215, 'queue', 'sem nenhum técnico']].forEach(([k, h, i, s]) => {
    if (k === 'prio' && !(bl.dados && bl.dados.prioOk)) return;
    const g = l.filter(x => blGrupo(x, k));
    t.appendChild(rmTile(h, i, GRP_N[k], g.length, l.length, s, ativo && bl.f.v4 === k, ativo && !!bl.f.v4 && bl.f.v4 !== k, () => abrir('v4', k)));
  });
  box.appendChild(t);
  box.appendChild(el('div', 'rm-cap', 'Por horário'));
  const cont = [0, 0, 0, 0]; l.forEach(x => { cont[Math.min(3, Math.floor(Math.max(0, x.pz - bl.now) / 3600e3))]++; });
  const max = Math.max(1, ...cont);
  cont.forEach((n, i) => { if (n) box.appendChild(bRow({ h: [0, 25, 38, 50][i], ic: 'clock', nome: V4H_N[i], n: n, a: 0, max, on: ativo && bl.f.v4h === String(i), dim: ativo && !!bl.f.v4h && bl.f.v4h !== String(i), click: () => abrir('v4h', String(i)) })); });
}

/* 6.4: bloco Remarcações (aparece ao tocar no card): motivo (Tratamento Infra ou demais) e o detalhe de cada motivo */
function blRemarc() {
  const sec = $('bRemSec'); if (!sec) return;
  const on = bl.modo === 'abertas' && bl.f.sit === 'remarc';
  sec.hidden = !on; if (!on) return;
  const l = blFiltrar('rm').filter(x => x.rem), box = $('bRem'); box.innerHTML = '';
  $('bRemN').textContent = l.length + (l.length === 1 ? ' OS remarcada' : ' OS remarcadas');
  if (!l.length) { box.appendChild(el('div', 'bempty', 'Nenhuma OS remarcada neste filtro.')); return; }
  const tiles = el('div', 'rm-tiles');
  [['infra', 'Tratamento Infra', 'wrench', 18], ['outros', 'Demais motivos', 'redo', 280]].forEach(([k, n, i, h]) => {
    const g = l.filter(x => x.remM === k), at = g.filter(x => x.atr).length, on2 = bl.f.rm === k;
    const b = el('button', 'rm-tile' + (on2 ? ' on' : '') + (bl.f.rm && !on2 ? ' dim' : '')); b.type = 'button'; b.style.setProperty('--h', h);
    b.setAttribute('aria-pressed', String(on2));
    const hd = el('span', 'rm-th'); hd.innerHTML = ic(i); hd.appendChild(document.createTextNode(n)); b.appendChild(hd);
    const nv = el('span', 'rm-tn'); nv.appendChild(el('b', '', String(g.length))); nv.appendChild(el('small', '', l.length ? Math.round(g.length / l.length * 100) + '%' : '0%')); b.appendChild(nv);
    b.appendChild(el('span', 'rm-ts', (at ? at + ' em atraso · ' : '') + new Set(g.filter(x => !x.fila).map(x => x.tecK)).size + ' técnicos'));
    const pb = el('i', 'rm-pb'); const fi = el('i'); fi.style.width = (l.length ? g.length / l.length * 100 : 0).toFixed(1) + '%'; pb.appendChild(fi); b.appendChild(pb);
    b.title = on2 ? 'Voltar a todos os motivos' : 'Ver só ' + n;
    b.onclick = () => blToggle('rm', k);
    tiles.appendChild(b);
  });
  box.appendChild(tiles);
  // detalhe do motivo (coluna de motivo da Base_Abertos ou o status)
  const det = new Map(); l.filter(x => !bl.f.rm || x.remM === bl.f.rm).forEach(x => { const k = x.remM + '|' + x.remDet; let g = det.get(k); if (!g) { g = { m: x.remM, n0: x.remDet, n: 0, a: 0 }; det.set(k, g); } g.n++; if (x.atr) g.a++; });
  const ent = Array.from(det.values()).sort((a, b) => (a.m === 'infra' ? 0 : 1) - (b.m === 'infra' ? 0 : 1) || b.n - a.n);
  const cap = el('div', 'rm-cap', 'Motivos'); box.appendChild(cap);
  const max = Math.max(1, ...ent.map(e => e.n));
  ent.forEach(e => box.appendChild(bRow({ h: e.m === 'infra' ? 18 : 280, ic: e.m === 'infra' ? 'wrench' : 'redo', nome: e.n0, n: e.n, a: e.a, max, on: bl.f.rm === e.m, dim: false, click: () => { const st = bl.itens.some(x => x.rem && x.stN === e.n0) ? e.n0 : ''; if (st) blToggle('st', st); else blToggle('rm', e.m); } })));
}

/* 8.25: OS com técnico de folga (folga, day off, férias ou afastado hoje na aba Escala), para remanejar.
   O card abre o bloco com um cartão por técnico: situação, quando volta, OS que vencem antes da volta e copiar os protocolos. */
const FORA_N = { folga: 'Folga', dayoff: 'Day off', ferias: 'Férias', afast: 'Afastado' };
function blMarcarFora(j) {
  const e = j.escalaHoje, m = {};
  if (e && e.ok && e.iso === dataHoje()) Object.keys(e.fora).forEach(k => { m[nk(k)] = e.fora[k]; });   // resposta guardada de outro dia não vale
  bl.itensAbertos.forEach(x => {
    x.fora = x.fila ? null : (m[x.tecK] || null);
    // não dá para esperar a volta: já atrasada ou com prazo antes do dia em que ele volta (sem data de volta: qualquer prazo)
    x.urgF = !!x.fora && (!!x.atr || (!!x.pz && (!x.fora.volta || x.pz < Date.parse(x.fora.volta + 'T00:00:00-03:00'))));
  });
}
function voltaTxt(f) {
  if (!f.volta) return 'sem data de volta na Escala';
  const [y, m, d] = f.volta.split('-').map(Number);
  return 'volta ' + ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][new Date(Date.UTC(y, m - 1, d)).getUTCDay()] + ' ' + pad2(d) + '/' + pad2(m);
}
function blFolga() {
  const sec = $('bFgSec'); if (!sec) return;
  const on = bl.modo === 'abertas' && bl.f.sit === 'folga';
  sec.hidden = !on; if (!on) return;
  const l = blFiltrar('tec').filter(x => x.fora), box = $('bFg'), sem = (bl.dados.escalaHoje || {}).sem || 0; box.innerHTML = '';
  $('bFgN').textContent = l.length + ' OS · ' + nTecs(l);
  if (!l.length) box.appendChild(el('div', 'bempty', 'Nenhuma OS com técnico de folga neste filtro.'));
  else {
    const g = new Map(); l.forEach(x => { if (!g.has(x.tecK)) g.set(x.tecK, []); g.get(x.tecK).push(x); });
    const urg = a => a.filter(x => x.urgF).length;
    const lst = el('div', 'fg-lst');
    Array.from(g.entries()).sort((a, b) => urg(b[1]) - urg(a[1]) || b[1].length - a[1].length || a[1][0].tecNome.localeCompare(b[1][0].tecNome, 'pt-BR')).forEach(([k, os]) => {
      const f = os[0].fora, sel = bl.f.tec === k, u = urg(os), at = os.filter(x => x.atr).length, pl = os.filter(x => x.play).length;
      const c = el('div', 'fg-tec' + (sel ? ' on' : '') + (bl.f.tec && !sel ? ' dim' : ''));
      const hd = el('div', 'fg-hd'); hd.appendChild(el('b', '', os[0].tecNome)); hd.appendChild(el('span', 'fg-sit t-' + f.t, FORA_N[f.t] || 'Fora da escala')); c.appendChild(hd);
      c.appendChild(el('div', 'fg-sub', [voltaTxt(f), os[0].sup ? 'equipe ' + tc(os[0].sup) : ''].filter(Boolean).join(' · ')));
      const nu = el('div', 'fg-num'); nu.appendChild(el('b', '', String(os.length))); nu.appendChild(el('span', '', 'OS em caixa'));
      const tag = (cls, i, t) => { const s = el('span', 'tag ' + cls); s.innerHTML = ic(i); s.appendChild(document.createTextNode(t)); nu.appendChild(s); };
      if (at) tag('bad', 'alert', at + ' em atraso');
      if (u - at > 0) tag('warn', 'clock', (u - at) + (u - at === 1 ? ' vence' : ' vencem') + (f.volta ? ' antes da volta' : ' sem data de volta'));
      if (pl) tag('ok', 'play', pl + ' em play');
      c.appendChild(nu);
      const ac = el('div', 'fg-ac');
      const ver = el('button', 'fbtn', sel ? 'Ver todos' : 'Ver as OS'); ver.type = 'button'; ver.setAttribute('aria-pressed', String(sel));
      ver.onclick = () => { blToggle('tec', k); if (!sel) $('bLista').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      const cp = el('button', 'fbtn', 'Copiar protocolos'); cp.type = 'button'; cp.setAttribute('aria-label', 'Copiar os protocolos de ' + os[0].tecNome);
      cp.onclick = async () => { const ok = await copiarTexto(os.slice().sort(SORTS.atraso).map(x => x.id).filter(Boolean).join('\n')); cp.textContent = ok ? 'Copiado' : 'Não copiou'; setTimeout(() => { cp.textContent = 'Copiar protocolos'; }, 1600); };
      ac.append(ver, cp); c.appendChild(ac); lst.appendChild(c);
    });
    box.appendChild(lst);
  }
  if (sem) box.appendChild(el('p', 'fg-nota', sem + (sem === 1 ? ' responsável com OS aberta não tem' : ' responsáveis com OS aberta não têm') + ' a escala de hoje preenchida (ou o nome está diferente na aba Escala) e não ' + (sem === 1 ? 'entra' : 'entram') + ' nesta conta.'));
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
  const todas = CATS.filter(c => c.k !== 'outros' || emps.some(e => cell['outros|' + e]));
  const rows = bl.verZeros ? todas : todas.filter(c => cell[c.k + '|GERAL'] || bl.f.cat === c.k);      // 7.1: sem linhas zeradas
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
  const zb = zerosBtn(box, todas.length - rows.length, 'tipos', blMatriz); if (zb) box.appendChild(zb);
}

/* ----- lista ----- */
const BIG = 9e15;
const SORTS = {
  atraso: (a, b) => (b.atr - a.atr) || ((a.pz == null ? BIG : a.pz) - (b.pz == null ? BIG : b.pz)),
  prazo: (a, b) => (a.pz == null ? BIG : a.pz) - (b.pz == null ? BIG : b.pz),
  antigas: (a, b) => (a.ab == null ? BIG : a.ab) - (b.ab == null ? BIG : b.ab),
  recentes: (a, b) => (b.ab || 0) - (a.ab || 0),
  cidade: (a, b) => a.cidN.localeCompare(b.cidN, 'pt-BR') || SORTS.atraso(a, b),
  tecnico: (a, b) => (a.fila - b.fila) || a.resp.localeCompare(b.resp, 'pt-BR') || SORTS.atraso(a, b),
  blocos: (a, b) => (BL_FX_ORD[blFaixa(a)] - BL_FX_ORD[blFaixa(b)]) || SORTS.atraso(a, b)       // 8.19
};
/* 8.19: blocos por prazo: Atrasadas · Vence em 4 h · Hoje · Amanhã · Próximos dias · Sem prazo */
const BL_FX = [['atr', 'Atrasadas', 'alert'], ['v4', 'Vencem em até 4 h', 'clock'], ['hoje', 'Vencem hoje', 'calcheck'], ['amanha', 'Vencem amanhã', 'calcheck'], ['prox', 'Próximos dias', 'calcheck'], ['sem', 'Sem prazo', 'list']];
const BL_FX_ORD = Object.fromEntries(BL_FX.map((x, i) => [x[0], i]));
const blDiaK = ms => { const p = {}; new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(ms)).forEach(x => p[x.type] = x.value); return p.year + p.month + p.day; };
function blFaixa(x) {
  if (x.atr) return 'atr';
  if (!x.pz) return 'sem';
  if (vence4(x)) return 'v4';
  const d = blDiaK(x.pz);
  if (d === blDiaK(bl.now)) return 'hoje';
  if (d === blDiaK(bl.now + 864e5)) return 'amanha';
  return 'prox';
}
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
  // Padrão do cartão (v4.1): 1) protocolo + ações · 2) etiquetas · 3) cliente · 4) Local / Técnico / Tipo em grade · 5) situação
  const top = el('div', 'os-top');
  top.appendChild(protoCopiavel(realce(el('span', 'os-id'), String(x.id), bt.livre), x.id));      // um toque copia o protocolo
  const acts = el('div', 'os-acts');
  // ícone de encaminhar só esta OS (WhatsApp do técnico responsável)
  const env = el('button', 'os-env'); env.type = 'button'; env.innerHTML = ic('send');
  env.title = 'Encaminhar esta OS pelo WhatsApp'; env.setAttribute('aria-label', 'Encaminhar a OS ' + x.id + ' pelo WhatsApp');
  env.addEventListener('click', e => { e.stopPropagation(); blEncUma(x); });
  env.addEventListener('keydown', e => e.stopPropagation());
  acts.appendChild(env);
  // copiar o texto padrão da OS (ao lado do enviar)
  const cpb = el('button', 'os-cp'); cpb.type = 'button'; cpb.innerHTML = ic('copy');
  cpb.title = 'Copiar o texto desta OS'; cpb.setAttribute('aria-label', 'Copiar o texto da OS ' + x.id);
  cpb.addEventListener('click', async e => {
    e.stopPropagation(); const ok = await copiarTexto(resumoOS(x));
    cpb.innerHTML = ic(ok ? 'tick' : 'x'); cpb.classList.toggle('feito', ok); cpb.title = ok ? 'Copiado' : 'Não copiou: copie manualmente';
    setTimeout(() => { cpb.innerHTML = ic('copy'); cpb.classList.remove('feito'); cpb.title = 'Copiar o texto desta OS'; }, 1600);
  });
  cpb.addEventListener('keydown', e => e.stopPropagation());
  acts.appendChild(cpb);
  top.appendChild(acts);
  r.appendChild(top);
  const tags = el('div', 'os-tags');
  const et = el('span', 'etag', x.emp); et.style.setProperty('--h', empH(x.emp)); tags.appendChild(et);
  const p = el('span', 'opill'); p.style.setProperty('--h', c.h); p.innerHTML = ic(c.i); p.appendChild(document.createTextNode(c.n)); tags.appendChild(p);
  if (x.play) { const pl = el('span', 'os-play'); pl.title = 'Em play'; pl.innerHTML = ic('play'); pl.appendChild(document.createTextNode('Em play')); tags.appendChild(pl); }
  r.appendChild(tags);
  r.appendChild(realce(el('div', 'os-cli'), x.cli ? tc(x.cli) : 'Cliente não informado', bt.livre));
  const info = el('div', 'os-info');
  const sub = el('div', 'os-sub'); sub.innerHTML = ic('pin'); sub.appendChild(realce(el('span'), [x.cidN !== 'Sem cidade' ? x.cidN : '', x.bai ? tc(x.bai) : ''].filter(Boolean).join(' · ') || 'Sem endereço', bt.livre)); info.appendChild(sub);
  const tec = el('div', 'os-tec' + (x.fila ? ' fila' : '')); tec.innerHTML = ic(x.fila ? 'queue' : 'wrench'); tec.appendChild(realce(el('span'), tecTxt(x), bt.livre)); info.appendChild(tec);
  info.appendChild(realceVarios(el('div', 'os-tipo'), x.tipo, bt.tipo.concat(bt.livre)));
  r.appendChild(info);
  const bot = el('div', 'os-bot');
  const tg = el('span', 'tag ' + s); tg.innerHTML = ic(s === 'bad' ? 'alert' : 'clock'); tg.appendChild(document.createTextNode(prazoTxt(x))); bot.appendChild(tg);
  bot.appendChild(realceVarios(el('span', 'tag st'), x.stN, bt.status.concat(bt.livre)));
  if (x.atr && s !== 'bad') bot.appendChild(seloAtraso('tag'));        // quando o prazo já diz "Atrasada há ...", não repete
  if (x.prio) bot.appendChild(seloPrio('tag'));
  if (x.fora) { const fg = el('span', 'tag fga'); fg.innerHTML = ic('home'); fg.appendChild(document.createTextNode((FORA_N[x.fora.t] || 'Fora da escala') + ' · ' + voltaTxt(x.fora))); fg.title = 'O técnico está fora da escala de hoje'; bot.appendChild(fg); }   // 8.25
  if (x.rem && x.remDt) { const rd = el('span', 'tag rdt' + (remarcHoje(x.remDt) ? ' hoje' : '')); rd.innerHTML = ic('redo'); rd.appendChild(document.createTextNode('Remarcada ' + fmtRemarc(x.remDt))); rd.title = 'Data e hora em que a OS foi remarcada'; bot.appendChild(rd); }   // 8.9
  if (x.rem && x.mot) { const mt = el('span', 'tag rmt'); mt.innerHTML = ic('redo'); mt.appendChild(document.createTextNode('Motivo: ' + tc(x.mot))); bot.appendChild(mt); }   // 6.4
  r.appendChild(bot);
  const abrir = () => abrirOS(x);
  r.addEventListener('click', abrir);
  r.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } });
  return r;
}

const concl0 = l => l.length > 0 && l.every(x => x.concl);
function blLista() {
  const l = blFiltrar().slice().sort(SORTS[bl.ordem] || SORTS.atraso), box = $('bOs'); box.innerHTML = '';
  const n = Math.min(l.length, bl.limite);
  $('bListN').textContent = l.length ? 'Mostrando ' + n + ' de ' + l.length : '';
  if (!l.length) {
    const v = el('div', 'bempty', 'Nenhuma OS encontrada.');
    if (Object.keys(bl.f).some(k => bl.f[k]) || bl.busca.trim()) { const b = el('button', 'btn vz-btn', 'Limpar filtros'); b.type = 'button'; b.onclick = limparTudo; v.appendChild(b); }
    box.appendChild(v);
  }
  // 6.4: ordenada por técnico, cada técnico ganha um título com a quantidade de OS dele
  const porTec = bl.ordem === 'tecnico', nTec = new Map();
  if (porTec) l.forEach(x => nTec.set(x.tecK, (nTec.get(x.tecK) || 0) + 1));
  let tecAt = null;
  // 8.19: em blocos por prazo, cada bloco ganha um título com a quantidade
  const porFx = bl.ordem === 'blocos' && !concl0(l), nFx = {};
  if (porFx) l.forEach(x => { const k = blFaixa(x); nFx[k] = (nFx[k] || 0) + 1; });
  let fxAt = null;
  l.slice(0, n).forEach(x => {
    if (porFx) { const k = blFaixa(x); if (k !== fxAt) { fxAt = k; const f = BL_FX[BL_FX_ORD[k]]; const h = el('div', 'os-tgrp fx fx-' + k); h.innerHTML = ic(f[2]); h.appendChild(el('b', '', f[1])); h.appendChild(el('span', '', nFx[k] + ' OS')); box.appendChild(h); } }
    if (porTec && x.tecK !== tecAt) {
      tecAt = x.tecK;
      const h = el('div', 'os-tgrp' + (x.tecK === '_fila' ? ' fila' : '')); h.innerHTML = ic(x.tecK === '_fila' ? 'queue' : 'wrench');
      h.appendChild(el('b', '', x.tecNome)); const q = nTec.get(x.tecK); h.appendChild(el('span', '', q + (q === 1 ? ' OS' : ' OS')));
      box.appendChild(h);
    }
    box.appendChild(x.concl ? cartaoOS(x._p, x._rot || 'Concluído', x._cl || 'cc') : osCard(x));
  });
  const ol = $('bOrdemL'); if (ol) ol.value = bl.ordem;
  $('bEnc').hidden = !blPodeEnc() || !l.length;
  const m = $('bMais'); m.hidden = l.length <= n;
  m.textContent = 'Mostrar mais ' + Math.min(30, l.length - n) + ' (restam ' + (l.length - n) + ')';
}
$('bMais').onclick = () => { bl.limite += 30; blLista(); };
// 6.4: ordenação no próprio bloco Ordens de serviço (a mesma do campo Ordenar do topo; os dois ficam iguais)
$('bOrdemL').addEventListener('change', e => { bl.ordem = e.target.value; $('bOrdem').value = bl.ordem; blSalvar(); blLista(); });
const fmtDH = ms => { if (!ms) return ''; const p = {}; new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(Number(ms))).forEach(x => p[x.type] = x.value); return p.day + '/' + p.month + '/' + p.year + ' ' + p.hour + ':' + p.minute; };
// mesma lista filtrada e ordenada da tela (todas as OS, não só as que estão visíveis na página)
function csvBacklog() {
  const cab = ['protocolo', 'empresa', 'tipo', 'status', 'atraso', 'prazo', 'cliente', 'cidade', 'bairro', 'técnico'];
  const l = blFiltrar().slice().sort(SORTS[bl.ordem] || SORTS.atraso).map(x => [x.id, x.emp, x.tipo, x.stN, x.atr ? 'Sim' : 'Não', fmtDH(x.pz), x.cli ? tc(x.cli) : '', x.cid ? tc(x.cid) : '', x.bai ? tc(x.bai) : '', x.resp ? tc(x.resp) : 'Sem técnico']);
  return csvTexto(cab, l);
}
$('bCsv').onclick = () => { if (bl.dados) baixarCSV('backlog-' + dataHoje() + '.csv', csvBacklog()); };

/* ----- detalhe da OS ----- */
// contato (aba Técnicos, coluna F) do técnico responsável: o servidor manda { nomeKey: dígitos }
function blContato(nome) {
  const c = (bl.dados && bl.dados.contatos) || {}, k = nk(nome);
  if (!k) return '';
  for (const kk in c) if (nk(kk) === k) return c[kk];
  return '';
}
const osObj = x => ({ id: x.id, tipo: x.tipo, emp: x.emp, cli: x.cli, end: x.end, bai: x.bai, cid: x.cid, pz: x.pz, st: x.stN, atr: x.atr, tec: x.fila ? '' : x.resp, pr: x.prio ? x.pr : null });
// texto padrão: o mesmo para Copiar e para Encaminhar
const resumoOS = x => osTexto(osObj(x));
// o que a lista da tela encaminha: tudo que está no filtro (não só o que está visível), agrupado por técnico
function blPodeEnc() { return bl.modo === 'abertas' || (bl.modo === 'prio' && bl.prAba !== 'semreg'); }
function blEncLista() {
  const l = blFiltrar().slice().sort(SORTS[bl.ordem] || SORTS.atraso);
  const itens = l.filter(x => x.id && x._rot !== 'Sem registro').map(x => ({ o: osObj(x), tec: x.fila ? '' : x.resp, tel: x.fila ? '' : blContato(x.resp) }));
  if (!itens.length) return null;
  return { grupos: gruposPorTec(itens), titulo: bl.modo === 'prio' ? (bl.prAba === 'atend' ? 'Prioridades atendidas' : 'Prioridades pendentes') : 'OS em aberto' };
}
function blEncUma(x) {
  const tec = x.fila ? '' : x.resp, tel = telWa(tec ? blContato(tec) : '');
  if (tel) abrirWa(tel, resumoOS(x));
  else encaminhar([{ nome: tec, tel: '', itens: [osObj(x)] }], 'OS em aberto');       // mostra o motivo (sem técnico ou sem contato)
}
// só as prioridades pendentes (do filtro atual), por técnico: marcar todas ou só algumas
function blPrioEnc() { return blFiltrar().filter(x => x.prio && x.id && !x.concl && !x.fila && x.resp); }
function blPodeEncPrio() { return !!(bl.dados && bl.dados.prioOk) && (bl.modo === 'abertas' || (bl.modo === 'prio' && bl.prAba === 'pend')) && blPrioEnc().length > 0; }
function blEncPrio() {
  const itens = blPrioEnc().sort(SORTS.atraso).map(x => ({ o: osObj(x), tec: x.resp, tel: blContato(x.resp) }));
  if (itens.length) encaminharSelecao(gruposPorTec(itens), 'Prioridades pendentes');
}
/* 8.6: um botão só, Encaminhar, com as opções Todas (padrão) · Prioridades · Em atraso · Vencendo em até 1h, 2h, 3h e 4h.
   Tudo sai do filtro atual da tela, agrupado por técnico, com seleção das OS. */
function blEncAbrir() {
  const base = blFiltrar().slice().sort(SORTS[bl.ordem] || SORTS.atraso).filter(x => x.id && x._rot !== 'Sem registro');
  const item = x => ({ o: osObj(x), tec: x.fila ? '' : x.resp, tel: x.fila ? '' : blContato(x.resp) });
  const tTodas = bl.modo === 'prio' ? (bl.prAba === 'atend' ? 'Prioridades atendidas' : 'Prioridades pendentes') : 'OS em aberto';
  const op = (k, n, titulo, l) => ({ k, n, titulo, qt: l.length, grupos: gruposPorTec(l.map(item)) });
  const ops = [op('todas', 'Todas', tTodas, base)];
  if (bl.dados && bl.dados.prioOk && !(bl.modo === 'prio' && bl.prAba === 'atend'))
    ops.push(op('prio', 'Prioridades', 'Prioridades pendentes', base.filter(x => x.prio && !x.concl && !x.fila && x.resp).sort(SORTS.atraso)));
  ops.push(op('atr', 'Em atraso', 'OS em atraso', base.filter(x => x.atr).sort(SORTS.atraso)));
  [1, 2, 3, 4].forEach(h => ops.push(op('v' + h, 'Vencendo ' + h + 'h', 'OS vencendo em até ' + h + 'h',
    base.filter(x => !x.atr && !x.concl && x.pz && x.pz > bl.now && x.pz - bl.now <= h * 3600e3).sort((a, b) => a.pz - b.pz))));
  encaminharSelecao(ops[0].grupos, ops[0].titulo, ops, 'todas');
}
function botaoEnc(cls) { const b = botaoEncaminhar(cls, () => null); b.onclick = blEncAbrir; b.title = 'Encaminhar pelo WhatsApp: todas, prioridades, em atraso ou vencendo'; return b; }
{ const be = botaoEnc('fbtn enc'); be.id = 'bEnc'; $('bCsv').parentNode.insertBefore(be, $('bCsv')); }
async function copiarTexto(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (_) {}
  try { const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;left:-999px'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (_) { return false; }
}
function abrirOS(x) {
  const s = sitOS(x), c = catDe(x.cat);
  $('oTipo').textContent = x.tipo || c.n;
  $('oSub').textContent = ''; $('oSub').appendChild(protoCopiavel(el('span', 'os-id', String(x.id)), x.id)); $('oSub').appendChild(document.createTextNode(' · ' + x.emp + ' · ' + c.n));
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
      if (navigator.share) { try { await navigator.share({ title: 'OS ' + x.id, text: t }); } catch (_) {} }
    };
    ac.appendChild(b);
    const be = el('button', 'oact cp enc'); be.type = 'button'; be.innerHTML = ic('chat'); const tx2 = document.createTextNode('Encaminhar'); be.appendChild(tx2);
    be.title = 'Encaminhar pelo WhatsApp do técnico responsável';
    be.onclick = () => {
      const tel = x.fila ? '' : telWa(blContato(x.resp));
      if (tel) { abrirWa(tel, resumoOS(x)); return; }
      tx2.nodeValue = x.fila || !x.resp ? 'Sem técnico' : 'Sem contato'; be.classList.add('erro');
      setTimeout(() => { tx2.nodeValue = 'Encaminhar'; be.classList.remove('erro'); }, 2200);
    };
    ac.appendChild(be);
  }
  comCarregarOS(x);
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
  if (!d || !d.prioOk || bl.modo !== 'abertas') { sec.hidden = true; return; }
  sec.hidden = false;
  const pend = prPend(), atend = prAtend(), sp = d.prioridades || {}, hoje = dataHoje();
  $('bPrioN').textContent = pend.length + (pend.length === 1 ? ' pendente' : ' pendentes');
  // 6.5: mesmo padrão do bloco Remarcações (cartões com número, %, detalhe e barra; lista por dia embaixo)
  const k = $('bPrioKpi'); k.innerHTML = ''; k.className = 'rm-tiles pr-tiles';
  const semReg = !ehTec() && sp.semReg ? sp.semReg : 0, atrN = pend.filter(x => x.atr).length, hojeN = atend.filter(x => x.iso === hoje).length;
  const tot = pend.length + atend.length + semReg;
  const pct = (v, de) => de ? Math.round(v / de * 100) : 0;
  const nTec = l => new Set(l.filter(x => !x.fila && x.tecK).map(x => x.tecK)).size;
  const tile = (h, i, lb, v, p, sub, aba) => {
    const b = el('button', 'rm-tile'); b.type = 'button'; b.style.setProperty('--h', h);
    const hd = el('span', 'rm-th'); hd.innerHTML = ic(i); hd.appendChild(document.createTextNode(lb)); b.appendChild(hd);
    const nv = el('span', 'rm-tn'); nv.appendChild(el('b', '', String(v))); nv.appendChild(el('small', '', p + '%')); b.appendChild(nv);
    b.appendChild(el('span', 'rm-ts', sub));
    const pb = el('i', 'rm-pb'); const fi = el('i'); fi.style.width = Math.min(100, p) + '%'; pb.appendChild(fi); b.appendChild(pb);
    b.title = 'Ver a lista: ' + lb.toLowerCase(); b.setAttribute('aria-label', lb + ': ' + v + '. Ver lista');
    b.onclick = () => blModoPrio(aba, ''); k.appendChild(b);
  };
  tile(270, 'star', 'Pendentes', pend.length, pct(pend.length, tot), nTec(pend) + (nTec(pend) === 1 ? ' técnico' : ' técnicos') + ' · do total de pedidos', 'pend');
  tile(0, 'alert', 'Pendentes em atraso', atrN, pct(atrN, pend.length), 'das pendentes', 'pend');
  tile(145, 'check', 'Atendidas hoje', hojeN, pct(hojeN, atend.length), 'das atendidas nos 30 dias', 'atend');
  tile(175, 'tick', 'Atendidas (30 dias)', atend.length, pct(atend.length, tot), 'do total de pedidos', 'atend');
  if (semReg) tile(215, 'dots', 'Sem registro', semReg, pct(semReg, tot), 'fora das bases de abertos e encerrados', 'semreg');
  // atendidas por dia: últimos 7 dias (lista no mesmo padrão dos motivos das Remarcações)
  const dias = []; for (let i = 6; i >= 0; i--) dias.push(isoMenos(i));
  const cont = dias.map(iso => atend.filter(x => x.iso === iso).length), max = Math.max(1, ...cont);
  $('bPrioCap').textContent = 'Atendidas por dia (últimos 7 dias)'; $('bPrioCap').className = 'rm-cap';
  const box = $('bPrioDia'); box.innerHTML = '';
  const comAtend = dias.slice().reverse().filter(iso => cont[dias.indexOf(iso)] > 0);
  if (!comAtend.length) box.appendChild(el('div', 'bempty', 'Nenhuma prioridade atendida nos últimos 7 dias.'));
  comAtend.forEach(iso => {
    const n = cont[dias.indexOf(iso)];
    box.appendChild(bRow({ h: 145, ic: 'check', nome: rotDia(iso), n: n, a: 0, max, on: false, dim: false, click: () => blModoPrio('atend', iso) }));
  });
}
$('bPrioVer').onclick = () => blModoPrio('pend', '');
// cartão de prioridade atendida / sem registro (mesmo cartão das OS concluídas)
const prCartao = x => ({ tipo: x.tipo, protocolo: x.id, cliente: x.cli ? tc(x.cli) : '', cidade: x.cid ? tc(x.cid) : '', bairro: x.bai ? tc(x.bai) : '',
  tecnico: x.tec || '', emp: x.emp, status: x.status || 'Concluído', atr: 0, prio: 1, pr: x.pr });
// itens do modo Prioridades, no mesmo formato das abertas (como as concluídas): os blocos e filtros da tela funcionam sem mudança
function blItensPrio() {
  const sp = (bl.dados && bl.dados.prioridades) || {};
  if (bl.prAba === 'pend') return bl.itensAbertos.filter(x => x.prio);
  if (bl.prAba === 'atend') {
    return (sp.atend || []).filter(p => !bl.prDia || p.iso === bl.prDia).map(p => blPrep({
      id: p.id, cli: p.cli || '', cid: p.cid || '', bai: p.bai || '', end: '', tipo: p.tipo || '', st: 'Concluído', pz: null, ab: null, atr: 0, play: 0, fila: 0,
      resp: p.tec || '', sup: p.sup || '', emp: p.emp, cat: p.cat || 'outros', cats: [], at: '', desc: '', orig: '', eq: '', prio: 1, pr: p.pr, concl: 1,
      _rot: 'Atendida', _cl: 'cc', _p: prCartao(p), _iso: p.iso
    }));
  }
  return (sp.semRegItens || []).map(p => blPrep({
    id: p.id, cli: '', cid: '', bai: '', end: '', tipo: 'Não está na base de abertos nem nos encerramentos', st: 'Sem registro', pz: null, ab: null, atr: 0, play: 0, fila: 0,
    resp: '', sup: '', emp: '', cat: 'outros', cats: [], at: '', desc: '', orig: '', eq: '', prio: 1, pr: p.pr, concl: 1,
    _rot: 'Sem registro', _cl: 'ag', _p: { protocolo: p.id, tipo: 'Não está na base de abertos nem nos encerramentos', prio: 1, pr: p.pr }
  }));
}
// abre a tela de prioridades no mesmo padrão das concluídas: a própria página passa a mostrar só as prioridades (nada abre em outra janela)
function blModoPrio(aba, dia) {
  if (!bl.dados || !bl.dados.prioOk) return;
  const sup = bl.f.sup;
  bl.modo = 'prio'; bl.prAba = aba || 'pend'; bl.prDia = dia || '';
  bl.itens = blItensPrio(); blReindex();
  bl.f = sup ? { sup: sup } : {}; bl.limite = 30; bl.busca = ''; $('bBusca').value = ''; window.scrollTo(0, 0);
  blRender();
}
function blPrioBar() {
  const bar = $('bPrioBar'), ch = $('bPrChips'), on = bl.modo === 'prio';
  bar.hidden = ch.hidden = !on;
  if (!on) return;
  const sp = bl.dados.prioridades || {};
  const base = a => a.filter(x => (bl.emp === 'GERAL' || x.emp === bl.emp) && (!bl.f.sup || BLP.sup(x, bl.f.sup)));
  const nPend = base(bl.itensAbertos.filter(x => x.prio)).length, nAt = prAtend().length;
  const txt = $('bPrioTxt'); txt.innerHTML = '';
  txt.appendChild(el('b', '', 'Prioridades'));
  txt.appendChild(document.createTextNode(': as informações abaixo são dos pedidos de prioridade' + (bl.prAba === 'atend' && sp.atendCortado ? ' (lista cortada: faltam ' + sp.atendCortado + ')' : '') +
    (bl.prAba === 'semreg' ? ' · ' + (sp.cancel || 0) + ' canceladas (não entram nas contas)' : '')));
  const bt = $('bPrioBtns'); bt.innerHTML = '';
  if (blPodeEnc()) bt.appendChild(botaoEnc('btn enc'));
  const v = el('button', 'btn', 'Voltar às abertas'); v.type = 'button'; v.onclick = () => blModoConcl(false); bt.appendChild(v);
  ch.innerHTML = '';
  const abas = [['pend', 'Pendentes', nPend], ['atend', 'Atendidas', nAt]];
  if (!ehTec()) abas.push(['semreg', 'Sem registro', sp.semReg || 0]);
  abas.forEach(([k, n, c]) => {
    const b = el('button', 'chp' + (bl.prAba === k ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(bl.prAba === k));
    b.appendChild(document.createTextNode(n)); b.appendChild(el('b', '', String(c)));
    b.onclick = () => blModoPrio(k, ''); ch.appendChild(b);
  });
  if (bl.prAba === 'atend' && bl.prDia) {
    const c = el('button', 'fchip'); c.type = 'button'; c.appendChild(document.createTextNode('Dia: ' + rotDia(bl.prDia))); c.insertAdjacentHTML('beforeend', ic('x'));
    c.setAttribute('aria-label', 'Remover filtro de dia ' + rotDia(bl.prDia)); c.onclick = () => blModoPrio('atend', ''); ch.appendChild(c);
  }
}

/* ----- Concluídos hoje (Backlog) -----
   Clicar no card "Concluídos hoje" troca o conteúdo da própria página (cards das empresas, tipo, técnico, cidade, comparativo e a lista de OS)
   pelas OS concluídas hoje, do mesmo jeito que clicar no card de uma empresa preenche tudo com as OS dela. Nada abre em outra janela. */
bl.modo = 'abertas'; bl.itensAbertos = [];
function blItensConcl() {          // OS concluídas no mesmo formato das abertas, para os blocos e filtros do Backlog funcionarem sem mudança
  return (bl.dados.concluidosHojeItens || []).map(p => blPrep({
    id: p.protocolo || '', cli: p.cliente || '', cid: p.cidade || '', bai: p.bairro || '', end: '', tipo: p.tipo || '', st: 'Concluído',
    pz: null, ab: null, atr: 0, play: 0, fila: 0, resp: p.tecnico || '', sup: '', emp: p.emp, cat: p.cat || 'outros', cats: [], at: '', desc: '', orig: '', eq: '',
    prio: p.prio, pr: p.pr, concl: 1, _p: p
  }));
}
function blReindex() { bl.cidN = {}; bl.tecN = {}; bl.itens.forEach(x => { bl.cidN[x.cidK] = x.cidN; bl.tecN[x.tecK] = x.tecNome; }); }
async function blModoConcl(on, manter) {
  if (!bl.dados) return;
  const zera = () => { const sup = bl.f.sup; bl.f = sup ? { sup: sup } : {}; bl.limite = 30; };   // o filtro de equipe (servidor) continua valendo
  if (!on) { bl.modo = 'abertas'; bl.itens = bl.itensAbertos; blReindex(); zera(); blRender(); return; }
  if (!Array.isArray(bl.dados.concluidosHojeItens)) {
    if (!bl.dados.concluidosHojeDet) return;
    document.body.classList.add('loading');
    try {
      const q = qAuth(new URLSearchParams({ acao: 'concluidosHoje' }));
      if (bl.f.sup && bl.f.sup.length) q.set('sups', (Array.isArray(bl.f.sup) ? bl.f.sup : [bl.f.sup]).join('|'));
      const j = await buscarServidor(q);
      bl.dados.concluidosHojeItens = Array.isArray(j.itens) ? j.itens : [];
    } catch (e) { aviso(msgErro(e)); return; }
    finally { document.body.classList.remove('loading'); }
  }
  bl.modo = 'concl'; bl.itens = blItensConcl(); blReindex();
  if (!manter) { zera(); bl.busca = ''; $('bBusca').value = ''; window.scrollTo(0, 0); }
  blRender();
}
$('bConclVoltar').onclick = () => blModoConcl(false);

/* 7.1: celular · análise do backlog recolhida depois da lista */
$('bAnTog').onclick = () => {
  const box = document.querySelector('#blk .bsecs') || $('bAnTog').parentElement, on = !box.classList.contains('an-on');
  box.classList.toggle('an-on', on); $('bAnTog').setAttribute('aria-expanded', String(on));
  $('bAnTog').querySelector('span').textContent = on ? 'Esconder análise do backlog' : 'Ver análise do backlog';
  if (on) setTimeout(() => { const a = box.querySelector('.bsec.an'); if (a) a.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30);
};

/* ----- 7.1: técnico · cartão "Próxima OS" na tela Produção -----
   Ordem: a OS em execução (play); senão as atrasadas; senão a de prazo mais próximo; sem prazo por último.
   Usa as OS de "Minhas OS" (que trazem endereço e, quando houver, latitude/longitude para a rota). */
function proxEscolher(l) {
  const v = (l || []).filter(x => !x.concl);
  if (!v.length) return null;
  const k = x => [x.play ? 0 : 1, x.atr ? 0 : 1, x.pz || 9e15];
  return v.slice().sort((a, b) => { const A = k(a), B = k(b); return A[0] - B[0] || A[1] - B[1] || A[2] - B[2]; })[0];
}
function proxRota(x) {
  if (x.lat != null && x.lon != null && x.lat !== '' && x.lon !== '') return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(x.lat + ',' + x.lon);
  const end = [x.end, x.bai, x.cid].filter(Boolean).join(', ');
  return end ? 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(end) : '';
}
let proxPediu = false;
function proxDesenhar() {
  const box = $('proxOS'); if (!box) return;
  if (!ehTec() || state.periodo !== 'hoje' || emBacklog()) { box.hidden = true; return; }
  if (!bl.dados) {
    box.hidden = true;
    if (!proxPediu && !bl.carregando && state.cred) { proxPediu = true; const p = carregarBacklog(); if (p && p.then) p.then(proxDesenhar); }
    return;
  }
  const x = proxEscolher(bl.itensAbertos || bl.itens);
  box.innerHTML = ''; box.hidden = false;
  const h = el('div', 'px-h'); h.innerHTML = ic(x && x.play ? 'playo' : 'pin');
  h.appendChild(el('b', '', x && x.play ? 'Em execução' : 'Próxima OS'));
  if (x) { const tot = (bl.itensAbertos || bl.itens || []).length; h.appendChild(el('small', '', tot + (tot === 1 ? ' OS na sua agenda' : ' OS na sua agenda'))); }
  box.appendChild(h);
  if (!x) { box.appendChild(el('p', 'px-vazio', 'Nenhuma OS aberta na sua agenda agora.')); return; }
  const top = el('div', 'px-top');
  const pr = el('button', 'px-prot', String(x.id)); pr.type = 'button'; pr.title = 'Copiar o protocolo';
  pr.onclick = () => copiarTexto(String(x.id)); top.appendChild(pr);
  if (x.atr) top.appendChild(el('span', 'px-tag bad', 'Em atraso'));
  else if (x.pz) top.appendChild(el('span', 'px-tag' + (x.pz - Date.now() <= 3600e3 ? ' bad' : ''), 'Prazo ' + fmtDH(x.pz).slice(x.pz - Date.now() < 864e5 ? 11 : 0)));
  box.appendChild(top);
  if (x.cli) box.appendChild(el('p', 'px-cli', tc(x.cli)));
  const loc = [x.end, x.bai, x.cid].filter(Boolean).map(tc).join(' · ');
  if (loc) box.appendChild(el('p', 'px-loc', loc));
  if (x.tipo) box.appendChild(el('p', 'px-tipo', tc(x.tipo) + (x.st ? ' · ' + tc(x.st) : '')));
  const ac = el('div', 'px-ac');
  const rota = proxRota(x);
  if (rota) { const a = el('a', 'btn pri px-rota'); a.href = rota; a.target = '_blank'; a.rel = 'noopener'; a.innerHTML = ic('pin'); a.appendChild(document.createTextNode('Rota')); ac.appendChild(a); }
  const ver = el('button', 'btn px-ver', 'Ver a OS'); ver.type = 'button'; ver.onclick = () => abrirOS(x); ac.appendChild(ver);
  box.appendChild(ac);
}

$('bPrintL').onclick = () => $('bmPrint').click();   // 8.16: imprimir na própria tela (saiu do menu lateral)
