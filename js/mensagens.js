/* ===================== 8.23: Mensagens em massa pelo WhatsApp (gestores) =====================
   O gestor marca os técnicos, escolhe um modelo (ou escreve) e envia em fila: o app abre a conversa de cada técnico com o
   texto pronto e personalizado; quem aperta "enviar" é o gestor, no WhatsApp. O WhatsApp não deixa um site enviar sozinho.
   Dados: acao=mensagens (técnicos do escopo com os números de hoje, modelos e envios de hoje). */
const mg = { d: null, t: 0, k: '', busy: false, erro: '', sel: new Set(), seg: 'todos', busca: '', folga: false, texto: '', modelo: '', cat: '', prev: 0, passo: 'quem', fila: null, vendoFila: false, enviando: false };
const MG_TTL = 2 * 60000, MG_TXT_MAX = 1500;
const mgBase = () => LC + lcUser() + ':msg';                        // some ao sair da conta (lcLimpa)
const mgChave = () => (state.cred && state.cred.login) + '|' + outrasSig('msg') + '|' + (state.sups || []).join(',');
const mgNum = n => (Math.round(n * 100) / 100).toString().replace('.', ',');
const mgPl = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
const mgFalta = t => Math.max(0, Math.ceil((Number(t.meta) || 0) - (Number(t.concl) || 0) - 1e-9));

/* ----- campos que mudam para cada técnico ----- */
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
const mgSel = () => mgTodos().filter(t => mg.sel.has(nk(t.nome)) && telWa(t.tel)).sort(mgOrdem);
function mgMarcar(lista, on) { lista.forEach(t => { if (telWa(t.tel)) { if (on) mg.sel.add(nk(t.nome)); else mg.sel.delete(nk(t.nome)); } }); mgSelMudou(); }
function mgPodar() { const v = new Set(mgBaseTecs().filter(t => telWa(t.tel)).map(t => nk(t.nome))); mg.sel.forEach(k => { if (!v.has(k)) mg.sel.delete(k); }); }

/* ----- carga ----- */
function mgPedido(o) {
  const q = qAuth(new URLSearchParams(Object.assign({ acao: 'mensagens' }, o)));
  if (papel() === 'coordenador' && state.sups && state.sups.length) q.set('sups', state.sups.join('|'));
  return outrasQ(q, 'msg');
}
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
  if (!mg.vendoFila) mgDesenhar();
}
function abrirMensagens() {
  if (ehTec() || !state.cred) return;
  const u = lcUser();
  if (mg.u !== u) {                                                   // outra conta neste aparelho: começa do zero
    mg.u = u; mg.d = null; mg.sel.clear(); mg.modelo = ''; mg.seg = 'todos'; mg.busca = ''; mg.cat = ''; mg.vendoFila = false;
    mg.texto = store.get(mgBase() + 'tx', '') || '';
    const f = store.get(mgBase() + 'fila', null); mg.fila = f && f.dia === dataHoje() && Array.isArray(f.itens) && f.itens.length ? f : null;
  }
  abrirPagina($('dlgMsg'));
  mgDesenhar(); mgCarregar(false); mgRegistrarPend();
}
$('mgFechar').onclick = () => $('dlgMsg').close();
$('mgRef').onclick = () => { $('mgRef').classList.add('girando'); mgCarregar(true).finally(() => $('mgRef').classList.remove('girando')); };
document.querySelectorAll('.msgbtn').forEach(b => b.addEventListener('click', () => { if (typeof menusFechar === 'function') menusFechar(); abrirMensagens(); }));

/* ----- tela: montar mensagem ----- */
function mgDesenhar() {
  const b = $('mgCorpo'); if (!b) return;
  if (mg.vendoFila && mg.fila) { mgFilaDesenhar(); return; }
  b.innerHTML = ''; $('mgBarra').hidden = true;
  if (!mg.d) {
    if (mg.erro && !mg.busy) {
      const v = el('div', 'g-vazio', mg.erro), r = el('button', 'btn mg-re', 'Tentar de novo'); r.type = 'button'; r.onclick = () => mgCarregar(true); v.appendChild(r); b.appendChild(v);
    } else { const s = el('div', 'mg-skel'); s.setAttribute('aria-label', 'Carregando os técnicos'); for (let i = 0; i < 6; i++) s.appendChild(el('i')); b.appendChild(s); }
    return;
  }
  if (mg.erro) b.appendChild(el('div', 'g-aviso', 'Não deu para atualizar (' + mg.erro + '). Mostrando a última leitura.'));
  const pend = mg.fila ? mg.fila.itens.filter(i => i.st === 'pend' || i.st === 'aberta').length : 0;
  if (pend) {
    const r = el('div', 'mg-retoma'); r.innerHTML = ic('send');
    r.appendChild(el('span', '', 'Envio em andamento: ' + mgPl(pend, 'técnico ainda não recebeu', 'técnicos ainda não receberam') + ' “' + mg.fila.tit + '”.'));
    const c = el('button', 'btn pri', 'Continuar'); c.type = 'button'; c.onclick = () => { mg.vendoFila = true; mgDesenhar(); };
    const x = el('button', 'btn', 'Descartar'); x.type = 'button'; x.onclick = () => { mg.fila = null; mgFilaGuardar(); mgDesenhar(); };
    r.append(c, x); b.appendChild(r);
  }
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
  const mh = el('div', 'mg-h'); mh.appendChild(el('h3', '', 'Modelos'));
  const nv = el('button', 'btn mg-novo'); nv.type = 'button'; nv.innerHTML = ic('plus'); nv.appendChild(document.createTextNode('Novo modelo')); nv.onclick = () => mgModAbrir(null, '', nv); mh.appendChild(nv); m.appendChild(mh);
  const ct = el('div', 'mg-cats'); ct.id = 'mgCats'; ct.setAttribute('role', 'group'); ct.setAttribute('aria-label', 'Categoria'); m.appendChild(ct);
  const mo = el('div', 'mg-mods'); mo.id = 'mgMods'; m.appendChild(mo);
  const eh = el('div', 'mg-h'); const lb = el('label', 'mg-lb', 'Mensagem'); lb.htmlFor = 'mgTexto'; eh.appendChild(lb);
  const sv = el('button', 'btn mg-salvar'); sv.type = 'button'; sv.id = 'mgSalvar'; sv.innerHTML = ic('save'); sv.appendChild(document.createTextNode('Salvar como modelo')); sv.onclick = () => mgModAbrir(null, mg.texto, sv); eh.appendChild(sv); m.appendChild(eh);
  const ed = el('div', 'mg-ed'), ta = el('textarea'); ta.id = 'mgTexto'; ta.rows = 4; ta.maxLength = MG_TXT_MAX; ta.placeholder = 'Escolha um modelo ou escreva a mensagem'; ta.value = mg.texto;
  ta.oninput = () => { mg.texto = ta.value; mgTextoMudou(); };
  const cx = el('div'); mgVarChips(cx, ta); ed.append(ta, cx); m.appendChild(ed);
  const av = el('p', 'mg-av'); av.id = 'mgAv'; av.setAttribute('role', 'status'); m.appendChild(av);
  const pv = el('div', 'mg-prev'); pv.id = 'mgPrev'; m.appendChild(pv);
  g.appendChild(m); b.appendChild(g);
  mgPasso(mg.passo, true); mgLista(); mgModelos(); mgSelMudou();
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
  const tel = telWa(t.tel), c = el('label', 'mg-tec' + (tel ? '' : ' sem')), i = el('input'); i.type = 'checkbox'; i.dataset.t = nk(t.nome); i.disabled = !tel;
  i.onchange = () => mgMarcar([t], i.checked);
  const p = t.meta > 0 ? Math.min(100, Math.round(t.concl / t.meta * 100)) : 0;
  const av = el('span', 'mg-av2'); av.style.setProperty('--p', p); av.appendChild(el('i', '', iniciais(t.nome))); av.setAttribute('aria-hidden', 'true');
  const nb = el('span', 'mg-nb'); nb.append(el('b', '', tc(t.nome)), el('small', '', t.concl + ' de ' + mgNum(t.meta || 0) + ' OS' + (t.agenda ? ' · ' + t.agenda + ' na agenda' : '')));
  const tg = el('span', 'mg-tags'), tag = (x, k) => tg.appendChild(el('em', k || '', x));
  if (!tel) tag('Sem contato', 'bad');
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
    const ok = s._ts.filter(t => telWa(t.tel)), n = ok.filter(t => mg.sel.has(nk(t.nome))).length, c = s.querySelector('.mg-eqh input');
    c.disabled = !ok.length; c.checked = !!ok.length && n === ok.length; c.indeterminate = n > 0 && n < ok.length; s.querySelector('.mg-eqh small').textContent = n + ' de ' + ok.length;
  });
  const vis = mgVisiveis().filter(t => telWa(t.tel)), tudo = vis.length > 0 && vis.every(t => mg.sel.has(nk(t.nome))), b = $('mgMt');
  if (b) { b.disabled = !vis.length; b.textContent = (tudo ? 'Desmarcar ' : 'Marcar ') + mgPl(vis.length, 'técnico', 'técnicos'); b.onclick = () => mgMarcar(mgVisiveis(), !tudo); }
}
function mgSelMudou() { mgPintarSel(); mgPrevia(); mgBarra(); }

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
  p.appendChild(mg.texto.trim() ? mgBolha(mgTexto(mg.texto, t)) : (() => { const w = el('div', 'mg-chat'); w.appendChild(el('p', 'mg-vz', 'A mensagem aparece aqui como o técnico vai receber.')); return w; })());
}
function mgBarra() {
  const b = $('mgBarra'); if (!b || !mg.d || mg.vendoFila) return;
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
  else { go.innerHTML = ic('send'); go.appendChild(document.createTextNode(l.length ? 'Enviar para ' + l.length : 'Enviar')); go.disabled = !l.length || !tx || !!er; go.onclick = mgComecar; }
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
function mgComecar() {
  const l = mgSel(); if (!l.length || !mg.texto.trim()) return;
  if (mg.fila && mg.fila.itens.some(i => i.st === 'pend' || i.st === 'aberta') && !window.confirm('Há um envio em andamento. Descartar e começar este?')) return;
  const m = (mg.d.modelos || []).find(x => x.id === mg.modelo && x.texto.trim() === mg.texto.trim()), base = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  mg.fila = { dia: dataHoje(), tit: m ? m.titulo : 'Mensagem avulsa', i: 0, itens: l.map((t, i) => ({ id: base + '-' + i, nome: t.nome, tel: telWa(t.tel), txt: mgTexto(mg.texto, t), st: 'pend', env: t.env ? t.env.ms : 0 })) };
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
  store.get(mgBase() + 'reg', []).forEach(r => { const t = mg.d.tecnicos.find(x => nk(x.nome) === nk(r.tec)); if (t && r.ms && (!t.env || t.env.ms < r.ms) && hhmm(r.ms) && new Date(r.ms).toDateString() === new Date().toDateString()) t.env = { n: ((t.env && t.env.n) || 0) + 1, ms: r.ms, tit: r.tit, por: state.user && state.user.nome }; });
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
outrasRegistrar('msg', () => mgCarregar(true));
