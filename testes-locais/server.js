const http = require('http'); const { ambiente } = require('./run.js');
const { post, sheets } = ambiente();
// dados extras para a tela: metas por técnico
http.createServer((req, res) => {
  let b = ''; req.on('data', d => b += d); req.on('end', () => {
    let out; try { out = post(JSON.parse(b || '{}')); } catch (e) { out = { ok: false, error: String(e) }; }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify(out));
  });
}).listen(8787, () => console.log('backend simulado na 8787'));
