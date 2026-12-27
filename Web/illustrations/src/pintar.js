// Genera las ilustraciones de la interfaz: node Web/illustrations/src/pintar.js [escena…]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const server = http.createServer((q, r) => { const f = path.join(__dirname, path.basename(q.url)); if (!fs.existsSync(f) || q.url === '/') { r.setHeader('Content-Type', 'text/html'); return r.end('<canvas></canvas>'); } r.setHeader('Content-Type', 'text/javascript'); r.end(fs.readFileSync(f)); }).listen(0);
  const browser = await chromium.launch(), page = await browser.newPage();
  page.on('pageerror', error => console.log(String(error)));
  await page.goto('http://localhost:' + server.address().port + '/');
  const names = process.argv.slice(2).length ? process.argv.slice(2) : await page.evaluate(() => import('/scenes.js').then(m => Object.keys(m.SCENES)));
  for (const name of names) {
    const data = await page.evaluate(async n => { const m = await import('/scenes.js'), c = document.querySelector('canvas'); m.paint(n, c); return c.toDataURL('image/webp', .84); }, name);
    const bytes = Buffer.from(data.split(',')[1], 'base64');
    fs.writeFileSync(path.join(__dirname, '..', name + '.webp'), bytes);
    console.log(name, Math.round(bytes.length / 1024) + ' KB');
  }
  await browser.close(); server.close();
})();
