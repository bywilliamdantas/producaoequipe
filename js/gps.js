/* ===================== 8.0: GPS Frota (rastreio ZUQ) =====================
   Só gestores. O servidor (acao=gps) junta a aba Técnicos (coluna Placa) com a posição em tempo real da ZUQ,
   o bairro/cidade (Google Maps) e a hora em que o carro ligou ou andou pela 1ª vez no dia ("saiu às").
   - Produção: a coluna "OS Hoje" vira "GPS" (bairro · cidade, situação do veículo e hora de saída).
   - Menu lateral: página "GPS Frota" com o resumo e a lista de todos os veículos, atualizando a cada 1 min.
   Sem o token da ZUQ no Apps Script (configurado:false) nada muda: a coluna OS Hoje continua no lugar.
   8.10: sem token, o servidor usa a aba GPS_Frota (cópia do mapa da ZUQ) e responde manual:true; a tela avisa que não é tempo real. */
const gps = { d: null, t: 0, k: '', busy: false, timer: 0, filtro: '', busca: '' };
const GPS_TTL = 60000;

const gpsChave = () => (state.cred && state.cred.login) + '|' + outrasSig('gps') + '|' + (state.sups || []).join(',');
const gpsKey = s => semAcento(String(s || '')).replace(/\s+/g, ' ').trim();
function gpsAtivo() { return !!(state.cred && !ehTec() && gps.d && gps.d.configurado && gps.k === gpsChave()); }
function gpsDe(t) {
  if (!gps.d || !gps.d.itens) return null;
  if (!gps.mapa) { gps.mapa = {}; gps.d.itens.forEach(i => { gps.mapa[gpsKey(i.tec)] = i; }); }
  return gps.mapa[gpsKey(t && t.nome)] || null;
}

async function gpsCarregar(forcar) {
  if (!state.cred || ehTec()) return;
  const k = gpsChave();
  if (!forcar && gps.k === k && gps.d && Date.now() - gps.t < GPS_TTL && !gps.d.pendentes) { gpsPintar(); return; }
  if (gps.busy) return;
  gps.busy = true;
  const antes = gpsAtivo();
  try {
    const q = qAuth(new URLSearchParams({ acao: 'gps' }));
    if (papel() === 'coordenador' && state.sups && state.sups.length) q.set('sups', state.sups.join('|'));
    outrasQ(q, 'gps');                                    // 8.15: equipes escolhidas no botão do GPS Frota
    const j = await buscarServidor(q, 40000);
    j.pendentes = (j.itens || []).some(i => i.pendente);
    gps.d = j; gps.mapa = null; gps.k = k; gps.t = Date.now(); gps.erro = '';
  } catch (e) {
    gps.erro = msgErro(e);
    if (gps.k !== k) gps.d = null;          // servidor antigo (sem acao=gps) ou outro usuário: fica sem GPS
  }
  gps.busy = false;
  // a coluna só troca quando o GPS liga/desliga; senão só atualiza o conteúdo das células
  gpsPintar();                                       // 8.9: a coluna GPS é fixa; só atualiza o conteúdo
  if (gps.d && gps.d.pendentes) { clearTimeout(gps.re); gps.re = setTimeout(() => gpsCarregar(true), 20000); }   // bairros/saídas que faltaram
}

/* ----- textos ----- */
const gpsHoraDia = ms => { if (!ms) return ''; const d = new Date(ms), h = new Date(); const hh = gpsHora(ms); return d.toDateString() === h.toDateString() ? 'hoje às ' + hh : String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + ' às ' + hh; };
const gpsHora = ms => { if (!ms) return ''; const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
function gpsHa(ms) {
  if (!ms) return '';
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (m < 1) return 'agora'; if (m < 60) return 'há ' + m + ' min';
  const h = Math.floor(m / 60); return h < 24 ? 'há ' + h + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : 'há ' + Math.floor(h / 24) + ' d';
}
// situação: mov (andando) · lig (ligado parado) · desl (desligado) · sinal (sem posição há mais de 30 min) · fora (placa não achada)
function gpsSit(i) {
  if (!i) return { k: 'nada', t: 'Sem GPS' };
  if (!i.achou) return { k: 'fora', t: 'Placa não encontrada' };
  // 8.10: no GPS manual (aba GPS_Frota) o "sem sinal" é medido contra a hora da cópia, não contra agora
  const ref = gps.d && gps.d.manual && gps.d.agora ? gps.d.agora : Date.now();
  // 8.11: ainda em casa depois do início do expediente (só no GPS manual, com a casa cadastrada na ZUQ)
  if (i.atrasoCasa) return { k: 'casa-atraso', t: 'Ainda em casa' + (gps.d && gps.d.inicio ? ' após ' + gps.d.inicio : '') };
  if (i.emCasa) return { k: 'casa', t: 'Em casa' + (i.casaDesde ? ' desde ' + gpsHora(i.casaDesde) : '') };
  if (!i.gpsTime || ref - i.gpsTime > 30 * 60000) return { k: 'sinal', t: 'Sem sinal ' + gpsHa(i.gpsTime) };
  if (i.manual && i.mov) return { k: 'mov', t: 'Em movimento' + ((i.kmh || 0) > 3 ? ' · ' + Math.round(i.kmh) + ' km/h' : '') };
  if (i.ignicao && (i.kmh || 0) > 3) return { k: 'mov', t: 'Em movimento · ' + Math.round(i.kmh) + ' km/h' };
  if (i.ignicao) return { k: 'lig', t: 'Parado ligado' };
  return { k: 'desl', t: 'Desligado' };
}
const gpsLocal = i => i && (i.bairro || i.cidade) ? [i.bairro, i.cidade].filter(Boolean).join(' · ') : (i && i.pendente ? 'Localizando…' : (i && i.achou && i.lat != null ? 'Local sem nome' : '—'));
const gpsMapa = i => i && i.lat != null ? 'https://www.google.com/maps?q=' + i.lat + ',' + i.lng : '';

/* ----- Produção: célula GPS (no lugar de OS Hoje) ----- */
function gpsCelula(t) {
  const c = el('div', 'tp-c tp-c-gps'); c.setAttribute('role', 'cell');
  c.dataset.gps = gpsKey(t.nome);
  gpsCelPintar(c, gpsDe(t), t);
  return c;
}
function gpsCelPintar(c, i, t) {
  c.innerHTML = '';
  // 8.9: a coluna GPS fica sempre; sem dados ainda ou sem a ZUQ configurada, mostra isso de forma discreta
  if (!gps.d || !gps.d.configurado) {
    const lin = el('div', 'gp-l'); lin.appendChild(el('i', 'gp-dot gp-nada'));
    lin.appendChild(el('span', 'gp-loc', !gps.d ? (gps.erro ? 'GPS indisponível' : 'Localizando…') : 'GPS não configurado'));
    c.appendChild(lin); c.classList.remove('gp-link'); c.onclick = null;
    c.title = !gps.d ? (gps.erro || 'Buscando a posição dos veículos') : 'Falta o token da ZUQ (ZUQ_TOKEN) no Apps Script';
    return;
  }
  const s = gpsSit(i);
  const lin = el('div', 'gp-l');
  lin.appendChild(el('i', 'gp-dot gp-' + s.k));
  // linha 1: bairro (ou a cidade, se não houver bairro) · linha 2: cidade e hora de saída
  const temB = i && i.achou && i.bairro;
  const casaTxt = i && i.achou && (i.atrasoCasa || i.emCasa) ? s.t : '';     // 8.11: "Ainda em casa após 08:00" / "Em casa desde 07:10"
  const loc = el('span', 'gp-loc' + (i && i.atrasoCasa ? ' gp-alerta' : ''), casaTxt || (i ? (i.achou ? (temB ? i.bairro : gpsLocal(i)) : (i.placa || 'Sem placa')) : 'Sem placa'));
  lin.appendChild(loc);
  c.appendChild(lin);
  // 8.10: no GPS manual não há hora de saída; mostra a hora da posição
  // 8.11: no manual, "Saiu HH:MM" quando a ZUQ registrou a saída de casa hoje; senão a hora da posição
  const sai = i && i.achou ? (i.manual ? (i.saida ? 'Saiu ' + gpsHora(i.saida) : (i.gpsTime ? 'Posição ' + gpsHora(i.gpsTime) : '')) : (i.saida ? 'Saiu ' + gpsHora(i.saida) : (i.pendente ? '' : 'Não saiu hoje'))) : '';
  const sub = el('span', 'gp-sub', [sai, casaTxt ? (i.bairro || i.cidade) : (temB ? i.cidade : '')].filter(Boolean).join(' · '));
  if (sub.textContent) c.appendChild(sub);
  c.title = (t ? tc(t.nome) + ' · ' : '') + (i ? (i.placa ? i.placa + ' · ' : '') + (i.achou ? gpsLocal(i) + ' · ' : '') + s.t + (i.gpsTime ? ' · posição ' + gpsHa(i.gpsTime) : '') : 'Sem placa na aba Técnicos');
  c.classList.toggle('gp-link', !!gpsMapa(i));
  c.onclick = gpsMapa(i) ? () => window.open(gpsMapa(i), '_blank', 'noopener') : null;
}
function gpsPintar() {
  if (typeof sdContadores === 'function') sdContadores();      // 8.16: número no menu lateral
  if (state.cred && !ehTec()) document.querySelectorAll('.tp-c-gps[data-gps]').forEach(c => gpsCelPintar(c, gps.mapa ? gps.mapa[c.dataset.gps] : gpsDe({ nome: c.dataset.gps }), null));
  if ($('dlgGps') && $('dlgGps').open) gpsDesenhar();
}

/* ----- página GPS Frota ----- */
function abrirGps() {
  if (ehTec() || !state.cred) return;
  abrirPagina($('dlgGps'));
  gpsDesenhar();
  gpsCarregar(!gps.d || Date.now() - gps.t > 30000);
  clearInterval(gps.timer);
  gps.timer = setInterval(() => { if ($('dlgGps').open && !document.hidden) gpsCarregar(true); }, GPS_TTL);
}
$('gFechar').onclick = () => $('dlgGps').close();
$('dlgGps').addEventListener('close', () => clearInterval(gps.timer));
$('gRef').onclick = () => { $('gRef').classList.add('girando'); gpsCarregar(true).finally(() => $('gRef').classList.remove('girando')); };

function gpsDesenhar() {
  const b = $('gCorpo'); if (!b) return;
  const d = gps.d;
  $('gHora').textContent = d && d.agora ? (d.manual ? 'Cópia da ZUQ de ' + gpsHoraDia(d.agora) : 'Atualizado às ' + gpsHora(d.agora)) : '';
  b.innerHTML = '';
  if (!d) {
    b.appendChild(el('div', 'g-vazio', gps.busy || !gps.erro ? 'Carregando as posições…' : gps.erro));
    return;
  }
  if (!d.configurado) {
    const v = el('div', 'g-vazio g-cfg');
    v.innerHTML = '<b>GPS Frota ainda não configurado</b><span>No Apps Script, abra Configurações do projeto › Propriedades do script e crie <code>ZUQ_TOKEN</code> com o token da API da ZUQ. Depois preencha a coluna <code>Placa</code> na aba Técnicos.</span>';
    b.appendChild(v); return;
  }
  if (d.erro) b.appendChild(el('div', 'g-aviso', 'A ZUQ não respondeu: ' + d.erro));
  if (d.manual) b.appendChild(el('div', 'g-aviso g-manual', 'Posições copiadas da ZUQ ' + (d.agora ? gpsHa(d.agora) + ' (' + gpsHoraDia(d.agora) + ')' : '') + '. Não é tempo real: só muda quando a aba GPS_Frota é atualizada.'));
  const itens = (d.itens || []).slice();
  const cont = { mov: 0, lig: 0, desl: 0, sinal: 0, fora: 0, casa: 0, 'casa-atraso': 0 }; let saiu = 0;
  itens.forEach(i => { i._s = gpsSit(i); cont[i._s.k] = (cont[i._s.k] || 0) + 1; if (i.saida) saiu++; });
  // resumo
  const k = el('section', 'kpis bk g-kpis'); k.setAttribute('aria-label', 'Resumo da frota');
  const kAtraso = d.manual ? [['bad', 'casa-atraso', 'Em casa após ' + (d.inicio || '08:00'), cont['casa-atraso'], 'home'], ['', 'casa', 'Em casa', cont.casa, 'home']] : [];   // 8.11
  [['', '', 'Veículos', itens.length, 'pin'], ...kAtraso, ['ok', 'mov', 'Em movimento', cont.mov, 'route'], ['warn', 'lig', 'Parados ligados', cont.lig, 'power'],
   ['', 'desl', 'Desligados', cont.desl, 'stop'], ['pur', 'saiu', 'Saíram hoje', saiu, 'home'], ['bad', 'sinal', 'Sem sinal', cont.sinal + cont.fora, 'signal']].filter(x => !(d.manual && x[1] === 'saiu' && !itens.some(i => i.saida))).forEach(([cls, f, n, v, i]) => {
    const sel = !!f && gps.filtro === f;
    const c = el('button', 'kpi clk ' + cls + (sel ? ' on' : '') + (!v ? ' zero' : '')); c.type = 'button'; c.setAttribute('aria-pressed', String(sel));
    c.innerHTML = ic(i); c.appendChild(el('b', '', String(v))); c.appendChild(el('span', '', n));
    c.onclick = () => { gps.filtro = gps.filtro === f ? '' : f; gpsDesenhar(); };
    k.appendChild(c);
  });
  b.appendChild(k);
  // busca
  const bar = el('div', 'g-bar');
  const inp = el('input', 'g-busca'); inp.type = 'search'; inp.placeholder = 'Buscar técnico, placa, bairro ou cidade'; inp.value = gps.busca;
  inp.setAttribute('aria-label', 'Buscar na frota');
  inp.oninput = () => { gps.busca = inp.value; gpsLista(); };
  bar.appendChild(inp); b.appendChild(bar);
  const lista = el('div', 'g-lista'); lista.id = 'gLista'; lista.setAttribute('role', 'list'); b.appendChild(lista);
  gpsLista();
  if (d.semPlaca && d.semPlaca.length) b.appendChild(el('p', 'g-nota', 'Sem placa na aba Técnicos: ' + d.semPlaca.map(tc).join(', ') + '.'));
}
const GPS_ORD = { 'casa-atraso': -1, mov: 0, lig: 1, desl: 2, casa: 2.5, sinal: 3, fora: 4 };
function gpsLista() {
  const l = $('gLista'); if (!l || !gps.d) return;
  const q = semAcento(gps.busca).trim();
  const f = gps.filtro;
  const itens = (gps.d.itens || []).filter(i => {
    if (f === 'saiu' ? !i.saida : f === 'sinal' ? !(i._s.k === 'sinal' || i._s.k === 'fora') : f && i._s.k !== f) return false;
    return !q || semAcento([i.tec, i.placa, i.bairro, i.cidade, i.sup].join(' ')).includes(q);
  }).sort((a, b) => (GPS_ORD[a._s.k] - GPS_ORD[b._s.k]) || String(a.tec).localeCompare(String(b.tec), 'pt-BR'));
  l.innerHTML = '';
  if (!itens.length) { l.appendChild(el('div', 'g-vazio', 'Nenhum veículo neste filtro.')); return; }
  itens.forEach(i => {
    const r = el('div', 'g-item'); r.setAttribute('role', 'listitem');
    const s = i._s;
    const a = el('div', 'g-tec');
    a.appendChild(el('b', '', tc(i.tec)));
    a.appendChild(el('small', '', [i.placa, i.sup ? tc(i.sup) : ''].filter(Boolean).join(' · ')));
    const st = el('div', 'g-st'); st.appendChild(el('i', 'gp-dot gp-' + s.k)); st.appendChild(el('span', '', s.t));
    const lo = el('div', 'g-loc');
    lo.appendChild(el('span', '', i.achou ? gpsLocal(i) : '—'));
    lo.appendChild(el('small', '', i.manual ? (i.rua && i.rua !== i.bairro ? i.rua : '') : (i.gpsTime ? 'Posição ' + gpsHa(i.gpsTime) : '')));
    const sa = el('div', 'g-sai');
    // 8.11: saída de casa também no manual (relatório de pontos de referência da ZUQ); sem casa cadastrada, hora da posição
    const mSai = i.manual && !i.saida && !i.emCasa && !i.casa;
    sa.appendChild(el('small', '', mSai ? 'Posição às' : 'Saiu de casa'));
    sa.appendChild(el('b', i.atrasoCasa ? 'gp-alerta' : '', mSai ? (i.gpsTime ? gpsHora(i.gpsTime) : '—') : (i.saida ? gpsHora(i.saida) : (i.emCasa ? 'Não saiu' : (i.pendente ? '…' : '—')))));
    r.append(a, st, lo, sa);
    const u = gpsMapa(i);
    if (u) {
      const m = el('a', 'g-map'); m.href = u; m.target = '_blank'; m.rel = 'noopener';
      m.setAttribute('aria-label', 'Ver ' + tc(i.tec) + ' no mapa'); m.title = 'Ver no mapa';
      m.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-pin"/></svg>';
      r.appendChild(m);
    } else r.appendChild(el('span', 'g-map g-map-x'));
    l.appendChild(r);
  });
}
document.querySelectorAll('.gpsbtn').forEach(b => b.addEventListener('click', abrirGps));

outrasRegistrar('gps', () => gpsCarregar(true));   // 8.15
