/* ----- utilidades ----- */
// abre um diálogo: o foco vai para o título e volta para quem abriu ao fechar (Esc fecha, nativo do <dialog>)
/* Diálogos: <dialog> nativo + (1) fallback para navegadores sem showModal, (2) bloqueio da rolagem do fundo
   (iOS Safari rola o fundo por trás), (3) armadilha de foco com Tab, (4) altura que acompanha o teclado (visualViewport). */
(function polyfillDialog() {
  if (typeof HTMLDialogElement === 'function' && HTMLDialogElement.prototype.showModal) return;
  document.querySelectorAll('dialog').forEach(d => {
    Object.defineProperty(d, 'open', { get() { return this.hasAttribute('open'); } });
    d.showModal = function () { this.setAttribute('open', ''); this.classList.add('dlg-poly'); };
    d.close = function () { if (!this.hasAttribute('open')) return; this.removeAttribute('open'); this.classList.remove('dlg-poly'); this.dispatchEvent(new Event('close')); };
    d.addEventListener('submit', e => { const f = e.target; if (f && f.getAttribute && f.getAttribute('method') === 'dialog') setTimeout(() => d.close(), 0); });
  });
  document.addEventListener('keydown', e => {                      // Esc fecha o diálogo do topo (o nativo já faz isso sozinho)
    if (e.key !== 'Escape') return;
    const abertos = document.querySelectorAll('dialog[open]'), d = abertos[abertos.length - 1];
    if (d) { const c = new Event('cancel', { cancelable: true }); d.dispatchEvent(c); if (!c.defaultPrevented) d.close(); }
  });
})();
/* 7.9: formulários "method=dialog" (Filtros, Equipes, Período...) fecham sempre do mesmo jeito em todos os aparelhos.
   Alguns navegadores (WebViews antigos, apps instalados em certos Android) não suportam method=dialog e RECARREGAVAM a
   página ao tocar em "Aplicar", perdendo o filtro. Aqui o envio é sempre interceptado: as ações de cada formulário rodam
   (são ouvidas antes, no próprio form) e depois o diálogo é fechado por código, sem navegar. */
document.addEventListener('submit', e => {
  const f = e.target;
  if (!f || !f.getAttribute || f.getAttribute('method') !== 'dialog') return;
  e.preventDefault();
  const d = f.closest('dialog');
  const v = e.submitter && e.submitter.value != null ? e.submitter.value : '';
  if (d && d.open) { try { d.close(v); } catch (_) { d.close(); } }
});
/* 7.9: aviso rápido no rodapé ("Filtros aplicados..."), some sozinho */
function toastRapido(msg) {
  let t = $('toastRap');
  if (!t) { t = el('div', 'toast-rap'); t.id = 'toastRap'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('on');
  clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 2600);
}
let travaY = 0;
function travarFundo() {
  if (document.body.classList.contains('dlg-trava')) return;
  travaY = window.scrollY; document.body.style.top = (-travaY) + 'px'; document.body.classList.add('dlg-trava');
}
function soltarFundo() {
  if (!document.body.classList.contains('dlg-trava')) return;
  document.body.classList.remove('dlg-trava'); document.body.style.top = ''; window.scrollTo(0, travaY);   // volta à mesma posição
}
document.addEventListener('keydown', e => {                          // Tab fica dentro do diálogo aberto
  if (e.key !== 'Tab') return;
  const abertos = document.querySelectorAll('dialog[open]'), d = abertos[abertos.length - 1];
  if (!d) return;
  const f = Array.prototype.filter.call(d.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'), x => !x.hidden && (x.offsetParent !== null || x === document.activeElement));
  if (!f.length) { e.preventDefault(); return; }
  const a = f[0], z = f[f.length - 1], ativo = document.activeElement, dentro = d.contains(ativo);
  if (e.shiftKey && (ativo === a || !dentro)) { e.preventDefault(); z.focus(); }
  else if (!e.shiftKey && (ativo === z || !dentro)) { e.preventDefault(); a.focus(); }
});
if (window.visualViewport) {                                         // teclado aberto: o diálogo encolhe para o campo continuar visível
  const vv = () => document.documentElement.style.setProperty('--vh', window.visualViewport.height + 'px');
  window.visualViewport.addEventListener('resize', vv); vv();
}
/* 7.2: Escala, Buscar protocolo e Tipos de OS abrem como PÁGINA (igual a Produção, Backlog e Roteirizador):
   ocupam a área da tela, o menu lateral continua ativo e sem fundo escurecido. Sair = escolher outra tela no menu
   ou na barra inferior. */
const PAGINAS = { dlgEscala: 'esc', dlgRastreio: 'busca', dlgTipos: 'tipos', dlgGps: 'gps', dlgPremio: 'premio', dlgBh: 'bh', dlgImp: 'imp', dlgMsg: 'msg' };   // 8.14: Premiação e Saldo BH
const paginaAtual = () => document.body.classList.contains('v-pg') ? (PAGINAS[document.body.dataset.pg] || '') : '';
function abrirPagina(d) {
  document.querySelectorAll('dialog[open]').forEach(x => { if (x !== d) x.close(); });
  if (!d.querySelector('.pg-logo')) {                                    // mesma marca do topo das outras telas
    const top = d.querySelector('.esc-top'), im = document.createElement('img');
    im.className = 'pg-logo'; im.src = 'icons/curujito-96.webp'; im.alt = ''; im.setAttribute('aria-hidden', 'true');
    if (top) top.insertBefore(im, top.firstChild);
  }
  document.body.classList.add('v-pg'); document.body.dataset.pg = d.id;
  if (!d.open) d.show();
  window.scrollTo(0, 0); d.scrollTop = 0;
  if (typeof sideAtualizar === 'function') sideAtualizar();
  if (typeof bnavAtualizar === 'function') bnavAtualizar();
  if (typeof tituloAba === 'function') tituloAba();
  const t = d.querySelector('h2, h1'); if (t) { t.tabIndex = -1; try { t.focus({ preventScroll: true }); } catch (_) {} }
}
function sairPagina() {
  if (!document.body.classList.contains('v-pg')) return;
  document.body.classList.remove('v-pg'); delete document.body.dataset.pg;
  document.querySelectorAll('dialog.dlg-esc[open]').forEach(x => x.close());
}
document.querySelectorAll('dialog.dlg-esc').forEach(d => d.addEventListener('close', () => {
  if (document.body.dataset.pg === d.id) { document.body.classList.remove('v-pg'); delete document.body.dataset.pg; }
  if (typeof sideAtualizar === 'function') sideAtualizar();
  if (typeof bnavAtualizar === 'function') bnavAtualizar();
}));
function abrirDlg(d, opener) {
  const de = opener || document.activeElement;
  d._opener = de && de !== document.body && de !== document.documentElement ? de : null;
  if (!d.open) d.showModal();
  document.body.classList.add('dlg-aberto'); travarFundo();
  const t = d.querySelector('h2, h1');
  if (t && !d.querySelector('[autofocus]')) { t.tabIndex = -1; try { t.focus({ preventScroll: true }); } catch (_) {} }
}
document.querySelectorAll('dialog').forEach(d => d.addEventListener('close', () => {
  if (!document.querySelector('dialog[open]')) { document.body.classList.remove('dlg-aberto'); soltarFundo(); }
  const o = d._opener; d._opener = null;
  if (o && document.contains(o)) { try { o.focus({ preventScroll: true }); } catch (_) {} }
}));
const semAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const nk = s => semAcento(s).trim().replace(/\s+/g, ' ');
const MIN = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
const papel = () => (state.user && state.user.papel) || '';
const ehTec = () => papel() === 'tecnico';
const PAPEL_N = { tecnico: 'Técnico', supervisor: 'Supervisor', controlador: 'Controlador', coordenador: 'Coordenador' };
const supsPadrao = () => (papel() === 'supervisor' || papel() === 'controlador') && state.user.supervisor ? [nk(state.user.supervisor)] : [];   // controlador: a equipe do supervisor dele
const mesmoSet = (a, b) => a.length === b.length && a.slice().sort().join('|') === b.slice().sort().join('|');
const supKey = () => 'dp_sups_' + nk(state.cred ? state.cred.login : '');
// 5.7: supervisor pode ver outras equipes; 8.15: escolha por página (js/outras.js); na Produção vira state.outras/state.sups
const outrasKey = () => 'dp_outras_' + nk(state.cred ? state.cred.login : '');
const veOutras = () => papel() === 'coordenador' || (papel() === 'supervisor' && !!state.outras);
// nomes bonitos a partir das chaves selecionadas
function supResumo(chaves, lista) {
  const nomes = (chaves || []).map(k => { const f = (lista || []).find(n => nk(n) === k); return tc(f || k); });
  return nomes.length <= 2 ? nomes.join(', ') : nomes.length + ' equipes';
}
function definirUsuario(u) {
  if (!u) return;
  const ant = state.user, mudou = !ant || ant.nome !== u.nome || ant.papel !== u.papel;
  state.user = u;
  $('acessBtn').hidden = $('bAcessBtn').hidden = !(u.papel === 'supervisor' || u.papel === 'coordenador');   // quem está logado: só supervisor e coordenador
  ['p-tec', 'p-sup', 'p-coord'].forEach(c => document.body.classList.remove(c));
  document.body.classList.add({ tecnico: 'p-tec', supervisor: 'p-sup', coordenador: 'p-coord' }[u.papel] || 'p-sup');
  if (!mudou) return;
  const sv = store.get(supKey(), null);
  state.outras = u.papel === 'supervisor' && typeof outrasOn === 'function' && outrasOn('prod');     // 8.15: o botão da Produção
  state.sups = u.papel === 'tecnico' ? [] : u.papel === 'supervisor' ? (state.outras ? outrasSups('prod') : supsPadrao()) : (Array.isArray(sv) ? sv : supsPadrao());
  if (ant || u.papel === 'tecnico') bl.f.sup = '';
  if (ant) { bl.dados = null; bl.itens = []; bl.itensAbertos = []; bl.modo = 'abertas'; }
}
const tc = s => String(s || '').toLowerCase().replace(/(^|\s)(\S)(\S*)/g, (m, a, b, c) => a + (a && MIN.has(b + c) ? b + c : b.toUpperCase() + c));
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

// Todas as chamadas ao Apps Script são POST (JSON enviado como text/plain para não gerar preflight). Login e senha nunca vão na URL.
/* 7.0: "Atualizar" (botão ou puxar para atualizar) liga o modo fresco por alguns segundos: os pedidos desse período vão com
   fresco=1 e o servidor relê TODAS as abas da planilha (técnico ativado/desativado, escala, metas...) em vez do cache dele. */
let frescoAte = 0;
const pedirFresco = () => { frescoAte = Date.now() + 12000; };
async function postar(q, ms) {
  const corpo = {}; if (q instanceof URLSearchParams) q.forEach((v, k) => { corpo[k] = v; }); else Object.assign(corpo, q);
  if (Date.now() < frescoAte && corpo.acao && corpo.acao !== 'login' && corpo.acao !== 'sair') corpo.fresco = '1';
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms || 45000);
  try {
    const r = await fetch(SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corpo), signal: ctl.signal, cache: 'no-store', redirect: 'follow' });
    const j = await r.json();
    checarApi(j, corpo.acao);
    return j;
  } finally { clearTimeout(t); }
}
/* 7.1: confere se app e servidor estão na mesma versão do contrato. Durante a publicação (servidor novo e app antigo, ou o
   contrário) aparece um aviso claro em vez de "erro de login". */
// 7.8: o aviso "servidor sendo atualizado" só aparece quando falha algo ESSENCIAL (login, Produção, Backlog);
// funções extras (Curva do dia, minigráficos, histórico...) apenas ficam ocultas com o servidor antigo.
const ACOES_ESSENCIAIS = { login: 1, montar: 1, backlog: 1 };
let apiAvisoFechadoEm = 0;
function checarApi(j, acao) {
  if (!j || typeof j !== 'object') return;
  const sv = Number(j.api) || 1;
  if (sv === API_VER) { avisoApi(''); return; }
  if (sv > API_VER) { avisoApi('app'); return; }
  const essencial = ACOES_ESSENCIAIS[String(acao || 'montar')] === 1;
  if (!j.ok && essencial && Date.now() - apiAvisoFechadoEm > 5 * 60000) avisoApi('servidor');
}
function avisoApi(tipo) {
  let b = $('apiBar');
  if (!tipo) { if (b) b.remove(); return; }
  if (b && b.dataset.t === tipo) return;
  if (!b) { b = el('div', 'upd-bar api-bar'); b.id = 'apiBar'; b.setAttribute('role', 'alert'); document.body.appendChild(b); }
  b.dataset.t = tipo; b.innerHTML = '';
  if (tipo === 'app') {
    b.appendChild(el('span', '', 'O sistema foi atualizado. Atualize o app para continuar.'));
    const bt = el('button', 'btn pri', 'Atualizar app'); bt.type = 'button';
    bt.onclick = () => { if (typeof atualizarVersao === 'function') atualizarVersao(); else location.reload(); };
    b.appendChild(bt);
  } else {
    b.appendChild(el('span', '', 'O servidor está sendo atualizado. Tente de novo em alguns minutos.'));
    const fechar = () => { apiAvisoFechadoEm = Date.now(); if (b.parentNode) b.remove(); };
    const bt = el('button', 'btn', 'OK'); bt.type = 'button'; bt.onclick = fechar; b.appendChild(bt);
    clearTimeout(b._t); b._t = setTimeout(fechar, 10000);                 // some sozinho em 10 s
  }
}
// respostas especiais do servidor: sessão vencida volta ao login; troca de senha obrigatória abre o diálogo. Devolve true se tratou.
function tratarEspecial(j) {
  if (j && (j.sessao || j.login)) { sair(MSG_SESSAO); return true; }
  if (j && j.trocar) { abrirTrocarSenha(); return true; }
  if (j && j.auth) { pedirCodigo(j.error); return true; }
  return false;
}

async function resolverUrl() {
  // se o link CSV é o próprio endereço do app (nada a resolver), não faz um pedido extra ao Apps Script a cada chamada
  if (URL_CSV === URL_PADRAO) { if (urlValida(URL_PADRAO)) SCRIPT_URL = URL_PADRAO; return; }
  if (!URL_CSV.startsWith('https://')) { if (urlValida(URL_PADRAO)) SCRIPT_URL = URL_PADRAO; return; }
  try {
    const r = await fetch(URL_CSV + (URL_CSV.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' });
    const linha = (await r.text()).split('\n')[1] || '';
    const u = linha.split(',')[0].split('"').join('').trim();
    if (urlValida(u)) { SCRIPT_URL = u; store.set(K.url, u); return; }
  } catch (_) {}
  const salvo = store.get(K.url, '');
  if (urlValida(salvo)) SCRIPT_URL = salvo;
}

/* ----- botão Fechar no canto superior direito de todos os diálogos -----
   Barra fixa no topo do diálogo (continua visível ao rolar). Fora: troca obrigatória de senha e código de acesso (não podem ser dispensados). */
document.querySelectorAll('dialog').forEach(d => {
  if (d.id === 'dlgTrocar' || d.id === 'dlgCodigo' || d.id === 'dlgFiltro' || d.id === 'dlgBFiltro') return;   // Filtros e Equipes têm o próprio X no cabeçalho
  const corpo = d.querySelector('.dlg'); if (!corpo) return;
  const bar = document.createElement('div'); bar.className = 'dlg-bar';
  const x = document.createElement('button'); x.type = 'button'; x.className = 'dlg-x';
  x.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-close"/></svg>'; x.appendChild(document.createTextNode('Fechar'));
  x.addEventListener('click', () => d.close());
  bar.appendChild(x); corpo.insertBefore(bar, corpo.firstChild);
});

/* ----- protocolo copiável: um toque (ou Enter) copia só o número, sem abrir o cartão; mostra "Copiado" por um instante ----- */
function protoCopiavel(no, id) {
  const v = String(id == null ? '' : id).trim();
  if (!v || v === '—') return no;
  no.classList.add('proto-cp'); no.setAttribute('role', 'button'); no.tabIndex = 0;
  no.title = 'Toque para copiar o protocolo'; no.setAttribute('aria-label', 'Protocolo ' + v + '. Toque para copiar');
  const copiar = async e => {
    e.stopPropagation(); e.preventDefault();
    if (no._t) return;                                         // já mostrando o retorno do toque anterior
    const ok = await copiarTexto(v), orig = Array.from(no.childNodes);
    no.textContent = ok ? 'Copiado ✓' : 'Não copiou'; no.classList.add(ok ? 'copiado' : 'nao');
    no._t = setTimeout(() => { no.textContent = ''; orig.forEach(n => no.appendChild(n)); no.classList.remove('copiado', 'nao'); no._t = null; }, 1300);
  };
  no.addEventListener('click', copiar);
  no.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') copiar(e); });
  return no;
}

/* ----- texto padrão da OS (usado por Copiar e por Encaminhar) e envio pelo WhatsApp -----
   o = { id, tipo, emp, cli, end, bai, cid, pz, st, atr, tec, pr }  (pr = pedido de prioridade, se houver) */
function osTexto(o) {
  const end = [o.end, o.bai ? tc(o.bai) : '', o.cid ? tc(o.cid) : ''].filter(Boolean).join(', ');
  const L = ['*OS ' + o.id + '*', ''];
  if (o.atr) L.push('*⚠️ OS EM ATRASO, PRIORIZAR!*', '');     // aviso no topo de toda OS atrasada (Copiar, Encaminhar e lista)
  L.push(
    'Tipo: ' + (o.tipo || '-'),
    'Status: ' + (o.st || '-'),
    'Prazo: ' + (fmtDH(o.pz) || '-'),
    'Atraso: ' + (o.atr ? 'Sim' : 'Não'), '',
    'Cliente: ' + (o.cli ? tc(o.cli) : '-'),
    'Endereço: ' + (end || '-'), '',
    'Técnico: ' + (o.tec ? tc(o.tec) : 'Sem responsável'));
  if (o.pr) {
    L.push('', '*PRIORIDADE*');
    if (o.pr.jus) L.push('Justificativa: ' + o.pr.jus);
    if (o.pr.sol) L.push('Pedido por: ' + o.pr.sol + (o.pr.set ? ' (' + o.pr.set + ')' : ''));
    else if (o.pr.set) L.push('Setor: ' + o.pr.set);
  }
  return L.join('\n');
}
const SEP_OS = '\n\n――――――――――\n\n';
/* 8.5: mensagem de várias OS (Encaminhar / Enviar prioridades): saudação no topo, o que é igual em todas vai uma vez só
   no cabeçalho (técnico, tipo, status, aviso de atraso) e cada OS leva só o que muda. Uma OS sozinha usa o mesmo formato. */
// 8.9: quando a OS foi remarcada: "hoje às 09:40" ou "12/12 às 16:05" (horário de Fortaleza)
function fmtRemarc(ms) {
  if (!ms) return '';
  const fmt = (d, o) => new Intl.DateTimeFormat('pt-BR', Object.assign({ timeZone: 'America/Fortaleza' }, o)).format(d);
  const D = { day: '2-digit', month: '2-digit', year: 'numeric' }, dia = fmt(new Date(ms), D);
  return (dia === fmt(new Date(), D) ? 'hoje' : dia.slice(0, 5)) + ' às ' + fmt(new Date(ms), { hour: '2-digit', minute: '2-digit', hour12: false });
}
const remarcHoje = ms => !!ms && fmtRemarc(ms).indexOf('hoje') === 0;
function saudacao(d) { const h = (d || new Date()).getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; }
function listaTexto(arr, titulo, parte, total) {
  const n = arr.length, igual = f => n > 1 && arr.every(o => (o[f] || '') === (arr[0][f] || '')) && !!arr[0][f];
  const umTec = arr.every(o => (o.tec || '') === (arr[0].tec || '')), tec = umTec ? arr[0].tec : '';
  const tipoC = igual('tipo'), stC = igual('st'), ehPrio = /prioridade/i.test(titulo || '');
  const nAtr = arr.filter(o => o.atr).length, L = [];
  if (!parte || parte === 1) L.push(saudacao() + (tec ? ', Dr ' + tc(String(tec).trim().split(/\s+/)[0]) : '') + '!', '');
  L.push('*' + titulo + '* (' + n + ' OS' + ')' + (total > 1 ? ' · parte ' + parte + ' de ' + total : ''));
  if (nAtr) L.push('*⚠️ ' + (nAtr === n ? (n === 1 ? 'OS em atraso' : 'Todas em atraso') : nAtr + (nAtr === 1 ? ' em atraso' : ' em atraso')) + ', priorizar!*');
  const cab = [];
  if (umTec) cab.push('Técnico: ' + (tec ? tc(tec) : 'Sem responsável'));
  if (tipoC) cab.push('Tipo: ' + arr[0].tipo);
  if (stC) cab.push('Status: ' + arr[0].st);
  if (cab.length) L.push('', ...cab);
  const blocos = arr.map((o, i) => {
    const end = [o.end, o.bai ? tc(o.bai) : '', o.cid ? tc(o.cid) : ''].filter(Boolean).join(', ');
    const B = ['*' + (n > 1 ? (i + 1) + '. ' : '') + 'OS ' + o.id + '*' + (o.atr && nAtr < n ? ' · ⚠️ *Em atraso*' : '')];
    if (!tipoC) B.push('Tipo: ' + (o.tipo || '-'));
    if (!stC) B.push('Status: ' + (o.st || '-'));
    B.push('Prazo: ' + (fmtDH(o.pz) || '-'), 'Cliente: ' + (o.cli ? tc(o.cli) : '-'), 'Endereço: ' + (end || '-'));
    if (!umTec) B.push('Técnico: ' + (o.tec ? tc(o.tec) : 'Sem responsável'));
    if (o.pr) {
      if (!ehPrio) B.push('⭐ *Prioridade*');
      if (o.pr.jus) B.push('Justificativa: ' + o.pr.jus);
      if (o.pr.sol) B.push('Pedido por: ' + o.pr.sol + (o.pr.set ? ' (' + o.pr.set + ')' : ''));
      else if (o.pr.set) B.push('Setor: ' + o.pr.set);
    }
    return B.join('\n');
  });
  return L.join('\n') + SEP_OS + blocos.join(SEP_OS);
}
function telWa(v) { const d = String(v || '').replace(/\D/g, ''); return d.length < 10 ? '' : d.length <= 11 ? '55' + d : d; }
/* ----- 4.9: como abrir o WhatsApp (pergunta só na primeira vez; depois abre direto na conversa do técnico) -----
   'app' = WhatsApp Desktop / aplicativo do celular (whatsapp://) · 'web' = WhatsApp Web no navegador (sempre na mesma aba) */
const WA_K = 'dp_wa_modo';
const waModo = () => { const v = store.get(WA_K, ''); return v === 'app' || v === 'web' ? v : ''; };
const waUrl = (tel, t) => {
  const q = 'phone=' + tel + '&text=' + encodeURIComponent(t);
  const m = waModo();
  return m === 'app' ? 'whatsapp://send?' + q : m === 'web' ? 'https://web.whatsapp.com/send?' + q : 'https://wa.me/' + tel + '?text=' + encodeURIComponent(t);
};
function abrirLink(url) { const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); }
function abrirWa(tel, t) {
  const m = waModo();
  if (!m) { escolherWa(() => abrirWa(tel, t)); return; }
  const url = waUrl(tel, t);
  if (m === 'app') { const a = document.createElement('a'); a.href = url; document.body.appendChild(a); a.click(); a.remove(); }   // abre o aplicativo já na conversa
  else { const w = window.open(url, 'pp-whatsapp'); if (!w) abrirLink(url); }                                              // WhatsApp Web: reaproveita a mesma aba
}
// liga um link <a> ao WhatsApp: o href fica para acessibilidade, o clique respeita a escolha (e pergunta na primeira vez)
function linkWa(a, tel, t) {
  a.href = waUrl(tel, t); a.rel = 'noopener';
  a.addEventListener('click', e => { e.preventDefault(); abrirWa(tel, t); });
  return a;
}
let waDepois = null;
function escolherWa(depois) {
  waDepois = typeof depois === 'function' ? depois : null;
  const m = waModo();
  document.querySelectorAll('#dlgWa [data-wa]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.wa === m)));
  $('waSub').textContent = waDepois ? 'Escolha uma vez. Nas próximas, o Encaminhar abre direto na conversa do técnico.' : 'Como o Encaminhar deve abrir o WhatsApp neste aparelho.';
  abrirDlg($('dlgWa'));
}
document.querySelectorAll('#dlgWa [data-wa]').forEach(b => b.addEventListener('click', () => {
  store.set(WA_K, b.dataset.wa); waMenuAtualizar();
  const f = waDepois; waDepois = null; $('dlgWa').close();
  if (f) f();                                    // ainda é o toque do usuário: o navegador deixa abrir o WhatsApp
}));
$('dlgWa').addEventListener('close', () => { waDepois = null; });
function waMenuAtualizar() {
  const m = waModo();
  document.querySelectorAll('.wabtn small').forEach(s => { s.textContent = m === 'app' ? 'Aplicativo (Desktop / celular)' : m === 'web' ? 'WhatsApp Web (navegador)' : 'Perguntar no próximo envio'; });
}
document.querySelectorAll('.wabtn').forEach(b => b.addEventListener('click', () => escolherWa(null)));
waMenuAtualizar();
const WA_MAX = 3000;           // caracteres por mensagem (o link do WhatsApp tem limite de tamanho)
function dividirOS(arr, titulo) {
  const partes = []; let cur = [], tam = 0;
  arr.forEach(o => { const n = osTexto(o).length + SEP_OS.length; if (cur.length && tam + n > WA_MAX) { partes.push(cur); cur = []; tam = 0; } cur.push(o); tam += n; });
  if (cur.length) partes.push(cur);
  return partes.map((p, i) => listaTexto(p, titulo, i + 1, partes.length));
}
/* grupos = [{ nome, tel, itens: [o] }] (um grupo por técnico). Um técnico só e com contato: abre o WhatsApp direto; senão mostra a lista para escolher.
   6.7: tela nova: resumo (OS, técnicos, sem contato) e um cartão por técnico com iniciais, quantidade, situação do contato,
   botão do WhatsApp (dividido em partes quando a mensagem é grande) e Copiar texto. */
function encResumo(grupos) {
  const r = $('encResumo'); r.innerHTML = '';
  const nOS = grupos.reduce((a, g) => a + g.itens.length, 0), sem = grupos.filter(g => !telWa(g.tel)).length;
  const it = (i, v, n, c) => { const s = el('span', 'enc-rs' + (c ? ' ' + c : '')); s.innerHTML = ic(i); s.appendChild(el('b', '', String(v))); s.appendChild(document.createTextNode(n)); r.appendChild(s); };
  it('list', nOS, nOS === 1 ? ' OS' : ' OS');
  it('wrench', grupos.length, grupos.length === 1 ? ' técnico' : ' técnicos');
  if (sem) it('alert', sem, ' sem contato', 'bad');
}
function encCabeca(g, tel, info) {
  const h = el('div', 'enc-ch');
  const av = el('span', 'enc-av', g.nome ? iniciais(g.nome) : '?'); h.appendChild(av);
  const nb = el('div', 'enc-nb'); nb.appendChild(el('b', '', g.nome ? tc(g.nome) : 'Sem técnico'));
  const sb = el('span', 'enc-ct' + (tel ? ' ok' : ' bad')); sb.innerHTML = ic(tel ? 'chat' : 'alert');
  sb.appendChild(document.createTextNode(tel ? 'WhatsApp cadastrado' : g.nome ? 'Sem contato cadastrado' : 'Sem técnico responsável')); nb.appendChild(sb);
  h.appendChild(nb);
  if (info) h.appendChild(info);
  return h;
}
function encBotoes(acts, tel, textos, rotulo) {
  acts.innerHTML = '';
  if (tel) textos.forEach((t, i) => {
    const a = el('a', 'oact wa'); a.innerHTML = ic('chat'); a.appendChild(document.createTextNode(textos.length > 1 ? 'Parte ' + (i + 1) + ' de ' + textos.length : rotulo));
    linkWa(a, tel, t); acts.appendChild(a);
  });
  const cp = el('button', 'oact cp'); cp.type = 'button'; cp.innerHTML = ic('copy'); const tx = document.createTextNode('Copiar texto'); cp.appendChild(tx);
  cp.title = 'Copiar a mensagem para colar onde quiser';
  cp.onclick = async () => { const ok = await copiarTexto(textos.join('\n\n')); tx.nodeValue = ok ? 'Copiado' : 'Não copiou'; cp.classList.toggle('feito', ok); setTimeout(() => { tx.nodeValue = 'Copiar texto'; cp.classList.remove('feito'); }, 1800); };
  acts.appendChild(cp);
}
function encaminhar(grupos, titulo) {
  grupos = grupos.filter(g => g.itens.length);
  if (!grupos.length) return;
  const pronto = grupos.map(g => ({ g: g, tel: telWa(g.tel), textos: dividirOS(g.itens, titulo) }));
  if (pronto.length === 1 && pronto[0].tel && pronto[0].textos.length === 1) { abrirWa(pronto[0].tel, pronto[0].textos[0]); return; }
  const box = $('encLista'); box.innerHTML = '';
  $('encTit').textContent = 'Encaminhar';
  $('encSub').textContent = pronto.length === 1 ? 'Escolha como enviar.' : 'As OS são de mais de um técnico: cada um recebe só as dele.';
  encResumo(grupos);
  pronto.slice().sort((a, b) => (!a.tel) - (!b.tel) || b.g.itens.length - a.g.itens.length).forEach(p => {
    const card = el('div', 'enc-card' + (p.tel ? '' : ' sem'));
    const qt = el('span', 'enc-qt', p.g.itens.length + (p.g.itens.length === 1 ? ' OS' : ' OS'));
    card.appendChild(encCabeca(p.g, p.tel, qt));
    const acts = el('div', 'enc-acts'); encBotoes(acts, p.tel, p.textos, 'Enviar pelo WhatsApp'); card.appendChild(acts);
    box.appendChild(card);
  });
  abrirDlg($('dlgEnc'));
}
// agrupa OS por técnico: itens = [{ o: objeto da osTexto, tec, tel }]
function gruposPorTec(itens) {
  const m = new Map();
  itens.forEach(x => { const k = nk(x.tec) || '_'; let g = m.get(k); if (!g) { g = { nome: x.tec || '', tel: x.tel || '', itens: [] }; m.set(k, g); } if (!g.tel && x.tel) g.tel = x.tel; g.itens.push(x.o); });
  return Array.from(m.values());
}
// botão "Encaminhar" (pílula verde). fn() devolve { grupos, titulo } na hora do clique
function botaoEncaminhar(cls, fn) {
  const b = el('button', cls); b.type = 'button'; b.innerHTML = ic('chat'); b.appendChild(document.createTextNode('Encaminhar'));
  b.title = 'Encaminhar pelo WhatsApp do técnico responsável';
  b.onclick = () => { const r = fn(); if (!r) return; if (r.opcoes) encaminharOpcoes(r.grupos, r.titulo); else encaminhar(r.grupos, r.titulo); };
  return b;
}
$('encFechar').onclick = () => $('dlgEnc').close();
// botão Encaminhar na barra superior de um diálogo (fn = null remove)
/* 8.9: Encaminhar com as mesmas opções do Backlog (Todas, Prioridades, Em atraso, Vencendo 1h–4h) a partir de grupos prontos.
   grupos = [{ nome, tel, itens: [o] }] com o = osTexto (atr, pz em ms, pr). */
function encaminharOpcoes(grupos, titulo) {
  const agora = Date.now();
  const filtra = f => grupos.map(g => Object.assign({}, g, { itens: g.itens.filter(f) })).filter(g => g.itens.length);
  const qt = gs => gs.reduce((a, g) => a + g.itens.length, 0);
  const op = (k, n, t, f) => { const gs = f ? filtra(f) : grupos; return { k, n, titulo: t, grupos: gs, qt: qt(gs) }; };
  const ops = [op('todas', 'Todas', titulo)];
  if (state.dados && state.dados.prioOk) ops.push(op('prio', 'Prioridades', 'Prioridades pendentes', o => !!o.pr));
  ops.push(op('atr', 'Em atraso', 'OS em atraso', o => !!o.atr));
  [1, 2, 3, 4].forEach(h => ops.push(op('v' + h, 'Vencendo ' + h + 'h', 'OS vencendo em até ' + h + 'h', o => !o.atr && o.pz && o.pz > agora && o.pz - agora <= h * 3600e3)));
  encaminharSelecao(ops[0].grupos, ops[0].titulo, ops, 'todas');
}
function barraEnc(d, fn) {
  const bar = d.querySelector('.dlg-bar'); if (!bar) return;
  const v = bar.querySelector('.dlg-enc'); if (v) v.remove();
  if (fn) bar.insertBefore(botaoEncaminhar('dlg-enc', fn), bar.firstChild);
}

/* ----- Encaminhar com seleção: por técnico, escolhe todas as OS ou só algumas (ex.: prioridades) -----
   grupos = [{ nome, tel, itens: [o] }]. 6.7: cartão por técnico com "Todas", lista que abre e fecha, Enviar e Copiar texto. */
// 8.6: ops = [{ k, n, titulo, grupos, qt }] (Todas, Prioridades, Em atraso, Vencendo 1h–4h): botões no topo para trocar o que vai ser enviado
function encaminharSelecao(grupos, titulo, ops, ativo) {
  grupos = grupos.filter(g => g.itens.length);
  const ob = $('encOps'); ob.innerHTML = ''; ob.hidden = !ops;
  if (ops) ops.forEach(o => {
    const b = el('button', 'enc-op' + (o.k === ativo ? ' on' : '')); b.type = 'button'; b.disabled = !o.qt;
    b.setAttribute('aria-pressed', String(o.k === ativo));
    b.appendChild(document.createTextNode(o.n)); b.appendChild(el('b', '', String(o.qt)));
    b.onclick = () => encaminharSelecao(o.grupos, o.titulo, ops, o.k);
    ob.appendChild(b);
  });
  if (!grupos.length && !ops) return;
  const box = $('encLista'); box.innerHTML = '';
  $('encTit').textContent = !ops && /prioridade/i.test(titulo || '') ? 'Enviar prioridades' : 'Encaminhar';
  $('encSub').textContent = 'Marque as OS de cada técnico e envie pelo WhatsApp.';
  encResumo(grupos);
  if (!grupos.length) box.appendChild(el('div', 'bempty', 'Nenhuma OS nesta opção.'));
  grupos.slice().sort((a, b) => (!telWa(a.tel)) - (!telWa(b.tel)) || b.itens.length - a.itens.length).forEach(g => {
    const tel = telWa(g.tel), sel = g.itens.map(() => true);
    const card = el('div', 'enc-card enc-sel' + (tel ? '' : ' sem'));
    const lado = el('div', 'enc-lado');
    const todas = el('label', 'enc-chk enc-todas'); const ct = document.createElement('input'); ct.type = 'checkbox'; todas.appendChild(ct); todas.appendChild(document.createTextNode('Todas')); lado.appendChild(todas);
    const cont = el('span', 'enc-qt', ''); lado.appendChild(cont);
    const tg = el('button', 'enc-tg'); tg.type = 'button'; tg.innerHTML = ic('down'); tg.setAttribute('aria-label', 'Mostrar ou esconder as OS'); lado.appendChild(tg);
    card.appendChild(encCabeca(g, tel, lado));
    const lista = el('div', 'enc-itens');
    const aberto = g.itens.length <= 8; lista.hidden = !aberto; tg.setAttribute('aria-expanded', String(aberto)); card.classList.toggle('fechado', !aberto);
    tg.onclick = () => { lista.hidden = !lista.hidden; tg.setAttribute('aria-expanded', String(!lista.hidden)); card.classList.toggle('fechado', lista.hidden); };
    card.appendChild(lista);
    const acts = el('div', 'enc-acts'); card.appendChild(acts);
    const cks = g.itens.map((o, i) => {
      const lb = el('label', 'enc-chk enc-it'); const c = document.createElement('input'); c.type = 'checkbox'; c.checked = true;
      lb.appendChild(c); lb.appendChild(el('span', 'enc-os', String(o.id))); lb.appendChild(el('span', 'enc-cli', [o.cli ? tc(o.cli) : 'Cliente não informado', o.bai ? tc(o.bai) : '', o.cid ? tc(o.cid) : ''].filter(Boolean).join(' · ')));
      c.onchange = () => { sel[i] = c.checked; atualiza(); }; lista.appendChild(lb); return c;
    });
    ct.onchange = () => { cks.forEach((c, i) => { c.checked = ct.checked; sel[i] = ct.checked; }); atualiza(); };
    function atualiza() {
      const esc = g.itens.filter((_, i) => sel[i]);
      cont.textContent = esc.length + ' de ' + g.itens.length;
      ct.checked = esc.length === g.itens.length; ct.indeterminate = esc.length > 0 && esc.length < g.itens.length;
      if (!esc.length) { acts.innerHTML = ''; acts.appendChild(el('span', 'enc-sem', 'Marque ao menos uma OS')); return; }
      encBotoes(acts, tel, dividirOS(esc, titulo), 'Enviar ' + esc.length + (esc.length === 1 ? ' OS' : ' OS'));
    }
    atualiza(); box.appendChild(card);
  });
  if (!$('dlgEnc').open) abrirDlg($('dlgEnc'));
}

/* ----- 5.0: gráfico decorativo (linha com área ou barras) para os cards; a cor vem de currentColor ----- */
/* 7.1: minigráfico com dados REAIS: barras dos últimos dias (a última é hoje, ainda parcial). */
// 8.4: a mesma série como curva com área (usada no visual novo, canto inferior direito dos cards)
function serieCurvaSvg(vals) {
  const n = vals.length, mx = Math.max(1, ...vals), W = 200, H = 100;
  const pt = vals.map((v, i) => [i * W / (n - 1), H - 12 - (v / mx) * (H - 24)]);
  const cy = y => Math.min(H - 4, Math.max(4, y)).toFixed(1);
  let d = 'M' + pt[0][0].toFixed(1) + ' ' + pt[0][1].toFixed(1);
  for (let i = 0; i < n - 1; i++) {
    const p0 = pt[i - 1] || pt[i], p1 = pt[i], p2 = pt[i + 1], p3 = pt[i + 2] || p2;
    d += ' C' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + ' ' + cy(p1[1] + (p2[1] - p0[1]) / 6) + ' ' + (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + ' ' + cy(p2[1] - (p3[1] - p1[1]) / 6) + ' ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
  }
  const id = 'cg' + Math.random().toString(36).slice(2, 8);
  return '<svg class="scurva" viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".5"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>' +
    '<path d="' + d + ' V100 H0 Z" style="fill:url(#' + id + ');stroke:none"/><path d="' + d + '" style="fill:none;stroke:currentColor;stroke-width:2.6px;stroke-linecap:round;opacity:1" vector-effect="non-scaling-stroke"/></svg>';
}
function serieSvg(vals) {
  const n = vals.length, max = Math.max(1, ...vals), w = 120 / n;
  let r = '';
  vals.forEach((v, i) => {
    const h = v > 0 ? Math.max(3, v / max * 42) : 1.5;
    r += '<rect x="' + (i * w + 1.5).toFixed(1) + '" y="' + (44 - h).toFixed(1) + '" width="' + (w - 3).toFixed(1) + '" height="' + h.toFixed(1) + '" rx="2"' + (i === n - 1 ? ' class="hj"' : '') + '/>';
  });
  return '<svg viewBox="0 0 120 44" preserveAspectRatio="none" aria-hidden="true">' + r + '</svg>';
}
