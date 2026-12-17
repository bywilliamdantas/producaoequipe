/* ===================== 8.14: Saldo BH — banco de horas (gestores) =====================
   Página do menu (lateral e ☰): o saldo do banco de horas de cada técnico, lido pelo servidor (acao=bh) dos relatórios
   "Resumo do Banco de Horas" (Fortes Ponto) da pasta BH no Drive, um por empresa. Supervisor e controlador veem a equipe;
   coordenador, todas (ou as do filtro). Técnico: ainda não (o menu mostra "Em breve").
   Saldo em horas: crédito (C) = horas a favor do técnico; débito (D) = horas que ele deve. */
const bh = { d: null, t: 0, k: '', busy: false, erro: '', filtro: '', busca: '', empresa: '', ordem: 'credito', aberto: null };
const BH_TTL = 5 * 60000;
const BH_ALTO = 10 * 60;          // crédito a partir de 10 h: destaque (horas para compensar)
const bhChave = () => (state.cred && state.cred.login) + '|' + outrasSig('bh') + '|' + (state.sups || []).join(',');
function bhHHMM(min, sinal) {
  if (min == null || !isFinite(min)) return '—';
  const a = Math.abs(Math.round(min)), t = Math.floor(a / 60) + ':' + String(a % 60).padStart(2, '0');
  return sinal === false ? t : (min > 0 ? '+' : min < 0 ? '−' : '') + t;
}
const bhCD = min => min == null ? '—' : min === 0 ? '0:00' : bhHHMM(min, false) + (min > 0 ? ' C' : ' D');
const bhSit = min => min > 0 ? 'cred' : min < 0 ? 'deb' : 'zero';
const BH_SIT = { cred: 'Crédito', deb: 'Débito', zero: 'Zerado' };

async function bhCarregar(forcar) {
  if (!state.cred || ehTec()) return;
  const k = bhChave();
  if (!forcar && bh.k === k && bh.d && Date.now() - bh.t < BH_TTL) { bhDesenhar(); return; }
  if (bh.busy) return;
  bh.busy = true; bhDesenhar();
  try {
    const q = qAuth(new URLSearchParams({ acao: 'bh' }));
    if (papel() === 'coordenador' && state.sups && state.sups.length) q.set('sups', state.sups.join('|'));
    outrasQ(q, 'bh');                                     // 8.15: equipes escolhidas no botão do Saldo BH
    const j = await buscarServidor(q, 90000);          // na 1ª leitura do mês o servidor converte os .xls (alguns segundos)
    bh.d = j; bh.k = k; bh.t = Date.now(); bh.erro = '';
  } catch (e) {
    bh.erro = msgErro(e);
    if (bh.k !== k) bh.d = null;
  }
  bh.busy = false;
  bhDesenhar();
}
function abrirBh(opener) {
  if (ehTec() || !state.cred) { if (typeof abrirEmBreve === 'function') abrirEmBreve('bh', opener); return; }
  abrirPagina($('dlgBh'));
  bhDesenhar();
  bhCarregar(false);
}
$('bhFechar').onclick = () => $('dlgBh').close();
$('bhRef').onclick = () => { $('bhRef').classList.add('girando'); bhCarregar(true).finally(() => $('bhRef').classList.remove('girando')); };
$('bhExp').onclick = bhExportar;

function bhDesenhar() {
  const b = $('bhCorpo'); if (!b) return;
  const d = bh.d;
  const per = d && d.empresas ? d.empresas.map(e => e.periodo).filter((x, i, a) => x && a.indexOf(x) === i) : [];
  $('bhSub').textContent = 'Banco de horas por técnico' + (per.length ? ' · período ' + per.join(' / ') : '');
  $('bhExp').disabled = !(d && d.itens && d.itens.length);
  b.innerHTML = '';
  if (!d) { b.appendChild(el('div', 'g-vazio', bh.busy || !bh.erro ? 'Lendo os relatórios do banco de horas… (a primeira leitura pode levar alguns segundos)' : bh.erro)); return; }
  if (bh.erro) b.appendChild(el('div', 'g-aviso', 'Não deu para atualizar (' + bh.erro + '). Mostrando a última leitura.'));
  (d.erros || []).forEach(x => b.appendChild(el('div', 'g-aviso', 'Relatório não lido: ' + x)));
  const itens = d.itens || [];
  let tot = 0, nC = 0, nD = 0, nZ = 0, sC = 0, sD = 0, nAlto = 0;
  itens.forEach(i => { tot += i.saldo || 0; if (i.saldo > 0) { nC++; sC += i.saldo; if (i.saldo >= BH_ALTO) nAlto++; } else if (i.saldo < 0) { nD++; sD += i.saldo; } else nZ++; });
  const k = el('section', 'kpis bk g-kpis pr-kpis bh-kpis'); k.setAttribute('aria-label', 'Resumo do banco de horas');
  const t = el('div', 'kpi pr-total bh-total ' + bhSit(tot)); t.innerHTML = ic('hourglass'); t.appendChild(el('b', '', bhHHMM(tot))); t.appendChild(el('span', '', 'Saldo somado da equipe'));
  k.appendChild(t);
  [['ok', 'cred', 'Com crédito', nC, bhHHMM(sC), 'star'], ['bad', 'deb', 'Com débito', nD, bhHHMM(sD), 'alert'], ['warn', 'alto', 'Crédito de 10 h ou mais', nAlto, '', 'clock'], ['', 'zero', 'Zerados', nZ, '', 'check']].forEach(([cls, f, n, v, sub, i]) => {
    const sel = bh.filtro === f;
    const c = el('button', 'kpi clk ' + cls + (sel ? ' on' : '') + (!v ? ' zero' : '')); c.type = 'button'; c.setAttribute('aria-pressed', String(sel));
    c.innerHTML = ic(i); c.appendChild(el('b', '', String(v))); c.appendChild(el('span', '', n)); if (sub && v) c.title = n + ': ' + sub + ' somados';
    c.onclick = () => { bh.filtro = bh.filtro === f ? '' : f; bhDesenhar(); };
    k.appendChild(c);
  });
  b.appendChild(k);
  const bar = el('div', 'g-bar pr-bar');
  const inp = el('input', 'g-busca'); inp.type = 'search'; inp.placeholder = 'Buscar técnico, código ou supervisor'; inp.value = bh.busca; inp.setAttribute('aria-label', 'Buscar no banco de horas');
  inp.oninput = () => { bh.busca = inp.value; bhLista(); };
  const emps = []; itens.forEach(i => { if (i.empresa && emps.indexOf(i.empresa) < 0) emps.push(i.empresa); }); emps.sort((a, c) => a.localeCompare(c, 'pt-BR'));
  if (bh.empresa && emps.indexOf(bh.empresa) < 0) bh.empresa = '';
  const se = el('select', 'pr-sel'); se.setAttribute('aria-label', 'Empresa');
  [['', 'Todas as empresas']].concat(emps.map(e => [e, e])).forEach(([v, x]) => { const o = el('option', '', x); o.value = v; o.selected = v === bh.empresa; se.appendChild(o); });
  se.onchange = () => { bh.empresa = se.value; bhLista(); };
  const so = el('select', 'pr-sel'); so.setAttribute('aria-label', 'Ordenar');
  [['credito', 'Maior crédito'], ['debito', 'Maior débito'], ['nome', 'Nome']].forEach(([v, x]) => { const o = el('option', '', x); o.value = v; o.selected = v === bh.ordem; so.appendChild(o); });
  so.onchange = () => { bh.ordem = so.value; bhLista(); };
  bar.append(inp, se, so); b.appendChild(bar);
  const lista = el('div', 'g-lista pr-lista bh-lista'); lista.id = 'bhLista'; lista.setAttribute('role', 'list'); b.appendChild(lista);
  bhLista();
  if (d.semRegistro && d.semRegistro.length) b.appendChild(el('p', 'g-nota', 'Sem registro nos relatórios: ' + d.semRegistro.map(tc).join(', ') + '.'));
  if (d.semEquipe) b.appendChild(el('p', 'g-nota', d.semEquipe + (d.semEquipe === 1 ? ' colaborador dos relatórios não está' : ' colaboradores dos relatórios não estão') + ' na aba Técnicos (aparecem sem equipe; só o coordenador vê).'));
  if (d.empresas && d.empresas.length) b.appendChild(el('p', 'g-nota', 'Relatórios: ' + d.empresas.map(e => e.empresa + ' (' + e.n + (e.gerado ? ', gerado em ' + e.gerado : '') + ')').join(' · ') + '. Crédito = horas a favor do técnico; débito = horas que ele deve.'));
}
function bhVisiveis() {
  const d = bh.d; if (!d || !d.itens) return [];
  const q = semAcento(bh.busca).trim(), f = bh.filtro;
  const l = d.itens.filter(i => (!f || (f === 'alto' ? i.saldo >= BH_ALTO : bhSit(i.saldo) === f)) && (!bh.empresa || i.empresa === bh.empresa)
    && (!q || semAcento([i.nome, i.codigo, i.sup, i.empresa].join(' ')).includes(q)));
  const nome = (a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR');
  const ord = { credito: (a, b) => (b.saldo - a.saldo) || nome(a, b), debito: (a, b) => (a.saldo - b.saldo) || nome(a, b), nome: nome };
  return l.sort(ord[bh.ordem] || ord.credito);
}
function bhLista() {
  const l = $('bhLista'); if (!l || !bh.d) return;
  const itens = bhVisiveis();
  l.innerHTML = '';
  if (!itens.length) { l.appendChild(el('div', 'g-vazio', bh.d.itens && bh.d.itens.length ? 'Ninguém neste filtro.' : 'Nenhum técnico da sua equipe nos relatórios do banco de horas.')); return; }
  itens.forEach(i => {
    const s = bhSit(i.saldo);
    const r = el('button', 'g-item pr-item bh-item bh-r-' + s); r.type = 'button'; r.setAttribute('role', 'listitem');
    r.setAttribute('aria-label', tc(i.nome) + ', saldo ' + bhCD(i.saldo) + '. Abrir detalhes');
    const a = el('div', 'g-tec');
    a.appendChild(el('b', '', tc(i.nome)));
    a.appendChild(el('small', '', [i.empresa, i.sup ? tc(i.sup) : 'Sem equipe na aba Técnicos'].filter(Boolean).join(' · ')));
    const st = el('div', 'pr-nv'); st.appendChild(el('span', 'pr-tag bh-t-' + s + (i.saldo >= BH_ALTO ? ' bh-alto' : ''), i.saldo >= BH_ALTO ? 'Crédito alto' : BH_SIT[s]));
    const pe = el('div', 'pr-pt');
    pe.appendChild(el('b', '', bhHHMM(i.saldoAnt)));
    pe.appendChild(el('small', '', 'saldo anterior' + (i.dif ? ' · período ' + bhHHMM(i.dif) : '')));
    const v = el('div', 'pr-v bh-v');
    v.appendChild(el('b', 'bh-' + s, bhHHMM(i.saldo)));
    v.appendChild(el('small', 'pr-zero', 'saldo atual'));
    r.append(a, st, pe, v);
    const ch = el('span', 'pr-ch'); ch.innerHTML = ic('chev'); r.appendChild(ch);
    r.onclick = () => bhFicha(i, r);
    l.appendChild(r);
  });
}
function bhFicha(i, opener) {
  bh.aberto = i;
  const s = bhSit(i.saldo);
  $('bfNome').textContent = tc(i.nome);
  $('bfSub').textContent = ['Código ' + i.codigo, i.empresa, i.sup ? 'Supervisor: ' + tc(i.sup) : 'Sem equipe na aba Técnicos'].filter(Boolean).join(' · ');
  const rs = $('bfRes'); rs.className = 'pf-res pr-tag bh-t-' + s; rs.textContent = BH_SIT[s];
  const b = $('bfCorpo'); b.innerHTML = '';
  const top = el('div', 'pf-top');
  [['Saldo atual', bhHHMM(i.saldo), 'bh-' + s], ['Saldo anterior', bhHHMM(i.saldoAnt), ''], ['No período', bhHHMM(i.dif), '']].forEach(([n, v, c]) => {
    const x = el('div', 'pf-big'); x.appendChild(el('small', '', n)); x.appendChild(el('b', c, v)); top.appendChild(x);
  });
  b.appendChild(top);
  const g = el('div', 'pf-grid bh-grid');
  g.appendChild(prCard('Período', 'Lançamentos do relatório', [['Crédito', bhHHMM(i.credPer, false)], ['Débito', bhHHMM(i.debPer, false)], ['Diferença (C − D)', bhCD(i.dif), 'pf-tot']]));
  g.appendChild(prCard('Acumulado', 'Desde o início do banco', [['Crédito total', bhHHMM(i.credTot, false)], ['Débito total', bhHHMM(i.debTot, false)], ['Saldo atual', bhCD(i.saldo), i.saldo < 0 ? 'pf-ref' : 'pf-tot']]));
  b.appendChild(g);
  const e = (bh.d.empresas || []).find(x => x.empresa === i.empresa);
  if (e) b.appendChild(el('p', 'g-nota', 'Relatório ' + e.arquivo + (e.periodo ? ' · período ' + e.periodo : '') + (e.gerado ? ' · gerado em ' + e.gerado : '') + '.'));
  abrirDlg($('dlgBhFicha'), opener);
}
const bhResumo = i => ['*Banco de horas · ' + tc(i.nome) + '*', 'Saldo atual: ' + bhCD(i.saldo) + ' (' + BH_SIT[bhSit(i.saldo)].toLowerCase() + ')',
  'Saldo anterior: ' + bhCD(i.saldoAnt) + ' · no período: ' + bhCD(i.dif)].concat((() => { const e = (bh.d.empresas || []).find(x => x.empresa === i.empresa); return e && e.periodo ? ['Período: ' + e.periodo] : []; })()).join('\n');
$('bfOk').onclick = () => $('dlgBhFicha').close();
$('bfCopiar').onclick = async () => {
  if (!bh.aberto) return;
  const b = $('bfCopiar'), ok = await copiarTexto(bhResumo(bh.aberto));
  const t = b.innerHTML; b.innerHTML = ic(ok ? 'check' : 'alert') + (ok ? ' Copiado' : ' Não deu para copiar');
  setTimeout(() => { b.innerHTML = t; }, 1800);
};
function bhExportar() {
  const l = bhVisiveis(); if (!l.length) return;
  const h = m => m == null ? '' : bhCD(m);                 // "12:41 C" / "2:46 D" (sem sinal: o Excel não vira fórmula)
  const cab = ['Código', 'Técnico', 'Empresa', 'Supervisor', 'Saldo atual', 'Situação', 'Saldo anterior', 'Crédito período', 'Débito período', 'Diferença período', 'Crédito total', 'Débito total', 'Saldo (min)'];
  baixarCSV('saldo-bh-' + dataHoje() + '.csv', csvTexto(cab, l.map(i => [i.codigo, tc(i.nome), i.empresa, i.sup ? tc(i.sup) : '', h(i.saldo), BH_SIT[bhSit(i.saldo)], h(i.saldoAnt), h(i.credPer), h(i.debPer), h(i.dif), h(i.credTot), h(i.debTot), i.saldo])));
}

outrasRegistrar('bh', () => bhCarregar(true));   // 8.15
