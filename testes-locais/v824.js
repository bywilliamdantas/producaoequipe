// 8.24: avisos com "Estou ciente", OS na mensagem, grupos, lembretes, histórico e resultado: node testes-locais/v824.js
const path = require('path');
const { ambiente } = require(path.join(__dirname, 'run.js'));
let falhas = 0; const ok = (n, c, x) => { console.log((c ? 'OK     ' : 'FALHOU ') + n + (c || x === undefined ? '' : ' -> ' + JSON.stringify(x).slice(0, 500))); if (!c) falhas++; };
const { post, sheets, ctx, ss, props, cache } = ambiente();
const tk = (l, s) => post({ acao: 'login', login: l, senha: s }).token, sa = tk('supa', 'SupA1234'), sb = tk('supb', 'SupB1234'), co = tk('coord', 'Coord1234'), t1 = tk('ta1', 'Tec1A1234'), t2 = tk('ta2', 'Tec2A1234');
const m = (t, o) => post(Object.assign({ acao: 'mensagens', token: t }, o)), J = JSON.stringify;
let r = m(sa), a1 = r.tecnicos.find(t => t.nome === 'TEC A1');
ok('lista das OS em atraso do técnico', a1.osAtr.length === 1 && a1.osAtr[0].id === '2001' && a1.osAtr[0].cli === 'C1' && a1.log === 1, a1);
// planilha que já tinha os 6 modelos da 8.23
const mod = sheets['Mensagens_Modelos']; mod.v = mod.v.slice(0, 7); mod.v.splice(3, 1); props.deleteProperty('msgIni');
r = m(sa); ok('quem já usava a 8.23 ganha só os 3 modelos novos (o excluído não volta)', r.modelos.length === 8 && !r.modelos.some(x => x.id === 'mod-inicial-3') && m(sa).modelos.length === 8, r.modelos.map(x => x.id));

const itens = J([{ tec: 'TEC A1', txt: 'Oi A1' }, { tec: 'TEC A2', txt: '=Oi A2' }, { tec: 'TEC B1', txt: 'x' }]);
r = m(sa, { modo: 'aviso', canal: 'app', lote: 'lote0001a', titulo: 'Reunião', itens, dias: 7 }); ok('aviso no app só para a equipe', r.ok && r.enviados === 2 && r.fora.join() === 'TEC B1', r);
r = m(sa, { modo: 'aviso', canal: 'app', lote: 'lote0001a', titulo: 'Reunião', itens, dias: 7 }); ok('repetir o pedido não duplica', r.ok && sheets['Mensagens_Avisos'].v.length === 3 && sheets['Mensagens_Envios'].v.length === 3);
r = m(sb, { modo: 'aviso', canal: 'app', lote: 'lote0001a', titulo: 'x', itens }); ok('outro gestor não usa o mesmo lote', !r.ok);
r = m(t1, { modo: 'meusAvisos' }); ok('técnico vê só o aviso dele', r.ok && r.avisos.length === 1 && r.avisos[0].txt === 'Oi A1' && r.avisos[0].quem === 'SUP A', r);
ok('texto com "=" não vira fórmula', m(t2, { modo: 'meusAvisos' }).avisos[0].txt === '=Oi A2' && sheets['Mensagens_Avisos'].v[2][4][0] === "'");
ok('técnico não lista, não envia e não vê histórico', ['listar', 'aviso', 'historico', 'grupoSalvar', 'lembretes', 'avisoRetirar'].every(x => !m(t1, { modo: x }).ok));
ok('gestor não confirma', !m(sa, { modo: 'ciente', lote: 'lote0001a' }).ok);
r = m(t1, { modo: 'ciente', lote: 'lote0001a' }); ok('Estou ciente some da lista', r.ok && m(t1, { modo: 'meusAvisos' }).avisos.length === 0 && m(t2, { modo: 'meusAvisos' }).avisos.length === 1);
r = m(sa, { modo: 'historico' }); let l = r.lotes[0]; ok('histórico: 1 de 2 confirmou', r.lotes.length === 1 && l.canal === 'Curujito' && l.conf && l.pode && l.itens.filter(x => x.ciente).length === 1, r);
ok('outra equipe não vê; coordenador vê', m(sb, { modo: 'historico' }).lotes.length === 0 && m(co, { modo: 'historico' }).lotes.length === 1);
ok('só quem enviou retira', !m(sb, { modo: 'avisoRetirar', lote: 'lote0001a' }).ok);
r = m(sa, { modo: 'avisoRetirar', lote: 'lote0001a' }); ok('retirar tira da tela do técnico', r.ok && m(t2, { modo: 'meusAvisos' }).avisos.length === 0 && m(sa, { modo: 'historico' }).lotes[0].retirado === 1);

r = m(sa, { modo: 'aviso', canal: 'wa', lote: 'lote0002b', titulo: 'Pelo zap', itens: J([{ tec: 'TEC A1', txt: 'zap' }]) });
ok('confirmação do WhatsApp só abre pelo link e só conta como enviada depois de registrada', r.ok && m(t1, { modo: 'meusAvisos' }).avisos.length === 0 && m(t1, { modo: 'meusAvisos', lote: 'lote0002b' }).avisos.length === 1 && m(t2, { modo: 'meusAvisos', lote: 'lote0002b' }).avisos.length === 0 && m(sa, { modo: 'historico' }).lotes.length === 1);
m(sa, { modo: 'registrar', lote: J([{ id: 'lote0002b-0', tec: 'TEC A1', tit: 'Pelo zap', ms: Date.now() }]) }); m(t1, { modo: 'ciente', lote: 'lote0002b' });
l = m(sa, { modo: 'historico' }).lotes.find(x => x.lote === 'lote0002b'); ok('WhatsApp: confirmação ligada ao envio', l && l.canal === 'WhatsApp' && l.itens[0].ciente > 0, l);

// resultado até 1 h depois
const E = sheets['Mensagens_Envios'].v, i2 = E.findIndex(x => x[1] === 'env-lote0001a-1'); const base = new Date(); base.setMinutes(base.getMinutes() - 90);
const mesmoDia = base.getDate() === new Date().getDate();
E[i2][0] = base; E[i2][9] = 'Não'; const h = sheets['Encerramentos_Hoje'].v, p2 = n => String(n).padStart(2, '0'), dt = d => p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()), lin = (min, c) => ['TEC A2', 'ENCERRAMENTO', 'PENDÊNCIA', '0', dt(new Date(base.getTime() + min * 60000)), '', c];
h.push(lin(-10, '9001'), lin(20, '9002'), lin(59, '9003'), lin(75, '9004')); ctx.limparCache();
if (mesmoDia) { const x = m(sa, { modo: 'historico' }).lotes.find(y => y.lote === 'lote0001a').itens.find(y => y.nome === 'TEC A2'); ok('conta só o que encerrou na 1ª hora', x.enc === 2 && x.fim === 1 && x.play === 'nao', x); }
E[i2][0] = new Date(Date.now() - 600000); const ab = sheets['Base_Abertos'].v; ab.push(['2009', 'C9', 'PENDÊNCIA', 'Agendado', 'Não', 'TEC A2', 'Sim', 'Gestão de OS', 'X']); ctx.limparCache();
ctx.msgMedirPlay(ss); ok('mede quem entrou em play depois', E[i2][10] instanceof Date || Object.prototype.toString.call(E[i2][10]) === '[object Date]', E[i2]);

// aba de envios criada na 8.23 (7 colunas)
sheets['Mensagens_Envios'].v = [E[0].slice(0, 7), [new Date(), 'env-abc12-0', "'TEC A1", "'SUP A", "'Antiga", "'SUP A", 'supervisor']];
r = m(sa, { modo: 'historico' }); ok('envios da 8.23 aparecem no histórico', r.ok && r.lotes.length === 1 && r.lotes[0].tit === 'Antiga' && sheets['Mensagens_Envios'].v[0].length === 11, r);

r = m(sa, { modo: 'grupoSalvar', nome: 'Plantão', tecs: J(['TEC A1']) }); const g = r.grupos[0]; ok('grupo salvo', r.ok && g.nome === 'Plantão' && g.tecs[0] === 'TEC A1', r);
r = m(sa, { modo: 'grupoSalvar', id: g.id, nome: 'Plantão', tecs: J(['TEC A1', 'TEC A2']) }); ok('grupo atualizado; é só do dono', r.grupos.length === 1 && r.grupos[0].tecs.length === 2 && m(sb).grupos.length === 0 && !m(sb, { modo: 'grupoExcluir', id: g.id }).ok);
const L = { modo: 'lembreteSalvar', nome: 'Início', hora: '08:00', dias: '1,2,3', modelo: 'mod-inicial-9', alvo: 'g:' + g.id, canal: 'wa' };
r = m(sa, L); ok('lembrete salvo com a hora como texto', r.ok && r.lembretes[0].hora === '08:00' && r.lembretes[0].dias.join() === '1,2,3' && r.lembretes[0].ativo && m(sa, { modo: 'lembretes' }).lembretes.length === 1, r);
ok('lembrete confere os campos', [{ hora: '25:00' }, { dias: '' }, { modelo: 'x' }, { alvo: 'g:zz' }, { nome: '' }].every(x => !m(sa, Object.assign({}, L, x)).ok));
ok('excluir lembrete e grupo', m(sa, { modo: 'lembreteExcluir', id: r.lembretes[0].id }).lembretes.length === 0 && m(sa, { modo: 'grupoExcluir', id: g.id }).grupos.length === 0);
console.log(falhas ? 'V8.24 FALHOU' : 'V8.24 OK'); process.exitCode = falhas ? 1 : 0;
