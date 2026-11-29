/* ----- modo de visualização automático -----
   Desktop = tela larga (>= 900px) com mouse/trackpad, ou com altura >= 620px (tablets e notebooks touch).
   Celular (inclusive deitado) e tablet em pé estreito ficam em Mobile. */
const mqDesk = window.matchMedia('(min-width: 900px) and (pointer: fine), (min-width: 900px) and (min-height: 620px)');
function aplicarModo() {
  document.body.classList.toggle('m-desk', mqDesk.matches);
  document.body.classList.toggle('m-mob', !mqDesk.matches);
}
aplicarModo();
if (mqDesk.addEventListener) mqDesk.addEventListener('change', aplicarModo); else mqDesk.addListener(aplicarModo);

let SCRIPT_URL = URL_PADRAO;
const urlValida = u => u.startsWith('https://script.google.com/macros/s/') && u.endsWith('/exec');

const state = Object.assign(
  { periodo: 'hoje', ini: '', fim: '', cal: { dias: [], meses: [] }, ordem: 'sup', escala: '' },
  store.get(K.filtros, {})
);
state.busca = '';
state.dir = state.dir === 'asc' || state.dir === 'desc' ? state.dir : '';   // sentido da ordenação pelo cabeçalho ('' = o padrão da coluna)
state.grpFechado = new Set();       // equipes recolhidas na tabela (só na tela)
state.codigo = store.get(K.codigo, '');
/* sessão: o aparelho guarda SÓ o token e dados não sensíveis (login, nome, papel). A senha nunca é guardada.
   "Manter conectado" decide só o local (localStorage) e a validade (30 dias em vez de 12 h) do token. */
const MSG_SESSAO = 'Sua sessão expirou. Entre novamente.';
(function apagarSenhasAntigas() {                 // migração: versões anteriores guardavam a senha em texto puro
  ['dp_cred', 'dp_sessao'].forEach(k => { try { localStorage.removeItem(k); } catch (_) {} try { sessionStorage.removeItem(k); } catch (_) {} });
  try { localStorage.removeItem('dp_auto'); } catch (_) {}
})();
function lerSessaoSalva() {
  for (const st of [sessionStorage, localStorage]) {
    try {
      const o = JSON.parse(st.getItem(K.tok) || 'null');
      if (o && o.token && o.login && (!o.expira || o.expira > Date.now())) return { login: o.login, token: o.token, expira: o.expira, nome: o.nome, papel: o.papel };
    } catch (_) {}
  }
  return null;
}
function guardarSessao(s, manter) {
  apagarSessao();
  try { (manter ? localStorage : sessionStorage).setItem(K.tok, JSON.stringify(s)); } catch (_) {}
}
function apagarSessao() { try { sessionStorage.removeItem(K.tok); } catch (_) {} try { localStorage.removeItem(K.tok); } catch (_) {} }
state.cred = lerSessaoSalva();     // { login, token, expira } ou null
state.user = null;                 // { papel: tecnico | supervisor | coordenador, nome, supervisor, coordenador }
state.sups = [];                   // equipes marcadas no filtro (chaves sem acento); vazio = todas
document.body.classList.toggle('sem-login', !state.cred);
if (state.periodo === 'cal' && !((state.cal.dias || []).length + (state.cal.meses || []).length)) state.periodo = 'hoje';
state.dados = null;
state.ultimaCarga = 0;
let carregando = false;
