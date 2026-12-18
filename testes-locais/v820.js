// 8.20: escala da gestão (blocos SUPERVISORES / GESTORES da aba Escala): node testes-locais/v820.js
const path = require('path');
const { ambiente } = require(path.join(__dirname, 'run.js'));
let falhas = 0; const ok = (n, c, x) => { console.log((c ? 'OK     ' : 'FALHOU ') + n + (c || x === undefined ? '' : ' -> ' + JSON.stringify(x).slice(0, 400))); if (!c) falhas++; };
const { post, sheets, ss } = ambiente();
const h = new Date(), p2 = n => String(n).padStart(2, '0'), ult = new Date(h.getFullYear(), h.getMonth() + 1, 0).getDate();
const datas = []; for (let d = 1; d <= ult; d++) datas.push(p2(d) + '/' + p2(h.getMonth() + 1) + '/' + h.getFullYear());
const cab = ['', '', '', 'COLABORADOR'].concat(datas), L = (b, c, n, f) => ['', b, c, n].concat(datas.map((_, i) => f(i + 1)));
ss.insertSheet('Escala');
sheets['Escala'].v = [
  ['', '', '', 'TOTAL DE COLABORADORES'], cab,
  L('1', 'EUSEBIO', 'TEC A1', () => 'T'), L('', 'AQUIRAZ', 'TEC A2', d => d % 7 ? 'T' : 'F'), L('', '', 'TEC B1', () => 'T'),
  L('AUX', 'TEC A1', 'AJUDANTE X', () => 'T'),
  [], cab, L('SUPERVISORES', '', 'SUP A', d => d === 5 ? 'F' : 'T'), L('', '', 'WILLIAM ADRIANO DANTAS', () => 'T'),
  [], cab, L('GESTORES', '', 'ALAN FEITOSA DE SOUTO', () => 'T'), L('INFRA GIGANET', '', 'JOSE DIOGO SOUSA ALVES', d => d === 3 ? 'FÉRIAS' : 'T'),
  [], cab, L('PALMARES', '', 'KELVER SOBRAL', () => 'T')
];
const tok = (l, s) => post({ acao: 'login', login: l, senha: s }).token;
let r = post({ acao: 'escalaCal', token: tok('supa', 'SupA1234') });
const g = r.gestores || [], nomes = g.map(x => x.nome);
ok('supervisor recebe a gestão', r.ok && g.length === 4, g.map(x => x.nome + '/' + x.func));
ok('entra quem está nos blocos SUPERVISORES e GESTORES (com o sub-rótulo)', ['SUP A', 'WILLIAM ADRIANO DANTAS', 'ALAN FEITOSA DE SOUTO', 'JOSE DIOGO SOUSA ALVES'].every(n => nomes.includes(n)), nomes);
ok('ajudante (AUX), Palmares e técnicos ficam de fora', !nomes.some(n => /AJUDANTE|KELVER|TEC /.test(n)), nomes);
const f = Object.fromEntries(g.map(x => [x.nome, x.func]));
ok('função: Supervisor pela aba Supervisor e pelo bloco; Gestor; Infra Giganet', f['SUP A'] === 'Supervisor' && f['WILLIAM ADRIANO DANTAS'] === 'Supervisor' && f['ALAN FEITOSA DE SOUTO'] === 'Gestor' && f['JOSE DIOGO SOUSA ALVES'] === 'Infra Giganet', f);
const sa = g.find(x => x.nome === 'SUP A'), dg = g.find(x => x.nome === 'JOSE DIOGO SOUSA ALVES');
ok('códigos e tipos do dia vêm certos', sa.c[4] === 'F' && sa.t[4] === 'folga' && dg.t[2] === 'ferias' && sa.t[0] === 'trab', { sa: sa.c.slice(0, 6), dg: dg.t.slice(0, 4) });
ok('técnicos continuam iguais (gestão não entra em pessoas)', r.pessoas.every(p => /^TEC /.test(p.nome)), r.pessoas.map(p => p.nome));
r = post({ acao: 'escalaCal', token: tok('ctla', 'CtlA1234') });
ok('controlador também vê a gestão', r.ok && (r.gestores || []).length === 4, r.gestores);
r = post({ acao: 'escalaCal', token: tok('ta1', 'Tec1A1234') });
ok('técnico não recebe a gestão', r.ok && !r.gestores && r.pessoas.length === 1, Object.keys(r));
console.log(falhas ? 'V8.20 FALHOU' : 'V8.20 OK'); process.exitCode = falhas ? 1 : 0;
