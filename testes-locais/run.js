// Harness: simula os serviços do Apps Script em memória e roda o servidor de verdade (todos os .gs da pasta gs/).
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), path = require('path');
const dir = path.join(__dirname, '..', 'gs');   // os .gs ficam na pasta gs/
const logs = [];
class Sheet {
  constructor(name, rows) { this.name = name; this.v = rows.map(r => r.slice()); }
  getLastRow() { return this.v.length; }
  getLastColumn() { return Math.max(0, ...this.v.map(r => r.length)); }
  getDataRange() { const w = this.getLastColumn(); return { getValues: () => this.v.map(r => { const x = r.slice(); while (x.length < w) x.push(''); return x; }) }; }
  getRange(a, b, c, d) {
    if (typeof a === 'string') {                     // "Z13", "AB2"
      const m = a.match(/^([A-Z]+)(\d+)$/), col = m[1].split('').reduce((s, ch) => s * 26 + ch.charCodeAt(0) - 64, 0), row = Number(m[2]);
      return this.getRange(row, col, 1, 1);
    }
    const self = this;
    return {
      getValue() { return (self.v[a - 1] || [])[b - 1] || ''; },
      getValues() { const o = []; for (let i = 0; i < c; i++) { const r = []; for (let j = 0; j < d; j++) r.push((self.v[a - 1 + i] || [])[b - 1 + j] || ''); o.push(r); } return o; },
      setValue(x) { while (self.v.length < a) self.v.push([]); while (self.v[a - 1].length < b) self.v[a - 1].push(''); self.v[a - 1][b - 1] = x; return this; },
      setValues(m) { m.forEach((r, i) => r.forEach((x, j) => { const row = a - 1 + i; while (self.v.length <= row) self.v.push([]); while (self.v[row].length < b + j) self.v[row].push(''); self.v[row][b - 1 + j] = x; })); return this; },
      clearContent() { for (let i = 0; i < c; i++) for (let j = 0; j < d; j++) { const r = self.v[a - 1 + i]; if (r && r.length > b - 1 + j) r[b - 1 + j] = ''; } while (self.v.length > 1 && self.v[self.v.length - 1].every(x => x === '' || x == null)) self.v.pop(); return this; },
      setFontWeight() { return this; }
    };
  }
  appendRow(r) { this.v.push(r); }
  deleteRow(n) { this.v.splice(n - 1, 1); }
  deleteRows(n, k) { this.v.splice(n - 1, k); }
  setFrozenRows() {}
  hideSheet() { this.oculta = true; return this; }
  clearContents() { this.v = []; return this; }
  getMaxColumns() { return 5000; } getMaxRows() { return 1e6; } insertColumnsAfter() {} insertRowsAfter() {}
  getName() { return this.name; }
}
function mkCache() { const m = new Map(); return { get: k => m.has(k) ? m.get(k) : null, put: (k, v) => m.set(k, v), putAll: o => Object.keys(o).forEach(k => m.set(k, o[k])), getAll: ks => { const r = {}; ks.forEach(k => { if (m.has(k)) r[k] = m.get(k); }); return r; }, remove: k => m.delete(k), removeAll: ks => ks.forEach(k => m.delete(k)) }; }
function mkProps() { const m = new Map(); return { getProperty: k => m.has(k) ? m.get(k) : null, setProperty: (k, v) => m.set(k, String(v)), deleteProperty: k => m.delete(k), getProperties: () => Object.fromEntries(m) }; }
function ambiente() {
  const hoje = new Date(), d = n => { const x = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - n); return x; };
  const sheets = {};
  const add = (n, rows) => sheets[n] = new Sheet(n, rows);
  add('Coordenador', [['Coordenador', 'CEO', 'Login', 'Senha', 'Ativo'], ['COORD UM', 'CEO', 'coord', 'Coord1234', '']]);
  add('Supervisor', [['Supervisor', 'Coordenador', 'Login', 'Senha', 'Ativo'], ['SUP A', 'COORD UM', 'supa', 'SupA1234', ''], ['SUP B', 'COORD UM', 'supb', 'SupB1234', '']]);
  add('Controlador', [['Controlador', 'Supervisor', 'Login', 'Senha', 'Ativo'], ['CONTROL A', 'SUP A', 'ctla', 'CtlA1234', '']]);
  add('Técnicos', [['Tipo', 'Técnico', 'Supervisor', 'Login', 'Senha', 'Ativo'], ['Instalador', 'TEC A1', 'SUP A', 'ta1', 'Tec1A1234', ''], ['Misto', 'TEC A2', 'SUP A', 'ta2', 'Tec2A1234', ''], ['Misto', 'TEC B1', 'SUP B', 'tb1', 'Tec1B1234', '']]);
  const cab = ['Atendente', 'Status', 'Tipo Solicitação', 'Reabertura', 'DT conclusão', 'Em atraso', 'Código'];
  add('Encerramentos', [cab]);
  add('Encerramentos_Hoje', [cab, ['TEC A1', 'ENCERRAMENTO', 'INSTALAÇÃO FIBRA', '0', hoje, '', '1001'], ['TEC A2', 'ENCERRAMENTO', 'PENDÊNCIA', '0', hoje, '', '1002'], ['TEC B1', 'ENCERRAMENTO', 'PENDÊNCIA', '0', hoje, '', '1003']]);
  add('Base_Abertos', [['protocolo_novo', 'nome_cliente', 'tipo_solicitacao', 'status_solicitacao', 'em_atraso', 'responsavel', 'em_play', 'equipe_solicitacao', 'cidade'],
    ['2001', 'C1', 'PENDÊNCIA', 'Agendado', 'Sim', 'TEC A1', 'Sim', 'Gestão de OS', 'X'], ['2002', 'C2', 'PENDÊNCIA', 'Agendado', 'Não', 'TEC B1', 'Não', 'Gestão de OS', 'Y'], ['2003', 'C3', 'PENDÊNCIA', 'Agendado', 'Não', '', 'Não', 'Gestão de OS', 'Z']]);
  add('Config', [['Item', 'Valor']]); add('Metas', [['Tipo', 'Meta I', 'Meta II', 'Meta III', 'Meta IV'], ['Instalador', 3.5, 4.4, 5.5, 6.5], ['Misto', 3.5, 4.4, 5.5, 6.5]]);
  add('Sincronismo', [['A', 'B', 'C'], [hoje, hoje, hoje]]);
  const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = new Sheet(n, [])), deleteSheet: s => { delete sheets[s.name]; }, getSpreadsheetTimeZone: () => 'America/Fortaleza' };
  const cache = mkCache(), props = mkProps();
  const ctx = {
    console, Logger: { log: s => logs.push(String(s)) },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (a, s) => Array.from(crypto.createHash('sha256').update(s, 'utf8').digest()).map(b => b > 127 ? b - 256 : b),
      getUuid: () => crypto.randomUUID(), formatDate: (dt, tz, f) => { const p = n => String(n).padStart(2, '0'); const ymd = dt.getFullYear() + '-' + p(dt.getMonth() + 1) + '-' + p(dt.getDate()); if (f === 'yyyy-MM-dd') return ymd; if (f === "yyyy-MM-dd'T'HH:mm:ss") return ymd + 'T' + p(dt.getHours()) + ':' + p(dt.getMinutes()) + ':' + p(dt.getSeconds()); return f === 'yyyyMMdd' ? dt.getFullYear() + p(dt.getMonth() + 1) + p(dt.getDate()) : f === 'dd/MM/yyyy' ? p(dt.getDate()) + '/' + p(dt.getMonth() + 1) + '/' + dt.getFullYear() : p(dt.getDate()) + '/' + p(dt.getMonth() + 1) + ' ' + p(dt.getHours()) + ':' + p(dt.getMinutes()); }
    },
    CacheService: { getScriptCache: () => cache }, PropertiesService: { getScriptProperties: () => props },
    LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, flush() {}, openById: id => (ctx.__planilhas && ctx.__planilhas[id]) || (() => { throw new Error('planilha ' + id + ' não encontrada'); })() }, Session: { getScriptTimeZone: () => 'America/Fortaleza' },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ s, setMimeType() { return this; }, getContent() { return s; } }) }
  };
  vm.createContext(ctx);
  const src = ['Codigo.gs'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
  vm.runInContext(src, ctx, { filename: 'gs' });
  const post = obj => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(obj) } }).getContent());
  return { ctx, ss, sheets, post, cache, props };
}
module.exports = { ambiente, logs, Sheet };
if (require.main === module) {
  const { ctx, post } = ambiente();
  let falhas = 0; const ok = (n, c) => { console.log((c ? 'OK     ' : 'FALHOU ') + n); if (!c) falhas++; };
  ['testarClassificacao', 'testarNiveis', 'testarSeguranca', 'testarEscopo'].forEach(f => { logs.length = 0; ctx[f](); const r = logs.filter(l => /RESULTADO/.test(l)).join(' / ') || '(sem resultado)'; console.log(f + ': ' + r); if (/FALHA|FALHARAM|sem resultado/.test(r)) { falhas++; console.log(logs.join('\n')); } });
  console.log(falhas ? 'HÁ FALHAS' : 'TUDO OK');
}
