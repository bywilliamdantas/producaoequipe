/* ============ VISUAL MIDNIGHT BLUE (5.0) ============
   Menu lateral (computador), status "Atualizado em" no topo, sino (OS que vencem em 4 h) e lua (tema claro/escuro).
   Não muda a lógica das telas: só chama as mesmas funções dos menus. */
const PAPEL_LONGO = { tecnico: 'Técnico', supervisor: 'Supervisor de Operações', controlador: 'Controlador', coordenador: 'Coordenador' };
function telaAtual() { return emRot() ? 'rot' : emBacklog() ? 'blk' : 'prod'; }

/* ----- menu lateral ----- */
function sideAtualizar() {
  const t = telaAtual(), u = state.user, pp = papel();
  document.querySelectorAll('#side [data-sd]').forEach(b => {
    const on = b.dataset.sd === t;
    b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  const tec = pp === 'tecnico';
  document.querySelectorAll('.lbl-blk').forEach(s => { s.textContent = tec ? 'Minhas OS' : 'Backlog'; });
  $('side').querySelector('[data-sd="rot"]').hidden = !pp || tec;
  $('side').querySelector('[data-sd="equipe"]').hidden = !(pp === 'supervisor' || pp === 'coordenador');
  $('side').querySelector('[data-sd="rel"]').hidden = tec;
  $('sdNome').textContent = u ? tc(u.nome) : (state.cred && state.cred.nome ? tc(state.cred.nome) : '');
  $('sdPapel').textContent = PAPEL_LONGO[pp || (state.cred && state.cred.papel) || ''] || '';
}
document.querySelectorAll('#side [data-sd]').forEach(b => b.addEventListener('click', () => {
  const k = b.dataset.sd;
  if (k === 'inicio' || k === 'prod') { if (telaAtual() !== 'prod') fecharBacklog(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  else if (k === 'blk') { if (telaAtual() !== 'blk') abrirBacklog(); else window.scrollTo({ top: 0, behavior: 'smooth' }); }
  else if (k === 'rot') abrirRot();
  else if (k === 'equipe') $('acessBtn').click();
  else if (k === 'rel') $('gestBtn').click();
  else if (k === 'cfg') $('exibBtn').click();
  sideAtualizar();
}));

/* ----- topo: "Atualizado em", sino e lua ----- */
function topoAtualizar() {
  const t = telaAtual();
  const em = t === 'rot' ? rt.ultima : t === 'blk' ? bl.dadosEm : state.dadosEm;
  const velho = t === 'rot' ? false : t === 'blk' ? (bl.doCache || bl.offline) : (state.doCache || state.offline);
  const st = $({ prod: 'pTopSt', blk: 'bTopSt', rot: 'rTopSt' }[t]);
  if (st) { st.hidden = !em; st.classList.toggle('velho', !!velho); st.querySelector('b').textContent = em ? hhmm(em) : '--:--'; }
  const itens = bl.itensAbertos || [];
  const n = bl.dados ? itens.filter(vence4).length : 0;
  document.querySelectorAll('.bell-n').forEach(b => { b.hidden = !n; b.textContent = n > 99 ? '99+' : String(n); });
  document.querySelectorAll('.bell-btn').forEach(b => b.setAttribute('aria-label', n ? n + (n === 1 ? ' OS vence' : ' OS vencem') + ' em 4 horas' : 'Nenhuma OS vence nas próximas 4 horas'));
  const claro = document.documentElement.getAttribute('data-theme') === 'light';
  document.querySelectorAll('.moon-btn use').forEach(u => u.setAttribute('href', claro ? '#i-sun' : '#i-moon'));
}
document.querySelectorAll('.bell-btn').forEach(b => b.addEventListener('click', () => {
  if (telaAtual() !== 'blk') abrirBacklog();
  const sup = bl.f.sup; bl.f = sup ? { sup: sup } : {}; bl.f.sit = 'venc4'; bl.busca = ''; $('bBusca').value = ''; bl.limite = 30;
  if (bl.dados) blRender();
  window.scrollTo({ top: 0 });
}));
document.querySelectorAll('.moon-btn').forEach(b => b.addEventListener('click', () => {
  const claro = document.documentElement.getAttribute('data-theme') === 'light';
  try { localStorage.setItem(TEMA_K, claro ? 'escuro' : 'claro'); } catch (_) {}
  aplicarTema(); topoAtualizar();
}));

new MutationObserver(() => { sideAtualizar(); topoAtualizar(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
setInterval(() => { if (!document.hidden) { sideAtualizar(); topoAtualizar(); } }, 2000);
document.querySelectorAll('.spark[data-seed]').forEach(x => { x.innerHTML = sparkSvg(x.dataset.seed, 'linha'); });
sideAtualizar(); topoAtualizar();
