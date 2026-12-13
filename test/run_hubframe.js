// 허브 창 안에서 정비 지원 열기 = 허브와 같은 로그인 시험 (2026-12-13, 「활동판만 가끔 안 열림」)
// 옛: 이 앱만 로그인을 'sup' 으로 따로 보관 → 허브는 소장인데 이 기기 정비 지원 로그인이 풀려 있으면 빈 화면 20초.
// 새: 허브 창 안이면 허브 로그인을 같이 씀 · 익명 로그인 안 함(허브 로그인 덮어쓰기 방지) · 로그아웃 안 함
// (옛 시험 머리말) 관리자 허브에서 활동판 열기(?hub=act) 시험 (2026-11-13) — 휴대폰(Playwright) + 메모리 Firestore(규칙 v5)
// NODE_PATH=/opt/node22/lib/node_modules PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node run_hubact.js /home/claude/dirty
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { make } = require('./fakedb');
const APP = process.argv[2] || '/home/claude/dirty';
const BASE = 'https://haeundae-rm.github.io/dirty/';
const Calc = require(path.join(APP, 'distcalc.js'));
const fmt = (d, f) => { const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).reduce((o, x) => (o[x.type] = x.value, o), {}); return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute); };
const DAY = fmt(new Date(), 'yyyy-MM-dd'), TOM = fmt(new Date(Date.now() + 864e5), 'yyyy-MM-dd');
let pass = 0, fail = 0;
function ok(c, label) { if (c) { pass++; console.log('  ✅ ' + label); } else { fail++; console.log('  ❌ ' + label); } }
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms) { const t = Date.now(); while (Date.now() - t < (ms || 4000)) { try { if (await fn()) return true; } catch (e) {} await sleep(100); } return false; }
const txt = (page, sel) => page.locator(sel).first().innerText().catch(() => '');

async function phone(browser, db, name) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.exposeBinding('__db', (src, op, a) => db.handle(src.page, op, a));
  await ctx.route('**/*', async route => {
    const u = route.request().url();
    if (/fonts\.(googleapis|gstatic)\.com/.test(u)) return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
    if (u.startsWith(BASE)) {
      const rel = u.slice(BASE.length).split('?')[0] || 'index.html';
      if (rel.startsWith('__host.html')) return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><meta charset=utf-8><body style=margin:0><iframe id=f style="width:100%;height:800px;border:0"></iframe><script>window.__msgs=[];addEventListener("message",e=>__msgs.push(e.data));document.getElementById("f").src="./?hub="+(location.hash.slice(1)||"act")</script>' });
      const file = rel === 'store.js' ? path.join(__dirname, 'fake_store.js') : path.join(APP, rel);
      if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'nf' });
      const ct = /\.js$/.test(file) ? 'application/javascript' : /\.html$/.test(file) ? 'text/html' : /\.json$/.test(file) ? 'application/json' : /\.css$/.test(file) ? 'text/css' : 'application/octet-stream';
      return route.fulfill({ status: 200, contentType: ct + '; charset=utf-8', body: fs.readFileSync(file) });
    }
    return route.abort();
  });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load/.test(m.text())) page.errors.push('console: ' + m.text()); });
  page.on('dialog', d => { page.lastDialog = d.message(); d.accept(); });
  await page.goto(BASE);
  page.label = name;
  return page;
}
async function adminIn(p, db) {
  await until(async () => (await p.locator('[data-admin-in]').count()) === 1);
  await p.click('[data-admin-in]'); await p.click('[data-who="소장"]'); await p.fill('#pin', db.PW); await p.click('.panel [data-do]');
  return until(async () => (await p.locator('[data-dist]').count()) === 1, 6000);
}

(async () => {
  const browser = await chromium.launch();
  const db = make();
  await db.serverWrite('sup_meta/names', { names: ['호세인'], lastDate: '2026-11-06', day: DAY });
  await db.serverWrite('sup_meta/relay', { ok: true, err: '', ver: 't', at: { __ts: Date.now() } });
  await db.serverWrite('acts/A1', { name: '이불장 얼룩 제거', color: '보라', start: DAY, due: '', exclText: '', memo: '', status: '진행', made: { __ts: Date.now() } });
  const fr = p => p.frame({ url: /\?hub=/ });

  console.log('① 로그인 없는 창: 허브 안이면 익명 로그인을 안 함 (허브 로그인 덮어쓰기 방지) · 바로 noadmin');
  const p1 = await phone(browser, db, '빈');
  await p1.evaluate(() => localStorage.clear());   // phone() 이 처음 연 보통 화면의 익명 로그인 지움
  await p1.goto(BASE + '__host.html?a#act');
  const t0 = Date.now();
  ok(await until(() => p1.evaluate(() => window.__msgs.some(m => m && m.hub === 'noadmin')), 6000), 'noadmin 바로 옴 (' + (Date.now() - t0) + 'ms, 옛날엔 20초)');
  ok(await p1.evaluate(() => localStorage.getItem('__fake_user')) === null, '익명 로그인 안 생김 (허브 로그인 그대로)');
  await p1.context().close();

  console.log('② 허브에 소장으로 로그인된 기기: 따로 로그인 없이 활동판 바로');
  const p2 = await phone(browser, db, '소장');
  ok(await adminIn(p2, db), '(준비) 같은 주소에서 소장 로그인');
  await p2.goto(BASE + '__host.html#act');
  ok(await until(async () => { const f = fr(p2); return f && /이불장 얼룩 제거/.test(await f.locator('#sheet').first().innerText().catch(() => '')); }, 10000), '허브 안 활동판 열림');
  if (process.env.SHOT) for (const w of [1000, 1093, 1288, 1440]) { await p2.setViewportSize({ width: w, height: 800 }); await sleep(400); await p2.screenshot({ path: path.join(process.env.SHOT, '허브안_활동판_' + w + '.png') }); }   // SHOT=폴더 이면 네 폭 사진
  const u0 = await p2.evaluate(() => localStorage.getItem('__fake_user'));
  await fr(p2).evaluate(() => window.SupShim.adminOff());
  await sleep(500);
  ok(await p2.evaluate(() => localStorage.getItem('__fake_user')) === u0 && /"anon":false/.test(u0 || ''), '허브 안에서 「관리자 모드 끄기」를 해도 허브 로그인은 안 풀림');

  console.log('③ ?hub=sup (정비보조별 진행)도 같은 로그인');
  await p2.goto(BASE + '__host.html?s#sup');
  ok(await until(() => p2.evaluate(() => window.__msgs.some(m => m && m.hub === 'supok')), 10000), 'supok (관리자 탭 열림)');

  console.log('④ 허브 밖(정비보조 휴대폰)은 예전 그대로: 로그인 없으면 익명 로그인');
  const p4 = await phone(browser, db, '휴대폰');
  ok(await until(() => p4.evaluate(() => /"anon":true/.test(localStorage.getItem('__fake_user') || '')), 6000), '익명 로그인 됨');
  const errs = [p2, p4].flatMap(p => p.errors.map(e => p.label + ': ' + e));
  ok(!errs.length, '화면 오류 0' + (errs.length ? ' → ' + errs.slice(0, 4).join(' | ') : ''));
  await browser.close();
  console.log('\n결과: ' + pass + ' 통과 / ' + fail + ' 실패');
  process.exit(fail ? 1 : 0);
})();
