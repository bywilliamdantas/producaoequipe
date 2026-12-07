/* ============================================================
 * ACESSOS (presença: "Quem está logado") com poucas escritas
 * ------------------------------------------------------------
 * Para não estourar a cota de PropertiesService:
 *  - só grava quando o último registro do usuário é mais antigo que o intervalo (marca guardada no CacheService);
 *  - todos os usuários ficam agrupados em ACESSO_SHARDS propriedades (accs:0..3), uma escrita por gravação (e não uma por usuário);
 *  - um contador diário aproximado (CacheService) acompanha o uso; acima de 70% da cota o intervalo triplica, acima de 90% sextuplica.
 * Limite esperado: ~360 gravações/dia por usuário ativo (expediente de 8 h, uma gravação a cada ~80 s). Com a cota de 50.000/dia
 * (conta Google comum) cabem ~97 usuários simultâneos o dia todo dentro de 70% da cota (~138 em 100%); em Workspace (500.000/dia) ~970. Rode diagnosticoAcessos().
 * ============================================================ */
const ACESSO_ON_MS = 4 * 60000;      // online = última atividade há no máximo 4 minutos (a tela avisa a cada 90 s)
const ACESSO_GRAVA_S = 80;           // intervalo mínimo entre gravações do mesmo usuário (segundos)
const ACESSO_SHARDS = 4;
const ACESSO_COTA_DIA = 50000;       // gravações de propriedades por dia (conta comum). Em Workspace use 500000.

const shardDe = k => 'accs:' + (parseInt(sha256Hex(k).slice(0, 4), 16) % ACESSO_SHARDS);
const hojeKey = () => Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd');

function intervaloAcessoS() {
  try { return ACESSO_GRAVA_S * Number(CacheService.getScriptCache().get('acc:mult') || 1); } catch (e) { return ACESSO_GRAVA_S; }
}
function contarEscritaAcesso() {            // contador aproximado do dia (só cache: não gasta cota)
  try {
    const c = CacheService.getScriptCache(), ck = 'acc:wr:' + hojeKey(), n = Number(c.get(ck) || 0) + 1;
    c.put(ck, String(n), 90000);
    const uso = n / ACESSO_COTA_DIA;
    if (uso >= 0.9) c.put('acc:mult', '6', 21600); else if (uso >= 0.7) {
      c.put('acc:mult', '3', 21600);
      if (!c.get('acc:avisou')) { c.put('acc:avisou', '1', 3600); Logger.log('ATENÇÃO: gravações de acessos em ' + Math.round(uso * 100) + '% da cota diária. Intervalo aumentado automaticamente.'); }
    }
  } catch (e) {}
}
function gravarAcesso(k, saiu) {
  let lock = null;
  try {
    lock = LockService.getScriptLock();
    if (!lock.tryLock(1500)) return;                    // presença nunca atrasa nem derruba a resposta
    const sp = PropertiesService.getScriptProperties(), nome = shardDe(k);
    let obj = {}; try { obj = JSON.parse(sp.getProperty(nome) || '{}'); } catch (e) {}
    obj[k] = [Date.now(), saiu ? 1 : 0];
    sp.setProperty(nome, JSON.stringify(obj));
    contarEscritaAcesso();
  } catch (e) {} finally { try { if (lock) lock.releaseLock(); } catch (e2) {} }
}
function registrarAcesso(k, forcar) {
  try {
    const c = CacheService.getScriptCache(), ck = 'acc:l:' + k;
    if (!forcar && c.get(ck)) return;                   // gravou há menos que o intervalo
    c.put(ck, '1', intervaloAcessoS());
    gravarAcesso(k, false);
  } catch (e) {}
}
function marcarSaida(k) {
  try { CacheService.getScriptCache().remove('acc:l:' + k); } catch (e) {}
  gravarAcesso(k, true);
}
function lerAcessos() {
  const m = {};
  try {
    const props = PropertiesService.getScriptProperties().getProperties();
    Object.keys(props).forEach(n => { if (n.indexOf('accs:') === 0) { try { Object.assign(m, JSON.parse(props[n])); } catch (e) {} } });
  } catch (e) {}
  return m;
}

// Lista de técnicos e controladores com login: online agora e último acesso.
// Supervisor: só a equipe dele; coordenador: todos (ou as equipes pedidas em p.sups, validadas).
function acaoAcessos(p, a) {
  if (a.usr.papel !== 'supervisor' && a.usr.papel !== 'coordenador') return { ok: false, error: 'Sem permissão.' };
  const mapa = lerAcessos(), agora = Date.now();
  const esc = escopoEquipes(a.usr, p.sups, a.ss);
  const itens = [];
  [['tecnico', ABA_TEC], ['controlador', ABA_CONTR]].forEach(g => {
    lerUsuarios(a.ss, g[1]).forEach(u => {
      if (!u.ativo || !u.login) return;
      if (esc.set && !esc.set[nomeKey(u.ref)]) return;
      const r = mapa[chave(u.login)], t = r ? Number(r[0]) : null;
      itens.push({ nome: u.nome, papel: g[0], equipe: u.ref, ultimo: t, online: !!(t && !r[1] && agora - t <= ACESSO_ON_MS) });
    });
  });
  return { ok: true, agoraMs: agora, itens: itens, podeRedefinir: true };
}

/** Diagnóstico: uso estimado da cota de escrita de hoje e do intervalo em vigor. Rode no editor. */
function diagnosticoAcessos() {
  const c = CacheService.getScriptCache(), n = Number(c.get('acc:wr:' + hojeKey()) || 0), mapa = lerAcessos();
  Logger.log('Gravações de presença hoje (estimativa): ' + n + ' de ' + ACESSO_COTA_DIA + ' (' + Math.round(n / ACESSO_COTA_DIA * 100) + '%)');
  Logger.log('Usuários com registro: ' + Object.keys(mapa).length + ' | intervalo atual: ' + intervaloAcessoS() + ' s (multiplicador ' + (c.get('acc:mult') || 1) + ')');
  Logger.log('Estimativa de usuários simultâneos o dia todo: ~' + Math.floor(ACESSO_COTA_DIA * 0.7 / (8 * 3600 / ACESSO_GRAVA_S)) + ' (até 70% da cota).');
  if (n / ACESSO_COTA_DIA >= 0.7) Logger.log('AVISO: passou de 70% da cota; o intervalo foi aumentado automaticamente.');
}
/** Opcional: apaga as propriedades antigas "acc:<login>" (uma por usuário) da versão anterior. */
function limparAcessosAntigos() {
  const sp = PropertiesService.getScriptProperties(), props = sp.getProperties(); let n = 0;
  Object.keys(props).forEach(k => { if (k.indexOf('acc:') === 0) { sp.deleteProperty(k); n++; } });
  Logger.log(n + ' propriedade(s) antiga(s) removida(s).');
}
