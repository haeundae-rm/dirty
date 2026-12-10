// 12/11 도면 출력이 옛 기록(캐시)으로 그려지지 않는지: node test/run_print_fresh.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const DIR = process.argv[2] || path.resolve(__dirname, '..'), FAKE = path.join(__dirname, 'print_fresh_fake.js');
(async () => { const b = await chromium.launch(); let bad = 0;
  for (const off of [0, 1]) {
    const ctx = await b.newContext(); if (off) await ctx.addInitScript(() => { window.__offline = 1; });
    await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.host !== 'x.test') return r.fulfill({ status: 200, body: '' });
      const f = u.pathname.slice(1); const file = /^store\.js/.test(f) ? FAKE : path.join(DIR, f);
      if (!fs.existsSync(file)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, contentType: f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/javascript', body: fs.readFileSync(file) }); });
    const p = await ctx.newPage(); const t0 = Date.now();
    await p.goto('http://x.test/print.html?id=A1&r=169'); await p.waitForFunction(() => window.__printed, null, { timeout: 15000 });
    const pr = await p.evaluate(() => window.D.stats.proc); const ms = Date.now() - t0;
    const want = off ? 2 : 5; console.log((pr === want ? '✅' : '❌') + (off ? ' 서버 답 없음 → 6초 뒤 남은 기록(2)' : ' 서버 새 기록(5)으로 그림') + ' proc=' + pr + ' ' + ms + 'ms'); if (pr !== want) bad++;
    await ctx.close(); }
  await b.close(); process.exit(bad ? 1 : 0); })();
