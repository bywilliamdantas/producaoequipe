// Testes da 7.1: contrato de versão, erro com código, Atualizar só no cadastro, senha regravada com o hash novo,
// resumo do fim do dia, arquivamento em lote e curva do dia: node testes-locais/v71.js
const path = require('path');
const { ambiente } = require(path.join(__dirname, 'run.js'));
let falhas = 0; const ok = (n, c, extra) => { console.log((c ? 'OK     ' : 'FALHOU ') + n + (c || extra === undefined ? '' : ' -> ' + JSON.stringify(extra).slice(0, 300))); if (!c) falhas++; };

// 1) contrato de versão em toda resposta
{
  const { post } = ambiente();
  const r = post({ acao: 'login', login: 'supa', senha: 'SupA1234' });
  ok('login responde com api = 2', r.api === 2, r);
  ok('erro de sessão também leva api', post({ acao: 'montar', token: 'x' }).api === 2);
}
// 2) erro inesperado: mensagem clara com código e detalhe só na aba Erros
{
  const { ctx, post, sheets } = ambiente();
  const tok = post({ acao: 'login', login: 'supa', senha: 'SupA1234' }).token;
  const orig = ctx.montar; ctx.montar = () => { throw new Error('TypeError interno xyz'); };
  const r = post({ acao: 'montar', token: tok, periodo: 'hoje' });
  ctx.montar = orig;
  ok('erro mostra mensagem amigável com código', r.ok === false && /Tente de novo/.test(r.error) && /código E/.test(r.error) && !/xyz/.test(r.error), r);
  const er = sheets['Erros'] ? sheets['Erros'].v.map(x => x.join(' ')).join('\n') : '';
  ok('detalhe técnico vai para a aba Erros com o mesmo código', er.indexOf(r.codigo) >= 0 && /xyz/.test(er), er);
}
// 3) "Atualizar" troca só a versão do cadastro
{
  const { post, cache } = ambiente();
  const tok = post({ acao: 'login', login: 'supa', senha: 'SupA1234' }).token;
  post({ acao: 'montar', token: tok, periodo: 'hoje' });
  const v0 = cache.get('dp:ver'), c0 = cache.get('dp:verCad');
  cache.put('dp:fresco', String(Date.now() - 20000));
  post({ acao: 'montar', token: tok, periodo: 'hoje', fresco: '1' });
  ok('fresco não troca a versão geral (dados com carimbo seguem o Sincronismo)', cache.get('dp:ver') === v0);
  ok('fresco troca a versão do cadastro', cache.get('dp:verCad') !== c0);
}
// 4) senha: hash antigo (1000 iterações) é regravado com o atual no login; texto puro é migrado no login
{
  const { ctx, post, sheets } = ambiente();
  const t = sheets['Técnicos'].v, cab = t[0];
  ['SenhaHash', 'Sal', 'TrocarSenha'].forEach(c => { if (cab.indexOf(c) < 0) { cab.push(c); t.slice(1).forEach(r => r.push('')); } });
  const iH = cab.indexOf('SenhaHash'), iS = cab.indexOf('Sal'), iP = cab.indexOf('Senha');
  t[1][iH] = ctx.hashSenha('Tec1A1234', 'salantigo', 1000); t[1][iS] = 'salantigo'; t[1][iP] = '';
  ctx.limparCache();
  const r1 = post({ acao: 'login', login: 'ta1', senha: 'Tec1A1234' });
  ok('conta com hash de 1000 iterações entra', r1.ok === true, r1);
  ok('...e o hash foi regravado com 4000 iterações', /^4000\$/.test(String(t[1][iH])), t[1]);
  const r2 = post({ acao: 'login', login: 'ta1', senha: 'Tec1A1234' });
  ok('...e a mesma senha continua valendo', r2.ok === true);
  ok('senha errada continua recusada', post({ acao: 'login', login: 'ta1', senha: 'Errada123' }).ok === false);
  const r3 = post({ acao: 'login', login: 'ta2', senha: 'Tec2A1234' });
  ok('conta em texto puro entra e é migrada (texto apagado, hash gravado)', r3.ok === true && t[2][iP] === '' && /^4000\$/.test(String(t[2][iH])), t[2]);
}
// 5) resumo do fim do dia: mesmos números do painel, um e-mail por gestor com a coluna Email
{
  const { ctx, sheets } = ambiente();
  const enviados = []; ctx.MailApp = { sendEmail: o => enviados.push(o) };
  const sup = sheets['Supervisor'].v; sup[0].push('Email'); sup[1].push('supa@exemplo.com'); sup[2].push('');
  const co = sheets['Coordenador'].v; co[0].push('Email'); co[1].push('coord@exemplo.com');
  const n = ctx.resumoDiarioEmail();
  ok('envia para o supervisor e o coordenador com e-mail (2)', n === 2 && enviados.length === 2, enviados.map(e => e.to));
  const ea = enviados.find(e => e.to === 'supa@exemplo.com'), ec = enviados.find(e => e.to === 'coord@exemplo.com');
  ok('supervisor recebe só a equipe dele (2 concluídas)', ea && /Concluídas: 2 de/.test(ea.body), ea && ea.body);
  ok('coordenador recebe todas as equipes (3 concluídas)', ec && /Concluídas: 3 de/.test(ec.body), ec && ec.body);
  ok('e-mail tem versão HTML e o backlog', ea && /<table/.test(ea.htmlBody) && /Backlog agora/.test(ea.body));
  const cfg = sheets['Config'] || null;
  if (cfg) { cfg.v.push(['Resumo email (Sim/Nao)', 'Nao']); ctx.limparCache(); enviados.length = 0; ok('Config "Resumo email" = Nao desliga', ctx.resumoDiarioEmail() === 0 && !enviados.length); }
}
// 6) arquivamento em lote: move as linhas antigas e mantém as recentes, na ordem
{
  const { ctx, sheets } = ambiente();
  const e = sheets['Encerramentos'].v, cab = e[0], iDt = cab.indexOf('DT conclusão');
  const linha = (n, dias) => { const r = cab.map(() => ''); r[0] = 'TEC A1'; r[1] = 'ENCERRAMENTO'; r[2] = 'PENDÊNCIA'; r[3] = '0'; r[iDt] = new Date(Date.now() - dias * 864e5); r[cab.indexOf('Código')] = String(n); return r; };
  e.push(linha(1, 500), linha(2, 10), linha(3, 600), linha(4, 5));
  ctx.SpreadsheetApp.getActiveSpreadsheet().insertSheet = ctx.SpreadsheetApp.getActiveSpreadsheet().insertSheet || (n => (sheets[n] = new (sheets['Encerramentos'].constructor)(n, [])));
  const n = ctx.arquivarAntigos(400);
  const iC = cab.indexOf('Código');
  ok('arquiva 2 linhas antigas', n === 2, n);
  ok('ficam as recentes, na ordem', sheets['Encerramentos'].v.slice(1).map(r => r[iC]).join(',') === '2,4', sheets['Encerramentos'].v.map(r => r[iC]));
  const arq = sheets['Encerramentos_Arquivo'];
  ok('arquivo recebe cabeçalho + 2 linhas', arq && arq.v.length === 3 && arq.v.slice(1).map(r => r[iC]).join(',') === '1,3', arq && arq.v.length);
}
// 7) curva do dia: técnico não acessa; supervisor vê a própria equipe; coordenador vê todas
{
  const { post } = ambiente();
  const ts = post({ acao: 'login', login: 'supa', senha: 'SupA1234' }).token, tc = post({ acao: 'login', login: 'coord', senha: 'Coord1234' }).token, tt = post({ acao: 'login', login: 'ta1', senha: 'Tec1A1234' }).token;
  const cs = post({ acao: 'curvaDia', token: ts }), cc = post({ acao: 'curvaDia', token: tc }), ct = post({ acao: 'curvaDia', token: tt });
  ok('técnico não acessa a curva', ct.ok === false);
  ok('curva tem 24 horas acumuladas', cs.ok && cs.hoje.length === 24 && cs.hoje.every((v, i) => i === 0 || v >= cs.hoje[i - 1]), cs);
  ok('supervisor: 2 no fim do dia; coordenador: 3', cs.hoje[23] === 2 && cc.hoje[23] === 3, [cs.hoje[23], cc.hoje[23]]);
  const tend = post({ acao: 'tendencia', dias: '7', token: ts });
  ok('minigráficos: tendência de 7 dias com o dia de hoje por último', tend.ok && tend.dias.length === 7 && tend.dias[6].c === 2, tend.dias);
}
console.log(falhas ? 'HÁ ' + falhas + ' FALHA(S)' : 'V7.1 OK');
process.exit(falhas ? 1 : 0);
