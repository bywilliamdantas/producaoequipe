const { ambiente, logs } = require('./run.js');
const { ctx, post, sheets, props } = ambiente();
let falhas = 0; const ok = (n, c, extra) => { console.log((c ? 'OK     ' : 'FALHOU ') + n + (c ? '' : ' -> ' + JSON.stringify(extra))); if (!c) falhas++; };
// GET não entrega dados
const g = JSON.parse(ctx.doGet({ parameter: { login: 'coord', senha: 'Coord1234' } }).getContent());
ok('GET com login/senha não entrega dados', g.ok === false && !g.tecnicos);
// login
let r = post({ acao: 'login', login: 'coord', senha: 'Coord1234' });
ok('login coordenador devolve token', r.ok && /^[0-9a-f]{64}$/.test(r.token), r);
const tok = r.token;
ok('só o hash do token fica guardado', ![...Object.keys(props.getProperties())].some(k => k.includes(tok)) && !Object.values(props.getProperties()).some(v => v.includes(tok)));
r = post({ acao: 'montar', periodo: 'hoje', token: tok });
ok('montar com token funciona (3 técnicos)', r.ok && r.tecnicos.length === 3, r.error);
ok('montar traz alerta e intervalos', r.alerta && r.intervalos && r.intervalos.tv === 3);
r = post({ acao: 'montar', periodo: 'hoje', token: 'x'.repeat(64) });
ok('token inválido => SESSAO_EXPIRADA', r.codigo === 'SESSAO_EXPIRADA', r);
r = post({ acao: 'montar', periodo: 'hoje', login: 'coord', senha: 'Coord1234' });
ok('login+senha sem token não autoriza', r.codigo === 'SESSAO_EXPIRADA', r);
// escopo
let s = post({ acao: 'login', login: 'supa', senha: 'SupA1234' });
r = post({ acao: 'montar', periodo: 'hoje', sups: 'SUP B', token: s.token });
ok('supervisor A pedindo equipe B só recebe equipe A', r.tecnicos.length === 2 && r.tecnicos.every(t => t.supervisor === 'SUP A'), r.tecnicos.map(t => t.nome));
r = post({ acao: 'acessos', token: s.token }); ok('acessos do supervisor', r.ok && r.itens.every(i => i.equipe === 'SUP A'));
let t = post({ acao: 'login', login: 'ta1', senha: 'Tec1A1234' });
r = post({ acao: 'acessos', token: t.token }); ok('técnico sem permissão em acessos', r.ok === false);
r = post({ acao: 'montar', periodo: 'hoje', sups: 'SUP B', token: t.token }); ok('técnico só vê ele', r.tecnicos.length === 1 && r.tecnicos[0].nome === 'TEC A1');
r = post({ acao: 'backlog', token: t.token }); ok('backlog do técnico só com OS dele', r.ok && r.itens.every(i => i.resp === 'TEC A1') && r.itens.length === 1, r.error);
r = post({ acao: 'backlog', sups: 'SUP B', token: s.token }); ok('backlog filtrado por equipe no servidor', r.ok && r.itens.length === 1 && r.itens[0].resp === 'TEC B1', r.itens && r.itens.map(i => i.resp));
r = post({ acao: 'backlog', token: s.token }); ok('backlog geral sem filtro', r.ok && r.itens.length === 3);
// limite de tentativas
for (let i = 0; i < 5; i++) post({ acao: 'login', login: 'ta2', senha: 'errada' + i });
r = post({ acao: 'login', login: 'ta2', senha: 'Tec2A1234' });
ok('após 5 falhas, até a senha certa é bloqueada com mensagem genérica', r.ok === false && /alguns minutos/.test(r.error), r);
r = post({ acao: 'login', login: 'naoexiste', senha: 'x' }); const r2 = (() => { for (let i = 0; i < 6; i++) post({ acao: 'login', login: 'naoexiste', senha: 'x' }); return post({ acao: 'login', login: 'naoexiste', senha: 'x' }); })();
ok('login inexistente bloqueia igual (não revela se existe)', /alguns minutos/.test(r2.error));
// migração
ctx.migrarSenhas(); console.log('   ' + logs[logs.length - 1]);
const ts = sheets['Técnicos'].v; ok('Senha em texto limpa e hash gravado', ts[1][4] === '' && /^1000\$[0-9a-f]{64}$/.test(String(ts[1][6])), ts[1]);
ctx.migrarSenhas(); ok('migrar de novo é idempotente (0 migradas)', /0 conta\(s\) migrada/.test(logs[logs.length - 1]), logs[logs.length - 1]);
r = post({ acao: 'login', login: 'coord', senha: 'Coord1234' }); ok('login funciona após migração', r.ok);
r = post({ acao: 'login', login: 'coord', senha: 'errada' }); ok('senha errada recusada após migração', !r.ok);
// redefinir
const sup = post({ acao: 'login', login: 'supa', senha: 'SupA1234' });
let rd = post({ acao: 'redefinirSenha', alvoNome: 'TEC B1', alvoPapel: 'tecnico', token: sup.token }); ok('supervisor A não redefine técnico da equipe B', !rd.ok);
rd = post({ acao: 'redefinirSenha', alvoNome: 'TEC A1', alvoPapel: 'tecnico', token: sup.token }); ok('supervisor A redefine técnico da equipe A', rd.ok && rd.senhaTemporaria, rd);
ok('auditoria registra sem a senha', sheets['Auditoria'] && sheets['Auditoria'].v.length === 2 && !JSON.stringify(sheets['Auditoria'].v).includes(rd.senhaTemporaria));
r = post({ acao: 'montar', token: t.token }); ok('sessão antiga do técnico foi revogada', r.codigo === 'SESSAO_EXPIRADA');
const l2 = post({ acao: 'login', login: 'ta1', senha: rd.senhaTemporaria }); ok('login com senha temporária exige troca', l2.ok && l2.trocar === true, l2);
r = post({ acao: 'montar', token: l2.token }); ok('bloqueia o painel até trocar', r.codigo === 'TROCAR_SENHA', r);
r = post({ acao: 'trocarSenha', senhaAtual: rd.senhaTemporaria, senhaNova: 'curta', token: l2.token }); ok('senha nova fraca recusada', !r.ok);
r = post({ acao: 'trocarSenha', senhaAtual: rd.senhaTemporaria, senhaNova: 'NovaSenha99', token: l2.token }); ok('troca de senha ok', r.ok, r);
r = post({ acao: 'montar', token: l2.token }); ok('painel liberado após trocar', r.ok, r);
// visões
const co = post({ acao: 'login', login: 'coord', senha: 'Coord1234' });
let v = post({ acao: 'visoesSalvar', nome: 'Minha', f: { periodo: 'mes', sups: ['sup a', 'EQUIPE FALSA'], ordem: 'concl' }, token: co.token });
ok('salvar visão valida equipes', v.ok && v.visoes[0].f.sups.length === 1 && v.visoes[0].f.sups[0] === 'SUP A', v);
for (let i = 0; i < 12; i++) v = post({ acao: 'visoesSalvar', nome: 'V' + i, f: {}, token: co.token });
ok('limite de 10 visões', !v.ok && /Limite/.test(v.error), v);
v = post({ acao: 'visoesListar', token: co.token }); ok('listar visões', v.visoes.length === 10);
// sair
post({ acao: 'sair', token: co.token }); r = post({ acao: 'montar', token: co.token }); ok('sair invalida o token no servidor', r.codigo === 'SESSAO_EXPIRADA');
// acessos agrupados
ok('presença agrupada em poucas propriedades', Object.keys(props.getProperties()).filter(k => k.startsWith('acc:')).length === 0 && Object.keys(props.getProperties()).filter(k => k.startsWith('accs:')).length <= 4);
ctx.diagnosticoAcessos(); console.log(logs.slice(-3).join('\n'));
console.log(falhas ? 'HÁ ' + falhas + ' FALHA(S)' : 'E2E OK');
