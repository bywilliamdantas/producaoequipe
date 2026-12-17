/* ===================== 8.19: Importar bases (gestores) =====================
   Substitui a rotina de colar as bases na planilha:
   - Encerradas de hoje (Elleven › Exportador de Dados › "[GESTÃO DE OS] Acompanhamento de solicitações concluídas V10")
     -> aba BASE CONCL VOALLE
   - Abertas (sistema interno › "Solicitacoes Andamento V2") -> aba BASE RELATORIO
   - Banco de horas (Fortes Ponto, "Resumo do Banco de Horas", um arquivo por empresa) -> pasta BH do Drive
   O arquivo é lido AQUI no aparelho (.xlsx, .xls ou .csv) e as linhas vão ao servidor em partes. O servidor confere as
   colunas, limpa a aba inteira, grava tudo (com o cabeçalho) e marca a hora da atualização. */
const imp = { d: null, busy: false, erro: '', st: {} };
const IMP_LOTE = 1500;                                   // linhas por pedido
const IMP_XLSX = 'js/lib/xlsx.full.min.js';          // SheetJS 0.18.5 (Apache-2.0), carregado só ao importar
const IMP_DEF = [
  ['encerradas', 'Encerradas de hoje', 'tick', 'Elleven › Relatórios › Suíte › Exportador de Dados › "[GESTÃO DE OS] Acompanhamento de solicitações concluídas V10" (data de hoje nos dois campos) › Exportar.'],
  ['abertas', 'Abertas (backlog)', 'stack', 'Sistema interno › Meus Favoritos › Gerar "Solicitacoes Andamento V2".']
];

function abrirImportar(opener) {
  if (ehTec() || !state.cred) return;
  abrirPagina($('dlgImp'));
  impDesenhar();
  impCarregar();
}
$('impFechar').onclick = () => $('dlgImp').close();
$('impRef').onclick = () => { $('impRef').classList.add('girando'); impCarregar().finally(() => $('impRef').classList.remove('girando')); };
document.querySelectorAll('.impbtn').forEach(b => b.addEventListener('click', () => { if (typeof menusFechar === 'function') menusFechar(); abrirImportar(b); }));

async function impCarregar() {
  if (imp.busy) return;
  imp.busy = true; impDesenhar();
  try { imp.d = await buscarServidor(authObj({ acao: 'importar', modo: 'info' }), 60000); imp.erro = ''; }
  catch (e) { imp.erro = msgErro(e); }
  imp.busy = false; impDesenhar();
}

const impQuando = ms => ms ? fmtDH(ms) : 'sem registro';
let xlsxProm = null;
function impXlsx() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (!xlsxProm) xlsxProm = new Promise((ok, falha) => {
    const s = document.createElement('script'); s.src = IMP_XLSX; s.async = true;
    s.onload = () => window.XLSX ? ok(window.XLSX) : falha(new Error('Leitor de planilhas indisponível.'));
    s.onerror = () => { xlsxProm = null; falha(new Error('Não consegui baixar o leitor de planilhas. Confira a internet.')); };
    document.head.appendChild(s);
  });
  return xlsxProm;
}
const impP2 = n => String(n).padStart(2, '0');
const impData = d => impP2(d.getDate()) + '/' + impP2(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + impP2(d.getHours()) + ':' + impP2(d.getMinutes()) + ':' + impP2(d.getSeconds());
// texto do CSV: UTF-8 quando válido; senão Windows-1252 (Excel brasileiro)
function impTexto(buf) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^\uFEFF/, ''); }
  catch (_) { return new TextDecoder('windows-1252').decode(buf); }
}
// lê o arquivo e devolve { cab, linhas } (valores como texto/numero; datas no formato dd/mm/aaaa hh:mm:ss, igual a colar)
async function impLer(arq) {
  const X = await impXlsx(), buf = await arq.arrayBuffer();
  let wb;
  if (/\.(csv|txt)$/i.test(arq.name)) {
    const t = impTexto(buf), l1 = t.split(/\r?\n/, 1)[0] || '';
    const fs = [';', '\t', ','].map(c => [c, l1.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
    wb = X.read(t, { type: 'string', raw: true, FS: fs });
  } else wb = X.read(buf, { type: 'array', cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0]]; if (!ws) throw new Error('O arquivo não tem nenhuma planilha.');
  const m = X.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '', blankrows: false });
  const lim = r => { let n = r.length; while (n && (r[n - 1] === '' || r[n - 1] == null)) n--; return r.slice(0, n); };
  const rows = m.map(r => lim(r.map(v => v instanceof Date ? impData(v) : typeof v === 'number' ? v : v == null ? '' : String(v)))).filter(r => r.length);
  if (!rows.length) throw new Error('O arquivo está vazio.');
  const cab = rows[0].map(x => String(x).trim()), linhas = rows.slice(1);
  return { cab: cab, linhas: linhas };
}
async function impBase(k, arq) {
  const st = imp.st[k] = { fase: 'lendo', msg: 'Lendo ' + arq.name + '…', pct: 0 };
  impDesenhar();
  try {
    const { cab, linhas } = await impLer(arq);
    if (!linhas.length) throw new Error('O arquivo só tem o cabeçalho, sem nenhuma OS.');
    const def = IMP_DEF.find(x => x[0] === k);
    if (!window.confirm('Importar ' + linhas.length + ' linhas em "' + def[1] + '"?\n\nA aba atual será limpa e substituída por este arquivo.')) { delete imp.st[k]; impDesenhar(); return; }
    st.fase = 'enviando'; st.msg = 'Enviando 0 de ' + linhas.length + '…'; impDesenhar();
    let r = await buscarServidor(authObj({ acao: 'importar', modo: 'inicio', base: k, cab: cab, total: linhas.length, linhas: linhas.slice(0, IMP_LOTE) }), 180000);
    const job = r.job;
    let feitas = r.gravadas;
    while (feitas < linhas.length) {
      st.pct = Math.round(feitas / linhas.length * 100); st.msg = 'Enviando ' + feitas + ' de ' + linhas.length + '…'; impDesenhar();
      r = await buscarServidor(authObj({ acao: 'importar', modo: 'parte', base: k, job: job, desde: feitas, linhas: linhas.slice(feitas, feitas + IMP_LOTE) }), 180000);
      feitas = r.gravadas;
    }
    st.pct = 100; st.msg = 'Conferindo…'; impDesenhar();
    r = await buscarServidor(authObj({ acao: 'importar', modo: 'fim', base: k, job: job }), 120000);
    imp.st[k] = { fase: 'ok', msg: r.linhas + ' linhas gravadas às ' + fmtDH(r.hora).slice(11) + '. O painel passa a usar a base nova em até 1 a 2 minutos.' };
    impCarregar();
    if (typeof pedirFresco === 'function') pedirFresco();
  } catch (e) {
    imp.st[k] = { fase: 'erro', msg: msgErro(e) };
  }
  impDesenhar();
}
const impB64 = buf => { let s = ''; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
async function impBh(arqs) {
  const l = Array.from(arqs || []); if (!l.length) return;
  const res = [];
  for (let i = 0; i < l.length; i++) {
    const a = l[i];
    imp.st.bh = { fase: 'enviando', msg: 'Enviando ' + a.name + (l.length > 1 ? ' (' + (i + 1) + ' de ' + l.length + ')' : '') + '…' }; impDesenhar();
    try {
      if (!/\.xlsx?$/i.test(a.name)) throw new Error('envie o relatório em .xls ou .xlsx');
      if (a.size > 10e6) throw new Error('arquivo grande demais');
      const r = await buscarServidor(authObj({ acao: 'importar', modo: 'bh', nome: a.name, b64: impB64(await a.arrayBuffer()) }), 180000);
      res.push({ ok: true, tx: tc(r.empresa) + ': ' + r.colaboradores + ' colaboradores' + (r.periodo ? ' · período ' + r.periodo : '') + (r.substituidos && r.substituidos.length ? ' · substituiu ' + r.substituidos.join(', ') : '') });
    } catch (e) { res.push({ ok: false, tx: a.name + ': ' + msgErro(e) }); }
  }
  const erros = res.filter(x => !x.ok).length;
  imp.st.bh = { fase: erros === res.length ? 'erro' : 'ok', msg: res.map(x => (x.ok ? '✓ ' : '✗ ') + x.tx).join('\n'), lista: true };
  if (typeof bh !== 'undefined') bh.t = 0;                // o Saldo BH relê na próxima abertura
  impCarregar();
  impDesenhar();
}
function impArquivo(aceita, multi, cb) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = aceita; i.multiple = !!multi;
  i.onchange = () => { if (i.files && i.files.length) cb(multi ? i.files : i.files[0]); };
  i.click();
}
function impStatus(card, st) {
  if (!st) return;
  const s = el('div', 'imp-st ' + st.fase);
  if (st.lista) st.msg.split('\n').forEach(x => s.appendChild(el('div', '', x))); else s.appendChild(el('span', '', st.msg));
  if (st.fase === 'enviando' || st.fase === 'lendo') { const b = el('div', 'imp-bar'); const f = el('i'); f.style.width = (st.pct || 3) + '%'; b.appendChild(f); s.appendChild(b); }
  card.appendChild(s);
}
const impOcupado = () => Object.keys(imp.st).some(k => imp.st[k] && (imp.st[k].fase === 'enviando' || imp.st[k].fase === 'lendo'));
function impDesenhar() {
  const b = $('impCorpo'); if (!b) return;
  const d = imp.d; b.innerHTML = '';
  if (imp.erro) b.appendChild(el('div', 'g-aviso', 'Não deu para ler a situação das bases (' + imp.erro + ').'));
  if (!d && imp.busy) b.appendChild(el('div', 'g-vazio', 'Conferindo as bases…'));
  if (d && d.erroPlanilha) b.appendChild(el('div', 'g-aviso', d.erroPlanilha));
  const grade = el('div', 'imp-grade');
  IMP_DEF.forEach(([k, nome, icone, onde]) => {
    const info = d && d.bases ? d.bases[k] : null, st = imp.st[k];
    const c = el('section', 'imp-card'); c.setAttribute('aria-label', nome);
    const h = el('div', 'imp-h'); const ic1 = el('span', 'imp-ic'); ic1.innerHTML = ic(icone); h.appendChild(ic1);
    const tt = el('div', 'imp-tt'); tt.appendChild(el('b', '', nome)); tt.appendChild(el('small', '', info ? (info.erro || 'Aba ' + info.aba + ' · ' + (info.linhas || 0) + ' linhas · atualizada ' + impQuando(info.hora)) : '—')); h.appendChild(tt);
    c.appendChild(h);
    c.appendChild(el('p', 'imp-onde', onde));
    const bt = el('button', 'btn pri imp-bt'); bt.type = 'button'; bt.innerHTML = ic('upl'); bt.appendChild(document.createTextNode(' Escolher arquivo'));
    bt.disabled = impOcupado() || !!(info && info.erro) || !!(d && d.erroPlanilha);
    bt.onclick = () => impArquivo('.xlsx,.xls,.csv,.txt', false, f => impBase(k, f));
    c.appendChild(bt);
    impStatus(c, st);
    grade.appendChild(c);
  });
  // banco de horas
  const c = el('section', 'imp-card'); c.setAttribute('aria-label', 'Banco de horas');
  const h = el('div', 'imp-h'); const ic1 = el('span', 'imp-ic'); ic1.innerHTML = ic('hourglass'); h.appendChild(ic1);
  const tt = el('div', 'imp-tt'); tt.appendChild(el('b', '', 'Banco de horas')); tt.appendChild(el('small', '', d ? (d.erroBh || (d.bh.length + (d.bh.length === 1 ? ' relatório' : ' relatórios') + ' na pasta BH')) : '—')); h.appendChild(tt);
  c.appendChild(h);
  c.appendChild(el('p', 'imp-onde', 'Fortes Ponto › "Resumo do Banco de Horas", um arquivo por empresa (.xls ou .xlsx). O relatório anterior da mesma empresa vai para a lixeira do Drive.'));
  if (d && d.bh && d.bh.length) {
    const ul = el('ul', 'imp-bh');
    d.bh.forEach(x => { const li = el('li'); li.appendChild(el('b', '', x.empresa ? tc(x.empresa) : x.nome)); li.appendChild(el('small', '', 'atualizado ' + impQuando(x.hora))); ul.appendChild(li); });
    c.appendChild(ul);
  }
  const bt = el('button', 'btn pri imp-bt'); bt.type = 'button'; bt.innerHTML = ic('upl'); bt.appendChild(document.createTextNode(' Escolher relatórios'));
  bt.disabled = impOcupado() || !!(d && d.erroBh);
  bt.onclick = () => impArquivo('.xls,.xlsx', true, impBh);
  c.appendChild(bt);
  impStatus(c, imp.st.bh);
  grade.appendChild(c);
  b.appendChild(grade);
  b.appendChild(el('p', 'imp-nota', 'Igual à rotina manual: a aba é limpa por inteiro e o arquivo é gravado com o cabeçalho. O app confere se as colunas estão na ordem de sempre antes de limpar. Cada importação fica registrada na Auditoria.'));
}
