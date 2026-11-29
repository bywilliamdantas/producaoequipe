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
  state.sups = u.papel === 'tecnico' ? [] : (Array.isArray(sv) ? sv : supsPadrao());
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
async function postar(q, ms) {
  const corpo = {}; if (q instanceof URLSearchParams) q.forEach((v, k) => { corpo[k] = v; }); else Object.assign(corpo, q);
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms || 45000);
  try {
    const r = await fetch(SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corpo), signal: ctl.signal, cache: 'no-store', redirect: 'follow' });
    return await r.json();
  } finally { clearTimeout(t); }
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
