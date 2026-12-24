/* ===================== 8.23: Mensagens em massa pelo WhatsApp (gestores) =====================
   O gestor marca os técnicos, escolhe um modelo (ou escreve) e envia em fila: o app abre a conversa de cada técnico com o
   texto pronto e personalizado; quem aperta "enviar" é o gestor, no WhatsApp. O WhatsApp não deixa um site enviar sozinho.
   Dados: acao=mensagens (técnicos do escopo com os números de hoje, modelos e envios de hoje). */
const mg = { d: null, t: 0, k: '', busy: false, erro: '', sel: new Set(), seg: 'todos', busca: '', folga: false, texto: '', modelo: '', cat: '', prev: 0, passo: 'quem', fila: null, vendoFila: false, enviando: false,
  aba: 'nova', canal: 'wa', conf: false, dias: 7, ultGrupo: '', h: { per: 'hoje', q: '', d: null, k: '', busy: false, erro: '', ab: new Set() } };
const MG_TTL = 2 * 60000, MG_TXT_MAX = 1500;
const mgBase = () => LC + lcUser() + ':msg';                        // some ao sair da conta (lcLimpa)
const mgChave = () => (state.cred && state.cred.login) + '|' + outrasSig('msg') + '|' + (state.sups || []).join(',');
const mgNum = n => (Math.round(n * 100) / 100).toString().replace('.', ',');
const mgPl = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
const mgFalta = t => Math.max(0, Math.ceil((Number(t.meta) || 0) - (Number(t.concl) || 0) - 1e-9));

const mgPode = t => mg.canal === 'app' ? !!t.log : !!telWa(t.tel);      // aviso no app não precisa de telefone, só de login
const mgIds = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const mgLink = lote => location.origin + location.pathname.replace(/[^/]*$/, '') + '?aviso=' + lote;
/* ----- campos que mudam para cada técnico ----- */
function mgListaOS(l, total) {
  if (!l || !l.length) return 'nenhuma';
  const r = l.map((o, i) => (i + 1) + '. *' + o.id + '*' + (o.cli ? ' · ' + tc(o.cli) : '') + '\n' + [o.bai || o.cid ? tc(o.bai || o.cid) : '', o.pz ? 'prazo ' + fmtDH(o.pz) : 'sem prazo'].filter(Boolean).join(' · '));
  if (total > l.length) r.push('… e mais ' + (total - l.length));
  return r.join('\n');
}
const MG_VARS = [
  ['saudacao', 'Saudação', () => saudacao()],
  ['nome', 'Nome', t => tc(String(t.nome).trim().split(/\s+/)[0])],
  ['nomecompleto', 'Nome completo', t => tc(t.nome)],
  ['concluidas', 'Concluídas', t => String(t.concl || 0)],
  ['meta', 'Meta', t => mgNum(t.meta || 0)],
  ['faltam', 'Faltam', t => String(mgFalta(t))],
  ['agenda', 'Agenda', t => String(t.agenda || 0)],
  ['atrasadas', 'Em atraso', t => String(t.atr || 0)],
  ['prioridades', 'Prioridades', t => String(t.prio || 0)],
  ['lista_atrasadas', 'Lista das atrasadas', t => mgListaOS(t.osAtr, t.atr)],
  ['lista_prioridades', 'Lista das prioridades', t => mgListaOS(t.osPrio, t.prio)],
  ['supervisor', 'Supervisor', t => tc(t.sup || '')],
  ['data', 'Data', () => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza', day: '2-digit', month: '2-digit' }).format(new Date())],
  ['hora', 'Hora', () => hhmm(Date.now())]
];
const mgVar = k => { const n = semAcento(k); return MG_VARS.find(v => v[0] === n); };
const mgTexto = (txt, t) => String(txt || '').replace(/\{([^{}\n]{1,30})\}/g, (m, k) => { const v = mgVar(k.trim()); return v ? v[2](t) : m; }).trim();
const mgVarErradas = txt => { const r = []; String(txt || '').replace(/\{([^{}\n]{1,30})\}/g, (m, k) => { if (!mgVar(k.trim()) && r.indexOf(m) < 0) r.push(m); return m; }); return r; };
// negrito, itálico e riscado do WhatsApp, sem innerHTML
function mgFormatar(box, txt) {
  box.textContent = '';
  const re = /([*_~])(?=\S)([^\n]*?\S)\1(?![\p{L}\p{N}])/gu; let i = 0, m;
  while ((m = re.exec(txt))) {
    const ant = m.index ? txt[m.index - 1] : ' ';
    if (/[\p{L}\p{N}]/u.test(ant)) { re.lastIndex = m.index + 1; continue; }
    box.appendChild(document.createTextNode(txt.slice(i, m.index)));
    const f = el({ '*': 'strong', _: 'em', '~': 's' }[m[1]]); mgFormatar(f, m[2]); box.appendChild(f); i = m.index + m[0].length;
  }
  box.appendChild(document.createTextNode(txt.slice(i)));
}

/* ----- grupos inteligentes ----- */
const MG_SEGS = [
  ['todos', 'Todos', 'users', '', () => true],
  ['falta', 'Abaixo da meta', 'gap', 'warn', t => mgFalta(t) > 0],
  ['zero', 'Sem conclusão', 'dots', 'bad', t => !t.concl],
  ['ocioso', 'OS sem play', 'hourglass', 'warn', t => t.play === 'parado'],
  ['atr', 'OS em atraso', 'clock', 'bad', t => t.atr > 0],
  ['prio', 'Com prioridade', 'star', '', t => t.prio > 0],
  ['meta', 'Meta batida', 'trophy', 'ok', t => t.meta > 0 && !mgFalta(t)],
  ['sem', 'Sem mensagem', 'chat', '', t => !t.env]
];
const mgTodos = () => (mg.d ? mg.d.tecnicos : []);
const mgBaseTecs = () => mgTodos().filter(t => mg.folga || !t.fora);
function mgVisiveis() {
  const f = MG_SEGS.find(s => s[0] === mg.seg)[4], q = semAcento(mg.busca).trim();
  return mgBaseTecs().filter(t => f(t) && (!q || semAcento(t.nome + ' ' + t.sup + ' ' + t.tipo).includes(q)))
    .sort(mgOrdem);
}
const mgOrdem = (a, b) => tc(a.sup).localeCompare(tc(b.sup), 'pt-BR') || a.nome.localeCompare(b.nome, 'pt-BR');
const mgSel = () => mgTodos().filter(t => mg.sel.has(nk(t.nome)) && mgPode(t)).sort(mgOrdem);
function mgMarcar(lista, on) { lista.forEach(t => { if (mgPode(t)) { if (on) mg.sel.add(nk(t.nome)); else mg.sel.delete(nk(t.nome)); } }); mgSelMudou(); }
function mgPodar() { const v = new Set(mgBaseTecs().filter(mgPode).map(t => nk(t.nome))); mg.sel.forEach(k => { if (!v.has(k)) mg.sel.delete(k); }); }

/* ----- carga ----- */
function mgPedido(o) {
  const q = qAuth(new URLSearchParams(Object.assign({ acao: 'mensagens' }, o)));
  if (papel() === 'coordenador' && state.sups && state.sups.length) q.set('sups', state.sups.join('|'));
  return outrasQ(q, 'msg');
}
function mgPedidoObj(o) { return Object.assign(Object.fromEntries(mgPedido({})), o); }
async function mgCarregar(forcar) {
  if (!state.cred || ehTec()) return;
  const k = mgChave();
  if (!forcar && mg.k === k && mg.d && Date.now() - mg.t < MG_TTL) return;
  if (mg.busy) { if (mg.busyK !== k) mg.denovo = true; return; }
  mg.busy = true; mg.busyK = k; if (!mg.d || mg.k !== k) mgDesenhar();
  try {
    const j = await buscarServidor(mgPedido({ modo: 'listar' }), 60000);
    if (k === mgChave()) { mg.d = j; mg.k = k; mg.t = Date.now(); mg.erro = ''; mgMesclarEnvios(); mgPodar(); }
  } catch (e) { mg.erro = msgErro(e); if (mg.k !== k) mg.d = null; }
  mg.busy = false;
  if (mg.denovo) { mg.denovo = false; mgCarregar(true); return; }
  if (!mg.vendoFila && mg.aba !== 'hist') mgDesenhar();
}
function abrirMensagens() {
  if (ehTec() || !state.cred) return;
  const u = lcUser();
  if (mg.u !== u) {                                                   // outra conta neste aparelho: começa do zero
    mg.u = u; mg.d = null; mg.sel.clear(); mg.modelo = ''; mg.seg = 'todos'; mg.busca = ''; mg.cat = ''; mg.vendoFila = false; mg.aba = 'nova'; mg.h.d = null; mg.h.ab.clear();
    mg.texto = store.get(mgBase() + 'tx', '') || '';
    const f = store.get(mgBase() + 'fila', null); mg.fila = f && f.dia === dataHoje() && Array.isArray(f.itens) && f.itens.length ? f : null;
  }
  abrirPagina($('dlgMsg'));
  mgDesenhar(); mgCarregar(false); mgRegistrarPend();
}
$('mgFechar').onclick = () => $('dlgMsg').close();
$('mgRef').onclick = () => { $('mgRef').classList.add('girando'); (mg.aba === 'hist' ? mgHistCarregar(true) : mgCarregar(true)).finally(() => $('mgRef').classList.remove('girando')); };
document.querySelectorAll('.msgbtn').forEach(b => b.addEventListener('click', () => { if (typeof menusFechar === 'function') menusFechar(); abrirMensagens(); }));

/* ----- tela: montar mensagem ----- */
function mgDesenhar() {
  const b = $('mgCorpo'); if (!b) return;
  if (mg.vendoFila && mg.fila) { mgFilaDesenhar(); return; }
  b.innerHTML = ''; $('mgBarra').hidden = true;
  const abas = el('div', 'mg-abas'); abas.setAttribute('role', 'group'); abas.setAttribute('aria-label', 'Seções');
  [['nova', 'Nova mensagem'], ['hist', 'Histórico'], ['lem', 'Lembretes']].forEach(([k, n]) => { const x = el('button', mg.aba === k ? 'on' : '', n); x.type = 'button'; x.setAttribute('aria-pressed', String(mg.aba === k)); x.onclick = () => { mg.aba = k; mgDesenhar(); if (k === 'hist') mgHistCarregar(false); else mgCarregar(false); b.querySelector('.mg-abas .on').focus({ preventScroll: true }); }; abas.appendChild(x); });
  b.appendChild(abas);
  if (mg.aba === 'hist') { mgHist(b); return; }
  if (!mg.d) {
    if (mg.erro && !mg.busy) {
      const v = el('div', 'g-vazio', mg.erro), r = el('button', 'btn mg-re', 'Tentar de novo'); r.type = 'button'; r.onclick = () => mgCarregar(true); v.appendChild(r); b.appendChild(v);
    } else { const s = el('div', 'mg-skel'); s.setAttribute('aria-label', 'Carregando os técnicos'); for (let i = 0; i < 6; i++) s.appendChild(el('i')); b.appendChild(s); }
    return;
  }
  if (mg.erro) b.appendChild(el('div', 'g-aviso', 'Não deu para atualizar (' + mg.erro + '). Mostrando a última leitura.'));
  if (mg.aba === 'lem') { mgLem(b); return; }
  const pend = mg.fila ? mg.fila.itens.filter(i => i.st === 'pend' || i.st === 'aberta').length : 0;
  if (pend) {
    const r = el('div', 'mg-retoma'); r.innerHTML = ic('send');
    r.appendChild(el('span', '', 'Envio em andamento: ' + mgPl(pend, 'técnico ainda não recebeu', 'técnicos ainda não receberam') + ' “' + mg.fila.tit + '”.'));
    const c = el('button', 'btn pri', 'Continuar'); c.type = 'button'; c.onclick = () => { mg.vendoFila = true; mgDesenhar(); };
    const x = el('button', 'btn', 'Descartar'); x.type = 'button'; x.onclick = () => { mg.fila = null; mgFilaGuardar(); mgDesenhar(); };
    r.append(c, x); b.appendChild(r);
  }
  const ag = el('div', 'mg-agora'); ag.id = 'mgAgora'; b.appendChild(ag);
  const ab = el('div', 'mg-passos'); ab.setAttribute('role', 'group'); ab.setAttribute('aria-label', 'Etapas');
  [['quem', '1', 'Técnicos'], ['msg', '2', 'Mensagem']].forEach(([k, n, t]) => {
    const x = el('button'); x.type = 'button'; x.dataset.p = k; x.appendChild(el('i', '', n)); x.appendChild(document.createTextNode(t)); x.appendChild(el('b'));
    x.onclick = () => mgPasso(k); ab.appendChild(x);
  });
  b.appendChild(ab);
  const g = el('div', 'mg-grade'); g.id = 'mgGrade';
  // 1. quem recebe
  const q = el('section', 'mg-col mg-quem'); q.setAttribute('aria-label', 'Quem recebe');
  const sg = el('div', 'mg-segs'); sg.id = 'mgSegs'; sg.setAttribute('role', 'group'); sg.setAttribute('aria-label', 'Filtrar técnicos'); q.appendChild(sg);
  const gr = el('div', 'mg-grps'); gr.id = 'mgGrps'; q.appendChild(gr);
  const bar = el('div', 'mg-fbar');
  const inp = el('input', 'g-busca'); inp.type = 'search'; inp.placeholder = 'Buscar técnico ou equipe'; inp.value = mg.busca; inp.setAttribute('aria-label', 'Buscar técnico ou equipe');
  inp.oninput = () => { mg.busca = inp.value; mgLista(); }; bar.appendChild(inp);
  const nf = mgTodos().filter(t => t.fora).length;
  if (nf) {
    const l = el('label', 'mg-folga'), c = el('input'); c.type = 'checkbox'; c.checked = mg.folga;
    c.onchange = () => { mg.folga = c.checked; mgPodar(); mgSelMudou(); mgLista(); }; l.append(c, el('span', '', 'Incluir ' + mgPl(nf, 'de folga', 'de folga'))); bar.appendChild(l);
  }
  const mt = el('button', 'btn mg-mt'); mt.type = 'button'; mt.id = 'mgMt'; bar.appendChild(mt);
  q.appendChild(bar);
  const li = el('div', 'mg-lista'); li.id = 'mgLista'; q.appendChild(li); g.appendChild(q);
  // 2. mensagem
  const m = el('section', 'mg-col mg-msg'); m.setAttribute('aria-label', 'Mensagem');
  const cn = el('div', 'mg-canal'); cn.setAttribute('role', 'radiogroup'); cn.setAttribute('aria-label', 'Por onde enviar');
  [['wa', 'chat', 'WhatsApp', 'Uma conversa por vez, você aperta enviar'], ['app', 'bell', 'Aviso no Curujito', 'Vai para todos de uma vez']].forEach(([k, i, n, sb]) => {
    const l = el('label', mg.canal === k ? 'on' : ''), r = el('input'); r.type = 'radio'; r.name = 'mgCanal'; r.checked = mg.canal === k;
    r.onchange = () => { mg.canal = k; mgPodar(); mgDesenhar(); $('mgCorpo').querySelector('.mg-canal .on input').focus({ preventScroll: true }); };
    l.append(r); l.insertAdjacentHTML('beforeend', ic(i)); const x = el('span'); x.append(el('b', '', n), el('small', '', sb)); l.appendChild(x); cn.appendChild(l);
  });
  m.appendChild(cn);
  const mh = el('div', 'mg-h'); mh.appendChild(el('h3', '', 'Modelos'));
  const nv = el('button', 'btn mg-novo'); nv.type = 'button'; nv.innerHTML = ic('plus'); nv.appendChild(document.createTextNode('Novo modelo')); nv.onclick = () => mgModAbrir(null, '', nv); mh.appendChild(nv); m.appendChild(mh);
  const ct = el('div', 'mg-cats'); ct.id = 'mgCats'; ct.setAttribute('role', 'group'); ct.setAttribute('aria-label', 'Categoria'); m.appendChild(ct);
  const mo = el('div', 'mg-mods'); mo.id = 'mgMods'; m.appendChild(mo);
  const eh = el('div', 'mg-h'); const lb = el('label', 'mg-lb', 'Mensagem'); lb.htmlFor = 'mgTexto'; eh.appendChild(lb);
  const sv = el('button', 'btn mg-salvar'); sv.type = 'button'; sv.id = 'mgSalvar'; sv.innerHTML = ic('save'); sv.appendChild(document.createTextNode('Salvar como modelo')); sv.onclick = () => mgModAbrir(null, mg.texto, sv); eh.appendChild(sv); m.appendChild(eh);
  const ed = el('div', 'mg-ed'), ta = el('textarea'); ta.id = 'mgTexto'; ta.rows = 4; ta.maxLength = MG_TXT_MAX; ta.placeholder = 'Escolha um modelo ou escreva a mensagem'; ta.value = mg.texto;
  ta.oninput = () => { mg.texto = ta.value; mgTextoMudou(); };
  const cx = el('div'); mgVarChips(cx, ta); ed.append(ta, cx); m.appendChild(ed);
  const op = el('div', 'mg-op');
  if (mg.canal === 'wa') {
    const l = el('label', 'mg-folga'), c = el('input'); c.type = 'checkbox'; c.checked = mg.conf; c.onchange = () => { mg.conf = c.checked; mgPrevia(); }; l.append(c, el('span', '', 'Pedir “Estou ciente” (vai um link do Curujito)')); op.appendChild(l);
    const im = el('button', 'btn mg-img'); im.type = 'button'; im.innerHTML = ic('upl'); im.appendChild(document.createTextNode('Imagem')); im.onclick = () => mgImgAbrir(im); op.appendChild(im);
  } else {
    const l = el('label', 'mg-vale', 'Aparece para o técnico até'), c = el('select', 'pr-sel'); [[1, 'o fim de hoje'], [3, '3 dias'], [7, '7 dias'], [30, '30 dias']].forEach(([v, n]) => { const o = el('option', '', n); o.value = v; o.selected = v === mg.dias; c.appendChild(o); }); c.onchange = () => { mg.dias = Number(c.value); }; l.appendChild(c); op.appendChild(l);
  }
  m.appendChild(op);
  const av = el('p', 'mg-av'); av.id = 'mgAv'; av.setAttribute('role', 'status'); m.appendChild(av);
  const pv = el('div', 'mg-prev'); pv.id = 'mgPrev'; m.appendChild(pv);
  g.appendChild(m); b.appendChild(g);
  mgAgora(); mgGrupos(); mgPasso(mg.passo, true); mgLista(); mgModelos(); mgSelMudou();
}
function mgPasso(k, quieto) {
  mg.passo = k; const g = $('mgGrade'); if (!g) return;
  g.dataset.passo = k;
  document.querySelectorAll('.mg-passos button').forEach(x => { const on = x.dataset.p === k; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
  if (!quieto) $('mgCorpo').scrollTop = 0;
  mgBarra();
}
function mgSegs() {
  const s = $('mgSegs'); if (!s) return; s.innerHTML = '';
  const base = mgBaseTecs();
  MG_SEGS.forEach(([k, n, i, c, f]) => {
    const qt = base.filter(f).length, on = mg.seg === k;
    const b = el('button', 'mg-seg ' + c + (on ? ' on' : '')); b.type = 'button'; b.disabled = !qt && !on; b.setAttribute('aria-pressed', String(on));
    b.innerHTML = ic(i); b.append(el('b', '', String(qt)), el('span', '', n));
    b.onclick = () => { mg.seg = on ? 'todos' : k; mgLista(); const nb = $('mgSegs').children[MG_SEGS.findIndex(x => x[0] === k)]; if (nb) nb.focus({ preventScroll: true }); };
    s.appendChild(b);
  });
}
function mgLista() {
  const l = $('mgLista'); if (!l) return;
  mgSegs(); l.innerHTML = '';
  const vis = mgVisiveis();
  if (!vis.length) l.appendChild(el('div', 'g-vazio', 'Nenhum técnico neste filtro.'));
  const eq = new Map(); vis.forEach(t => { const k = t.sup || ''; if (!eq.has(k)) eq.set(k, []); eq.get(k).push(t); });
  eq.forEach((ts, sup) => {
    const s = el('section', 'mg-eq'), h = el('label', 'mg-eqh'), c = el('input'); c.type = 'checkbox'; c.dataset.eq = nk(sup);
    c.onchange = () => mgMarcar(ts, c.checked);
    h.append(c, el('b', '', sup ? 'Equipe ' + tc(sup) : 'Sem equipe'), el('small', '')); s.appendChild(h); s._ts = ts;
    const g = el('div', 'mg-tecs'); ts.forEach(t => g.appendChild(mgCartao(t))); s.appendChild(g); l.appendChild(s);
  });
  mgPintarSel();
}
function mgCartao(t) {
  const tel = mgPode(t), c = el('label', 'mg-tec' + (tel ? '' : ' sem')), i = el('input'); i.type = 'checkbox'; i.dataset.t = nk(t.nome); i.disabled = !tel;
  i.onchange = () => mgMarcar([t], i.checked);
  const p = t.meta > 0 ? Math.min(100, Math.round(t.concl / t.meta * 100)) : 0;
  const av = el('span', 'mg-av2'); av.style.setProperty('--p', p); av.appendChild(el('i', '', iniciais(t.nome))); av.setAttribute('aria-hidden', 'true');
  const nb = el('span', 'mg-nb'); nb.append(el('b', '', tc(t.nome)), el('small', '', t.concl + ' de ' + mgNum(t.meta || 0) + ' OS' + (t.agenda ? ' · ' + t.agenda + ' na agenda' : '')));
  const tg = el('span', 'mg-tags'), tag = (x, k) => tg.appendChild(el('em', k || '', x));
  if (!tel) tag(mg.canal === 'app' ? 'Sem login no app' : 'Sem contato', 'bad');
  if (t.fora) tag({ folga: 'Folga', dayoff: 'Day off', ferias: 'Férias', afast: 'Afastado' }[t.fora] || 'Fora da escala');
  if (t.atr) tag(mgPl(t.atr, 'em atraso', 'em atraso'), 'bad');
  if (t.play === 'parado') tag('Sem play', 'warn');
  if (t.prio) tag(mgPl(t.prio, 'prioridade', 'prioridades'), 'acc');
  if (t.env) { tag('Recebeu ' + hhmm(t.env.ms), 'ok'); c.title = 'Última mensagem hoje: ' + (t.env.tit || '') + (t.env.por ? ' (por ' + tc(t.env.por) + ')' : ''); }
  if (tg.childNodes.length) nb.appendChild(tg);
  const ck = el('span', 'mg-ck'); ck.innerHTML = ic('tick');
  c.append(i, av, nb, ck);
  return c;
}
function mgPintarSel() {
  document.querySelectorAll('#mgLista .mg-tec input').forEach(i => { i.checked = mg.sel.has(i.dataset.t); i.parentNode.classList.toggle('on', i.checked); });
  document.querySelectorAll('#mgLista .mg-eq').forEach(s => {
    const ok = s._ts.filter(mgPode), n = ok.filter(t => mg.sel.has(nk(t.nome))).length, c = s.querySelector('.mg-eqh input');
    c.disabled = !ok.length; c.checked = !!ok.length && n === ok.length; c.indeterminate = n > 0 && n < ok.length; s.querySelector('.mg-eqh small').textContent = n + ' de ' + ok.length;
  });
  const vis = mgVisiveis().filter(mgPode), tudo = vis.length > 0 && vis.every(t => mg.sel.has(nk(t.nome))), b = $('mgMt');
  if (b) { b.disabled = !vis.length; b.textContent = (tudo ? 'Desmarcar ' : 'Marcar ') + mgPl(vis.length, 'técnico', 'técnicos'); b.onclick = () => mgMarcar(mgVisiveis(), !tudo); }
}
function mgSelMudou() { mgPintarSel(); mgGrupos(); mgPrevia(); mgBarra(); }

/* ----- modelos ----- */
function mgModelos() {
  const c = $('mgCats'), l = $('mgMods'); if (!c || !l) return;
  const ms = mg.d.modelos || [], cats = (mg.d.cats || []).filter(x => ms.some(m => m.cat === x));
  if (mg.cat && cats.indexOf(mg.cat) < 0) mg.cat = '';
  c.innerHTML = '';
  [''].concat(cats).forEach(k => { const b = el('button', 'mg-cat' + (mg.cat === k ? ' on' : ''), k || 'Todos'); b.type = 'button'; b.setAttribute('aria-pressed', String(mg.cat === k)); b.onclick = () => { mg.cat = k; mgModelos(); }; c.appendChild(b); });
  l.innerHTML = '';
  const v = ms.filter(m => !mg.cat || m.cat === mg.cat);
  if (!v.length) l.appendChild(el('p', 'mg-vz', 'Nenhum modelo ainda. Crie o primeiro em “Novo modelo”.'));
  v.forEach(m => {
    const on = mg.modelo === m.id, k = el('div', 'mg-mod' + (on ? ' on' : '')), u = el('button', 'mg-usar'); u.type = 'button'; u.setAttribute('aria-pressed', String(on));
    const cab = el('span', 'mg-mc'); cab.appendChild(el('em', '', m.cat)); if (!m.todos) { const s = el('em', 'so'); s.innerHTML = ic('lock'); s.appendChild(document.createTextNode('Só você')); cab.appendChild(s); }
    u.append(cab, el('b', '', m.titulo), el('small', '', m.texto.replace(/[*_~]/g, '').replace(/\s+/g, ' ')));
    u.onclick = () => mgUsar(m); k.appendChild(u);
    if (m.ed) {
      const a = el('div', 'mg-ma');
      const e = el('button', '', 'Editar'); e.type = 'button'; e.setAttribute('aria-label', 'Editar o modelo ' + m.titulo); e.onclick = () => mgModAbrir(m, '', e);
      const x = el('button', '', 'Excluir'); x.type = 'button'; x.setAttribute('aria-label', 'Excluir o modelo ' + m.titulo); x.onclick = () => mgModExcluir(m, x);
      a.append(e, x); k.appendChild(a);
    }
    l.appendChild(k);
  });
}
function mgUsar(m) {
  const t = mg.texto.trim();
  if (t && !(mg.d.modelos || []).some(x => x.texto.trim() === t) && t !== m.texto.trim() && !window.confirm('Trocar o texto que você escreveu pelo modelo “' + m.titulo + '”?')) return;
  mg.modelo = m.id; mg.texto = m.texto; const ta = $('mgTexto'); ta.value = m.texto;
  mgModelos(); mgTextoMudou();
  const b = document.querySelector('.mg-mod.on .mg-usar'); if (b) b.focus({ preventScroll: true });
}
function mgTextoMudou() { store.set(mgBase() + 'tx', mg.texto); mgPrevia(); mgBarra(); }
// botões de campo (nome, faltam...) e negrito; colocam no lugar do cursor
function mgVarChips(box, ta) {
  box.className = 'mg-vars'; box.innerHTML = ''; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Inserir na mensagem');
  const por = (a, z) => {
    const s = ta.selectionStart, e = ta.selectionEnd, meio = ta.value.slice(s, e), novo = a + (z == null ? '' : meio + z);
    if (ta.value.length - (e - s) + novo.length > MG_TXT_MAX) return;
    ta.setRangeText(novo, s, e, 'end'); if (z != null && !meio) ta.selectionStart = ta.selectionEnd = s + a.length;
    ta.focus({ preventScroll: true }); ta.dispatchEvent(new Event('input'));
  };
  const n = el('button', 'fmt'); n.type = 'button'; n.appendChild(el('strong', '', 'N')); n.title = 'Negrito'; n.setAttribute('aria-label', 'Negrito'); n.onclick = () => por('*', '*'); box.appendChild(n);
  MG_VARS.forEach(v => { const b = el('button', '', v[1]); b.type = 'button'; b.title = 'Insere {' + v[0] + '}: muda para cada técnico'; b.onclick = () => por('{' + v[0] + '}'); box.appendChild(b); });
  ['👍', '✅', '⚠️', '💪', '👏', '🎯'].forEach(x => { const b = el('button', 'emo', x); b.type = 'button'; b.setAttribute('aria-label', 'Inserir ' + x); b.onclick = () => por(x); box.appendChild(b); });
}
const mgPeConf = lote => '\n\n✅ Confirme que leu: ' + mgLink(lote);
function mgBolha(txt) { const w = el('div', 'mg-chat'), b = el('div', 'mg-bol'), t = el('div'); mgFormatar(t, txt); b.append(t, el('small', '', hhmm(Date.now()))); w.appendChild(b); return w; }
function mgPrevia() {
  const p = $('mgPrev'); if (!p) return; p.innerHTML = '';
  const l = mgSel(), ex = !l.length, t = ex ? mgBaseTecs()[0] : l[mg.prev = ((mg.prev % l.length) + l.length) % l.length], av = $('mgAv'), er = mgVarErradas(mg.texto);
  av.textContent = er.length ? 'Campo que não existe: ' + er.join(', ') + '. Use os botões abaixo do texto.' : mg.texto.length > MG_TXT_MAX - 200 ? mg.texto.length + ' de ' + MG_TXT_MAX + ' letras' : '';
  av.classList.toggle('bad', !!er.length);
  if (!t) return;
  const h = el('div', 'mg-ph'); h.appendChild(el('span', '', ex ? 'Exemplo com' : 'Prévia para')); h.appendChild(el('b', '', tc(t.nome)));
  if (l.length > 1) {
    const nav = el('span', 'mg-nav'), bt = (d, n) => { const b = el('button', d < 0 ? 'ant' : ''); b.type = 'button'; b.setAttribute('aria-label', n); b.innerHTML = ic('chev'); b.onclick = () => { mg.prev += d; mgPrevia(); $('mgPrev').querySelectorAll('.mg-nav button')[d < 0 ? 0 : 1].focus({ preventScroll: true }); }; return b; };
    nav.append(bt(-1, 'Técnico anterior'), el('small', '', (mg.prev + 1) + ' de ' + l.length), bt(1, 'Próximo técnico')); h.appendChild(nav);
  }
  p.appendChild(h);
  p.appendChild(mg.texto.trim() ? mgBolha(mgTexto(mg.texto, t) + (mg.canal === 'wa' && mg.conf ? mgPeConf('…') : '')) : (() => { const w = el('div', 'mg-chat'); w.appendChild(el('p', 'mg-vz', 'A mensagem aparece aqui como o técnico vai receber.')); return w; })());
}
function mgBarra() {
  const b = $('mgBarra'); if (!b || !mg.d || mg.vendoFila || mg.aba !== 'nova') return;
  const l = mgSel(), ja = l.filter(t => t.env), tx = !!mg.texto.trim(), er = mgVarErradas(mg.texto).length;
  b.hidden = false; b.innerHTML = '';
  const pil = el('div', 'mg-pil'); pil.setAttribute('aria-hidden', 'true'); l.slice(0, 5).forEach(t => pil.appendChild(el('i', '', iniciais(t.nome)))); if (l.length > 5) pil.appendChild(el('i', 'mais', '+' + (l.length - 5)));
  const i = el('div', 'mg-bi'); i.appendChild(el('b', '', l.length ? mgPl(l.length, 'técnico marcado', 'técnicos marcados') : 'Nenhum técnico marcado'));
  if (ja.length) { const r = el('button', 'mg-tirar', 'Tirar ' + mgPl(ja.length, 'que já recebeu hoje', 'que já receberam hoje')); r.type = 'button'; r.onclick = () => mgMarcar(ja, false); i.appendChild(r); }
  else i.appendChild(el('small', '', !l.length ? 'Marque quem vai receber' : !tx ? 'Escolha ou escreva a mensagem' : er ? 'Corrija o campo que não existe' : 'Tudo pronto para enviar'));
  b.append(pil, i);
  const mob = document.body.classList.contains('m-mob') || window.innerWidth < 1100;
  const go = el('button', 'btn pri mg-go'); go.type = 'button';
  if (mob && mg.passo === 'quem') { go.appendChild(document.createTextNode('Mensagem')); go.insertAdjacentHTML('beforeend', ic('chev')); go.disabled = !l.length; go.onclick = () => mgPasso('msg'); }
  else { const app = mg.canal === 'app'; go.innerHTML = ic(app ? 'bell' : 'send'); go.appendChild(document.createTextNode(l.length ? (app ? 'Avisar ' : 'Enviar para ') + l.length : app ? 'Avisar' : 'Enviar')); go.disabled = !l.length || !tx || !!er; go.onclick = () => (app ? mgAvisar(go) : mgComecar(go)); }
  b.appendChild(go);
  const p = document.querySelector('.mg-passos [data-p="quem"] b'); if (p) { p.textContent = l.length || ''; p.hidden = !l.length; }
}
window.addEventListener('resize', () => { if (paginaAtual() === 'msg') mgBarra(); });

/* ----- modelo: criar, editar, excluir ----- */
let mmAtual = null, mmCat = 'Geral';
mgVarChips($('mmVars'), $('mmTexto'));
function mmCats() {
  const c = $('mmCats'); c.innerHTML = '';
  ((mg.d && mg.d.cats) || ['Geral']).forEach(k => { const l = el('label', 'mg-cat' + (k === mmCat ? ' on' : '')), i = el('input'); i.type = 'radio'; i.name = 'mmCat'; i.checked = k === mmCat; i.onchange = () => { mmCat = k; c.querySelectorAll('label').forEach(x => x.classList.toggle('on', x === l)); }; l.append(i, document.createTextNode(k)); c.appendChild(l); });
}
function mgModAbrir(m, texto, opener) {
  mmAtual = m; mmCat = m ? m.cat : mg.cat || 'Geral';
  $('mmTit').textContent = m ? 'Editar modelo' : 'Novo modelo'; $('mmNome').value = m ? m.titulo : ''; $('mmTexto').value = m ? m.texto : texto || '';
  $('mmTodos').checked = m ? m.todos : true; $('mmTodos').disabled = !!(m && m.pronto); $('mmErro').textContent = ''; $('mmSalvar').disabled = false; mmCats();
  abrirDlg($('dlgMsgMod'), opener); if (!m) $('mmNome').focus();
}
$('mmCancelar').onclick = () => $('dlgMsgMod').close();
$('mmForm').addEventListener('submit', async e => {
  e.preventDefault();
  const tit = $('mmNome').value.trim(), txt = $('mmTexto').value.trim(), er = mgVarErradas(txt), erro = x => { $('mmErro').textContent = x; };
  if (!tit) { erro('Dê um título para o modelo.'); $('mmNome').focus(); return; }
  if (!txt) { erro('Escreva a mensagem do modelo.'); $('mmTexto').focus(); return; }
  if (er.length) { erro('Campo que não existe: ' + er.join(', ') + '.'); return; }
  const b = $('mmSalvar'), id = mmAtual ? mmAtual.id : ''; b.disabled = true; b.textContent = 'Salvando…'; erro('');
  try {
    const j = await buscarServidor(authObj({ acao: 'mensagens', modo: 'salvar', id, titulo: tit, texto: txt, cat: mmCat, todos: $('mmTodos').checked ? '1' : '0' }), 30000);
    const usa = !mg.texto.trim() || mg.texto.trim() === txt || (id && mg.modelo === id && mmAtual && mg.texto.trim() === mmAtual.texto.trim());
    mg.d.modelos = j.modelos; if (mg.cat && mg.cat !== mmCat) mg.cat = '';
    if (usa) { mg.modelo = j.id; mg.texto = txt; if ($('mgTexto')) $('mgTexto').value = txt; }
    $('dlgMsgMod').close(); if (!mg.vendoFila) { mgModelos(); mgTextoMudou(); }
  } catch (x) { erro(msgErro(x)); }
  b.disabled = false; b.textContent = 'Salvar modelo';
});
async function mgModExcluir(m, b) {
  if (!window.confirm('Excluir o modelo “' + m.titulo + '”?' + (m.todos ? ' Ele some para todos os gestores.' : ''))) return;
  b.disabled = true; b.textContent = 'Excluindo…';
  try { const j = await buscarServidor(authObj({ acao: 'mensagens', modo: 'excluir', id: m.id }), 30000); mg.d.modelos = j.modelos; if (mg.modelo === m.id) mg.modelo = ''; mgModelos(); }
  catch (x) { window.alert(msgErro(x)); b.disabled = false; b.textContent = 'Excluir'; }
}

/* ----- fila de envio ----- */
// guardada no aparelho: no celular o app pode ser fechado enquanto o WhatsApp está aberto
function mgFilaGuardar() { if (mg.fila) store.set(mgBase() + 'fila', mg.fila); else store.del(mgBase() + 'fila'); }
async function mgComecar(bt) {
  const l = mgSel(); if (!l.length || !mg.texto.trim()) return;
  if (mg.fila && mg.fila.itens.some(i => i.st === 'pend' || i.st === 'aberta') && !window.confirm('Há um envio em andamento. Descartar e começar este?')) return;
  const m = (mg.d.modelos || []).find(x => x.id === mg.modelo && x.texto.trim() === mg.texto.trim()), base = mgIds(), tit = m ? m.titulo : 'Mensagem avulsa', pe = mg.conf ? mgPeConf(base) : '';
  const itens = l.map((t, i) => ({ id: base + '-' + i, nome: t.nome, tel: telWa(t.tel), txt: mgTexto(mg.texto, t) + pe, st: 'pend', env: t.env ? t.env.ms : 0 }));
  const gde = itens.find(x => x.txt.length > WA_MAX); if (gde) { window.alert('A mensagem de ' + tc(gde.nome) + ' ficou grande demais para o WhatsApp. Encurte o texto ou use o aviso no Curujito.'); return; }
  if (mg.conf) {                                                  // o link precisa existir antes de o técnico receber
    const h = bt.innerHTML; bt.disabled = true; bt.textContent = 'Preparando…';
    try {
      const r = await buscarServidor(mgPedidoObj({ modo: 'aviso', canal: 'wa', lote: base, titulo: tit, dias: 7, itens: JSON.stringify(l.map(t => ({ tec: t.nome, txt: mgTexto(mg.texto, t) }))) }), 45000);
      if (r.fora && r.fora.length) { const f = new Set(r.fora.map(nk)); itens.forEach(x => { if (f.has(nk(x.nome))) x.txt = x.txt.slice(0, -pe.length); }); }      // sem login não tem como confirmar: vai sem o link
    } catch (e) { window.alert('Não deu para criar o link de confirmação: ' + msgErro(e)); bt.innerHTML = h; bt.disabled = false; return; }
  }
  mg.fila = { dia: dataHoje(), tit, i: 0, itens };
  mg.vendoFila = true; mgFilaGuardar(); mgDesenhar(); $('mgCorpo').scrollTop = 0;
}
const mgAberto = i => i.st === 'pend' || i.st === 'aberta';
function mgProximo(de) { const l = mg.fila.itens; for (let n = 1; n <= l.length; n++) { const j = (de + n) % l.length; if (mgAberto(l[j])) return j; } return -1; }
function mgAbrirConversa(ix) {
  if (!waModo()) { escolherWa(() => mgAbrirConversa(ix)); return; }
  const f = mg.fila, x = f.itens[ix]; f.i = ix; x.st = 'aberta'; mgFilaGuardar();
  abrirWa(x.tel, x.txt); mgFilaDesenhar();
}
function mgMarcarItem(ix, st) {
  const f = mg.fila, x = f.itens[ix]; x.st = st;
  if (st === 'ok') { x.ms = Date.now(); const p = store.get(mgBase() + 'reg', []); p.push({ id: x.id, tec: x.nome, tit: f.tit, ms: x.ms }); store.set(mgBase() + 'reg', p); mgMesclarEnvios(); mgRegistrarPend(); }
  const n = mgProximo(ix); if (n >= 0) f.i = n; mgFilaGuardar(); return n;
}
// confirma o atual e já abre o próximo (um toque por técnico)
function mgEnviadaProxima(ix) { const n = mgMarcarItem(ix, 'ok'); if (n >= 0) mgAbrirConversa(n); else mgFilaDesenhar(); }
// o que ainda não chegou ao servidor continua valendo na tela
function mgMesclarEnvios() {
  if (!mg.d) return;
  store.get(mgBase() + 'reg', []).forEach(r => { const t = mg.d.tecnicos.find(x => nk(x.nome) === nk(r.tec)); if (t && r.ms && (!t.env || t.env.ms < r.ms) && hhmm(r.ms) && new Date(r.ms).toDateString() === new Date().toDateString()) t.env = { tits: ((t.env && t.env.tits) || []).concat(r.tit), n: ((t.env && t.env.n) || 0) + 1, ms: r.ms, tit: r.tit, por: state.user && state.user.nome }; });
}
let mgRegT = null;
function mgRegistrarPend(espera) {
  clearTimeout(mgRegT);
  mgRegT = setTimeout(async () => {
    const ch = mgBase() + 'reg', l = store.get(ch, []); if (!l.length || mg.enviando || !state.cred) return;
    mg.enviando = true; let ok = false;
    try {
      await buscarServidor(mgPedido({ modo: 'registrar', lote: JSON.stringify(l) }), 30000); ok = true;
      const foi = new Set(l.map(x => x.id)); store.set(ch, store.get(ch, []).filter(x => !foi.has(x.id)));
    } catch (_) {}
    mg.enviando = false;
    if (store.get(ch, []).length) mgRegistrarPend(ok ? 1500 : 30000);      // sem internet: tenta de novo sozinho
  }, espera || 2500);
}
function mgFilaDesenhar() {
  const b = $('mgCorpo'), f = mg.fila; if (!f) return;
  $('mgBarra').hidden = true; b.innerHTML = '';
  const tot = f.itens.length, ok = f.itens.filter(i => i.st === 'ok').length, pul = f.itens.filter(i => i.st === 'pulou').length, falta = tot - ok - pul;
  const w = el('div', 'mg-fila'), c = el('section', 'mg-atual'); c.setAttribute('aria-label', 'Envio');
  const top = el('div', 'mg-ft'), an = el('div', 'mg-anel'); an.style.setProperty('--p', Math.round((ok + pul) / tot * 100)); an.appendChild(el('b', '', (ok + pul) + '/' + tot));
  const tt = el('div'); tt.append(el('h3', '', f.tit), el('p', '', ok + (ok === 1 ? ' enviada' : ' enviadas') + (pul ? ' · ' + pul + (pul === 1 ? ' pulada' : ' puladas') : '') + ' · ' + (falta ? 'faltam ' + falta : 'fila concluída')));
  top.append(an, tt); c.appendChild(top);
  const acts = el('div', 'mg-fa'), bt = (txt, cls, i, fn) => { const x = el('button', 'btn ' + cls); x.type = 'button'; if (i) x.innerHTML = ic(i); x.appendChild(document.createTextNode(txt)); x.onclick = fn; acts.appendChild(x); return x; };
  let foco;
  if (!falta) {
    const fim = el('div', 'mg-fim'); fim.innerHTML = '<span>' + ic('tick') + '</span>'; fim.appendChild(el('b', '', ok ? mgPl(ok, 'mensagem enviada', 'mensagens enviadas') : 'Nenhuma mensagem enviada')); c.appendChild(fim);
    if (pul) bt('Voltar aos ' + mgPl(pul, 'pulado', 'pulados'), '', 'redo', () => { f.itens.forEach(i => { if (i.st === 'pulou') i.st = 'pend'; }); f.i = f.itens.findIndex(mgAberto); mgFilaGuardar(); mgFilaDesenhar(); });
    foco = bt('Nova mensagem', 'pri', 'plus', () => { mg.fila = null; mg.vendoFila = false; mg.sel.clear(); mg.passo = 'quem'; mgFilaGuardar(); mgDesenhar(); });
    $('mgVoz').textContent = 'Fila concluída';
  } else {
    if (!mgAberto(f.itens[f.i])) f.i = mgProximo(f.i);
    const ix = f.i, x = f.itens[ix], n = mgProximo(ix), prox = n >= 0 && n !== ix ? tc(f.itens[n].nome.split(/\s+/)[0]) : '', nome = tc(x.nome.split(/\s+/)[0]);
    const q = el('div', 'mg-para'); q.append(el('span', 'enc-av', iniciais(x.nome))); const nb = el('div'); nb.append(el('b', '', tc(x.nome)), el('small', x.st === 'aberta' ? 'ab' : '', x.st === 'aberta' ? 'Conversa aberta: aperte enviar no WhatsApp e volte aqui' : x.env ? 'Já recebeu mensagem hoje às ' + hhmm(x.env) : 'Próximo da fila')); q.appendChild(nb); c.append(q, mgBolha(x.txt));
    if (x.st === 'aberta') {
      foco = bt(prox ? 'Enviada, abrir ' + prox : 'Enviada, concluir', 'pri', 'send', () => mgEnviadaProxima(ix));
      bt('Abrir de novo', '', 'redo', () => mgAbrirConversa(ix)); bt('Não enviei, pular', '', '', () => { mgMarcarItem(ix, 'pulou'); mgFilaDesenhar(); });
      if (prox) bt('Enviada, parar aqui', '', '', () => { mgMarcarItem(ix, 'ok'); mg.vendoFila = false; mgDesenhar(); });
    } else { foco = bt('Abrir conversa de ' + nome, 'pri', 'chat', () => mgAbrirConversa(ix)); bt('Pular', '', '', () => { mgMarcarItem(ix, 'pulou'); mgFilaDesenhar(); }); }
    $('mgVoz').textContent = (x.st === 'aberta' ? 'Conversa aberta: ' : 'Próximo: ') + tc(x.nome);
  }
  c.appendChild(acts);
  if (falta) { const v = el('button', 'mg-volta', 'Pausar e voltar'); v.type = 'button'; v.onclick = () => { mg.vendoFila = false; mgDesenhar(); }; c.appendChild(v); }
  w.appendChild(c);
  const l = el('ol', 'mg-fl'); l.setAttribute('aria-label', 'Fila');
  const EST = { pend: 'Na fila', aberta: 'Conversa aberta', ok: 'Enviada', pulou: 'Pulada' };
  f.itens.forEach((x, i) => {
    const li = el('li', x.st + (falta && i === f.i ? ' cur' : '')), k = el('button'); k.type = 'button'; k.disabled = x.st === 'ok';
    const m = el('i'); if (x.st === 'ok') m.innerHTML = ic('tick'); else m.textContent = i + 1;
    k.append(m, el('b', '', tc(x.nome)), el('small', '', EST[x.st] + (x.ms ? ' ' + hhmm(x.ms) : ''))); k.onclick = () => { f.i = i; if (x.st === 'pulou') x.st = 'pend'; mgFilaGuardar(); mgFilaDesenhar(); };
    li.appendChild(k); l.appendChild(li);
  });
  w.appendChild(l); b.appendChild(w);
  if (foco) foco.focus({ preventScroll: true });
}
outrasRegistrar('msg', () => { mg.h.d = null; mgCarregar(true); if (mg.aba === 'hist') mgHistCarregar(true); });

/* ===================== 8.24 ===================== */
/* ----- sugestões do momento: um toque marca o grupo e escolhe o modelo ----- */
const mgMin = h => { const p = String(h || '').split(':'); return (+p[0] || 0) * 60 + (+p[1] || 0); };
function mgSugestoes() {
  const ex = mg.d.expediente || {}, ag = minutosAgora(), aberto = !ex.ini || (ag >= mgMin(ex.ini) && ag <= mgMin(ex.fim || '23:59')), ms = mg.d.modelos || [];
  return [
    ['ocioso', 'warn', 'hourglass', 'com OS na agenda e sem play', ['mod-inicial-2'], t => aberto && t.play === 'parado'],
    ['uma', 'ok', 'trophy', 'a 1 OS da meta', ['mod-inicial-1'], t => mgFalta(t) === 1],
    ['atr', 'bad', 'clock', 'com OS em atraso', ['mod-inicial-7', 'mod-inicial-3'], t => t.atr > 0],
    ['prio', '', 'star', 'com prioridade pendente', ['mod-inicial-8'], t => t.prio > 0],
    ['meta', 'ok', 'trophy', 'com a meta batida', ['mod-inicial-4'], t => t.meta > 0 && !mgFalta(t)]
  ].map(([k, c, i, tx, ids, f]) => {
    const m = ids.map(id => ms.find(x => x.id === id)).find(Boolean); if (!m) return null;
    const l = mgTodos().filter(t => !t.fora && mgPode(t) && f(t) && !((t.env && t.env.tits) || []).includes(m.titulo));      // quem já recebeu esta hoje fica de fora
    return l.length ? { k, c, i, tx, m, l } : null;
  }).filter(Boolean);
}
function mgAgora() {
  const b = $('mgAgora'); if (!b) return; b.innerHTML = '';
  const l = mgSugestoes(); b.hidden = !l.length; if (!l.length) return;
  b.appendChild(el('h3', '', 'Sugestões das ' + hhmm(mg.t || Date.now())));
  const g = el('div', 'mg-sugs');
  l.forEach(s => {
    const x = el('button', 'mg-sug ' + s.c); x.type = 'button'; x.innerHTML = ic(s.i);
    const t = el('span'); t.append(el('b', '', mgPl(s.l.length, 'técnico ', 'técnicos ') + s.tx), el('small', '', 'Usar “' + s.m.titulo + '”')); x.appendChild(t);
    x.onclick = () => mgPreparar(s.l, s.m); g.appendChild(x);
  });
  b.appendChild(g);
}
function mgPreparar(l, m) {
  const tx = mg.texto.trim(); if (tx && tx !== m.texto.trim() && !(mg.d.modelos || []).some(x => x.texto.trim() === tx) && !window.confirm('Trocar o texto que você escreveu pelo modelo “' + m.titulo + '”?')) return false;
  mg.sel.clear(); l.forEach(t => { if (mgPode(t)) mg.sel.add(nk(t.nome)); });
  mg.seg = 'todos'; mg.busca = ''; mg.prev = 0; mg.modelo = m.id; mg.texto = m.texto; mg.passo = 'msg'; store.set(mgBase() + 'tx', mg.texto); mgDesenhar();
  const c = document.querySelector('.mg-mod.on'), ta = $('mgTexto'); if (c) c.parentNode.scrollLeft = c.offsetLeft - c.parentNode.offsetLeft - 8; if (ta) ta.closest('.mg-ed').previousElementSibling.scrollIntoView({ block: 'start' });
  return true;
}

/* ----- grupos salvos ----- */
const mgDoGrupo = g => { const s = new Set(g.tecs.map(nk)); return mgTodos().filter(t => s.has(nk(t.nome))); };
function mgGrupos() {
  const b = $('mgGrps'); if (!b || !mg.d) return; b.innerHTML = '';
  (mg.d.grupos || []).forEach(g => {
    const l = mgDoGrupo(g).filter(t => mgPode(t) && (mg.folga || !t.fora)), on = l.length > 0 && l.every(t => mg.sel.has(nk(t.nome))), w = el('span', 'mg-grp' + (on ? ' on' : ''));
    const x = el('button'); x.type = 'button'; x.disabled = !l.length; x.innerHTML = ic('users'); x.append(document.createTextNode(g.nome), el('small', '', String(l.length))); x.setAttribute('aria-pressed', String(on)); x.title = l.length < g.tecs.length ? (g.tecs.length - l.length) + ' do grupo não podem receber agora (folga, sem contato ou outra equipe)' : ''; x.onclick = () => { mg.ultGrupo = g.nome; mgMarcar(l, !on); };
    const e = el('button', 'x'); e.type = 'button'; e.innerHTML = ic('close'); e.setAttribute('aria-label', 'Excluir o grupo ' + g.nome); e.onclick = () => mgGrupoGravar({ modo: 'grupoExcluir', id: g.id }, 'Excluir o grupo “' + g.nome + '”? Os técnicos não são afetados.', e);
    w.append(x, e); b.appendChild(w);
  });
  const n = mgSel().length, s = el('button', 'mg-gsalvar'); s.type = 'button'; s.disabled = !n; s.innerHTML = ic('plus'); s.appendChild(document.createTextNode(n ? 'Salvar os ' + n + ' marcados como grupo' : 'Marque técnicos para salvar um grupo'));
  s.onclick = () => {
    const nome = (window.prompt('Nome do grupo (use o mesmo nome para atualizar um que já existe):', mg.ultGrupo || '') || '').trim(); if (!nome) return;
    const j = (mg.d.grupos || []).find(g => nk(g.nome) === nk(nome)); mg.ultGrupo = nome;
    mgGrupoGravar({ modo: 'grupoSalvar', id: j ? j.id : '', nome, tecs: JSON.stringify(mgSel().map(t => t.nome)) }, j ? 'Trocar os técnicos do grupo “' + j.nome + '” pelos ' + n + ' marcados?' : '', s);
  };
  b.appendChild(s);
}
async function mgGrupoGravar(o, perg, bt) {
  if (perg && !window.confirm(perg)) return; bt.disabled = true;
  try { const j = await buscarServidor(authObj(Object.assign({ acao: 'mensagens' }, o)), 30000); mg.d.grupos = j.grupos; } catch (e) { window.alert(msgErro(e)); }
  mgGrupos();
}

/* ----- aviso no Curujito: vai para todos de uma vez ----- */
async function mgAvisar(bt) {
  const l = mgSel(); if (!l.length || !mg.texto.trim()) return;
  const m = (mg.d.modelos || []).find(x => x.id === mg.modelo && x.texto.trim() === mg.texto.trim()), tit = m ? m.titulo : 'Aviso';
  if (!window.confirm('Enviar “' + tit + '” agora para ' + mgPl(l.length, 'técnico', 'técnicos') + ' no Curujito?')) return;
  const itens = l.map(t => ({ tec: t.nome, txt: mgTexto(mg.texto, t) })), sig = hash36(JSON.stringify([tit, mg.dias, itens]));
  if (!mg.avl || mg.avl.sig !== sig) mg.avl = { sig, lote: mgIds() };                 // tentar de novo depois de um erro não envia em dobro
  bt.disabled = true; bt.textContent = 'Enviando…';
  try {
    const r = await buscarServidor(mgPedidoObj({ modo: 'aviso', canal: 'app', lote: mg.avl.lote, titulo: tit, dias: mg.dias, itens: JSON.stringify(itens) }), 45000);
    const fora = new Set((r.fora || []).map(nk)), ag = Date.now();
    l.forEach(t => { if (!fora.has(nk(t.nome))) t.env = { n: ((t.env && t.env.n) || 0) + 1, ms: ag, tit, tits: ((t.env && t.env.tits) || []).concat(tit), por: state.user && state.user.nome }; });
    mg.h.ab = new Set([mg.avl.lote]); mg.avl = null; mg.sel.clear(); mg.h.d = null; mg.h.per = 'hoje'; mg.h.q = ''; mg.aba = 'hist'; $('mgVoz').textContent = mgPl(r.enviados, 'aviso enviado', 'avisos enviados');
    mgDesenhar(); mgHistCarregar(true);
  } catch (e) { window.alert('O aviso não foi enviado: ' + msgErro(e)); mgBarra(); }
}

/* ----- histórico, confirmações e resultado ----- */
const MG_PER = [['hoje', 'Hoje', 0], ['7', '7 dias', 6], ['30', '30 dias', 29], ['90', '90 dias', 89]];
async function mgHistCarregar(forcar) {
  const h = mg.h, k = mgChave() + '|' + h.per + '|' + dataHoje();
  if (!forcar && h.k === k && h.d && Date.now() - h.t < 60000) return;
  const ped = h.ped = (h.ped || 0) + 1; h.busy = true; h.erro = ''; if (h.k !== k) h.d = null; h.k = k; if (mg.aba === 'hist') mgHistLista();
  const ate = dataHoje(), d = new Date(ate + 'T12:00:00'); d.setDate(d.getDate() - MG_PER.find(x => x[0] === h.per)[2]);
  const de = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  try { const j = await buscarServidor(mgPedido({ modo: 'historico', de, ate }), 60000); if (h.ped !== ped) return; h.d = j.lotes; h.t = Date.now(); } catch (e) { if (h.ped !== ped) return; h.erro = msgErro(e); }
  h.busy = false; if (mg.aba === 'hist') mgHistLista();
}
function mgHist(b) {
  const h = mg.h, bar = el('div', 'mg-fbar'), ps = el('div', 'mg-cats');
  MG_PER.forEach(([k, n]) => { const x = el('button', 'mg-cat' + (h.per === k ? ' on' : ''), n); x.type = 'button'; x.setAttribute('aria-pressed', String(h.per === k)); x.onclick = () => { h.per = k; ps.querySelectorAll('button').forEach(y => { const on = y === x; y.classList.toggle('on', on); y.setAttribute('aria-pressed', String(on)); }); mgHistCarregar(false); }; ps.appendChild(x); });
  const i = el('input', 'g-busca'); i.type = 'search'; i.placeholder = 'Buscar técnico ou mensagem'; i.setAttribute('aria-label', 'Buscar técnico ou mensagem'); i.value = h.q; i.oninput = () => { h.q = i.value; mgHistLista(); };
  bar.append(ps, i); b.appendChild(bar); const l = el('div'); l.id = 'mgHist'; b.appendChild(l); mgHistLista();
}
function mgHistLista() {
  const b = $('mgHist'), h = mg.h; if (!b) return; b.innerHTML = '';
  if (h.erro) b.appendChild(el('div', 'g-aviso', 'Não deu para carregar (' + h.erro + ').'));
  if (!h.d) { if (!h.erro) { const s = el('div', 'mg-skel'); for (let i = 0; i < 3; i++) s.appendChild(el('i')); b.appendChild(s); } return; }
  const q = semAcento(h.q).trim(), bate = x => semAcento(x).includes(q);
  const ls = h.d.map(l => !q || bate(l.tit) ? l : Object.assign({}, l, { itens: l.itens.filter(i => bate(i.nome)) })).filter(l => l.itens.length);
  if (!ls.length) { b.appendChild(el('div', 'g-vazio', h.d.length ? 'Nada com essa busca.' : 'Nenhuma mensagem enviada neste período.')); return; }
  ls.forEach(l => b.appendChild(mgHistCartao(l, !!q)));
  b.appendChild(el('p', 'g-nota', 'Resultado = o que aconteceu até 1 hora depois do envio, conforme as bases importadas. Não prova que foi por causa da mensagem. No WhatsApp, “enviada” é o que você confirmou na fila.'));
}
function mgHistCartao(l, aberto) {
  const n = l.itens.length, cj = l.itens.filter(i => i.conf), ci = cj.filter(i => i.ciente).length, enc = l.itens.filter(i => i.enc > 0).length, sp = l.itens.filter(i => i.play === 'deu' || i.play === 'nao'), dp = sp.filter(i => i.play === 'deu').length, and = l.itens.some(i => !i.fim);
  const d = el('details', 'mg-hl'); d.open = aberto || mg.h.ab.has(l.lote); d.ontoggle = () => { if (d.open) mg.h.ab.add(l.lote); else mg.h.ab.delete(l.lote); };
  const s = el('summary'), a = el('span', 'mg-ht'); a.append(el('b', '', l.tit), el('small', '', fmtDH(l.ms) + ' · ' + l.canal + ' · ' + tc(l.quem) + ' · ' + mgPl(n, 'técnico', 'técnicos') + (l.retirado ? ' · aviso retirado' : '')));
  const r = el('span', 'mg-hr'), dado = (v, t, c) => { const x = el('span', c || ''); x.append(el('b', '', v), document.createTextNode(' ' + t)); r.appendChild(x); };
  if (cj.length) dado(ci + ' de ' + cj.length, 'cientes', ci === cj.length ? 'ok' : 'warn');
  if (sp.length) dado(dp + ' de ' + sp.length, 'deram play');
  dado(enc + ' de ' + n, 'encerraram OS');
  if (and) r.appendChild(el('span', 'and', 'ainda medindo'));
  s.append(a, r); s.insertAdjacentHTML('beforeend', ic('down')); d.appendChild(s);
  const u = el('ul', 'mg-hi');
  l.itens.slice().sort((x, y) => (!!x.ciente) - (!!y.ciente) || x.nome.localeCompare(y.nome, 'pt-BR')).forEach(i => {
    const li = el('li'); li.append(el('b', '', tc(i.nome)), el('span', i.ciente ? 'ok' : i.conf ? 'warn' : '', i.ciente ? 'Ciente às ' + (new Date(i.ciente).toDateString() === new Date(i.ms).toDateString() ? hhmm(i.ciente) : fmtDH(i.ciente)) : i.conf ? 'Falta confirmar' : 'Enviada ' + hhmm(i.ms)));
    li.appendChild(el('small', '', [i.play === 'deu' ? 'deu play' : i.play === 'ja' ? 'já estava em play' : i.play === 'nao' ? 'sem play' : '', i.enc ? mgPl(i.enc, 'OS encerrada', 'OS encerradas') : 'nenhuma OS encerrada'].filter(Boolean).join(' · '))); u.appendChild(li);
  });
  d.appendChild(u);
  const f = cj.filter(i => !i.ciente), ac = el('div', 'mg-ha');
  if (f.length && !l.retirado && mg.d) { const x = el('button', 'btn', 'Marcar quem falta confirmar'); x.type = 'button'; x.onclick = () => { const k = new Set(f.map(i => nk(i.nome))); mg.sel.clear(); mg.aba = 'nova'; mg.passo = 'quem'; mg.canal = 'wa'; mgTodos().forEach(t => { if (k.has(nk(t.nome)) && mgPode(t)) mg.sel.add(nk(t.nome)); }); mgPodar(); mgDesenhar(); }; ac.appendChild(x); }
  if (l.pode && !l.retirado) { const x = el('button', 'btn', 'Retirar o aviso'); x.type = 'button'; x.onclick = async () => { if (!window.confirm('Retirar “' + l.tit + '” da tela de quem ainda não confirmou?')) return; x.disabled = true; try { await buscarServidor(authObj({ acao: 'mensagens', modo: 'avisoRetirar', lote: l.lote }), 30000); mgHistCarregar(true); } catch (e) { window.alert(msgErro(e)); x.disabled = false; } }; ac.appendChild(x); }
  if (ac.childNodes.length) d.appendChild(ac);
  return d;
}

/* ----- lembretes ----- */
const MG_DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const mgAlvoNome = a => { const s = MG_SEGS.find(x => x[0] === a), g = (mg.d.grupos || []).find(x => 'g:' + x.id === a); return s ? s[1] : g ? g.nome : 'grupo excluído'; };
const mgAlvo = a => { const s = MG_SEGS.find(x => x[0] === a), g = (mg.d.grupos || []).find(x => 'g:' + x.id === a); return (s ? mgTodos().filter(s[4]) : g ? mgDoGrupo(g) : []).filter(t => !t.fora); };
function mgLem(b) {
  const h = el('div', 'mg-h'); h.appendChild(el('p', 'mg-vz', 'No horário, o Curujito avisa e deixa a mensagem pronta. Você confere e envia. O aviso só aparece com o Curujito aberto neste aparelho, em qualquer tela; se abrir depois, ele aparece em até 2 horas do horário.'));
  const n = el('button', 'btn pri'); n.type = 'button'; n.innerHTML = ic('plus'); n.appendChild(document.createTextNode('Novo lembrete')); n.onclick = () => mgLemAbrir(null, n); h.appendChild(n); b.appendChild(h);
  const l = mg.d.lembretes || []; if (!l.length) { b.appendChild(el('div', 'g-vazio', 'Nenhum lembrete. Exemplo: “Mensagem de início do dia”, de segunda a sábado, às 08:00.')); return; }
  const g = el('div', 'mg-lems');
  l.slice().sort((x, y) => x.hora.localeCompare(y.hora)).forEach(x => {
    const m = (mg.d.modelos || []).find(y => y.id === x.modelo), c = el('div', 'mg-lem' + (x.ativo ? '' : ' off')); c.appendChild(el('strong', '', x.hora));
    const t = el('div'); t.append(el('b', '', x.nome), el('small', '', x.dias.length === 7 ? 'Todos os dias' : x.dias.map(d => MG_DIAS[d]).join(', ')), el('small', m ? '' : 'bad', (m ? '“' + m.titulo + '”' : 'Modelo excluído: edite o lembrete') + ' · ' + mgAlvoNome(x.alvo) + ' · ' + (x.canal === 'app' ? 'Aviso no Curujito' : 'WhatsApp')));
    const a = el('div', 'mg-ma'), bt = (n, f) => { const y = el('button', '', n); y.type = 'button'; y.setAttribute('aria-label', n + ': ' + x.nome); y.onclick = () => f(y); a.appendChild(y); };
    bt('Preparar agora', () => mgLemPreparar(x)); bt('Editar', y => mgLemAbrir(x, y)); bt(x.ativo ? 'Pausar' : 'Ativar', y => mgLemGravar(Object.assign({ modo: 'lembreteSalvar' }, x, { dias: x.dias.join(','), ativo: x.ativo ? '0' : '1' }), y)); bt('Excluir', y => { if (window.confirm('Excluir o lembrete “' + x.nome + '”?')) mgLemGravar({ modo: 'lembreteExcluir', id: x.id }, y); });
    t.appendChild(a); c.appendChild(t); g.appendChild(c);
  });
  b.appendChild(g);
}
async function mgLemGravar(o, bt) {
  bt.disabled = true;
  try { const j = await buscarServidor(authObj(Object.assign({}, o, { acao: 'mensagens' })), 30000); mg.d.lembretes = j.lembretes; if (typeof lemReceber === 'function') lemReceber(j.lembretes); if (mg.aba === 'lem') mgDesenhar(); return ''; }
  catch (e) { bt.disabled = false; const m = msgErro(e); if (!$('dlgMsgLem').open) window.alert(m); return m; }
}
function mgLemPreparar(x) {
  const m = (mg.d.modelos || []).find(y => y.id === x.modelo); if (!m) { window.alert('O modelo deste lembrete foi excluído. Edite o lembrete e escolha outro.'); return; }
  mg.vendoFila = false; mg.aba = 'nova'; mg.canal = x.canal; const l = mgAlvo(x.alvo);
  if (!mgPreparar(l, m)) mgDesenhar();
}
let mlAtual = null;
function mgLemAbrir(x, opener) {
  mlAtual = x; const opt = (s, l, v) => { s.innerHTML = ''; l.forEach(([k, n]) => { const o = el('option', '', n); o.value = k; o.selected = k === v; s.appendChild(o); }); };
  $('mlTit').textContent = x ? 'Editar lembrete' : 'Novo lembrete'; $('mlNome').value = x ? x.nome : ''; $('mlHora').value = x ? x.hora : '08:00'; $('mlErro').textContent = '';
  const ds = x ? x.dias : [1, 2, 3, 4, 5, 6], c = $('mlDias'); c.innerHTML = '';
  MG_DIAS.forEach((n, i) => { const l = el('label', 'mg-cat' + (ds.includes(i) ? ' on' : '')), k = el('input'); k.type = 'checkbox'; k.value = i; k.checked = ds.includes(i); k.onchange = () => l.classList.toggle('on', k.checked); l.append(k, document.createTextNode(n)); c.appendChild(l); });
  opt($('mlModelo'), (mg.d.modelos || []).map(m => [m.id, m.titulo]), x ? x.modelo : 'mod-inicial-9');
  opt($('mlAlvo'), MG_SEGS.map(s => [s[0], s[1]]).concat((mg.d.grupos || []).map(g => ['g:' + g.id, 'Grupo: ' + g.nome])), x ? x.alvo : 'todos'); opt($('mlCanal'), [['wa', 'WhatsApp'], ['app', 'Aviso no Curujito']], x ? x.canal : 'wa');
  $('mlSalvar').disabled = false; abrirDlg($('dlgMsgLem'), opener);
}
$('mlCancelar').onclick = () => $('dlgMsgLem').close();
$('mlForm').addEventListener('submit', async e => {
  e.preventDefault(); $('mlErro').textContent = '';
  const er = await mgLemGravar({ modo: 'lembreteSalvar', id: mlAtual ? mlAtual.id : '', nome: $('mlNome').value, hora: $('mlHora').value, dias: Array.from($('mlDias').querySelectorAll('input:checked')).map(x => x.value).join(','), modelo: $('mlModelo').value, alvo: $('mlAlvo').value, canal: $('mlCanal').value, ativo: mlAtual && !mlAtual.ativo ? '0' : '1' }, $('mlSalvar'));
  if (er) $('mlErro').textContent = er; else $('dlgMsgLem').close();
});

/* ----- imagem: comunicado, escala do dia ou foto. O WhatsApp só aceita imagem pelo menu de compartilhar do aparelho ----- */
let miArq = null, miUrl = '';
function miMostrar(f) {
  miArq = f; if (miUrl) URL.revokeObjectURL(miUrl); miUrl = f ? URL.createObjectURL(f) : '';
  const p = $('miPrev'); p.innerHTML = ''; if (f) { const i = el('img'); i.src = miUrl; i.alt = 'Prévia da imagem'; p.appendChild(i); }
  const pode = !!(f && navigator.canShare && navigator.canShare({ files: [f] }));
  $('miEnviar').hidden = !pode; $('miBaixar').hidden = $('miCopiar').hidden = !f; $('miCopiar').hidden = $('miCopiar').hidden || pode || !window.ClipboardItem;
  $('miMsg').textContent = !f ? '' : pode ? 'Toque em Compartilhar, escolha o WhatsApp e marque os contatos.' : 'Este navegador não compartilha imagens direto. Baixe ou copie e cole na conversa.';
}
// desenha um texto (com *negrito*) numa imagem para compartilhar
function miDesenhar(tit, txt, nome) {
  const W = 1080, M = 72, c = document.createElement('canvas'), x = c.getContext('2d'), F = (b, t) => (b ? '700 ' : '400 ') + t + 'px Inter, system-ui, sans-serif', ls = [];
  txt.split('\n').forEach(l => {
    const peds = []; l.split(/(\*[^*\n]+\*)/).forEach(p => { const b = /^\*[^*]+\*$/.test(p); (b ? p.slice(1, -1) : p).split(/(\s+)/).forEach(w => { if (w) peds.push([w, b]); }); });
    let cur = [], w = 0; peds.forEach(([t, b]) => { x.font = F(b, 36); const k = x.measureText(t).width; if (w + k > W - 2 * M && cur.length && t.trim()) { ls.push(cur); cur = []; w = 0; } if (!cur.length && !t.trim() && ls.length) return; cur.push([t, b, w]); w += k; }); ls.push(cur);
  });
  if (ls.length > 90) return Promise.reject(new Error('O texto é grande demais para uma imagem.'));
  c.width = W; c.height = Math.max(620, 300 + ls.length * 52 + 90);
  x.fillStyle = '#0B1220'; x.fillRect(0, 0, W, c.height); x.fillStyle = '#008CFF'; x.fillRect(0, 0, W, 14);
  x.fillStyle = '#8EA6C8'; x.font = F(true, 28); x.fillText('CURUJITO', M, 92); x.fillStyle = '#fff';
  let t = 60; do { x.font = F(true, t); t -= 2; } while (x.measureText(tit).width > W - 2 * M && t > 26); x.fillText(tit, M, 176);
  ls.forEach((l, i) => l.forEach(([s, b, dx]) => { x.font = F(b, 36); x.fillStyle = b ? '#fff' : '#D5E2F5'; x.fillText(s, M + dx, 270 + i * 52); }));
  x.fillStyle = '#8EA6C8'; x.font = F(false, 26); x.fillText(new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza', dateStyle: 'long' }).format(new Date()), M, c.height - 48);
  return new Promise((ok, er) => c.toBlob(b => b ? ok(new File([b], nome, { type: 'image/png' })) : er(new Error('Não deu para criar a imagem.')), 'image/png'));
}
function mgImgAbrir(opener) { miMostrar(null); abrirDlg($('dlgMsgImg'), opener); }
$('miFechar').onclick = () => $('dlgMsgImg').close();
$('dlgMsgImg').addEventListener('close', () => miMostrar(null));
$('miFoto').onclick = () => $('miInput').click();
$('miInput').onchange = () => { const f = $('miInput').files[0]; $('miInput').value = ''; if (f) miMostrar(f); };
$('miTexto').onclick = async () => {
  const er = /\{[^{}\n]+\}/; const t = mgTexto(mg.texto.replace(/\{\s*sauda[cç][aã]o\s*\}/gi, saudacao()).replace(/,?\s*(Dr\s+)?\{\s*nome(completo)?\s*\}/gi, ''), { nome: '' });
  if (!t) { $('miMsg').textContent = 'Escreva a mensagem primeiro.'; return; }
  if (er.test(mg.texto.replace(/\{\s*(sauda[cç][aã]o|nome|nomecompleto|data|hora)\s*\}/gi, ''))) { $('miMsg').textContent = 'A imagem é igual para todos: tire do texto os campos que mudam por técnico (como concluídas ou agenda).'; return; }
  const m = (mg.d.modelos || []).find(x => x.id === mg.modelo && x.texto.trim() === mg.texto.trim());
  try { miMostrar(await miDesenhar(m ? m.titulo : 'Comunicado', t, 'comunicado.png')); } catch (e) { $('miMsg').textContent = e.message; }
};
$('miEscala').onclick = async () => {
  const b = $('miEscala'); b.disabled = true; $('miMsg').textContent = 'Lendo a escala…';
  try {
    const j = await buscarServidor(mgPedido({ acao: 'escalaCal' }), 45000), hj = dataHoje(), i = (j.dias || []).findIndex(d => d.iso === hj); if (i < 0) throw new Error('A escala de hoje não está na planilha.');
    const n = new Set(mgTodos().map(t => nk(t.nome))), L = []; ESC_TIPOS.forEach(([k, nm]) => { const l = j.pessoas.filter(p => n.has(nk(p.nome)) && p.t[i] === k && k !== 'vazio'); if (l.length) L.push('*' + nm + ' (' + l.length + ')*', l.map(p => tc(p.nome)).join(', '), ''); });
    if (!L.length) throw new Error('Ninguém da equipe está na escala de hoje.');
    miMostrar(await miDesenhar('Escala de hoje', L.join('\n').trim(), 'escala-' + hj + '.png'));
  } catch (e) { $('miMsg').textContent = msgErro(e); }
  b.disabled = false;
};
$('miEnviar').onclick = async () => { try { await navigator.share({ files: [miArq] }); } catch (e) { if (e.name !== 'AbortError') $('miMsg').textContent = 'Não deu para compartilhar. Baixe a imagem e envie pelo WhatsApp.'; } };
$('miBaixar').onclick = () => { const a = el('a'); a.href = miUrl; a.download = miArq.name || 'imagem.png'; document.body.appendChild(a); a.click(); a.remove(); };
$('miCopiar').onclick = async () => {
  try { let b = miArq; if (b.type !== 'image/png') { const i = await createImageBitmap(b), c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); b = await new Promise(r => c.toBlob(r, 'image/png')); } await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); $('miMsg').textContent = 'Copiada. Cole na conversa do WhatsApp.'; }
  catch (_) { $('miMsg').textContent = 'Não deu para copiar. Baixe a imagem.'; }
};
