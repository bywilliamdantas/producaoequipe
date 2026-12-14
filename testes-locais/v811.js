// 8.11: técnico ainda em casa depois do início do expediente (GPS manual com a casa da ZUQ)
const { ambiente } = require('./run.js');
let falhas = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'FALHOU ') + m + (c || x === undefined ? '' : ' -> ' + JSON.stringify(x).slice(0, 300))); if (!c) falhas++; };
const env = ambiente(), ss = env.ctx.SpreadsheetApp.getActiveSpreadsheet();
const t = env.sheets['Técnicos'].v; t[0].push('Placa', 'Residência ZUQ'); t.slice(1).forEach(r => r.push('', ''));
const lin = n => t.findIndex(r => r[1] === n), L = t[0].length;
t[lin('TEC A1')][L - 2] = 'AAA1A11'; t[lin('TEC A1')][L - 1] = 'Casa do técnico - A1';
t[lin('TEC A2')][L - 2] = 'BBB2B22';
env.ctx.limparCache && env.ctx.limparCache();
const d = new Date(); d.setHours(8, 20, 0, 0); const cap = d.getTime(), h = (hh, mm) => { const x = new Date(cap); x.setHours(hh, mm, 0, 0); return x.getTime(); };
ss.insertSheet('GPS_Frota').v.push(
  ['Placa', 'Posição (ms)', 'Capturado (ms)', 'Bairro', 'Cidade', 'Residência', 'Ponto próximo', 'Distância (m)', 'Em casa', 'Em casa desde (ms)', 'Saiu de casa (ms)'],
  ['AAA1A11', cap - 60000, cap, 'Centro', 'Eusébio', 'Casa do técnico - A1', 'Casa do técnico - A1', 20, 'SIM', h(18, 30) - 86400000, ''],
  ['BBB2B22', cap - 60000, cap, 'Messejana', 'Fortaleza', 'Casa B2', 'Loja', 900, 'NÃO', '', h(7, 41)]);
const T = env.post({ acao: 'login', login: 'supa', senha: 'SupA1234' }).token;
const r = env.post({ acao: 'gps', token: T });
const a1 = (r.itens || []).find(x => x.tec === 'TEC A1') || {}, a2 = (r.itens || []).find(x => x.tec === 'TEC A2') || {};
ok(r.manual && r.inicio === '08:00', 'manual com início do expediente 08:00', r.inicio);
ok(a1.emCasa === true && a1.atrasoCasa === true && a1.casa === 'Casa do técnico - A1', 'TEC A1 em casa desde ontem às 08:20 = ainda em casa', a1);
ok(a2.emCasa === false && a2.atrasoCasa === false && a2.saida === h(7, 41) && a2.casa === 'Casa B2', 'TEC A2 saiu de casa às 07:41', a2);
{ // voltou para casa depois das 08:00 não é "ainda em casa"
  const v = env.sheets['GPS_Frota'].v; v[1][9] = h(8, 10); env.ctx.limparCache && env.ctx.limparCache();
  const r2 = env.post({ acao: 'gps', token: T }); const b1 = r2.itens.find(x => x.tec === 'TEC A1');
  ok(b1.emCasa === true && b1.atrasoCasa === false, 'em casa desde 08:10 (voltou) não conta como atraso', b1);
}
console.log(falhas ? 'V8.11 FALHOU' : 'V8.11 OK'); process.exitCode = falhas ? 1 : 0;
