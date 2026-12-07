// Testes da 5.8: Tempo Médio e último encerramento por técnico: node testes-locais/v58.js
const path = require('path');
const { ambiente } = require(path.join(__dirname, 'run.js'));
const { post, sheets } = ambiente();
let falhas = 0; const ok = (n, c) => { console.log((c ? 'OK     ' : 'FALHOU ') + n); if (!c) falhas++; };
const x = new Date(), p = n => String(n).padStart(2, '0'), h = (hh, mm) => p(x.getDate()) + '/' + p(x.getMonth() + 1) + '/' + x.getFullYear() + ' ' + p(hh) + ':' + p(mm);
// TEC A2: encerramentos às 08:00, 08:40 e 09:30 -> intervalos 40 e 50 -> média 45 min
sheets['Encerramentos_Hoje'].v = sheets['Encerramentos_Hoje'].v.filter((r, i) => i === 0 || r[0] !== 'TEC A2');
sheets['Encerramentos_Hoje'].v.push(['TEC A2', 'ENCERRAMENTO', 'PENDÊNCIA', '0', h(8, 0), '', 'T1'], ['TEC A2', 'ENCERRAMENTO', 'PENDÊNCIA', '0', h(8, 40), '', 'T2'], ['TEC A2', 'ENCERRAMENTO', 'PENDÊNCIA', '0', h(9, 30), '', 'T3']);
const tok = post({ acao: 'login', login: 'supa', senha: 'SupA1234' }).token;
const r = post({ acao: 'montar', token: tok, periodo: 'hoje', leve: '1' });
const t = (r.tecnicos || []).find(o => o.nome === 'TEC A2') || {};
ok('tempo médio entre encerramentos = 45 min', t.tmMed === 45);
ok('último encerramento = 09:30', t.ultEnc && new Date(t.ultEnc).getHours() === 9 && new Date(t.ultEnc).getMinutes() === 30);
const u = (r.tecnicos || []).find(o => o.nome === 'TEC A1') || {};
ok('sem hora suficiente: tempo médio vazio', u.tmMed === null);
console.log(falhas ? 'HÁ FALHAS' : 'V5.8 OK');
process.exitCode = falhas ? 1 : 0;
