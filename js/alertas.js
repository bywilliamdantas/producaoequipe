/* ----- Alerta de técnico abaixo da meta (Prompt 16) -----
   Projeção linear = concluídos / fração do expediente. Alerta quando projeção < Meta I x limite (% da aba Config), depois do horário mínimo. */
const ALERTA_K = 'dp_alertas';
function minutosAgora() { const p = {}; new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).forEach(x => p[x.type] = x.value); return (+p.hour) * 60 + (+p.minute); }
function alertasMeta() {
  const d = state.dados;
  if (!d || !d.alerta || !d.alerta.on || ehTec() || state.periodo !== 'hoje') return null;
  const fr = fracExpediente(); if (!fr) return null;
  const hm = String(d.alerta.horaMin || '11:00').split(':'); if (minutosAgora() < (+hm[0]) * 60 + (+hm[1] || 0)) return null;
  const lim = (Number(d.alerta.pct) || 80) / 100, abaixo = [], eq = {};
  (d.tecnicos || []).forEach(t => {
    if (t.ativo === false || escOculto(t)) return;          // fora da escala do dia não entra no alerta
    const m1 = t.metasTipo ? Number(t.metasTipo[0]) : 0; if (!m1) return;
    const proj = (Number(t.concl) || 0) / fr, alvo = m1 * lim, g = nk(t.supervisor) || '_sem';
    const e = eq[g] || (eq[g] = { nome: t.supervisor || 'Sem supervisor', proj: 0, alvo: 0 }); e.proj += proj; e.alvo += alvo;
    if (proj < alvo) abaixo.push({ t: t, proj: proj, m1: m1 });
  });
  const equipes = Object.keys(eq).map(k => eq[k]).filter(e => e.proj < e.alvo);
  return abaixo.length || equipes.length ? { abaixo: abaixo, equipes: equipes, pct: d.alerta.pct } : null;
}
function alertaMetaDesenhar() {
  const box = $('alertaMeta'); if (!box) return;
  const a = alertasMeta();
  box.innerHTML = ''; box.hidden = !a; if (!a) return;
  const ic1 = el('span', 'am-ic'); ic1.innerHTML = ic('alert'); box.appendChild(ic1);
  const tx = el('div', 'am-tx');
  const nomes = a.abaixo.slice(0, 3).map(x => tc(x.t.nome)).join(', ') + (a.abaixo.length > 3 ? ' e mais ' + (a.abaixo.length - 3) : '');
  tx.appendChild(el('b', '', a.abaixo.length ? a.abaixo.length + (a.abaixo.length === 1 ? ' técnico abaixo' : ' técnicos abaixo') + ' da projeção da Meta I (' + a.pct + '%)' : 'Equipe abaixo da projeção da Meta I (' + a.pct + '%)'));
  tx.appendChild(el('span', '', a.abaixo.length ? nomes : a.equipes.map(e => tc(e.nome)).join(', ')));
  if (a.abaixo.length && a.equipes.length) tx.appendChild(el('span', '', 'Equipe(s) abaixo: ' + a.equipes.map(e => tc(e.nome)).join(', ')));
  box.appendChild(tx);
  if ('Notification' in window && Notification.permission === 'default') {
    const b = el('button', 'btn am-bt', 'Receber aviso'); b.type = 'button';
    b.onclick = () => Notification.requestPermission().then(() => { if (Notification.permission === 'granted') notifGravar(true); notifMenuDesenhar(); alertaMetaDesenhar(); });
    box.appendChild(b);
  }
  alertaNotificar(a);
}
function alertaNotificar(a) {                                   // no máximo 1 notificação por técnico por dia
  if (!notifLigadas()) return;                               // desligadas no menu (ou sem permissão do navegador)
  let reg = {}; try { reg = JSON.parse(localStorage.getItem(ALERTA_K) || '{}'); } catch (_) {}
  const dia = dataHoje(); if (reg.dia !== dia) reg = { dia: dia, ids: [] };
  a.abaixo.forEach(x => {
    const k = nk(x.t.nome); if (reg.ids.indexOf(k) >= 0) return;
    reg.ids.push(k);
    try { new Notification('Abaixo da meta: ' + tc(x.t.nome), { body: x.t.concl + ' concluídos; projeção de ' + fmtProj(x.proj) + ' para a Meta I de ' + fmtN2(x.m1) + '.', tag: 'meta-' + k }); } catch (_) {}
  });
  try { localStorage.setItem(ALERTA_K, JSON.stringify(reg)); } catch (_) {}
}
