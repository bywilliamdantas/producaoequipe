/* 8.21: leitor dos arquivos da tela Importar bases, rodando num Web Worker (criado em js/importar.js a cada arquivo e encerrado em seguida).
   Recebe { nome, buf } e devolve { ok, cab, linhas } ou { ok: false, erro }. Aqui não há acesso à tela, ao localStorage nem ao token. */
const impP2 = n => String(n).padStart(2, '0');
// o Excel guarda a hora como fração do dia: sem arredondar, 10:00:00 vira 09:59:59 (e meia-noite cai no dia anterior)
const impData = d0 => { const d = new Date(Math.round(d0.getTime() / 1000) * 1000); return impP2(d.getDate()) + '/' + impP2(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + impP2(d.getHours()) + ':' + impP2(d.getMinutes()) + ':' + impP2(d.getSeconds()); };
// texto do CSV: UTF-8 quando válido; senão Windows-1252 (Excel brasileiro)
function impTexto(buf) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^\uFEFF/, ''); }
  catch (_) { return new TextDecoder('windows-1252').decode(buf); }
}
// valores como texto/número; datas no formato dd/mm/aaaa hh:mm:ss, igual a colar
function impExtrair(nome, buf) {
  const X = self.XLSX;
  let wb;
  if (/\.(csv|txt)$/i.test(nome)) {
    const t = impTexto(buf), l1 = t.split(/\r?\n/, 1)[0] || '';
    const fs = [';', '\t', ','].map(c => [c, l1.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
    wb = X.read(t, { type: 'string', raw: true, FS: fs });
  } else wb = X.read(buf, { type: 'array', cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0]]; if (!ws) throw new Error('O arquivo não tem nenhuma planilha.');
  const m = X.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '', blankrows: false });
  const lim = r => { let n = r.length; while (n && (r[n - 1] === '' || r[n - 1] == null)) n--; return r.slice(0, n); };
  const rows = m.map(r => lim(r.map(v => v instanceof Date ? impData(v) : typeof v === 'number' ? v : v == null ? '' : String(v)))).filter(r => r.length);
  if (!rows.length) throw new Error('O arquivo está vazio.');
  return { cab: rows[0].map(x => String(x).trim()), linhas: rows.slice(1) };
}
self.onmessage = e => {
  try { importScripts('lib/xlsx.full.min.js'); }
  catch (_) { self.postMessage({ ok: false, erro: 'Não consegui baixar o leitor de planilhas. Confira a internet.' }); return; }
  try { const r = impExtrair(String(e.data.nome || ''), e.data.buf); self.postMessage({ ok: true, cab: r.cab, linhas: r.linhas }); }
  catch (x) {
    const m = String(x && x.message || x);
    self.postMessage({ ok: false, erro: /^O arquivo/.test(m) ? m : 'Não consegui ler este arquivo: ele parece estar corrompido ou incompleto. Exporte de novo e tente outra vez.' });
  }
};
