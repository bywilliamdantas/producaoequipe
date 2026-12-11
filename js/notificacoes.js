/* ============ NOTIFICAÇÕES (5.2) ============
   O sino do topo abre a lista de notificações deste aparelho:
   - OS que vencem nas próximas 4 horas (Backlog / Minhas OS)
   - técnicos e equipes abaixo da projeção da Meta I (antes era o card amarelo da tela principal)
   Ações: Ler todas, Excluir (uma ou todas) e Ativar/Desativar notificações.
   Lidas e excluídas ficam guardadas por usuário neste aparelho (3 dias). Desativadas: o sino fica sem número
   e os avisos do navegador param (vale para as mesmas notificações do item "Notificações" do menu ☰). */
const NTF_ON_K = 'dp_ntf_on';                       // '0' = desativadas pelo usuário
const ntAtivas = () => { try { return localStorage.getItem(NTF_ON_K) !== '0'; } catch (_) { return true; } };
const ntChave = () => 'dp_ntf:' + nk((state.cred && state.cred.login) || (state.user && state.user.nome) || '');
function ntReg() {
  let r = {}; try { r = JSON.parse(localStorage.getItem(ntChave()) || '{}'); } catch (_) {}
  r.lidas = r.lidas || {}; r.excl = r.excl || {};
  const lim = Date.now() - 3 * 864e5;                // limpa o que tem mais de 3 dias
  ['lidas', 'excl'].forEach(k => Object.keys(r[k]).forEach(id => { if (r[k][id] < lim) delete r[k][id]; }));
  return r;
}
function ntGravar(r) { try { localStorage.setItem(ntChave(), JSON.stringify(r)); } catch (_) {} }

/* lista atual (montada a partir dos dados já carregados na tela) */
function ntItens() {
  const l = [];
  if (bl.dados) {
    (bl.itensAbertos || bl.itens || []).filter(vence4).sort((a, b) => a.pz - b.pz).forEach(x => l.push({
      id: (vence1(x) ? 'os1:' : 'os:') + x.id + ':' + x.pz, tipo: vence1(x) ? 'venc urg' : 'venc', ic: vence1(x) ? 'alert' : 'clock',
      tit: (vence1(x) ? 'Urgente · vence em menos de 1 h (' : 'OS vence às ') + fmtDH(x.pz).slice(11) + (vence1(x) ? ')' : ''),
      txt: x.id + ' · ' + (x.cli ? tc(x.cli) : 'cliente') + (x.tec && !ehTec() ? ' · ' + tc(x.tec) : '') + (x.emp ? ' · ' + x.emp : ''),
      quando: 'Vence em ' + fmtIdade((x.pz - (bl.now || Date.now())) / 60000),
      abrir: () => { if (telaAtual() !== 'blk') abrirBacklog(); setTimeout(() => abrirOS(x), 60); }
    }));
  }
  const a = typeof alertasMeta === 'function' && state.dados ? alertasMeta() : null;
  if (a) {
    const dia = dataHoje();
    a.abaixo.forEach(x => l.push({
      id: 'meta:' + dia + ':' + nk(x.t.nome), tipo: 'meta', ic: 'gap',
      tit: 'Abaixo da meta: ' + tc(x.t.nome),
      txt: x.t.concl + ' concluídos · projeção de ' + fmtProj(x.proj) + ' para a Meta I de ' + fmtN2(x.m1) + ' (' + a.pct + '%)',
      quando: x.t.supervisor ? 'Equipe ' + tc(x.t.supervisor) : '',
      abrir: () => { if (telaAtual() !== 'prod') fecharBacklog(); setTimeout(() => abrirTecnico(x.t), 60); }
    }));
    a.equipes.forEach(e => l.push({
      id: 'meta-eq:' + dia + ':' + nk(e.nome), tipo: 'meta', ic: 'users',
      tit: 'Equipe abaixo da meta: ' + tc(e.nome),
      txt: 'Projeção da equipe abaixo de ' + a.pct + '% da Meta I',
      quando: '',
      abrir: () => { if (telaAtual() !== 'prod') fecharBacklog(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    }));
  }
  const r = ntReg();
  return l.filter(x => !r.excl[x.id]).map(x => Object.assign(x, { lida: !!r.lidas[x.id] }));
}

/* número no sino */
function ntBadge() {
  const on = ntAtivas(), l = on ? ntItens() : [], n = l.filter(x => !x.lida).length;
  document.querySelectorAll('.bell-n').forEach(b => { b.hidden = !n; b.textContent = n > 99 ? '99+' : String(n); });
  document.querySelectorAll('.bell-btn').forEach(b => {
    b.classList.toggle('off', !on);
    b.setAttribute('aria-label', !on ? 'Notificações desativadas' : n ? 'Notificações: ' + n + (n === 1 ? ' não lida' : ' não lidas') : 'Notificações: nenhuma nova');
    b.title = !on ? 'Notificações desativadas' : 'Notificações';
  });
  return l;
}

/* painel */
const ntP = $('ntPanel');
let ntBotao = null;
function ntDesenhar() {
  const on = ntAtivas(), l = ntBadge(), box = $('ntLista'), n = l.filter(x => !x.lida).length;
  box.innerHTML = '';
  $('ntCnt').hidden = !on || !n; $('ntCnt').textContent = n + (n === 1 ? ' nova' : ' novas');
  $('ntLerTodas').disabled = !on || !n; $('ntExcluirTodas').disabled = !on || !l.length;
  const sw = $('ntOnOff'); sw.setAttribute('aria-checked', String(on)); sw.classList.toggle('on', on);
  sw.querySelector('small').textContent = on ? 'Ativadas · toque para desativar' : 'Desativadas · toque para ativar';
  if (!on) { box.appendChild(el('p', 'nt-vazio', 'As notificações estão desativadas neste aparelho.')); return; }
  if (!bl.dados && bl.carregando) box.appendChild(el('p', 'nt-vazio', 'Carregando as OS...'));
  if (!l.length) { if (!bl.carregando) box.appendChild(el('p', 'nt-vazio', 'Nenhuma notificação no momento.')); return; }
  l.forEach(x => {
    const it = el('div', 'nt-it ' + x.tipo + (x.lida ? ' lida' : '')); it.setAttribute('role', 'listitem');
    const b = el('button', 'nt-ab'); b.type = 'button';
    const i = el('span', 'nt-ic'); i.innerHTML = ic(x.ic); b.appendChild(i);
    const tx = el('span', 'nt-t'); tx.appendChild(el('b', '', x.tit)); tx.appendChild(el('span', '', x.txt)); if (x.quando) tx.appendChild(el('small', '', x.quando));
    b.appendChild(tx);
    if (!x.lida) { const d = el('i', 'nt-dot'); d.setAttribute('aria-hidden', 'true'); b.appendChild(d); }
    b.setAttribute('aria-label', (x.lida ? '' : 'Não lida. ') + x.tit + '. ' + x.txt);
    b.onclick = () => { const r = ntReg(); r.lidas[x.id] = Date.now(); ntGravar(r); ntFechar(false); x.abrir(); ntBadge(); };
    it.appendChild(b);
    const del = el('button', 'nt-rm'); del.type = 'button'; del.innerHTML = ic('x');
    del.setAttribute('aria-label', 'Excluir notificação: ' + x.tit); del.title = 'Excluir';
    del.onclick = e => { e.stopPropagation(); const r = ntReg(); r.excl[x.id] = Date.now(); ntGravar(r); ntDesenhar(); const f = box.querySelector('.nt-ab') || $('ntFechar'); f.focus(); };
    it.appendChild(del);
    box.appendChild(it);
  });
}
function ntPosicionar() {
  if (!ntBotao) return;
  const r = ntBotao.getBoundingClientRect(), w = window.innerWidth;
  ntP.style.top = Math.round(r.bottom + 8) + 'px';
  if (w <= 520) { ntP.style.left = '8px'; ntP.style.right = '8px'; }
  else { ntP.style.left = 'auto'; ntP.style.right = Math.max(8, Math.round(w - r.right - 8)) + 'px'; }
}
function ntAbrir(b) {
  ntBotao = b; ntP.hidden = false;
  document.querySelectorAll('.bell-btn').forEach(x => x.setAttribute('aria-expanded', String(x === b)));
  ntPosicionar(); ntDesenhar();
  if (!bl.dados && !bl.carregando && state.cred && ntAtivas()) { const p = carregarBacklog(); ntDesenhar(); if (p && p.then) p.then(() => { if (!ntP.hidden) ntDesenhar(); else ntBadge(); }); }
  ($('ntLista').querySelector('.nt-ab') || $('ntFechar')).focus();
}
function ntFechar(foco) {
  if (ntP.hidden) return;
  ntP.hidden = true;
  document.querySelectorAll('.bell-btn').forEach(x => x.setAttribute('aria-expanded', 'false'));
  if (foco && ntBotao) ntBotao.focus();
}
document.querySelectorAll('.bell-btn').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); if (!ntP.hidden && ntBotao === b) ntFechar(false); else ntAbrir(b); }));
$('ntFechar').onclick = () => ntFechar(true);
$('ntLerTodas').onclick = () => { const r = ntReg(), t = Date.now(); ntItens().forEach(x => { r.lidas[x.id] = t; }); ntGravar(r); ntDesenhar(); };
$('ntExcluirTodas').onclick = () => { const r = ntReg(), t = Date.now(); ntItens().forEach(x => { r.excl[x.id] = t; }); ntGravar(r); ntDesenhar(); $('ntFechar').focus(); };
$('ntOnOff').onclick = () => {
  const ligar = !ntAtivas();
  try { localStorage.setItem(NTF_ON_K, ligar ? '1' : '0'); } catch (_) {}
  if (!ligar) notifGravar(false);                     // também para os avisos do navegador
  else if (notifSuporta()) {
    if (Notification.permission === 'granted') notifGravar(true);
    else if (Notification.permission === 'default') { try { const r = Notification.requestPermission(); const fim = () => { if (Notification.permission === 'granted') notifGravar(true); notifMenuDesenhar(); }; if (r && r.then) r.then(fim, fim); } catch (_) {} }
  }
  notifMenuDesenhar(); ntDesenhar();
  if (ligar) { if (!bl.dados && !bl.carregando && state.cred) { const p = carregarBacklog(); if (p && p.then) p.then(() => { if (!ntP.hidden) ntDesenhar(); }); } notificarVencimentos(); }
};
ntP.addEventListener('click', e => e.stopPropagation());
ntP.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); ntFechar(true); } });
document.addEventListener('click', () => ntFechar(false));
window.addEventListener('resize', () => { if (!ntP.hidden) ntPosicionar(); });
window.addEventListener('scroll', () => { if (!ntP.hidden) ntPosicionar(); }, { passive: true });
setInterval(() => { if (document.hidden) return; if (ntP.hidden) ntBadge(); else ntDesenhar(); }, 5000);
ntBadge();
if (typeof botaoNotif === 'function') botaoNotif();

/* ----- 7.1: OS vencendo em menos de 1 hora -----
   Segundo aviso, mais forte, quando a OS entra na última hora do prazo (uma vez por OS). Para supervisor, coordenador e
   controlador o backlog é atualizado a cada 10 min em segundo plano (mesmo fora da tela Backlog), para o aviso sair na hora. */
const NOTIF_U_K = 'dp_notif_1h';
function vence1(x) { return vence4(x) && x.pz - (bl.now || Date.now()) <= 3600e3; }
function notificarUrgentes() {
  if (!bl.dados) return;
  bl.now = Date.now();
  let vistos = []; try { vistos = JSON.parse(localStorage.getItem(NOTIF_U_K) || '[]'); } catch (_) {}
  const novos = (bl.itensAbertos || bl.itens || []).filter(vence1).filter(x => vistos.indexOf(x.id + ':' + x.pz) < 0);
  if (!novos.length) return;
  if (notifLigadas()) novos.slice(0, 5).forEach(x => {
    try { new Notification('Vence em menos de 1 h: OS ' + x.id, { body: (x.cli ? tc(x.cli) : 'cliente') + (x.tec && !ehTec() ? ' · ' + tc(x.tec) : '') + ' · prazo ' + fmtDH(x.pz).slice(11), tag: 'os1-' + x.id, requireInteraction: true }); } catch (_) {}
  });
  vistos = vistos.concat(novos.map(x => x.id + ':' + x.pz)).slice(-300);
  try { localStorage.setItem(NOTIF_U_K, JSON.stringify(vistos)); } catch (_) {}
  ntBadge();
}
setInterval(() => {
  if (document.hidden || !state.cred || document.body.classList.contains('sem-login')) return;
  notificarUrgentes();
  if (!ehTec() && ntAtivas() && !emBacklog() && !bl.carregando && (!bl.ultima || Date.now() - bl.ultima > 10 * 60000)) {
    const p = carregarBacklog(); if (p && p.then) p.then(notificarUrgentes);
  }
}, 60000);
