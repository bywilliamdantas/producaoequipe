// 8.14: Saldo BH (gestores): node testes-locais/v814bh.js
const path = require('path');
const { ambiente } = require(path.join(__dirname, 'run.js'));
let falhas = 0; const ok = (n, c, x) => { console.log((c ? 'OK     ' : 'FALHOU ') + n + (c || x === undefined ? '' : ' -> ' + JSON.stringify(x).slice(0, 400))); if (!c) falhas++; };
// relatório como fica depois de convertido (células mescladas viram colunas vazias)
const rel = (emp, linhas) => [['Resumo do Banco de Horas', '', '', 'Pag.: 1 de 1'], ['ALAN'], ['Empresa:', emp + ' NOVO', '', 'Fortes Ponto 4.358.752.1'], ['Período: 20/11/2026 a 20/11/2026'], ['Estabelecimento: Todos'],
  ['Código', 'Nome', '', 'Saldo', 'Crédito', 'Débito', 'Diferença', 'Crédito', 'Débito', 'Saldo'], ['', '', '', 'Anterior', 'Período', 'Período', '(C-D)', 'Total', 'Total', 'Atual']]
  .concat(linhas.map(([c, n, s]) => [c, n, '', s, '00:00', '00:00', '00:00', '3028:39', '3027:58', s]))
  .concat([['Total:', '', '', '01:00C', '00:00', '00:00', '00:00', '1:00', '0:00', '01:00C'], ['terça-feira, 1 de dezembro de 2026', '15:10:01', 'Fim']]);
const FIX = {
  'GINFO.xls': rel('G INFO', [['000099', 'TEC A1', '00:41C'], ['000116', 'WILLIAM ADRIANO DANTAS', '02:46D'], ['000115', 'FABIO SILVESTRE BRITO', '00:00']]),
  'IFT.xls': rel('IFT', [['000220', 'TEC A2', '24:52C'], ['000382', 'TEC B1', '08:15D']])
};
function montar(opt) {
  const amb = ambiente(), ctx = amb.ctx; const lixo = [], copias = [];
  const arqs = Object.keys(FIX).map(n => ({ n, mt: 'application/vnd.ms-excel' })).concat([{ n: 'CPF COLABORADORES.xlsx', mt: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }, { n: 'leia-me.txt', mt: 'text/plain' }]);
  let upd = 1000;
  const arq = a => ({ getName: () => a.n, getId: () => 'id-' + a.n, getMimeType: () => a.mt, getLastUpdated: () => new Date(upd), getBlob: () => { throw new Error('não devia ler o blob de ' + a.n); } });
  ctx.DriveApp = { getFolderById: id => { ctx.__pasta = id; let i = 0; return { getFiles: () => ({ hasNext: () => i < arqs.length, next: () => arq(arqs[i++]) }) }; },
    getFileById: id => ({ setTrashed: t => { if (t) lixo.push(id); } }) };
  if (!opt || !opt.semDrive) ctx.Drive = { Files: { copy: (res, id) => { copias.push(id); if (!res.mimeType) throw new Error('sem mimeType'); return { id: 'conv-' + id }; } } };
  else {
    ctx.ScriptApp = { getOAuthToken: () => 'tok' };
    ctx.UrlFetchApp = { fetch: (u, o) => { const id = u.match(/files\/([^/]+)\/copy/)[1]; copias.push(id); return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ id: 'conv-' + id }) }; } };
  }
  const ssApp = ctx.SpreadsheetApp; ctx.SpreadsheetApp = { getActiveSpreadsheet: ssApp.getActiveSpreadsheet,
    openById: id => { const n = id.replace(/^conv-id-/, ''); return { getSheets: () => [{ getDataRange: () => ({ getDisplayValues: () => FIX[n] }) }] }; } };
  amb.lixo = lixo; amb.copias = copias; amb.mudar = () => { upd += 1000; };
  return amb;
}
for (const semDrive of [false, true]) {
  console.log('--- ' + (semDrive ? 'API do Drive pelo UrlFetch' : 'Drive avançado'));
  const amb = montar({ semDrive }), { post } = amb;
  const login = (l, s) => post({ acao: 'login', login: l, senha: s }).token;
  const co = login('coord', 'Coord1234'), sa = login('supa', 'SupA1234'), ta = login('ta1', 'Tec1A1234');
  let r = post({ acao: 'bh', token: ta });
  ok('técnico ainda não acessa', !r.ok && /técnicos/.test(r.error || ''), r);
  r = post({ acao: 'bh', token: co });
  ok('coordenador vê os 5 colaboradores dos 2 relatórios', r.ok && r.itens.length === 5, r.itens && r.itens.map(i => i.nome));
  ok('pasta padrão BH', amb.ctx.__pasta === '1PKstNoHpji2va0iv5G6zyMbKs0o_ygbf');
  ok('arquivo de CPF e .txt não são lidos', amb.copias.length === 2 && amb.copias.every(i => /\.xls$/.test(i)), amb.copias);
  ok('cópias convertidas vão para a lixeira', amb.lixo.length === 2, amb.lixo);
  const by = n => r.itens.find(i => i.nome === n) || {};
  ok('00:41C = +41 min; empresa sem "NOVO"', by('TEC A1').saldo === 41 && by('TEC A1').empresa === 'G INFO' && by('TEC A1').sup === 'SUP A', by('TEC A1'));
  ok('02:46D = −166 min', by('WILLIAM ADRIANO DANTAS').saldo === -166);
  ok('24:52C = +1492 min', by('TEC A2').saldo === 1492 && by('TEC B1').saldo === -495);
  ok('totais da conta (3028:39)', by('TEC A1').credTot === 3028 * 60 + 39);
  ok('período e data do relatório', r.empresas[0].periodo === '20/11/2026 a 20/11/2026' && /1 de dezembro de 2026 às 15:10/.test(r.empresas[0].gerado), r.empresas[0]);
  ok('sem equipe (coordenador)', r.semEquipe === 2, r.semEquipe);
  const n0 = amb.copias.length;
  r = post({ acao: 'bh', token: co });
  ok('segunda leitura vem do cache (não converte de novo)', r.ok && amb.copias.length === n0, amb.copias.length);
  amb.mudar(); r = post({ acao: 'bh', token: co });
  ok('arquivo mudou: lê de novo', r.ok && amb.copias.length === n0 + 2, amb.copias.length);
  r = post({ acao: 'bh', token: sa });
  ok('supervisor A só vê a equipe dele', r.ok && r.itens.map(i => i.nome).sort().join(',') === 'TEC A1,TEC A2', r.itens && r.itens.map(i => i.nome));
  ok('sem registro: nenhum técnico ativo da equipe A faltando', r.semRegistro.length === 0, r.semRegistro);
}
// parser direto
{
  const { ctx } = ambiente();
  ok('bhMin', ctx.bhMin('00:41C') === 41 && ctx.bhMin('02:46D') === -166 && ctx.bhMin('3028:39') === 181719 && ctx.bhMin('00:00') === 0 && ctx.bhMin('x') === null);
}
console.log(falhas ? 'V8.14 BH FALHOU' : 'V8.14 BH OK'); process.exitCode = falhas ? 1 : 0;
