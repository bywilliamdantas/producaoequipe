/* ----- parâmetros de pedido ----- */
function qPeriodo(q) {
  q.set('periodo', state.periodo);
  if (state.periodo === 'custom' && state.ini && state.fim) { q.set('ini', state.ini); q.set('fim', state.fim); }
  if (state.escala) q.set('escala', state.escala);                 // filtro de escala / extra (data aaaa-mm-dd)
  if (veOutras() && state.sups.length) q.set('sups', state.sups.join('|'));   // equipes pedidas (o servidor valida contra o escopo)
  if (papel() === 'supervisor' && state.outras) q.set('outras', '1');           // 5.7: supervisor vendo as outras equipes (8.15: botão da Produção)
  if (state.todos && !ehTec()) q.set('todos', '1');                              // 8.15: botão "Mostrar todos" (inclui os desativados)
  if (state.periodo === 'cal') { q.set('dias', state.cal.dias.join(',')); q.set('meses', state.cal.meses.join(',')); }
  return q;
}
const authObj = o => Object.assign(o, state.cred ? { token: state.cred.token } : {}, state.codigo ? { codigo: state.codigo } : {});
function qAuth(q) {
  if (state.codigo) q.set('codigo', state.codigo);
  if (state.cred) q.set('token', state.cred.token);
  return q;
}
async function buscarServidor(q, ms) {     // q = URLSearchParams ou objeto simples (use authObj)
  await resolverUrl();
  if (!urlValida(SCRIPT_URL)) throw new Error('Falta configurar a URL do Apps Script no arquivo app.js.');
  const j = await postar(q, ms || 45000);
  if (tratarEspecial(j)) throw new Error(j.sessao || j.login ? MSG_SESSAO : j.error || 'Ação necessária.');
  if (!j || !j.ok) throw new Error((j && j.error) || 'Resposta inválida.');
  return j;
}
const msgErro = e => e && e.name === 'AbortError' ? 'A conexão demorou demais.' : (e && e.message && e.message !== 'Failed to fetch' ? e.message : 'Sem conexão. Não foi possível carregar.');

/* ----- "Carregando..." com erro e "Tentar de novo" (detalhes sob demanda) ----- */
// fn(ativo) busca e desenha; ativo() diz se este pedido ainda é o mais recente daquele quadro (evita preencher o diálogo errado)
async function comCarregando(box, fn) {
  const tok = box._tok = (box._tok || 0) + 1, ativo = () => box._tok === tok;
  box.innerHTML = '';
  const c = el('div', 'pload'); c.setAttribute('role', 'status'); c.appendChild(el('span', 'spin')); c.appendChild(document.createTextNode('Carregando...')); box.appendChild(c);
  try {
    await fn(ativo);
    if (ativo() && c.parentNode === box) box.removeChild(c);
  } catch (e) {
    if (!ativo()) return;
    box.innerHTML = '';
    const m = el('div', 'perro'); m.setAttribute('role', 'alert');
    m.appendChild(el('p', '', msgErro(e)));
    const b = el('button', 'btn', 'Tentar de novo'); b.type = 'button'; b.onclick = () => comCarregando(box, fn); m.appendChild(b);
    box.appendChild(m);
  }
}
// lista de OS de um técnico: usa a que já veio (Code.gs antigo) ou busca no servidor (lista = concl | play | agenda)
const CAMPO_LISTA = { concl: 'conclItens', play: 'playItens', agenda: 'agendaItens', reab: 'reabItens' };
async function detalheLista(t, lista) {
  const campo = CAMPO_LISTA[lista];
  if (Array.isArray(t[campo])) return t[campo];
  const q = qAuth(qPeriodo(new URLSearchParams({ acao: 'detalhe', tec: t.nome, lista: lista })));
  const j = await buscarServidor(q);
  t[campo] = Array.isArray(j.itens) ? j.itens : [];
  return t[campo];
}
const nPlay = t => t.playN != null ? t.playN : (t.playItens || []).length;

/* ----- cache local da última resposta (Etapa 9) -----
   Guarda só a resposta do servidor (sem login e sem senha), por usuário e por filtro de período. Não é PWA: só localStorage. */
const LC = 'dp_c1:';
const hash36 = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); };
const lcUser = () => nk(state.cred ? state.cred.login : '');
const lcSig = () => hash36(JSON.stringify([state.periodo, state.ini, state.fim, state.cal, state.escala, veOutras() ? state.sups : [], veOutras() && papel() === 'supervisor' ? 1 : 0, state.todos ? 1 : 0]));
const lcKeyProd = () => LC + lcUser() + ':prod:' + lcSig();
const lcKeyBlk = () => LC + lcUser() + ':blk:' + hash36(JSON.stringify(bl.f.sup || []));
function lcLer(k, ehProducao) {
  try {
    const o = JSON.parse(localStorage.getItem(k) || 'null');
    if (!o || !o.d || !o.d.ok || !o.d.usuario || !(ehProducao ? Array.isArray(o.d.tecnicos) : Array.isArray(o.d.itens))) return null;
    return o;
  } catch (_) { return null; }
}
function lcApagar(prefixo, manter) {
  try { Object.keys(localStorage).filter(k => k.indexOf(prefixo) === 0 && k !== manter).forEach(k => localStorage.removeItem(k)); } catch (_) {}
}
function lcGravar(k, d, prefixoLimpar) {
  const gravar = () => localStorage.setItem(k, JSON.stringify({ t: Date.now(), d: d }));
  try { gravar(); }
  catch (_) {                                              // cheio: tira o que é do próprio painel e tenta uma vez; se não couber, ignora sem erro
    try { lcApagar(LC, k); gravar(); } catch (__) {}
  }
  if (prefixoLimpar) lcApagar(prefixoLimpar, k);           // um só filtro guardado por usuário (evita acumular)
}
const lcLimpa = login => lcApagar(LC + nk(login || '') + ':');
const hhmm = ms => { const p = {}; new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms)).forEach(x => p[x.type] = x.value); return p.hour + ':' + p.minute; };
const fmtIdade = m => m < 1 ? '<1 min' : m < 60 ? Math.floor(m) + ' min' : Math.floor(m / 60) + 'h' + String(Math.floor(m % 60)).padStart(2, '0');
// "ao vivo" = dado novo vindo do servidor; guardado ou sem conexão não pulsa (indicador "Hoje" e Play)
function semVivo(v) { document.body.classList.toggle('sem-vivo', !!v); }
const mostrarFrescor = () => { if (!emBacklog()) semVivo(state.doCache || state.offline); };
const blFrescor = () => { if (emBacklog()) semVivo(bl.doCache || bl.offline); };

/* ----- alertas dentro do painel (Etapa 16) ----- */
function tituloAba() {
  const n = bl.dados ? (bl.itensAbertos || bl.itens).filter(vence4).length : 0;
  document.title = (n ? '(' + n + ') ' : '') + ({ esc: 'Escala', busca: 'Buscar protocolo', tipos: 'Tipos de OS', gps: 'GPS Frota', msg: 'Mensagens' }[paginaAtual()] || (emRot() ? 'Roteirizador' : emBacklog() ? 'Backlog' : 'Produção'));
}
const NOTIF_K = 'dp_notif';
/* ----- liga/desliga das notificações (menu): vale para "OS perto do vencimento" e "Abaixo da meta" neste aparelho ----- */
const NOTIF_ON_K = 'dp_notif_on';                 // '1' ligadas · '0' desligadas · vazio = ligadas se o navegador já permitiu
const notifSuporta = () => 'Notification' in window;
function notifLigadas() {
  if (!notifSuporta() || Notification.permission !== 'granted') return false;
  try { if (localStorage.getItem('dp_ntf_on') === '0') return false; } catch (_) {}   // desativadas no painel do sino
  let v = null; try { v = localStorage.getItem(NOTIF_ON_K); } catch (_) {}
  return v !== '0';
}
function notifGravar(on) { try { localStorage.setItem(NOTIF_ON_K, on ? '1' : '0'); } catch (_) {} }
function notifMenuDesenhar() {
  document.querySelectorAll('.notifbtn').forEach(b => {
    b.hidden = !notifSuporta();
    if (b.hidden) return;
    const neg = Notification.permission === 'denied', on = notifLigadas();
    b.setAttribute('aria-checked', String(on)); b.classList.toggle('on', on); b.classList.toggle('bloq', neg);
    b.querySelector('small').textContent = neg ? 'Bloqueadas no navegador' : on ? 'Ligadas' : 'Desligadas';
    b.title = neg ? 'O navegador bloqueou as notificações deste site. Libere nas configurações do navegador (cadeado ao lado do endereço) e toque de novo.'
      : on ? 'Toque para desligar os avisos de OS perto do vencimento e de técnico abaixo da meta' : 'Toque para ligar os avisos de OS perto do vencimento e de técnico abaixo da meta';
  });
}
function notifAlternar() {
  if (!notifSuporta()) return;
  const p = Notification.permission;
  if (p === 'denied') { notifMenuDesenhar(); try { alert('As notificações estão bloqueadas no navegador. Libere nas configurações do site (cadeado ao lado do endereço) e toque de novo em Notificações.'); } catch (_) {} return; }
  if (p === 'granted') { const lg = !notifLigadas(); if (lg) { try { localStorage.setItem('dp_ntf_on', '1'); } catch (_) {} } notifGravar(lg); notifMenuDesenhar(); botaoNotif(); if (notifLigadas()) notificarVencimentos(); return; }
  try {                                           // ainda não perguntou: pede a permissão e liga se o usuário aceitar
    const fim = () => { if (Notification.permission === 'granted') { notifGravar(true); try { localStorage.setItem('dp_ntf_on', '1'); } catch (_) {} } notifMenuDesenhar(); botaoNotif(); notificarVencimentos(); if (typeof alertaMetaDesenhar === 'function') alertaMetaDesenhar(); };
    const r = Notification.requestPermission(fim); if (r && r.then) r.then(fim, fim);
  } catch (_) { notifMenuDesenhar(); }
}
document.querySelectorAll('.notifbtn').forEach(b => b.addEventListener('click', notifAlternar));
notifMenuDesenhar();
function notificarVencimentos() {
  if (!notifLigadas() || !bl.dados) return;
  try {
    let vistos = []; try { vistos = JSON.parse(localStorage.getItem(NOTIF_K) || '[]'); } catch (_) {}
    const novos = (bl.itensAbertos || bl.itens).filter(vence4).filter(x => vistos.indexOf(x.id + ':' + x.pz) < 0);
    novos.slice(0, 5).forEach(x => { try { new Notification('OS perto do vencimento', { body: x.id + ' · ' + (x.cli ? tc(x.cli) : 'cliente') + ' · vence às ' + fmtDH(x.pz).slice(11), tag: 'os-' + x.id }); } catch (_) {} });
    if (novos.length) { vistos = vistos.concat(novos.map(x => x.id + ':' + x.pz)).slice(-300); localStorage.setItem(NOTIF_K, JSON.stringify(vistos)); }
  } catch (_) {}
}
function botaoNotif() {
  const b = $('bNotif'); if (!b) return;
  b.hidden = true;                                 // 5.4: o botão saiu da tela; a opção fica no menu (☰ e menu lateral)
  const mostra = ('Notification' in window) && Notification.permission === 'default';
  document.querySelectorAll('.avisobtn').forEach(x => { x.hidden = !mostra; });
  notifMenuDesenhar();
}
document.querySelectorAll('.avisobtn').forEach(x => x.addEventListener('click', () => $('bNotif').click()));
$('bNotif').onclick = () => {
  try { const r = Notification.requestPermission(); const fim = () => { if (Notification.permission === 'granted') notifGravar(true); botaoNotif(); notificarVencimentos(); }; if (r && r.then) r.then(fim, fim); else fim(); } catch (_) { botaoNotif(); }
};

/* ----- aviso ----- */
function aviso(msg, tipo, retry) {
  const box = $('aviso');
  box.innerHTML = '';
  if (!msg) return;
  const b = el('div', 'banner' + (tipo === 'info' ? ' info' : ''), msg);
  b.setAttribute('role', 'alert');
  if (retry) { const bt = el('button', '', 'Tentar de novo'); bt.type = 'button'; bt.onclick = () => carregar(); b.appendChild(bt); }
  box.appendChild(b);
}

/* ----- carregamento ----- */
function esqueleto() {
  const r = $('rows'); r.innerHTML = '';
  for (let i = 0; i < 8; i++) r.appendChild(el('div', 'skel'));
}

async function carregar() {
  if (carregando || !state.cred) return;
  carregando = true;
  document.body.classList.add('loading');
  // mostra na hora o que ficou guardado (mesmo usuário e mesmo filtro); o esqueleto só aparece quando não há nada guardado
  if (!state.dados || state.dadosSig !== lcSig()) {
    const g = lcLer(lcKeyProd(), true);
    if (g) { definirUsuario(g.d.usuario); state.dados = g.d; state.dadosEm = g.t; state.doCache = true; state.dadosSig = lcSig(); render(); }
    else if (!state.dados) esqueleto();
  }
  aviso('');
  mostrarFrescor();

  await resolverUrl();
  if (!urlValida(SCRIPT_URL)) {
    carregando = false; document.body.classList.remove('loading');
    $('rows').innerHTML = '';
    aviso('Falta configurar a URL do Apps Script no arquivo index.html.');
    return;
  }

  const q = qAuth(qPeriodo(new URLSearchParams({ acao: 'montar' })));
  q.set('leve', '1');     // resposta leve: contadores no lugar das listas de OS

  try {
    const j = await postar(q);
    if (tratarEspecial(j)) { carregando = false; document.body.classList.remove('loading'); return; }
    if (!j || !j.ok) throw new Error((j && j.error) || 'Resposta inválida.');
    if (!j.usuario) throw new Error('O Apps Script ainda está na versão antiga. Cole o novo Code.gs e publique uma nova versão da implantação.');
    definirUsuario(j.usuario);
    if (typeof tourSeNovo === 'function') tourSeNovo();
    state.dados = j;
    state.ultimaCarga = Date.now();
    state.offline = false; state.dadosEm = state.ultimaCarga; state.doCache = false; state.dadosSig = lcSig();
    lcGravar(lcKeyProd(), j, LC + lcUser() + ':prod:');
    render();
    if (!state.visoesOk) { state.visoesOk = true; visoesCarregar(); }     // visões salvas: servidor + cache local
  } catch (e) {
    $('rows').innerHTML = state.dados ? $('rows').innerHTML : '';
    const abortou = e && e.name === 'AbortError';
    const rede = abortou || !e || !e.message || e.message === 'Failed to fetch';
    state.offline = !!(state.dados && rede);
    if (state.dados && rede) aviso('Sem conexão, mostrando dados de ' + hhmm(state.dadosEm) + '.', 'info', true);   // os dados guardados continuam na tela
    else aviso(abortou ? 'A conexão demorou demais.'
      : (e && e.message && e.message !== 'Failed to fetch' ? e.message : 'Não foi possível carregar os dados.'),
      'erro', true);
  } finally {
    carregando = false;
    document.body.classList.remove('loading');
    mostrarFrescor();
  }
}

/* ----- código de acesso ----- */
function pedirCodigo(msg) {
  $('cMsg').textContent = msg || 'Digite o código para ver o painel.';
  $('cInput').value = '';
  const d = $('dlgCodigo');
  abrirDlg(d);
  setTimeout(() => $('cInput').focus(), 50);
}
$('cForm').addEventListener('submit', () => {
  state.codigo = $('cInput').value.trim();
  store.set(K.codigo, state.codigo);
  setTimeout(() => (emRot() ? rtCarregar() : emBacklog() ? carregarBacklog() : carregar()), 0);
});
