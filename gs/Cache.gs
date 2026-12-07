/* ---------- cache (CacheService) ----------
 * Guarda só os DADOS BRUTOS lidos das abas (nunca a resposta final de um usuário), então um perfil jamais vê dado de outro.
 * A chave leva o carimbo da aba Sincronismo: quando a planilha sincroniza, o carimbo muda e o cache antigo deixa de valer sozinho.
 * Qualquer erro de cache é ignorado: a leitura cai direto na planilha (o cache nunca derruba a resposta).
 */
let CACHE_LOG = null;   // nas funções de teste vira uma lista para registrar "cache" ou "planilha"
let _SINC = null;       // memória da leitura do Sincronismo durante uma requisição
function sincMemo(ss) { return _SINC || (_SINC = lerSinc(ss)); }

function cacheVer() {
  try {
    const c = CacheService.getScriptCache();
    let v = c.get('dp:ver');
    if (!v) { v = String(Date.now()); c.put('dp:ver', v, 21600); }
    return v;
  } catch (e) { return '0'; }
}
function cacheLer(chave) {
  const c = CacheService.getScriptCache();
  const v = c.get(chave);
  if (!v) return undefined;
  if (v.charAt(0) === 'I') return JSON.parse(v.slice(1));
  const n = Number(v.slice(1));
  if (!(n > 0)) return undefined;
  const ks = []; for (let i = 0; i < n; i++) ks.push(chave + ':' + i);
  const got = c.getAll(ks);
  let s = '';
  for (let i = 0; i < n; i++) { const parte = got[ks[i]]; if (parte == null) return undefined; s += parte; }
  return JSON.parse(s);
}
function cacheGravar(chave, obj, ttl) {
  const c = CacheService.getScriptCache();
  const s = JSON.stringify(obj);
  if (s.length <= CACHE_PARTE) { c.put(chave, 'I' + s, ttl); return; }
  const n = Math.ceil(s.length / CACHE_PARTE);
  if (n > CACHE_MAX_PARTES) return;                     // grande demais: não guarda
  const tudo = {};
  for (let i = 0; i < n; i++) tudo[chave + ':' + i] = s.slice(i * CACHE_PARTE, (i + 1) * CACHE_PARTE);
  c.putAll(tudo, ttl);
  c.put(chave, 'P' + n, ttl);                           // o índice é gravado por último
}
function viaCache(nome, ttl, carimbo, fn, revive) {
  const chave = 'dp1:' + cacheVer() + ':' + nome + ':' + (carimbo == null ? 'x' : carimbo);
  try {
    const v = cacheLer(chave);
    if (v !== undefined) { if (CACHE_LOG) CACHE_LOG.push(nome + ': cache'); return revive ? revive(v) : v; }
  } catch (e) {}
  const r = fn();                                       // se a planilha falhar, o erro segue normalmente (nada foi guardado)
  try { cacheGravar(chave, r, ttl); } catch (e) {}
  if (CACHE_LOG) CACHE_LOG.push(nome + ': planilha');
  return r;
}
/** Rode manualmente para forçar a releitura das abas na próxima requisição. */
function limparCache() {
  try { CacheService.getScriptCache().remove('dp:ver'); Logger.log('Cache limpo: a próxima requisição lê direto da planilha.'); }
  catch (e) { Logger.log('Não foi possível limpar o cache: ' + e); }
}
/** Diagnóstico: roda duas leituras seguidas e mostra de onde veio cada dado (cache ou planilha). */
function testarCache() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  [1, 2].forEach(n => {
    _SINC = null; CACHE_LOG = [];
    lerAbaC(ss, ABA_BASE); lerAbaC(ss, ABA_HOJE); lerAbertos(ss); lerBacklog(ss); lerUsuarios(ss, ABA_TEC); lerMetas(ss); lerConfig(ss);
    Logger.log('Leitura ' + n + ': ' + CACHE_LOG.join(' | '));
  });
  CACHE_LOG = null;
}
