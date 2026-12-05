/* ----- partida: com token salvo, valida com uma chamada leve (ping) antes de carregar ----- */
aplicarTema();
bnavAtualizar();
loginPreencher();
function iniciarTela() {
  if (store.get(K.view, '') === 'blk') { document.body.classList.add('v-blk'); carregarBacklog(); }
  else if (store.get(K.view, '') === 'rot' && state.cred && state.cred.papel && state.cred.papel !== 'tecnico') { document.body.classList.add('v-rot'); rtCarregar(); }
  else carregar();
}
if (state.cred) {
  resolverUrl().then(() => postar(qAuth(new URLSearchParams({ acao: 'ping' })), 12000)).then(j => {
    if (j && (j.sessao || j.login)) { sair(MSG_SESSAO); return; }
    iniciarTela();
  }).catch(() => iniciarTela());           // sem rede: abre com o último dado guardado
}
