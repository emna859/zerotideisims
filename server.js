// Backend ZERO TIDE : lancer avec « node server.js » (aucune installation de paquet)
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 3000;
const DATA = path.join(__dirname, 'data');
const PREFIX = { participants: 'part-', partnership_requests: 'inq-', sponsorship_requests: 'inq-', contact_messages: 'msg-' };
const CHAMPS = {
  'part-': ['name', 'email', 'phone', 'uni', 'profile', 'motivation'],
  'inq-': ['name', 'email', 'contact', 'phone', 'amount', 'category', 'notes', 'besoins'],
  'msg-': ['nom', 'email', 'message']
};
fs.mkdirSync(DATA, { recursive: true });

// Protège Excel contre les formules injectées
const cell = v => {
  let s = String(v ?? '').slice(0, 2000);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
};

function save(type, data) {
  const pre = PREFIX[type], cols = CHAMPS[pre], file = path.join(DATA, type + '.csv');
  if (!fs.existsSync(file)) fs.writeFileSync(file, '\ufeff' + ['date', ...cols].join(';') + '\r\n');
  const row = [new Date().toISOString(), ...cols.map(c => data[c === 'besoins' ? c : pre + c])];
  fs.appendFileSync(file, row.map(cell).join(';') + '\r\n');
}

http.createServer((req, res) => {
  const reply = (code, body, type = 'application/json') => { res.writeHead(code, { 'Content-Type': type + '; charset=utf-8' }); res.end(body); };
  if (req.method === 'GET' && (req.url.split('?')[0] === '/' || req.url.split('?')[0] === '/index.html'))
    return reply(200, fs.readFileSync(path.join(__dirname, 'public', 'index.html')), 'text/html');
  if (req.method === 'POST' && req.url === '/api/submit') {
    if (!String(req.headers['content-type']).startsWith('application/json')) return reply(415, '{"ok":false}');
    let body = '';
    req.on('data', c => { body += c; if (body.length > 20000) req.destroy(); });
    req.on('end', () => {
      try {
        const { type, data } = JSON.parse(body);
        if (!Object.hasOwn(PREFIX, type) || !data) return reply(400, '{"ok":false}');
        save(type, data);
        reply(200, '{"ok":true}');
      } catch (e) { console.error(e.message); reply(500, '{"ok":false}'); }
    });
    return;
  }
  reply(404, '{"ok":false}');
}).listen(PORT, '127.0.0.1', () => console.log('Site prêt : http://localhost:' + PORT));
