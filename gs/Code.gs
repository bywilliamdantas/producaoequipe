/**
 * PONTO DE ENTRADA do Web App.
 *  - doPost: todas as ações (login, montar, detalhe, os, concluidosHoje, acessos, ping, sair, visões, senhas).
 *    O corpo é JSON (enviado como text/plain pelo front, para não gerar preflight no Apps Script) e leva o token de sessão.
 *  - doGet: só diagnóstico público, sem nenhum dado. Login e senha NUNCA viajam na URL.
 */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (String(p.acao || '') === 'diagnostico') return json({ ok: true, servico: 'Produção Parcial', versao: VERSAO, metodo: 'POST com token' });
  return json({ ok: false, error: 'Use POST. Este endereço não entrega dados por GET.' });
}

function doPost(e) {
  let p = {};
  try {
    try { p = JSON.parse((e && e.postData && e.postData.contents) || '{}') || {}; } catch (x) { return json({ ok: false, error: 'Pedido inválido.' }); }
    _SINC = null;
    return json(rotear(p));
  } catch (err) {
    try { registrarErro(String((p && p.acao) || ''), String(err && err.message || err), ''); } catch (x) {}
    return json({ ok: false, error: String(err && err.message || err) });
  }
}

function rotear(p) {
  const acao = String(p.acao || (p.pagina === 'backlog' ? 'backlog' : 'montar'));
  if (acao === 'login') return fazerLogin(p);
  if (acao === 'sair') return acaoSair(p);
  const a = autorizar(p, acao);
  if (a.erro) return a.erro;
  switch (acao) {
    case 'ping': return { ok: true, ms: Date.now() };
    case 'montar': return montar(p, a);
    case 'backlog': return montarBacklog(p, a);
    case 'detalhe': return acaoDetalhe(p, a);
    case 'os': return acaoOS(p, a);
    case 'concluidosHoje': return acaoConcluidosHoje(p, a);
    case 'acessos': return acaoAcessos(p, a);
    case 'trocarSenha': return acaoTrocarSenha(a, p);
    case 'redefinirSenha': return acaoRedefinirSenha(a, p);
    case 'visoesListar': return visoesListar(a);
    case 'visoesSalvar': return visoesSalvar(a, p);
    case 'visoesExcluir': return visoesExcluir(a, p);
    case 'tendencia': return acaoTendencia(p, a);
    case 'comentario': return acaoComentario(p, a);
    case 'sessoes': return acaoSessoes(p, a);
    case 'auditoria': return acaoAuditoria(p, a);
    case 'roteirizador': return acaoRoteirizador(p, a);
    case 'rotRegioes': return acaoRotRegioes(p, a);
    case 'rotAgendar': return acaoRotAgendar(p, a);
    case 'rotDesfazer': return acaoRotDesfazer(p, a);
    case 'escalaCal': return acaoEscalaCal(p, a);           // 5.9: tela Escala (gestores)
    case 'rastrear': return acaoRastrear(p, a);             // 6.1: buscar protocolo / técnico e dia
    case 'tiposOS': return acaoTiposOS(p, a);               // 6.1: mapa dos tipos de OS (gestores)
    default: return { ok: false, error: 'Ação desconhecida.' };
  }
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
