/* ============================================================
 * AUTENTICAÇÃO, SESSÃO (token), SENHAS COM HASH, LIMITE DE TENTATIVAS E ESCOPO DE EQUIPE
 * ------------------------------------------------------------
 * - O login (POST acao=login) devolve um token aleatório. Só o HASH do token fica guardado (PropertiesService),
 *   com papel, login e validade. Todas as outras ações exigem o token (SESSAO_EXPIRADA se inválido/vencido).
 * - Senhas: SHA-256 com sal por usuário e várias iterações (colunas SenhaHash e Sal). Ver migrarSenhas().
 * - 5 falhas por login => bloqueio de 15 min (CacheService). O Apps Script não expõe o IP, então não há limite por origem.
 * ============================================================ */

const ERRO_LOGIN = 'Login ou senha inválidos.';
const ERRO_LOGIN_LIMITE = 'Login ou senha inválidos. Tente novamente em alguns minutos.';
const MSG_SESSAO = 'Sua sessão expirou. Entre novamente.';
const SESSAO_H = 12;              // validade normal do token (horas)
const SESSAO_LONGA_H = 24 * 30;   // validade com "Manter conectado" (30 dias)
const HASH_ITER = 1000;           // iterações do hash (rode benchmarkHash() para medir; aumente se a execução for rápida)
const TENT_MAX = 5;               // falhas seguidas permitidas por login
const TENT_BLOQ_S = 15 * 60;      // bloqueio (segundos)
const SENHA_MIN = 8;              // tamanho mínimo de uma senha nova
// função (e não constante): o Apps Script carrega os arquivos em ordem e Config.gs pode vir depois deste
const gruposUsr = () => [['coordenador', ABA_COORD], ['supervisor', ABA_SUP], ['controlador', ABA_CONTR], ['tecnico', ABA_TEC]];

function ehAtivo(v) { return nomeKey(v) !== 'NAO'; }   // vazio = ativo; NÃO / NAO = inativo

/* ---------- leitura dos usuários ---------- */
/**
 * Lê uma aba de usuários. Colunas: 1ª = nome, 2ª = vínculo (supervisor / coordenador / CEO);
 * Login, Senha, Ativo, SenhaHash, Sal e TrocarSenha são localizados pelo cabeçalho.
 */
function lerUsuarios(ss, aba) { return viaCache('usr:' + aba, CACHE_TTL_CFG, null, () => lerUsuariosRaw(ss, aba)); }
function lerUsuariosRaw(ss, aba) {
  const sh = ss.getSheetByName(aba);
  if (!sh || sh.getLastRow() < 2) return [];
  const v = sh.getDataRange().getValues();
  const cab = v[0].map(chaveH);
  const ix = (nomes, fb) => { for (let i = 0; i < nomes.length; i++) { const k = cab.indexOf(nomes[i]); if (k >= 0) return k; } return fb; };
  const dica = aba === ABA_TEC ? [['tecnico', 'tecnicos', 'nome'], ['supervisor']]
             : aba === ABA_SUP ? [['supervisor', 'nome'], ['coordenador']]
             : aba === ABA_CONTR ? [['controlador', 'nome'], ['supervisor']]
             : [['coordenador', 'nome'], ['ceo']];
  const iNom = ix(dica[0], 0), iRef = ix(dica[1], 1);
  const iLog = ix(['login', 'usuario'], 2), iSen = ix(['senha'], 3), iAti = ix(['ativo', 'ativa'], 4);
  const iTip = ix(['tipo'], -1), iHash = ix(['senhahash', 'senha hash'], -1), iSal = ix(['sal'], -1), iTr = ix(['trocarsenha', 'trocar senha'], -1);
  const iCon = ix(['contato'], -1);     // aba Técnicos, coluna F (Contato): usada pelo botão Encaminhar (WhatsApp)
  const out = [];
  v.slice(1).forEach(r => {
    const nome = corrigeTexto(r[iNom]).trim();
    if (!nome) return;
    out.push({
      nome: nome,
      ref: corrigeTexto(r[iRef]).trim(),
      tipo: iTip >= 0 ? corrigeTexto(r[iTip]).trim() : '',
      login: String(r[iLog] == null ? '' : r[iLog]).trim(),
      senha: String(r[iSen] == null ? '' : r[iSen]).trim(),
      hash: iHash >= 0 ? String(r[iHash] == null ? '' : r[iHash]).trim() : '',
      sal: iSal >= 0 ? String(r[iSal] == null ? '' : r[iSal]).trim() : '',
      trocar: iTr >= 0 && nomeKey(r[iTr]) === 'SIM',
      ativo: ehAtivo(r[iAti]),
      contato: iCon >= 0 ? digitosOS(r[iCon]) : ''
    });
  });
  return out;
}
function temSenha(u) { return !!(u.hash || u.senha); }

// Supervisores para o filtro: aba Supervisor (ativos) + supervisores citados na aba Técnicos que não estejam lá
function listaSupervisores(ss) {
  const vistos = {}, lista = [];
  const add = n => { const k = nomeKey(n); if (k && !vistos[k]) { vistos[k] = 1; lista.push(String(n).trim()); } };
  lerUsuarios(ss, ABA_SUP).forEach(u => { if (u.ativo) add(u.nome); });
  lerUsuarios(ss, ABA_TEC).forEach(u => { if (u.ativo) add(u.ref); });
  return lista.sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/* ---------- hash de senha ---------- */
function bytesHex(b) { return b.map(x => ('0' + (x < 0 ? x + 256 : x).toString(16)).slice(-2)).join(''); }
function sha256Hex(s) { return bytesHex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)); }
/**
 * LIMITAÇÃO: o Apps Script não tem bcrypt/scrypt/PBKDF2. Usamos SHA-256 iterado com sal único por usuário (hash esticado).
 * É bem melhor que texto puro, mas não tão forte quanto um KDF dedicado: por isso o limite de tentativas e as senhas mínimas de 8 caracteres.
 * Formato guardado em SenhaHash: "<iterações>$<hex>"; o sal fica na coluna Sal.
 */
function hashSenha(senha, sal, iter) {
  let h = sha256Hex(sal + ':' + senha);
  for (let i = 1; i < iter; i++) h = sha256Hex(h + sal + senha);
  return iter + '$' + h;
}
function novoSal() { return sha256Hex(Utilities.getUuid() + Math.random() + Date.now()).slice(0, 32); }
// comparação em tempo constante (percorre sempre o maior tamanho)
function igualConst(a, b) {
  a = String(a); b = String(b);
  let d = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
function conferirSenha(u, senha) {
  if (u.hash && u.sal) {
    const it = Number(String(u.hash).split('$')[0]) || HASH_ITER;
    return igualConst(hashSenha(senha, u.sal, it), u.hash);
  }
  if (u.senha) return igualConst(u.senha, senha);      // transição: conta ainda não migrada
  return false;
}
function senhaForte(s) {
  s = String(s == null ? '' : s);
  if (s.length < SENHA_MIN) return 'A senha precisa ter pelo menos ' + SENHA_MIN + ' caracteres.';
  if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) return 'Use letras e números na senha.';
  return '';
}
function senhaTemporaria() {
  const al = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const h = sha256Hex(Utilities.getUuid() + Math.random() + Date.now()) + sha256Hex(Utilities.getUuid());
  let s = '';
  for (let i = 0; i < 10; i++) s += al.charAt(parseInt(h.substr(i * 2, 2), 16) % al.length);
  return s + '7';       // garante ao menos um número
}
/** Rode no editor para medir o custo do hash (tempo de 1 login). */
function benchmarkHash() {
  const t = Date.now(); hashSenha('teste1234', 'sal', HASH_ITER);
  Logger.log('Hash com ' + HASH_ITER + ' iterações levou ' + (Date.now() - t) + ' ms.');
}

/* ---------- limite de tentativas ---------- */
const limKey = l => 'lg:f:' + sha256Hex(String(l)).slice(0, 24);
function loginBloqueado(l) { try { return Number(CacheService.getScriptCache().get(limKey(l)) || 0) >= TENT_MAX; } catch (e) { return false; } }
function registrarFalha(l) {
  try { const c = CacheService.getScriptCache(), k = limKey(l); c.put(k, String(Number(c.get(k) || 0) + 1), TENT_BLOQ_S); } catch (e) {}
}
function zerarFalhas(l) { try { CacheService.getScriptCache().remove(limKey(l)); } catch (e) {} }

/* ---------- usuário ---------- */
function montarUsr(papel, u) {
  return {
    papel: papel, nome: u.nome, login: u.login, trocar: !!u.trocar,
    supervisor: papel === 'tecnico' || papel === 'controlador' ? u.ref : papel === 'supervisor' ? u.nome : '',
    coordenador: papel === 'supervisor' ? u.ref : papel === 'coordenador' ? u.nome : ''
  };
}
function usuarioPublico(u) { return { papel: u.papel, nome: u.nome, supervisor: u.supervisor, coordenador: u.coordenador, trocar: !!u.trocar }; }
function acharUsuario(ss, login) {          // { papel, u } ou null (só ativos com a senha preenchida)
  const l = chave(login);
  if (!l) return null;
  for (let g = 0; g < gruposUsr().length; g++) {
    const lista = lerUsuarios(ss, gruposUsr()[g][1]);
    for (let i = 0; i < lista.length; i++) if (lista[i].ativo && lista[i].login && chave(lista[i].login) === l) return { papel: gruposUsr()[g][0], u: lista[i], aba: gruposUsr()[g][1] };
  }
  return null;
}
/** Confere login + senha. Devolve o usuário (montarUsr) ou null. */
function autenticar(ss, login, senha) {
  const s = String(senha == null ? '' : senha);
  const a = acharUsuario(ss, login);
  if (!a || !s) { hashSenha(s, 'x', 50); return null; }       // gasta tempo parecido, para não revelar se o login existe
  return temSenha(a.u) && conferirSenha(a.u, s) ? montarUsr(a.papel, a.u) : null;
}
function negaLogin(msg) { return { ok: false, login: true, error: msg || ERRO_LOGIN }; }
function negaSessao() { return { ok: false, sessao: true, codigo: 'SESSAO_EXPIRADA', error: MSG_SESSAO }; }

/* ---------- sessão por token ---------- */
const hTok = t => sha256Hex(String(t));
function novoToken() { return sha256Hex(Utilities.getUuid() + Utilities.getUuid() + Math.random() + Date.now()) .slice(0, 32) + sha256Hex(Utilities.getUuid() + Math.random()).slice(0, 32); }
function criarSessao(usr, longa) {
  const token = novoToken(), h = hTok(token), horas = longa ? SESSAO_LONGA_H : SESSAO_H;
  const rec = { l: chave(usr.login), g: usr.papel, e: Date.now() + horas * 3600e3 };
  PropertiesService.getScriptProperties().setProperty('ses:' + h, JSON.stringify(rec));
  try { CacheService.getScriptCache().put('ses:' + h, JSON.stringify(rec), Math.min(21600, horas * 3600)); } catch (e) {}
  limparSessoesVencidas();
  return { token: token, expira: rec.e };
}
function sessaoDe(token) {
  if (!/^[0-9a-f]{64}$/.test(String(token || ''))) return null;
  const h = hTok(token);
  let s = null;
  try { s = CacheService.getScriptCache().get('ses:' + h); } catch (e) {}
  if (!s) { s = PropertiesService.getScriptProperties().getProperty('ses:' + h); }
  if (!s) return null;
  let rec = null; try { rec = JSON.parse(s); } catch (e) { return null; }
  return rec && rec.e > Date.now() ? rec : null;
}
function usuarioDaSessao(ss, token) {       // revalida na planilha: pessoa inativa ou removida perde a sessão na hora
  const rec = sessaoDe(token);
  if (!rec) return null;
  const a = acharUsuario(ss, rec.l);
  return a && a.papel === rec.g ? montarUsr(a.papel, a.u) : null;
}
function encerrarSessao(token) {
  if (!/^[0-9a-f]{64}$/.test(String(token || ''))) return;
  const h = hTok(token);
  try { PropertiesService.getScriptProperties().deleteProperty('ses:' + h); CacheService.getScriptCache().remove('ses:' + h); } catch (e) {}
}
function revogarSessoesDe(loginKey, manterToken) {
  const sp = PropertiesService.getScriptProperties(), props = sp.getProperties(), mantem = manterToken ? hTok(manterToken) : '';
  Object.keys(props).forEach(k => {
    if (k.indexOf('ses:') !== 0 || k === 'ses:' + mantem) return;
    try { if (JSON.parse(props[k]).l === loginKey) { sp.deleteProperty(k); CacheService.getScriptCache().remove(k); } } catch (e) {}
  });
}
function limparSessoesVencidas() {
  try {
    const sp = PropertiesService.getScriptProperties(), props = sp.getProperties(), agora = Date.now();
    Object.keys(props).forEach(k => { if (k.indexOf('ses:') === 0) { try { if (JSON.parse(props[k]).e <= agora) sp.deleteProperty(k); } catch (e) { sp.deleteProperty(k); } } });
  } catch (e) {}
}

/* ---------- login / sair ---------- */
function fazerLogin(p) {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), l = chave(p.login);
  if (!l || !p.senha) return negaLogin();
  if (loginBloqueado(l)) return negaLogin(ERRO_LOGIN_LIMITE);
  const usr = autenticar(ss, p.login, p.senha);
  if (!usr) { registrarFalha(l); return negaLogin(); }
  zerarFalhas(l);
  const s = criarSessao(usr, !!p.manter);
  registrarAcesso(l, true);
  return { ok: true, usuario: usuarioPublico(usr), token: s.token, expira: s.expira, trocar: !!usr.trocar };
}
function acaoSair(p) {
  const rec = sessaoDe(p.token);
  if (rec) marcarSaida(rec.l);
  encerrarSessao(p.token);
  return { ok: true };
}

/* ---------- autorização de cada chamada ---------- */
const ACOES_LIVRES_TROCA = { sair: 1, ping: 1, trocarSenha: 1 };   // permitidas enquanto a troca de senha for obrigatória
function autorizar(p, acao) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const usr = usuarioDaSessao(ss, p.token);
  if (!usr) return { erro: negaSessao() };
  if (usr.trocar && !ACOES_LIVRES_TROCA[acao || '']) return { erro: { ok: false, trocar: true, codigo: 'TROCAR_SENHA', error: 'Defina uma nova senha para continuar.' } };
  const cfg = lerConfig(ss);
  if (cfg.codigo && String(p.codigo || '').trim() !== cfg.codigo) {
    return { erro: { ok: false, auth: true, error: p.codigo ? 'Código incorreto.' : 'Informe o código de acesso.' } };
  }
  registrarAcesso(chave(usr.login), false);
  return { ss: ss, usr: usr, cfg: cfg, token: p.token };
}

/* ---------- gravar senha na planilha ---------- */
function colunaOuCria(sh, nome, cab) {
  let i = cab.indexOf(chaveH(nome));
  if (i >= 0) return i;
  const n = sh.getLastColumn() + 1;
  sh.getRange(1, n).setValue(nome);
  cab.push(chaveH(nome));
  return n - 1;
}
/** Grava hash+sal (e a marca TrocarSenha) na linha do login. Devolve true se gravou. limparTexto = apaga a coluna Senha. */
function gravarSenha(ss, aba, loginKey, senhaNova, trocar, limparTexto) {
  const sh = ss.getSheetByName(aba);
  if (!sh) return false;
  const v = sh.getDataRange().getValues(), cab = v[0].map(chaveH);
  const iLog = Math.max(cab.indexOf('login'), cab.indexOf('usuario'));
  if (iLog < 0) return false;
  let linha = -1;
  for (let i = 1; i < v.length; i++) if (chave(v[i][iLog]) === loginKey) { linha = i + 1; break; }
  if (linha < 0) return false;
  const iH = colunaOuCria(sh, 'SenhaHash', cab), iS = colunaOuCria(sh, 'Sal', cab), iT = colunaOuCria(sh, 'TrocarSenha', cab);
  const sal = novoSal();
  sh.getRange(linha, iH + 1).setValue(hashSenha(senhaNova, sal, HASH_ITER));
  sh.getRange(linha, iS + 1).setValue(sal);
  sh.getRange(linha, iT + 1).setValue(trocar ? 'Sim' : '');
  if (limparTexto) { const iSen = cab.indexOf('senha'); if (iSen >= 0) sh.getRange(linha, iSen + 1).setValue(''); }
  limparCache();
  return true;
}
/** Administrador: define a senha de um login (rode no editor). Ex.: definirSenha('fulano', 'NovaSenha123', true) */
function definirSenha(login, novaSenha, trocarNoPrimeiroAcesso) {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), a = acharUsuario(ss, login);
  if (!a) throw new Error('Login não encontrado (ou inativo).');
  const erro = senhaForte(novaSenha); if (erro) throw new Error(erro);
  if (!gravarSenha(ss, a.aba, chave(login), String(novaSenha), !!trocarNoPrimeiroAcesso, true)) throw new Error('Não consegui gravar a senha.');
  revogarSessoesDe(chave(login)); zerarFalhas(chave(login));
  Logger.log('Senha de ' + a.u.nome + ' definida' + (trocarNoPrimeiroAcesso ? ' (troca obrigatória no próximo acesso).' : '.'));
}
/**
 * MIGRAÇÃO (rode uma vez no editor; pode rodar de novo sem problema): para cada conta com Senha em texto e sem hash,
 * grava SenhaHash + Sal, CONFERE se o hash valida a senha e só então limpa a coluna Senha. Registra no Logger quantas migrou.
 */
function migrarSenhas() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let migradas = 0, jaFeitas = 0, falhas = 0;
  gruposUsr().forEach(g => {
    limparCache();
    lerUsuariosRaw(ss, g[1]).forEach(u => {
      if (!u.login) return;
      if (u.hash && u.sal) { jaFeitas++; return; }
      if (!u.senha) return;
      const k = chave(u.login), texto = u.senha;
      if (!gravarSenha(ss, g[1], k, texto, false, false)) { falhas++; return; }
      const x = lerUsuariosRaw(ss, g[1]).find(z => chave(z.login) === k);
      if (x && x.hash && x.sal && igualConst(hashSenha(texto, x.sal, Number(x.hash.split('$')[0]) || HASH_ITER), x.hash)) {
        gravarSenha(ss, g[1], k, texto, false, true) ;          // regrava (novo sal) já limpando a senha em texto
        migradas++;
      } else falhas++;
    });
  });
  limparCache();
  Logger.log('migrarSenhas: ' + migradas + ' conta(s) migrada(s), ' + jaFeitas + ' já estavam com hash, ' + falhas + ' falha(s).');
}

/* ---------- trocar senha (própria) e redefinir (supervisor / coordenador) ---------- */
function acaoTrocarSenha(a, p) {
  const l = chave(a.usr.login);
  if (loginBloqueado(l)) return { ok: false, error: ERRO_LOGIN_LIMITE };
  const atual = String(p.senhaAtual || ''), nova = String(p.senhaNova || '');
  const u = autenticar(a.ss, a.usr.login, atual);
  if (!u) { registrarFalha(l); return { ok: false, error: 'A senha atual não confere.' }; }
  zerarFalhas(l);
  const erro = senhaForte(nova); if (erro) return { ok: false, error: erro };
  if (nova === atual) return { ok: false, error: 'A nova senha precisa ser diferente da atual.' };
  const ac = acharUsuario(a.ss, a.usr.login);
  if (!ac || !gravarSenha(a.ss, ac.aba, l, nova, false, true)) return { ok: false, error: 'Não foi possível gravar a nova senha.' };
  revogarSessoesDe(l, a.token);
  return { ok: true };
}
function pessoaNoEscopo(usr, papelAlvo, u) {
  if (usr.papel === 'coordenador') return papelAlvo !== 'coordenador';
  if (usr.papel === 'supervisor') return (papelAlvo === 'tecnico' || papelAlvo === 'controlador') && nomeKey(u.ref) === nomeKey(usr.nome);
  return false;
}
function auditar(ss, quem, acao, alvo) {
  try {
    let sh = ss.getSheetByName(ABA_AUDIT);
    if (!sh) { sh = ss.insertSheet(ABA_AUDIT); sh.appendRow(['Data/hora', 'Quem', 'Papel', 'Ação', 'Alvo', 'Papel do alvo']); }
    sh.appendRow([new Date(), quem.nome, quem.papel, acao, alvo.nome, alvo.papel]);
  } catch (e) {}
}
function acaoRedefinirSenha(a, p) {
  if (a.usr.papel !== 'supervisor' && a.usr.papel !== 'coordenador') return { ok: false, error: 'Sem permissão.' };
  const papelAlvo = String(p.alvoPapel || ''), k = nomeKey(p.alvoNome);
  const g = gruposUsr().find(x => x[0] === papelAlvo);
  const u = g && k ? lerUsuarios(a.ss, g[1]).find(x => nomeKey(x.nome) === k && x.ativo) : null;
  if (!u || !u.login || !pessoaNoEscopo(a.usr, papelAlvo, u)) return { ok: false, error: 'Pessoa fora do seu alcance.' };
  const temp = senhaTemporaria();
  if (!gravarSenha(a.ss, g[1], chave(u.login), temp, true, true)) return { ok: false, error: 'Não foi possível redefinir.' };
  revogarSessoesDe(chave(u.login)); zerarFalhas(chave(u.login));
  auditar(a.ss, a.usr, 'Redefiniu senha', { nome: u.nome, papel: papelAlvo });      // nunca grava a senha
  return { ok: true, nome: u.nome, senhaTemporaria: temp };
}

/* ---------- ESCOPO DE EQUIPE (aplicado no servidor) ---------- */
/**
 * Quais equipes (supervisores) o perfil pode ver na PRODUÇÃO. Nunca confia no parâmetro:
 *   tecnico -> só ele mesmo · supervisor e controlador -> só a própria equipe · coordenador -> as pedidas (vazio = todas).
 * Devolve { set: {nomeKey:1} | null (todas), fixo: bool }.
 */
function escopoEquipes(usr, pedidas, ss) {
  if (usr.papel === 'coordenador') {
    const validas = {}; listaSupervisores(ss).forEach(n => { validas[nomeKey(n)] = 1; });
    const ped = String(pedidas || '').split('|').map(nomeKey).filter(Boolean).filter(k => validas[k]);
    return ped.length ? { set: ped.reduce((o, k) => { o[k] = 1; return o; }, {}), fixo: false }
                      : String(pedidas || '').trim() ? { set: {}, fixo: false } : { set: null, fixo: false };
  }
  const o = {}; if (usr.supervisor) o[nomeKey(usr.supervisor)] = 1;
  return { set: o, fixo: true };
}
