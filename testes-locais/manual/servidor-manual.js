// Backend simulado COM DADOS FICTÍCIOS RICOS, só para tirar as capturas do manual. Porta 8788.
const http = require('http'), path = require('path');
const { ambiente } = require(path.join(__dirname, '..', 'run.js'));
const { post, sheets, ss } = ambiente();
const Sheet = sheets['Config'].constructor;
const set = (n, rows) => { sheets[n] = new Sheet(n, rows); };
const pad = n => String(n).padStart(2, '0');
const dbr = d => pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
const dts = (d, h, m) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(h) + ':' + pad(m) + ':00';
const hoje = new Date(); const menos = n => new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - n);
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;

set('Coordenador', [['Coordenador', 'CEO', 'Login', 'Senha', 'Ativo'], ['MARINA DUARTE', 'CEO', 'coord', 'Coord1234', '']]);
set('Supervisor', [['Supervisor', 'Coordenador', 'Login', 'Senha', 'Ativo'], ['RAFAEL MOURA', 'MARINA DUARTE', 'supa', 'SupA1234', ''], ['HELENA PRADO', 'MARINA DUARTE', 'supb', 'SupB1234', '']]);
set('Controlador', [['Controlador', 'Supervisor', 'Login', 'Senha', 'Ativo'], ['LUCAS VIANA', 'RAFAEL MOURA', 'ctla', 'CtlA1234', '']]);
const T = [['Misto', 'CARLOS SOUZA', 'RAFAEL MOURA', 'ta1', 'Tec1A1234', 6, 3], ['Instalador', 'BRUNO CASTRO', 'RAFAEL MOURA', 'ta2', 'Tec2A1234', 5, 4], ['Misto', 'FELIPE ROCHA', 'RAFAEL MOURA', 'ta3', 'Tec3A1234', 3, 2],
  ['Instalador', 'DIEGO ALVES', 'RAFAEL MOURA', 'ta4', 'Tec4A1234', 1, 1], ['Misto', 'MARCOS LIMA', 'RAFAEL MOURA', 'ta5', 'Tec5A1234', 4, 3],
  ['Misto', 'TIAGO NUNES', 'HELENA PRADO', 'tb1', 'Tec1B1234', 2, 2], ['Instalador', 'PAULA RAMOS', 'HELENA PRADO', 'tb2', 'Tec2B1234', 5, 4], ['Misto', 'ANDRE LOPES', 'HELENA PRADO', 'tb3', 'Tec3B1234', 1, 1], ['Instalador', 'JULIO MENDES', 'HELENA PRADO', 'tb4', 'Tec4B1234', 3, 3]];
set('Técnicos', [['Tipo', 'Técnico', 'Supervisor', 'Login', 'Senha', 'Contato', 'Ativo']].concat(T.map((t, i) => [t[0], t[1], t[2], t[3], t[4], '859' + (91000000 + i * 1111), ''])));
const cab = ['Atendente', 'Status', 'Tipo Solicitação', 'Reabertura', 'DT conclusão', 'Em atraso', 'Código', 'Cliente', 'Cidade', 'Bairro'];
const CLI = ['Ana Beatriz', 'João Pedro', 'Maria Clara', 'Rui Barbosa', 'Sônia Reis', 'Paulo Tavares', 'Lívia Matos', 'Otávio Freitas'], CID = ['Fortaleza', 'Caucaia', 'Maracanaú'], BAI = ['Centro', 'Messejana', 'Jangurussu', 'Parangaba'];
const TIPOS = ['INSTALAÇÃO FIBRA', 'PENDÊNCIA', 'JEBNET PENDÊNCIA', 'DNET INSTALAÇÃO FIBRA', 'GIGANET PENDÊNCIA'];
let cod = 5000; const hojeRows = [cab], baseRows = [cab];
T.forEach(t => {
  for (let i = 0; i < t[5]; i++) hojeRows.push([t[1], 'ENCERRAMENTO', i < t[6] ? TIPOS[i % 2 ? 0 : 3] : TIPOS[(i % 3) + 1 > 4 ? 1 : (i % 3) + 1], '0', dbr(hoje), '', String(cod++), CLI[(cod) % 8], CID[cod % 3], BAI[cod % 4]]);
  for (let d = 1; d <= 34; d++) { const dt = menos(d), w = dt.getDay(); if (w === 0) continue; const n = Math.round((w === 6 ? 1 : 3.4) * (0.4 + rnd() * 1.4) * (t[0] === 'Instalador' ? 1.1 : 1)); for (let i = 0; i < n; i++) baseRows.push([t[1], 'ENCERRAMENTO', TIPOS[(i + d) % 3 ? 1 : 0], rnd() < 0.05 ? '1' : '0', dbr(dt), '', String(cod++), CLI[cod % 8], CID[cod % 3], BAI[cod % 4]]); }
});
hojeRows.push(['BRUNO CASTRO', 'ENCERRAMENTO', 'PENDÊNCIA', '1', dbr(hoje), '', String(cod++), 'Rui Barbosa', 'Fortaleza', 'Centro']);
set('Encerramentos', baseRows); set('Encerramentos_Hoje', hojeRows);
const ab = ['protocolo_novo', 'nome_cliente', 'numero_1', 'numero_2', 'cidade', 'bairro', 'rua', 'numero_casa', 'latitude', 'longitude', 'tipo_solicitacao', 'status_solicitacao', 'data_abertura', 'data_prazo', 'em_atraso', 'responsavel', 'em_play', 'cat_1', 'atendente_origem', 'descricao_abertura', 'protocolo_os_original', 'equipe_solicitacao'];
const O = [
  ['PENDÊNCIA', 'Agendado', 'CARLOS SOUZA', 'Sim', 3, 'Sim'], ['INSTALAÇÃO FIBRA', 'Agendado', 'BRUNO CASTRO', 'Sim', 0, 'Não'], ['JEBNET PENDÊNCIA', 'Remarcação', 'FELIPE ROCHA', 'Não', 5, 'Sim'], ['PENDÊNCIA', 'Agendado', 'MARCOS LIMA', 'Sim', 1, 'Não'],
  ['DNET RETRABALHO', 'Tratamento Infra', 'DIEGO ALVES', 'Não', 8, 'Sim'], ['GIGANET INSTALAÇÃO FIBRA', 'Agendado', 'PAULA RAMOS', 'Sim', 2, 'Não'], ['EMX TROCA DE ROTEADOR', 'Agendado', 'TIAGO NUNES', 'Não', 1, 'Não'], ['PENDÊNCIA', 'Aguardando cliente', 'ANDRE LOPES', 'Não', 6, 'Sim'],
  ['REPETIDOR', 'Agendado', 'JULIO MENDES', 'Sim', 0, 'Não'], ['PENDÊNCIA', 'Agendado', '', 'Não', 4, 'Sim'], ['INSTALAÇÃO FIBRA', 'Remarcação', '', 'Não', 7, 'Sim'], ['JEBNET INSTALAÇÃO FIBRA', 'Agendado', 'CARLOS SOUZA', 'Não', 0, 'Não'],
  ['REATIVAÇÃO', 'Agendado', 'PAULA RAMOS', 'Sim', 1, 'Não'], ['DNET PENDÊNCIA', 'Agendado', 'BRUNO CASTRO', 'Não', 2, 'Não'], ['PENDÊNCIA', 'Tratamento Infra', 'ANDRE LOPES', 'Sim', 9, 'Não'], ['GIGANET PENDÊNCIA', 'Agendado', '', 'Não', 3, 'Não']];
const aberto = [ab]; const PROTS = [];
O.forEach((o, i) => { const p = String(20260000 + 1100 + i * 37); PROTS.push(p); const idade = o[4] + 1, prazo = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - o[4] + 1, 17, 0);
  aberto.push([p, CLI[i % 8] + ' ' + ['Silva', 'Lima', 'Costa', 'Rocha'][i % 4], '85 9' + (8800 + i) + '-1' + (100 + i), '', CID[i % 3], BAI[i % 4], 'Rua das Palmeiras', String(100 + i * 7), '-3.7' + (10 + i), '-38.5' + (20 + i), o[0], o[1], dts(menos(idade), 9, 30), dts(prazo, 17, 0), o[3], o[2], o[5], '', 'Atendente ' + (i % 3 + 1), 'Cliente sem sinal desde ontem; já reiniciou o equipamento. Confirmar disponibilidade no local.', i % 5 === 0 ? String(20250000 + i) : '', 'Gestão de OS']); });
set('Base_Abertos', aberto);
set('Prioridades', [['SOLICITANTE', 'SETOR', 'JUSTIFICATIVA', 'RELATO', 'DT REQUIS.', 'PROTOCOLO'],
  ['Carla (Comercial)', 'Comercial', 'Cliente corporativo', 'Cliente ligou 3 vezes e ameaça cancelar.', dts(menos(1), 10, 5), PROTS[0]],
  ['Pedro (Ouvidoria)', 'Ouvidoria', 'Reclamação formal', 'Reclamação registrada no órgão de defesa do consumidor.', dts(menos(0), 8, 40), PROTS[3]],
  ['Carla (Comercial)', 'Comercial', 'Cliente VIP', 'Cliente solicitou prioridade.', dts(menos(2), 15, 10), PROTS[9]]]);
set('Config', [['Item', 'Valor'], ['Alerta meta limite (%)', 80], ['Alerta meta horario minimo', '11:00']]);
// sessões abertas (para a tela Sessões e o "online agora"), comentários e auditoria de exemplo
['ta1:Tec1A1234', 'ta2:Tec2A1234', 'tb1:Tec1B1234', 'tb2:Tec2B1234', 'ctla:CtlA1234'].forEach(x => { const [l, s] = x.split(':'); post({ acao: 'login', login: l, senha: s }); });
const tkS = post({ acao: 'login', login: 'supa', senha: 'SupA1234' }).token;
post({ acao: 'comentario', token: tkS, os: PROTS[14], texto: 'Cliente ausente na primeira visita; reagendar para amanhã cedo.' });
post({ acao: 'comentario', token: tkS, os: PROTS[14], tipo: 'reatribuir', texto: 'Técnico está sem carro hoje, pedir troca.' });
const iso = n => new Date(Date.now() - n * 3600e3).toISOString();
set('Auditoria', [['Data/hora', 'Quem', 'Papel', 'Ação', 'Alvo', 'Papel do alvo'], [iso(26), 'RAFAEL MOURA', 'supervisor', 'Redefiniu senha', 'CARLOS SOUZA', 'tecnico'], [iso(5), 'MARINA DUARTE', 'coordenador', 'Redefiniu senha', 'LUCAS VIANA', 'controlador'], [iso(2), 'HELENA PRADO', 'supervisor', 'Encerrou sessões', 'TIAGO NUNES', '']]);
http.createServer((req, res) => {
  let b = ''; req.on('data', d => b += d); req.on('end', () => {
    let out; try { out = post(JSON.parse(b || '{}')); } catch (e) { out = { ok: false, error: String(e) }; }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify(out));
  });
}).listen(8788, () => console.log('backend do manual na 8788'));
