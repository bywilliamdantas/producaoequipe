/* ===================== 8.14: Premiação (gestores) =====================
   Página do menu (lateral e ☰): o resultado do mês de cada técnico, lido pelo servidor (acao=premio) do arquivo
   BASE_PREMIO da pasta PREMIAÇÃO no Drive. Supervisor e controlador veem a equipe; coordenador, todas (ou as do filtro).
   O VALOR e o RESULTADO são os da controladoria (planilha); a conta pela Tabela de Metas só explica o número
   (nível atingido, meta, pontos extras, quanto faltou). Técnico: ainda não (o menu mostra "Em breve").
   Base: a página de consulta de prêmios (index de referência), com estes ajustes:
   - equipe sem meta (ex.: JEBnet, resultado "-") aparece como "Fora da premiação", não como "não atingido";
   - a concessão proporcional da Instalação mostra a conta (pontos válidos × R$ 3,00) sem dizer que "ficou perto";
   - o colaborador é ligado à equipe pela aba Técnicos (nome igual), sem casar nomes parecidos. */
const pr = { d: null, t: 0, k: '', busy: false, erro: '', filtro: '', nivel: '', busca: '', equipe: '', ordem: 'valor', aberto: null };
const PR_TTL = 5 * 60000;
const PR_RES = { premio: 'Premiado', concessao: 'Concessão', nao: 'Não atingiu', sem: 'Fora da premiação' };
const PR_NIV = ['DIAMANTE', 'PLATINA', 'OURO', 'PRATA'];
const prChave = () => (state.cred && state.cred.login) + '|' + outrasSig('premio') + '|' + (state.sups || []).join(',');
const prBRL = v => v == null || !isFinite(v) ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const prN = (v, c) => v == null || !isFinite(v) ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: c == null ? 0 : c, maximumFractionDigits: c == null ? 2 : c });
const prPct = v => v == null || !isFinite(v) ? '—' : (v * 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';
const prQuando = ms => { if (!ms) return ''; const d = new Date(ms), p = n => String(n).padStart(2, '0'); return p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' às ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
const prNivelTx = n => n ? n.charAt(0) + n.slice(1).toLowerCase() : '';
function prPago(i) { return (i.resultado === 'premio' || i.resultado === 'concessao') && (i.valor || 0) > 0; }

async function prCarregar(forcar) {
  if (!state.cred || ehTec()) return;
  const k = prChave();
  if (!forcar && pr.k === k && pr.d && Date.now() - pr.t < PR_TTL) { prDesenhar(); return; }
  if (pr.busy) return;
  pr.busy = true; prDesenhar();
  try {
    const q = qAuth(new URLSearchParams({ acao: 'premio' }));
    if (papel() === 'coordenador' && state.sups && state.sups.length) q.set('sups', state.sups.join('|'));
    outrasQ(q, 'premio');                                 // 8.15: equipes escolhidas no botão da Premiação
    const j = await buscarServidor(q, 60000);
    pr.d = j; pr.k = k; pr.t = Date.now(); pr.erro = '';
  } catch (e) {
    pr.erro = msgErro(e);
    if (pr.k !== k) pr.d = null;
  }
  pr.busy = false;
  prDesenhar();
}

function abrirPremio(opener) {
  if (ehTec() || !state.cred) { if (typeof abrirEmBreve === 'function') abrirEmBreve('premio', opener); return; }
  abrirPagina($('dlgPremio'));
  prDesenhar();
  prCarregar(false);
}
$('prFechar').onclick = () => $('dlgPremio').close();
$('prRef').onclick = () => { $('prRef').classList.add('girando'); prCarregar(true).finally(() => $('prRef').classList.remove('girando')); };
$('prExp').onclick = prExportar;

function prDesenhar() {
  const b = $('prCorpo'); if (!b) return;
  const d = pr.d;
  $('prSub').textContent = d && d.ok !== false && d.arquivo ? 'Resultado do mês por técnico · ' + d.arquivo + (d.atualizado ? ' (arquivo de ' + prQuando(d.atualizado) + ')' : '') : 'Resultado do mês por técnico';
  $('prExp').disabled = !(d && d.itens && d.itens.length);
  b.innerHTML = '';
  if (!d) { b.appendChild(el('div', 'g-vazio', pr.busy || !pr.erro ? 'Carregando a premiação…' : pr.erro)); return; }
  if (pr.erro) b.appendChild(el('div', 'g-aviso', 'Não deu para atualizar (' + pr.erro + '). Mostrando a última leitura.'));
  const itens = d.itens || [];
  if (d.semMetas) b.appendChild(el('div', 'g-aviso', 'O arquivo não tem a TABELA DE METAS: os valores são os da planilha, sem o detalhamento por nível.'));
  // resumo (cards clicáveis = filtro)
  const cont = { premio: 0, concessao: 0, nao: 0, sem: 0 }; let total = 0;
  itens.forEach(i => { cont[i.resultado] = (cont[i.resultado] || 0) + 1; if (prPago(i)) total += i.valor; });
  const k = el('section', 'kpis bk g-kpis pr-kpis'); k.setAttribute('aria-label', 'Resumo da premiação');
  const tot = el('div', 'kpi pr-total'); tot.innerHTML = ic('trophy'); tot.appendChild(el('b', '', prBRL(total))); tot.appendChild(el('span', '', 'Total da premiação'));
  k.appendChild(tot);
  [['ok', 'premio', 'Premiados', cont.premio, 'star'], ['warn', 'concessao', 'Concessões', cont.concessao, 'check'], ['bad', 'nao', 'Não atingiram', cont.nao, 'alert'], ['', 'sem', 'Fora da premiação', cont.sem, 'stop']].forEach(([cls, f, n, v, i]) => {
    if (f === 'sem' && !v) return;
    const sel = pr.filtro === f;
    const c = el('button', 'kpi clk ' + cls + (sel ? ' on' : '') + (!v ? ' zero' : '')); c.type = 'button'; c.setAttribute('aria-pressed', String(sel));
    c.innerHTML = ic(i); c.appendChild(el('b', '', String(v))); c.appendChild(el('span', '', n));
    c.onclick = () => { pr.filtro = pr.filtro === f ? '' : f; prDesenhar(); };
    k.appendChild(c);
  });
  b.appendChild(k);
  // níveis alcançados (pela Tabela de Metas)
  const nv = {}; itens.forEach(i => { if (i.calc && i.calc.nivel && prPago(i)) nv[i.calc.nivel] = (nv[i.calc.nivel] || 0) + 1; });
  if (Object.keys(nv).length) {
    const ch = el('div', 'pr-niveis'); ch.setAttribute('role', 'group'); ch.setAttribute('aria-label', 'Filtrar por nível');
    ch.appendChild(el('span', 'pr-niv-tt', 'Níveis'));
    PR_NIV.forEach(n => {
      if (!nv[n]) return;
      const c = el('button', 'pr-niv pr-n-' + n.toLowerCase() + (pr.nivel === n ? ' on' : '')); c.type = 'button'; c.setAttribute('aria-pressed', String(pr.nivel === n));
      c.appendChild(document.createTextNode(prNivelTx(n) + ' ')); c.appendChild(el('b', '', String(nv[n])));
      c.onclick = () => { pr.nivel = pr.nivel === n ? '' : n; prDesenhar(); };
      ch.appendChild(c);
    });
    b.appendChild(ch);
  }
  // busca, equipe (tipo) e ordem
  const bar = el('div', 'g-bar pr-bar');
  const inp = el('input', 'g-busca'); inp.type = 'search'; inp.placeholder = 'Buscar técnico ou supervisor'; inp.value = pr.busca; inp.setAttribute('aria-label', 'Buscar na premiação');
  inp.oninput = () => { pr.busca = inp.value; prLista(); };
  const eqs = []; itens.forEach(i => { if (i.equipe && eqs.indexOf(i.equipe) < 0) eqs.push(i.equipe); }); eqs.sort((a, c) => a.localeCompare(c, 'pt-BR'));
  if (pr.equipe && eqs.indexOf(pr.equipe) < 0) pr.equipe = '';
  const se = el('select', 'pr-sel'); se.setAttribute('aria-label', 'Equipe (tipo)');
  [['', 'Todas as equipes']].concat(eqs.map(e => [e, tc(e)])).forEach(([v, t]) => { const o = el('option', '', t); o.value = v; o.selected = v === pr.equipe; se.appendChild(o); });
  se.onchange = () => { pr.equipe = se.value; prLista(); };
  const so = el('select', 'pr-sel'); so.setAttribute('aria-label', 'Ordenar');
  [['valor', 'Maior valor'], ['pontos', 'Maior pontuação'], ['perto', 'Mais perto do próximo nível'], ['nome', 'Nome']].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; o.selected = v === pr.ordem; so.appendChild(o); });
  so.onchange = () => { pr.ordem = so.value; prLista(); };
  bar.append(inp, se, so); b.appendChild(bar);
  const lista = el('div', 'g-lista pr-lista'); lista.id = 'prLista'; lista.setAttribute('role', 'list'); b.appendChild(lista);
  prLista();
  if (d.semEquipe) b.appendChild(el('p', 'g-nota', d.semEquipe + (d.semEquipe === 1 ? ' colaborador da planilha não foi encontrado' : ' colaboradores da planilha não foram encontrados') + ' na aba Técnicos (aparecem sem equipe; só o coordenador vê).'));
  b.appendChild(el('p', 'g-nota', 'Valor e resultado conforme a controladoria. O detalhamento (nível, meta e pontos extras) é refeito pela Tabela de Metas e serve de referência.'));
}
function prVisiveis() {
  const d = pr.d; if (!d || !d.itens) return [];
  const q = semAcento(pr.busca).trim();
  const l = d.itens.filter(i => (!pr.filtro || i.resultado === pr.filtro) && (!pr.nivel || (i.calc && i.calc.nivel === pr.nivel && prPago(i))) && (!pr.equipe || i.equipe === pr.equipe)
    && (!q || semAcento([i.nome, i.sup, i.equipe].join(' ')).includes(q)));
  const nome = (a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR');
  const falta = i => i.calc && i.calc.prox ? i.calc.prox.faltou : Infinity;
  const ord = { valor: (a, b) => ((prPago(b) ? b.valor : -1) - (prPago(a) ? a.valor : -1)) || ((b.pv || 0) - (a.pv || 0)) || nome(a, b),
    pontos: (a, b) => ((b.pv || 0) - (a.pv || 0)) || nome(a, b), perto: (a, b) => (falta(a) - falta(b)) || nome(a, b), nome: nome };
  return l.sort(ord[pr.ordem] || ord.valor);
}
function prNivelBadge(n) { const s = el('span', 'pr-badge pr-n-' + (n ? n.toLowerCase() : 'nenhum'), n ? prNivelTx(n) : '—'); return s; }
function prLinhaNivel(i) {
  if (i.det === 'nivel' && i.calc.nivel) return prNivelBadge(i.calc.nivel);
  if (i.det === 'proporcional') return el('span', 'pr-badge pr-n-prop', 'Proporcional');
  if (i.det === 'sem') return el('span', 'pr-badge pr-n-nenhum', 'Sem meta');
  return prNivelBadge('');
}
function prLista() {
  const l = $('prLista'); if (!l || !pr.d) return;
  const itens = prVisiveis();
  l.innerHTML = '';
  if (!itens.length) { l.appendChild(el('div', 'g-vazio', pr.d.itens && pr.d.itens.length ? 'Ninguém neste filtro.' : 'Nenhum técnico da sua equipe na planilha da premiação.')); return; }
  itens.forEach(i => {
    const r = el('button', 'g-item pr-item pr-r-' + i.resultado); r.type = 'button'; r.setAttribute('role', 'listitem');
    r.setAttribute('aria-label', tc(i.nome) + ', ' + PR_RES[i.resultado] + (prPago(i) ? ', ' + prBRL(i.valor) : '') + '. Abrir detalhes');
    const a = el('div', 'g-tec');
    a.appendChild(el('b', '', tc(i.nome)));
    a.appendChild(el('small', '', [i.equipe ? tc(i.equipe) : '', i.sup ? tc(i.sup) : 'Sem equipe na aba Técnicos'].filter(Boolean).join(' · ')));
    const nv = el('div', 'pr-nv'); nv.appendChild(prLinhaNivel(i));
    const pt = el('div', 'pr-pt');
    pt.appendChild(el('b', '', prN(i.pv, 1).replace(/,0$/, '')));
    const sub = i.calc && i.calc.prox && i.resultado !== 'sem' ? 'faltam ' + prN(i.calc.prox.faltou, 1).replace(/,0$/, '') + ' p/ ' + prNivelTx(i.calc.prox.nivel) : (i.dc ? i.dc + ' dias' : '');
    pt.appendChild(el('small', '', 'pontos' + (sub ? ' · ' + sub : '')));
    const v = el('div', 'pr-v');
    v.appendChild(el('b', prPago(i) ? '' : 'pr-zero', prPago(i) ? prBRL(i.valor) : '—'));
    const tag = el('small', 'pr-tag pr-t-' + i.resultado, PR_RES[i.resultado]);
    v.appendChild(tag);
    if (i.diverge) { const w = el('span', 'pr-div'); w.title = 'O valor da planilha é diferente da conta pela Tabela de Metas'; w.innerHTML = ic('alert'); v.appendChild(w); }
    r.append(a, nv, pt, v);
    const ch = el('span', 'pr-ch'); ch.innerHTML = ic('chev'); r.appendChild(ch);
    r.onclick = () => prFicha(i, r);
    l.appendChild(r);
  });
}

/* ----- ficha do técnico (cards do index de referência, no visual do app) ----- */
function prCard(tt, sub, linhas, cls) {
  const c = el('section', 'pf-card' + (cls ? ' ' + cls : ''));
  const h = el('div', 'pf-ch'); h.appendChild(el('b', '', tt)); if (sub) h.appendChild(el('small', '', sub)); c.appendChild(h);
  linhas.forEach(([k, v, x]) => { const r = el('div', 'pf-l' + (x ? ' ' + x : '')); r.appendChild(el('span', '', k)); r.appendChild(el('b', '', v)); c.appendChild(r); });
  return c;
}
function prDetalhe(i) {
  const c = i.calc || {}, L = [];
  const dias = c.dias != null ? c.dias : i.dc;
  if (i.det === 'sem') return prCard('Detalhamento', 'Fora da premiação', [['Situação', 'Equipe ' + (i.equipe ? tc(i.equipe) : '') + ' sem meta na Tabela de Metas']], 'pf-det');
  if (c.poucosDias) L.push(['Dias trabalhados', String(c.dias)], ['Situação', 'Menos de 11 dias: sem nível pela tabela', 'pf-ref']);
  if (i.det === 'nivel') {
    L.push(['Nível atingido', prNivelTx(c.nivel) + ' (' + dias + ' dias)'], ['P. Final do técnico', prN(i.pv, 2)], ['Meta do nível', prN(c.meta, 2)],
      ['Pontos extras', prN(c.extras, 2)], ['Valor base (' + prNivelTx(c.nivel) + ')', prBRL(c.valorBase)], ['Pontos extras × ' + prBRL(c.ae), '+ ' + prBRL(c.valorExtras)],
      ['Total pela tabela', prBRL(c.total), 'pf-tot']);
    if (i.diverge) L.push(['Valor na planilha', prBRL(i.valor) + ' (diferente da conta: confira com a controladoria)', 'pf-ref']);
  } else if (i.det === 'proporcional') {
    L.push(['Situação', 'Meta não alcançada: pago proporcional'], ['P. Final do técnico', prN(i.pv, 2)], ['(−) Retrabalhos descontados', '− ' + prN(i.descontados, 2)],
      ['Pontos válidos', prN(i.validos, 2)], [prN(i.validos, 2) + ' × ' + prBRL(3), prBRL(i.valor), 'pf-tot']);
  } else if (i.det === 'controladoria') {
    L.push(['Situação', 'Valor definido pela controladoria'], ['P. Final do técnico', prN(i.pv, 2)], ['Valor', prBRL(i.valor), 'pf-tot']);
  } else if (!c.poucosDias) {
    L.push(['P. Final do técnico', prN(i.pv, 2)], ['Dias trabalhados', String(dias == null ? '—' : dias)]);
  }
  if (c.prox) L.push([(i.det === 'nivel' ? 'Próximo nível: ' : 'Nível mais próximo: ') + prNivelTx(c.prox.nivel), 'meta ' + prN(c.prox.meta, 2) + ' · faltaram ' + prN(c.prox.faltou, 2) + ' pontos', 'pf-ref']);
  return prCard('Detalhamento', i.det === 'nivel' ? 'Cálculo pela Tabela de Metas' : 'Pela Tabela de Metas', L, 'pf-det');
}
function prFicha(i, opener) {
  pr.aberto = i;
  $('pfNome').textContent = tc(i.nome);
  $('pfSub').textContent = [i.equipe ? tc(i.equipe) : '', i.sup ? 'Supervisor: ' + tc(i.sup) : 'Sem equipe na aba Técnicos'].filter(Boolean).join(' · ');
  const rs = $('pfRes'); rs.className = 'pf-res pr-tag pr-t-' + i.resultado; rs.textContent = PR_RES[i.resultado];
  const b = $('pfCorpo'); b.innerHTML = '';
  const top = el('div', 'pf-top');
  const v = el('div', 'pf-big'); v.appendChild(el('small', '', 'Valor')); v.appendChild(el('b', prPago(i) ? '' : 'pr-zero', prPago(i) ? prBRL(i.valor) : 'R$ 0,00')); top.appendChild(v);
  const n = el('div', 'pf-big'); n.appendChild(el('small', '', 'Nível')); n.appendChild(prLinhaNivel(i)); top.appendChild(n);
  const p = el('div', 'pf-big'); p.appendChild(el('small', '', 'P. Final')); p.appendChild(el('b', '', prN(i.pv, 2))); top.appendChild(p);
  b.appendChild(top);
  const g = el('div', 'pf-grid');
  g.appendChild(prCard('Retrabalho', 'Indicadores', [['Índice', prPct(i.indice)], ['Pontos meta (< 4%)', prN(i.ind4, 2)], ['Atividades de retrabalho', prN(i.ret, 2)],
    ['Retrabalhos descontados', prN(i.descontados, 2), i.descontados > 0 ? 'pf-neg' : ''], ['Ret. com desconto (planilha)', prN(i.retDesc, 2)]]));
  g.appendChild(prCard('Produção', 'Atividades', [['Retirada', prN(i.retirada)], ['Instalação', prN(i.instalacao)], ['Manutenção', prN(i.manutencao)], ['P. Total', prN(i.at, 2), 'pf-tot']]));
  g.appendChild(prCard('Resultados', 'Métricas', [['P. Final', prN(i.pv, 2)], ['Dias trabalhados (D.C.)', prN(i.dc)], ['Dias úteis (D.U)', prN(i.du)], ['Média', prN(i.med, 2)],
    ['Dias abonados / atestado', [i.da, i.atestado].map(x => prN(x)).join(' / ')]]));
  b.appendChild(g);
  b.appendChild(prDetalhe(i));
  abrirDlg($('dlgPrFicha'), opener);
}
function prResumo(i) {
  const c = i.calc || {}, L = ['*Premiação · ' + tc(i.nome) + '*'];
  L.push('Resultado: ' + PR_RES[i.resultado] + (prPago(i) ? ' · ' + prBRL(i.valor) : ''));
  if (i.det === 'nivel') L.push('Nível: ' + prNivelTx(c.nivel) + ' (' + c.dias + ' dias) · P. Final ' + prN(i.pv, 2) + ' / meta ' + prN(c.meta, 2));
  else L.push('P. Final: ' + prN(i.pv, 2) + (i.dc != null ? ' · ' + prN(i.dc) + ' dias' : ''));
  if (i.det === 'proporcional') L.push('Proporcional: ' + prN(i.validos, 2) + ' pontos válidos × R$ 3,00');
  if (c.prox && i.resultado !== 'sem') L.push((i.det === 'nivel' ? 'Próximo nível ' : 'Faltou para ') + prNivelTx(c.prox.nivel) + ': ' + prN(c.prox.faltou, 2) + ' pontos');
  L.push('Retrabalho: ' + prPct(i.indice) + ' · descontados ' + prN(i.descontados, 2));
  return L.join('\n');
}
$('pfOk').onclick = () => $('dlgPrFicha').close();
$('pfCopiar').onclick = async () => {
  if (!pr.aberto) return;
  const b = $('pfCopiar'), ok = await copiarTexto(prResumo(pr.aberto));
  const t = b.innerHTML; b.innerHTML = ic(ok ? 'check' : 'alert') + (ok ? ' Copiado' : ' Não deu para copiar');
  setTimeout(() => { b.innerHTML = t; }, 1800);
};

function prExportar() {
  const l = prVisiveis(); if (!l.length) return;
  const cab = ['Técnico', 'Supervisor', 'Equipe', 'Resultado', 'Valor', 'Nível (tabela)', 'P. Final', 'Dias (D.C.)', 'Meta do nível', 'Pontos extras', 'Próximo nível', 'Faltam',
    'Índice retrabalho (%)', 'Retrabalhos', 'Descontados', 'Retirada', 'Instalação', 'Manutenção', 'P. Total', 'Média'];
  const linhas = l.map(i => { const c = i.calc || {}; return [tc(i.nome), i.sup ? tc(i.sup) : '', i.equipe ? tc(i.equipe) : '', PR_RES[i.resultado], prPago(i) ? i.valor : 0,
    i.det === 'proporcional' ? 'Proporcional' : c.nivel ? prNivelTx(c.nivel) : '', i.pv, i.dc, c.meta == null ? '' : c.meta, c.extras == null ? '' : c.extras,
    c.prox ? prNivelTx(c.prox.nivel) : '', c.prox ? c.prox.faltou : '', i.indice == null ? '' : i.indice * 100, i.ret, i.descontados, i.retirada, i.instalacao, i.manutencao, i.at, i.med]; });
  baixarCSV('premiacao-' + dataHoje() + '.csv', csvTexto(cab, linhas));
}

outrasRegistrar('premio', () => prCarregar(true));   // 8.15
