// 8.22: importar Encerramentos do mês (aba da planilha do painel): node testes-locais/v822.js
const path = require('path');
const { ambiente } = require(path.join(__dirname, 'run.js'));
let falhas = 0; const ok = (n, c, x) => { console.log((c ? 'OK     ' : 'FALHOU ') + n + (c || x === undefined ? '' : ' -> ' + JSON.stringify(x).slice(0, 300))); if (!c) falhas++; };
const { post, sheets } = ambiente();
const cab = ['Atendente', 'Status', 'Tipo Solicitação', 'Reabertura', 'DT conclusão', 'Em atraso', 'Código'];
const h = new Date(), p2 = n => String(n).padStart(2, '0'), dt = n => { const d = new Date(h.getFullYear(), h.getMonth(), h.getDate() - n); return p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear() + ' 10:00:00'; };
const L = (c, t, n) => [t || 'TEC A1', 'ENCERRAMENTO', 'PENDÊNCIA', '0', dt(n), '', c];
sheets['Encerramentos'].v = [cab, L('1', 'TEC A1', 5), L('2', 'TEC A1', 3), ['*ONU*', '', '', '', '', '', ''], L('3', 'TEC A2', 2)];
const tk = (l, s) => post({ acao: 'login', login: l, senha: s }).token, sa = tk('supa', 'SupA1234');
const imp = (o, t) => post(Object.assign({ acao: 'importar', token: t || sa, base: 'mes' }, o)), enc = () => sheets['Encerramentos'].v;

let r = imp({ modo: 'info' });
ok('info: funciona mesmo sem a planilha das bases e traz o período', r.ok && r.erroPlanilha && r.bases.mes.linhas === 4 && r.bases.mes.periodo && r.bases.mes.periodo.de < r.bases.mes.periodo.ate, r);
r = imp({ modo: 'inicio', cab, total: 1, linhas: [L('9')] }, tk('ta1', 'Tec1A1234')); ok('técnico não importa', !r.ok && enc().length === 5, r);
r = imp({ modo: 'inicio', cab: ['Status', 'Atendente'].concat(cab.slice(2)), total: 1, linhas: [L('9')] }); ok('colunas fora de ordem são recusadas', !r.ok && enc().length === 5, r);

const antes = post({ token: sa, periodo: 'tudo' });
const sinc = JSON.stringify(sheets['Sincronismo'].v), longo = '=' + 'x'.repeat(48000), gigante = 'y'.repeat(60000);
const novas = [L('10', 'TEC A1', 4), L('11', 'TEC A1', 2), L('12', 'TEC A1', 1)]; novas[0][5] = longo; novas[1][5] = 'linha 1\n*ONU*\n;Completo'; novas[2][5] = gigante;
r = imp({ modo: 'inicio', cab, total: 3, linhas: novas.slice(0, 2) }); const job = r.job;
ok('envio não mexe na aba', r.ok && enc()[1][6] === '1' && !!sheets['IMPORTANDO_MES'], r);
r = imp({ modo: 'parte', job, desde: 2, linhas: novas.slice(2) }); ok('linha com mais de 45 mil letras é aceita', r.ok && r.gravadas === 3, r);
r = imp({ modo: 'fim', job });
const v = enc().filter(l => l.some(x => x !== ''));
ok('aba trocada inteira, sem linhas soltas da colagem antiga', r.ok && v.length === 4 && v.slice(1).map(l => l[6]).join() === '10,11,12', [r, v.map(l => l[6])]);
ok('texto com quebra de linha fica numa célula só', v[2][5] === 'linha 1\n*ONU*\n;Completo');
ok('"=" entra como texto e a célula respeita o limite', v[1][5] === "'" + longo && v[3][5].length <= 50000, [v[1][5].length, v[3][5].length]);
ok('fórmula do Sincronismo intacta e aba temporária removida', JSON.stringify(sheets['Sincronismo'].v) === sinc && !sheets['IMPORTANDO_MES']);
r = imp({ modo: 'info' }); ok('info mostra a hora da importação', r.bases.mes.hora > 0 && r.bases.mes.linhas === 3, r.bases.mes);
const depois = post({ token: sa, periodo: 'tudo' });
const cc = (d, n) => { const t = (d.tecnicos || []).find(x => x.nome === n); return t ? t.concl : null; };
ok('painel relê a aba na hora (mesmo com o carimbo igual)', antes.ok !== false && cc(antes, 'TEC A2') === 2 && cc(antes, 'TEC A1') === 3 && cc(depois, 'TEC A1') === 4 && cc(depois, 'TEC A2') === 1 && depois.tecnicos.length > 0, [cc(antes, 'TEC A1'), cc(antes, 'TEC A2'), cc(depois, 'TEC A1'), cc(depois, 'TEC A2')]);
ok('importação fica na Auditoria', sheets['Auditoria'] && sheets['Auditoria'].v.some(l => l.join().indexOf('encerramentos do mês') >= 0));
console.log(falhas ? 'V8.22 FALHOU' : 'V8.22 OK'); process.exitCode = falhas ? 1 : 0;
