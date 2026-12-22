// 8.19: importar bases, cobertura da escala, técnico parado e comparar períodos: node testes-locais/v819.js
const path = require('path');
const { ambiente, Sheet } = require(path.join(__dirname, 'run.js'));
let falhas = 0; const ok = (n, c, x) => { console.log((c ? 'OK     ' : 'FALHOU ') + n + (c || x === undefined ? '' : ' -> ' + JSON.stringify(x).slice(0, 300))); if (!c) falhas++; };
const { post, ctx, sheets, ss, cache } = ambiente();
{ const h = new Date(), p2 = n => String(n).padStart(2, '0'), ult = new Date(h.getFullYear(), h.getMonth() + 1, 0).getDate();
  const cab = ['COLABORADOR']; for (let d = 1; d <= ult; d++) cab.push(p2(d) + '/' + p2(h.getMonth() + 1) + '/' + h.getFullYear());
  ss.insertSheet('Escala'); sheets['Escala'].v = [cab, ['TEC A1'].concat(Array(ult).fill('T')), ['TEC A2'].concat(Array(ult).fill('F'))]; }
// planilha das bases (ROTERIZAÇÃO GESTAO OS) em memória
const abas = {
  'BASE CONCL VOALLE': new Sheet('BASE CONCL VOALLE', [['CÃ³digo', 'Local', 'Status', 'Atendente', 'DT conclusÃ£o', 'Tipo SolicitaÃ§Ã£o'], ['1', 'x', 'Encerramento', 'VELHO', '01/01/2026', 'PENDÊNCIA']]),
  'BASE RELATORIO': new Sheet('BASE RELATORIO', [['protocolo_novo', 'status_solicitacao', 'responsavel', 'data_prazo'], ['9', 'Andamento', 'VELHO', '']]),
  'CAIXAS TECNICOS': new Sheet('CAIXAS TECNICOS', [])
};
ctx.__planilhas = { '1NYpUvdrBojR_pQBHRP_O8TbAJRot2M6gFfpSsL2rPsM': { getSheetByName: n => abas[n] || null, insertSheet: n => (abas[n] = new Sheet(n, [])), deleteSheet: s => { delete abas[s.name]; }, getName: () => 'ROTERIZAÇÃO GESTAO OS' } };
const login = (l, s) => post({ acao: 'login', login: l, senha: s }).token;
const sa = login('supa', 'SupA1234'), ta = login('ta1', 'Tec1A1234');

let r = post({ acao: 'importar', token: ta, modo: 'info' });
ok('técnico não importa', !r.ok, r);
r = post({ acao: 'importar', token: sa, modo: 'info' });
ok('info: lê as duas abas', r.ok && r.bases.encerradas.linhas === 1 && r.bases.abertas.linhas === 1 && r.planilha === 'ROTERIZAÇÃO GESTAO OS', r);

const cabE = ['Código', 'Local', 'Status', 'Atendente', 'DT conclusão', 'Tipo Solicitação'];
r = post({ acao: 'importar', token: sa, modo: 'inicio', base: 'abertas', cab: cabE, total: 1, linhas: [['1']] });
ok('arquivo errado (encerradas na aba de abertas) é recusado sem limpar', !r.ok && /faltam as colunas/.test(r.error) && abas['BASE RELATORIO'].v[1][2] === 'VELHO', r);
r = post({ acao: 'importar', token: sa, modo: 'inicio', base: 'encerradas', cab: ['Local', 'Código', 'Status', 'Atendente', 'DT conclusão', 'Tipo Solicitação'], total: 1, linhas: [['1']] });
ok('ordem de colunas diferente é recusada', !r.ok && /mesma ordem/.test(r.error) && abas['BASE CONCL VOALLE'].v.length === 2, r);

const linhas = Array.from({ length: 5 }, (_, i) => [String(100 + i), 'L', 'Encerramento', 'TEC A1', '17/12/2026 10:0' + i + ':00', 'PENDÊNCIA FIBRA']);
r = post({ acao: 'importar', token: sa, modo: 'inicio', base: 'encerradas', cab: cabE, total: 5, linhas: linhas.slice(0, 2) });
ok('início: guarda a 1ª parte sem mexer na aba (aceita acento quebrado no cabeçalho antigo)', r.ok && r.gravadas === 2 && abas['BASE CONCL VOALLE'].v.length === 2 && abas['BASE CONCL VOALLE'].v[1][3] === 'VELHO', r);
const job = r.job;
r = post({ acao: 'importar', token: sa, modo: 'parte', base: 'encerradas', job: job, desde: 5, linhas: linhas.slice(2) });
ok('parte fora de ordem é recusada', !r.ok, r);
r = post({ acao: 'importar', token: sa, modo: 'parte', base: 'encerradas', job: job, desde: 2, linhas: linhas.slice(2) });
ok('parte: grava o resto', r.ok && r.gravadas === 5, r);
r = post({ acao: 'importar', token: sa, modo: 'fim', base: 'encerradas', job: job });
const vs = abas['BASE CONCL VOALLE'].v;
ok('fim: 5 linhas, sem a linha velha, hora marcada em Z13', r.ok && r.linhas === 5 && vs.length === 6 && !vs.some(l => l[3] === 'VELHO') && Object.prototype.toString.call(abas['CAIXAS TECNICOS'].v[12][25]) === '[object Date]', r);
ok('auditoria registrada', (sheets['Auditoria'] && sheets['Auditoria'].v.some(l => /Importou encerradas/.test(l[3]))) === true);
r = post({ acao: 'importar', token: sa, modo: 'fim', base: 'encerradas', job: job });
ok('fim repetido devolve o mesmo resultado sem gravar de novo', r.ok && r.linhas === 5, r);
r = post({ acao: 'importar', token: sa, modo: 'parte', base: 'encerradas', job: job, desde: 5, linhas: linhas });
ok('job encerrado não aceita mais linhas', !r.ok && abas['BASE CONCL VOALLE'].v.length === 6, r);

// cobertura da escala: limites padrão e da aba Config
r = post({ acao: 'escalaCal', token: sa });
ok('escala manda os limites padrão de cobertura (80/70/60/50, sem fim de semana)', r.cob && r.cob.atencao === 80 && r.cob.ruim === 70 && r.cob.critico === 60 && r.cob.muito === 50 && r.cob.fds === false, r.cob || r);
sheets['Config'].v.push(['Cobertura atencao (%)', 85], ['Cobertura fim de semana (Sim/Nao)', 'Sim'], ['Alerta tecnico parado (min)', 45]);
cache.remove('dp:fresco');
r = post({ acao: 'escalaCal', token: sa, fresco: '1' });
ok('Config muda os limites', r.cob && r.cob.atencao === 85 && r.cob.fds === true, r.cob);
r = post({ acao: 'montar', token: sa, periodo: 'hoje', fresco: '1' });
ok('produção manda o limite de técnico parado', r.parado === 45, r.parado);

// comparar períodos
r = post({ acao: 'tendencia', token: sa, dias: '30' });
ok('histórico traz a comparação de semana e mês', r.ok && r.comparar && r.comparar.total.semA >= 2 && r.comparar.total.mesA >= 2 && r.comparar.janelas.semA[1] === r.comparar.janelas.mesA[1], r.comparar);
console.log(falhas ? 'V8.19 FALHOU' : 'V8.19 OK'); process.exitCode = falhas ? 1 : 0;
