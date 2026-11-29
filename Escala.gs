/* ---------- ESCALA (aba Escala_FDS) ---------- */
const MES_ABREV = { jan: 0, fev: 1, mar: 2, abr: 3, mai: 4, jun: 5, jul: 6, ago: 7, set: 8, out: 9, nov: 10, dez: 11 };
// cabeçalho de data: data real, "dd/mm/aaaa" ou "1/nov." (sem ano: o mais próximo de hoje). Devolve "aaaa-mm-dd" ou ''
function isoDataEscala(v) {
  if (v instanceof Date) return isNaN(v) ? '' : isoDia(dia(v));
  const t = String(v == null ? '' : v).trim();
  if (!t) return '';
  const l = lerData(t);
  if (l && /\d{1,2}\/\d{1,2}\/\d{4}/.test(t)) return isoDia(dia(l));
  const m = chave(t).match(/^(\d{1,2})\s*\/\s*([a-z]{3})/);
  if (!m || MES_ABREV[m[2]] == null) return '';
  const h = dia(new Date()); let y = h.getFullYear(); const mo = MES_ABREV[m[2]];
  if (mo - h.getMonth() > 6) y--; else if (h.getMonth() - mo > 6) y++;
  const d = new Date(y, mo, +m[1]);
  return d.getMonth() === mo ? isoDia(d) : '';
}
// tipo do código da célula: extra | trab | folga | ferias | outro
function tipoEscala(cod) {
  const t = tipoLimpo(cod);
  if (!t) return 'vazio';
  if (t.indexOf('EXTRA') >= 0) return 'extra';
  if (t === 'TRA' || t === 'TRABALHO' || t === 'ESCALA' || t === 'ESC') return 'trab';
  if (t.indexOf('FERIAS') >= 0) return 'ferias';
  if (t === 'FOL' || t === 'F' || t.indexOf('F ') === 0 || t.indexOf('FOLGA') === 0) return 'folga';
  return 'outro';
}
function lerEscala(ss) { return viaCache('escala', CACHE_TTL_DADOS, null, () => lerEscalaRaw(ss)); }
/** { ok, datas: [{ iso, escala (dia de escala), nEscala, nExtra }], porDia: { iso: { nomeKey: { c: código, t: tipo } } } } (só dias de escala ou com extra) */
function lerEscalaRaw(ss) {
  const sh = ss.getSheetByName(ABA_ESC);
  if (!sh) return { ok: false, motivo: 'A aba ' + ABA_ESC + ' não foi encontrada.', datas: [], porDia: {} };
  const v = sh.getLastRow() < 2 ? [] : sh.getDataRange().getValues();
  let h = -1, iCol = -1;
  for (let i = 0; i < Math.min(v.length, 10) && h < 0; i++) { const k = v[i].findIndex(c => chaveH(c) === 'colaborador'); if (k >= 0) { h = i; iCol = k; } }
  if (h < 0) return { ok: false, motivo: 'Não achei a coluna COLABORADOR na aba ' + ABA_ESC + '.', datas: [], porDia: {} };
  const cols = [];
  for (let j = iCol + 1; j < v[h].length; j++) { const iso = isoDataEscala(v[h][j]); if (iso) cols.push({ j: j, iso: iso }); }
  const linhas = v.slice(h + 1).filter(r => String(r[iCol] == null ? '' : r[iCol]).trim());
  const datas = [], porDia = {};
  cols.forEach(c => {
    const mapa = {}; let nF = 0, nExt = 0, nTra = 0;
    linhas.forEach(r => {
      const cod = corrigeTexto(r[c.j]).replace(/\s+/g, ' ').trim(), t = tipoEscala(cod);
      mapa[nomeKey(r[iCol])] = { c: cod, t: t };
      if (t === 'folga' && /^F\b/i.test(sa(cod))) nF++;
      if (t === 'extra') nExt++; if (t === 'trab') nTra++;
    });
    const d = new Date(+c.iso.slice(0, 4), +c.iso.slice(5, 7) - 1, +c.iso.slice(8, 10)), fim = d.getDay() === 0 || d.getDay() === 6;
    const escala = fim || (linhas.length > 0 && nF / linhas.length >= ESC_FERIADO_PCT);
    if (!escala && !nExt) return;                    // dia comum sem extra: fora da lista
    datas.push({ iso: c.iso, escala: escala, nEscala: escala ? nTra : 0, nExtra: nExt });
    porDia[c.iso] = mapa;
  });
  datas.sort((a, b) => a.iso < b.iso ? 1 : -1);
  return { ok: true, datas: datas, porDia: porDia };
}
