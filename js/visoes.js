/* ----- Sobre, aviso de dados não oficiais, troca de senha ----- */
document.querySelectorAll('[data-sobre]').forEach(b => b.addEventListener('click', () => abrirDlg($('dlgSobre'), b)));
$('sobreFechar').onclick = () => $('dlgSobre').close();
document.querySelectorAll('.ofic-b').forEach(b => b.addEventListener('click', () => {      // uma linha; toque para ler o texto completo
  const p = b.parentElement.querySelector('p'), abrir = p.hidden;
  p.hidden = !abrir; b.setAttribute('aria-expanded', String(abrir));
}));
$('tsSair').onclick = () => { state.trocar = false; sair(); };
new MutationObserver(() => {                                       // botão de atualizar: estado "carregando" e rótulo acessível
  const l = document.body.classList.contains('loading');
  ['refBtn', 'bRef'].forEach(id => { const b = $(id); b.classList.toggle('girando', l); b.setAttribute('aria-busy', String(l)); b.setAttribute('aria-label', l ? 'Atualizando dados' : 'Atualizar dados'); });
}).observe(document.body, { attributes: true, attributeFilter: ['class'] });

/* ----- Visões salvas (servidor + cache local) ----- */
state.visoes = []; state.visoesOk = false;
const lcKeyVis = () => LC + lcUser() + ':vis';
function visoesLerLocal() { try { const o = JSON.parse(localStorage.getItem(lcKeyVis()) || 'null'); return Array.isArray(o) ? o : []; } catch (_) { return []; } }
function visoesGravarLocal(l) { try { localStorage.setItem(lcKeyVis(), JSON.stringify(l)); } catch (_) {} }
function filtroAtual() { return { periodo: state.periodo, ini: state.ini, fim: state.fim, cal: state.cal || { dias: [], meses: [] }, ordem: state.ordem, dir: state.dir, escala: state.escala, sups: papel() === 'coordenador' ? state.sups : [] }; }
function igualFiltro(f) {
  const a = filtroAtual(), n = x => JSON.stringify([x.periodo, x.ini || '', x.fim || '', (x.cal && x.cal.dias) || [], (x.cal && x.cal.meses) || [], x.ordem, x.dir || '', x.escala || '', (x.sups || []).slice().sort()]);
  return n(a) === n(f);
}
async function visoesCarregar() {
  if (ehTec()) return;
  state.visoes = visoesLerLocal(); vChipsDesenhar(); vsDesenhar();
  try { const j = await buscarServidor(authObj({ acao: 'visoesListar' }), 20000); state.visoes = j.visoes || []; visoesGravarLocal(state.visoes); } catch (_) {}
  vChipsDesenhar(); vsDesenhar();
}
function aplicarVisao(v) {
  const f = v.f || {};
  state.periodo = f.periodo || 'hoje'; state.ini = f.ini || ''; state.fim = f.fim || ''; state.cal = f.cal || { dias: [], meses: [] };
  state.ordem = f.ordem || 'sup'; state.dir = f.dir || ''; state.escala = f.escala || '';
  if (papel() === 'coordenador') { const ok = listaSups().map(nk); state.sups = (f.sups || []).filter(k => ok.includes(k)); store.set(supKey(), state.sups); }   // só equipes do alcance
  salvarFiltros();
  if ($('dlgFiltro').open) $('dlgFiltro').close();
  carregar();
}
function vChipsDesenhar() {
  const box = $('vChips'); if (!box) return;
  box.innerHTML = ''; box.hidden = ehTec() || !state.visoes.length;
  state.visoes.forEach(v => {
    const b = el('button', 'chp' + (igualFiltro(v.f || {}) ? ' on' : ''), v.nome); b.type = 'button';
    b.setAttribute('aria-pressed', String(igualFiltro(v.f || {}))); b.title = 'Aplicar a visão "' + v.nome + '"';
    b.onclick = () => aplicarVisao(v); box.appendChild(b);
  });
}
function vsDesenhar() {
  const box = $('vsLista'); if (!box) return;
  box.innerHTML = '';
  if (!state.visoes.length) box.appendChild(el('p', 'mhint', 'Nenhuma visão salva ainda.'));
  state.visoes.forEach(v => {
    const r = el('div', 'vs-item');
    const a = el('button', 'btn vs-ap', v.nome); a.type = 'button'; a.onclick = () => aplicarVisao(v);
    const x = el('button', 'btn vs-x'); x.type = 'button'; x.innerHTML = ic('close'); x.setAttribute('aria-label', 'Excluir a visão ' + v.nome); x.title = 'Excluir';
    x.onclick = async () => {
      try { const j = await buscarServidor(authObj({ acao: 'visoesExcluir', id: v.id }), 20000); state.visoes = j.visoes || []; visoesGravarLocal(state.visoes); vsDesenhar(); vChipsDesenhar(); }
      catch (e) { $('vsMsg').textContent = msgErro(e); }
    };
    r.appendChild(a); r.appendChild(x); box.appendChild(r);
  });
  const t = ehTec(); [$('vsLbl'), document.querySelector('.vs-box')].forEach(n => { if (n) n.hidden = t; });
}
$('vsSalvar').onclick = async () => {
  const nome = $('vsNome').value.trim();
  if (!nome) { $('vsMsg').textContent = 'Dê um nome para a visão.'; $('vsNome').focus(); return; }
  // salva o que está escolhido no diálogo agora (sem precisar aplicar antes)
  const f = filtroAtual();
  f.periodo = $('fPeriodo').value; f.ini = $('fIni').value; f.fim = $('fFim').value; f.cal = calSerial(); f.ordem = $('fOrd').value; f.escala = $('fEsc').value;
  if (papel() === 'coordenador') f.sups = Array.from(fSupSel);
  $('vsSalvar').disabled = true; $('vsMsg').textContent = 'Salvando…';
  try {
    const j = await buscarServidor(authObj({ acao: 'visoesSalvar', nome: nome, f: f }), 20000);
    state.visoes = j.visoes || []; visoesGravarLocal(state.visoes); $('vsNome').value = ''; $('vsMsg').textContent = 'Visão salva.'; vsDesenhar(); vChipsDesenhar();
  } catch (e) { $('vsMsg').textContent = msgErro(e); }
  finally { $('vsSalvar').disabled = false; }
};
$('filtroBtn').addEventListener('click', () => { $('vsMsg').textContent = ''; vsDesenhar(); });
