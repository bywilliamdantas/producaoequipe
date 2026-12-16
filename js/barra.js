/* ----- eventos ----- */
$('bBusca').addEventListener('input', e => { bl.busca = e.target.value; bl.limite = 30; blRender(); });
$('bOrdem').addEventListener('change', e => { bl.ordem = e.target.value; blSalvar(); blLista(); });
$('bRef').onclick = () => atualizarTudo();   // 7.0: sincroniza tudo (lê a planilha de novo)

/* ----- barra inferior no celular (Etapa 19) ----- */
function filtrosAtivos() {                              // quantos filtros da Produção estão fora do padrão
  return (state.periodo !== 'hoje' ? 1 : 0) + (state.ordem !== 'sup' ? 1 : 0) + (state.escala ? 1 : 0) + (veOutras() && !mesmoSet(state.sups, supsPadrao()) ? 1 : 0);
}
const blEquipesAtivas = () => Array.isArray(bl.f.sup) ? bl.f.sup.length : (bl.f.sup ? 1 : 0);
function bnavAtualizar() {
  const b = emBacklog();
  document.querySelectorAll('#bnav button').forEach(x => {
    const on = x.dataset.a === 'menu' ? !$('bnMenuHost').hidden : !emRot() && !paginaAtual() && (x.dataset.a === 'blk') === b && x.dataset.a !== 'filtro' && x.dataset.a !== 'busca';
    x.classList.toggle('on', on); if (on) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current');
  });
  // "Filtros" (período, ordem, escala) na Produção e "Equipes" (supervisores) no Backlog, cada um com o contador de filtros ativos
  const n = b ? blEquipesAtivas() : filtrosAtivos();
  $('bnFiltroTxt').textContent = b ? 'Equipes' : 'Filtros';
  $('bnFiltro').querySelector('use').setAttribute('href', b ? '#i-users' : '#i-sliders');
  $('bnFiltro').setAttribute('aria-label', (b ? 'Equipes do backlog' : 'Filtros da produção') + (n ? ', ' + n + (n === 1 ? ' ativo' : ' ativos') : ''));
  const c = $('bnCnt'); c.hidden = !n; c.textContent = String(n);
  const eq = $('bEqBtn'); eq.hidden = ehTec();
  const en = $('bEqN'); en.hidden = !blEquipesAtivas(); en.textContent = String(blEquipesAtivas());
  eq.classList.toggle('on', blEquipesAtivas() > 0);
  buscaBarraAtualizar();
}
/* Pesquisar técnico na barra inferior (celular, Produção; supervisor, controlador e coordenador) */
function buscaBarraAtualizar() {
  const bi = $('busca'), aberta = document.body.classList.contains('busca-on');
  if (aberta && !state.busca && document.activeElement !== bi) document.body.classList.remove('busca-on');   // ex.: "Limpar busca e filtros"
  const bb = $('bnBusca'); bb.setAttribute('aria-expanded', String(document.body.classList.contains('busca-on')));
  bb.setAttribute('aria-label', 'Pesquisar técnico' + (state.busca ? ', pesquisa ativa' : ''));
  $('bnBuscaOn').hidden = !state.busca;
}
function buscaBarraAlternar() {
  const bi = $('busca');
  if (document.body.classList.contains('busca-on') && !state.busca) { document.body.classList.remove('busca-on'); buscaBarraAtualizar(); return; }
  document.body.classList.add('busca-on'); window.scrollTo({ top: 0 }); bi.focus();
  buscaBarraAtualizar();
}
$('busca').addEventListener('blur', () => setTimeout(buscaBarraAtualizar, 80));   // vazio ao sair do campo: a busca volta a ficar só no botão
$('bEqBtn').onclick = () => $('bFiltBtn').click();
document.querySelectorAll('#bnav button').forEach(x => x.addEventListener('click', e => {
  const k = x.dataset.a;
  if (k === 'menu') { e.stopPropagation(); bnMenuAlternar(); return; }   // 8.13: menu ☰ na barra de baixo (celular)
  if (typeof menusFechar === 'function') menusFechar(false);
  // 8.13: com uma página aberta (Escala, GPS, Buscar protocolo, Tipos de OS) a barra ficava "presa" nela: sai da página antes
  const naPagina = !!paginaAtual(); if (naPagina) sairPagina();
  if (k === 'prod') { if (emBacklog() || emRot()) fecharBacklog(); else if (!naPagina) window.scrollTo({ top: 0, behavior: 'smooth' }); }
  else if (k === 'blk') { if (!emBacklog() || emRot()) abrirBacklog(); else if (!naPagina) window.scrollTo({ top: 0, behavior: 'smooth' }); }
  else if (k === 'busca') buscaBarraAlternar();
  else (emBacklog() ? $('bFiltBtn') : $('filtroBtn')).click();          // o filtro da tela atual
  bnavAtualizar(); if (typeof sideAtualizar === 'function') sideAtualizar();
}));
/* 8.13: no celular o menu ☰ sai do topo e fica na barra de baixo. Abre o menu da tela de fundo (Produção, Backlog ou
   Roteirizador) como uma folha acima da barra; ao fechar, o menu volta para o lugar dele no topo. */
function bnMenuAlternar() {
  const host = $('bnMenuHost');
  if (!host.hidden) { menusFechar(false); return; }
  if (typeof menusFechar === 'function') menusFechar(false);
  const m = $(emRot() ? 'rMenuTopo' : emBacklog() ? 'bMenuTopo' : 'menuTopo'); if (!m) return;
  m._casa = m.parentElement; m._casaProx = m.nextSibling;
  host.appendChild(m); host.hidden = false; m.hidden = false;
  document.body.classList.add('bn-menu-on');
  $('bnMenu').setAttribute('aria-expanded', 'true'); $('bnMenu').classList.add('on');
  const l = Array.from(m.querySelectorAll('.mi')).filter(i => !i.hidden && i.offsetParent !== null); if (l[0]) l[0].focus({ preventScroll: true });
  m.scrollTop = 0;
}
function bnMenuDevolver(m) {
  if (!m || !m._casa) return;
  m._casa.insertBefore(m, m._casaProx && m._casaProx.parentElement === m._casa ? m._casaProx : null);
  m._casa = null; m._casaProx = null;
  const host = $('bnMenuHost'); if (!host.children.length) host.hidden = true;
  document.body.classList.remove('bn-menu-on');
  $('bnMenu').setAttribute('aria-expanded', 'false'); bnavAtualizar();
}
// a barra some com o teclado aberto (campo de texto em foco)
document.addEventListener('focusin', e => { if (e.target.matches && e.target.matches('input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]), textarea, select')) document.body.classList.add('kb'); });
document.addEventListener('focusout', () => setTimeout(() => { const f = document.activeElement; if (!f || !f.matches || !f.matches('input, textarea, select')) document.body.classList.remove('kb'); }, 60));
