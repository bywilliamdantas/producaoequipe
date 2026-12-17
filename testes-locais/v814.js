// 8.14: Premiação (gestores): node testes-locais/v814.js
const path = require('path'), fs = require('fs'), cp = require('child_process'), os = require('os');
const { ambiente } = require(path.join(__dirname, 'run.js'));
let falhas = 0; const ok = (n, c, x) => { console.log((c ? 'OK     ' : 'FALHOU ') + n + (c || x === undefined ? '' : ' -> ' + JSON.stringify(x).slice(0, 400))); if (!c) falhas++; };
// mocks do Drive e do Utilities.unzip (o .xlsx de teste fica em testes-locais/dados)
function blobDe(buf, nome) {
  return { _b: buf, getName: () => nome, getBytes: () => buf, copyBlob() { return blobDe(buf, nome); }, setContentType() { return this; }, getDataAsString: () => buf.toString('utf8') };
}
function unzip(b) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xl')), f = path.join(dir, 'a.zip'); fs.writeFileSync(f, b._b);
  cp.execFileSync('unzip', ['-q', '-o', f, '-d', path.join(dir, 'x')]);
  const out = []; const andar = (d, pre) => fs.readdirSync(d).forEach(n => { const p = path.join(d, n); if (fs.statSync(p).isDirectory()) andar(p, pre + n + '/'); else out.push(blobDe(fs.readFileSync(p), pre + n)); });
  andar(path.join(dir, 'x'), ''); return out;
}
function montarAmb(arquivoXlsx, outros) {
  const amb = ambiente(), ctx = amb.ctx;
  ctx.Utilities.unzip = unzip;
  let atual = 1000;
  const arquivos = (outros || []).concat([{ nome: 'BASE_PREMIO.xlsx', buf: fs.readFileSync(path.join(__dirname, 'dados', arquivoXlsx)), upd: () => atual }]);
  ctx.DriveApp = { getFolderById: id => {
    ctx.__pasta = id;
    let i = 0; return { getFiles: () => ({ hasNext: () => i < arquivos.length, next: () => { const a = arquivos[i++]; return { getName: () => a.nome, getId: () => 'id-' + a.nome, getMimeType: () => a.mime || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', getLastUpdated: () => new Date(a.upd()), getBlob: () => blobDe(a.buf, a.nome) }; } }) };
  } };
  amb.mudar = () => { atual += 1000; };
  return amb;
}
for (const arq of ['BASE_PREMIO.xlsx', 'BASE_PREMIO_sst.xlsx']) {
  console.log('--- ' + arq);
  const amb = montarAmb(arq, [{ nome: 'outro arquivo.pdf', buf: Buffer.from('x'), upd: () => 9e12, mime: 'application/pdf' }]);
  const { post, ctx } = amb;
  const login = (l, s) => post({ acao: 'login', login: l, senha: s }).token;
  const co = login('coord', 'Coord1234'), sa = login('supa', 'SupA1234'), ta = login('ta1', 'Tec1A1234');
  let r = post({ acao: 'premio', token: ta });
  ok('técnico ainda não acessa', !r.ok && /técnicos/.test(r.error || ''), r);
  r = post({ acao: 'premio', token: co });
  ok('coordenador vê todos (6 colaboradores)', r.ok && r.itens.length === 6, r.itens && r.itens.map(i => i.nome));
  ok('pasta padrão PREMIAÇÃO', ctx.__pasta === '1mso6PCbC8Fu3z9Y7UWbLkgt6X8dWfTv3', ctx.__pasta);
  const by = n => r.itens.find(i => i.nome === n) || {};
  const a1 = by('TEC A1');
  ok('TEC A1: Instalação, Ouro, 600 + 3×6 = 618 (bate com a planilha)', a1.resultado === 'premio' && a1.det === 'nivel' && a1.calc.nivel === 'OURO' && a1.calc.total === 618 && a1.valor === 618 && !a1.diverge, a1);
  ok('índice de retrabalho em fração (1,94%)', Math.abs(a1.indice - 0.0194) < 1e-9, a1.indice);
  ok('próximo nível: Platina (120) faltam 17', a1.calc.prox && a1.calc.prox.nivel === 'PLATINA' && Math.abs(a1.calc.prox.faltou - 17) < 1e-9, a1.calc.prox);
  ok('equipe pela aba Técnicos', a1.sup === 'SUP A' && by('TEC B1').sup === 'SUP B');
  const a2 = by('TEC A2');
  ok('TEC A2 não atingiu: Prata (16 dias = 80) faltaram 9', a2.resultado === 'nao' && a2.det === 'faltou' && a2.calc.prox.nivel === 'PRATA' && Math.abs(a2.calc.prox.faltou - 9) < 1e-9, a2);
  const b1 = by('TEC B1');
  ok('TEC B1 Misto Cond.: Prata 600 + 12,5×4 = 650', b1.calc.nivel === 'PRATA' && b1.calc.total === 650 && b1.valor === 650, b1.calc);
  const at = by('ANTONIO TIAGO AMANCIO DA SILVA');
  ok('Instalação sem meta, 11 pontos × R$ 3 = 33 → proporcional', at.resultado === 'premio' && at.det === 'proporcional' && at.validos === 11 && at.valor === 33, at);
  const je = by('ANTONIO EUNARDES SOUSA BRAGA');
  ok('JEBnet "-" → fora da premiação (sem meta)', je.resultado === 'sem' && je.det === 'sem' && je.valor === null, je);
  ok('concessão da planilha', by('TEC CONCESSAO').resultado === 'concessao');
  ok('linha AUXILIAR ignorada', !by('FULANO AUXILIAR').nome);
  ok('sem equipe contados (coordenador)', r.semEquipe === 3, r.semEquipe);
  r = post({ acao: 'premio', token: sa });
  ok('supervisor A vê só a equipe dele', r.ok && r.itens.map(i => i.nome).sort().join(',') === 'TEC A1,TEC A2', r.itens && r.itens.map(i => i.nome));
  r = post({ acao: 'premio', token: sa, outras: '1' });
  ok('supervisor com "ver outras equipes" vê todos, como o coordenador', r.ok && r.itens.length === 6, r.itens && r.itens.length);
  r = post({ acao: 'premio', token: co, sups: 'SUP B' });
  ok('coordenador filtrando a equipe B', r.ok && r.itens.length === 1 && r.itens[0].nome === 'TEC B1', r.itens && r.itens.map(i => i.nome));
}
// pasta configurada na aba Config
{
  const amb = montarAmb('BASE_PREMIO.xlsx'); amb.sheets['Config'].v.push(['Pasta premiacao', 'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQ?usp=sharing']);
  const t = amb.post({ acao: 'login', login: 'coord', senha: 'Coord1234' }).token, r = amb.post({ acao: 'premio', token: t });
  ok('pasta da aba Config (link)', r.ok && amb.ctx.__pasta === '1AbCdEfGhIjKlMnOpQ', amb.ctx.__pasta);
}
{
  const amb = montarAmb('BASE_PREMIO.xlsx'); amb.ctx.DriveApp = { getFolderById: () => ({ getFiles: () => ({ hasNext: () => false }) }) };
  const t = amb.post({ acao: 'login', login: 'coord', senha: 'Coord1234' }).token, r = amb.post({ acao: 'premio', token: t });
  ok('pasta sem arquivo: mensagem clara', !r.ok && /BASE_PREMIO/.test(r.error), r);
}
console.log(falhas ? 'V8.14 FALHOU' : 'V8.14 OK'); process.exitCode = falhas ? 1 : 0;
