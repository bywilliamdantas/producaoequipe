/* ----- Manual de utilização: abas por perfil, passo a passo e prints numerados (conteúdo em manual-dados.js) ----- */
(function () {
  const PERFIS = [['coordenador', 'Coordenador'], ['supervisor', 'Supervisor'], ['controlador', 'Controlador'], ['tecnico', 'Técnico']];
  let perfil = 'coordenador';
  // texto com **negrito** (sem innerHTML: o conteúdo nunca vira HTML)
  function rico(no, s) { String(s).split('**').forEach((p, i) => { if (!p) return; if (i % 2) no.appendChild(el('b', '', p)); else no.appendChild(document.createTextNode(p)); }); return no; }
  function desenhar() {
    const D = (typeof MANUAL !== 'undefined') ? MANUAL : null, corpo = $('mnCorpo'), idx = $('mnIdx'), pf = $('mnPerfis');
    pf.innerHTML = ''; corpo.innerHTML = ''; idx.innerHTML = '';
    PERFIS.forEach(([k, n]) => {
      const b = el('button', 'chp' + (k === perfil ? ' on' : ''), n); b.type = 'button'; b.setAttribute('aria-pressed', String(k === perfil));
      b.onclick = () => { perfil = k; desenhar(); $('dlgManual').scrollTop = 0; }; pf.appendChild(b);
    });
    if (!D || !D.perfis[perfil]) { corpo.appendChild(el('p', 'mhint', 'Manual indisponível.')); return; }
    let grupo = '', n = 0;
    const ul = el('ol', 'mn-lista');
    D.perfis[perfil].forEach(id => {
      const s = D.secoes[id]; if (!s) return;
      n++;
      if (s.grupo !== grupo) { grupo = s.grupo; corpo.appendChild(el('h2', 'mn-grupo', grupo)); }
      const li = el('li'); const a = el('a', '', s.t); a.href = '#mn-' + id;
      a.onclick = e => { e.preventDefault(); const t = $('mn-' + id); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      li.appendChild(a); ul.appendChild(li);
      const sec = el('section', 'mn-sec'); sec.id = 'mn-' + id;
      const h = el('h3'); h.appendChild(el('span', 'mn-n', String(n))); h.appendChild(document.createTextNode(s.t)); sec.appendChild(h);
      if (s.intro) sec.appendChild(rico(el('p', 'mn-intro'), s.intro));
      const row = el('div', 'mn-row');
      if (s.imgs && s.imgs.length) {
        const col = el('div', 'mn-figs');
        s.imgs.forEach(im => { const f = el('figure'); const i = document.createElement('img'); i.src = 'manual/img/' + im.f; i.alt = im.alt || s.t; i.loading = 'lazy'; i.decoding = 'async'; f.appendChild(i); if (im.leg) f.appendChild(el('figcaption', '', im.leg)); col.appendChild(f); });
        row.appendChild(col);
      }
      const tx = el('div', 'mn-txt');
      if (s.passos && s.passos.length) {
        const ol = el('ol', 'mn-passos'); s.passos.forEach((p, i) => { const l = el('li'); l.appendChild(el('span', 'mn-b', String(i + 1))); const sp = el('span', 'mn-t'); rico(sp, p); l.appendChild(sp); ol.appendChild(l); }); tx.appendChild(ol);
      }
      if (s.dica) { const d = el('p', 'mn-dica'); d.appendChild(el('b', '', 'Dica: ')); rico(d, s.dica); tx.appendChild(d); }
      row.appendChild(tx); sec.appendChild(row); corpo.appendChild(sec);
    });
    const t = el('p', 'mn-ind-t', 'Neste manual'); idx.appendChild(t); idx.appendChild(ul);
  }
  document.querySelectorAll('[data-manual]').forEach(b => b.addEventListener('click', () => {
    const p = typeof papel === 'function' ? papel() : ''; if (PERFIS.some(x => x[0] === p)) perfil = p;
    const abrir = () => { desenhar(); const d = $('dlgManual'); abrirDlg(d, b); d.scrollTop = 0; };
    if (typeof MANUAL !== 'undefined') { abrir(); return; }
    // 7.1: o conteúdo do manual (75 KB) só é carregado quando alguém abre a Ajuda
    const sc = document.createElement('script'); sc.src = 'js/manual-dados.js'; sc.onload = abrir; sc.onerror = abrir; document.head.appendChild(sc);
  }));
  $('mnFechar').onclick = () => $('dlgManual').close();
})();
