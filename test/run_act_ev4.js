// 4층 고객용 엘베홀 덤 칸(410) 시험 (2026-12-17) — 객실 활동에 4층 엘베홀 한 칸 넣기
// (원본: run_act_corr.js 머리): 층마다 8호 앞 · 고객용 엘베홀 · 12호 앞 3칸 (예: 복도 에어컨 정비)
// NODE_PATH=/opt/node22/lib/node_modules node test/run_act_corr.js [앱 폴더]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { make } = require('./fakedb');
const APP = process.argv[2] || path.join(__dirname, '..', 'out', 'app');
const ROOT = '/home/claude/dirty';
const BASE = 'https://haeundae-rm.github.io/dirty/app/';
const API = 'https://script.google.com/macros/s/AKfycbyPvhvScAcDfGqyxdK9pvr8vtewfjAkHsbRBiN04GCNbzE4HL_zZHODWPPb4xUHQb0LCw/exec';
const fmt = (d, f) => { const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).reduce((o, x) => (o[x.type] = x.value, o), {}); return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute); };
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
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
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
      if (rel.startsWith('app/')) { rel = rel.slice(4) || 'index.html'; file = rel === 'store.js' ? path.join(__dirname, 'fake_store.js') : path.join(APP, rel); if (rel === 'version.json' && opts && opts.ver) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ v: opts.ver }) }); }
      else file = path.join(ROOT, rel || 'index.html');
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
const rows = (db, f) => [...db.docs.entries()].filter(([p]) => p.startsWith('sup/' + DAY + '/rows/')).map(([p, d]) => Object.assign({ id: p.split('/').pop() }, d)).filter(f || (() => true));
const mark = (db, id, r) => db.docs.get('acts/' + id + '/marks/' + r);
const txt = (page, sel) => page.locator(sel).first().innerText().catch(() => '');
(async () => {
  const browser = await chromium.launch();
  const db = make();
  const Y = Date.now() - 864e5;
  await db.serverWrite('sup/' + DAY, { date: DAY, plan: PLAN, sig: 'x' });
  await db.serverWrite('sup_meta/names', { names: ['김정비', '박보조', '이기타'], lastDate: DAY, day: DAY });
  await db.serverWrite('sup_meta/relay', { ok: true, err: '', ver: 't', at: { __ts: Date.now() } });
  await db.serverWrite('acts/A1', { name: '이불장 점검', color: '민트', start: YDAY, due: '', exclText: '', memo: '', status: '진행', made: { __ts: Y }, ended: null, uid: db.BOT, at: { __ts: Y } });


  await db.serverWrite('acts/A261216-1', { name: '시스템 에어컨 정비 (복도 구간)', color: '민트', start: YDAY, due: '', exclText: '1-7호, 9호, 11-12호, 14-17호, 2901, 3001, 3002, 3101, 3102', memo: '7~8호 구간 / 고객엘레베이터 구간 / 12~13호 구간 에어컨 정비', status: '진행', made: { __ts: Y }, ended: null, uid: db.BOT, at: { __ts: Y } });
  console.log('① 관리자: 객실 활동 수정 → 도면에서 4층 엘베홀 넣기');
  const pM = await phone(browser, db, '관리자');
  await until(async () => (await pM.locator('[data-admin-in]').count()) === 1);
  await pM.click('[data-admin-in]'); await pM.click('[data-who="소장"]').catch(() => {}); await pM.fill('#pin', db.PW); await pM.click('.panel [data-do]');
  await until(async () => (await pM.locator('.amode [data-ac="open"]').count()) === 1, 10000);
  await pM.click('.amode [data-ac="open"]');
  await until(async () => (await pM.locator('[data-ac="edit"][data-id="A261216-1"]').count()) === 1, 8000);
  const lt = (await txt(pM, '.ac')).replace(/\s+/g, ' ');
  ok(/처리 0 \/ 77실/.test(lt) && /처리 0 \/ 417실/.test(lt), '처음: 에어컨 77실 · 이불장 417실 (기존 그대로)');
  await pM.click('[data-ac="edit"][data-id="A261216-1"]');
  await until(async () => (await pM.locator('[data-ac="pick"]').count()) === 1);
  ok(/대상 77실/.test(await txt(pM, '#ac-exsum')), '수정 화면 대상 77실');
  await pM.click('[data-ac="pick"]');
  await until(async () => (await pM.locator('#pk .pc[data-r="410"]').count()) === 1);
  ok(/엘베/.test(await txt(pM, '#pk .pc[data-r="410"]')) && await pM.locator('#pk .pc[data-r="410"].x').count() === 1, "도면 4층 10호 자리에 '엘베' 칸 (처음엔 제외)");
  await pM.locator('#pk .pc[data-r="410"]').scrollIntoViewIfNeeded();
  await pM.screenshot({ path: '/tmp/ev4_pick.png' });
  await pM.click('#pk .pc[data-r="410"]');
  ok(await until(async () => /대상\s*78\s*실/.test(await txt(pM, '#pk-sum'))), '누르면 대상 78실');
  await pM.click('[data-ac="pkdone"]');
  ok(await until(async () => /대상 78실/.test(await txt(pM, '#ac-exsum'))) && /\+410/.test(await pM.locator('#ac-excl').inputValue()), "제외 글에 '+410'");
  await pM.click('[data-ac="save"]');
  ok(await until(() => { const d = db.docs.get('acts/A261216-1'); return d && /\+410/.test(d.exclText); }), '저장');
  ok(await until(async () => /처리 0 \/ 78실/.test((await txt(pM, '.ac')).replace(/\s+/g, ' '))), '목록 78실');

  console.log('② 정비보조: 4층 엘베홀 체크');
  const pA = await phone(browser, db, 'A');
  await until(async () => (await pA.locator('[data-pick="김정비"]').count()) === 1);
  await pA.click('[data-pick="김정비"]');
  await until(async () => (await pA.locator('[data-ac="open"]').count()) === 1, 8000);
  await pA.click('[data-ac="open"]');
  await until(async () => (await pA.locator('[data-ac="act"][data-id="A261216-1"]').count()) === 1);
  await pA.click('[data-ac="act"][data-id="A261216-1"]');
  await until(async () => (await pA.locator('.ac-row[data-v="4"]').count()) === 1);
  await pA.click('.ac-row[data-v="4"]');
  await until(async () => /4층/.test(await txt(pA, '.ac-fh')));
  const t4 = await pA.locator('.ac-tiles button.ac-t').allInnerTexts();
  ok(t4.length === 3 && /408/.test(t4[0]) && /대상 아님/.test(t4[1]) && /엘베홀/.test(t4[2]), '4층 칸: 408 · (409 대상 아님) · 엘베홀 ' + JSON.stringify(t4));
  ok(/4층\s*0\s*\/\s*2/.test(await txt(pA, '.ac-fh')), '4층 0 / 2');
  await pA.click('.ac-t[data-r="410"]');
  ok(await until(() => { const m = mark(db, 'A261216-1', '410'); return m && m.s === '완료'; }), 'marks/410 완료 저장 (규칙 통과)');
  await sleep(400); await pA.evaluate(() => { const a = document.querySelector('.ac'); if (a) a.scrollTop = 0; });
  await pA.screenshot({ path: '/tmp/ev4_phone.png', fullPage: true });

  console.log('③ 출력');
  const pr = await pM.ctx.newPage(); watch(pr); pr.label = '출력';
  await pr.goto(BASE + 'print.html?id=A261216-1');
  ok(await until(() => pr.evaluate(() => !!window.__printed), 15000), '출력');
  const pd = await pr.evaluate(() => ({ t: D.stats.target, p: D.stats.proc, has: D.rooms.indexOf('410') >= 0 }));
  ok(pd.t === 78 && pd.p === 1 && pd.has, '출력 78 · 처리 1 · 410 칸 ' + JSON.stringify(pd));
  const durl = await pr.evaluate(() => typeof png === 'string' ? png : '');
  if (durl) fs.writeFileSync('/tmp/ev4_print.png', Buffer.from(durl.split(',')[1], 'base64'));
  await pr.goto(BASE + 'print.html?id=A1');
  ok(await until(() => pr.evaluate(() => !!window.__printed), 15000), '이불장 출력');
  const p1 = await pr.evaluate(() => ({ t: D.stats.target, has: D.rooms.indexOf('410') >= 0 }));
  ok(p1.t === 417 && !p1.has, '다른 활동(이불장) 출력엔 410 없음 · 417 ' + JSON.stringify(p1));

  const errs = [pA, pM, pr].flatMap(p => p.errors.map(e => p.label + ': ' + e));
  ok(!errs.length, '화면 오류 0' + (errs.length ? ' → ' + errs.slice(0, 5).join(' | ') : ''));
  ok(!db.log.rejects.filter(r => /^acts\//.test(r.path)).length, '규칙 거절 0 ' + JSON.stringify(db.log.rejects.map(r => r.path + ':' + r.why)));
  await browser.close();
  console.log('\n결과: ' + pass + ' 통과 / ' + fail + ' 실패');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
