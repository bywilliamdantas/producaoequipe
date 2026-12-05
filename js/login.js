/* ----- login (usuário + senha) ----- */
let lembrar = false;   // caixa "Manter conectado": só muda onde e por quanto tempo o TOKEN fica guardado
let enviando = false;  // bloqueia duplo envio
function loginMsg(msg, tipo) {                         // mensagem geral, acima do botão (role=alert)
  const m = $('lgMsg'); m.className = 'ln-msg' + (tipo ? ' ' + tipo : ''); m.textContent = msg || '';
  if (msg) { try { m.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (_) {} }
}
function erroCampo(id, msg) {                          // erro junto ao campo (aria-invalid + aria-describedby)
  const i = $(id), e = $(id + 'Err');
  i.setAttribute('aria-invalid', msg ? 'true' : 'false');
  if (msg) i.setAttribute('aria-describedby', id + 'Err'); else i.removeAttribute('aria-describedby');
  e.textContent = msg || ''; e.hidden = !msg;
}
function loginBotao(carregandoB) {
  const b = $('lgBtn'); b.disabled = carregandoB; b.setAttribute('aria-busy', String(carregandoB));
  b.classList.toggle('carregando', carregandoB);
  b.innerHTML = carregandoB ? '<span class="spin" aria-hidden="true"></span>Entrando…' : ic('login') + 'Entrar';
}
function loginPreencher() {                            // nada vem preenchido: a senha nunca fica guardada
  $('lgUser').value = ''; $('lgPass').value = ''; lembrar = false; $('lgKeep').checked = false;
  erroCampo('lgUser', ''); erroCampo('lgPass', ''); loginBotao(false);
}
['lgUser', 'lgPass'].forEach(id => $(id).addEventListener('input', () => { if ($(id).getAttribute('aria-invalid') === 'true') erroCampo(id, ''); }));
$('lgKeep').onchange = () => { lembrar = $('lgKeep').checked; };
$('lgForgot').onclick = () => {                  // a redefinição é feita pelo supervisor (ou coordenador)
  const h = $('lgHelp'), abrir = h.hidden;
  h.hidden = !abrir; $('lgForgot').setAttribute('aria-expanded', String(abrir));
};
$('lgEye').onclick = () => {
  const p = $('lgPass'), ver = p.type === 'password';
  p.type = ver ? 'text' : 'password';
  $('lgEye').classList.toggle('on', ver);
  $('lgEye').querySelector('use').setAttribute('href', ver ? '#i-eyeoff' : '#i-eye');
  $('lgEye').setAttribute('aria-label', ver ? 'Ocultar senha' : 'Mostrar senha');
};
function entrar(sess, usuario, trocar) {
  state.cred = sess;
  guardarSessao({ login: sess.login, token: sess.token, expira: sess.expira, nome: usuario.nome, papel: usuario.papel }, lembrar);
  definirUsuario(usuario);
  loginMsg('');
  document.body.classList.remove('sem-login');
  window.scrollTo(0, 0);
  if (trocar) abrirTrocarSenha(); else carregar();
}
$('lgForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (enviando) return;
  const login = $('lgUser').value.trim(), senha = $('lgPass').value;
  loginMsg('');
  erroCampo('lgUser', login ? '' : 'Informe seu login.'); erroCampo('lgPass', senha ? '' : 'Informe sua senha.');
  if (!login || !senha) { (login ? $('lgPass') : $('lgUser')).focus(); loginMsg('Preencha os campos indicados.', 'erro'); return; }
  enviando = true; loginBotao(true);
  try {
    await resolverUrl();
    if (!urlValida(SCRIPT_URL)) throw new Error('Falta configurar a URL do Apps Script no arquivo config.js.');
    const j = await postar(new URLSearchParams({ acao: 'login', login: login, senha: senha, manter: lembrar ? '1' : '' }), 30000);
    if (!j || !j.ok) { loginMsg((j && j.error) || 'Login ou senha inválidos.', 'erro'); return; }
    if (!j.usuario || !j.token) throw new Error('O Apps Script ainda está na versão antiga. Cole os novos arquivos .gs e publique uma nova versão da implantação.');
    $('lgPass').value = '';
    entrar({ login: login, token: j.token, expira: j.expira }, j.usuario, !!j.trocar);
  } catch (err) {
    const abortou = err && err.name === 'AbortError';
    loginMsg(abortou ? 'A conexão demorou demais. Tente de novo.' : (err && err.message && err.message !== 'Failed to fetch' ? err.message : 'Não foi possível conectar. Tente de novo.'), 'erro');
  } finally { enviando = false; loginBotao(false); }
});
function sair(msg) {
  if (state.cred && !msg) {                          // invalida o token no servidor (marca offline na hora)
    try { fetch(SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ acao: 'sair', token: state.cred.token }), keepalive: true, cache: 'no-store' }).catch(() => {}); } catch (_) {}
  }
  if (state.cred) lcLimpa(state.cred.login);          // apaga os dados guardados deste usuário neste aparelho (resposta em cache, visões locais)
  state.dadosEm = 0; state.doCache = false; state.dadosSig = ''; bl.dadosEm = 0; bl.doCache = false; mostrarFrescor(); blFrescor();
  apagarSessao();
  document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} });
  if (typeof tv !== 'undefined' && tv.on) sairTV();
  state.cred = null; state.user = null; state.dados = null; state.sups = []; state.trocar = false; state.visoes = []; state.visoesOk = false;
  state.busca = ''; $('busca').value = ''; $('rows').innerHTML = ''; aviso('');
  bl.dados = null; bl.itens = []; bl.itensAbertos = []; bl.modo = 'abertas'; bl.f = {}; bl.busca = '';
  ['v-blk', 'v-rot', 'p-tec', 'p-sup', 'p-coord'].forEach(c => document.body.classList.remove(c));
  rt.dados = null; rt.escolha = {}; rt.age = new Map();
  store.set(K.view, '');
  document.body.classList.add('sem-login');
  loginPreencher();
  if (msg) loginMsg(msg, 'erro');
  window.scrollTo(0, 0);
}
/* ----- troca de senha (obrigatória no primeiro acesso após redefinição) ----- */
function abrirTrocarSenha() {
  state.trocar = true;
  ['tsAtual', 'tsNova', 'tsConf'].forEach(id => { $(id).value = ''; });
  $('tsMsg').textContent = '';
  abrirDlg($('dlgTrocar'), null);
  setTimeout(() => $('tsAtual').focus(), 50);
}
$('dlgTrocar').addEventListener('cancel', e => { if (state.trocar) e.preventDefault(); });   // não dá para fechar sem trocar
$('tsForm').addEventListener('submit', async e => {
  e.preventDefault();
  const at = $('tsAtual').value, nv = $('tsNova').value, cf = $('tsConf').value, msg = t => { $('tsMsg').textContent = t; };
  if (!at || !nv) { msg('Preencha a senha atual e a nova.'); return; }
  if (nv.length < 8 || !/[A-Za-z]/.test(nv) || !/\d/.test(nv)) { msg('A nova senha precisa ter ao menos 8 caracteres, com letras e números.'); return; }
  if (nv !== cf) { msg('A confirmação não confere com a nova senha.'); return; }
  $('tsBtn').disabled = true; msg('Salvando…');
  try {
    const j = await postar(qAuth(new URLSearchParams({ acao: 'trocarSenha', senhaAtual: at, senhaNova: nv })), 30000);
    if (j && (j.sessao || j.login)) { sair(MSG_SESSAO); return; }
    if (!j || !j.ok) { msg((j && j.error) || 'Não foi possível trocar a senha.'); return; }
    state.trocar = false; ['tsAtual', 'tsNova', 'tsConf'].forEach(id => { $(id).value = ''; });
    $('dlgTrocar').close();
    if (emRot()) rtCarregar(); else if (emBacklog()) carregarBacklog(); else carregar();
  } catch (err) { msg(msgErro(err)); }
  finally { $('tsBtn').disabled = false; }
});
$('sairBtn').onclick = () => sair();
$('bSairBtn').onclick = () => sair();
