// Testes da 6.4: retrabalho pela coluna DT Conclusão (mais de um encerramento da OS no mesmo dia): node testes-locais/v64.js
const path = require('path');
const { ambiente } = require(path.join(__dirname, 'run.js'));
const { post, sheets, ctx } = ambiente();
let falhas = 0; const ok = (n, c) => { console.log((c ? 'OK     ' : 'FALHOU ') + n); if (!c) falhas++; };
const x = new Date(), p = n => String(n).padStart(2, '0'), hoje = p(x.getDate()) + '/' + p(x.getMonth() + 1) + '/' + x.getFullYear();
const cab = ['Atendente', 'Status', 'Tipo Solicitação', 'Reabertura', 'DT conclusão', 'Em atraso', 'Código', 'Protocolo', 'Data última reabertura'];
// 8001: encerrada 09:00 (Reab 0) e de novo 15:00 (Reab 1) -> 1 concluído + 1 reab. pend.
// 8002: encerrada 08:00 e 11:00, as duas com Reab 0 -> 1 concluído + 1 reab. pend. (a 2ª vira retrabalho)
// 8003: instalação encerrada 10:00 e 16:00, as duas com Reab 1 (sem registro de outro dia) -> 1 concluído + 1 reab. inst.
// 8004: Reab 1 com "Data última reabertura" de hoje, um único encerramento -> só reabertura (a coluna não vale mais)
// 8005: encerramento normal
sheets['Encerramentos_Hoje'].v = [cab,
  ['TEC A1', 'ENCERRAMENTO', 'PENDÊNCIA FIBRA', '0', hoje + ' 09:00', '', '8001', '2026000081', ''],
  ['TEC A1', 'ENCERRAMENTO', 'PENDÊNCIA FIBRA', '1', hoje + ' 15:00', '', '8001', '2026000081', ''],
  ['TEC A1', 'ENCERRAMENTO', 'PENDÊNCIA FIBRA', '0', hoje + ' 11:00', '', '8002', '2026000082', ''],
  ['TEC A1', 'ENCERRAMENTO', 'PENDÊNCIA FIBRA', '0', hoje + ' 08:00', '', '8002', '2026000082', ''],
  ['TEC A1', 'ENCERRAMENTO', 'INSTALAÇÃO FIBRA', '1', hoje + ' 10:00', '', '8003', '2026000083', ''],
  ['TEC A1', 'ENCERRAMENTO', 'INSTALAÇÃO FIBRA', '1', hoje + ' 16:00', '', '8003', '2026000083', ''],
  ['TEC A1', 'ENCERRAMENTO', 'INSTALAÇÃO FIBRA', '1', hoje + ' 17:00', '', '8004', '2026000084', hoje + ' 14:00'],
  ['TEC A1', 'ENCERRAMENTO', 'PENDÊNCIA FIBRA', '0', hoje + ' 12:00', '', '8005', '2026000085', '']];
ctx.limparCache && ctx.limparCache(); ctx.REG_MEMO = null;
const tok = post({ acao: 'login', login: 'ta1', senha: 'Tec1A1234' }).token;
const t = post({ acao: 'montar', token: tok, periodo: 'hoje' }).tecnicos[0];
ok('concluídos: 1 por OS (8001, 8002, 8003, 8005)', t.concl === 4);
ok('retrabalho no mesmo dia vai para Reab. Pend. (8001, 8002) e Reab. Inst. (8003, 8004)', t.reabPend === 2 && t.reabInst === 2);
ok('instalações e pendências', t.inst === 1 && t.pend === 3);
let r = post({ acao: 'rastrear', token: tok, modo: 'prot', prots: '2026000081 2026000084' });
const m = r.itens[0].enc.map(e => e.motivos.join(' ')).join(' | ');
ok('Buscar protocolo explica os 2 encerramentos do dia', r.itens[0].conta && /2 encerramentos neste dia/.test(m) && /Retrabalho/.test(m));
ok('um encerramento só com Reabertura = 1 não conta', !r.itens[1].conta);
const iso = x.getFullYear() + '-' + p(x.getMonth() + 1) + '-' + p(x.getDate());
r = post({ acao: 'rastrear', token: tok, modo: 'dia', tec: 'TEC A1', data: iso });
ok('técnico e dia: 8 encerramentos, 4 contam', r.resumo.total === 8 && r.resumo.contam === 4);
// cards Remarcações: OS remarcadas na agenda do técnico, por motivo
sheets['Base_Abertos'].v = [['protocolo_novo', 'nome_cliente', 'tipo_solicitacao', 'status_solicitacao', 'em_atraso', 'responsavel', 'em_play', 'equipe_solicitacao', 'cidade', 'motivo_remarcacao'],
  ['3001', 'C1', 'PENDÊNCIA', 'Remarcação', 'Não', 'TEC A1', 'Não', 'Gestão de OS', 'X', 'Cliente ausente'],
  ['3002', 'C2', 'PENDÊNCIA', 'Tratamento Infra', 'Sim', 'TEC A1', 'Não', 'Gestão de OS', 'X', ''],
  ['3003', 'C3', 'PENDÊNCIA', 'Reagendado', 'Não', 'TEC A1', 'Não', 'Gestão de OS', 'X', 'Falta de material infra'],
  ['3004', 'C4', 'PENDÊNCIA', 'Agendado', 'Não', 'TEC A1', 'Sim', 'Gestão de OS', 'X', '']];
ctx.limparCache && ctx.limparCache();
const t2 = post({ acao: 'montar', token: tok, periodo: 'hoje' }).tecnicos[0];
ok('Produção: remarcadas por motivo (2 Tratamento Infra, 1 demais)', t2.remInfra === 2 && t2.remOut === 1 && t2.remarc === 1);
const bk = post({ acao: 'backlog', token: tok });
ok('Backlog traz o motivo da remarcação', bk.ok && bk.itens.find(i => i.id === '3001').mot === 'Cliente ausente');
console.log(falhas ? 'HÁ FALHAS' : 'V6.4 OK');
process.exitCode = falhas ? 1 : 0;
