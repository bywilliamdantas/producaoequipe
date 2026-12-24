/* ============ VISUAL MIDNIGHT BLUE (5.0) ============
   Menu lateral (computador), status "Atualizado em" no topo, sino (OS que vencem em 4 h) e lua (tema claro/escuro).
   Não muda a lógica das telas: só chama as mesmas funções dos menus. */
const PAPEL_LONGO = { tecnico: 'Técnico', supervisor: 'Supervisor de Operações', controlador: 'Controlador', coordenador: 'Coordenador' };
function telaAtual() { return paginaAtual() || (emRot() ? 'rot' : emBacklog() ? 'blk' : 'prod'); }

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
  $('side').querySelector('[data-sd="esc"]').hidden = !pp;                                          // 5.9: Escala; 8.12: o técnico vê "Minha escala" (só a dele, mês atual)
  $('side').querySelector('[data-sd="gps"]').hidden = !pp || tec;                                   // 8.0: GPS Frota só para gestores
  document.querySelectorAll('.gpsbtn').forEach(b => { b.hidden = !pp || tec; });
  document.querySelectorAll('.escalabtn').forEach(b => { b.hidden = !pp; });
  document.querySelectorAll('[data-sd="esc"] span, .escalabtn span').forEach(s => { s.textContent = tec ? 'Minha escala' : 'Escala'; });
  document.querySelectorAll('.tiposbtn').forEach(b => { b.hidden = !pp || tec; });
  $('side').querySelector('[data-sd="tipos"]').hidden = !pp || tec;                                 // 8.16
  $('side').querySelector('[data-sd="imp"]').hidden = !pp || tec;                                   // 8.19: Importar bases
  document.querySelectorAll('.impbtn').forEach(b => { b.hidden = !pp || tec; });
  document.querySelectorAll('.msgbtn, [data-sd="msg"]').forEach(b => { b.hidden = !pp || tec; });      // 8.23: Mensagens
  $('tpActs').hidden = !pp || tec;                                                                   // 8.16: CSV e Imprimir na Produção
  document.querySelectorAll('.embreve-sd, .embrevebtn').forEach(b => { b.hidden = !pp; });
  if (typeof outrasPintarTodos === 'function') outrasPintarTodos();                             // 8.15: botões "Outras equipes"
  // 8.14: Premiação já funciona para gestores (sem o selo "Em breve"); para o técnico continua em breve
  document.querySelectorAll('[data-sd="premio"] .sd-tag, .embrevebtn[data-eb="premio"] small, [data-sd="bh"] .sd-tag, .embrevebtn[data-eb="bh"] small').forEach(x => { x.hidden = !tec; });          // 8.12: Premiação e Saldo BH (em breve)                  // 6.1: Tipos de OS só para gestores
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
  sdSync();
  // 8.16: título de cada grupo de telas some quando nenhuma tela dele aparece (ex.: técnico)
  document.querySelectorAll('#side .sd-blk').forEach(g => { g.hidden = !Array.from(g.querySelectorAll('[data-sd], .sd-grp')).some(b => !b.hidden); });
  sdContadores();
}
// 8.16: números ao lado das telas: Backlog = OS atrasadas; GPS Frota = técnicos ainda em casa depois do início do expediente
function sdContadores() {
  const pinta = (id, n, dica) => { const b = $(id); if (!b) return; b.hidden = !n; b.textContent = n > 99 ? '99+' : String(n || ''); b.title = n ? dica : ''; if (b.parentElement) b.parentElement.setAttribute('aria-description', n ? dica : ''); };
  const ab = typeof bl !== 'undefined' ? (bl.itensAbertos && bl.itensAbertos.length ? bl.itensAbertos : bl.itens || []) : [];
  const nAtr = state.cred ? ab.filter(x => x.atr).length : 0;
  pinta('sdCntBlk', nAtr, nAtr + (nAtr === 1 ? ' OS atrasada' : ' OS atrasadas'));
  const nCasa = state.cred && !ehTec() && typeof gps !== 'undefined' && gps.d && gps.d.itens ? gps.d.itens.filter(i => i.atrasoCasa).length : 0;
  pinta('sdCntGps', nCasa, nCasa + (nCasa === 1 ? ' técnico ainda em casa' : ' técnicos ainda em casa') + ' depois das ' + ((gps.d && gps.d.inicio) || '08:00'));
}
document.querySelectorAll('#side [data-sd]').forEach(b => b.addEventListener('click', () => {
  const k = b.dataset.sd;
  if (k === 'inicio' || k === 'prod') { if (telaAtual() !== 'prod') fecharBacklog(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  else if (k === 'blk') { if (telaAtual() !== 'blk') abrirBacklog(); else window.scrollTo({ top: 0, behavior: 'smooth' }); }
  else if (k === 'rot') abrirRot();
  else if (k === 'esc') { abrirEscala(b); return; }
  else if (k === 'gps') { abrirGps(); return; }                                // 8.0
  else if (k === 'busca') { abrirRastreio(b); return; }
  else if (k === 'tipos') { abrirTipos(b); return; }                          // 8.16: Tipos de OS virou tela do menu (Consultas)
  else if (k === 'premio' && !ehTec()) { abrirPremio(b); return; }            // 8.14: Premiação liberada para gestores
  else if (k === 'bh' && !ehTec()) { abrirBh(b); return; }
  else if (k === 'msg') { abrirMensagens(); return; }                        // 8.23: Mensagens (gestores)
  else if (k === 'imp') { abrirImportar(b); return; }                        // 8.19: Importar bases (gestores)                    // 8.14: Saldo BH liberado para gestores
  else if (k === 'premio' || k === 'bh') { abrirEmBreve(k, b); return; }       // 8.12 (técnico: Premiação ainda em breve)
  else if (k === 'equipe') $('acessBtn').click();
  else if (k === 'rel') $('gestBtn').click();
  else if (k === 'cfg') $('exibBtn').click();
  sideAtualizar();
}));

/* ----- 5.3: itens do menu ☰ dentro do menu lateral (computador), em grupos que abrem e fecham -----
   Cada item do menu lateral aciona o mesmo botão do menu ☰ da tela atual (mesma regra de quem vê o quê). */
const SD_MENU = { prod: 'menuTopo', blk: 'bMenuTopo', rot: 'rMenuTopo' };
const SD_ALVO = {
  acess: '.acessbtn', gest: { prod: '#gestBtn', blk: '#bGestBtn' }, csv: { prod: '#mCsv', blk: '#bmCsv' }, print: { prod: '#mPrint', blk: '#bmPrint' },
  tipos: '.tiposbtn', equipes: { blk: '#bFiltBtn' }, exib: { prod: '#exibBtn', blk: '#bExibBtn' }, tv: '.tvbtn',
  notif: '.notifbtn', aviso: '.avisobtn', wa: '.wabtn', inst: '.instbtn', atualv: '.atualvbtn', manual: '.manualbtn', sobre: '.sobrebtn', sair: '.sairbtn'
};
function sdAlvo(k) {
  const t = telaAtual(), d = SD_ALVO[k], m = $(SD_MENU[t]);
  if (!d) return null;
  if (typeof d === 'string') return (m && m.querySelector(d)) || $('menuTopo').querySelector(d);
  return d[t] ? document.querySelector(d[t]) : null;
}
const sdVisivel = x => !!x && !x.hidden && getComputedStyle(x).display !== 'none';
function sdSync() {
  document.querySelectorAll('#side [data-px]').forEach(b => {
    const k = b.dataset.px;
    if (k === 'cor' || k === 'fundo') return;                                               // 8.3: cor de destaque (tema.js cuida)
    if (k === 'tema') {
      const e = temaEscolhido();
      b.querySelectorAll('[data-t]').forEach(x => { const on = x.dataset.t === e; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); });
      return;
    }
    const x = sdAlvo(k); b.hidden = !sdVisivel(x); if (!x) return;
    const sm = b.querySelector('small'), xs = x.querySelector('small');
    if (sm) sm.textContent = xs ? xs.textContent : '';
    if (b.getAttribute('role') === 'switch') { const on = x.getAttribute('aria-checked') === 'true'; b.setAttribute('aria-checked', String(on)); b.classList.toggle('on', on); }
    if (x.title) b.title = x.title; else b.removeAttribute('title');
  });
  document.querySelectorAll('#side .sd-grp').forEach(g => { g.hidden = !Array.from(g.querySelectorAll('[data-px]')).some(b => !b.hidden); });
}
document.querySelectorAll('#side [data-px]').forEach(b => {
  if (b.dataset.px === 'cor' || b.dataset.px === 'fundo') return;                                        // 8.3: os botões de cor se ligam em tema.js
  if (b.dataset.px === 'tema') {
    b.querySelectorAll('[data-t]').forEach(x => x.addEventListener('click', () => { try { localStorage.setItem(TEMA_K, x.dataset.t); } catch (_) {} aplicarTema(); topoAtualizar(); sdSync(); }));
    return;
  }
  b.addEventListener('click', e => { e.stopPropagation(); const x = sdAlvo(b.dataset.px); if (x) x.click(); setTimeout(sdSync, 50); setTimeout(sdSync, 600); });
});
document.querySelectorAll('#side .sd-gb').forEach(gb => gb.addEventListener('click', () => {
  const abrir = gb.getAttribute('aria-expanded') !== 'true';
  document.querySelectorAll('#side .sd-gb').forEach(o => { o.setAttribute('aria-expanded', 'false'); $(o.getAttribute('aria-controls')).hidden = true; o.parentElement.classList.remove('aberto'); });
  if (abrir) { gb.setAttribute('aria-expanded', 'true'); $(gb.getAttribute('aria-controls')).hidden = false; gb.parentElement.classList.add('aberto'); }
  try { localStorage.setItem('dp_sd_grp', abrir ? gb.parentElement.dataset.g : ''); } catch (_) {}
  sdSync();
}));
(function () { let g = ''; try { g = localStorage.getItem('dp_sd_grp') || ''; } catch (_) {} const b = g && document.querySelector('#side .sd-grp[data-g="' + g + '"] .sd-gb'); if (b) b.click(); })();

/* ----- topo: "Atualizado em", sino e lua ----- */
function topoAtualizar() {
  const t = telaAtual();
  const em = t === 'rot' ? rt.ultima : t === 'blk' ? bl.dadosEm : state.dadosEm;
  const velho = t === 'rot' ? false : t === 'blk' ? (bl.doCache || bl.offline) : (state.doCache || state.offline);
  const st = $({ prod: 'pTopSt', blk: 'bTopSt', rot: 'rTopSt' }[t]);
  if (st) {
    let hora = em ? hhmm(em) : '--:--', idade = null;
    const ms = t === 'prod' && state.periodo === 'hoje' && state.dados ? Number(state.dados.hojeAtualizadoMs) : t === 'blk' && bl.dados ? Number(bl.dados.abertosAtualizadoMs) || 0 : 0;
    if (ms) { hora = hhmm(ms); idade = (Date.now() - ms) / 60000; }
    st.hidden = !em && !ms; st.classList.toggle('velho', !!velho);
    // cor do ponto pela idade da sincronização (Sincronismo!B2): até 30 min verde, 31–60 âmbar, mais de 60 vermelho
    st.classList.toggle('sync-warn', idade != null && idade > 30 && idade <= 60); st.classList.toggle('sync-bad', idade != null && idade > 60);
    st.querySelector('b').textContent = hora;
    let h = st.querySelector('.st-ha'); if (!h) { h = el('small', 'st-ha'); st.querySelector('span').appendChild(h); }
    h.textContent = idade != null && !isNaN(idade) && idade >= 0 ? ' · há ' + fmtIdade(idade) : '';
    st.title = ms ? (t === 'blk' ? 'Última atualização da base de abertos: ' : 'Última atualização da base de hoje: ') + (fmtStamp(ms) || hora) : 'Dados carregados às ' + hora;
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
sideAtualizar(); topoAtualizar();

/* 5.6: menu lateral (computador) com seta para ocultar / mostrar; a escolha fica guardada no aparelho */
(function () {
  const b = $('sdTog'); if (!b) return;
  const pintar = off => {
    document.body.classList.toggle('sd-off', off);
    b.setAttribute('aria-expanded', String(!off));
    const t = off ? 'Mostrar menu lateral' : 'Ocultar menu lateral';
    b.setAttribute('aria-label', t); b.title = t;
  };
  let off = false; try { off = localStorage.getItem('dp_sd_off') === '1'; } catch (_) {}
  pintar(off);
  b.addEventListener('click', () => {
    off = !document.body.classList.contains('sd-off'); pintar(off);
    try { localStorage.setItem('dp_sd_off', off ? '1' : '0'); } catch (_) {}
  });
})();

/* 7.1: aviso "sem validade oficial para premiação" vai para o rodapé da tela (continua no login e no Sobre) */
document.querySelectorAll('.ofic').forEach(o => { o.classList.add('ofic-rod'); o.parentElement.appendChild(o); });

/* ----- 8.12: Premiação e Saldo BH — seções criadas, ainda em implementação ----- */
const EM_BREVE = {
  premio: { t: 'Premiação', ic: 'trophy', tec: 'Aqui você vai acompanhar o seu resultado do mês: pontuação, nível alcançado (Prata, Ouro, Platina, Diamante) e o valor do prêmio.', ges: 'Aqui você vai acompanhar a premiação da equipe: pontuação, nível e valor de cada técnico, e cada técnico verá só o próprio resultado.' },
  bh: { t: 'Saldo BH', ic: 'hourglass', tec: 'Aqui você vai consultar o seu saldo de banco de horas (crédito ou débito) atualizado.', ges: 'Aqui você vai acompanhar o saldo de banco de horas da equipe e subir o relatório do ponto para atualizar o sistema; cada técnico verá só o próprio saldo.' }
};
function abrirEmBreve(k, opener) {
  const x = EM_BREVE[k]; if (!x) return;
  $('ebTit').textContent = x.t;
  $('ebIc').setAttribute('href', '#i-' + x.ic);
  $('ebTx').textContent = papel() === 'tecnico' ? x.tec : x.ges;
  abrirDlg($('dlgEmBreve'), opener);
}
document.querySelectorAll('.embrevebtn').forEach(b => b.addEventListener('click', () => { if (b.dataset.eb === 'premio' && !ehTec()) abrirPremio(b); else if (b.dataset.eb === 'bh' && !ehTec()) abrirBh(b); else abrirEmBreve(b.dataset.eb, b); }));
$('ebFechar').onclick = () => $('dlgEmBreve').close();

/* 8.17: cada seção de telas (Operação, Equipe, Consultas) abre e fecha pela setinha; fica guardado neste aparelho.
   Padrão: Consultas e Sistema começam fechadas (8.18). */
(function () {
  const K = 'dp_sd_blk', PADRAO = { op: true, eq: true, cons: false, sis: false };
  let est = {}; try { est = JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (_) {}
  document.querySelectorAll('#side .sd-blk').forEach(g => {
    const k = g.dataset.blk, bt = g.querySelector('.sd-sec'); if (!bt) return;
    const pinta = aberto => { g.classList.toggle('fechado', !aberto); bt.setAttribute('aria-expanded', String(aberto)); };
    pinta(k in est ? !!est[k] : PADRAO[k] !== false);
    bt.addEventListener('click', () => {
      const aberto = g.classList.contains('fechado'); pinta(aberto); est[k] = aberto;
      try { localStorage.setItem(K, JSON.stringify(est)); } catch (_) {}
    });
  });
})();
