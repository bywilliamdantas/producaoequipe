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
  document.querySelectorAll('#temaMenu button[data-t]').forEach(b => { const on = b.dataset.t === e; b.setAttribute('aria-checked', String(on)); b.classList.toggle('on', on); });
  document.querySelectorAll('.ap-tema [data-t]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === e)));   // 8.16: tema na Aparência
}
if (mqClaro.addEventListener) mqClaro.addEventListener('change', aplicarTema); else mqClaro.addListener(aplicarTema);
/* ----- 8.3: cor de destaque (azul, roxo, rosa, laranja, verde) · o Curujito muda junto ----- */
const COR_K = 'dp_cor';
const CORES = [['azul', 'Azul', '#008CFF'], ['roxo', 'Roxo', '#8B3DF5'], ['rosa', 'Rosa', '#F21D86'], ['laranja', 'Laranja', '#FF7A00'], ['verde', 'Verde', '#1FD68A'], ['grafite', 'Grafite', '#8A8F98']];
function corEscolhida() { try { const v = localStorage.getItem(COR_K); return CORES.some(c => c[0] === v) ? v : 'azul'; } catch (_) { return 'azul'; } }
function aplicarCor() {
  const c = corEscolhida(), suf = c === 'azul' ? '' : c + '-';
  if (c === 'azul') document.documentElement.removeAttribute('data-cor'); else document.documentElement.setAttribute('data-cor', c);
  document.querySelectorAll('img[src*="curujito-"]').forEach(im => {
    const m = im.getAttribute('src').match(/curujito-(?:[a-z]+-)?(\d+)\.webp/); if (m) im.setAttribute('src', 'icons/curujito-' + suf + m[1] + '.webp');
  });
  const fav = document.querySelector('link[rel=icon]'); if (fav) fav.setAttribute('href', 'icons/icon-' + suf + '192.png');
  document.querySelectorAll('.sd-cores').forEach(box => {
    if (!box.childElementCount) CORES.forEach(([k, n, hex]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'cor-sw'; b.dataset.cor = k;
      b.setAttribute('role', 'radio'); b.setAttribute('aria-label', n); b.title = n; b.style.setProperty('--sw', hex);
      b.addEventListener('click', e => { e.stopPropagation(); try { localStorage.setItem(COR_K, k); } catch (_) {} aplicarCor(); });
      box.appendChild(b);
    });
    box.querySelectorAll('.cor-sw').forEach(b => { const on = b.dataset.cor === c; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
  });
}
aplicarCor();
/* ----- 8.4: estilo de fundo (só no tema escuro) ----- */
const FUNDO_K = 'dp_fundo';
const FUNDOS = [['navy', 'Midnight Navy', '#071426', '#102344'], ['grafite', 'Graphite Dark', '#101318', '#252D39'], ['ametista', 'Black Amethyst', '#090711', '#251344'], ['oceano', 'Deep Ocean', '#071719', '#103640']];
function fundoEscolhido() { try { const v = localStorage.getItem(FUNDO_K); return FUNDOS.some(f => f[0] === v) ? v : 'navy'; } catch (_) { return 'navy'; } }
function aplicarFundo() {
  const f = fundoEscolhido();
  if (f === 'navy') document.documentElement.removeAttribute('data-fundo'); else document.documentElement.setAttribute('data-fundo', f);
  document.querySelectorAll('.sd-fundos').forEach(box => {
    if (!box.childElementCount) FUNDOS.forEach(([k, n, c0, c2]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'fundo-op'; b.dataset.fundo = k;
      b.setAttribute('role', 'radio'); b.title = n; b.style.setProperty('--c0', c0); b.style.setProperty('--c2', c2);
      b.innerHTML = '<i aria-hidden="true"></i><span></span>'; b.querySelector('span').textContent = n;
      b.addEventListener('click', e => { e.stopPropagation(); try { localStorage.setItem(FUNDO_K, k); } catch (_) {} aplicarFundo(); });
      box.appendChild(b);
    });
    box.querySelectorAll('.fundo-op').forEach(b => { const on = b.dataset.fundo === f; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
  });
}
aplicarFundo();
/* ----- menu do topo (3 barrinhas): mesmos itens, mesma cor e mesma ordem na Produção e no Backlog ----- */
(function () {
  const fechar = foco => document.querySelectorAll('.hmenu').forEach(m => {
    if (m.hidden) return;
    m.hidden = true;
    if (m._casa) {                                       // 8.13: aberto pela barra de baixo (celular): volta para o topo
      if (typeof bnMenuDevolver === 'function') bnMenuDevolver(m);
      if (foco) { const bm = document.getElementById('bnMenu'); if (bm) bm.focus(); }
      return;
    }
    const b = m.parentElement.querySelector('.menu-btn');
    if (b) { b.setAttribute('aria-expanded', 'false'); if (foco) b.focus(); }
  });
  window.menusFechar = fechar;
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
    m.addEventListener('click', e => { if (e.target.closest('.mi') && !e.target.closest('.mi-keep')) { const vb = !!m._casa; fechar(false); const b = vb ? document.getElementById('bnMenu') : m.parentElement.querySelector('.menu-btn'); if (b) b.focus({ preventScroll: true }); } }, true);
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
    let r = anc(b).getBoundingClientRect();
    if (!r.width && !r.height) {                          // 8.13: celular (botão do menu no topo escondido): abre acima da barra de baixo
      const bn = document.getElementById('bnav'), rb = bn ? bn.getBoundingClientRect() : null;
      const vw0 = document.documentElement.clientWidth || window.innerWidth;
      r = { right: vw0 - 8, bottom: (rb && rb.height ? rb.top : window.innerHeight) - (menu.offsetHeight || 220) - 14 };
    }
    // sempre dentro da tela (no celular o seletor ficava fora da área visível e não dava para trocar o tema)
    const mw = menu.offsetWidth || 190, vw = document.documentElement.clientWidth || window.innerWidth;
    let x = Math.round(r.right - mw); x = Math.min(Math.max(8, x), vw - mw - 8);
    menu.style.top = Math.round(r.bottom + 6) + 'px'; menu.style.left = Math.max(8, x) + 'px'; menu.style.right = 'auto';
    const on = menu.querySelector('button[data-t].on') || menu.querySelector('button'); on.focus();
  }));
  menu.querySelectorAll('button[data-t]').forEach(x => x.addEventListener('click', () => {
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

/* 8.8: topo transparente; ao rolar a página ganha vidro fosco (classe body.rolou) */
(function () {
  let at = null;
  const ver = () => { const r = (window.scrollY || document.documentElement.scrollTop) > 6; if (r !== at) { at = r; document.body.classList.toggle('rolou', r); } };
  window.addEventListener('scroll', ver, { passive: true }); ver();
})();

/* 8.16: Tema, Estilo de fundo e Cor de destaque ficam juntos na Aparência (saíram do menu lateral) */
document.querySelectorAll('.ap-tema [data-t]').forEach(b => b.addEventListener('click', () => {
  try { localStorage.setItem(TEMA_K, b.dataset.t); } catch (_) {}
  aplicarTema(); if (typeof topoAtualizar === 'function') topoAtualizar(); if (typeof sdSync === 'function') sdSync();
}));
aplicarTema(); aplicarCor(); aplicarFundo();
