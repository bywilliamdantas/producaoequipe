/* ===== 5.9 / 7.0: Escala — calendário completo (supervisor, controlador e coordenador) =====
   8.12: o técnico abre "Minha escala": só a própria escala e só o mês atual (o servidor devolve só a linha dele e
   não aceita outro mês; aqui a tela some com troca de mês, exportação, equipe e painel do dia).
   Abre pelo menu lateral (computador) ou pelo menu ☰ (celular). Dados: acao=escalaCal (aba Escala + aba Técnicos).
   Duas visões: Grade (técnicos x dias do mês) e Calendário (mês com os totais de cada dia), e o painel do dia escolhido.
   7.0: abre na hora com a última escala guardada no aparelho e atualiza sozinha; botão Atualizar (relê a planilha);
   Pontos de atenção (7+ dias seguidos sem folga, dias com cobertura abaixo de 80% dos escalados, técnicos fora da aba Escala); linha
   "Trabalhando" no rodapé da grade; ficha do técnico (mês dele, sequência, próxima folga, fins de semana);
   ordenar; copiar / compartilhar o dia; exportar o mês (CSV); setas do teclado trocam o dia (PageUp/PageDown, o mês). */
const ESC_K = 'dp_esc';
const esc = Object.assign({ vis: '', tipo: '', busca: '', sup: '', ord: '', diasF: '' }, (() => { try { return JSON.parse(localStorage.getItem(ESC_K) || '{}'); } catch (_) { return {}; } })(),
  { mes: '', dados: null, dia: '', carregando: false, ultima: 0, pessoa: '', so: '', tipo: '', busca: '' });
const escSalvar = () => { try { localStorage.setItem(ESC_K, JSON.stringify({ vis: esc.vis, sup: esc.sup, ord: esc.ord, diasF: esc.diasF })); } catch (_) {} };
const ESC_TIPOS = [
  ['trab', 'Trabalho', 'T'], ['extra', 'Extra', 'EX'], ['folga', 'Folga', 'F'], ['dayoff', 'Day off', 'D.O.'],
  ['ferias', 'Férias', 'FÉR'], ['afast', 'Afastado', 'AF'], ['outro', 'Outros', '?'], ['vazio', 'Sem escala', '–']
];
const ESC_TN = Object.fromEntries(ESC_TIPOS.map(x => [x[0], x[1]]));
const ESC_KV = [['trab', 'Trabalhando', 'wrench', 'kv-verde'], ['extra', 'Extras', 'star', 'kv-ciano'], ['folga', 'Folga', 'home', 'kv-azul'], ['dayoff', 'Day off', 'clock', 'kv-laranja'], ['ferias', 'Férias / afastados', 'calcheck', 'kv-roxo']];
const ESC_SEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const ESC_SEQ = 7;                 // a partir de quantos dias seguidos de trabalho (sem folga) vira alerta
/* 8.19: cobertura do dia = trabalhando (T + extra) ÷ técnicos escalados da equipe (os que estão na aba Escala).
   Até 80% = Atenção · até 70% = Ruim · até 60% = Crítico · até 50% = Muito crítico (a aba Config pode mudar os limites).
   Fins de semana e feriados só entram se a Config pedir ("Cobertura fim de semana" = Sim). */
const ESC_NIV = [['muito', 'Muito crítico'], ['critico', 'Crítico'], ['ruim', 'Ruim'], ['atencao', 'Atenção']];
const ESC_NIVTX = Object.fromEntries(ESC_NIV);
const ESC_NIVPESO = { atencao: 1, ruim: 2, critico: 3, muito: 4 };
const escCobCfg = () => Object.assign({ atencao: 80, ruim: 70, critico: 60, muito: 50, fds: false }, (esc.dados && esc.dados.cob) || {});
const escNivel = pct => { const c = escCobCfg(); return pct <= c.muito ? 'muito' : pct <= c.critico ? 'critico' : pct <= c.ruim ? 'ruim' : pct <= c.atencao ? 'atencao' : ''; };
const escCobTx = x => x.cob.filter(c => c.nivel).map(c => (x.cob.length > 1 ? tc(c.sup || 'Sem equipe') + ': ' : '') + c.pct + '% (' + c.at + ' de ' + c.tot + ', ' + ESC_NIVTX[c.nivel] + ')').join(' · ');
const ESC_ORD = [['', 'Equipe e nome'], ['nome', 'Nome'], ['trab', 'Mais dias de trabalho'], ['folga', 'Mais folgas'], ['seq', 'Maior sequência sem folga']];
const escMesNome = m => { const [y, mo] = m.split('-').map(Number); return MESES[mo - 1] + ' de ' + y; };
const escDiaBR = iso => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '';
const escAtivo = t => t === 'trab' || t === 'extra';
const escGrupo = t => t === 'afast' ? 'ferias' : t;            // card "Férias / afastados"
const escDiaTx = x => ESC_SEM[x.sem] + ' ' + escDiaBR(x.iso);
// 8.1: filtro de dias · '' todos · 'util' segunda a sexta · 'fim' sábado e domingo
const ESC_DIAS = [['', 'Todos os dias'], ['util', 'Seg a sex'], ['fim', 'Fim de semana']];
const escDiaOk = x => !esc.diasF || (esc.diasF === 'fim' ? x.sem === 0 || x.sem === 6 : x.sem >= 1 && x.sem <= 5);
const escNT = p => esc.diasF === 'util' ? p.nTu : esc.diasF === 'fim' ? p.nTf : p.nT;   // dias de trabalho nos dias da tela
const escNF = p => esc.diasF === 'util' ? p.nFu : esc.diasF === 'fim' ? p.nFf : p.nF;   // folgas e day off nos dias da tela
// dia escolhido fora do filtro: vai para o 1º dia visível a partir de hoje (ou o 1º do mês)
function escAjustarDia() {
  const d = esc.dados; if (!d || !esc.diasF) return;
  const x = d.dias.find(y => y.iso === esc.dia); if (x && escDiaOk(x)) return;
  const v = d.dias.filter(escDiaOk); if (!v.length) return;
  esc.dia = (v.find(y => y.iso >= d.hoje) || v[0]).iso;
}
const escVeOutras = () => papel() === 'coordenador' || outrasOn('esc');       // 8.15: "Ver outras equipes" da própria Escala
const escKeyLocal = () => LC + lcUser() + ':esc:' + hash36(JSON.stringify([esc.sup || '', outrasSig('esc')]));

function abrirEscala(opener) {
  if (!state.cred) return;
  if (!esc.vis) esc.vis = window.matchMedia('(max-width: 700px)').matches ? 'cal' : 'grade';
  abrirPagina($('dlgEscala'));                         // 7.2: página, como as outras telas
  const sig = (state.cred && state.cred.login) + '|' + outrasSig('esc');   // outro usuário ou "Ver outras equipes" mudou: recarrega
  if (esc.sig !== sig) { esc.sig = sig; esc.dados = null; esc.dia = ''; esc.pessoa = ''; esc.so = ''; esc.ultima = 0; if (!escVeOutras()) esc.sup = ''; }
  if (!esc.dados) {                                     // 7.0: mostra na hora a última escala guardada e atualiza por trás
    try { const o = JSON.parse(localStorage.getItem(escKeyLocal()) || 'null'); if (o && o.d && o.d.ok && Array.isArray(o.d.pessoas)) { escAplicar(o.d); esc.ultima = 0; esc.guardadoEm = o.t; } } catch (_) {}
  }
  if (esc.dados) escDesenhar();
  if (!esc.dados) escCarregar('');
  else if (!esc.ultima || Date.now() - esc.ultima > 60000) escCarregar(esc.mes, true);   // 7.0: aberta de novo depois de 1 min: atualiza sozinha
}
// 7.0: o "Atualizar" de qualquer tela marca a escala para reler; se ela estiver aberta, atualiza já
function escInvalidar() {
  esc.ultima = 0;
  if ($('dlgEscala').open && esc.dados) escCarregar(esc.mes, true);
}
function escAplicar(j) {
  esc.dados = j; esc.mes = j.mes;
  esc.dia = j.dias.some(d => d.iso === esc.dia) ? esc.dia : j.dias.some(d => d.iso === j.hoje) ? j.hoje : (j.dias[0] ? j.dias[0].iso : '');
  // 8.20: escala da gestão vem à parte (não entra na cobertura nem nos totais dos técnicos)
  j.gestores = (j.gestores || []).map(g => Object.assign(g, { gestor: true, tipo: g.func, sup: '' }));
  if (esc.pessoa && !j.pessoas.concat(j.gestores).some(p => p.nome === esc.pessoa)) esc.pessoa = '';
  escAnalisar();
}
function escRefGirar(on) { const b = $('eRef'); if (!b) return; b.classList.toggle('girando', on); b.setAttribute('aria-busy', String(on)); b.setAttribute('aria-label', on ? 'Atualizando a escala' : 'Atualizar a escala'); }
// silencioso = atualiza por trás sem travar a tela (dados já na tela)
async function escCarregar(mes, silencioso) {
  if (esc.carregando) return;
  esc.carregando = true; escRefGirar(true);
  const box = $('eCorpo');
  if (!esc.dados) { box.innerHTML = ''; const sk = el('div', 'esc-load'); sk.innerHTML = '<i class="spin"></i>'; sk.appendChild(el('span', '', 'Carregando a escala...')); box.appendChild(sk); }
  else if (!silencioso) box.classList.add('esc-busy');
  try {
    await resolverUrl();
    const q = qAuth(new URLSearchParams({ acao: 'escalaCal' }));
    if (mes && !ehTec()) q.set('mes', mes);             // 8.12: técnico só o mês atual
    outrasQ(q, 'esc');                                    // 8.15: equipes escolhidas no botão da Escala
    if (esc.sup && escVeOutras()) q.set('sups', esc.sup);
    const j = await postar(q, 60000);
    if (tratarEspecial(j)) return;
    if (!j || !j.ok) throw new Error((j && j.error) || 'Não foi possível carregar a escala.');
    escAplicar(j); esc.ultima = Date.now(); esc.guardadoEm = 0; esc.erroSil = '';
    if (!mes || j.mes === (j.hoje || '').slice(0, 7)) lcGravar(escKeyLocal(), j, LC + lcUser() + ':esc:');   // guarda o mês atual para abrir na hora
    escDesenhar();
  } catch (e) {
    const msg = e && e.message === 'Ação desconhecida.' ? 'O Apps Script ainda não tem a Escala. Cole o Codigo.gs novo e publique uma nova versão da implantação.' : (e && e.message && e.message !== 'Failed to fetch' ? e.message : 'Sem conexão. Tente de novo.');
    if (silencioso && esc.dados) { esc.erroSil = msg; escDesenhar(); return; }   // falhou por trás: continua mostrando o que tem, com aviso
    box.innerHTML = ''; const v = el('div', 'esc-erro'); v.innerHTML = ic('alert'); v.appendChild(el('b', '', 'Não deu para abrir a escala')); v.appendChild(el('p', '', msg));
    const b = el('button', 'btn', 'Tentar de novo'); b.type = 'button'; b.onclick = () => escCarregar(esc.mes || mes); v.appendChild(b); box.appendChild(v);
  } finally { esc.carregando = false; box.classList.remove('esc-busy'); escRefGirar(false); }
}

/* ----- análise do mês: sequência sem folga, cobertura de cada dia, totais por técnico ----- */
function escAnalisar() {
  const d = esc.dados; if (!d) return;
  d.pessoas.concat(d.gestores || []).forEach(p => {
    let run = p.seqAnt || 0, ini = run ? -run : 0, max = 0, maxIni = 0, maxFim = -1, nT = 0, nF = 0, fds = 0, nTf = 0, nFf = 0;
    p.seq = [];                                         // p.seq[i] = dias seguidos de trabalho até o dia i (0 = não trabalha)
    d.dias.forEach((x, i) => {
      const t = p.t[i] || 'vazio';
      if (escAtivo(t)) { if (!run) ini = i; run++; nT++; if (x.sem === 0 || x.sem === 6) fds++; if (run > max) { max = run; maxIni = ini; maxFim = i; } }
      else run = 0;
      if (t === 'folga' || t === 'dayoff') { nF++; if (x.sem === 0 || x.sem === 6) nFf++; }
      if (escAtivo(t) && (x.sem === 0 || x.sem === 6)) nTf++;
      p.seq[i] = run;
    });
    Object.assign(p, { nT: nT, nF: nF, fds: fds, nTf: nTf, nFf: nFf, nTu: nT - nTf, nFu: nF - nFf, seqMax: max, seqIni: maxIni, seqFim: maxFim });
  });
  // 8.19: cobertura por equipe e por dia, em relação aos técnicos escalados (quem está na aba Escala)
  const cfg = escCobCfg(), eqs = {};
  d.pessoas.forEach(p => { if (!p.semEscala) (eqs[p.sup || ''] = eqs[p.sup || ''] || []).push(p); });
  d.dias.forEach((x, i) => {
    x.at = d.pessoas.reduce((s, p) => s + (escAtivo(p.t[i]) ? 1 : 0), 0);
    const conta = !(x.fim || x.feriado) || cfg.fds;
    x.cob = Object.keys(eqs).sort().map(sup => {
      const l = eqs[sup], at = l.reduce((s, p) => s + (escAtivo(p.t[i]) ? 1 : 0), 0), pct = Math.round(at / l.length * 100);
      return { sup: sup, at: at, tot: l.length, pct: pct, nivel: conta ? escNivel(pct) : '' };
    });
    x.baixa = x.cob.reduce((m, c) => (ESC_NIVPESO[c.nivel] || 0) > (ESC_NIVPESO[m] || 0) ? c.nivel : m, '');   // pior nível entre as equipes
  });
}
// 8.20: gestão depois da busca e do filtro de tipo do dia (os filtros de atenção são só dos técnicos)
function escGestores() {
  const d = esc.dados; if (!d || !d.gestores || !d.gestores.length || esc.so) return [];
  const b = semAcento(esc.busca).trim(), i = d.dias.findIndex(x => x.iso === esc.dia);
  const l = d.gestores.filter(p => (!b || semAcento(p.nome).includes(b) || semAcento(p.func || '').includes(b) || 'gestao'.includes(b)) && (!esc.tipo || (i >= 0 && escGrupo(p.t[i]) === esc.tipo)));
  if (esc.ord === 'nome') l.sort((x, y) => x.nome.localeCompare(y.nome));
  return l;
}
// pessoas depois da busca, do filtro de atenção e do card do dia (o filtro de tipo vale para o dia escolhido), na ordem escolhida
function escPessoas() {
  const d = esc.dados; if (!d) return [];
  const b = semAcento(esc.busca).trim(), i = d.dias.findIndex(x => x.iso === esc.dia);
  const l = d.pessoas.filter(p => (!b || semAcento(p.nome).includes(b) || semAcento(p.sup || '').includes(b)) && (!esc.tipo || (i >= 0 && escGrupo(p.t[i]) === esc.tipo))
    && (esc.so !== 'seq' || p.seqMax >= ESC_SEQ) && (esc.so !== 'semesc' || p.semEscala));
  const nome = (x, y) => x.nome.localeCompare(y.nome);
  if (esc.ord === 'nome') l.sort(nome);
  else if (esc.ord === 'trab') l.sort((x, y) => escNT(y) - escNT(x) || nome(x, y));
  else if (esc.ord === 'folga') l.sort((x, y) => escNF(y) - escNF(x) || nome(x, y));
  else if (esc.ord === 'seq') l.sort((x, y) => y.seqMax - x.seqMax || nome(x, y));
  return l;
}
function escContar(i, lista) {
  const c = { trab: 0, extra: 0, folga: 0, dayoff: 0, ferias: 0, afast: 0, outro: 0, vazio: 0 };
  (lista || esc.dados.pessoas).forEach(p => { c[p.t[i]] = (c[p.t[i]] || 0) + 1; });
  return c;
}
const escIrDia = iso => { esc.dia = iso; escDesenhar(); };
function escAbrirFicha(nome) {
  esc.pessoa = esc.pessoa === nome ? '' : nome; escCorpo();
  if (esc.pessoa) requestAnimationFrame(() => { const f = $('eFicha'); if (f) { f.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); const x = f.querySelector('.esc-fx'); if (x) x.focus({ preventScroll: true }); } });
}
// nome do técnico clicável (abre a ficha)
function escNome(p, extra) {
  const b = el('button', 'esc-nb esc-nbb'); b.type = 'button'; b.title = 'Ver a escala de ' + tc(p.nome) + ' no mês';
  b.appendChild(el('b', '', tc(p.nome))); b.appendChild(el('small', '', extra));
  b.onclick = () => escAbrirFicha(p.nome);
  return b;
}

function escDesenhar() {
  const d = esc.dados, box = $('eCorpo'); if (!d) return;
  const tec = ehTec();
  ['ePrev', 'eNext', 'eHoje', 'eExp'].forEach(id => { $(id).hidden = tec; });   // 8.12: técnico não troca de mês nem exporta
  $('eTit').textContent = tec ? 'Minha escala' : 'Escala';
  if (tec) { escDesenharTec(d, box); return; }
  escAjustarDia();
  const rolagem = box.scrollTop;
  box.innerHTML = '';
  const meses = d.meses || [], mi = meses.indexOf(esc.mes);
  $('eMes').textContent = escMesNome(esc.mes);
  $('ePrev').disabled = mi <= 0; $('eNext').disabled = mi < 0 || mi >= meses.length - 1;
  $('eHoje').disabled = esc.mes === d.hoje.slice(0, 7) && esc.dia === d.hoje;
  const eqs = Array.from(new Set(d.pessoas.map(p => p.sup).filter(Boolean)));
  const quando = esc.ultima ? ' · atualizada às ' + hhmm(esc.ultima) : esc.guardadoEm ? ' · guardada às ' + hhmm(esc.guardadoEm) : '';
  $('eSub').textContent = d.pessoas.length + (d.pessoas.length === 1 ? ' técnico' : ' técnicos') + ' · ' + (esc.sup ? 'Equipe ' + tc(esc.sup) : eqs.length === 1 ? 'Equipe ' + tc(eqs[0]) : eqs.length + ' equipes') + quando;
  if (esc.erroSil) { const a = el('div', 'banner info esc-aviso', 'Não deu para atualizar (' + esc.erroSil + '). Mostrando a escala ' + (esc.ultima ? 'de ' + hhmm(esc.ultima) : 'guardada') + '.'); const bt = el('button', '', 'Tentar de novo'); bt.type = 'button'; bt.onclick = () => escCarregar(esc.mes); a.appendChild(bt); box.appendChild(a); }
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

  escAtencao(box);

  // barra: busca, equipe, ordenar, visão, legenda
  const bar = el('div', 'esc-bar');
  const s = el('label', 'search esc-busca'); s.innerHTML = ic('search');
  const inp = el('input'); inp.type = 'search'; inp.placeholder = 'Pesquisar técnico ou equipe'; inp.value = esc.busca; inp.setAttribute('aria-label', 'Pesquisar técnico na escala'); inp.autocomplete = 'off';
  inp.oninput = () => { esc.busca = inp.value; escCorpo(); };
  s.appendChild(inp); bar.appendChild(s);
  const lista = d.supervisores || [];
  if (escVeOutras() && lista.length > 1) {
    const sel = el('select', 'bsel esc-eq'); sel.setAttribute('aria-label', 'Equipe');
    [['', 'Todas as equipes']].concat(lista.map(n => [n, 'Equipe ' + tc(n)])).forEach(([v, n]) => { const o = el('option', '', n); o.value = v; sel.appendChild(o); });
    sel.value = esc.sup; sel.onchange = () => { esc.sup = sel.value; escSalvar(); esc.dados = null; esc.pessoa = ''; escCarregar(esc.mes); };
    bar.appendChild(sel);
  }
  const so = el('select', 'bsel esc-ord'); so.setAttribute('aria-label', 'Ordenar técnicos'); so.title = 'Ordenar técnicos';
  ESC_ORD.forEach(([v, n]) => { const o = el('option', '', 'Ordenar: ' + n); o.value = v; so.appendChild(o); });
  so.value = esc.ord || ''; so.onchange = () => { esc.ord = so.value; escSalvar(); escCorpo(); };
  bar.appendChild(so);
  const tabs = el('div', 'tp-tabs esc-tabs'); tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Visão');
  [['grade', 'Grade', 'grid'], ['cal', 'Calendário', 'cal']].forEach(([k, n, i]) => {
    const b = el('button', esc.vis === k ? 'on' : ''); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(esc.vis === k));
    b.innerHTML = ic(i); b.appendChild(el('span', '', n));
    b.onclick = () => { esc.vis = k; escSalvar(); escDesenhar(); };
    tabs.appendChild(b);
  });
  bar.appendChild(tabs);
  // 8.1: filtro de dias (todos · seg a sex · fim de semana); vale para a grade e o calendário
  const dt = el('div', 'tp-tabs esc-tabs esc-dias'); dt.setAttribute('role', 'tablist'); dt.setAttribute('aria-label', 'Dias');
  ESC_DIAS.forEach(([k, n]) => {
    const b = el('button', esc.diasF === k ? 'on' : '', n); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(esc.diasF === k));
    b.onclick = () => { esc.diasF = k; escSalvar(); escDesenhar(); };
    dt.appendChild(b);
  });
  bar.appendChild(dt);
  box.appendChild(bar);
  const leg = el('div', 'esc-leg'); leg.setAttribute('aria-label', 'Legenda');
  ESC_TIPOS.filter(x => x[0] !== 'vazio').forEach(([k, n]) => { const x = el('span', 'esc-lg'); x.appendChild(el('i', 'esc-cor t-' + k)); x.appendChild(document.createTextNode(n)); leg.appendChild(x); });
  const fs = el('span', 'esc-lg'); fs.appendChild(el('i', 'esc-cor fim')); fs.appendChild(document.createTextNode('Fim de semana / feriado')); leg.appendChild(fs);
  const sq = el('span', 'esc-lg'); sq.appendChild(el('i', 'esc-cor seq')); sq.appendChild(document.createTextNode(ESC_SEQ + 'º dia seguido ou mais sem folga')); leg.appendChild(sq);
  ESC_NIV.slice().reverse().forEach(([k, n]) => { const c = escCobCfg()[k]; const cb = el('span', 'esc-lg'); cb.appendChild(el('i', 'esc-cor baixa nv-' + k)); cb.appendChild(document.createTextNode(n + ' (até ' + c + '%)')); leg.appendChild(cb); });
  box.appendChild(leg);

  const corpo = el('div', 'esc-area'); corpo.id = 'eArea'; box.appendChild(corpo);
  escCorpo();
  box.scrollTop = rolagem;
}
// 8.12: tela do técnico: hoje e amanhã, a ficha do mês (calendário, totais, próxima folga) e a legenda. Sem outros técnicos.
function escDesenharTec(d, box) {
  box.innerHTML = '';
  $('eMes').textContent = escMesNome(esc.mes);
  const quando = esc.ultima ? 'atualizada às ' + hhmm(esc.ultima) : esc.guardadoEm ? 'guardada às ' + hhmm(esc.guardadoEm) : '';
  $('eSub').textContent = ['Sua escala de ' + escMesNome(esc.mes).toLowerCase(), quando].filter(Boolean).join(' · ');
  if (esc.erroSil) { const a = el('div', 'banner info esc-aviso', 'Não deu para atualizar (' + esc.erroSil + '). Mostrando a escala ' + (esc.ultima ? 'de ' + hhmm(esc.ultima) : 'guardada') + '.'); const bt = el('button', '', 'Tentar de novo'); bt.type = 'button'; bt.onclick = () => escCarregar(''); a.appendChild(bt); box.appendChild(a); }
  const p = d.pessoas[0];
  if (!p) {
    const v = el('div', 'esc-erro'); v.innerHTML = ic('calcheck'); v.appendChild(el('b', '', 'Escala não encontrada'));
    v.appendChild(el('p', '', 'Seu nome não está na escala deste mês. Fale com o seu supervisor.')); box.appendChild(v); return;
  }
  esc.pessoa = p.nome;
  if (!d.dias.some(x => x.iso === esc.dia)) esc.dia = d.dias.some(x => x.iso === d.hoje) ? d.hoje : (d.dias[0] ? d.dias[0].iso : '');
  // hoje e amanhã (amanhã só se ainda for este mês)
  const hj = d.dias.findIndex(x => x.iso === d.hoje);
  const kv = el('section', 'kpis esc-kv esc-kvtec'); kv.setAttribute('aria-label', 'Hoje e amanhã');
  [[hj, 'Hoje'], [hj >= 0 && hj + 1 < d.dias.length ? hj + 1 : -1, 'Amanhã']].forEach(([i, n]) => {
    if (i < 0) return;
    const x = d.dias[i], t = p.t[i] || 'vazio', cod = p.c[i] || '';
    const b = el('button', 'kv ' + (t === 'trab' ? 'kv-verde' : t === 'extra' ? 'kv-ciano' : t === 'folga' ? 'kv-azul' : t === 'dayoff' ? 'kv-laranja' : 'kv-roxo') + (x.iso === esc.dia ? ' on' : '')); b.type = 'button';
    const h = el('span', 'kv-h'); h.innerHTML = '<span class="kv-ic">' + ic(escAtivo(t) ? 'wrench' : 'home') + '</span>'; h.appendChild(el('span', 'kv-tt', n)); b.appendChild(h);
    const nn = el('span', 'kv-n'); nn.appendChild(el('b', '', t === 'vazio' ? '–' : ESC_TN[t])); b.appendChild(nn);
    const tt = el('span', 'kv-t'); tt.appendChild(document.createTextNode(escDiaTx(x) + (cod && cod !== ESC_TN[t] ? ' · ' + cod : ''))); b.appendChild(tt);
    b.onclick = () => escIrDia(x.iso);
    kv.appendChild(b);
  });
  if (kv.children.length) box.appendChild(kv);
  const corpo = el('div', 'esc-area'); corpo.id = 'eArea'; box.appendChild(corpo);
  escFicha(corpo);
  const leg = el('div', 'esc-leg'); leg.setAttribute('aria-label', 'Legenda');
  ESC_TIPOS.filter(x => x[0] !== 'vazio').forEach(([k, n]) => { const x = el('span', 'esc-lg'); x.appendChild(el('i', 'esc-cor t-' + k)); x.appendChild(document.createTextNode(n)); leg.appendChild(x); });
  const fs = el('span', 'esc-lg'); fs.appendChild(el('i', 'esc-cor fim')); fs.appendChild(document.createTextNode('Fim de semana / feriado')); leg.appendChild(fs);
  box.appendChild(leg);
}
// Pontos de atenção do mês: sequência sem folga, dias com cobertura baixa, técnicos ativos fora da aba Escala
function escAtencao(box) {
  const d = esc.dados;
  const seq = d.pessoas.filter(p => p.seqMax >= ESC_SEQ), sem = d.pessoas.filter(p => p.semEscala);
  const baixas = d.dias.filter(x => x.baixa).sort((a, b) => ESC_NIVPESO[b.baixa] - ESC_NIVPESO[a.baixa] || (a.iso < b.iso ? -1 : 1));
  if (!seq.length && !sem.length && !baixas.length) {
    const ok = el('div', 'esc-at ok'); ok.innerHTML = ic('check'); ok.appendChild(el('span', '', 'Escala do mês sem pontos de atenção: ninguém com ' + ESC_SEQ + '+ dias seguidos sem folga, nenhum dia com cobertura abaixo de ' + escCobCfg().atencao + '% dos escalados.'));
    box.appendChild(ok); return;
  }
  const sec = el('section', 'esc-at'); sec.setAttribute('aria-label', 'Pontos de atenção da escala');
  const h = el('div', 'esc-ath'); h.innerHTML = ic('warn'); h.appendChild(el('b', '', 'Pontos de atenção')); sec.appendChild(h);
  const chips = el('div', 'esc-atc');
  const filtro = (k, n, txt, tit) => {
    const b = el('button', 'esc-chip ' + k + (esc.so === k ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(esc.so === k)); b.title = tit;
    b.appendChild(el('b', '', String(n))); b.appendChild(document.createTextNode(' ' + txt));
    b.onclick = () => { esc.so = esc.so === k ? '' : k; escDesenhar(); };
    chips.appendChild(b);
  };
  if (seq.length) filtro('seq', seq.length, seq.length === 1 ? 'técnico com ' + ESC_SEQ + '+ dias seguidos sem folga' : 'técnicos com ' + ESC_SEQ + '+ dias seguidos sem folga',
    (esc.so === 'seq' ? 'Mostrar todos' : 'Mostrar só eles') + ': ' + seq.map(p => tc(p.nome) + ' (' + p.seqMax + ')').join(', '));
  if (sem.length) filtro('semesc', sem.length, sem.length === 1 ? 'técnico ativo fora da aba Escala' : 'técnicos ativos fora da aba Escala',
    (esc.so === 'semesc' ? 'Mostrar todos' : 'Mostrar só eles') + ': ' + sem.map(p => tc(p.nome)).join(', '));
  // 8.19: resumo por nível e os dias mais graves primeiro
  const porNiv = {}; baixas.forEach(x => { porNiv[x.baixa] = (porNiv[x.baixa] || 0) + 1; });
  if (baixas.length) {
    const rs = el('div', 'esc-nivs'); rs.appendChild(el('span', '', 'Cobertura dos escalados:'));
    ESC_NIV.forEach(([k, n]) => { if (porNiv[k]) { const t = el('span', 'esc-niv nv-' + k); t.appendChild(el('b', '', String(porNiv[k]))); t.appendChild(document.createTextNode(' ' + n)); rs.appendChild(t); } });
    sec.appendChild(rs);
  }
  baixas.slice(0, 8).forEach(x => {
    const b = el('button', 'esc-chip baixa nv-' + x.baixa + (x.iso === esc.dia ? ' on' : '')); b.type = 'button';
    b.title = 'Ver o dia · ' + escCobTx(x);
    b.appendChild(el('b', '', escDiaTx(x)));
    const pior = x.cob.filter(c => c.nivel === x.baixa)[0];
    b.appendChild(document.createTextNode(' · ' + ESC_NIVTX[x.baixa] + ' · ' + pior.pct + '%' + (x.cob.length > 1 ? ' ' + tc(pior.sup || 'Sem equipe') : '')));
    b.onclick = () => escIrDia(x.iso);
    chips.appendChild(b);
  });
  if (baixas.length > 8) chips.appendChild(el('span', 'esc-mais', '+' + (baixas.length - 8) + ' dias com cobertura abaixo de ' + escCobCfg().atencao + '%'));
  sec.appendChild(chips); box.appendChild(sec);
}
function escCorpo() {
  if (ehTec()) { escDesenhar(); return; }               // 8.12: técnico tem só a ficha dele
  const box = $('eArea'); if (!box) return;
  box.innerHTML = '';
  if (esc.pessoa) escFicha(box);
  if (esc.vis === 'cal') escCalendario(box); else { escGrade(box); escGradeGestao(box); }
  escPainelDia(box);
}
// 8.20: grade da gestão logo abaixo da dos técnicos
function escGradeGestao(box) {
  const l = escGestores(); if (!l.length) return;
  const h = el('div', 'esc-gh'); h.innerHTML = ic('users');
  h.appendChild(el('b', '', 'Escala da gestão')); h.appendChild(el('span', '', l.length + (l.length === 1 ? ' pessoa' : ' pessoas') + ' · supervisores, coordenação, controladores e gestores · fora da cobertura dos técnicos'));
  box.appendChild(h);
  escGrade(box, l, true);
}
// grade: técnicos x dias (primeira coluna, cabeçalho e rodapé fixos)
function escGrade(box, lista, gestao) {
  const d = esc.dados, l = lista || escPessoas();
  const pn = el('section', 'tpanel esc-gp' + (gestao ? ' esc-gp-gestao' : '')); pn.setAttribute('aria-label', gestao ? 'Grade da escala da gestão' : 'Grade da escala');
  if (!l.length) { pn.appendChild(el('div', 'tp-vazio', esc.busca || esc.tipo || esc.so ? 'Ninguém com esse filtro.' : 'Nenhum técnico na escala deste mês.')); box.appendChild(pn); return; }
  const sc = el('div', 'esc-scroll'); sc.tabIndex = 0; sc.setAttribute('aria-label', 'Grade da escala (role para os lados)');
  const tb = el('table', 'esc-grade');
  const th = el('thead'), tr = el('tr');
  const c0 = el('th', 'esc-nm'); c0.scope = 'col'; c0.textContent = gestao ? 'Gestão' : 'Técnico'; tr.appendChild(c0);
  const clsDia = x => (x.fim || x.feriado ? ' fim' : '') + (x.iso === d.hoje ? ' hoje' : '') + (x.iso === esc.dia ? ' sel' : '');
  const vis = d.dias.map((x, i) => i).filter(i => escDiaOk(d.dias[i]));      // 8.1: só os dias do filtro
  vis.map(i => d.dias[i]).forEach(x => {
    const bx = gestao ? '' : x.baixa;
    const c = el('th', 'esc-dh' + clsDia(x) + (bx ? ' baixa nv-' + bx : '')); c.scope = 'col';
    const b = el('button', ''); b.type = 'button'; b.title = (x.feriado ? 'Feriado · ' : '') + escDiaTx(x) + (bx ? ' · cobertura ' + escCobTx(x) : '') + ' · ver o dia';
    b.appendChild(el('small', '', ESC_SEM[x.sem].slice(0, 3))); b.appendChild(el('b', '', String(+x.iso.slice(8, 10))));
    b.onclick = () => escIrDia(x.iso);
    c.appendChild(b); tr.appendChild(c);
  });
  const cT = el('th', 'esc-tot'); cT.scope = 'col'; cT.textContent = 'Trab.'; cT.title = 'Dias de trabalho (inclui extra) no mês' + (esc.diasF === 'fim' ? ', só sábados e domingos' : esc.diasF === 'util' ? ', só de segunda a sexta' : ''); tr.appendChild(cT);
  const cF = el('th', 'esc-tot'); cF.scope = 'col'; cF.textContent = 'Folgas'; cF.title = 'Folgas e day off no mês' + (esc.diasF === 'fim' ? ', só sábados e domingos' : esc.diasF === 'util' ? ', só de segunda a sexta' : ''); tr.appendChild(cF);
  const cS = el('th', 'esc-tot'); cS.scope = 'col'; cS.textContent = 'Seq.'; cS.title = 'Maior sequência de dias seguidos de trabalho (sem folga), contando o fim do mês anterior'; tr.appendChild(cS);
  th.appendChild(tr); tb.appendChild(th);
  const bd = el('tbody');
  const agrupar = !gestao && !esc.ord && new Set(l.map(p => p.sup)).size > 1;
  let g = null;
  l.forEach(p => {
    if (agrupar && p.sup !== g) { g = p.sup; const r = el('tr', 'esc-grp'); const c = el('th', ''); c.colSpan = vis.length + 4; c.scope = 'colgroup'; c.textContent = p.sup ? 'Equipe ' + tc(p.sup) : 'Sem equipe'; r.appendChild(c); bd.appendChild(r); }
    const r = el('tr', p.nome === esc.pessoa ? 'on' : '');
    const n = el('th', 'esc-nm'); n.scope = 'row';
    const av = el('span', 'tp-av', iniciais(p.nome)); av.style.setProperty('--h', tpHue(p.nome)); av.setAttribute('aria-hidden', 'true'); n.appendChild(av);
    n.appendChild(escNome(p, p.semEscala ? 'não está na aba Escala' : [p.tipo ? tc(p.tipo) : '', esc.ord || !agrupar ? (p.sup ? tc(p.sup) : '') : ''].filter(Boolean).join(' · ')));
    r.appendChild(n);
    vis.forEach(i => {
      const x = d.dias[i];
      const t = p.t[i] || 'vazio', cod = p.c[i] || '', sq = p.seq[i] >= ESC_SEQ;
      const c = el('td', 'esc-c' + clsDia(x));
      if (t !== 'vazio') { const s = el('span', 'esc-b t-' + t + (sq ? ' seq' : ''), cod.length > 5 ? cod.slice(0, 4) + '…' : cod); s.title = tc(p.nome) + ' · ' + escDiaTx(x) + ': ' + cod + ' (' + ESC_TN[t] + ')' + (sq ? ' · ' + p.seq[i] + 'º dia seguido sem folga' : ''); c.appendChild(s); }
      r.appendChild(c);
    });
    r.appendChild(el('td', 'esc-tot ok', String(escNT(p)))); r.appendChild(el('td', 'esc-tot', String(escNF(p))));
    const cs = el('td', 'esc-tot' + (p.seqMax >= ESC_SEQ ? ' mal' : ''), String(p.seqMax)); cs.title = p.seqMax ? 'Maior sequência: ' + p.seqMax + ' dias (' + escSeqTx(p) + ')' : 'Sem dias de trabalho no mês'; r.appendChild(cs);
    bd.appendChild(r);
  });
  tb.appendChild(bd);
  // rodapé: quantos trabalham em cada dia (da lista na tela) e o alerta de cobertura baixa
  const tf = el('tfoot'), fr = el('tr');
  const f0 = el('th', 'esc-nm'); f0.scope = 'row'; f0.appendChild(el('b', '', 'Trabalhando')); f0.appendChild(el('small', '', 'T + extra no dia')); fr.appendChild(f0);
  vis.forEach(i => {
    const x = d.dias[i];
    const n = l.reduce((s, p) => s + (escAtivo(p.t[i]) ? 1 : 0), 0);
    const bx = gestao ? '' : x.baixa;
    const c = el('td', 'esc-ft' + clsDia(x) + (bx ? ' baixa nv-' + bx : ''), String(n));
    c.title = escDiaTx(x) + ': ' + n + ' de ' + l.length + ' trabalhando' + (bx ? ' · cobertura ' + escCobTx(x) : '');
    fr.appendChild(c);
  });
  fr.appendChild(el('td', 'esc-ft', '')); fr.appendChild(el('td', 'esc-ft', '')); fr.appendChild(el('td', 'esc-ft', ''));
  tf.appendChild(fr); tb.appendChild(tf);
  sc.appendChild(tb); pn.appendChild(sc); box.appendChild(pn);
  // centraliza o dia escolhido na rolagem lateral
  requestAnimationFrame(() => { const s = sc.querySelector('th.sel'), n = sc.querySelector('thead .esc-nm'); if (s) sc.scrollLeft = Math.max(0, s.offsetLeft - (n ? n.offsetWidth : 0) - 2 * s.offsetWidth); });
}
const escSeqTx = p => {
  const d = esc.dados, a = p.seqIni < 0 ? 'mês anterior' : escDiaBR(d.dias[p.seqIni].iso), b = p.seqFim >= 0 ? escDiaBR(d.dias[p.seqFim].iso) : '';
  return (p.seqIni < 0 ? 'desde o ' : 'de ') + a + ' a ' + b;
};
// calendário: mês com os totais de cada dia
function escCalendario(box) {
  const d = esc.dados, l = escPessoas();
  const pn = el('section', 'tpanel esc-cal'); pn.setAttribute('aria-label', 'Calendário da escala');
  // 8.1: colunas conforme o filtro de dias (fim de semana: sábado e o domingo seguinte na mesma linha)
  const cols = esc.diasF === 'util' ? [1, 2, 3, 4, 5] : esc.diasF === 'fim' ? [6, 0] : [0, 1, 2, 3, 4, 5, 6];
  const g = el('div', 'esc-cg' + (esc.diasF ? ' n' + cols.length : ''));
  cols.forEach(i => g.appendChild(el('div', 'esc-cw' + (i === 0 || i === 6 ? ' fim' : ''), ESC_SEM[i])));
  let ult = -1;
  d.dias.forEach((x, i) => {
    if (!escDiaOk(x)) return;
    const pos = cols.indexOf(x.sem);
    if (ult < 0) { for (let k = 0; k < pos; k++) g.appendChild(el('div', 'esc-cd vazio')); }
    else if (pos <= ult) { for (let k = ult + 1; k < cols.length; k++) g.appendChild(el('div', 'esc-cd vazio')); for (let k = 0; k < pos; k++) g.appendChild(el('div', 'esc-cd vazio')); }
    else for (let k = ult + 1; k < pos; k++) g.appendChild(el('div', 'esc-cd vazio'));
    ult = pos;
    const c = escContar(i, l);
    const b = el('button', 'esc-cd' + (x.fim || x.feriado ? ' fim' : '') + (x.iso === d.hoje ? ' hoje' : '') + (x.iso === esc.dia ? ' sel' : '') + (x.baixa ? ' baixa nv-' + x.baixa : '')); b.type = 'button';
    const top = el('span', 'esc-cn'); top.appendChild(el('b', '', String(+x.iso.slice(8, 10))));
    if (x.baixa) { const w = el('i', 'esc-cw-al'); w.innerHTML = ic('warn'); w.title = 'Cobertura ' + ESC_NIVTX[x.baixa] + ': ' + escCobTx(x); top.appendChild(w); }
    if (x.feriado) top.appendChild(el('em', '', 'Feriado')); else if (x.iso === d.hoje) top.appendChild(el('em', '', 'Hoje'));
    b.appendChild(top);
    const ch = el('span', 'esc-cc');
    [['trab', c.trab], ['extra', c.extra], ['folga', c.folga + c.dayoff], ['ferias', c.ferias + c.afast]].forEach(([k, v]) => {
      if (!v) return; const s = el('span', 'esc-b t-' + k); s.appendChild(el('i', '', ({ trab: 'T', extra: 'EX', folga: 'F', ferias: 'FÉR' })[k])); s.appendChild(document.createTextNode(String(v))); ch.appendChild(s);
    });
    b.appendChild(ch);
    const tot = l.length, at = c.trab + c.extra;
    const bar = el('span', 'esc-cbar'); const fi = el('i'); fi.style.width = (tot ? Math.round(at / tot * 100) : 0) + '%'; bar.appendChild(fi); b.appendChild(bar);
    b.setAttribute('aria-label', escDiaTx(x) + (x.feriado ? ', feriado' : '') + ': ' + c.trab + ' trabalhando, ' + c.extra + ' extra, ' + (c.folga + c.dayoff) + ' folga ou day off, ' + (c.ferias + c.afast) + ' férias ou afastados' + (x.baixa ? ', cobertura ' + ESC_NIVTX[x.baixa] : ''));
    b.onclick = () => escIrDia(x.iso);
    g.appendChild(b);
  });
  pn.appendChild(g); box.appendChild(pn);
}
// ficha do técnico: o mês dele em calendário, totais, maior sequência sem folga, próxima folga e fins de semana trabalhados
function escFicha(box) {
  const d = esc.dados, p = d.pessoas.concat(d.gestores || []).find(x => x.nome === esc.pessoa); if (!p) { esc.pessoa = ''; return; }
  const pn = el('section', 'tpanel esc-ficha'); pn.id = 'eFicha'; pn.setAttribute('aria-label', 'Escala de ' + tc(p.nome));
  const h = el('div', 'tp-h');
  const av = el('span', 'tp-av', iniciais(p.nome)); av.style.setProperty('--h', tpHue(p.nome)); av.setAttribute('aria-hidden', 'true'); h.appendChild(av);
  const tt = el('div', 'tp-tt'); tt.appendChild(el('h2', '', tc(p.nome)));
  tt.appendChild(el('p', '', [p.gestor ? 'Gestão' : p.sup ? 'Equipe ' + tc(p.sup) : 'Sem equipe', p.tipo ? tc(p.tipo) : '', escMesNome(esc.mes)].filter(Boolean).join(' · '))); h.appendChild(tt);
  const acts = el('div', 'esc-dnav');
  const cp = el('button', 'esc-nav esc-cp'); cp.type = 'button'; cp.innerHTML = ic('copy'); cp.title = 'Copiar a escala do mês de ' + tc(p.nome); cp.setAttribute('aria-label', cp.title);
  cp.onclick = () => escCopiar(cp, escTextoPessoa(p), 'Escala de ' + tc(p.nome));
  const fx = el('button', 'esc-nav esc-fx'); fx.type = 'button'; fx.innerHTML = ic('close'); fx.title = 'Fechar a ficha'; fx.setAttribute('aria-label', 'Fechar a ficha');
  fx.onclick = () => { esc.pessoa = ''; escCorpo(); };
  acts.appendChild(cp); if (!ehTec()) acts.appendChild(fx); h.appendChild(acts); pn.appendChild(h);
  if (p.semEscala) pn.appendChild(el('div', 'banner info esc-aviso', ehTec() ? 'Seu nome não foi encontrado na escala deste mês. Fale com o seu supervisor.' : 'Este técnico está ativo na aba Técnicos, mas o nome não foi encontrado na aba Escala (confira a grafia do nome).'));

  // números do mês
  const hj = d.dias.findIndex(x => x.iso === d.hoje), de = hj >= 0 ? hj + 1 : 0;
  const prox = d.dias.findIndex((x, i) => i >= de && (p.t[i] === 'folga' || p.t[i] === 'dayoff'));
  const nums = el('div', 'esc-fnum');
  const num = (v, n, sub, cls) => { const c = el('div', 'esc-fn' + (cls ? ' ' + cls : '')); c.appendChild(el('b', '', String(v))); c.appendChild(el('span', '', n)); if (sub) c.appendChild(el('small', '', sub)); nums.appendChild(c); };
  num(p.nT, 'Dias de trabalho', 'inclui extra');
  num(p.nF, 'Folgas e day off', '');
  num(p.seqMax, 'Maior sequência', p.seqMax ? escSeqTx(p) : 'sem trabalho no mês', p.seqMax >= ESC_SEQ ? 'mal' : '');
  num(p.fds, 'Sáb. e dom. trabalhados', '');
  num(prox >= 0 ? escDiaBR(d.dias[prox].iso) : '--', 'Próxima folga', prox >= 0 ? ESC_SEM[d.dias[prox].sem].toLowerCase() + (hj >= 0 ? ' · em ' + (prox - hj) + (prox - hj === 1 ? ' dia' : ' dias') : '') : 'nenhuma neste mês');
  pn.appendChild(nums);
  // por tipo
  const pt = el('div', 'esc-fti');
  ESC_TIPOS.forEach(([k, n]) => { const v = p.t.filter(t => (t || 'vazio') === k).length; if (!v) return; const s = el('span', 'esc-lg'); s.appendChild(el('i', 'esc-cor t-' + k)); s.appendChild(document.createTextNode(n + ': ' + v)); pt.appendChild(s); });
  pn.appendChild(pt);
  // mês dele em calendário
  const g = el('div', 'esc-fcal');
  ESC_SEM.forEach((n, i) => g.appendChild(el('div', 'esc-cw' + (i === 0 || i === 6 ? ' fim' : ''), n.slice(0, 1))));
  if (d.dias[0]) for (let i = 0; i < d.dias[0].sem; i++) g.appendChild(el('div', 'esc-fd vazio'));
  d.dias.forEach((x, i) => {
    const t = p.t[i] || 'vazio', cod = p.c[i] || '', sq = p.seq[i] >= ESC_SEQ;
    const b = el('button', 'esc-fd t-' + t + (x.fim || x.feriado ? ' fim' : '') + (x.iso === d.hoje ? ' hoje' : '') + (x.iso === esc.dia ? ' sel' : '') + (sq ? ' seq' : '')); b.type = 'button';
    b.appendChild(el('small', '', String(+x.iso.slice(8, 10)))); b.appendChild(el('b', '', cod ? (cod.length > 5 ? cod.slice(0, 4) + '…' : cod) : '–'));
    b.title = escDiaTx(x) + ': ' + (cod || 'sem escala') + (t !== 'vazio' ? ' (' + ESC_TN[t] + ')' : '') + (sq ? ' · ' + p.seq[i] + 'º dia seguido sem folga' : '');
    b.onclick = () => escIrDia(x.iso);
    g.appendChild(b);
  });
  pn.appendChild(g);
  box.appendChild(pn);
}
// painel do dia: quem está em cada situação
function escPainelDia(box) {
  const d = esc.dados, i = d.dias.findIndex(x => x.iso === esc.dia); if (i < 0) return;
  const x = d.dias[i], l = escPessoas();
  const pn = el('section', 'tpanel esc-dia'); pn.setAttribute('aria-label', 'Escala do dia');
  const h = el('div', 'tp-h');
  h.innerHTML = '<span class="tp-ic" aria-hidden="true">' + ic('users') + '</span>';
  const tt = el('div', 'tp-tt'); tt.appendChild(el('h2', '', ESC_SEM[x.sem] + ', ' + escDiaBR(x.iso) + (x.iso === d.hoje ? ' · hoje' : '')));
  const at = l.reduce((s, p) => s + (escAtivo(p.t[i]) ? 1 : 0), 0);
  tt.appendChild(el('p', '', (x.feriado ? 'Feriado (muitas folgas na escala)' : x.fim ? 'Fim de semana' : 'Dia útil') + ' · ' + at + ' de ' + l.length + ' trabalhando' + (l.length ? ' (' + Math.round(at / l.length * 100) + '%)' : ''))); h.appendChild(tt);
  const nv = el('div', 'esc-dnav');
  const cp = el('button', 'esc-nav esc-cp'); cp.type = 'button'; cp.innerHTML = ic('copy'); cp.title = 'Copiar a escala do dia'; cp.setAttribute('aria-label', cp.title);
  cp.onclick = () => escCopiar(cp, escTextoDia(i, l), 'Escala ' + escDiaTx(x));
  const sh = el('button', 'esc-nav esc-cp'); sh.type = 'button'; sh.innerHTML = ic('send'); sh.title = navigator.share ? 'Compartilhar a escala do dia (WhatsApp, e-mail...)' : 'Enviar a escala do dia pelo WhatsApp'; sh.setAttribute('aria-label', sh.title);
  sh.onclick = async () => { const t = escTextoDia(i, l); if (navigator.share) { try { await navigator.share({ title: 'Escala ' + escDiaTx(x), text: t }); } catch (_) {} } else abrirLink('https://wa.me/?text=' + encodeURIComponent(t.slice(0, WA_MAX))); };
  const pv = el('button', 'esc-nav esc-prev'); pv.type = 'button'; pv.innerHTML = ic('chev'); pv.setAttribute('aria-label', 'Dia anterior'); pv.title = 'Dia anterior (seta ←)'; pv.disabled = i === 0; pv.onclick = () => escIrDia(d.dias[i - 1].iso);
  const nx = el('button', 'esc-nav'); nx.type = 'button'; nx.innerHTML = ic('chev'); nx.setAttribute('aria-label', 'Próximo dia'); nx.title = 'Próximo dia (seta →)'; nx.disabled = i === d.dias.length - 1; nx.onclick = () => escIrDia(d.dias[i + 1].iso);
  nv.appendChild(cp); nv.appendChild(sh); nv.appendChild(pv); nv.appendChild(nx); h.appendChild(nv);
  pn.appendChild(h);
  if (x.baixa) pn.appendChild(el('div', 'banner esc-aviso baixa nv-' + x.baixa, 'Cobertura ' + ESC_NIVTX[x.baixa] + ' — ' + escCobTx(x) + ' dos técnicos escalados trabalhando.'));
  const cols = el('div', 'esc-cols');
  ESC_TIPOS.forEach(([k, n]) => {
    const ps = l.filter(p => (p.t[i] || 'vazio') === k); if (!ps.length) return;
    const c = el('div', 'esc-col');
    const hh = el('div', 'esc-colh'); hh.appendChild(el('i', 'esc-cor t-' + k)); hh.appendChild(el('b', '', n)); hh.appendChild(el('span', '', String(ps.length))); c.appendChild(hh);
    ps.forEach(p => {
      const sq = p.seq[i] >= ESC_SEQ;
      const it = el('div', 'esc-pi' + (p.nome === esc.pessoa ? ' on' : ''));
      const av = el('span', 'tp-av', iniciais(p.nome)); av.style.setProperty('--h', tpHue(p.nome)); av.setAttribute('aria-hidden', 'true'); it.appendChild(av);
      it.appendChild(escNome(p, (p.c[i] || 'sem código') + (p.sup ? ' · ' + tc(p.sup) : '')));
      if (sq) { const w = el('span', 'esc-sq', p.seq[i] + 'º dia'); w.title = p.seq[i] + 'º dia seguido de trabalho sem folga'; it.appendChild(w); }
      c.appendChild(it);
    });
    cols.appendChild(c);
  });
  if (!cols.children.length) cols.appendChild(el('div', 'tp-vazio', 'Ninguém com esse filtro neste dia.'));
  pn.appendChild(cols);
  // 8.20: gestão do dia
  const lg = escGestores();
  if (lg.length) {
    const ag = lg.reduce((s2, p) => s2 + (escAtivo(p.t[i]) ? 1 : 0), 0);
    const gh = el('div', 'esc-gh esc-gh-dia'); gh.innerHTML = ic('users'); gh.appendChild(el('b', '', 'Gestão no dia')); gh.appendChild(el('span', '', ag + ' de ' + lg.length + ' trabalhando')); pn.appendChild(gh);
    const cg = el('div', 'esc-cols');
    ESC_TIPOS.forEach(([k, n]) => {
      const ps = lg.filter(p => (p.t[i] || 'vazio') === k); if (!ps.length) return;
      const c = el('div', 'esc-col');
      const hh = el('div', 'esc-colh'); hh.appendChild(el('i', 'esc-cor t-' + k)); hh.appendChild(el('b', '', n)); hh.appendChild(el('span', '', String(ps.length))); c.appendChild(hh);
      ps.forEach(p => {
        const it = el('div', 'esc-pi' + (p.nome === esc.pessoa ? ' on' : ''));
        const av = el('span', 'tp-av', iniciais(p.nome)); av.style.setProperty('--h', tpHue(p.nome)); av.setAttribute('aria-hidden', 'true'); it.appendChild(av);
        it.appendChild(escNome(p, (p.c[i] || 'sem código') + ' · ' + p.func));
        c.appendChild(it);
      });
      cg.appendChild(c);
    });
    pn.appendChild(cg);
  }
  box.appendChild(pn);
}

/* ----- textos para copiar / compartilhar e exportação ----- */
function escTextoDia(i, l) {
  const d = esc.dados, x = d.dias[i], eq = esc.sup ? 'Equipe ' + tc(esc.sup) : '';
  const L = ['*Escala · ' + ESC_SEM[x.sem] + ' ' + escDiaBR(x.iso) + '/' + x.iso.slice(0, 4) + '*' + (eq ? ' (' + eq + ')' : '') + (x.feriado ? ' · feriado' : '')];
  ESC_TIPOS.forEach(([k, n]) => {
    const ps = l.filter(p => (p.t[i] || 'vazio') === k); if (!ps.length) return;
    L.push('', '*' + n + ' (' + ps.length + ')*');
    ps.forEach(p => L.push('• ' + tc(p.nome) + (p.c[i] && k !== 'vazio' ? ' (' + p.c[i] + ')' : '')));
  });
  // 8.20: gestão do dia no fim do texto
  const lg = escGestores();
  if (lg.length) {
    L.push('', '*Gestão*');
    lg.forEach(p => L.push('• ' + tc(p.nome) + ' (' + p.func + '): ' + (p.c[i] || '–') + (p.t[i] && p.t[i] !== 'vazio' ? ' · ' + ESC_TN[p.t[i]] : '')));
  }
  return L.join('\n');
}
function escTextoPessoa(p) {
  const d = esc.dados, L = ['*Escala de ' + tc(p.nome) + ' · ' + escMesNome(esc.mes) + '*', ''];
  d.dias.forEach((x, i) => L.push(escDiaTx(x) + ': ' + (p.c[i] || '–') + (p.t[i] && p.t[i] !== 'vazio' ? ' (' + ESC_TN[p.t[i]] + ')' : '')));
  L.push('', 'Trabalho: ' + p.nT + ' · Folgas: ' + p.nF + ' · Maior sequência: ' + p.seqMax + ' dias');
  return L.join('\n');
}
async function escCopiar(b, texto) {
  const ok = await copiarTexto(texto);
  b.classList.toggle('feito', ok); b.innerHTML = ic(ok ? 'check' : 'alert');
  setTimeout(() => { b.classList.remove('feito'); b.innerHTML = ic('copy'); }, 1800);
}
function escExportar() {
  const d = esc.dados; if (!d) return;
  const l = escPessoas(), q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const L = [['Técnico', 'Equipe', 'Tipo'].concat(d.dias.map(x => escDiaTx(x)), ['Trabalho', 'Folgas', 'Maior sequência']).map(q).join(';')];
  l.forEach(p => L.push([tc(p.nome), p.sup ? tc(p.sup) : '', p.tipo ? tc(p.tipo) : ''].concat(d.dias.map((x, i) => p.c[i] || ''), [p.nT, p.nF, p.seqMax]).map(q).join(';')));
  L.push(['Trabalhando no dia', '', ''].concat(d.dias.map((x, i) => l.reduce((s, p) => s + (escAtivo(p.t[i]) ? 1 : 0), 0)), ['', '', '']).map(q).join(';'));
  // 8.20: gestão no fim da planilha
  escGestores().forEach(p => L.push([tc(p.nome), 'Gestão', p.func].concat(d.dias.map((x, i) => p.c[i] || ''), [p.nT, p.nF, p.seqMax]).map(q).join(';')));
  const blob = new Blob(['﻿' + L.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = 'escala-' + esc.mes + (esc.sup ? '-' + nk(esc.sup).replace(/[^a-z0-9]+/g, '-') : '') + '.csv';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

$('ePrev').onclick = () => { const m = esc.dados.meses, i = m.indexOf(esc.mes); if (i > 0) escCarregar(m[i - 1]); };
$('eNext').onclick = () => { const m = esc.dados.meses, i = m.indexOf(esc.mes); if (i >= 0 && i < m.length - 1) escCarregar(m[i + 1]); };
$('eHoje').onclick = () => { const h = esc.dados && esc.dados.hoje; if (!h) return; esc.dia = h; if (esc.mes !== h.slice(0, 7)) escCarregar(h.slice(0, 7)); else escDesenhar(); };
$('eRef').onclick = () => { pedirFresco(); escCarregar(esc.mes, !!esc.dados); };       // 7.0: relê a planilha (técnicos ativos e a aba Escala)
$('eExp').onclick = escExportar;
$('eFechar').onclick = () => $('dlgEscala').close();
$('dlgEscala').addEventListener('close', () => { if (typeof sideAtualizar === 'function') sideAtualizar(); });
// 7.0: teclado: ← / → trocam o dia; PageUp / PageDown trocam o mês (fora dos campos de texto e listas)
document.addEventListener('keydown', e => {
  const d = esc.dados; if (!d || !$('dlgEscala').open || esc.carregando || e.altKey || e.ctrlKey || e.metaKey) return;
  const dl = e.target && e.target.closest ? e.target.closest('dialog') : null; if (dl && dl.id !== 'dlgEscala') return;   // outro diálogo por cima
  const tg = e.target && e.target.tagName; if (tg === 'INPUT' || tg === 'SELECT' || tg === 'TEXTAREA') return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    if (e.target && e.target.closest && e.target.closest('.esc-scroll, .tp-tabs')) return;   // na grade a seta rola para os lados
    const i = d.dias.findIndex(x => x.iso === esc.dia), j = i + (e.key === 'ArrowLeft' ? -1 : 1);
    if (i >= 0 && j >= 0 && j < d.dias.length) { e.preventDefault(); escIrDia(d.dias[j].iso); }
  } else if (ehTec()) { return; }
  else if (e.key === 'PageUp' && !$('ePrev').disabled) { e.preventDefault(); $('ePrev').click(); }
  else if (e.key === 'PageDown' && !$('eNext').disabled) { e.preventDefault(); $('eNext').click(); }
});
document.querySelectorAll('.escalabtn').forEach(b => b.addEventListener('click', () => abrirEscala(b)));

outrasRegistrar('esc', () => { if (!escVeOutras()) esc.sup = ''; if ($('dlgEscala').open) abrirEscala(); });   // 8.15
