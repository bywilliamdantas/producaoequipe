/* ============ CONFIGURAÇÃO ============ */
// URL do app da web (termina em /exec), gerada ao implantar o Apps Script
const URL_PADRAO = 'https://script.google.com/macros/s/AKfycbwSowOcpApgwRWozp9Wi2qYAQiUY68s99lHDGB8yAHrAMsFECTjdsr6iWbEsNrldaVj/exec';
// Opcional: link CSV da aba "URL" publicada na web (assim você troca a URL só na planilha). Vazio = usa URL_PADRAO.
const URL_CSV = '';
// Atualização automática (minutos)
const AUTO_MIN = 5;
// Modo TV: tempo por tela (segundos), rotação automática entre Produção e Backlog e rolagem da lista
const TV_CFG = {
  rotacao: true,            // true = alterna Produção e Backlog; false = fica na tela atual
  segundosPorTela: 30,      // tempo de cada tela antes de alternar
  rolagemPxPorSegundo: 28,  // velocidade da rolagem automática da Produção quando a lista passa do tamanho da tela
  pausaTopoMs: 4000,        // pausa no começo da lista
  pausaFimMs: 4000          // pausa no fim da lista, antes de voltar ao topo
};
// 7.1: versão do "contrato" entre o app e o servidor (gs/Codigo.gs → API_VER). Só muda quando um lado deixa de entender o outro.
const API_VER = 2;
/* ====================================== */

const $ = id => document.getElementById(id);
const ic = n => '<svg class="i" aria-hidden="true"><use href="#i-' + n + '"/></svg>';
function fmtStamp(v) {
  if (v == null || v === '') return null;
  const t = String(v);
  const d = /^\d{10,}$/.test(t) ? new Date(Number(t)) : /^\d{4}-\d\d-\d\dT/.test(t) ? new Date(t) : null;
  if (d && !isNaN(d)) {
    const p = {}; new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).forEach(x => p[x.type] = x.value);
    const hoje = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza', day: '2-digit', month: '2-digit' }).format(new Date());
    return (p.day + '/' + p.month === hoje ? '' : p.day + '/' + p.month + ' ') + p.hour + ':' + p.minute;     // "Atualizado em HH:MM" (com a data só quando não é de hoje)
  }
  return t;
}
const store = {
  get(k, fb) { try { const v = localStorage.getItem(k); return v === null ? fb : JSON.parse(v); } catch (_) { return fb; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
  del(k) { try { localStorage.removeItem(k); } catch (_) {} }
};
const K = { filtros: 'dp_filtros_v4', codigo: 'dp_codigo', url: 'dp_url', view: 'dp_view', tok: 'dp_tok', visoes: 'dp_visoes' };
