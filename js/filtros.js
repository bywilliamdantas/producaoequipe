/* ----- exportar (Etapa 14): CSV para Excel em português (; + UTF-8 com BOM + vírgula decimal) e impressão ----- */
function csvCel(v) {
  if (typeof v === 'number') return String(Math.round(v * 100) / 100).replace('.', ',');
  let s = String(v == null ? '' : v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;                      // evita que o Excel trate texto como fórmula
  return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function csvTexto(cab, linhas) { return [cab].concat(linhas).map(l => l.map(csvCel).join(';')).join('\r\n') + '\r\n'; }
function dataHoje() { const p = {}; new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).forEach(x => p[x.type] = x.value); return p.year + '-' + p.month + '-' + p.day; }
function baixarCSV(nome, texto) {
  const blob = new Blob(['\ufeff' + texto], { type: 'text/csv;charset=utf-8' });
  const u = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}
const PLAY_CSV = { play: 'Em execução', parado: 'Agendado, ainda não iniciou', fim: 'Agenda concluída', vazio: 'Nada agendado', na: 'Base de abertos indisponível' };
// linhas da tabela como estão na tela (busca, filtros e ordem)
function csvProducao() {
  const cab = ['Técnico', 'Supervisor', 'Reab. Inst.', 'Reab. Pend.', 'Instalação', 'Pendência', 'Concluídos', 'Play', 'Meta do período', 'Gap'];
  const l = listaVisivel().map(t => [tc(t.nome), t.supervisor ? tc(t.supervisor) : '', t.reabInst, t.reabPend, t.inst, t.pend, t.concl, PLAY_CSV[t.play] || '',
    t.metaPer !== undefined ? Number(t.metaPer) || 0 : '', t.metaPer !== undefined ? Number(t.gap) || 0 : '']);
  return csvTexto(cab, l);
}
$('mCsv').onclick = () => baixarCSV('producao-' + dataHoje() + '.csv', csvProducao());
const imprimirTela = () => setTimeout(() => window.print(), 250);
$('mPrint').onclick = imprimirTela; $('bmPrint').onclick = imprimirTela;
$('bmCsv').onclick = () => $('bCsv').click();

/* ----- limpar busca e filtros (estado vazio) ----- */
function limparBuscaFiltros() {
  state.busca = ''; $('busca').value = ''; state.q = 'todos';
  state.sups = []; if (!ehTec()) store.set(supKey(), []);     // vazio = todas as equipes
  render();
}

/* ----- busca ----- */
$('busca').addEventListener('input', e => { state.busca = e.target.value; render(); });

/* ----- Produção mensal (calendário: dias, meses ou ano inteiro) ----- */
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const pad2 = n => String(n).padStart(2, '0');
const isoD = (y, m, d) => y + '-' + pad2(m + 1) + '-' + pad2(d);      // m = 0..11
const mesKey = (y, m) => y + '-' + pad2(m + 1);
const _hj = new Date(), HY = _hj.getFullYear(), HM = _hj.getMonth(), HD = _hj.getDate();
const diasNoMes = (y, m) => new Date(y, m + 1, 0).getDate();
const futuroMes = (y, m) => y * 12 + m > HY * 12 + HM;
const cal = { aberto: false, tab: 'dias', y: HY, m: HM, dias: new Set(), meses: new Set() };

function diasDoMes(y, m) {                       // dias do mês até hoje (não existe produção no futuro)
  const n = (y === HY && m === HM) ? HD : diasNoMes(y, m), r = [];
  for (let d = 1; d <= n; d++) r.push(isoD(y, m, d));
  return r;
}
const mesesDoAno = y => { const r = []; for (let m = 0; m < 12; m++) if (!futuroMes(y, m)) r.push(m); return r; };
const diaSel = (y, m, d) => cal.dias.has(isoD(y, m, d)) || cal.meses.has(mesKey(y, m));

function toggleDia(y, m, d) {
  const k = mesKey(y, m);
  if (cal.meses.has(k)) { cal.meses.delete(k); diasDoMes(y, m).forEach(i => cal.dias.add(i)); }   // abre o mês em dias para tirar só um
  const i = isoD(y, m, d);
  if (cal.dias.has(i)) cal.dias.delete(i); else cal.dias.add(i);
}
function setMes(y, m, on) {
  const k = mesKey(y, m);
  if (on) { cal.meses.add(k); diasDoMes(y, m).forEach(i => cal.dias.delete(i)); } else cal.meses.delete(k);
}
function toggleMes(y, m) { setMes(y, m, !cal.meses.has(mesKey(y, m))); }
function toggleAno(y) {
  const ms = mesesDoAno(y), todos = ms.every(m => cal.meses.has(mesKey(y, m)));
  ms.forEach(m => setMes(y, m, !todos));
}
const calVazio = () => !cal.dias.size && !cal.meses.size;
function calSerial() { return { dias: Array.from(cal.dias).sort(), meses: Array.from(cal.meses).sort() }; }

function calResumo() {
  const c = calSerial();
  const avulsos = c.dias.filter(i => !c.meses.includes(i.slice(0, 7))).length;
  const nm = c.meses.length, partes = [];
  if (nm === 1) { const [y, m] = c.meses[0].split('-'); partes.push(MESES[+m - 1] + ' de ' + y); }
  else if (nm > 1) {
    const anos = Array.from(new Set(c.meses.map(k => k.slice(0, 4))));
    partes.push(anos.length === 1 && nm === mesesDoAno(+anos[0]).length ? 'Ano ' + anos[0] : nm + ' meses');
  }
  if (avulsos) partes.push(avulsos + (avulsos === 1 ? ' dia' : ' dias'));
  return partes.length ? partes.join(' + ') : 'Nenhuma seleção';
}

function calAtualiza() {
  $('fPeriodo').value = calVazio() ? 'mes' : 'cal';     // sem nada marcado volta ao mês atual
  if ($('dlgFiltro').open) fSync(); else calDesenhar();
}
function calDesenhar() {
  $('calRes').textContent = $('fPeriodo').value === 'mes' && calVazio() ? MESES[HM] + ' de ' + HY + ' (até hoje)' : calResumo();
  $('calToggle').textContent = cal.aberto ? 'Pronto' : 'Trocar mês';
  $('calToggle').setAttribute('aria-expanded', String(cal.aberto));
  const box = $('calBody'); box.hidden = !cal.aberto; box.innerHTML = '';
  if (!cal.aberto) return;
  const btn = (cls, txt, fn) => { const b = el('button', cls, txt); b.type = 'button'; b.onclick = fn; return b; };

  const tabs = el('div', 'cal-tabs');
  [['dias', 'Dias'], ['meses', 'Meses / Ano']].forEach(([k, t]) => tabs.appendChild(btn('cal-tab' + (cal.tab === k ? ' on' : ''), t, () => { cal.tab = k; calDesenhar(); })));
  box.appendChild(tabs);

  const dias = cal.tab === 'dias';
  const nav = el('div', 'cal-nav');
  const prev = btn('cal-n', '‹', () => { if (dias) { cal.m--; if (cal.m < 0) { cal.m = 11; cal.y--; } } else cal.y--; calDesenhar(); });
  const next = btn('cal-n', '›', () => { if (dias) { cal.m++; if (cal.m > 11) { cal.m = 0; cal.y++; } } else cal.y++; calDesenhar(); });
  prev.setAttribute('aria-label', 'Anterior'); next.setAttribute('aria-label', 'Próximo');
  next.disabled = dias ? cal.y * 12 + cal.m >= HY * 12 + HM : cal.y >= HY;
  nav.appendChild(prev); nav.appendChild(el('b', '', dias ? MESES[cal.m] + ' ' + cal.y : String(cal.y))); nav.appendChild(next);
  box.appendChild(nav);

  if (dias) {
    const g = el('div', 'cal-grid');
    ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].forEach(s => g.appendChild(el('span', 'cal-w', s)));
    const ini = new Date(cal.y, cal.m, 1).getDay();
    for (let i = 0; i < ini; i++) g.appendChild(el('span', 'cal-v'));
    for (let d = 1; d <= diasNoMes(cal.y, cal.m); d++) {
      const fut = futuroMes(cal.y, cal.m) || (cal.y === HY && cal.m === HM && d > HD);
      const b = btn('cal-d' + (diaSel(cal.y, cal.m, d) ? ' on' : '') + (cal.y === HY && cal.m === HM && d === HD ? ' hj' : ''), String(d), () => { toggleDia(cal.y, cal.m, d); calAtualiza(); });
      b.disabled = fut; g.appendChild(b);
    }
    box.appendChild(g);
  } else {
    const g = el('div', 'cal-meses');
    for (let m = 0; m < 12; m++) {
      const b = btn('cal-m' + (cal.meses.has(mesKey(cal.y, m)) ? ' on' : ''), MESES[m].slice(0, 3), () => { toggleMes(cal.y, m); calAtualiza(); });
      b.title = MESES[m]; b.disabled = futuroMes(cal.y, m); g.appendChild(b);
    }
    box.appendChild(g);
  }

  const ac = el('div', 'cal-ac');
  ac.appendChild(btn('cal-q', dias ? 'Mês inteiro' : 'Ano inteiro', () => { if (dias) toggleMes(cal.y, cal.m); else toggleAno(cal.y); calAtualiza(); }));
  ac.appendChild(btn('cal-q', 'Limpar seleção', () => { cal.dias.clear(); cal.meses.clear(); calAtualiza(); }));
  box.appendChild(ac);
  box.appendChild(el('p', 'cal-dica', dias ? 'Toque nos dias para marcar vários. Navegue pelos meses para juntar dias de meses diferentes.' : 'Toque nos meses para marcar vários. Use as setas para trocar de ano.'));
}
$('calToggle').onclick = () => { cal.aberto = !cal.aberto; if (cal.aberto && $('fPeriodo').value === 'mes') { cal.y = HY; } calDesenhar(); };

/* ----- seleção múltipla de equipes (vazio = todas) ----- */
function mselDesenhar(box, lista, sel) {
  box.innerHTML = '';
  const opt = (txt, on, fn, cls) => {
    const b = el('button', 'mopt' + (on ? ' on' : '') + (cls ? ' ' + cls : '')); b.type = 'button';
    b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', String(on));
    const bx = el('span', 'mbox'); bx.innerHTML = ic('tick'); b.appendChild(bx);
    b.appendChild(el('span', '', txt));
    b.onclick = () => { fn(); mselDesenhar(box, lista, sel); };
    return b;
  };
  box.appendChild(opt('Todos', !sel.size, () => sel.clear(), 'todos'));
  lista.forEach(n => {
    const k = nk(n);
    box.appendChild(opt(tc(n), sel.has(k), () => {
      if (sel.has(k)) sel.delete(k); else sel.add(k);
      if (sel.size >= lista.length) sel.clear();
    }));
  });
}
let fSupSel = new Set(), bfSel = new Set();
const listaSups = () => ((state.dados && state.dados.supervisores) || []).slice().sort((a, b) => a.localeCompare(b, 'pt-BR'));

/* ----- filtros (4.5: seções numeradas, só o que vale para quem está logado) ----- */
const ORD_LBL = { sup: 'Supervisor A–Z', concl: 'Mais concluídos', nome: 'Técnico A–Z', atencao: 'Atenção primeiro', reab: 'Mais reaberturas',
  reabInst: 'Reab. Instalação', reabPend: 'Reab. Pendência', inst: 'Instalações', pend: 'Pendências', play: 'Play' };
const PER_LBL = { ontem: 'Ontem', ultimo: 'Último dia com dados', tudo: 'Todo o período', '7d': 'Últimos 7 dias' };
const dataBR = iso => iso ? iso.split('-').reverse().join('/') : '';
const isoOntem = () => { const d = new Date(); d.setDate(d.getDate() - 1); return isoD(d.getFullYear(), d.getMonth(), d.getDate()); };
const escDatas = () => (state.dados && Array.isArray(state.dados.escalaDatas)) ? state.dados.escalaDatas : [];
// opções de ordenação conforme o perfil (técnico não ordena: vê só a própria linha)
function ordOpcoes() {
  if (ehTec()) return [];
  const coord = papel() === 'coordenador';
  return [
    ['sup', coord ? 'Supervisor (A–Z)' : 'Minha equipe', coord ? 'Agrupa por supervisor, mais concluídos primeiro' : 'Agrupa a equipe com o resumo, mais concluídos primeiro'],
    ['concl', 'Mais concluídos', coord ? 'Ranking geral da equipe' : 'Ranking da equipe, sem agrupar'],
    ['nome', 'Técnico (A–Z)', 'Ordem alfabética pelo nome']
  ];
}
// qual botão do Período está marcado: hoje, mes, dia ou '' (período antigo de visão salva: 7 dias, todo o período...)
let fModo = '';
function fPerModo() { return fModo; }
function fPerModoCalc() {
  const p = $('fPeriodo').value;
  if (p === 'hoje') return 'hoje';
  if (p === 'mes' || (p === 'cal' && (cal.meses.size || cal.dias.size > 1))) return 'mes';
  if (p === 'ontem' || p === 'cal' || (p === 'custom' && $('fIni').value && $('fIni').value === $('fFim').value)) return 'dia';
  return '';
}
function fPerTexto() {
  const p = $('fPeriodo').value;
  if (p === 'hoje') return 'Hoje';
  if (p === 'mes') return MESES[HM] + ' de ' + HY;
  if (p === 'cal') return calVazio() ? 'Nenhuma seleção' : calResumo();
  if (p === 'custom') return $('fIni').value === $('fFim').value ? dataBR($('fIni').value) : dataBR($('fIni').value) + ' a ' + dataBR($('fFim').value);
  return PER_LBL[p] || p;
}
function fSeg(box, attr, val) {
  box.querySelectorAll('button').forEach(b => { const on = b.dataset[attr] === val; b.setAttribute('aria-checked', String(on)); b.tabIndex = on || (!val && b === box.firstElementChild) ? 0 : -1; });
}
function fSync() {
  const tec = ehTec(), coord = veOutras(), ld = escDatas();
  const esc = $('fEsc').value, emEsc = !!esc;
  // 1. Período
  const m = fPerModo(); fSeg($('fPerSeg'), 'p', emEsc ? '' : m);   // na escala nenhum período fica marcado
  $('fsPer').classList.toggle('fdim', emEsc);
  $('fPerHoje').hidden = m !== 'hoje' || emEsc;
  $('fCal').hidden = m !== 'mes' || emEsc;
  $('fDiaWrap').hidden = m !== 'dia' || emEsc;
  if (m === 'dia') { const p = $('fPeriodo').value; $('fDia').value = p === 'ontem' ? isoOntem() : p === 'cal' ? (cal.dias.values().next().value || '') : $('fIni').value; }
  const outro = $('fPerOutro');
  outro.hidden = !(emEsc || !m);
  outro.textContent = emEsc ? 'O dia vem da escala escolhida em Técnicos. Toque num período para voltar a todos os técnicos.' : !m ? 'Período atual: ' + fPerTexto() + '. Toque numa opção para trocar.' : '';
  if (m === 'mes') calDesenhar();
  // 2. Equipes (só coordenador)
  $('fSupWrap').hidden = !coord;
  // 3. Técnicos: escala / extra (só se houver datas de escala e não for técnico)
  $('fEscWrap').hidden = tec || !ld.length;
  fSeg($('fEscSeg'), 'e', emEsc ? 'esc' : 'todos');
  $('fEscDia').hidden = !emEsc || ld.length < 2;
  const x = ld.find(d => d.iso === esc);
  $('fEscHelp').textContent = emEsc && x
    ? 'Mostra só quem está de escala ou extra em ' + rotEsc(x.iso) + ' (' + (x.escala ? x.nEscala + ' escala · ' : '') + x.nExtra + ' extra) e leva a produção para esse dia.'
    : 'Mostra toda a equipe no período escolhido.';
  // 4. Ordenar por
  const ops = ordOpcoes(), o = $('fOrd').value, lista = $('fOrdLista');
  $('fOrdWrap').hidden = !ops.length;
  const todas = ops.some(op => op[0] === o) || !ORD_LBL[o] ? ops : ops.concat([[o, ORD_LBL[o], 'Escolhida pelo cabeçalho da tabela']]);
  lista.innerHTML = '';
  todas.forEach(([v, t, d]) => {
    const b = el('button', 'fradio'); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.o = v;
    const on = v === o; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1;
    const tx = el('span', 'fradio-t'); tx.appendChild(el('b', '', t)); tx.appendChild(el('small', '', d));
    b.appendChild(tx); b.appendChild(el('span', 'fdot'));
    b.onclick = () => { $('fOrd').value = v; fSync(); };
    lista.appendChild(b);
  });
  // números das seções visíveis (1, 2, 3...) e subtítulo conforme o que aparece
  const secs = ['fsPer', 'fSupWrap', 'fEscWrap', 'fOrdWrap'].map($).filter(n => !n.hidden);
  secs.forEach((n, i) => { const f = n.querySelector('.fnum'); f.textContent = String(i + 1); f.hidden = secs.length < 2; });
  $('fSubt').textContent = tec ? 'Período da sua produção' : 'Período' + (coord ? ', equipes' : !$('fEscWrap').hidden ? ', técnicos' : '') + ' e ordenação';
  // resumo do rodapé
  const r = [emEsc && x ? 'Escala/extra de ' + rotEsc(x.iso) : fPerTexto()];
  if (coord) { const n = fSupSel.size; r.push(!n ? 'Todas as equipes' : n === 1 ? '1 equipe' : n + ' equipes'); }
  if (!emEsc && !$('fEscWrap').hidden) r.push('Todos os técnicos');
  if (ops.length) { const op = ops.find(x => x[0] === o); r.push(op ? op[1].replace(/[()]/g, '').replace(' A–Z', ' A–Z') : ORD_LBL[o] || o); }
  $('fResumo').textContent = r.join(' · ');
}
function abrirFiltro() {
  $('fPeriodo').value = state.periodo;
  $('fIni').value = state.ini; $('fFim').value = state.fim;
  cal.dias = new Set((state.cal && state.cal.dias) || []); cal.meses = new Set((state.cal && state.cal.meses) || []);
  cal.y = HY; cal.m = HM; cal.tab = 'meses'; cal.aberto = false;
  fSupSel = new Set(state.sups); mselDesenhar($('fSupBox'), listaSups(), fSupSel);
  escOpcoes();
  $('fOrd').value = state.ordem;
  fModo = fPerModoCalc();
  fSync();
  abrirDlg($('dlgFiltro'));
}
$('filtroBtn').onclick = abrirFiltro;
$('fFechar').onclick = () => $('dlgFiltro').close();
// Período: Hoje / Mês / Outro dia (escolher um período sai da escala)
$('fPerSeg').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
  const k = b.dataset.p, atual = fPerModo();
  $('fEsc').value = '';
  if (k === 'hoje') $('fPeriodo').value = 'hoje';
  else if (k === 'mes' && atual !== 'mes') { $('fPeriodo').value = 'mes'; cal.dias.clear(); cal.meses.clear(); cal.aberto = false; }
  else if (k === 'dia' && atual !== 'dia') { const d = isoOntem(); $('fPeriodo').value = 'custom'; $('fIni').value = $('fFim').value = d; }
  fModo = k; fSync();
}));
$('fDia').max = isoD(HY, HM, HD);
$('fDia').addEventListener('change', () => {
  const d = $('fDia').value; if (!d) return;
  $('fPeriodo').value = 'custom'; $('fIni').value = $('fFim').value = d;
  if (d === isoD(HY, HM, HD)) { $('fPeriodo').value = 'hoje'; fModo = 'hoje'; }
  fSync();
});
// Técnicos: Todos / Escala e extra
$('fEscSeg').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
  const ld = escDatas();
  $('fEsc').value = b.dataset.e === 'esc' ? ($('fEsc').value || (ld[0] && ld[0].iso) || '') : '';
  fSync();
}));
$('fEsc').addEventListener('change', fSync);
// setas do teclado nos grupos de opção (padrão de radiogroup)
['fPerSeg', 'fEscSeg', 'fOrdLista'].forEach(id => $(id).addEventListener('keydown', e => {
  if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].indexOf(e.key) < 0) return;
  const bs = Array.from($(id).querySelectorAll('button')).filter(b => b.offsetParent), i = bs.indexOf(document.activeElement); if (i < 0) return;
  e.preventDefault(); const n = bs[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length]; n.click(); n.focus();
}));
$('fSupBox').addEventListener('click', () => setTimeout(fSync, 0));
$('fLimpar').onclick = () => {
  $('fPeriodo').value = 'hoje'; $('fOrd').value = 'sup'; $('fEsc').value = '';
  fSupSel = new Set(supsPadrao()); mselDesenhar($('fSupBox'), listaSups(), fSupSel);
  $('fIni').value = ''; $('fFim').value = '';
  cal.dias.clear(); cal.meses.clear(); cal.aberto = false;
  fModo = 'hoje'; fSync();
};
$('fForm').addEventListener('submit', () => {
  const sig = () => state.periodo + state.ini + state.fim + state.escala + (state.periodo === 'cal' ? JSON.stringify(state.cal) : '') + (veOutras() ? state.sups.join(',') : '');
  const antes = sig(), perAntes = state.periodo, escAntes = state.escala;
  state.periodo = $('fPeriodo').value;
  state.ini = $('fIni').value; state.fim = $('fFim').value;
  if (state.periodo === 'custom' && (!state.ini || !state.fim)) state.periodo = 'hoje';
  state.cal = calSerial();
  if (state.periodo === 'cal' && calVazio()) state.periodo = 'hoje';
  // escala: escolher uma data leva a produção para esse dia; mudar só o período (com a mesma data) sai do filtro
  const esc = $('fEsc').value;
  if (esc && !(esc === escAntes && state.periodo !== perAntes)) {
    state.escala = esc; state.periodo = esc === dataHoje() ? 'hoje' : 'cal'; state.cal = { dias: esc === dataHoje() ? [] : [esc], meses: [] }; state.ini = state.fim = '';
  } else state.escala = '';
  if (veOutras()) { state.sups = Array.from(fSupSel); store.set(supKey(), state.sups); if (typeof prodOutrasGuardar === 'function') prodOutrasGuardar(); }
  if (state.ordem !== $('fOrd').value) state.dir = '';
  state.ordem = $('fOrd').value;
  salvarFiltros();
  const mudou = antes !== sig();
  if (mudou) setTimeout(carregar, 0); else render();
  toastRapido((mudou ? 'Filtros aplicados' : 'Nada mudou nos filtros') + ($('fResumo').textContent ? ' · ' + $('fResumo').textContent : ''));   // 7.9: retorno visível
});

/* ----- mais detalhes e atualizar ----- */
$('maisBtn').onclick = () => {
  const d = $('detalhes'); d.hidden = !d.hidden;
  $('maisBtn').setAttribute('aria-expanded', String(!d.hidden));
  if (!d.hidden) d.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};
$('refBtn').onclick = () => atualizarTudo();   // 7.0: sincroniza tudo (lê a planilha de novo)
