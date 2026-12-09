// Testes da 6.9: Produção por tipo (Detalhes): node testes-locais/v69.js
const path = require('path');
const { ambiente } = require(path.join(__dirname, 'run.js'));
const { post, sheets, ctx } = ambiente();
let falhas = 0; const ok = (n, c) => { console.log((c ? 'OK     ' : 'FALHOU ') + n); if (!c) falhas++; };
const T = ctx.tipoProducao;
ok('instalação', T('JEBNET - INSTALAÇÃO FIBRA') === 'inst');
ok('reativação', T('DNET - REATIVAÇÃO DE CLIENTE') === 'reativ');
ok('manutenção = pendência', T('PENDÊNCIA FIBRA') === 'manut');
ok('transferência', T('DNET - TRANSFERÊNCIA DE ENDEREÇO') === 'transf');
ok('instalação de repetidor', T('INSTALAÇÃO DE REPETIDOR') === 'repet');
ok('troca de repetidor vai para outros', T('TROCA DE ULTRA REPETIDOR') === 'outros');
ok('tipo cancelamento concluído vai para outros', T('RETIRADA - CANCELAMENTO') === 'outros');
const x = new Date(), p = n => String(n).padStart(2, '0'), hoje = p(x.getDate()) + '/' + p(x.getMonth() + 1) + '/' + x.getFullYear();
const cab = ['Atendente', 'Status', 'Tipo Solicitação', 'Reabertura', 'DT conclusão', 'Em atraso', 'Código', 'Protocolo'];
sheets['Encerramentos_Hoje'].v = [cab,
  ['TEC A1', 'ENCERRAMENTO', 'INSTALAÇÃO FIBRA', '0', hoje + ' 09:00', '', '9001', '1'],
  ['TEC A1', 'ENCERRAMENTO', 'REATIVAÇÃO', '0', hoje + ' 10:00', '', '9002', '2'],
  ['TEC A1', 'ENCERRAMENTO', 'PENDÊNCIA FIBRA', '0', hoje + ' 11:00', '', '9003', '3'],
  ['TEC A1', 'ENCERRAMENTO', 'INSTALAÇÃO DE REPETIDOR', '0', hoje + ' 12:00', '', '9004', '4'],
  ['TEC A1', 'CANCELADO', 'PENDÊNCIA FIBRA', '0', hoje + ' 13:00', '', '9005', '5'],
  ['TEC A1', 'ENCERRAMENTO', 'PRESTAÇÃO DE CONTAS', '0', hoje + ' 14:00', '', '9006', '6']];
ctx.limparCache && ctx.limparCache();
const tok = post({ acao: 'login', login: 'ta1', senha: 'Tec1A1234' }).token;
const t = post({ acao: 'montar', token: tok, periodo: 'hoje' }).tecnicos[0];
const tp = t.tpProd || {};
ok('servidor manda concluídos por tipo (soma = Concluídos) e Cancelados pelo status', tp.inst === 1 && tp.reativ === 1 && tp.manut === 1 && tp.repet === 1 && tp.transf === 0 && tp.outros === 0 && t.concl === 4 && t.cancel === 1);
console.log(falhas ? 'HÁ FALHAS' : 'V6.9 OK');
process.exitCode = falhas ? 1 : 0;
