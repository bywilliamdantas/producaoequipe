// Testes da 6.1: rastrear OS (protocolo e técnico/dia) e mapa dos tipos de OS: node testes-locais/v61.js
const path = require('path');
const { ambiente } = require(path.join(__dirname, 'run.js'));
const { post, sheets } = ambiente();
let falhas = 0; const ok = (n, c) => { console.log((c ? 'OK     ' : 'FALHOU ') + n); if (!c) falhas++; };
const x = new Date(), p = n => String(n).padStart(2, '0');
const d1 = (() => { const d = new Date(x.getFullYear(), x.getMonth(), x.getDate() - 6); return { br: p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear(), iso: d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) }; })();
const d2 = (() => { const d = new Date(x.getFullYear(), x.getMonth(), x.getDate() - 5); return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear(); })();
// TEC A1 no dia d1: 1 pendência normal, 1 reabertura, 1 prestação de contas, 1 cancelada; a 5ª foi encerrada no dia seguinte
sheets['Encerramentos'].v.push(
  ['TEC A1', 'ENCERRAMENTO', 'PENDÊNCIA FIBRA', '0', d1.br + ' 08:00', '', '9001'],
  ['TEC A1', 'ENCERRAMENTO', 'PENDÊNCIA FIBRA', '1', d1.br + ' 09:00', '', '9002'],
  ['TEC A1', 'ENCERRAMENTO', 'PRESTAÇÃO DE CONTAS', '0', d1.br + ' 10:00', '', '9003'],
  ['TEC A1', 'CANCELADO', 'PENDÊNCIA FIBRA', '0', d1.br + ' 11:00', '', '9004'],
  ['TEC A1', 'ENCERRAMENTO', 'INSTALAÇÃO FIBRA', '0', d2 + ' 08:30', '', '9005'],
  ['TEC AUM', 'ENCERRAMENTO', 'PENDÊNCIA FIBRA', '0', d1.br + ' 12:00', '', '9006'],
  ['TEC B1', 'ENCERRAMENTO', 'PENDÊNCIA FIBRA', '0', d1.br + ' 12:00', '', '9007']);
const login = (l, s) => post({ acao: 'login', login: l, senha: s }).token;
const sa = login('supa', 'SupA1234'), ta = login('ta1', 'Tec1A1234'), co = login('coord', 'Coord1234');
let r = post({ acao: 'rastrear', token: sa, modo: 'prot', prots: '9001 9002, 9003;9004 9005 9006 9007 1234567' });
const it = k => r.itens.find(i => i.prot === k);
ok('protocolo normal conta', it('9001').conta && it('9001').enc[0].motivos[0].indexOf('Conta como concluído') === 0);
ok('reabertura não conta e explica', !it('9002').conta && /Reabertura/.test(it('9002').enc[0].motivos.join(' ')));
ok('prestação de contas não conta', !it('9003').conta && /Prestação de contas/.test(it('9003').enc[0].motivos.join(' ')));
ok('cancelada não conta', !it('9004').conta && /CANCELADO/.test(it('9004').enc[0].motivos.join(' ')));
ok('encerrada em outro dia aparece com a data', it('9005').conta && it('9005').enc[0].dt);
ok('atendente fora da aba Técnicos explica', !it('9006').conta && /não está na aba Técnicos/.test(it('9006').enc[0].motivos.join(' ')));
ok('supervisor não vê OS de outra equipe', it('9007').oculto && !it('9007').enc.length);
ok('protocolo inexistente vem vazio', !it('1234567').enc.length && !it('1234567').aberta && !it('1234567').oculto);
r = post({ acao: 'rastrear', token: sa, modo: 'dia', tec: 'TEC A1', data: d1.iso });
ok('técnico e dia: 4 linhas, 1 conta', r.ok && r.resumo.total === 4 && r.resumo.contam === 1);
r = post({ acao: 'rastrear', token: ta, modo: 'dia', tec: 'TEC A2', data: d1.iso });
ok('técnico não consulta outro técnico', !r.ok);
r = post({ acao: 'rastrear', token: ta, modo: 'prot', prots: '9001 9007' });
ok('técnico só vê as dele', r.itens[0].enc.length === 1 && r.itens[1].oculto);
r = post({ acao: 'tiposOS', token: co });
const pc = (r.tipos || []).find(t => /PRESTA/.test(t.tipo)), inst = (r.tipos || []).find(t => /INSTALA/.test(t.tipo));
ok('mapa dos tipos: prestação fora de Concluídos', r.ok && pc && pc.regra === 'outros');
ok('mapa dos tipos: instalação conta', inst && inst.regra === 'inst' && inst.encOk >= 1);
ok('técnico não abre o mapa', !post({ acao: 'tiposOS', token: ta }).ok);
console.log(falhas ? 'HÁ FALHAS' : 'V6.1 OK');
process.exitCode = falhas ? 1 : 0;
// lista de técnicos do campo "Técnico"
{
  const { post: post2 } = require(require('path').join(__dirname, 'run.js')).ambiente();
  const t1 = post2({ acao: 'login', login: 'supa', senha: 'SupA1234' }).token, t2 = post2({ acao: 'login', login: 'coord', senha: 'Coord1234' }).token;
  const r1 = post2({ acao: 'rastrear', token: t1, modo: 'tecs' }), r2 = post2({ acao: 'rastrear', token: t2, modo: 'tecs' });
  const ok2 = (n, c) => { console.log((c ? 'OK     ' : 'FALHOU ') + n); if (!c) process.exitCode = 1; };
  ok2('lista de técnicos do supervisor = só a equipe', r1.ok && r1.tecnicos.length > 0 && r1.tecnicos.every(t => t.sup === 'SUP A'));
  ok2('lista de técnicos do coordenador = todas as equipes', r2.ok && r2.tecnicos.some(t => t.sup === 'SUP B'));
}
