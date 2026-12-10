// Testes da 7.0: "Atualizar" relê a planilha (fresco=1) e a Escala com a sequência do mês anterior: node testes-locais/v70.js
const path = require('path');
const { ambiente } = require(path.join(__dirname, 'run.js'));
const { post, sheets, cache } = ambiente();
let falhas = 0; const ok = (n, c) => { console.log((c ? 'OK     ' : 'FALHOU ') + n); if (!c) falhas++; };
const tok = post({ acao: 'login', login: 'supa', senha: 'SupA1234' }).token;
const nAtivos = j => j.tecnicos.map(t => t.nome).sort().join(',');
const a1 = post({ acao: 'montar', token: tok, periodo: 'hoje' });
ok('antes: TEC A2 aparece', /TEC A2/.test(nAtivos(a1)));
// desativa o TEC A2 na aba Técnicos
sheets['Técnicos'].v[2][5] = 'NÃO';
const a2 = post({ acao: 'montar', token: tok, periodo: 'hoje' });
ok('sem "Atualizar" (cache de 5 min): ainda aparece (comportamento antigo)', /TEC A2/.test(nAtivos(a2)));
const a3 = post({ acao: 'montar', token: tok, periodo: 'hoje', fresco: '1' });
ok('com fresco=1: TEC A2 some na hora', !/TEC A2/.test(nAtivos(a3)));
const a4 = post({ acao: 'backlog', token: tok, fresco: '1' });
ok('segundo pedido do mesmo toque (Backlog) responde normal', a4.ok === true);
// reativa: dentro de 15 s o fresco não troca a versão de novo; depois troca
sheets['Técnicos'].v[2][5] = '';
cache.put('dp:fresco', String(Date.now() - 20000));   // passou o intervalo de 15 s
const a5 = post({ acao: 'montar', token: tok, periodo: 'hoje', fresco: '1' });
ok('reativado + Atualizar: TEC A2 volta', /TEC A2/.test(nAtivos(a5)));
// Escala: sequência vinda do mês anterior
const hj = new Date(), iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const br = d => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
const ini = new Date(hj.getFullYear(), hj.getMonth(), 1), dias = [];
for (let k = -5; k < 10; k++) dias.push(new Date(ini.getFullYear(), ini.getMonth(), 1 + k));
sheets['Escala'] = new (sheets['Técnicos'].constructor)('Escala', [['COLABORADOR'].concat(dias.map(br)),
  ['TEC A1'].concat(dias.map(() => 'T')), ['TEC A2'].concat(dias.map((d, i) => i === 3 ? 'F' : 'T'))]);
cache.put('dp:fresco', String(Date.now() - 20000));   // novo "Atualizar" depois de 15 s
const e = post({ acao: 'escalaCal', token: tok, mes: iso(ini).slice(0, 7), fresco: '1' });
ok('escalaCal responde', e.ok === true && Array.isArray(e.pessoas)); if (!e.ok) console.log(e);
const p1 = (e.pessoas || []).find(p => p.nome === 'TEC A1'), p2 = (e.pessoas || []).find(p => p.nome === 'TEC A2');
ok('TEC A1 vem com 5 dias seguidos do mês anterior', p1 && p1.seqAnt === 5);
ok('TEC A2 (folga no penúltimo dia do mês anterior) vem com 1', p2 && p2.seqAnt === 1);
console.log(falhas ? 'HÁ FALHAS' : 'V7.0 OK');
process.exitCode = falhas ? 1 : 0;
