/* ----- tema claro / escuro / automático (Etapa 18) ----- */
const TEMA_K = 'dp_tema';
const mqClaro = window.matchMedia('(prefers-color-scheme: light)');
function temaEscolhido() { try { const v = localStorage.getItem(TEMA_K); return v === 'claro' || v === 'escuro' ? v : 'auto'; } catch (_) { return 'auto'; } }
function aplicarTema() {
  const e = temaEscolhido(), claro = e === 'claro' || (e === 'auto' && mqClaro.matches);
  document.documentElement.setAttribute('data-theme', claro ? 'light' : 'dark');
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', claro ? '#f4f6fb' : '#050b1d');
  document.querySelectorAll('.tema-btn').forEach(b => {
    b.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-' + (claro ? 'sun' : 'moon') + '"/></svg><span>Tema</span>';
    b.setAttribute('aria-label', 'Tema: ' + (e === 'auto' ? 'automático' : e) + '. Escolher');
  });
  document.querySelectorAll('#temaMenu button').forEach(b => { const on = b.dataset.t === e; b.setAttribute('aria-checked', String(on)); b.classList.toggle('on', on); });
}
if (mqClaro.addEventListener) mqClaro.addEventListener('change', aplicarTema); else mqClaro.addListener(aplicarTema);
/* ----- menu do topo (3 barrinhas): mesmos itens, mesma cor e mesma ordem na Produção e no Backlog ----- */
(function () {
  const fechar = foco => document.querySelectorAll('.hmenu').forEach(m => {
    if (m.hidden) return;
    m.hidden = true;
    const b = m.parentElement.querySelector('.menu-btn');
    if (b) { b.setAttribute('aria-expanded', 'false'); if (foco) b.focus(); }
  });
  const itens = m => Array.from(m.querySelectorAll('.mi')).filter(x => !x.hidden && x.offsetParent !== null);
  document.querySelectorAll('.menu-btn').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    const m = b.parentElement.querySelector('.hmenu'), abrir = m.hidden;
    fechar();
    if (!abrir) return;
    m.hidden = false; b.setAttribute('aria-expanded', 'true');
    const p = itens(m)[0]; if (p) p.focus();
  }));
  document.querySelectorAll('.hmenu').forEach(m => {
    // captura: fecha o menu e devolve o foco ao botão antes da ação do item (o foco volta certo depois dos diálogos)
    m.addEventListener('click', e => { if (e.target.closest('.mi') && !e.target.closest('.mi-keep')) { fechar(false); const b = m.parentElement.querySelector('.menu-btn'); if (b) b.focus({ preventScroll: true }); } }, true);
    m.addEventListener('keydown', e => {
      const l = itens(m), i = l.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); l[(i + 1) % l.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); l[(i + l.length - 1) % l.length].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); l[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); l[l.length - 1].focus(); }
      else if (e.key === 'Tab') fechar(false);
    });
  });
  document.addEventListener('click', e => { if (!e.target.closest('.hmenu')) fechar(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.querySelector('.hmenu:not([hidden])')) fechar(true); });
})();
(function () {
  const menu = document.getElementById('temaMenu'); let aberto = null;
  const anc = b => { const t = b.closest('.top'); return (t && t.querySelector('.menu-btn')) || b; };   // o seletor abre abaixo do botão do menu
  const fechar = () => { menu.hidden = true; if (aberto) { aberto.setAttribute('aria-expanded', 'false'); aberto = null; } };
  document.querySelectorAll('.tema-btn').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    if (aberto === b) { fechar(); return; }
    fechar(); aberto = b; b.setAttribute('aria-expanded', 'true'); menu.hidden = false;
    const r = anc(b).getBoundingClientRect();
    // sempre dentro da tela (no celular o seletor ficava fora da área visível e não dava para trocar o tema)
    const mw = menu.offsetWidth || 190, vw = document.documentElement.clientWidth || window.innerWidth;
    let x = Math.round(r.right - mw); x = Math.min(Math.max(8, x), vw - mw - 8);
    menu.style.top = Math.round(r.bottom + 6) + 'px'; menu.style.left = Math.max(8, x) + 'px'; menu.style.right = 'auto';
    const on = menu.querySelector('button.on') || menu.querySelector('button'); on.focus();
  }));
  menu.querySelectorAll('button').forEach(x => x.addEventListener('click', () => {
    try { localStorage.setItem(TEMA_K, x.dataset.t); } catch (_) {}
    aplicarTema(); const b = aberto; fechar(); if (b) anc(b).focus();
  }));
  menu.addEventListener('keydown', e => {
    const bs = Array.from(menu.querySelectorAll('button')), i = bs.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); bs[(i + 1) % bs.length].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); bs[(i + bs.length - 1) % bs.length].focus(); }
    else if (e.key === 'Escape') { e.stopPropagation(); const b = aberto; fechar(); if (b) anc(b).focus(); }
    else if (e.key === 'Tab') fechar();
  });
  document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target)) fechar(); });
})();
