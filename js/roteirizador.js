/* ============ ROTEIRIZADOR (4.9) ============
   Auxiliar para agendar as OS em aberto que ainda estão sem técnico (responsável vazio, AGENDAMENTO ou ROTEIRIZADOR).
   - Mostra as OS por empresa, categoria, cidade e bairro, com filtros e agrupamento.
   - Cada técnico pode ter regiões (cidade inteira ou bairros). Para cada OS o sistema sugere o técnico mais viável:
     1º quem está escalado hoje · 2º quem atende o bairro (depois a cidade) · 3º quem tem menos OS (carteira + o que já foi agendado aqui)
     · 4º quem ainda não chegou no limite por técnico. A sugestão é distribuída em conjunto (balanceamento): cada OS sugerida conta na carga.
   - 6.4: preferência de OS de cada técnico (Misto, Instalador, Condomínio), definida em Técnicos e regiões:
     Misto = qualquer OS, menos PJ e condomínio · Instalador = 1º instalações, 2º as demais (sem PJ nem condomínio)
     · Condomínio = 1º PJ e condomínio, 2º instalações e transferências, 3º os demais serviços.
     Entre os técnicos da região, a sugestão vai primeiro para quem tem a OS como preferência primária.
   - "Agendar" grava na aba Roteirizador_Agenda e copia o protocolo (para fazer o agendamento no sistema de origem).
   Servidor: Roteirizador.gs (ações roteirizador, rotRegioes, rotAgendar, rotDesfazer). */
const RT_K = 'dp_rot_v1';
const rt = Object.assign({ aba: 'agendar', grp: 'cid', emp: 'GERAL', cat: '', cid: '', bai: '', sit: '', ordem: 'atraso', max: 8, base: 'ab', sups: [] }, store.get(RT_K, {}));
Object.assign(rt, { dados: null, carregando: false, ultima: 0, busca: '', escolha: {}, fechados: new Set(), verMais: {}, tecFiltro: '', tecBusca: '', lote: false, enviando: new Set(), age: new Map(), plano: new Map(), sim: {}, fila: [], tecs: [] });
const rtSalvar = () => store.set(RT_K, { aba: rt.aba, grp: rt.grp, emp: rt.emp, cat: rt.cat, cid: rt.cid, bai: rt.bai, sit: rt.sit, ordem: rt.ordem, max: rt.max, base: rt.base, sups: rt.sups });
const emRot = () => document.body.classList.contains('v-rot');
const rtProt = v => String(v == null ? '' : v).replace(/\D/g, '') || String(v || '').trim();
const RT_GRP = { cid: 'Cidade', bai: 'Bairro', emp: 'Empresa', cat: 'Categoria', tec: 'Técnico sugerido', nenhum: 'Sem agrupar' };
const RT_POR_GRUPO = 8;

/* ----- navegação ----- */
function abrirRot() {
  if (ehTec()) return;
  sairPagina();
  document.body.classList.remove('v-blk'); document.body.classList.add('v-rot'); store.set(K.view, 'rot');
  window.scrollTo(0, 0);
  if (rt.dados) rtRender();
  if (!rt.dados || Date.now() - rt.ultima > 60000) rtCarregar();
  bnavAtualizar(); tituloAba();
}
document.querySelectorAll('.rotbtn').forEach(b => b.addEventListener('click', abrirRot));
$('rProd').onclick = () => fecharBacklog();
$('rBlk').onclick = () => abrirBacklog();
$('rSairBtn').onclick = () => sair();
$('rRef').onclick = () => atualizarTudo();   // 7.0: sincroniza tudo (lê a planilha de novo)

/* ----- carregamento ----- */
function rtAviso(msg, retry) {
  const box = $('rAviso'); box.innerHTML = '';
  if (!msg) return;
  const b = el('div', 'banner', msg); b.setAttribute('role', 'alert');
  if (retry) { const bt = el('button', '', 'Tentar de novo'); bt.type = 'button'; bt.onclick = () => rtCarregar(); b.appendChild(bt); }
  box.appendChild(b);
}
async function rtCarregar() {
  if (rt.carregando || !state.cred) return;
  rt.carregando = true; document.body.classList.add('loading');
  if (!rt.dados) { $('rCorpo').innerHTML = ''; for (let i = 0; i < 4; i++) $('rCorpo').appendChild(el('div', 'skelb rt-skel')); }
  rtAviso('');
  try {
    await resolverUrl();
    if (!urlValida(SCRIPT_URL)) throw new Error('Falta configurar a URL do Apps Script.');
    const q = qAuth(new URLSearchParams({ acao: 'roteirizador' }));
    if (papel() === 'coordenador' && rt.sups.length) q.set('sups', rt.sups.join('|'));
    outrasQ(q, 'rot');                                    // 8.15: equipes escolhidas no botão do Roteirizador
    const j = await postar(q, 60000);
    if (tratarEspecial(j)) return;
    if (j && !j.ok && j.error === 'Ação desconhecida.') throw new Error('O Apps Script ainda não tem o Roteirizador. Cole o Roteirizador.gs e o Code.gs novos e publique uma nova versão da implantação.');
    if (!j || !j.ok) throw new Error((j && j.error) || 'Resposta inválida.');
    if (j.usuario) definirUsuario(j.usuario);
    if (ehTec()) { fecharBacklog(); return; }
    rtAplicar(j);
    rt.ultima = Date.now();
    rtRender();
  } catch (e) {
    if (!rt.dados) $('rCorpo').innerHTML = '';
    rtAviso(msgErro(e) + (rt.dados ? ' Mostrando os dados de ' + hhmm(rt.ultima) + '.' : ''), true);
  } finally {
    rt.carregando = false; document.body.classList.remove('loading');
  }
}
function rtAplicar(j) {
  rt.dados = j;
  bl.now = Date.now();
  rt.tecs = (j.tecnicos || []).map(t => Object.assign({}, t, { k: nk(t.nome), nomeN: tc(t.nome), supN: t.sup ? tc(t.sup) : '' }));
  rt.tecMap = new Map(rt.tecs.map(t => [t.k, t]));
  rt.locais = new Map();                               // cidade (nk) -> { n: nome, b: Map(bairro nk -> nome) }
  const local = (cid, bai) => {
    const ck = nk(cid); if (!ck) return;
    let c = rt.locais.get(ck); if (!c) { c = { n: tc(cid), b: new Map() }; rt.locais.set(ck, c); }
    const bk = nk(bai); if (bk && !c.b.has(bk)) c.b.set(bk, tc(bai));
  };
  (j.locais || []).forEach(l => local(l[0], l[1]));
  rtRegioesAplicar(j.regioes || []);
  rt.fila = (j.fila || []).map(x => { blPrep(x); x.ck = nk(x.cid); x.bk = nk(x.bai); x.baiN = x.bai ? tc(x.bai) : 'Sem bairro'; x.pk = rtProt(x.id); return x; });
  rt.filaMap = new Map(rt.fila.map(x => [x.pk, x]));
  rtAgendaAplicar(j.agenda || []);
  Object.keys(rt.escolha).forEach(p => { if (!rt.filaMap.has(p) || !rt.tecMap.has(rt.escolha[p])) delete rt.escolha[p]; });
}
function rtRegioesAplicar(regs) {
  rt.reg = new Map();                                  // técnico (nk) -> [{ cid, bai, ck, bk }]
  regs.forEach(r => {
    const k = nk(r.tec); if (!rt.tecMap.has(k)) return;
    const ck = nk(r.cid); if (!ck) return;
    if (!rt.locais.has(ck)) rt.locais.set(ck, { n: tc(r.cid), b: new Map() });
    if (r.bai && !rt.locais.get(ck).b.has(nk(r.bai))) rt.locais.get(ck).b.set(nk(r.bai), tc(r.bai));
    let l = rt.reg.get(k); if (!l) { l = []; rt.reg.set(k, l); }
    l.push({ cid: r.cid, bai: r.bai || '', ck: ck, bk: nk(r.bai) });
  });
}
function rtAgendaAplicar(age) {
  rt.age = new Map(); age.forEach(a => { a.pk = rtProt(a.prot); a.k = nk(a.tec); rt.age.set(a.pk, a); });
}

/* ----- regra da sugestão ----- */
// cobertura do técnico para a OS: 3 bairro · 2 cidade inteira · 1 atende outros bairros da mesma cidade · 0 fora da região
function rtCob(k, x) {
  let v = 0;
  for (const r of rt.reg.get(k) || []) {
    if (r.ck !== x.ck) continue;
    if (r.bk && r.bk === x.bk) return 3;
    v = Math.max(v, r.bk ? 1 : 2);
  }
  return v;
}
const RT_COB_N = ['fora da região', 'atende a cidade (outros bairros)', 'cidade inteira', 'bairro'];
/* 6.4: preferência de OS do técnico. Nível da OS para o técnico: 1 primária · 2 secundária · 3 terciária · 0 fora do perfil */
const RT_PREF = { misto: 'Misto', instalador: 'Instalador', condominio: 'Condomínio' };
const RT_PREF_DESC = {
  misto: 'Qualquer OS, menos PJ e condomínio',
  instalador: '1º instalações · 2º demais OS (sem PJ nem condomínio)',
  condominio: '1º PJ e condomínio · 2º instalações e transferências · 3º demais serviços'
};
const RT_NIVEL_N = ['fora do perfil', 'preferência primária', 'preferência secundária', 'preferência terciária'];
const RT_SEG_N = { pj: 'PJ', cond: 'Condomínio' };
function rtNivel(t, x) {
  const seg = !!x.seg, pf = RT_PREF[t.pref] ? t.pref : 'misto';
  if (pf === 'condominio') return seg ? 1 : (x.cat === 'inst' || x.cat === 'transf') ? 2 : 3;
  if (seg) return 0;                                   // Misto e Instalador: nada de PJ nem condomínio
  if (pf === 'instalador') return x.cat === 'inst' ? 1 : 2;
  return 1;
}
const rtFora = t => !!(t.esc && t.esc.fora);
const rtBase = t => rt.base === 'hoje' ? t.carga.hoje : t.carga.ab;
// agendadas pela tela que o sistema ainda não sincronizou (a OS continua sem técnico): somam na carga
function rtPendentes() { const m = {}; rt.age.forEach(a => { if (rt.filaMap.has(a.pk)) m[a.k] = (m[a.k] || 0) + 1; }); return m; }
const rtAgendada = x => rt.age.get(x.pk);
const RT_PRI = (a, b) => (b.prio ? 1 : 0) - (a.prio ? 1 : 0) || SORTS.atraso(a, b);
/* Distribuição em conjunto: escolhas feitas à mão primeiro; depois, na ordem de prioridade (prioridade, atraso, prazo),
   cada OS vai para o melhor técnico e passa a contar na carga dele (o próximo da fila fica mais "pesado"). */
function rtPlanejar() {
  const pend = rtPendentes(), sim = {};
  rt.tecs.forEach(t => { sim[t.k] = rtBase(t) + (pend[t.k] || 0); });
  rt.plano = new Map();
  const livres = rt.fila.filter(x => !rtAgendada(x));
  livres.forEach(x => { const k = rt.escolha[x.pk]; if (k && sim[k] != null) { sim[k]++; rt.plano.set(x.pk, { k: k, cob: rtCob(k, x), manual: true, nv: rtNivel(rt.tecMap.get(k), x) }); } });
  livres.filter(x => !rt.escolha[x.pk]).sort(RT_PRI).forEach(x => {
    let best = null;
    rt.tecs.forEach(t => {
      if (rtFora(t)) return;
      const cob = rtCob(t.k, x); if (!cob) return;
      const nv = rtNivel(t, x); if (!nv) return;          // 6.4: OS fora do perfil do técnico não é sugerida para ele
      const lot = sim[t.k] >= rt.max ? 1 : 0;
      const c = { k: t.k, cob: cob, lot: lot, n: sim[t.k], nv: nv };
      // abaixo do limite: preferência (primária, secundária, terciária), região, depois a menor carga
      // · todos no limite: preferência e a menor carga primeiro (não sobrecarrega um só)
      const resto = () => c.lot ? (c.n < best.n || (c.n === best.n && c.cob > best.cob)) : (c.cob > best.cob || (c.cob === best.cob && c.n < best.n));
      const melhor = !best || c.lot < best.lot || (c.lot === best.lot && (c.nv < best.nv || (c.nv === best.nv && resto())));
      if (melhor) best = c;
    });
    if (best) { sim[best.k]++; rt.plano.set(x.pk, { k: best.k, cob: best.cob, lot: best.lot, nv: best.nv }); }
  });
  rt.sim = sim;
}
// opções do seletor de técnico de uma OS, da mais viável para a menos viável
function rtOpcoes(x) {
  const nvO = v => v || 9;                              // 6.4: fora do perfil vai para o fim
  return rt.tecs.map(t => ({ t: t, cob: rtCob(t.k, x), fora: rtFora(t), n: rt.sim[t.k] || 0, nv: rtNivel(t, x) }))
    .sort((a, b) => (a.fora - b.fora) || (b.cob > 0) - (a.cob > 0) || ((a.n >= rt.max) - (b.n >= rt.max)) || (nvO(a.nv) - nvO(b.nv)) || (b.cob - a.cob) || (a.n - b.n) || a.t.nomeN.localeCompare(b.t.nomeN, 'pt-BR'));
}

/* ----- filtros ----- */
function rtVisiveis(skip) {
  const q = semAcento(rt.busca).trim();
  return rt.fila.filter(x => !rtAgendada(x) &&
    (skip === 'emp' || rt.emp === 'GERAL' || x.emp === rt.emp) &&
    (skip === 'cat' || !rt.cat || x.cat === rt.cat) &&
    (skip === 'cid' || !rt.cid || x.ck === rt.cid) &&
    (skip === 'cid' || skip === 'bai' || !rt.bai || x.bk === rt.bai) &&
    (skip === 'sit' || rtSitOK(x, rt.sit)) &&
    (!rt.tecFiltro || (rt.plano.get(x.pk) || {}).k === rt.tecFiltro) &&
    (!q || x._s.indexOf(q) >= 0));
}
function rtSitOK(x, s) {
  if (!s) return true;
  const p = rt.plano.get(x.pk);
  return s === 'atraso' ? !!x.atr : s === 'prio' ? !!x.prio : s === 'venc4' ? vence4(x) : s === 'semreg' ? !p : s === 'sug' ? !!p : true;
}

/* ----- desenho ----- */
function rtRender() {
  if (!rt.dados) return;
  bl.now = Date.now();
  rtPlanejar();
  const livres = rt.fila.filter(x => !rtAgendada(x));
  const pendAge = Array.from(rt.age.values()).filter(a => rt.filaMap.has(a.pk)).length;
  $('rSub').textContent = livres.length + (livres.length === 1 ? ' OS sem técnico' : ' OS sem técnico') + ' · ' + rt.tecs.length + ' técnicos' + (papel() === 'coordenador' && rt.sups.length ? ' · ' + supResumo(rt.sups, rt.dados.supervisores) : '');
  rtModo();
  const ab = $('rAbas'); ab.innerHTML = '';
  [['agendar', 'A agendar', 'queue', livres.length], ['tecs', 'Técnicos e regiões', 'pin', rt.tecs.length], ['agenda', 'Agendadas', 'calcheck', rt.age.size]].forEach(([k, n, i, c]) => {
    const b = el('button', 'chp' + (rt.aba === k ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(rt.aba === k));
    b.innerHTML = ic(i); b.appendChild(document.createTextNode(n)); b.appendChild(el('b', '', String(c)));
    if (k === 'agenda' && pendAge) b.title = pendAge + ' aguardando o sistema de origem';
    b.onclick = () => { rt.aba = k; rtSalvar(); rtRender(); window.scrollTo({ top: 0 }); };
    ab.appendChild(b);
  });
  const box = $('rCorpo'); box.innerHTML = '';
  if (rt.aba === 'tecs') rtTecnicos(box);
  else if (rt.aba === 'agenda') rtAgendaTela(box);
  else rtAgendarTela(box);
  bnavAtualizar();
}
function rtModo() {
  const m = $('rModo'), d = rt.dados; if (!d) return;
  // 5.6: card "OS em aberto sem técnico" removido; a hora fica no "Atualizado em" do topo
  m.innerHTML = ''; m.className = 'modo'; return;
}

/* --- aba A agendar --- */
function rtAgendarTela(box) {
  const livres = rt.fila.filter(x => !rtAgendada(x));
  if (!rt.tecs.length) box.appendChild(el('div', 'banner', 'Nenhum técnico ativo na sua equipe.'));
  // KPIs
  const k = el('section', 'kpis bk rt-kpis'); k.setAttribute('aria-label', 'Resumo');
  const kp = (cls, i, v, n, s) => {
    const sel = !!s && rt.sit === s;   // 7.7: "Sem técnico" é a visão padrão, não conta como selecionado
    const d = el('button', 'kpi clk ' + cls + (sel ? ' on' : '') + (!v ? ' zero' : '')); d.type = 'button'; d.setAttribute('aria-pressed', String(sel));   // 7.2: zero = sem cor de alerta
    d.innerHTML = ic(i); d.appendChild(el('b', '', String(v))); d.appendChild(el('span', '', n));
    d.onclick = () => { rt.sit = rt.sit === s ? '' : s; rtSalvar(); rtRender(); };
    k.appendChild(d);
  };
  kp('', 'queue', livres.length, 'Sem técnico', '');
  kp('bad', 'alert', livres.filter(x => x.atr).length, 'Em atraso', 'atraso');
  kp('ok', 'tick', livres.filter(x => rt.plano.has(x.pk)).length, 'Com sugestão', 'sug');
  kp('warn', 'pin', livres.filter(x => !rt.plano.has(x.pk)).length, 'Sem região', 'semreg');
  if (rt.dados.fila.some(x => x.prio)) kp('pur', 'star', livres.filter(x => x.prio).length, 'Prioridades', 'prio');
  else kp('', 'clock', livres.filter(vence4).length, 'Vencem em 4h', 'venc4');
  // 5.6: "Definir regiões" virou card (antes era uma faixa acima dos cards); abre a aba Técnicos e regiões
  if (rt.tecs.length && !rt.reg.size) {
    const semReg = rt.tecs.filter(t => !(rt.reg.get(t.k) || []).length).length;
    const d = el('button', 'kpi clk rt-defreg'); d.type = 'button';
    d.title = 'Sem regiões o sistema não consegue sugerir quem atende cada OS. Toque para definir.';
    d.setAttribute('aria-label', 'Definir regiões: ' + semReg + ' técnicos sem região. Abre Técnicos e regiões.');
    d.innerHTML = ic('pin'); d.appendChild(el('b', '', String(semReg))); d.appendChild(el('span', '', 'Definir regiões'));
    d.onclick = () => { rt.aba = 'tecs'; rtSalvar(); rtRender(); };
    k.appendChild(d); k.classList.add('rt-k6');
  }
  box.appendChild(k);

  const lay = el('div', 'rt-lay'); box.appendChild(lay);
  const main = el('div', 'rt-main'), side = el('aside', 'rt-side'); lay.appendChild(main); lay.appendChild(side);
  rtCargaPainel(side);

  // empresas (com a cor de cada uma)
  const emps = el('div', 'chips rt-emps'); emps.setAttribute('role', 'group'); emps.setAttribute('aria-label', 'Empresa');
  const baseEmp = rtVisiveis('emp');
  ['GERAL'].concat(Array.from(new Set(rt.fila.map(x => x.emp))).sort()).forEach(e => {
    const n = e === 'GERAL' ? baseEmp.length : baseEmp.filter(x => x.emp === e).length;
    if (e !== 'GERAL' && !n && rt.emp !== e) return;
    const b = el('button', 'chp rt-emp' + (rt.emp === e ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(rt.emp === e));
    if (e !== 'GERAL') b.style.setProperty('--h', empH(e));
    b.appendChild(el('i', 'rt-dot')); b.appendChild(document.createTextNode(empNome(e))); b.appendChild(el('b', '', String(n)));
    b.onclick = () => { rt.emp = e; rtSalvar(); rtRender(); };
    emps.appendChild(b);
  });
  main.appendChild(emps);

  // barra de filtros
  const f = el('div', 'rt-filtros');
  const busca = el('label', 'search rt-busca'); busca.innerHTML = ic('search');
  const bi = el('input'); bi.type = 'search'; bi.placeholder = 'Protocolo, cliente, bairro, tipo…'; bi.setAttribute('aria-label', 'Pesquisar OS'); bi.value = rt.busca; bi.autocomplete = 'off';
  bi.addEventListener('input', () => { rt.busca = bi.value; clearTimeout(rt._tb); rt._tb = setTimeout(() => { rtRender(); const n = $('rCorpo').querySelector('.rt-busca input'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); });
  busca.appendChild(bi); f.appendChild(busca);
  const sel = (rot, val, ops, fn) => {
    const w = el('label', 'rt-sel'); w.appendChild(el('span', '', rot));
    const s = el('select', 'bsel'); s.setAttribute('aria-label', rot);
    ops.forEach(([v, n]) => { const o = el('option', '', n); o.value = v; s.appendChild(o); });
    s.value = val; if (s.value !== val) s.value = ops.length ? ops[0][0] : '';
    s.onchange = () => fn(s.value); w.appendChild(s); f.appendChild(w); return s;
  };
  const cont = (arr, key) => { const m = new Map(); arr.forEach(x => m.set(key(x), (m.get(key(x)) || 0) + 1)); return m; };
  const cc = cont(rtVisiveis('cat'), x => x.cat);
  sel('Categoria', rt.cat, [['', 'Todas']].concat(CATS.filter(c => cc.get(c.k) || rt.cat === c.k).map(c => [c.k, c.n + ' (' + (cc.get(c.k) || 0) + ')'])), v => { rt.cat = v; rtSalvar(); rtRender(); });
  const cid = cont(rtVisiveis('cid'), x => x.ck);
  const cidOps = Array.from(cid.keys()).map(k2 => [k2, (rt.locais.get(k2) || { n: k2 ? tc(k2) : 'Sem cidade' }).n + ' (' + cid.get(k2) + ')']).sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  sel('Cidade', rt.cid, [['', 'Todas']].concat(cidOps), v => { rt.cid = v; rt.bai = ''; rtSalvar(); rtRender(); });
  if (rt.cid) {
    const bc = cont(rtVisiveis('bai'), x => x.bk);
    const bOps = Array.from(bc.keys()).map(k2 => [k2, (k2 ? ((rt.locais.get(rt.cid) || { b: new Map() }).b.get(k2) || tc(k2)) : 'Sem bairro') + ' (' + bc.get(k2) + ')']).sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
    sel('Bairro', rt.bai, [['', 'Todos']].concat(bOps), v => { rt.bai = v; rtSalvar(); rtRender(); });
  }
  sel('Agrupar por', rt.grp, Object.keys(RT_GRP).map(g => [g, RT_GRP[g]]), v => { rt.grp = v; rt.fechados.clear(); rt.verMais = {}; rtSalvar(); rtRender(); });
  sel('Ordenar', rt.ordem, [['atraso', 'Mais atrasadas'], ['prazo', 'Prazo mais próximo'], ['antigas', 'Mais antigas'], ['recentes', 'Mais recentes']], v => { rt.ordem = v; rtSalvar(); rtRender(); });
  main.appendChild(f);

  // filtros ativos
  const l = rtVisiveis();
  const ativos = [];
  if (rt.tecFiltro) ativos.push(['Sugeridas para ' + ((rt.tecMap.get(rt.tecFiltro) || {}).nomeN || ''), () => { rt.tecFiltro = ''; }]);
  if (rt.sit) ativos.push([{ atraso: 'Em atraso', prio: 'Prioridades', venc4: 'Vencem em 4h', semreg: 'Sem região', sug: 'Com sugestão' }[rt.sit], () => { rt.sit = ''; }]);
  if (rt.busca.trim()) ativos.push(['Busca: ' + rt.busca.trim(), () => { rt.busca = ''; }]);
  if (ativos.length || rt.emp !== 'GERAL' || rt.cat || rt.cid) {
    const st = el('div', 'fstrip rt-strip');
    ativos.forEach(([n, fn]) => { const b = el('button', 'fchip'); b.type = 'button'; b.appendChild(document.createTextNode(n)); b.insertAdjacentHTML('beforeend', ic('x')); b.onclick = () => { fn(); rtSalvar(); rtRender(); }; st.appendChild(b); });
    const lp = el('button', 'fbtn', 'Limpar filtros'); lp.type = 'button';
    lp.onclick = () => { Object.assign(rt, { emp: 'GERAL', cat: '', cid: '', bai: '', sit: '', busca: '', tecFiltro: '' }); rtSalvar(); rtRender(); };
    st.appendChild(lp); main.appendChild(st);
  }

  // cabeçalho da lista + agendar em lote
  const sug = l.filter(x => rt.plano.has(x.pk));
  const lh = el('div', 'lhead rt-lhead');
  const h2 = el('h2'); h2.innerHTML = ic('list'); h2.appendChild(document.createTextNode('OS para agendar')); lh.appendChild(h2);
  lh.appendChild(el('small', '', l.length + (l.length === 1 ? ' OS' : ' OS') + ' · ' + sug.length + ' com sugestão'));
  if (sug.length) {
    const lb = el('button', 'fbtn rt-lote' + (rt.lote ? ' conf' : '')); lb.type = 'button';
    lb.innerHTML = ic('calcheck'); lb.appendChild(document.createTextNode(rt.lote ? 'Confirmar ' + sug.length + ' agendamentos' : 'Agendar sugestões (' + sug.length + ')'));
    lb.title = 'Agenda todas as OS da lista que têm técnico sugerido';
    lb.onclick = () => { if (!rt.lote) { rt.lote = true; rtRender(); clearTimeout(rt._tl); rt._tl = setTimeout(() => { rt.lote = false; if (emRot()) rtRender(); }, 5000); return; } rt.lote = false; rtAgendar(sug.map(x => ({ prot: x.id, tec: (rt.tecMap.get(rt.plano.get(x.pk).k) || {}).nome }))); };
    lh.appendChild(lb);
  }
  main.appendChild(lh);

  if (!l.length) {
    const v = el('div', 'bempty', livres.length ? 'Nenhuma OS com esses filtros.' : 'Nenhuma OS sem técnico agora. 🎉');
    main.appendChild(v); return;
  }
  // grupos
  const ord = (a, b) => rt.ordem === 'atraso' ? RT_PRI(a, b) : (SORTS[rt.ordem] || SORTS.atraso)(a, b);
  const gk = x => rt.grp === 'cid' ? x.ck : rt.grp === 'bai' ? x.ck + '|' + x.bk : rt.grp === 'emp' ? x.emp : rt.grp === 'cat' ? x.cat : rt.grp === 'tec' ? ((rt.plano.get(x.pk) || {}).k || '_') : '_';
  const gn = x => rt.grp === 'cid' ? x.cidN : rt.grp === 'bai' ? x.baiN + ' · ' + x.cidN : rt.grp === 'emp' ? empNome(x.emp) : rt.grp === 'cat' ? catDe(x.cat).n : rt.grp === 'tec' ? (((rt.tecMap.get((rt.plano.get(x.pk) || {}).k)) || {}).nomeN || 'Sem sugestão (fora das regiões)') : 'Todas';
  const grupos = new Map();
  l.forEach(x => { const g = gk(x); let o = grupos.get(g); if (!o) { o = { n: gn(x), l: [] }; grupos.set(g, o); } o.l.push(x); });
  const gs = Array.from(grupos.entries()).sort((a, b) => (a[0] === '_') - (b[0] === '_') || b[1].l.filter(x => x.atr).length - a[1].l.filter(x => x.atr).length || b[1].l.length - a[1].l.length || a[1].n.localeCompare(b[1].n, 'pt-BR'));
  const lista = el('div', 'rt-grupos'); main.appendChild(lista);
  gs.forEach(([g, o]) => {
    o.l.sort(ord);
    const sec = el('section', 'rt-grp' + (rt.fechados.has(g) ? ' fechado' : ''));
    const hd = el('div', 'rt-gh');
    const tg = el('button', 'rt-gt'); tg.type = 'button'; tg.setAttribute('aria-expanded', String(!rt.fechados.has(g)));
    tg.innerHTML = ic(rt.grp === 'emp' ? 'stack' : rt.grp === 'cat' ? catDe(o.l[0].cat).i : rt.grp === 'tec' ? 'wrench' : 'pin');
    if (rt.grp === 'emp') tg.style.setProperty('--h', empH(g));
    tg.appendChild(el('b', '', o.n));
    const at = o.l.filter(x => x.atr).length;
    tg.appendChild(el('span', 'rt-gn', o.l.length + ' OS' + (at ? ' · ' + at + ' em atraso' : '')));
    tg.insertAdjacentHTML('beforeend', ic('down'));
    tg.onclick = () => { if (rt.fechados.has(g)) rt.fechados.delete(g); else rt.fechados.add(g); rtRender(); };
    hd.appendChild(tg);
    // quem cobre esta cidade/bairro
    if (rt.grp === 'cid' || rt.grp === 'bai') {
      const quem = rt.tecs.filter(t => !rtFora(t) && rtCob(t.k, o.l[0]) >= (rt.grp === 'bai' ? 3 : 1));
      const qv = el('span', 'rt-quem', quem.length ? quem.slice(0, 3).map(t => t.nomeN.split(' ')[0]).join(', ') + (quem.length > 3 ? ' +' + (quem.length - 3) : '') : 'Ninguém na região');
      if (!quem.length) qv.classList.add('vazio');
      qv.title = quem.length ? 'Atendem: ' + quem.map(t => t.nomeN).join(', ') : 'Nenhum técnico tem esta região. Defina em Técnicos e regiões.';
      hd.appendChild(qv);
    }
    const sg = o.l.filter(x => rt.plano.has(x.pk));
    if (sg.length > 1) {
      const gb = el('button', 'fbtn rt-gag'); gb.type = 'button'; gb.innerHTML = ic('calcheck'); gb.appendChild(document.createTextNode('Agendar grupo (' + sg.length + ')'));
      gb.title = 'Agenda as OS deste grupo que têm técnico sugerido';
      gb.onclick = () => rtAgendar(sg.map(x => ({ prot: x.id, tec: (rt.tecMap.get(rt.plano.get(x.pk).k) || {}).nome })));
      hd.appendChild(gb);
    }
    sec.appendChild(hd);
    if (!rt.fechados.has(g)) {
      const cards = el('div', 'rt-cards'); const lim = rt.verMais[g] || RT_POR_GRUPO;
      o.l.slice(0, lim).forEach(x => cards.appendChild(rtCard(x)));
      sec.appendChild(cards);
      if (o.l.length > lim) { const mb = el('button', 'more rt-more', 'Mostrar mais ' + Math.min(RT_POR_GRUPO * 2, o.l.length - lim) + ' (restam ' + (o.l.length - lim) + ')'); mb.type = 'button'; mb.onclick = () => { rt.verMais[g] = lim + RT_POR_GRUPO * 2; rtRender(); }; sec.appendChild(mb); }
    }
    lista.appendChild(sec);
  });
}

function rtCard(x) {
  const s = sitOS(x), c = catDe(x.cat), p = rt.plano.get(x.pk);
  const r = el('article', 'rt-os ' + s + (x.prio ? ' prio' : ''));
  const top = el('div', 'os-top');
  top.appendChild(protoCopiavel(el('span', 'os-id', String(x.id)), x.id));
  const tags = el('div', 'os-tags');
  const et = el('span', 'etag', x.emp); et.style.setProperty('--h', empH(x.emp)); tags.appendChild(et);
  const pl = el('span', 'opill'); pl.style.setProperty('--h', c.h); pl.innerHTML = ic(c.i); pl.appendChild(document.createTextNode(c.s)); tags.appendChild(pl);
  if (x.seg) { const sg = el('span', 'opill rt-seg', RT_SEG_N[x.seg]); sg.style.setProperty('--h', x.seg === 'pj' ? 265 : 320); sg.title = 'OS de ' + RT_SEG_N[x.seg] + ': vai primeiro para técnicos com preferência Condomínio'; tags.appendChild(sg); }
  top.appendChild(tags);
  const ver = el('button', 'os-cp rt-ver'); ver.type = 'button'; ver.innerHTML = ic('dots'); ver.title = 'Ver detalhes da OS'; ver.setAttribute('aria-label', 'Detalhes da OS ' + x.id);
  ver.onclick = () => abrirOS(x);
  top.appendChild(ver);
  r.appendChild(top);
  r.appendChild(el('div', 'os-cli', x.cli ? tc(x.cli) : 'Cliente não informado'));
  const info = el('div', 'rt-info');
  const loc = el('span', 'rt-loc'); loc.innerHTML = ic('pin'); loc.appendChild(el('b', '', x.baiN)); loc.appendChild(document.createTextNode(' · ' + x.cidN)); info.appendChild(loc);
  info.appendChild(el('span', 'rt-tipo', x.tipo || c.n));
  r.appendChild(info);
  const bot = el('div', 'os-bot');
  const tg = el('span', 'tag ' + s); tg.innerHTML = ic(s === 'bad' ? 'alert' : 'clock'); tg.appendChild(document.createTextNode(prazoTxt(x))); bot.appendChild(tg);
  bot.appendChild(el('span', 'tag st', x.stN));
  if (x.prio) bot.appendChild(seloPrio('tag'));
  r.appendChild(bot);

  // técnico: sugestão + escolha + agendar
  const ag = el('div', 'rt-ag');
  const sug = el('div', 'rt-sug' + (p ? (p.manual ? ' man' : '') : ' sem'));
  if (p) {
    const t = rt.tecMap.get(p.k);
    sug.innerHTML = ic(p.manual ? 'user' : 'star');
    const tx = el('span', ''); tx.appendChild(el('small', '', p.manual ? 'Escolhido' : 'Sugerido')); tx.appendChild(el('b', '', t ? t.nomeN : ''));
    tx.appendChild(el('em', '', RT_COB_N[p.cob] + (p.nv != null ? ' · ' + RT_NIVEL_N[p.nv] : '') + ' · ' + (rt.sim[p.k] || 0) + ' OS com esta' + (p.lot || (rt.sim[p.k] || 0) > rt.max ? ' · acima do limite' : '')));
    sug.appendChild(tx);
  } else { sug.innerHTML = ic('alert'); sug.appendChild(el('span', '', x.seg && rt.tecs.some(t => !rtFora(t) && rtCob(t.k, x)) ? 'Nenhum técnico com preferência Condomínio nesta região (OS de ' + RT_SEG_N[x.seg] + '). Escolha abaixo ou ajuste a preferência em Técnicos e regiões.' : 'Nenhum técnico disponível nesta região. Escolha abaixo ou defina a região.')); }
  ag.appendChild(sug);
  const row = el('div', 'rt-agrow');
  const s2 = el('select', 'bsel rt-tsel'); s2.setAttribute('aria-label', 'Técnico para a OS ' + x.id);
  const o0 = el('option', '', p ? 'Trocar técnico…' : 'Escolher técnico…'); o0.value = ''; s2.appendChild(o0);
  let grpAt = null;
  rtOpcoes(x).forEach(op => {
    const gname = op.fora ? 'Fora da escala hoje' : op.cob ? 'Na região' : 'Outros técnicos';
    if (!grpAt || grpAt.label !== gname) { grpAt = el('optgroup'); grpAt.label = gname; s2.appendChild(grpAt); }
    const n = (rt.sim[op.t.k] || 0) - (p && p.k === op.t.k ? 1 : 0);
    const o = el('option', '', op.t.nomeN + ' · ' + n + ' OS' + (op.cob ? ' · ' + ['', 'cidade', 'cidade', 'bairro'][op.cob] : '') + ' · ' + (op.nv ? op.nv + 'ª pref.' : 'fora do perfil') + (op.fora ? ' · ' + (op.t.esc.c || 'folga') : n >= rt.max ? ' · lotado' : ''));
    o.value = op.t.k; grpAt.appendChild(o);
  });
  if (p) s2.value = p.k;
  s2.onchange = () => { if (s2.value) rt.escolha[x.pk] = s2.value; else delete rt.escolha[x.pk]; rtRender(); };
  row.appendChild(s2);
  // 7.3: contorno (o azul cheio fica só para "Agendar sugestões")
  const bt = el('button', 'btn rt-agb'); bt.type = 'button'; bt.innerHTML = ic('calcheck'); bt.appendChild(document.createTextNode('Agendar'));
  bt.disabled = !p || rt.enviando.has(x.pk);
  bt.title = 'Grava o agendamento e copia o protocolo';
  bt.onclick = () => { const k = p && p.k; if (k) rtAgendar([{ prot: x.id, tec: rt.tecMap.get(k).nome }], bt); };
  row.appendChild(bt);
  ag.appendChild(row);
  r.appendChild(ag);
  return r;
}

/* painel de carga (balanceamento): carteira atual + agendadas aqui + sugeridas agora */
function rtCargaPainel(side) {
  const sec = el('section', 'bsec rt-carga');
  const h = el('h2'); h.innerHTML = ic('users'); h.appendChild(document.createTextNode('Carga da equipe')); h.appendChild(el('small', '', 'toque para ver as sugeridas')); sec.appendChild(h);
  const cfg = el('div', 'rt-cfg');
  const lm = el('label', 'rt-lim'); lm.appendChild(el('span', '', 'Limite por técnico'));
  const li = el('input', 'ctl'); li.type = 'number'; li.min = '1'; li.max = '60'; li.value = String(rt.max); li.inputMode = 'numeric'; li.setAttribute('aria-label', 'Limite de OS por técnico');
  li.onchange = () => { const v = Math.max(1, Math.min(60, parseInt(li.value, 10) || 8)); rt.max = v; rtSalvar(); rtRender(); };
  lm.appendChild(li); cfg.appendChild(lm);
  const bs = el('label', 'rt-lim'); bs.appendChild(el('span', '', 'Contar na carga'));
  const bsel = el('select', 'bsel'); [['ab', 'Todas as OS'], ['hoje', 'Vencem até hoje']].forEach(([v, n]) => { const o = el('option', '', n); o.value = v; bsel.appendChild(o); });
  bsel.value = rt.base; bsel.onchange = () => { rt.base = bsel.value; rtSalvar(); rtRender(); }; bs.appendChild(bsel); cfg.appendChild(bs);
  sec.appendChild(cfg);
  const pend = rtPendentes(), plan = {};
  rt.plano.forEach(v => { plan[v.k] = (plan[v.k] || 0) + 1; });
  const l = el('div', 'rt-tl');
  rt.tecs.slice().sort((a, b) => rtFora(a) - rtFora(b) || (rt.sim[b.k] || 0) - (rt.sim[a.k] || 0) || a.nomeN.localeCompare(b.nomeN, 'pt-BR')).forEach(t => {
    const base = rtBase(t), pe = pend[t.k] || 0, pl = plan[t.k] || 0, tot = base + pe + pl;
    const b = el('button', 'rt-tc' + (rt.tecFiltro === t.k ? ' on' : '') + (rtFora(t) ? ' fora' : '') + (tot > rt.max ? ' over' : tot >= rt.max ? ' cheio' : ''));
    b.type = 'button'; b.setAttribute('aria-pressed', String(rt.tecFiltro === t.k));
    b.title = t.nomeN + ': ' + base + ' na carteira, ' + pe + ' agendadas aqui aguardando o sistema, ' + pl + ' sugeridas agora';
    const nm = el('span', 'rt-tn'); nm.appendChild(el('b', '', t.nomeN)); if (rtFora(t)) nm.appendChild(el('em', '', t.esc.c || 'Fora da escala')); else if (!(rt.reg.get(t.k) || []).length) nm.appendChild(el('em', '', 'sem região'));
    b.appendChild(nm);
    const bar = el('span', 'rt-bar'); const den = Math.max(rt.max, tot, 1);
    [['b', base], ['p', pe], ['s', pl]].forEach(([c, v]) => { if (v) { const i = el('i', c); i.style.width = (v / den * 100) + '%'; bar.appendChild(i); } });
    const mk = el('u'); mk.style.left = Math.min(100, rt.max / den * 100) + '%'; bar.appendChild(mk);
    b.appendChild(bar);
    b.appendChild(el('span', 'rt-tv', base + (pe ? ' +' + pe : '') + (pl ? ' +' + pl : '') + ' / ' + rt.max));
    b.onclick = () => { rt.tecFiltro = rt.tecFiltro === t.k ? '' : t.k; if (rt.tecFiltro && rt.grp === 'tec') rt.fechados.clear(); rtRender(); };
    l.appendChild(b);
  });
  if (!rt.tecs.length) l.appendChild(el('div', 'bempty', 'Nenhum técnico ativo.'));
  sec.appendChild(l);
  const lg = el('div', 'rt-leg'); [['b', 'carteira'], ['p', 'agendadas aqui'], ['s', 'sugeridas']].forEach(([c, n]) => { const s = el('span', ''); s.appendChild(el('i', c)); s.appendChild(document.createTextNode(n)); lg.appendChild(s); });
  sec.appendChild(lg);
  if (papel() === 'coordenador' && rt.dados.supervisores && rt.dados.supervisores.length) {
    const eq = el('label', 'rt-lim rt-eq'); eq.appendChild(el('span', '', 'Equipe'));
    const es = el('select', 'bsel'); const o0 = el('option', '', 'Todas as equipes'); o0.value = ''; es.appendChild(o0);
    rt.dados.supervisores.slice().sort((a, b) => a.localeCompare(b, 'pt-BR')).forEach(n => { const o = el('option', '', tc(n)); o.value = nk(n); es.appendChild(o); });
    es.value = rt.sups[0] || ''; es.onchange = () => { rt.sups = es.value ? [es.value] : []; rt.tecFiltro = ''; rtSalvar(); rtCarregar(); };
    eq.appendChild(es); sec.insertBefore(eq, cfg);
  }
  side.appendChild(sec);
}

/* ----- agendar (grava na aba Roteirizador_Agenda) ----- */
async function rtAgendar(lote, btn, forcar) {
  lote = lote.filter(i => i.prot && i.tec);
  if (!lote.length) return;
  lote.forEach(i => rt.enviando.add(rtProt(i.prot)));
  if (btn) { btn.disabled = true; btn.lastChild.nodeValue = 'Agendando…'; }
  try {
    const q = outrasQ(qAuth(new URLSearchParams({ acao: 'rotAgendar', lote: JSON.stringify(lote) })), 'rot');   // 8.15: técnicos das equipes escolhidas
    if (forcar) q.set('forcar', '1');
    const j = await postar(q, 45000);
    if (tratarEspecial(j)) return;
    if (!j || !j.ok) throw new Error((j && j.error) || 'Não foi possível agendar.');
    rtAgendaAplicar(j.agenda || []);
    (j.feitos || []).forEach(p => delete rt.escolha[rtProt(p)]);
    const feitos = j.feitos || [], rec = j.recusados || [];
    if (feitos.length === 1) await copiarTexto(String(rt.filaMap.has(rtProt(feitos[0])) ? rt.filaMap.get(rtProt(feitos[0])).id : feitos[0]));
    else if (feitos.length > 1) await copiarTexto(feitos.join('\n'));
    const tecN = feitos.length === 1 ? tc(lote.find(i => rtProt(i.prot) === rtProt(feitos[0])).tec) : '';
    rtToast(feitos.length ? (feitos.length === 1 ? 'OS ' + feitos[0] + ' agendada para ' + tecN + ' · protocolo copiado' : feitos.length + ' OS agendadas · protocolos copiados') : '',
      rec.length ? rec.length + (rec.length === 1 ? ' não agendada: ' : ' não agendadas: ') + rec.slice(0, 3).map(r => r.prot + ' (' + r.motivo + ')').join('; ') : '',
      feitos.length === 1 ? feitos[0] : null,
      rec.length && rec.every(r => /já agendada/.test(r.motivo)) ? () => rtAgendar(lote.filter(i => rec.some(r => rtProt(r.prot) === rtProt(i.prot))), null, true) : null);
  } catch (e) { rtToast('', msgErro(e)); }
  finally { lote.forEach(i => rt.enviando.delete(rtProt(i.prot))); if (emRot()) rtRender(); }
}
async function rtDesfazer(prot) {
  try {
    const j = await postar(qAuth(new URLSearchParams({ acao: 'rotDesfazer', prot: prot })), 30000);
    if (tratarEspecial(j)) return;
    if (!j || !j.ok) throw new Error((j && j.error) || 'Não foi possível desfazer.');
    rtAgendaAplicar(j.agenda || []); rtToast('Agendamento da OS ' + prot + ' desfeito.', ''); rtRender();
  } catch (e) { rtToast('', msgErro(e)); }
}
// aviso rápido no rodapé (com Desfazer / Encaminhar quando é uma OS só)
function rtToast(ok, erro, prot, forcar) {
  const t = $('rToast'); t.innerHTML = ''; clearTimeout(rt._tt);
  if (!ok && !erro) { t.hidden = true; return; }
  t.className = 'rt-toast' + (erro && !ok ? ' erro' : '');
  const tx = el('div', 'rt-tt'); if (ok) tx.appendChild(el('b', '', ok)); if (erro) tx.appendChild(el('span', '', erro)); t.appendChild(tx);
  const a = rt.age.get(rtProt(prot || ''));
  if (a) {
    const x = rt.filaMap.get(a.pk), tec = rt.tecMap.get(a.k);
    if (x && tec && tec.tel) { const e = el('button', 'btn', 'Enviar ao técnico'); e.type = 'button'; e.onclick = () => rtEncaminhar([a]); t.appendChild(e); }
    const d = el('button', 'btn', 'Desfazer'); d.type = 'button'; d.onclick = () => { t.hidden = true; rtDesfazer(a.prot); }; t.appendChild(d);
  }
  if (forcar) { const f = el('button', 'btn', 'Agendar mesmo assim'); f.type = 'button'; f.onclick = () => { t.hidden = true; forcar(); }; t.appendChild(f); }
  const x = el('button', 'rt-tx'); x.type = 'button'; x.innerHTML = ic('close'); x.setAttribute('aria-label', 'Fechar aviso'); x.onclick = () => { t.hidden = true; }; t.appendChild(x);
  t.hidden = false;
  rt._tt = setTimeout(() => { t.hidden = true; }, erro ? 12000 : 8000);
}
// WhatsApp do técnico com o texto padrão das OS agendadas para ele
function rtEncaminhar(ags) {
  const itens = ags.map(a => { const x = rt.filaMap.get(a.pk), t = rt.tecMap.get(a.k); return { o: x ? Object.assign(osObj(x), { tec: a.tec }) : { id: a.prot, tec: a.tec, cid: a.cid, bai: a.bai }, tec: a.tec, tel: t ? t.tel : '' }; });
  if (itens.length) encaminhar(gruposPorTec(itens), 'OS agendadas');
}

/* --- aba Agendadas --- */
function rtAgendaTela(box) {
  const l = Array.from(rt.age.values()).sort((a, b) => (b.d + b.h).localeCompare(a.d + a.h));
  const hoje = dataHoje();
  const pend = l.filter(a => rt.filaMap.has(a.pk));
  const lh = el('div', 'lhead rt-lhead');
  const h2 = el('h2'); h2.innerHTML = ic('calcheck'); h2.appendChild(document.createTextNode('Agendadas pelo Roteirizador')); lh.appendChild(h2);
  lh.appendChild(el('small', '', pend.length + ' aguardando o sistema · ' + (l.length - pend.length) + ' já no sistema'));
  box.appendChild(lh);
  if (!l.length) { box.appendChild(el('div', 'bempty', 'Nenhuma OS agendada hoje pelo Roteirizador.')); return; }
  const acts = el('div', 'rt-aacts');
  if (pend.length) {
    const cp = el('button', 'fbtn'); cp.type = 'button'; cp.innerHTML = ic('copy'); cp.appendChild(document.createTextNode('Copiar protocolos pendentes (' + pend.length + ')'));
    cp.onclick = async () => { const ok = await copiarTexto(pend.map(a => a.prot).join('\n')); cp.lastChild.nodeValue = ok ? 'Copiados ✓' : 'Não copiou'; setTimeout(() => { cp.lastChild.nodeValue = 'Copiar protocolos pendentes (' + pend.length + ')'; }, 1600); };
    acts.appendChild(cp);
    const en = el('button', 'fbtn enc'); en.type = 'button'; en.innerHTML = ic('chat'); en.appendChild(document.createTextNode('Encaminhar aos técnicos'));
    en.title = 'Envia a cada técnico as OS agendadas para ele (aguardando o sistema)';
    en.onclick = () => rtEncaminhar(pend);
    acts.appendChild(en);
  }
  box.appendChild(acts);
  // por técnico
  const porTec = new Map(); l.forEach(a => { let g = porTec.get(a.k); if (!g) { g = []; porTec.set(a.k, g); } g.push(a); });
  Array.from(porTec.entries()).sort((a, b) => b[1].length - a[1].length).forEach(([k, ags]) => {
    const t = rt.tecMap.get(k), sec = el('section', 'rt-grp');
    const hd = el('div', 'rt-gh'); const gt = el('div', 'rt-gt'); gt.innerHTML = ic('wrench'); gt.appendChild(el('b', '', t ? t.nomeN : tc(ags[0].tec))); gt.appendChild(el('span', 'rt-gn', ags.length + (ags.length === 1 ? ' OS' : ' OS'))); hd.appendChild(gt);
    sec.appendChild(hd);
    const ul = el('div', 'rt-alist');
    ags.forEach(a => {
      const x = rt.filaMap.get(a.pk), noSis = !x;
      const r = el('div', 'rt-arow' + (noSis ? ' ok' : ''));
      const c1 = el('div', 'rt-ac1');
      c1.appendChild(protoCopiavel(el('span', 'os-id', a.prot), a.prot));
      if (a.emp) { const et = el('span', 'etag', a.emp); et.style.setProperty('--h', empH(a.emp)); c1.appendChild(et); }
      const stt = el('span', 'tag ' + (noSis ? 'ok' : 'warn')); stt.innerHTML = ic(noSis ? 'tick' : 'clock'); stt.appendChild(document.createTextNode(noSis ? 'No sistema' : 'Aguardando o sistema')); c1.appendChild(stt);
      r.appendChild(c1);
      r.appendChild(el('div', 'rt-ac2', [x && x.cli ? tc(x.cli) : '', [a.bai ? tc(a.bai) : '', a.cid ? tc(a.cid) : ''].filter(Boolean).join(' · ')].filter(Boolean).join(' — ') || '—'));
      r.appendChild(el('div', 'rt-ac3', (a.d === hoje ? 'Hoje' : a.d.split('-').reverse().slice(0, 2).join('/')) + ' ' + a.h + (a.por ? ' · por ' + tc(a.por) : '')));
      const ac = el('div', 'rt-ac4');
      if (!noSis && t && t.tel) { const e = el('button', 'os-env'); e.type = 'button'; e.innerHTML = ic('send'); e.title = 'Encaminhar ao técnico pelo WhatsApp'; e.setAttribute('aria-label', 'Encaminhar a OS ' + a.prot + ' ao técnico'); e.onclick = () => rtEncaminhar([a]); ac.appendChild(e); }
      if (!noSis) { const d = el('button', 'btn rt-desf', 'Desfazer'); d.type = 'button'; d.onclick = () => rtDesfazer(a.prot); ac.appendChild(d); }
      r.appendChild(ac);
      ul.appendChild(r);
    });
    sec.appendChild(ul); box.appendChild(sec);
  });
}

/* --- aba Técnicos e regiões --- */
function rtTecnicos(box) {
  // bairros com OS sem técnico e sem ninguém na região
  const desc = new Map();
  rt.fila.filter(x => !rtAgendada(x) && x.ck && !rt.tecs.some(t => !rtFora(t) && rtCob(t.k, x) >= 2 || rtCob(t.k, x) === 3)).forEach(x => {
    const k = x.ck + '|' + x.bk; let g = desc.get(k); if (!g) { g = { x: x, n: 0 }; desc.set(k, g); } g.n++;
  });
  if (desc.size) {
    const sec = el('section', 'bsec wide rt-desc');
    const h = el('h2'); h.innerHTML = ic('alert'); h.appendChild(document.createTextNode('Bairros sem técnico na região')); h.appendChild(el('small', '', 'toque para atribuir')); sec.appendChild(h);
    const cl = el('div', 'rt-chips');
    Array.from(desc.values()).sort((a, b) => b.n - a.n).slice(0, 40).forEach(g => {
      const b = el('button', 'chp'); b.type = 'button'; b.innerHTML = ic('pin'); b.appendChild(document.createTextNode(g.x.baiN + ' · ' + g.x.cidN)); b.appendChild(el('b', '', String(g.n)));
      b.onclick = () => rtAtribuirDlg(g.x);
      cl.appendChild(b);
    });
    sec.appendChild(cl); box.appendChild(sec);
  }
  const bar = el('div', 'rt-filtros');
  const busca = el('label', 'search rt-busca'); busca.innerHTML = ic('search');
  const bi = el('input'); bi.type = 'search'; bi.placeholder = 'Pesquisar técnico, cidade ou bairro'; bi.setAttribute('aria-label', 'Pesquisar técnico'); bi.value = rt.tecBusca;
  bi.addEventListener('input', () => { rt.tecBusca = bi.value; rtTecLista(lista); });
  busca.appendChild(bi); bar.appendChild(busca); box.appendChild(bar);
  const lista = el('div', 'rt-tecs'); box.appendChild(lista);
  rtTecLista(lista);
}
function rtTecLista(lista) {
  lista.innerHTML = '';
  const q = semAcento(rt.tecBusca).trim();
  const pend = rtPendentes();
  const l = rt.tecs.filter(t => !q || semAcento(t.nomeN + ' ' + t.supN + ' ' + (rt.reg.get(t.k) || []).map(r => r.cid + ' ' + r.bai).join(' ')).indexOf(q) >= 0);
  if (!l.length) { lista.appendChild(el('div', 'bempty', 'Nenhum técnico encontrado.')); return; }
  l.forEach(t => {
    const c = el('article', 'rt-tec' + (rtFora(t) ? ' fora' : ''));
    const h = el('div', 'rt-th');
    const nm = el('div', 'rt-tnm'); nm.appendChild(el('b', '', t.nomeN)); nm.appendChild(el('span', '', [t.supN ? 'Equipe ' + t.supN : '', t.tipo].filter(Boolean).join(' · '))); h.appendChild(nm);
    if (t.esc) { const e = el('span', 'tag ' + (t.esc.fora ? 'bad' : 'ok'), t.esc.fora ? (t.esc.c || 'Fora da escala') : 'Escalado hoje'); h.appendChild(e); }
    c.appendChild(h);
    c.appendChild(rtPrefCampo(t));
    const st = el('div', 'rt-tst');
    [['Na carteira', t.carga.ab], ['Em atraso', t.carga.atr], ['Vencem hoje', t.carga.hoje], ['Agendadas aqui', pend[t.k] || 0], ['Concluídas hoje', t.concl]].forEach(([n, v]) => { const s = el('span', ''); s.appendChild(el('b', '', String(v))); s.appendChild(document.createTextNode(n)); st.appendChild(s); });
    c.appendChild(st);
    const rg = el('div', 'rt-regs');
    const regs = rt.reg.get(t.k) || [];
    if (!regs.length) rg.appendChild(el('span', 'rt-sem', 'Sem região definida'));
    const porCid = new Map(); regs.forEach(r => { let g = porCid.get(r.ck); if (!g) { g = { n: tc(r.cid), todos: false, b: [] }; porCid.set(r.ck, g); } if (!r.bk) g.todos = true; else g.b.push(tc(r.bai)); });
    porCid.forEach(g => { const s = el('span', 'rt-reg'); s.innerHTML = ic('pin'); s.appendChild(el('b', '', g.n)); s.appendChild(document.createTextNode(g.todos ? ' · cidade inteira' : ' · ' + g.b.sort().join(', '))); rg.appendChild(s); });
    c.appendChild(rg);
    const ac = el('div', 'rt-tacts');
    const ed = el('button', 'btn'); ed.type = 'button'; ed.innerHTML = ic('pin'); ed.appendChild(document.createTextNode(regs.length ? 'Editar regiões' : 'Definir regiões')); ed.onclick = () => rtRegDlg(t); ac.appendChild(ed);
    const vs = el('button', 'btn'); vs.type = 'button'; vs.innerHTML = ic('list'); vs.appendChild(document.createTextNode('Ver sugeridas (' + Array.from(rt.plano.values()).filter(p => p.k === t.k).length + ')'));
    vs.onclick = () => { rt.tecFiltro = t.k; rt.aba = 'agendar'; rtSalvar(); rtRender(); window.scrollTo({ top: 0 }); };
    ac.appendChild(vs);
    c.appendChild(ac);
    lista.appendChild(c);
  });
}

/* ----- 6.4: preferência de OS do técnico (gestor / controlador) ----- */
function rtPrefCampo(t) {
  const w = el('label', 'rt-pref');
  const tl = el('span', 'rt-pref-t'); tl.innerHTML = ic('star'); tl.appendChild(document.createTextNode('Preferência de OS')); w.appendChild(tl);
  const s = el('select', 'bsel'); s.setAttribute('aria-label', 'Preferência de OS de ' + t.nomeN);
  const o0 = el('option', '', 'Automático (' + RT_PREF[t.prefAuto || 'misto'] + ')'); o0.title = 'Pelo Tipo da aba Técnicos'; o0.value = 'auto'; s.appendChild(o0);
  Object.keys(RT_PREF).forEach(k => { const o = el('option', '', RT_PREF[k]); o.value = k; s.appendChild(o); });
  s.value = t.prefGravado ? t.pref : 'auto';
  const d = el('small', 'rt-pref-d', RT_PREF_DESC[t.pref] || '');
  s.onchange = async () => {
    const v = s.value; s.disabled = true; d.textContent = 'Salvando…';
    try {
      const j = await postar(qAuth(new URLSearchParams({ acao: 'rotPerfil', tec: t.nome, perfil: v })), 30000);
      if (tratarEspecial(j)) return;
      if (j && !j.ok && j.error === 'Ação desconhecida.') throw new Error('O Apps Script ainda não tem a preferência de OS. Cole o Roteirizador.gs e o Code.gs novos e publique uma nova versão da implantação.');
      if (!j || !j.ok) throw new Error((j && j.error) || 'Não foi possível salvar.');
      Object.assign(t, { pref: j.pref, prefAuto: j.prefAuto, prefGravado: j.prefGravado });
      const dd = rt.dados && (rt.dados.tecnicos || []).find(x => nk(x.nome) === t.k); if (dd) Object.assign(dd, { pref: j.pref, prefAuto: j.prefAuto, prefGravado: j.prefGravado });
      rtToast('Preferência de ' + t.nomeN + ': ' + RT_PREF[j.pref] + '.', '');
      rtRender();
    } catch (err) { s.value = t.prefGravado ? t.pref : 'auto'; d.textContent = RT_PREF_DESC[t.pref] || ''; s.disabled = false; rtToast('', msgErro(err)); }
  };
  w.appendChild(s); w.appendChild(d);
  return w;
}

/* ----- editor de regiões de um técnico ----- */
let rtEd = null;   // { t, sel: Map(cidade nk -> { todos: bool, b: Set(bairro nk) }), cid }
function rtRegDlg(t, cidIni) {
  const sel = new Map();
  (rt.reg.get(t.k) || []).forEach(r => { let g = sel.get(r.ck); if (!g) { g = { todos: false, b: new Set() }; sel.set(r.ck, g); } if (!r.bk) g.todos = true; else g.b.add(r.bk); });
  rtEd = { t: t, sel: sel, cid: cidIni || (sel.size ? sel.keys().next().value : ''), q: '' };
  $('rgTit').textContent = 'Regiões de ' + t.nomeN;
  $('rgMsg').textContent = '';
  rtRegDesenhar();
  abrirDlg($('dlgRotReg'));
}
function rtRegDesenhar() {
  const e = rtEd; if (!e) return;
  const cs = $('rgCid'); cs.innerHTML = '';
  const o0 = el('option', '', 'Escolha a cidade…'); o0.value = ''; cs.appendChild(o0);
  const nFila = new Map(); rt.fila.forEach(x => nFila.set(x.ck, (nFila.get(x.ck) || 0) + 1));
  Array.from(rt.locais.entries()).sort((a, b) => a[1].n.localeCompare(b[1].n, 'pt-BR')).forEach(([k, c]) => {
    const g = e.sel.get(k), mk = g && (g.todos || g.b.size) ? '✓ ' : '';
    const o = el('option', '', mk + c.n + (nFila.get(k) ? ' (' + nFila.get(k) + ' sem técnico)' : '')); o.value = k; cs.appendChild(o);
  });
  cs.value = e.cid;
  const box = $('rgBairros'); box.innerHTML = '';
  $('rgBusca').hidden = !e.cid;
  if (e.cid) {
    const c = rt.locais.get(e.cid), g = e.sel.get(e.cid) || { todos: false, b: new Set() };
    const bt = el('button', 'mopt todos' + (g.todos ? ' on' : '')); bt.type = 'button'; bt.setAttribute('role', 'checkbox'); bt.setAttribute('aria-checked', String(g.todos));
    const bx = el('span', 'mbox'); bx.innerHTML = ic('tick'); bt.appendChild(bx); bt.appendChild(el('span', '', 'Cidade inteira (todos os bairros)'));
    bt.onclick = () => { const gg = rtEdG(); gg.todos = !gg.todos; if (gg.todos) gg.b.clear(); rtRegDesenhar(); };
    box.appendChild(bt);
    const nB = new Map(); rt.fila.forEach(x => { if (x.ck === e.cid) nB.set(x.bk, (nB.get(x.bk) || 0) + 1); });
    const q = semAcento(e.q).trim();
    Array.from(c.b.entries()).filter(([k, n]) => !q || semAcento(n).indexOf(q) >= 0).sort((a, b) => (nB.get(b[0]) || 0) - (nB.get(a[0]) || 0) || a[1].localeCompare(b[1], 'pt-BR')).forEach(([k, n]) => {
      const on = g.todos || g.b.has(k);
      const b = el('button', 'mopt' + (on ? ' on' : '')); b.type = 'button'; b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', String(on)); b.disabled = g.todos;
      const bx2 = el('span', 'mbox'); bx2.innerHTML = ic('tick'); b.appendChild(bx2); b.appendChild(el('span', '', n));
      if (nB.get(k)) b.appendChild(el('small', 'rt-bn', nB.get(k) + ' OS'));
      b.onclick = () => { const gg = rtEdG(); if (gg.b.has(k)) gg.b.delete(k); else gg.b.add(k); rtRegDesenhar(); };
      box.appendChild(b);
    });
    if (!c.b.size) box.appendChild(el('p', 'mhint', 'Nenhum bairro conhecido nesta cidade. Marque a cidade inteira.'));
  } else box.appendChild(el('p', 'mhint', 'Escolha uma cidade para marcar os bairros que este técnico atende.'));
  // resumo
  const rs = $('rgResumo'); rs.innerHTML = '';
  let tot = 0;
  e.sel.forEach((g, k) => {
    if (!g.todos && !g.b.size) return; tot++;
    const c = rt.locais.get(k) || { n: k, b: new Map() };
    const s = el('button', 'rt-reg rm'); s.type = 'button'; s.innerHTML = ic('pin'); s.appendChild(el('b', '', c.n));
    s.appendChild(document.createTextNode(g.todos ? ' · cidade inteira' : ' · ' + g.b.size + (g.b.size === 1 ? ' bairro' : ' bairros')));
    s.insertAdjacentHTML('beforeend', ic('x')); s.title = 'Tirar ' + c.n; s.setAttribute('aria-label', 'Tirar ' + c.n + ' das regiões');
    s.onclick = () => { e.sel.delete(k); rtRegDesenhar(); };
    rs.appendChild(s);
  });
  if (!tot) rs.appendChild(el('span', 'rt-sem', 'Nenhuma região marcada'));
}
function rtEdG() { const e = rtEd; let g = e.sel.get(e.cid); if (!g) { g = { todos: false, b: new Set() }; e.sel.set(e.cid, g); } return g; }
$('rgCid').onchange = () => { if (rtEd) { rtEd.cid = $('rgCid').value; rtEd.q = ''; $('rgBusca').value = ''; rtRegDesenhar(); } };
$('rgBusca').addEventListener('input', () => { if (rtEd) { rtEd.q = $('rgBusca').value; rtRegDesenhar(); } });
$('rgCancelar').onclick = () => $('dlgRotReg').close();
$('rgSalvar').onclick = async () => {
  const e = rtEd; if (!e) return;
  const regs = [];
  e.sel.forEach((g, k) => {
    const c = rt.locais.get(k) || { n: k, b: new Map() };
    if (g.todos) regs.push({ cid: c.n, bai: '' });
    else g.b.forEach(b => regs.push({ cid: c.n, bai: c.b.get(b) || b }));
  });
  $('rgSalvar').disabled = true; $('rgMsg').textContent = 'Salvando…';
  try {
    const j = await postar(qAuth(new URLSearchParams({ acao: 'rotRegioes', tec: e.t.nome, regs: JSON.stringify(regs) })), 30000);
    if (tratarEspecial(j)) return;
    if (!j || !j.ok) throw new Error((j && j.error) || 'Não foi possível salvar.');
    rtRegioesAplicar(j.regioes || []);
    $('dlgRotReg').close(); rtRender();
    rtToast('Regiões de ' + e.t.nomeN + ' salvas.', '');
  } catch (err) { $('rgMsg').textContent = msgErro(err); }
  finally { $('rgSalvar').disabled = false; }
};
// atribuir um bairro sem cobertura a um técnico (atalho da aba Técnicos e regiões)
function rtAtribuirDlg(x) {
  $('raTit').textContent = x.baiN + ' · ' + x.cidN;
  const box = $('raLista'); box.innerHTML = '';
  rt.tecs.slice().sort((a, b) => rtFora(a) - rtFora(b) || (rt.sim[a.k] || 0) - (rt.sim[b.k] || 0) || a.nomeN.localeCompare(b.nomeN, 'pt-BR')).forEach(t => {
    const b = el('button', 'mopt'); b.type = 'button';
    b.appendChild(el('span', '', t.nomeN)); b.appendChild(el('small', 'rt-bn', (rt.sim[t.k] || 0) + ' OS' + (rtFora(t) ? ' · ' + (t.esc.c || 'fora da escala') : '') + ((rt.reg.get(t.k) || []).some(r => r.ck === x.ck) ? ' · já atende a cidade' : '')));
    b.onclick = async () => {
      const regs = (rt.reg.get(t.k) || []).map(r => ({ cid: r.cid, bai: r.bai })).concat([{ cid: x.cid, bai: x.bai || '' }]);
      b.disabled = true;
      try {
        const j = await postar(qAuth(new URLSearchParams({ acao: 'rotRegioes', tec: t.nome, regs: JSON.stringify(regs) })), 30000);
        if (tratarEspecial(j)) return;
        if (!j || !j.ok) throw new Error((j && j.error) || 'Não foi possível salvar.');
        rtRegioesAplicar(j.regioes || []); $('dlgRotAtr').close(); rtRender();
        rtToast(x.baiN + ' agora é região de ' + t.nomeN + '.', '');
      } catch (err) { b.disabled = false; rtToast('', msgErro(err)); }
    };
    box.appendChild(b);
  });
  abrirDlg($('dlgRotAtr'));
}
$('raFechar').onclick = () => $('dlgRotAtr').close();

outrasRegistrar('rot', () => { rt.tecFiltro = ''; rtCarregar(); });   // 8.15
