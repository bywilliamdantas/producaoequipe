// Testes da 6.2: reabertura no mesmo dia conta como concluída; protocolo correto: node testes-locais/v62.js
const path = require('path');
const { ambiente } = require(path.join(__dirname, 'run.js'));
const { post, sheets, ctx, ss } = ambiente();
let falhas = 0; const ok = (n, c) => { console.log((c ? 'OK     ' : 'FALHOU ') + n); if (!c) falhas++; };
const x = new Date(), p = n => String(n).padStart(2, '0'), hoje = p(x.getDate()) + '/' + p(x.getMonth() + 1) + '/' + x.getFullYear();
const cab = ['Atendente', 'Status', 'Tipo Solicitação', 'Reabertura', 'DT conclusão', 'Em atraso', 'Código', 'Protocolo', 'Data última reabertura'];
// manhã: TEC A1 encerra a OS 7001 (protocolo 2026000071) e a 7002; o registro guarda o primeiro encerramento
sheets['Encerramentos_Hoje'].v = [cab, ['TEC A1', 'ENCERRAMENTO', 'PENDÊNCIA FIBRA', '0', hoje + ' 09:00', '', '7001', '2026000071', ''], ['TEC A1', 'ENCERRAMENTO', 'PENDÊNCIA FIBRA', '0', hoje + ' 09:30', '', '7002', '2026000072', '']];
ctx.limparCache && ctx.limparCache();
const n = ctx.registrarEncerramentos(ctx.SpreadsheetApp.getActiveSpreadsheet());
ok('registro guardou os 2 primeiros encerramentos', n === 2 && sheets['Encerramentos_Registro'].v.length === 3);
// tarde: a 7001 foi reaberta e encerrada de novo (a exportação troca a linha); a 7003 veio reaberta sem registro nem data de reabertura;
// a 7004 veio reaberta com a "Data última reabertura" de hoje (6.4: essa coluna não é mais usada, segue só como reabertura)
sheets['Encerramentos_Hoje'].v = [cab, ['TEC A1', 'ENCERRAMENTO', 'PENDÊNCIA FIBRA', '1', hoje + ' 16:56', '', '7001', '2026000071', ''], ['TEC A1', 'ENCERRAMENTO', 'PENDÊNCIA FIBRA', '0', hoje + ' 09:30', '', '7002', '2026000072', ''],
  ['TEC A1', 'ENCERRAMENTO', 'PENDÊNCIA FIBRA', '1', hoje + ' 15:00', '', '7003', '2026000073', ''], ['TEC A1', 'ENCERRAMENTO', 'INSTALAÇÃO FIBRA', '1', hoje + ' 17:00', '', '7004', '2026000074', hoje + ' 14:00']];
ctx.limparCache && ctx.limparCache(); ctx.REG_MEMO = null;
const tok = post({ acao: 'login', login: 'ta1', senha: 'Tec1A1234' }).token;
let r = post({ acao: 'montar', token: tok, periodo: 'hoje' });
const t = r.tecnicos[0];
ok('reaberta no mesmo dia (registro) conta em Concluídos e em Reab. Pend.', t.concl === 2 && t.reabPend === 2 && t.reabInst === 1 && t.inst === 0);
ok('concluídos trazem o Protocolo (não o Código)', t.conclItens.some(i => i.protocolo === '2026000071') && !t.conclItens.some(i => i.protocolo === '7001'));
r = post({ acao: 'rastrear', token: tok, modo: 'prot', prots: '2026000071 7003' });
ok('busca pelo Protocolo acha e explica o mesmo dia', r.itens[0].conta && /mesmo dia/.test(r.itens[0].enc[0].motivos.join(' ')) && r.itens[0].enc[0].prot === '2026000071');
ok('sem registro: não conta e explica o porquê', !r.itens[1].conta && /Não há outro encerramento desta OS no mesmo dia/.test(r.itens[1].enc[0].motivos.join(' ')));
const iso = x.getFullYear() + '-' + p(x.getMonth() + 1) + '-' + p(x.getDate());
r = post({ acao: 'rastrear', token: tok, modo: 'dia', tec: 'TEC A1', data: iso });
ok('técnico e dia: 4 encerramentos, 2 contam, protocolo certo', r.resumo.total === 4 && r.resumo.contam === 2 && r.itens.every(i => /^2026/.test(i.prot)));
console.log(falhas ? 'HÁ FALHAS' : 'V6.2 OK');
process.exitCode = falhas ? 1 : 0;
