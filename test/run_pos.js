// 🧹 메이드가 어디 있는지 (2026-12-27 소장님) — NODE_PATH=/opt/node22/lib/node_modules node test/run_pos.js (가명)
//   하비스 「청소중」 빗자루 → 판독 PC → maidpos/now → 메이드 카드 「1203호에 있을 것 같아요 · 13:03 시작 · 18분째」 + 아직 켜진 다른 방
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { make } = require('./fakedb');
const APP = process.argv[2] || path.join(__dirname, '..', 'out', 'app');
const ROOT = process.env.ROOT || path.join(__dirname, '..');
const BASE = 'https://haeundae-rm.github.io/dirty/';
const API = 'https://script.google.com/macros/s/AKfycbyPvhvScAcDfGqyxdK9pvr8vtewfjAkHsbRBiN04GCNbzE4HL_zZHODWPPb4xUHQb0LCw/exec';
const fmt = (d, f) => { const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).reduce((o, x) => (o[x.type] = x.value, o), {}); return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute); };
const FS_ = path.join(__dirname, 'fake_store.js');
const DAY = fmt(new Date(), 'yyyy-MM-dd'), YDAY = fmt(new Date(Date.now() - 864e5), 'yyyy-MM-dd');
let pass = 0, fail = 0;
function ok(c, label) { if (c) { pass++; console.log('  ✅ ' + label); } else { fail++; console.log('  ❌ ' + label); } }
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms, label) { const t = Date.now(); while (Date.now() - t < (ms || 4000)) { try { if (await fn()) return true; } catch (e) {} await sleep(100); } if (label) console.log('     (기다림 끝: ' + label + ')'); return false; }

const PLAN = [
  { d: DAY, w: '김정비', c: '#1F5FA8', m: '메이드A', f: '12-13F', n: 3, r: '1201, 1202, 1203, 1301' },
  { d: DAY, w: '김정비', c: '#1F5FA8', m: '메이드B', f: '14F', n: 2, r: '1401, 1402, 1403' },
  { d: DAY, w: '박보조', c: '#B23A48', m: '메이드C', f: '15F', n: 2, r: '1501, 1502, 1503' },
  { d: DAY, w: '', c: '', m: '메이드D', f: '16F', n: 0, r: '1601, 1602' },
  { d: DAY, w: '이기타', c: '#2E7D4F', m: '', f: '', n: 0, r: '' }
];
const apiCalls = [];

async function phone(browser, db, name, opts) {
  const ctx = await browser.newContext({ viewport: { width: (opts && opts.w) || 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.exposeBinding('__db', (src, op, a) => db.handle(src.page, op, a));
  await ctx.route('**/*', async route => {
    const u = route.request().url();
    if (u.startsWith(API)) {
      const q = JSON.parse(route.request().postData() || '{}'); apiCalls.push(q);
      let data;
      if (q.fn === 'myMonth') data = { name: q.args[0], ym: DAY.slice(0, 7), days: [{ date: YDAY, in: '09:00', out: '18:00', tasks: ['더티'], dirty: 3, fixed: 0 }, { date: DAY, in: '', out: '', tasks: [], dirty: 0, fixed: 0 }], workDays: 1, dirty: 3 };
      else data = null;
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(data ? { ok: true, data } : { ok: false, error: '시험에 없는 요청' }) });
    }
    if (/fonts\.(googleapis|gstatic)\.com/.test(u)) return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
    if (u.startsWith('https://haeundae-rm.github.io/dirty/')) {
      let rel = u.slice('https://haeundae-rm.github.io/dirty/'.length).split('?')[0];
      let file;
      if (rel.startsWith('app/')) { rel = rel.slice(4) || 'index.html'; file = rel === 'store.js' ? FS_ : path.join(path.join(__dirname, '..'), rel); if (rel === 'version.json' && opts && opts.ver) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ v: opts.ver }) }); }
      else file = rel === 'store.js' ? FS_ : path.join(ROOT, rel || 'index.html');
      if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'nf' });
      const ct = /\.js$/.test(file) ? 'application/javascript' : /\.html$/.test(file) ? 'text/html' : /\.json$/.test(file) ? 'application/json' : /\.png$/.test(file) ? 'image/png' : /\.css$/.test(file) ? 'text/css' : 'text/plain';
      return route.fulfill({ status: 200, contentType: ct + (ct.startsWith('image') ? '' : '; charset=utf-8'), body: fs.readFileSync(file) });
    }
    return route.abort();
  });
  const page = await ctx.newPage();
  watch(page);
  await page.goto(BASE);
  page.label = name; page.ctx = ctx;
  return page;
}
function watch(page) {
  page.errors = [];
  page.on('pageerror', e => page.errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load/.test(m.text())) page.errors.push('console: ' + m.text()); });
}
(async () => {
  const browser = await chromium.launch(), OUT = process.env.OUT || '/tmp', now = Date.now();
  const HM = t => fmt(new Date(t), 'HH:mm');
  const T = ms => ({ __ts: Date.now() - ms });
  const mk = async pos => { const db = make();
    await db.serverWrite('sup/' + DAY, { date: DAY, plan: PLAN, sig: 'x', meta: { rule: { '10': 4 } } });
    await db.serverWrite('sup_meta/names', { names: ['김정비', '박보조', '이기타'], lastDate: DAY, day: DAY });
    await db.serverWrite('sup_meta/relay', { ok: true, err: '', ver: 't', at: { __ts: Date.now() } });
    await db.serverWrite('sup/' + DAY + '/rows/att1', { tab: '근태', row: [null, DAY, '김정비', '출근', '더티', '', '본인', ''], at: T(36e5), clientAt: T(36e5), uid: db.BOT, by: '본인' });
    await db.serverWrite('sup/' + DAY + '/rows/ck1', { tab: '체크', row: [null, DAY, '1203', '메이드A', '김정비', '완료', ''], at: T(18e5), clientAt: T(18e5), uid: db.BOT, by: '본인' });
    if (pos) await db.serverWrite('maidpos/now', pos); return db; };
  const enter = async (db, w) => { const p = await phone(browser, db, '김정비', { w }); await until(async () => (await p.locator('[data-pick="김정비"]').count()) === 1, 8000); await p.click('[data-pick="김정비"]'); await until(async () => (await p.locator('section.maid').count()) >= 2, 6000, '카드'); return p; };
  const box = (p, n) => p.evaluate(n => { const c = [...document.querySelectorAll('section.maid')].find(x => x.querySelector('.nm').textContent === n), b = c && c.querySelector('.mk-now'); return { t: b ? b.innerText.replace(/\s+/g, ' ') : '', mk: c ? [...c.querySelectorAll('.room.mk')].map(x => x.dataset.r) : [] }; }, n);
  const t1 = now - 18 * 60e3, t2 = now - 87 * 60e3, toff = now - 5 * 60e3;
  const POS = { day: DAY, at: now, ver: '0.7.0', rooms: { 1203: { at: t1, hm: HM(t1), on: true }, 1301: { at: t2, hm: HM(t2), on: true, pre: true }, 1401: { at: t2, hm: HM(t2), on: false, off: toff }, 1501: { at: t1, hm: HM(t1), on: true } } };
  const db = await mk(POS);
  const ps = await Promise.all([390, 1000, 1093, 1288, 1440].map(w => enter(db, w)));
  const p = ps[0]; await sleep(500);
  let a = await box(p, '메이드A'), b = await box(p, '메이드B');
  ok(a.t.includes('1203호에 있을 것 같아요') && a.t.includes(HM(t1) + ' 시작 · 18분째'), '가장 늦게 시작한 방 크게 (이미 벗긴 방이어도) — ' + a.t);
  ok(a.t.includes('표시가 켜진 다른 방 1301 ' + HM(t2) + ' 이전부터'), '아직 켜진 다른 방 작게');
  ok(a.mk.join() === '1203', '방 단추에도 테두리');
  ok(b.t.includes('켜진 방 없음') && b.t.includes('마지막 1401호 · ' + HM(toff)), '켜진 방 없음 + 마지막 방 — ' + b.t);
  ok(!(await p.evaluate(() => [...document.querySelectorAll('.mk-now')].map(x => x.innerText).join())).includes('1501'), '다른 분 담당 메이드 위치는 안 보임');
  await Promise.all(ps.map((q, i) => q.screenshot({ path: OUT + '/maidpos_dirty_' + [390, 1000, 1093, 1288, 1440][i] + '.png', fullPage: true })));
  const wide = await Promise.all(ps.map(q => q.evaluate(() => document.documentElement.scrollWidth - innerWidth))); ok(wide.every(x => x <= 0), '다섯 폭 가로 넘침 없음 ' + wide);
  await db.serverWrite('maidpos/now', Object.assign({}, POS, { at: Date.now(), rooms: Object.assign({}, POS.rooms, { 1202: { at: Date.now() - 6e4, hm: HM(Date.now() - 6e4), on: true } }) }));
  ok(await until(async () => (await box(p, '메이드A')).t.startsWith('1202호'), 3000), '메이드가 옮기면 3초 안에 바뀜');
  await p.click('.room[data-r="1202"]'); ok(await until(async () => (await p.locator('.room.on[data-r="1202"]').count()) === 1, 3000), '벗김 체크는 예전 그대로'); 
  const [o, y, n] = await Promise.all([mk(Object.assign({}, POS, { at: now - 9 * 60e3 })), mk(Object.assign({}, POS, { day: YDAY })), mk(null)].map(async d => enter(await d)));
  ok(!(await box(o, '메이드A')).t, '소식 9분 끊김 → 안 보임'); ok(!(await box(y, '메이드A')).t, '어제 것 → 안 보임'); ok(!(await box(n, '메이드A')).t, '자료가 없을 때 → 예전 화면 그대로');
  const d4 = await mk(POS); d4.denyPos = true; const q = await enter(d4); ok(!(await box(q, '메이드A')).t && (await q.locator('.room').count()) > 3, '규칙 v62 전(읽기 거절) → 예전 화면 그대로');
  const errs = ps.concat([o, y, n, q]).flatMap(x => x.errors); ok(!errs.length, '화면 오류 없음 ' + errs.join(' / ').slice(0, 300));
  await browser.close(); console.log('결과: ' + pass + ' 통과 / ' + fail + ' 실패'); process.exit(fail ? 1 : 0);
})();
