/* ============ ACESSOS: quem está logado (supervisor e coordenador) e batimento de presença ============ */
// a cada 90 s, com a página visível, avisa o servidor que o usuário continua com a tela aberta
function batimento() {
  if (!state.cred || document.hidden || document.body.classList.contains('sem-login')) return;
  postar(qAuth(new URLSearchParams({ acao: 'ping' })), 15000).then(j => { if (j && (j.sessao || j.login)) sair(MSG_SESSAO); }).catch(() => {});
}
setInterval(batimento, 90000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) batimento(); });
const ac = { filtro: 'todos', dados: null, timer: null };
function acQuando(ms, agora) {
  const m = Math.max(0, (agora - ms) / 60000);
  const p = {}; new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms)).forEach(x => { p[x.type] = x.value; });
  return 'há ' + fmtIdade(m) + ' · ' + p.day + '/' + p.month + ' ' + p.hour + ':' + p.minute;
}
function acDesenhar() {
  const d = ac.dados, box = $('acLista'); if (!d) return;
  const l = d.itens.slice().sort((a, b) => (b.online - a.online) || ((b.ultimo || 0) - (a.ultimo || 0)) || a.nome.localeCompare(b.nome, 'pt-BR'));
  const on = l.filter(x => x.online).length;
  $('acSub').textContent = on + ' online agora · ' + l.length + ' com login · atualiza sozinho a cada 30 s';
  const defs = [['todos', 'Todos', l.length], ['on', 'Online', on], ['off', 'Offline', l.length - on], ['tecnico', 'Técnicos', l.filter(x => x.papel === 'tecnico').length], ['controlador', 'Controladores', l.filter(x => x.papel === 'controlador').length]];
  const cb = $('acChips'); cb.innerHTML = '';
  defs.forEach(([k, n, c]) => {
    const b = el('button', 'chp' + (ac.filtro === k ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(ac.filtro === k));
    b.appendChild(document.createTextNode(n)); b.appendChild(el('b', '', String(c))); b.onclick = () => { ac.filtro = k; acDesenhar(); }; cb.appendChild(b);
  });
  const f = l.filter(x => ac.filtro === 'todos' || (ac.filtro === 'on' ? x.online : ac.filtro === 'off' ? !x.online : x.papel === ac.filtro));
  box.innerHTML = '';
  if (!f.length) { const v = el('div', 'pvazio'); v.innerHTML = ic('users'); v.appendChild(el('b', '', 'Ninguém neste filtro')); box.appendChild(v); return; }
  f.forEach(x => {
    const r = el('div', 'acrow' + (x.online ? ' on' : ''));
    r.appendChild(el('i', 'acdot'));
    const t = el('div', 'actxt'); t.appendChild(el('b', '', tc(x.nome)));
    t.appendChild(el('span', '', (x.papel === 'controlador' ? 'Controlador' : 'Técnico') + (x.equipe ? ' · Equipe ' + tc(x.equipe) : '')));
    r.appendChild(t);
    const q = el('span', 'acq', x.online ? 'Online agora' : x.ultimo ? 'Último acesso ' + acQuando(x.ultimo, d.agoraMs) : 'Nunca acessou');
    r.appendChild(q);
    const rd = el('button', 'btn ac-rd', 'Redefinir senha'); rd.type = 'button';
    rd.setAttribute('aria-label', 'Redefinir a senha de ' + tc(x.nome));
    rd.onclick = () => redefinirSenha(x, rd);
    r.appendChild(rd); box.appendChild(r);
  });
}
async function redefinirSenha(x, btn) {
  if (!window.confirm('Gerar uma senha temporária para ' + tc(x.nome) + '? A senha atual deixa de valer e a pessoa será desconectada.')) return;
  btn.disabled = true;
  try {
    const j = await buscarServidor(authObj({ acao: 'redefinirSenha', alvoNome: x.nome, alvoPapel: x.papel }), 30000);
    $('stSub').textContent = 'Senha temporária de ' + tc(j.nome || x.nome) + ':';
    $('stSenha').textContent = j.senhaTemporaria;
    abrirDlg($('dlgSenhaTemp'), btn);
  } catch (e) { window.alert(msgErro(e)); }
  finally { btn.disabled = false; }
}
$('stCopiar').onclick = async () => { const ok = await copiarTexto($('stSenha').textContent); $('stCopiar').textContent = ok ? 'Copiada' : 'Copie manualmente'; setTimeout(() => { $('stCopiar').textContent = 'Copiar'; }, 2000); };
$('dlgSenhaTemp').addEventListener('close', () => { $('stSenha').textContent = ''; $('stCopiar').textContent = 'Copiar'; });   // a senha não fica na tela
$('stFechar').onclick = () => $('dlgSenhaTemp').close();
async function acCarregar() {
  try { ac.dados = await buscarServidor(qAuth(new URLSearchParams({ acao: 'acessos' })), 20000); acDesenhar(); }
  catch (e) { if (!ac.dados) { $('acLista').innerHTML = ''; $('acLista').appendChild(el('div', 'perro', msgErro(e))); } }
}
$('acessBtn').onclick = () => {
  ac.filtro = 'todos'; ac.dados = null; $('acLista').innerHTML = ''; $('acSub').textContent = 'Carregando...';
  abrirDlg($('dlgAcess')); acCarregar();
  clearInterval(ac.timer); ac.timer = setInterval(() => { if ($('dlgAcess').open) acCarregar(); else clearInterval(ac.timer); }, 30000);
};
$('bAcessBtn').onclick = () => $('acessBtn').click();
$('acFechar').onclick = () => $('dlgAcess').close();
