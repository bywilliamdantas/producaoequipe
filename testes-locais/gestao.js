// Testes do bloco de gestão (Gestao.gs): node testes-locais/gestao.js
const { ambiente } = require('./run.js');
const { post, sheets, ctx, props } = ambiente();
let falhas = 0; const ok = (n, c) => { console.log((c ? 'OK     ' : 'FALHOU ') + n); if (!c) falhas++; };
// histórico: 3 dias atrás (TEC A1 2 instalações, TEC B1 1), uma reabertura de TEC A1
const d = n => { const x = new Date(); x.setDate(x.getDate() - n); return String(x.getDate()).padStart(2,'0') + '/' + String(x.getMonth()+1).padStart(2,'0') + '/' + x.getFullYear(); };
const enc = sheets['Encerramentos'];
enc.v.push(['TEC A1', 'ENCERRAMENTO', 'INSTALAÇÃO FIBRA', '0', d(3), '', 'h1'], ['TEC A1', 'ENCERRAMENTO', 'INSTALAÇÃO FIBRA', '0', d(3), '', 'h2'],
  ['TEC B1', 'ENCERRAMENTO', 'PENDÊNCIA', '0', d(3), '', 'h3'], ['TEC A1', 'ENCERRAMENTO', 'PENDÊNCIA', '1', d(2), '', 'h4'], ['TEC A2', 'ENCERRAMENTO', 'PENDÊNCIA', '0', d(2), '', 'h5']);
const login = (l, s) => post({ acao: 'login', login: l, senha: s }).token;
const tc = login('supa', 'SupA1234'), co = login('coord', 'Coord1234'), tt = login('ta1', 'Tec1A1234');
let r = post({ acao: 'tendencia', token: tc, dias: 14 });
ok('tendência responde', r.ok && r.dias.length === 14);
ok('supervisor só vê a própria equipe', r.equipes.length === 1 && r.equipes[0].equipe === 'SUP A');
ok('total do supervisor A = 2 inst + 1 pend + 3 hoje (A1,A2) ', r.resumo.total === 5 && r.resumo.reab === 1);
ok('taxa de reabertura calculada', r.resumo.taxaReab > 0);
ok('ranking ordenado', r.ranking[0].c >= r.ranking[r.ranking.length - 1].c && r.ranking.every(x => x.equipe === 'SUP A'));
r = post({ acao: 'tendencia', token: co, dias: 14 });
ok('coordenador vê as duas equipes', r.equipes.length === 2);
r = post({ acao: 'tendencia', token: tt, dias: 14 });
ok('técnico só vê a si mesmo', r.ranking.length === 1 && r.ranking[0].nome === 'TEC A1');
r = post({ acao: 'tendencia', token: tc, dias: 9999 });
ok('limite de dias', r.n === 120);
// comentários
r = post({ acao: 'comentario', token: tc, os: '2001', texto: '=1+1 cliente pediu retorno' });
ok('comentário grava', r.ok);
r = post({ acao: 'comentario', token: tc, os: '2001', modo: 'listar' });
ok('comentário lista e neutraliza fórmula', r.ok && r.itens.length === 1 && /^'=/.test(r.itens[0].texto));
ok('comentário vazio recusado', !post({ acao: 'comentario', token: tc, os: '2001', texto: '  ' }).ok);
// sessões
r = post({ acao: 'sessoes', token: tc });
ok('sessões: supervisor vê o técnico logado', r.ok && r.itens.some(x => x.login === 'ta1'));
ok('sessões: técnico sem permissão', !post({ acao: 'sessoes', token: tt }).ok);
ok('revogar fora do escopo recusado', !post({ acao: 'sessoes', token: tc, modo: 'revogar', login: 'tb1' }).ok);
ok('revogar dentro do escopo', post({ acao: 'sessoes', token: tc, modo: 'revogar', login: 'ta1' }).ok);
ok('técnico revogado perde a sessão', post({ acao: 'montar', token: tt }).sessao === true);
// auditoria
ok('auditoria: só coordenador', !post({ acao: 'auditoria', token: tc }).ok && post({ acao: 'auditoria', token: co }).ok);
// erros
post({ acao: 'montar', token: 'x'.repeat(64) });
ctx.registrarErro('teste', 'falha simulada', 'x');
ok('aba Erros criada', !!sheets['Erros'] && sheets['Erros'].v.length >= 2);
// arquivamento
const antes = enc.v.length; enc.v.push(['TEC A1', 'ENCERRAMENTO', 'PENDÊNCIA', '0', d(500), '', 'velha']);
const n = ctx.arquivarAntigos(400);
ok('arquivamento move a linha antiga', n === 1 && enc.v.length === antes && sheets['Encerramentos_Arquivo'].v.length === 2);
console.log(falhas ? 'HÁ FALHAS' : 'GESTÃO OK'); process.exit(falhas ? 1 : 0);
