/* ===================== 8.24: avisos na tela do técnico e lembretes de envio do gestor =====================
   Técnico: o app busca os avisos ao abrir e a cada 3 minutos; cada um pede "Estou ciente". O link ?aviso=... (WhatsApp) abre o aviso certo.
   Gestor: no horário do lembrete aparece uma faixa em qualquer tela, com a mensagem pronta para conferir. */
const avs = { l: [], t: 0, busy: false, atual: null, link: '', depois: 0, vistos: {} };
(function () {                                                                // guarda o link (o login pode vir antes) e limpa o endereço
  let v = ''; try { v = new URLSearchParams(location.search).get('aviso') || ''; if (v) sessionStorage.setItem('dp_aviso', v); else v = sessionStorage.getItem('dp_aviso') || ''; } catch (_) {}
  avs.link = /^[\w-]{8,40}$/.test(v) ? v : '';
  if (location.search.indexOf('aviso=') >= 0) { try { history.replaceState(null, '', location.pathname); } catch (_) {} }
})();
const avLimparLink = () => { avs.link = ''; try { sessionStorage.removeItem('dp_aviso'); } catch (_) {} };
async function avBuscar() {
  if (avs.busy) return; avs.busy = true; avs.t = Date.now(); const login = state.cred && state.cred.login;
  try {
    const j = await buscarServidor(authObj({ acao: 'mensagens', modo: 'meusAvisos', lote: avs.link }), 30000);
    if (!state.cred || state.cred.login !== login) return;
    avs.l = (j.avisos || []).filter(x => !x.ciente || x.lote === avs.link).sort((a, b) => (b.lote === avs.link) - (a.lote === avs.link) || a.ms - b.ms);
    if (avs.link && !avs.l.some(x => x.lote === avs.link)) avLimparLink();
    const novos = avs.l.filter(x => !x.ciente && !avs.vistos[x.lote]); novos.forEach(x => { avs.vistos[x.lote] = 1; }); if (novos.length) avs.depois = 0;
    if (document.hidden && notifLigadas()) novos.slice(0, 3).forEach(x => { try { new Notification('Aviso de ' + tc(x.quem), { body: x.tit, tag: 'aviso-' + x.lote }); } catch (_) {} });
  } catch (_) {} finally { avs.busy = false; }
  avMostrar();
}
function avMostrar() {
  let p = $('avPil'); const n = avs.l.filter(x => !x.ciente).length, d = $('dlgAviso');
  if (!avs.l.length || !ehTec()) { if (p) p.remove(); return; }
  if (d.open) return;
  if (!avs.depois && !document.querySelector('dialog[open]:not(.dlg-esc)')) { avAbrir(avs.l[0]); return; }
  if (!n) return;
  if (!p) { p = el('button', 'av-pil'); p.id = 'avPil'; p.type = 'button'; p.onclick = () => { avs.depois = 0; avMostrar(); }; document.body.appendChild(p); }
  p.innerHTML = ic('bell'); p.appendChild(document.createTextNode(n === 1 ? '1 aviso para ler' : n + ' avisos para ler'));
}
function avAbrir(x) {
  avs.atual = x; const p = $('avPil'); if (p) p.remove();
  $('avTit').textContent = x.tit; $('avSub').textContent = tc(x.quem) + ' · ' + fmtDH(x.ms) + (avs.l.length > 1 ? ' · 1 de ' + avs.l.length : ''); mgFormatar($('avTxt'), x.txt);
  $('avErro').textContent = ''; $('avOk').disabled = false; $('avOk').textContent = x.ciente ? 'Fechar' : 'Estou ciente'; $('avDepois').hidden = !!x.ciente; $('avJa').hidden = !x.ciente; if (x.ciente) $('avJa').textContent = 'Você confirmou em ' + fmtDH(x.ciente) + '.';
  if (!$('dlgAviso').open) abrirDlg($('dlgAviso'));
}
function avSeguinte() { if (avs.l.length) avAbrir(avs.l[0]); else $('dlgAviso').close(); }
$('avOk').onclick = async () => {
  const x = avs.atual, b = $('avOk'); if (!x) return;
  if (!x.ciente) {
    b.disabled = true; b.textContent = 'Confirmando…'; $('avErro').textContent = '';
    try { await buscarServidor(authObj({ acao: 'mensagens', modo: 'ciente', lote: x.lote }), 30000); }
    catch (e) { $('avErro').textContent = 'Não confirmou: ' + msgErro(e); b.disabled = false; b.textContent = 'Tentar de novo'; return; }
  }
  if (x.lote === avs.link) avLimparLink(); avs.l = avs.l.filter(y => y.lote !== x.lote); avs.atual = null; avSeguinte();
};
$('avDepois').onclick = () => $('dlgAviso').close();
$('dlgAviso').addEventListener('close', () => { avs.atual = null; avs.depois = 1; if (avs.link) avLimparLink(); avs.l = avs.l.filter(x => !x.ciente); avMostrar(); });

/* ----- lembretes do gestor ----- */
const lem = { l: [], t: 0, busy: false, user: '' };
const lemK = () => 'dp_lem_' + nk(state.cred ? state.cred.login : '');
const lemDia = () => { const d = store.get(lemK(), null); return d && d.dia === dataHoje() ? d : { dia: dataHoje(), ok: [], ate: {} }; };
function lemReceber(l) { lem.l = l || []; lem.t = Date.now(); const b = $('lemBar'); if (b && !lem.l.some(x => x.id === b.dataset.id && x.ativo)) b.remove(); }
async function lemBuscar() { if (lem.busy) return; lem.busy = true; lem.t = Date.now(); try { const j = await buscarServidor(authObj({ acao: 'mensagens', modo: 'lembretes' }), 30000); lemReceber(j.lembretes); } catch (_) {} lem.busy = false; }
function lemVer() {
  if ($('lemBar') || document.body.classList.contains('tv')) return;
  const ag = minutosAgora(), sem = new Date(dataHoje() + 'T12:00:00').getDay(), d = lemDia();
  const x = lem.l.find(y => { const h = mgMin(y.hora); return y.ativo && y.dias.includes(sem) && ag >= h && ag < h + 120 && d.ok.indexOf(y.id + y.hora) < 0 && !(d.ate[y.id] > Date.now()); });
  if (!x) return;
  const b = el('div', 'lem-bar'); b.id = 'lemBar'; b.dataset.id = x.id; b.setAttribute('role', 'alert'); b.innerHTML = ic('clock'); const t = el('span'); t.append(el('b', '', x.nome), el('small', '', 'Lembrete das ' + x.hora)); b.appendChild(t);
  const feito = () => { const y = lemDia(); y.ok.push(x.id + x.hora); store.set(lemK(), y); b.remove(); }, bt = (n, c, f) => { const y = el('button', 'btn ' + c, n); y.type = 'button'; y.onclick = f; b.appendChild(y); };
  bt('Preparar mensagem', 'pri', async () => { feito(); mg.vendoFila = false; mg.aba = 'nova'; abrirMensagens(); for (let i = 0; i < 300 && (!mg.d || mg.busy); i++) { if (mg.erro && !mg.busy) return; await new Promise(r => setTimeout(r, 200)); } if (mg.d && paginaAtual() === 'msg') mgLemPreparar(x); });
  bt('Em 10 min', '', () => { const y = lemDia(); y.ate[x.id] = Date.now() + 600000; store.set(lemK(), y); b.remove(); }); bt('Hoje não', '', feito);
  document.body.appendChild(b);
  if (document.hidden && notifLigadas()) { try { new Notification('Lembrete: ' + x.nome, { body: 'A mensagem está pronta para você conferir e enviar.', tag: 'lem-' + x.id }); } catch (_) {} }
}
/* ----- relógio ----- */
function avTique() {
  const login = state.cred && state.cred.login;
  if (!login || !state.user || document.body.classList.contains('sem-login')) { if (!login) { avs.l = []; avs.t = 0; avs.vistos = {}; lem.l = []; lem.t = 0; ['avPil', 'lemBar'].forEach(i => { const x = $(i); if (x) x.remove(); }); } return; }
  if (lem.user !== login) { lem.user = login; lem.t = 0; lem.l = []; avs.t = 0; avs.l = []; avs.vistos = {}; }
  if (ehTec()) { if (Date.now() - avs.t > 180000) avBuscar(); else avMostrar(); return; }
  if (avs.link) avLimparLink();                                        // o link é do técnico
  if (Date.now() - lem.t > 1800000) lemBuscar().then(lemVer); else lemVer();
}
setInterval(avTique, 3000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && ehTec() && Date.now() - avs.t > 20000) avs.t = 0; });
