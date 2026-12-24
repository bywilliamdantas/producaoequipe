// 8.23: Mensagens em massa (modelos, escopo, registro de envios): node testes-locais/v823.js
const path = require('path');
const { ambiente } = require(path.join(__dirname, 'run.js'));
let falhas = 0; const ok = (n, c, x) => { console.log((c ? 'OK     ' : 'FALHOU ') + n + (c || x === undefined ? '' : ' -> ' + JSON.stringify(x).slice(0, 400))); if (!c) falhas++; };
const { post, sheets } = ambiente();
sheets['Técnicos'].v[0].push('Contato'); ['85991110001', '85991110002', '85991110003'].forEach((c, i) => sheets['Técnicos'].v[i + 1].push(c));
const tk = (l, s) => post({ acao: 'login', login: l, senha: s }).token, sa = tk('supa', 'SupA1234'), sb = tk('supb', 'SupB1234'), co = tk('coord', 'Coord1234'), te = tk('ta1', 'Tec1A1234');
const m = (t, o) => post(Object.assign({ acao: 'mensagens', token: t }, o));

let r = m(te); ok('técnico não acessa', !r.ok && !r.tecnicos);
ok('técnico não registra nem salva', !m(te, { modo: 'salvar', titulo: 'x', texto: 'y' }).ok && !m(te, { modo: 'registrar', lote: '[]' }).ok);
r = m(sa); ok('supervisor recebe só a equipe dele, com contato e números de hoje', r.ok && r.tecnicos.length === 2 && r.tecnicos.every(t => t.sup === 'SUP A') && r.tecnicos[0].tel === '85991110001' && r.tecnicos[0].concl === 1 && r.tecnicos[0].meta > 0 && r.tecnicos[0].atr === 1, r);
ok('modelos prontos criados uma vez', r.modelos.length === 6 && r.modelos.every(x => x.todos && x.ed) && m(sa).modelos.length === 6, r.modelos);
r = m(sa, { outras: '1' }); ok('supervisor com Outras equipes vê todas', r.tecnicos.length === 3);
r = m(co); ok('coordenador vê todas as equipes', r.ok && r.tecnicos.length === 3);

r = m(sa, { modo: 'salvar', titulo: 'Só meu', texto: '=SOMA(1)\nlinha 2', cat: 'Aviso', todos: '0' }); const meu = r.id;
const x = r.modelos.find(y => y.id === meu); ok('modelo particular salvo; texto com "=" não vira fórmula', r.ok && x.texto === '=SOMA(1)\nlinha 2' && !x.todos && sheets['Mensagens_Modelos'].v.pop()[3][0] === "'", r);
r = m(sa, { modo: 'salvar', titulo: 'Só meu', texto: 'oi', cat: 'Aviso', todos: '0' }); const meu2 = r.id;
ok('outro gestor não vê, não edita e não exclui o particular', !m(sb).modelos.some(y => y.id === meu2) && !m(sb, { modo: 'salvar', id: meu2, titulo: 'a', texto: 'b' }).ok && !m(sb, { modo: 'excluir', id: meu2 }).ok);
r = m(sa, { modo: 'salvar', id: meu2, titulo: 'Da equipe', texto: 'olá {nome}', cat: 'Inexistente', todos: '1' });
ok('editar troca a mesma linha; categoria inválida vira Geral', r.ok && r.id === meu2 && r.modelos.filter(y => y.id === meu2).length === 1 && r.modelos.find(y => y.id === meu2).cat === 'Geral', r);
ok('compartilhado: outro supervisor usa mas não edita; coordenador edita', m(sb).modelos.find(y => y.id === meu2).ed === false && !m(sb, { modo: 'excluir', id: meu2 }).ok && m(co).modelos.find(y => y.id === meu2).ed === true);
r = m(sb, { modo: 'salvar', id: 'mod-inicial-1', titulo: 'Meta', texto: 'novo', todos: '0' }); ok('modelo pronto continua de todos', r.ok && m(sa).modelos.some(y => y.titulo === 'Meta'));
ok('título e texto obrigatórios, tamanho limitado', !m(sa, { modo: 'salvar', titulo: '', texto: 'a' }).ok && !m(sa, { modo: 'salvar', titulo: 'a', texto: ' ' }).ok && !m(sa, { modo: 'salvar', titulo: 'a', texto: 'x'.repeat(1501) }).ok);
r = m(co, { modo: 'excluir', id: meu2 }); ok('excluir', r.ok && !r.modelos.some(y => y.id === meu2));

const lote = JSON.stringify([{ id: 'a-0', tec: 'TEC A1', tit: 'Meta', ms: Date.now() - 1000 }, { id: 'a-1', tec: 'TEC B1', tit: 'Meta' }]);
r = m(sa, { modo: 'registrar', lote }); ok('registra só quem é da equipe', r.ok && r.gravados === 1, r);
r = m(sa, { modo: 'registrar', lote }); ok('repetir o lote não duplica', r.ok && r.gravados === 0);
r = m(sa); const a1 = r.tecnicos.find(t => t.nome === 'TEC A1'); ok('lista mostra quem já recebeu hoje', a1.env && a1.env.n === 1 && a1.env.tit === 'Meta' && a1.env.por === 'SUP A' && !r.tecnicos.find(t => t.nome === 'TEC A2').env, r.tecnicos);
ok('telefone e texto não ficam no registro', !JSON.stringify(sheets['Mensagens_Envios'].v).includes('8599111'));
console.log(falhas ? 'V8.23 FALHOU' : 'V8.23 OK'); process.exitCode = falhas ? 1 : 0;
