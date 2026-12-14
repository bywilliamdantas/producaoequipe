// 8.10: GPS manual pela aba GPS_Frota (sem ZUQ_TOKEN)
const { ambiente } = require('./run.js');
let falhas = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'FALHOU ') + m + (c || x === undefined ? '' : ' -> ' + JSON.stringify(x).slice(0, 300))); if (!c) falhas++; };
const ss = env => env.ctx.SpreadsheetApp.getActiveSpreadsheet();
function placas(env) {
  const t = env.sheets['Técnicos'].v; t[0].push('Placa'); t.slice(1).forEach(r => r.push(''));
  const lin = n => t.findIndex(r => r[1] === n);
  t[lin('TEC A1')][t[0].length - 1] = 'abc-1d23';
  t[lin('TEC A2')][t[0].length - 1] = 'XYZ9876';
  env.ctx.limparCache && env.ctx.limparCache();
}
const cab = ['Placa', 'Motorista', 'Posição', 'Latitude', 'Longitude', 'Ignição', 'Em movimento', 'Velocidade', 'Rua', 'Bairro', 'Cidade', 'Posição (ms)', 'Capturado (ms)'];
{ // sem token e sem a aba: continua "não configurado"
  const env = ambiente(); placas(env);
  const T = env.post({ acao: 'login', login: 'supa', senha: 'SupA1234' }).token;
  const r = env.post({ acao: 'gps', token: T });
  ok(r.ok && r.configurado === false, 'sem token e sem GPS_Frota: configurado=false', r);
}
{ // sem token com a aba GPS_Frota
  const env = ambiente(); placas(env);
  const cap = Date.now() - 5 * 60000;
  const sh = ss(env).insertSheet('GPS_Frota');
  sh.v.push(cab,
    ['ABC1D23', 'Fulano', '', -3.73, -38.52, 'SIM', 'SIM', 36, 'Rua A', 'Aldeota', 'Fortaleza', cap - 60000, cap],
    ['XYZ-9876', 'Beltrano', '', -3.8, -38.48, 'NÃO', 'NÃO', 0, 'Rua B', '', 'Eusébio', cap - 3600000, cap]);
  const T = env.post({ acao: 'login', login: 'supa', senha: 'SupA1234' }).token;
  const r = env.post({ acao: 'gps', token: T });
  ok(r.ok && r.configurado === true && r.manual === true, 'GPS_Frota: configurado e manual', r);
  ok(r.agora === cap, 'hora da cópia = Capturado (ms)', r.agora);
  const a1 = (r.itens || []).find(x => x.tec === 'TEC A1') || {}, a2 = (r.itens || []).find(x => x.tec === 'TEC A2') || {};
  ok(a1.achou && a1.placa === 'ABC1D23' && a1.lat === -3.73 && a1.mov === true && a1.ignicao === true && a1.kmh === 36, 'TEC A1: placa casa e traz posição/movimento', a1);
  ok(a1.bairro === 'Aldeota' && a1.cidade === 'Fortaleza' && a1.gpsTime === cap - 60000 && a1.manual, 'TEC A1: bairro, cidade e hora da posição', a1);
  ok(a2.achou && a2.bairro === 'Rua B' && a2.cidade === 'Eusébio' && a2.ignicao === false, 'TEC A2: sem bairro usa a rua', a2);
  ok(r.itens.length === 2, 'supervisor vê só a equipe dele', r.itens.map(x => x.tec));
}
{ // com token, a ZUQ continua tendo prioridade (não lê a aba)
  const env = ambiente(); placas(env); env.props.setProperty('ZUQ_TOKEN', 'tk');
  ss(env).insertSheet('GPS_Frota').v.push(cab, ['ABC1D23', '', '', 1, 1, 'SIM', 'SIM', 1, '', '', '', 1, 1]);
  env.ctx.UrlFetchApp = { fetch: () => ({ getResponseCode: () => 200, getContentText: () => '[]' }) };
  const T = env.post({ acao: 'login', login: 'supa', senha: 'SupA1234' }).token;
  const r = env.post({ acao: 'gps', token: T });
  ok(r.ok && r.configurado === true && !r.manual, 'com ZUQ_TOKEN usa a API, não a aba', r);
}
console.log(falhas ? 'V8.10 FALHOU' : 'V8.10 OK'); process.exitCode = falhas ? 1 : 0;
