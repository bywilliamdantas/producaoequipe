// Testes da 8.0 (GPS Frota / API ZUQ simulada): node testes-locais/v80.js
const path = require('path');
const { ambiente } = require(path.join(__dirname, 'run.js'));
let falhas = 0; const ok = (n, c, extra) => { console.log((c ? 'OK     ' : 'FALHOU ') + n + (c || extra === undefined ? '' : ' -> ' + JSON.stringify(extra).slice(0, 300))); if (!c) falhas++; };

/** monta a ZUQ simulada: TEC A1 com a placa ABC-1D23 (ligado, andando), TEC A2 com XYZ-9876 (desligado), TEC B1 sem placa */
function zuq(env, o) {
  o = o || {};
  const t = env.sheets['Técnicos'].v; t[0].push('Placa');
  t.slice(1).forEach(r => r.push(''));
  const lin = n => t.findIndex(r => r[1] === n);
  t[lin('TEC A1')][t[0].length - 1] = 'abc-1d23';
  t[lin('TEC A2')][t[0].length - 1] = 'XYZ 9876';
  env.ctx.limparCache && env.ctx.limparCache();
  const chamadas = []; const saida = new Date(); saida.setHours(7, 12, 0, 0);
  env.ctx.UrlFetchApp = { fetch: (url, opt) => {
    chamadas.push({ url, auth: opt.headers.Authorization });
    const resp = (code, body) => ({ getResponseCode: () => code, getContentText: () => body == null ? '' : JSON.stringify(body) });
    if (o.bearer && !/^Bearer /.test(opt.headers.Authorization)) return resp(401, { erro: 'token' });
    if (/\/api\/realtime\/vehicles/.test(url)) return resp(200, [
      { vehicle: { id: 1, code: 'V1', licensePlate: 'ABC-1D23' }, driver: { name: 'Fulano' }, latitude: -3.731, longitude: -38.527, gpsTime: Date.now() - 60000, ignition: true, speed: 10, speedKMH: 36 },
      { vehicle: { id: 2, code: 'V2', licensePlate: 'XYZ-9876' }, driver: null, latitude: -3.80, longitude: -38.48, gpsTime: Date.now() - 3600000, ignition: false, speed: 0, speedKMH: 0 },
      { vehicle: { id: 3, code: 'V3', licensePlate: 'SEM-0000' }, latitude: -3.7, longitude: -38.5, gpsTime: Date.now(), ignition: false, speedKMH: 0 }]);
    if (/\/api\/realtime\/vehicle\/p2p/.test(url)) {
      if (/ABC-1D23/.test(decodeURIComponent(url))) return resp(200, [
        { lat: -3.7, lng: -38.5, gpsTime: saida.getTime() - 3600000, ignition: false, speedKMH: 0 },
        { lat: -3.7, lng: -38.5, gpsTime: saida.getTime(), ignition: true, speedKMH: 0 },
        { lat: -3.71, lng: -38.51, gpsTime: saida.getTime() + 600000, ignition: true, speedKMH: 40 }]);
      return resp(200, [{ lat: -3.8, lng: -38.48, gpsTime: saida.getTime(), ignition: false, speedKMH: 0 }]);
    }
    return resp(404, {});
  } };
  let geocodes = 0;
  env.ctx.Maps = { newGeocoder: () => ({ setLanguage() { return this; }, reverseGeocode: (lat) => { geocodes++; return { results: [{ address_components: [
    { long_name: lat > -3.75 ? 'Aldeota' : 'Messejana', types: ['sublocality_level_1', 'sublocality'] }, { long_name: 'Fortaleza', types: ['administrative_area_level_2'] }] }] }; } }) };
  return { chamadas, saida, geocodes: () => geocodes };
}

// 1) sem token: responde "não configurado" sem quebrar nada
{
  const env = ambiente(); const { post } = env;
  const tok = post({ acao: 'login', login: 'supa', senha: 'SupA1234' }).token;
  const r = post({ acao: 'gps', token: tok });
  ok('sem ZUQ_TOKEN: ok e configurado=false', r.ok === true && r.configurado === false, r);
}
// 2) com token: posição, bairro/cidade, saída do dia, placas normalizadas, escopo do supervisor
{
  const env = ambiente(); const { post } = env; env.props.setProperty('ZUQ_TOKEN', 'tk123');
  const z = zuq(env);
  const ts = post({ acao: 'login', login: 'supa', senha: 'SupA1234' }).token;
  const r = post({ acao: 'gps', token: ts });
  ok('gps responde configurado', r.ok && r.configurado === true, r);
  const a1 = (r.itens || []).find(x => x.tec === 'TEC A1'), a2 = (r.itens || []).find(x => x.tec === 'TEC A2');
  ok('supervisor vê só a equipe dele (TEC A1 e TEC A2)', r.itens.length === 2 && a1 && a2, r.itens.map(x => x.tec));
  ok('placa da planilha "abc-1d23" casa com "ABC-1D23" da ZUQ', a1 && a1.achou && a1.placa === 'ABC-1D23', a1);
  ok('posição e situação do TEC A1 (ligado, 36 km/h)', a1.lat === -3.731 && a1.ignicao === true && a1.kmh === 36, a1);
  ok('bairro e cidade do TEC A1', a1.bairro === 'Aldeota' && a1.cidade === 'Fortaleza', a1);
  ok('saída do TEC A1 = 1ª ignição do dia (07:12)', a1.saida === z.saida.getTime(), [a1.saida, z.saida.getTime()]);
  ok('TEC A2 desligado o dia todo: saída vazia', a2.ignicao === false && a2.saida === null, a2);
  ok('token enviado no cabeçalho Authorization', z.chamadas.every(c => c.auth === 'tk123'), z.chamadas[0]);
  const n = z.chamadas.length, g = z.geocodes();
  const r2 = post({ acao: 'gps', token: ts });
  ok('2º pedido no mesmo minuto usa o cache (sem chamar a ZUQ nem o Google de novo)', z.chamadas.length === n && z.geocodes() === g && r2.itens.length === 2, [n, z.chamadas.length]);
  const tc = post({ acao: 'login', login: 'coord', senha: 'Coord1234' }).token;
  const rc = post({ acao: 'gps', token: tc });
  ok('coordenador vê todos; técnico sem placa aparece em semPlaca', rc.itens.length === 2 && rc.semPlaca.indexOf('TEC B1') >= 0, rc.semPlaca);
  const tt = post({ acao: 'login', login: 'ta1', senha: 'Tec1A1234' }).token;
  ok('técnico não acessa o GPS', post({ acao: 'gps', token: tt }).ok === false);
}
// 3) token que exige "Bearer": tenta os dois e guarda o que funcionou
{
  const env = ambiente(); const { post } = env; env.props.setProperty('ZUQ_TOKEN', 'tk123');
  const z = zuq(env, { bearer: true });
  const ts = post({ acao: 'login', login: 'supa', senha: 'SupA1234' }).token;
  const r = post({ acao: 'gps', token: ts });
  ok('formato "Bearer" detectado sozinho', r.ok && r.itens.length === 2 && env.props.getProperty('ZUQ_AUTH_MODO') === 'bearer', [r.erro, env.props.getProperty('ZUQ_AUTH_MODO')]);
}
console.log(falhas ? 'HÁ ' + falhas + ' FALHA(S)' : 'V8.0 OK');
process.exit(falhas ? 1 : 0);
