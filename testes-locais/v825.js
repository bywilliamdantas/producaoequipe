// 8.25: OS com técnico de folga no Backlog: node testes-locais/v825.js
const path = require('path');
const { ambiente, Sheet } = require(path.join(__dirname, 'run.js'));
let falhas = 0; const ok = (n, c, x) => { console.log((c ? 'OK     ' : 'FALHOU ') + n + (c || x === undefined ? '' : ' -> ' + JSON.stringify(x))); if (!c) falhas++; };
const { post, sheets, ctx } = ambiente();
const tk = (l, s) => post({ acao: 'login', login: l, senha: s }).token, co = tk('coord', 'Coord1234'), t1 = tk('ta1', 'Tec1A1234');
const h = new Date(), D = n => new Date(h.getFullYear(), h.getMonth(), h.getDate() + n), p2 = n => String(n).padStart(2, '0'), d = n => p2(D(n).getDate()) + '/' + p2(D(n).getMonth() + 1) + '/' + D(n).getFullYear(), iso = s => s.split('/').reverse().join('-');
const blk = (t, o) => { ctx.limparCache(); return post(Object.assign({ acao: 'backlog', token: t, leve: '1' }, o)); };
const esc = rows => { sheets['Escala'] = new Sheet('Escala', [['', '', 'COLABORADOR', d(0), d(1), d(2), d(3)]].concat(rows.map(r => ['', ''].concat(r)))); };
delete sheets['Escala'];
let r = blk(co); ok('sem a aba Escala o backlog abre', r.ok && r.escalaHoje.ok === false && r.itens.length > 0, r.escalaHoje);
esc([['TEC A1', 'F', 'D.O.', 'T', 'T'], ['TEC B1', 'FÉRIAS', 'FÉRIAS', 'FÉRIAS', 'FÉRIAS']]);
r = blk(co).escalaHoje; ok('folga com a volta no próximo dia de trabalho', r.ok && r.iso === iso(d(0)) && r.fora['TEC A1'].t === 'folga' && r.fora['TEC A1'].volta === iso(d(2)), r);
ok('férias sem data de volta', r.fora['TEC B1'].t === 'ferias' && r.fora['TEC B1'].volta === '', r);
r = blk(co, { sups: 'SUP B' }).escalaHoje; ok('respeita o filtro de equipes', Object.keys(r.fora).join() === 'TEC B1', r);
ok('técnico não recebe', blk(t1).escalaHoje === undefined);
esc([['TEC A1', 'EXTRA', 'F', 'F', 'F'], ['TEC B1', '', 'T', 'T', 'T']]);
r = blk(co).escalaHoje; ok('extra trabalha; dia vazio conta como sem escala', Object.keys(r.fora).length === 0 && r.sem === 1, r);
console.log(falhas ? 'V8.25 FALHOU' : 'V8.25 OK'); process.exitCode = falhas ? 1 : 0;
