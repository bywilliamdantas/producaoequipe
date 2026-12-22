/* ===================== 8.19: Importar bases (gestores) =====================
   Substitui a rotina de colar as bases na planilha:
   - Encerradas de hoje (Elleven › Exportador de Dados › "[GESTÃO DE OS] Acompanhamento de solicitações concluídas V10")
     -> aba BASE CONCL VOALLE
   - Encerramentos do mês (8.22) -> aba Encerramentos da planilha do painel
   - Abertas (sistema interno › "Solicitacoes Andamento V2") -> aba BASE RELATORIO
   - Banco de horas (Fortes Ponto, "Resumo do Banco de Horas", um arquivo por empresa) -> pasta BH do Drive
   O arquivo é lido AQUI no aparelho (.xlsx, .xls ou .csv) e as linhas vão ao servidor em partes. O servidor confere as
   colunas, guarda as partes numa aba temporária e, só com o arquivo completo, troca a aba e marca a hora (8.21). */
const imp = { d: null, busy: false, erro: '', st: {} };
const IMP_LOTE = 1500;                                   // linhas por pedido
const IMP_LEITOR = 'js/importar-leitor.js';              // 8.21: lê o arquivo num processo à parte (carregado só ao importar)
const IMP_LEITOR_MS = 90000;                             // arquivo que não termina de ler nesse tempo é recusado
const IMP_DEF = [
  ['encerradas', 'Encerradas de hoje', 'tick', 'Elleven › Relatórios › Suíte › Exportador de Dados › "[GESTÃO DE OS] Acompanhamento de solicitações concluídas V10" (data de hoje nos dois campos) › Exportar.'],
  ['mes', 'Encerramentos do mês', 'calcheck', 'Relatório de concluídas do Elleven com o período do mês (do dia 1º até ontem). Troca a aba Encerramentos inteira.'],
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
// 8.21: o arquivo é lido num Web Worker, sem acesso à sessão nem à tela: um arquivo defeituoso ou malicioso não trava nem altera o app
async function impLer(arq) {
  const buf = await arq.arrayBuffer();
  return new Promise((ok, falha) => {
    const w = new Worker(IMP_LEITOR);
    const fim = (f, v) => { clearTimeout(t); w.terminate(); f(v); };
    const t = setTimeout(() => fim(falha, new Error('O arquivo demorou demais para ser lido. Exporte de novo e tente outra vez.')), IMP_LEITOR_MS);
    w.onmessage = e => e.data && e.data.ok ? fim(ok, { cab: e.data.cab, linhas: e.data.linhas }) : fim(falha, new Error((e.data && e.data.erro) || 'Não consegui ler o arquivo.'));
    w.onerror = e => { if (e.preventDefault) e.preventDefault(); fim(falha, new Error('Não consegui abrir o leitor de planilhas. Confira a internet e tente de novo.')); };
    w.postMessage({ nome: arq.name, buf: buf }, [buf]);
  });
}
// 8.21: internet oscilou = repete o mesmo pedido (o servidor reconhece a repetição); recusa do servidor não é repetida
async function impEnviar(o, ms) {
  for (let n = 0; ; n++) {
    try { return await buscarServidor(authObj(Object.assign({}, o)), ms); }
    catch (e) {
      const rede = e && (e.name === 'AbortError' || e instanceof TypeError);
      if (!rede || n >= 2) throw e;
      await new Promise(r => setTimeout(r, n ? 6000 : 2000));
    }
  }
}
/* 8.22: período do arquivo (menor e maior DT conclusão) e avisos antes de trocar a base: "hoje" e "mês" têm as MESMAS colunas,
   então escolher o arquivo no cartão errado passaria pela conferência do cabeçalho. */
function impPeriodo(cab, linhas) {
  const i = cab.findIndex(c => /^dt conclus/i.test(String(c).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim())); if (i < 0) return null;
  let de = '', ate = '';
  linhas.forEach(l => {
    const s = String(l[i] == null ? '' : l[i]); let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/), k = '';
    if (m) k = m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0'); else if ((m = s.match(/^\d{4}-\d{2}-\d{2}/))) k = m[0];
    if (!k) return; if (!de || k < de) de = k; if (k > ate) ate = k;
  });
  return de ? { de, ate } : null;
}
const impDia = k => k.slice(8) + '/' + k.slice(5, 7) + '/' + k.slice(0, 4);
const impPer = p => p.de === p.ate ? impDia(p.de) : impDia(p.de) + ' a ' + impDia(p.ate);
function impAvisos(k, per, n) {
  const av = [], d = new Date(), hoje = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  if (k === 'encerradas' && per && per.de < hoje) av.push('este arquivo tem OS de outros dias (' + impPer(per) + '). Se for a base do mês, cancele e use "Encerramentos do mês".');
  if (k === 'mes') {
    const at = imp.d && imp.d.bases && imp.d.bases.mes, p = at && at.periodo;
    if (!per) av.push('não achei datas de conclusão neste arquivo.');
    else if (p && per.de.slice(0, 7) > p.ate.slice(0, 7)) av.push('o arquivo é de um mês novo. As OS de ' + impPer(p) + ' saem do painel.');
    else if (p && (per.de > p.de || per.ate < p.ate)) av.push('a base atual vai de ' + impPer(p) + '. Os dias que não estão no arquivo saem do painel.');
    else if (at && at.linhas && n < at.linhas * 0.8) av.push('a base atual tem ' + at.linhas + ' linhas e este arquivo tem só ' + n + '.');
  }
  return av;
}
async function impBase(k, arq) {
  const st = imp.st[k] = { fase: 'lendo', msg: 'Lendo ' + arq.name + '…', pct: 0 };
  impDesenhar();
  try {
    const { cab, linhas } = await impLer(arq);
    if (!linhas.length) throw new Error('O arquivo só tem o cabeçalho, sem nenhuma OS.');
    const def = IMP_DEF.find(x => x[0] === k);
    const per = impPeriodo(cab, linhas), avs = impAvisos(k, per, linhas.length);
    if (!window.confirm('Importar ' + linhas.length + ' linhas em "' + def[1] + '"?' + (per ? '\nPeríodo do arquivo: ' + impPer(per) : '') + avs.map(x => '\n\n⚠ ATENÇÃO: ' + x).join('') + '\n\nA base atual só é trocada no fim, quando o arquivo inteiro tiver chegado.')) { delete imp.st[k]; impDesenhar(); return; }
    st.fase = 'enviando'; st.msg = 'Enviando 0 de ' + linhas.length + '…'; impDesenhar();
    let r = await impEnviar({ acao: 'importar', modo: 'inicio', base: k, cab: cab, total: linhas.length, linhas: linhas.slice(0, IMP_LOTE) }, 180000);
    const job = r.job;
    let feitas = r.gravadas;
    while (feitas < linhas.length) {
      st.pct = Math.round(feitas / linhas.length * 100); st.msg = 'Enviando ' + feitas + ' de ' + linhas.length + '…'; impDesenhar();
      r = await impEnviar({ acao: 'importar', modo: 'parte', base: k, job: job, desde: feitas, linhas: linhas.slice(feitas, feitas + IMP_LOTE) }, 180000);
      feitas = r.gravadas;
    }
    st.pct = 100; st.msg = 'Arquivo completo. Trocando a base…'; impDesenhar();
    r = await impEnviar({ acao: 'importar', modo: 'fim', base: k, job: job }, 300000);
    imp.st[k] = { fase: 'ok', msg: r.linhas + ' linhas gravadas às ' + fmtDH(r.hora).slice(11) + '. O painel passa a usar a base nova em até 1 a 2 minutos.' };
    impCarregar();
    if (typeof pedirFresco === 'function') pedirFresco();
  } catch (e) {
    const rede = e && (e.name === 'AbortError' || e instanceof TypeError), naTroca = st.pct === 100;
    imp.st[k] = { fase: 'erro', msg: !rede ? msgErro(e)
      : naTroca ? 'A internet caiu na hora da troca, e não deu para confirmar o resultado. Toque em atualizar e confira a hora da base; se não mudou, importe de novo.'
      : 'A internet caiu durante o envio. A base anterior continua valendo. Escolha o arquivo de novo quando a conexão voltar.' };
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
    const tt = el('div', 'imp-tt'); tt.appendChild(el('b', '', nome)); tt.appendChild(el('small', '', info ? (info.erro || 'Aba ' + info.aba + ' · ' + (info.linhas || 0) + ' linhas' + (info.periodo ? ' · ' + impPer(info.periodo) : '') + (info.hora || !info.periodo ? ' · atualizada ' + impQuando(info.hora) : '')) : '—')); h.appendChild(tt);
    c.appendChild(h);
    c.appendChild(el('p', 'imp-onde', onde));
    const bt = el('button', 'btn pri imp-bt'); bt.type = 'button'; bt.innerHTML = ic('upl'); bt.appendChild(document.createTextNode(' Escolher arquivo'));
    bt.disabled = impOcupado() || !!(info && info.erro) || (k !== 'mes' && !!(d && d.erroPlanilha));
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
  b.appendChild(el('p', 'imp-nota', 'O arquivo é enviado para uma área temporária e só substitui a aba quando chega completo: se a internet cair no envio, a base anterior continua valendo. O app confere antes se as colunas estão na ordem de sempre. Cada importação fica registrada na Auditoria.'));
}
