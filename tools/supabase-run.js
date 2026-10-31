const https = require('https');
const fs = require('fs');

const PAT = process.argv[2];
const REF = process.argv[3];
const sqlFile = process.argv[4];

const sql = fs.readFileSync(sqlFile, 'utf8');

function post(path, body) {
  return new Promise((resolve) => {
    const data = JSON.stringify(body);
    const req = https.request({
      hostname: 'api.supabase.com',
      path,
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + PAT,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data)
      }
    }, (res) => {
      let d = '';
      res.on('data', (c) => (d += c));
      res.on('end', () => resolve({ status: res.statusCode, body: d }));
    });
    req.on('error', (e) => resolve({ status: 0, body: String(e) }));
    req.write(data);
    req.end();
  });
}

(async () => {
  const r = await post(`/v1/projects/${REF}/database/query`, { query: sql });
  console.log('HTTP', r.status);
  console.log(r.body.slice(0, 2000));
})();
