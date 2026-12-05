// Testes do Roteirizador (4.9) no Apps Script simulado: node testes-locais/roteirizador.js
const path = require('path');
const { ambiente } = require(path.join(__dirname, 'run.js'));
const { post, sheets } = ambiente();
let falhas = 0; const ok = (n, c) => { console.log((c ? 'OK     ' : 'FALHOU ') + n); if (!c) falhas++; };
const tk = (l, s) => post({ acao: 'login', login: l, senha: s }).token;
const tS = tk('supa', 'SupA1234'), tC = tk('coord', 'Coord1234'), tT = tk('ta1', 'Tec1A1234');

let r = post({ acao: 'roteirizador', token: tT });
ok('técnico não usa o Roteirizador', !r.ok);
r = post({ acao: 'roteirizador', token: tS });
ok('supervisor recebe os dados', r.ok);
ok('só OS sem técnico na fila (2003)', r.fila.length === 1 && r.fila[0].id === '2003');
ok('fila sem descrição (vem sob demanda)', r.fila[0].desc === undefined);
ok('supervisor vê só a própria equipe', r.tecnicos.map(t => t.nome).sort().join() === 'TEC A1,TEC A2');
ok('carga do TEC A1 = 1 aberta, 1 atrasada', r.tecnicos.find(t => t.nome === 'TEC A1').carga.ab === 1 && r.tecnicos.find(t => t.nome === 'TEC A1').carga.atr === 1);
ok('concluídas hoje por técnico', r.tecnicos.find(t => t.nome === 'TEC A1').concl === 1);
r = post({ acao: 'roteirizador', token: tC });
ok('coordenador vê todos os técnicos', r.tecnicos.length === 3 && r.supervisores.length === 2);
r = post({ acao: 'roteirizador', token: tC, sups: 'SUP B' });
ok('coordenador filtra equipe', r.tecnicos.length === 1 && r.tecnicos[0].nome === 'TEC B1');

r = post({ acao: 'rotRegioes', token: tS, tec: 'TEC B1', regs: JSON.stringify([{ cid: 'Z', bai: '' }]) });
ok('supervisor não edita técnico de outra equipe', !r.ok);
r = post({ acao: 'rotRegioes', token: tS, tec: 'TEC A2', regs: JSON.stringify([{ cid: 'Z', bai: '' }, { cid: 'Z', bai: '' }, { cid: 'X', bai: 'Centro' }]) });
ok('regiões gravadas (sem duplicar)', r.ok && r.regioes.length === 2 && sheets['Roteirizador_Regioes']);
r = post({ acao: 'rotRegioes', token: tS, tec: 'TEC A1', regs: JSON.stringify([{ cid: 'Y', bai: 'Sul' }]) });
ok('outro técnico não apaga as regiões do primeiro', r.ok && r.regioes.length === 3);
r = post({ acao: 'rotRegioes', token: tS, tec: 'TEC A2', regs: JSON.stringify([{ cid: 'Z', bai: '' }]) });
ok('trocar regiões substitui só as do técnico', r.ok && r.regioes.length === 2 && r.regioes.filter(x => x.tec === 'TEC A2').length === 1);

r = post({ acao: 'rotAgendar', token: tS, lote: JSON.stringify([{ prot: '2003', tec: 'TEC A2' }]) });
ok('agendar grava', r.ok && r.feitos[0] === '2003' && r.agenda.length === 1 && r.agenda[0].tec === 'TEC A2');
r = post({ acao: 'rotAgendar', token: tC, lote: JSON.stringify([{ prot: '2003', tec: 'TEC B1' }]) });
ok('não agenda duas vezes (outro técnico)', r.ok && !r.feitos.length && /já agendada/.test(r.recusados[0].motivo));
r = post({ acao: 'rotAgendar', token: tC, lote: JSON.stringify([{ prot: '2003', tec: 'TEC B1' }]), forcar: '1' });
ok('forçar reagenda (troca a linha)', r.ok && r.feitos.length === 1 && r.agenda.length === 1 && r.agenda[0].tec === 'TEC B1');
r = post({ acao: 'rotAgendar', token: tS, lote: JSON.stringify([{ prot: '2003', tec: 'TEC B1' }]) });
ok('supervisor não agenda para técnico de outra equipe', r.ok && !r.feitos.length);
r = post({ acao: 'rotAgendar', token: tS, lote: JSON.stringify([{ prot: '9999', tec: 'TEC A1' }]) });
ok('OS que não está aberta é recusada', r.ok && /não está mais/.test(r.recusados[0].motivo));
r = post({ acao: 'rotDesfazer', token: tS, prot: '2003' });
ok('desfazer apaga', r.ok && r.agenda.length === 0);
console.log(falhas ? 'HÁ FALHAS' : 'ROTEIRIZADOR OK');
process.exitCode = falhas ? 1 : 0;
