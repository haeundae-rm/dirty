// 복도 구역 활동 시험 (2026-12-17): 층마다 8호 앞 · 고객용 엘베홀 · 12호 앞 3칸 (예: 복도 에어컨 정비)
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

  console.log('① 관리자: 복도 구역 활동 만들기');
  const pM = await phone(browser, db, '관리자');
  await until(async () => (await pM.locator('[data-admin-in]').count()) === 1);
  await pM.click('[data-admin-in]'); await pM.click('[data-who="소장"]').catch(() => {}); await pM.fill('#pin', db.PW); await pM.click('.panel [data-do]');
  await until(async () => (await pM.locator('.amode [data-ac="open"]').count()) === 1, 10000);
  await pM.click('.amode [data-ac="open"]');
  await until(async () => (await pM.locator('[data-ac="new"]').count()) === 1);
  await pM.click('[data-ac="new"]');
  await pM.fill('#ac-name', '복도 에어컨 정비');
  ok(await pM.locator('[data-ac="kind"]').count() === 2 && await pM.locator('[data-ac="pick"]').count() === 1, '대상 고르기 버튼 2개 (객실 / 복도 구역), 처음엔 객실');
  await pM.click('[data-ac="kind"][data-v="복도"]');
  ok(await pM.locator('#ac-name').inputValue() === '복도 에어컨 정비', '종류를 바꿔도 적은 이름 유지');
  ok(await pM.locator('[data-ac="pick"]').count() === 0 && /80곳/.test(await txt(pM, '#ac-exsum')), "복도: 도면 고르기 없음 · '대상 80곳'");
  await pM.fill('#ac-excl', '30-31층');
  ok(await until(async () => /대상 76곳 · 제외 4곳/.test(await txt(pM, '#ac-exsum'))), "'30-31층' 빼면 대상 76곳 (12호 없는 층이라 2곳씩)");
  await pM.fill('#ac-excl', '');
  await pM.fill('#ac-done', '정비 완료');
  await pM.click('[data-ac="save"]');
  const CID = 'A' + DAY.slice(2).replace(/-/g, '') + '-1';
  ok(await until(() => { const d = db.docs.get('acts/' + CID); return d && d.kind === '복도' && d.name === '복도 에어컨 정비'; }), '문서 kind = 복도');
  ok(await until(async () => /복도 구역 · 처리 0 \/ 80곳/.test((await txt(pM, '.ac')).replace(/\s+/g, ' '))), "목록: '🚪 복도 구역 · 처리 0 / 80곳'");
  ok(/처리 0 \/ 417실/.test((await txt(pM, '.ac')).replace(/\s+/g, ' ')), '기존 객실 활동은 그대로 417실');

  console.log('② 정비보조: 칸 체크');
  const pA = await phone(browser, db, 'A');
  await until(async () => (await pA.locator('[data-pick="김정비"]').count()) === 1);
  await pA.click('[data-pick="김정비"]');
  await until(async () => (await pA.locator('[data-ac="open"]').count()) === 1, 8000);
  await pA.click('[data-ac="open"]');
  await until(async () => (await pA.locator('[data-ac="act"][data-id="' + CID + '"]').count()) === 1);
  await pA.click('[data-ac="act"][data-id="' + CID + '"]');
  ok(await until(async () => /31층/.test(await txt(pA, '.ac-fh'))), '처음 층 = 31층 (위에서부터)');
  const tl = await pA.locator('.ac-tiles.z3 button.ac-t').allInnerTexts();
  ok(tl.length === 2 && /3108호 앞/.test(tl[0]) && /고객용 엘베홀/.test(tl[1]), '31층 = 3108호 앞 · 엘베홀 2칸 (3112호 없음) ' + JSON.stringify(tl));
  ok(await pA.locator('.ac-map button.ac-row').count() === 28 && await pA.locator('.ac-map button.ac-row').first().locator('.c').count() === 3, '전체 도면 28줄 × 3칸');
  await pA.click('.ac-t[data-r="3191"]');
  ok(await until(() => { const m = mark(db, CID, '3191'); return m && m.s === '완료' && m.w === '김정비'; }), '31F 8호 앞 → marks/3191 완료 (규칙 통과)');
  await pA.click('.ac-t[data-r="3192"]');
  ok(await until(async () => /31층 2 \/ 2/.test((await txt(pA, '.ac-fh')).replace(/\s+/g, ' '))), '31층 2 / 2');
  ok(/처리 2 \/ 80곳/.test((await txt(pA, '.ac-sum')).replace(/\s+/g, ' ')), '처리 2 / 80곳');
  await pA.click('.ac-row[data-v="12"]');
  await until(async () => /12층/.test(await txt(pA, '.ac-fh')));
  const t12 = await pA.locator('.ac-tiles.z3 button.ac-t').allInnerTexts();
  ok(t12.length === 3 && /1208호 앞/.test(t12[0]) && /1212호 앞/.test(t12[2]), '12층 = 1208호 앞 · 엘베홀 · 1212호 앞 ' + JSON.stringify(t12));
  await pA.click('.ac-row[data-v="4"]');
  await until(async () => /4층/.test(await txt(pA, '.ac-fh')));
  await pA.click('[data-ac="mode"][data-v="issue"]');
  await pA.click('.ac-t[data-r="492"]');
  ok(await until(async () => /4F 고객용 엘베홀 · 이상 있음/.test(await txt(pA, '.ac-pop'))), "이상 창 제목 '4F 고객용 엘베홀'");
  await pA.fill('#ac-memo', '필터 파손'); await pA.click('[data-ac="issave"]');
  ok(await until(() => { const m = mark(db, CID, '492'); return m && m.s === '이상' && m.m === '필터 파손'; }), '492 이상 저장');
  ok(await until(async () => /4F 고객용 엘베홀/.test(await txt(pA, '.ac'))), '이상 목록에 4F 고객용 엘베홀');
  await pA.click('[data-ac="mode"][data-v="done"]');
  await pA.click('.ac-row[data-v="4"]');
  await sleep(600); await pA.evaluate(() => { const a = document.querySelector('.ac'); if (a) a.scrollTop = 0; }); await sleep(300);
  await pA.screenshot({ path: '/tmp/corr_phone.png', fullPage: true });

  console.log('③ 출력');
  const pr = await pM.ctx.newPage(); watch(pr); pr.label = '출력';
  await pr.goto(BASE + 'print.html?id=' + CID);
  ok(await until(() => pr.evaluate(() => !!window.__printed), 15000), '출력 그림 완성');
  const pd = await pr.evaluate(() => D && { t: D.stats.target, p: D.stats.proc, i: D.stats.issue, crop: window.__crop });
  ok(pd && pd.t === 80 && pd.p === 3 && pd.i === 1 && pd.crop && pd.crop.c1 === 2 && !pd.crop.crop, '출력 숫자 80 · 처리 3 · 이상 1 · 3열 ' + JSON.stringify(pd));
  const durl = await pr.evaluate(() => typeof png === 'string' ? png : '');
  if (durl) fs.writeFileSync('/tmp/corr_print.png', Buffer.from(durl.split(',')[1], 'base64'));

  console.log('④ 관리자 화면');
  await pM.click('.ac-top [data-ac="list"]').catch(() => {});
  await until(async () => (await pM.locator('[data-ac="act"][data-id="' + CID + '"]').count()) === 1);
  await pM.click('[data-ac="act"][data-id="' + CID + '"]');
  ok(await until(async () => /층별 진도/.test(await txt(pM, '.ac')) && /김정비\s*3곳/.test(await txt(pM, '.ac'))), "현황 상세: 사람별 '김정비 3곳'");
  await pM.click('.ac-top [data-ac="list"]');
  await until(async () => (await pM.locator('[data-ac="edit"][data-id="' + CID + '"]').count()) === 1);
  await pM.click('[data-ac="edit"][data-id="' + CID + '"]');
  ok(await until(async () => /복도 구역/.test(await txt(pM, '.ac'))) && await pM.locator('[data-ac="kind"]').count() === 0, '수정 화면: 종류는 보기만');
  await pM.fill('#ac-memo2', '필터 청소 포함'); await pM.click('[data-ac="save"]');
  ok(await until(() => { const d = db.docs.get('acts/' + CID); return d && d.memo === '필터 청소 포함' && d.kind === '복도'; }), '수정 저장 뒤에도 kind = 복도');
  await pM.screenshot({ path: '/tmp/corr_admin.png', fullPage: true });

  console.log('⑥ 오류');
  const errs = [pA, pM, pr].flatMap(p => p.errors.map(e => p.label + ': ' + e));
  ok(!errs.length, '화면 오류 0' + (errs.length ? ' → ' + errs.slice(0, 5).join(' | ') : ''));
  ok(!db.log.rejects.filter(r => /^acts\//.test(r.path)).length, '규칙 거절 0 ' + JSON.stringify(db.log.rejects.map(r => r.path + ':' + r.why)));
  await browser.close();
  console.log('\n결과: ' + pass + ' 통과 / ' + fail + ' 실패');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
