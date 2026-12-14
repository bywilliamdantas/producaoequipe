// 8.9: protocolo real nas concluídas (coluna detectada pelo formato) e data/hora da remarcação
const { ambiente } = require('./run.js');
let falhas = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALHOU ') + m); if (!c) falhas++; };
{ // protocolo: "Protocolo" com o código interno e o real em outra coluna
  const env = ambiente(), { post, sheets } = env;
  const h = sheets['Encerramentos_Hoje'].v; h[0].push('Protocolo', 'Nº da OS');
  h.slice(1).forEach((r, i) => r.push('44079' + i, '2026399576' + i));
  const T = post({ acao: 'login', login: 'coord', senha: 'Coord1234' }).token;
  const m = post({ acao: 'montar', token: T, periodo: 'hoje' });
  const t = (m.tecnicos || []).find(x => x.nome === 'TEC A1') || {};
  let itens = t.conclItens;
  if (!itens) { const d = post({ acao: 'detalhe', token: T, tec: 'TEC A1', tipo: 'concl', periodo: 'hoje' }); itens = d.itens || d.lista || []; }
  ok(itens && itens.length && /^2026399576\d$/.test(itens[0].protocolo), 'concluída mostra o protocolo real (' + (itens && itens[0] && itens[0].protocolo) + ')');
}
{ // remarcação: registro do sistema
  const env = ambiente(), { post, sheets } = env;
  sheets['Base_Abertos'].v[2][3] = 'Remarcação';
  const T = post({ acao: 'login', login: 'coord', senha: 'Coord1234' }).token;
  const b = post({ acao: 'backlog', token: T });
  const x = (b.itens || []).find(i => i.id === '2002') || {};
  ok(typeof x.remDt === 'number' && Math.abs(Date.now() - x.remDt) < 60000, 'Backlog: OS remarcada traz remDt (registro do sistema)');
  ok(!!sheets['Remarcacoes_Registro'] && sheets['Remarcacoes_Registro'].v.length === 2, 'aba Remarcacoes_Registro criada com 1 OS');
  const y = (b.itens || []).find(i => i.id === '2001') || {};
  ok(!y.remDt, 'OS não remarcada fica sem remDt');
}
{ // remarcação: coluna de data na base vence o registro
  const env = ambiente(), { post, sheets } = env;
  const v = sheets['Base_Abertos'].v; v[0].push('data_remarcacao'); v.slice(1).forEach(r => r.push('')); v[2][3] = 'Remarcação'; v[2][v[0].length - 1] = '13/12/2026 09:40';
  const T = post({ acao: 'login', login: 'coord', senha: 'Coord1234' }).token;
  const b = post({ acao: 'backlog', token: T });
  const x = (b.itens || []).find(i => i.id === '2002') || {};
  const d = x.remDt ? new Date(x.remDt) : null;
  ok(d && d.getDate() === 13 && d.getHours() === 9 && d.getMinutes() === 40, 'Backlog: usa a coluna data_remarcacao quando existe');
}
console.log(falhas ? 'V8.9 FALHOU' : 'V8.9 OK'); process.exitCode = falhas ? 1 : 0;
