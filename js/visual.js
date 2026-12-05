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
  // 5.2: quem está logado aparece só no menu (lateral e ☰), não mais embaixo do título
  const nome = $('sdNome').textContent, pap = $('sdPapel').textContent, esc = $('subtitulo') ? $('subtitulo').textContent : '';
  document.querySelectorAll('.hmenu').forEach(m => {
    let h = m.querySelector('.mu');
    if (!h) { h = el('div', 'mu'); h.setAttribute('role', 'presentation'); h.innerHTML = '<span class="sd-av" aria-hidden="true"><svg class="i"><use href="#i-person"/></svg><i></i></span><div><b></b><small></small><em></em></div>'; m.insertBefore(h, m.firstChild); }
    h.hidden = !nome;
    h.querySelector('b').textContent = nome; h.querySelector('small').textContent = pap;
    const sc = esc.indexOf(' · ') >= 0 ? esc.slice(esc.indexOf(' · ') + 3) : '';      // equipes em exibição (ex.: "Todas as equipes")
    h.querySelector('em').textContent = m.id === 'menuTopo' ? sc : ''; h.querySelector('em').hidden = !h.querySelector('em').textContent;
  });
  if (state.dados && typeof escBarDesenhar === 'function') escBarDesenhar();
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
  if (st) {
    let hora = em ? hhmm(em) : '--:--', idade = null;
    const ms = t === 'prod' && state.periodo === 'hoje' && state.dados ? Number(state.dados.hojeAtualizadoMs) : 0;
    if (ms) { hora = hhmm(ms); idade = (Date.now() - ms) / 60000; }
    st.hidden = !em && !ms; st.classList.toggle('velho', !!velho);
    // cor do ponto pela idade da sincronização (Sincronismo!B2): até 30 min verde, 31–60 âmbar, mais de 60 vermelho
    st.classList.toggle('sync-warn', idade != null && idade > 30 && idade <= 60); st.classList.toggle('sync-bad', idade != null && idade > 60);
    st.querySelector('b').textContent = hora;
    let h = st.querySelector('.st-ha'); if (!h) { h = el('small', 'st-ha'); st.querySelector('span').appendChild(h); }
    h.textContent = idade != null && !isNaN(idade) && idade >= 0 ? ' · há ' + fmtIdade(idade) : '';
    st.title = ms ? 'Última atualização da base de hoje: ' + (fmtStamp(ms) || hora) : 'Dados carregados às ' + hora;
  }
  const claro = document.documentElement.getAttribute('data-theme') === 'light';
  document.querySelectorAll('.moon-btn use').forEach(u => u.setAttribute('href', claro ? '#i-sun' : '#i-moon'));
}
document.querySelectorAll('.moon-btn').forEach(b => b.addEventListener('click', () => {
  const claro = document.documentElement.getAttribute('data-theme') === 'light';
  try { localStorage.setItem(TEMA_K, claro ? 'escuro' : 'claro'); } catch (_) {}
  aplicarTema(); topoAtualizar();
}));

new MutationObserver(() => { sideAtualizar(); topoAtualizar(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
setInterval(() => { if (!document.hidden) { sideAtualizar(); topoAtualizar(); } }, 2000);
document.querySelectorAll('.spark[data-seed]').forEach(x => { x.innerHTML = sparkSvg(x.dataset.seed, 'linha'); });
sideAtualizar(); topoAtualizar();
