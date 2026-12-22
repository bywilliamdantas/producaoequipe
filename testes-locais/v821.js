// 8.21: importação que não apaga a base antes da hora e backup diário das duas planilhas: node testes-locais/v821.js
const path = require('path');
const { ambiente, Sheet } = require(path.join(__dirname, 'run.js'));
let falhas = 0; const ok = (n, c, x) => { console.log((c ? 'OK     ' : 'FALHOU ') + n + (c || x === undefined ? '' : ' -> ' + JSON.stringify(x).slice(0, 300))); if (!c) falhas++; };
const { post, ctx, sheets, ss } = ambiente();
const ID = '1NYpUvdrBojR_pQBHRP_O8TbAJRot2M6gFfpSsL2rPsM', cab = ['protocolo_novo', 'status_solicitacao', 'responsavel', 'data_prazo'];
const velha = () => [cab.concat('extra')].concat(Array.from({ length: 8 }, (_, i) => ['9' + i, 'Andamento', 'VELHO', '', 'x']));
const abas = { 'BASE RELATORIO': new Sheet('BASE RELATORIO', velha()), 'CAIXAS TECNICOS': new Sheet('CAIXAS TECNICOS', []) };
ctx.__planilhas = { [ID]: { getSheetByName: n => abas[n] || null, insertSheet: n => (abas[n] = new Sheet(n, [])), deleteSheet: s => { delete abas[s.name]; }, getName: () => 'BASES' } };
const tk = post({ acao: 'login', login: 'supa', senha: 'SupA1234' }).token, base = () => abas['BASE RELATORIO'], TMP = 'IMPORTANDO_ABERTAS';
const imp = o => post(Object.assign({ acao: 'importar', token: tk, base: 'abertas' }, o));
const L = Array.from({ length: 5 }, (_, i) => ['00' + i, 'Andamento', 'TEC "A"; =1+1', i === 2 ? 7.5 : '22/12/2026 10:00:00']), intacta = () => JSON.stringify(base().v) === JSON.stringify(velha());

let r = imp({ modo: 'inicio', cab, total: 5, linhas: L.slice(0, 2) }); const j1 = r.job;
ok('início: base antiga intacta, parte guardada em aba escondida', r.ok && intacta() && abas[TMP] && abas[TMP].oculta, r);
r = imp({ modo: 'parte', job: j1, desde: 2, linhas: L.slice(2, 4) }); ok('parte: base antiga intacta', r.ok && r.gravadas === 4 && intacta(), r);
r = imp({ modo: 'parte', job: j1, desde: 2, linhas: L.slice(2, 4) }); ok('parte repetida (rede) não duplica', r.ok && r.gravadas === 4 && abas[TMP].v.length === 5, r);
r = imp({ modo: 'fim', job: j1 }); ok('fim com linhas faltando é recusado e a base antiga fica', !r.ok && /Faltaram linhas/.test(r.error) && intacta(), r);
// envio abandonado: começa outro
r = imp({ modo: 'inicio', cab, total: 5, linhas: L.slice(0, 3) }); const j2 = r.job;
r = imp({ modo: 'parte', job: j1, desde: 4, linhas: L.slice(4) }); ok('importação antiga perde a vez', !r.ok && intacta(), r);
imp({ modo: 'parte', job: j2, desde: 3, linhas: L.slice(3) });
// falha do Google na 1ª gravação da troca: tenta de novo sozinho
const gr = base().getRange.bind(base()); let quebrar = 1;
base().getRange = (...a) => { const o = gr(...a), sv = o.setValues; o.setValues = m => { if (quebrar-- > 0) throw new Error('Service error'); return sv.call(o, m); }; return o; };
r = imp({ modo: 'fim', job: j2 });
const cheio = base().v.filter(l => l.some(x => x !== ''));
ok('fim: base trocada, sobra de linhas e colunas apagada', r.ok && r.linhas === 5 && cheio.length === 6 && !cheio.some(l => l[2] === 'VELHO' || l[4]), [r, cheio]);
ok('valores chegam exatamente como no arquivo', JSON.stringify(cheio.slice(1).map(l => l.slice(0, 4))) === JSON.stringify(L), cheio);
ok('aba temporária removida e hora marcada', !abas[TMP] && !!abas['CAIXAS TECNICOS'].v[11][25]);

// backup
const arqs = [], novo = (n, quando) => { const f = { n, lixo: false, getName: () => n, getDateCreated: () => quando, setTrashed: v => { f.lixo = v; } }; arqs.push(f); return f; };
const p2 = n => String(n).padStart(2, '0'), ymd = d => '' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()), h = new Date();
for (let i = 1; i <= 90; i++) { const d = new Date(h.getFullYear(), h.getMonth(), h.getDate() - i); novo('PAINEL - backup ' + ymd(d), d); }
novo('Contrato.pdf', new Date(2020, 0, 1)); novo('PAINEL - backup antigo do William', new Date(2020, 0, 1));
let negar = false; const nomes = { painel: 'PAINEL', [ID]: 'BASES' };
ss.getId = () => 'painel';
ctx.Utilities.formatDate = (d, tz, f) => f === 'yyyyMMdd' ? ymd(d) : ymd(d);
const pasta = { getFiles: () => { const l = arqs.filter(x => !x.lixo); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; } };
ctx.DriveApp = { getFoldersByName: () => ({ hasNext: () => true, next: () => pasta }), getFileById: id => { if (negar && id === 'painel') throw new Error('sem acesso'); return { getName: () => nomes[id], makeCopy: n => novo(n, new Date()) }; } };
ctx.backupPlanilha();
const vivos = arqs.filter(x => !x.lixo), pn = vivos.filter(x => /^PAINEL - backup \d{8}$/.test(x.n)), dom = pn.filter(x => { const s = x.n.slice(-8); return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6)).getDay() === 0; });
ok('backup copia as duas planilhas', vivos.some(x => x.n === 'PAINEL - backup ' + ymd(h)) && vivos.some(x => x.n === 'BASES - backup ' + ymd(h)));
ok('ficam 14 diárias + 8 domingos (2 domingos já estão nas 14)', dom.length === 8 && pn.length === 20, [pn.length, dom.length]);
ok('outros arquivos da pasta não são tocados', vivos.some(x => x.n === 'Contrato.pdf') && vivos.some(x => /William/.test(x.n)));
negar = true; const antes = arqs.length; let erro = ''; try { ctx.backupPlanilha(); } catch (e) { erro = e.message; }
ok('falha em uma planilha não impede a outra e é avisada', /Backup incompleto/.test(erro) && arqs.length === antes + 1 && !!sheets['Erros'], erro);
console.log(falhas ? 'V8.21 FALHOU' : 'V8.21 OK'); process.exitCode = falhas ? 1 : 0;
