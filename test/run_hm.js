// 🧹 하우스맨 탭 시험 (2026-12-05) — 명단 정비보조 / 하우스맨 탭 · 하우스맨은 출근·퇴근 버튼 없음. run_staff.js 와 같은 틀 — 휴대폰(Playwright) + 메모리 Firestore(규칙 v5)
// NODE_PATH=/opt/node22/lib/node_modules PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node run_staff.js /home/claude/dirty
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


const PLAN = [
  { d: DAY, w: '김정비', c: '#1F5FA8', m: '메이드A', f: '12-13F', n: 3, r: '1201, 1202, 1203, 1301' },
  { d: DAY, w: '하우스A', c: '#B23A48', m: '메이드C', f: '15F', n: 2, r: '1501, 1502, 1503' },
  { d: DAY, w: '', c: '', m: '메이드D', f: '16F', n: 0, r: '1601, 1602' }
];
(async () => {
  const browser = await chromium.launch();
  const db = make();
  await db.serverWrite('sup_meta/names', { names: ['김정비'], lastDate: DAY, day: DAY });
  await db.serverWrite('sup_meta/relay', { ok: true, err: '', ver: 't', at: { __ts: Date.now() } });
  await db.serverWrite('sup_meta/roster', { add: ['김정비'], hide: [] });
  await db.serverWrite('sup/' + DAY, { date: DAY, plan: PLAN, sig: 'x' });
  await db.serverWrite('staff/m1', { name: '김정비', job: '정비보조', grade: '', shift: '', hired: '2025-01-02', left: '', status: '재직', src: '관리자', hrId: '' });
  await db.serverWrite('staff/m2', { name: '하우스B', job: '하우스맨', grade: '', shift: '', hired: '2024-03-01', left: '', status: '재직', src: 'hr', hrId: 'W1' });
  await db.serverWrite('staff/m3', { name: '이미화', job: '미화', grade: '', shift: '', hired: '2015-05-01', left: '', status: '재직', src: '관리자', hrId: '' });

  console.log('① 관리자: 정비보조 / 하우스맨 탭');
  const pM = await phone(browser, db, '관리자');
  ok(await adminIn(pM, db), '관리자 로그인');
  await until(async () => (await pM.locator('[data-sbopen]').count()) === 1, 8000);
  await pM.click('[data-sbopen]');
  ok(await until(async () => (await pM.locator('#sb .sb-ptabs button').count()) === 2), '탭 두 개 (전 파트 없음)');
  const tabs = await pM.locator('#sb .sb-ptabs button').allInnerTexts();
  ok(/정비보조/.test(tabs[0]) && /하우스맨/.test(tabs[1]), '탭 이름: ' + tabs.join(' / ').replace(/\n/g, ''));
  ok(/정비보조 추가/.test(await txt(pM, '#sb [data-sb="add"]')), '정비보조 탭 = 「＋ 정비보조 추가」');
  ok(/김정비/.test(await txt(pM, '#sb .sb-list')) && !/하우스B|이미화/.test(await txt(pM, '#sb .sb-list')), '정비보조 탭엔 정비보조만');
  await pM.click('#sb .sb-ptabs button:nth-child(2)');
  ok(/하우스맨 추가/.test(await txt(pM, '#sb [data-sb="add"]')), '하우스맨 탭 = 「＋ 하우스맨 추가」');
  ok(/하우스B/.test(await txt(pM, '#sb .sb-list')) && !/김정비|이미화/.test(await txt(pM, '#sb .sb-list')), '하우스맨 탭엔 하우스맨만');
  ok(await until(() => { const r = db.docs.get('sup_meta/roster'); return r && r.hm && r.hm.join() === '하우스B' && r.add.indexOf('하우스B') >= 0; }), '열기만 해도 하우스맨 → 이름 목록 · hm 맞춤');
  await pM.click('#sb [data-sb="add"]');
  ok(/하우스맨 추가/.test(await txt(pM, '#sb h3')), '추가 창 제목 「＋ 하우스맨 추가」');
  await pM.fill('#sb [data-sbf="name"]', '하우스A');
  await pM.click('#sb [data-sb="esave"]');
  ok(await until(() => [...db.docs.values()].some(v => v.name === '하우스A' && v.job === '하우스맨')), '하우스A 저장 (직종 하우스맨)');
  ok(await until(() => { const r = db.docs.get('sup_meta/roster'); return r && r.hm.join() === '하우스A,하우스B' && r.add.indexOf('하우스A') >= 0 && r.add.indexOf('김정비') >= 0; }), 'roster.hm = 하우스A · 하우스B, 정비보조는 그대로');
  if (process.env.SHOTDIR) {
    await pM.screenshot({ path: process.env.SHOTDIR + '/admin_tabs.png' });
    for (const w of [1000, 1093, 1288, 1440]) { await pM.setViewportSize({ width: w, height: 800 }); await sleep(300); await pM.screenshot({ path: process.env.SHOTDIR + '/pc_' + w + '.png' }); }
    await pM.setViewportSize({ width: 390, height: 844 });
  }
  await pM.click('#sb [data-sb="close"]');
  await sleep(300);
  const attTxt = await txt(pM, '#main .card:has([data-month])');
  ok(/김정비/.test(attTxt) && !/하우스A/.test(attTxt), '관리자 출퇴근 현황에 하우스맨 안 나옴');
  ok(/하우스맨/.test(await txt(pM, '#main .grid')), '관리자 카드에 「하우스맨」 표시');

  console.log('② 하우스맨 휴대폰: 출근·퇴근 버튼 없음');
  const pH = await phone(browser, db, '하우스A');
  await until(async () => (await pH.locator('[data-pick="하우스A"]').count()) === 1);
  await pH.click('[data-pick="하우스A"]');
  ok(await until(async () => (await pH.locator('.room').count()) > 0), '담당 메이드 객실 보임 (더티)');
  ok(await pH.locator('[data-att]').count() === 0, '출근하기 · 퇴근하기 · 일 바꾸기 없음');
  ok(await pH.locator('[data-mywork]').count() === 0, '「내 근무」(출퇴근 달력) 없음');
  ok(/하우스맨/.test(await txt(pH, '.hmnote')), '하우스맨 안내 한 줄');
  if (process.env.SHOTDIR) await pH.screenshot({ path: process.env.SHOTDIR + '/phone_hm.png' });

  console.log('③ 정비보조 휴대폰은 그대로');
  const pS = await phone(browser, db, '김정비');
  await until(async () => (await pS.locator('[data-pick="김정비"]').count()) === 1);
  await pS.click('[data-pick="김정비"]');
  ok(await until(async () => (await pS.locator('[data-att="in"]').count()) === 1), '정비보조는 출근하기 버튼 있음');
  ok(await pS.locator('[data-mywork]').count() === 1, '정비보조는 내 근무 있음');
  if (process.env.SHOTDIR) await pS.screenshot({ path: process.env.SHOTDIR + '/phone_sup.png' });

  console.log('④ 하우스맨 퇴사 → 목록 · hm 에서 빠짐');
  await pM.click('[data-sbopen]');
  await until(async () => (await pM.locator('#sb .sb-ptabs button').count()) === 2);
  await pM.click('#sb .sb-ptabs button:nth-child(2)');
  await pM.locator('#sb .sb-row', { hasText: '하우스B' }).click();
  await pM.selectOption('#sb [data-sbf="status"]', '퇴사');
  await pM.click('#sb [data-sb="esave"]');
  ok(await until(() => { const r = db.docs.get('sup_meta/roster'); return r && r.hm.join() === '하우스A' && r.hide.indexOf('하우스B') >= 0; }), '하우스B 퇴사 → hm 에서 빠지고 이름 목록에서 숨김');

  console.log('⑤ 오류');
  const errs = [pM, pH, pS].flatMap(p => p.errors.map(e => p.label + ': ' + e));
  ok(!errs.length, '화면 오류 0' + (errs.length ? ' → ' + errs.slice(0, 4).join(' | ') : ''));
  ok(!db.log.rejects.length, '규칙 거절 0' + (db.log.rejects.length ? ' → ' + JSON.stringify(db.log.rejects.slice(0, 2)) : ''));
  await browser.close();
  console.log('\n결과: ' + pass + ' 통과 / ' + fail + ' 실패');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
