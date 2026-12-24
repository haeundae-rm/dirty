// 같은 뜻의 결과 이름 합치기 시험 (2026-12-24) — 「작업완료」 37실 + 「세척완료」 183실 → 「세척완료」 220실, 저장된 기록은 그대로
// NODE_PATH=/opt/node22/lib/node_modules node test/run_act_merge.js [앱 폴더]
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

  const RS = require('vm').createContext({ console, Intl }); require('vm').runInContext(fs.readFileSync(path.join(APP, 'act.js'), 'utf8'), RS);
  const R = RS.actExcl.rooms;
  const act = (n, o) => Object.assign({ name: n, color: '하늘색', start: YDAY, due: '', exclText: '', memo: '', status: '진행', made: { __ts: Y }, ended: null, uid: db.BOT, at: { __ts: Y } }, o);
  const mk = (s, t, m, w) => Object.assign({ s, m: m || '', w: w || '박보조', by: '본인', at: { __ts: Y }, clientAt: { __ts: Y }, uid: db.BOT }, t ? { t } : {});
  // M1 '완료' 이름 = 작업완료 · 항목 = 세척완료 / M2 반대 / M3 둘 다 항목 + 다른 항목 / M4 작업완료만 있는 활동 (그대로여야 함)
  const SETS = {
    M1: [act('주방 수전 백화 제거', { doneName: '작업완료', items: [{ k: '1', n: '세척완료', c: '파랑' }] }), i => i < 37 ? mk('완료') : mk('이상', ['1'], i === 40 ? '물때 심함' : '', '김정비')],
    M2: [act('수전 거꾸로', { doneName: '세척 완료', items: [{ k: '1', n: '작업완료', c: '파랑' }] }), i => i < 37 ? mk('이상', ['1']) : mk('완료')],
    M3: [act('수전 항목 셋', { doneName: '', items: [{ k: '1', n: '작업완료', c: '빨강' }, { k: '2', n: '세척완료', c: '파랑' }, { k: '3', n: '교체 필요', c: '주황' }] }), i => i < 37 ? mk('이상', i < 5 ? ['1', '3'] : ['1']) : mk('이상', ['2'])],
    // M5 = 실제 활동 모양 (12/24 화면): 완료 이름 '작업완료' + 세척 완료 · 수전 교체 · 코팅 벗겨짐(활동과 같은 주황, 세척 완료와 같이 고름) + 항목 없이 이상 4실
    M5: [act('수전 실제 모양', { color: '주황', doneName: '작업완료', items: [{ k: '1', n: '세척 완료', c: '빨강' }, { k: '2', n: '수전 교체', c: '파랑' }, { k: '3', n: '코팅 벗겨짐', c: '주황' }] }),
      i => i < 37 ? mk('완료') : i < 152 ? mk('이상', ['1']) : i < 220 ? mk('이상', ['1', '3']) : i < 388 ? mk('이상', ['2']) : mk('이상', null, '메모만')],
    M4: [act('다른 활동', { doneName: '작업완료', items: [{ k: '1', n: '부품 필요', c: '빨강' }] }), i => i < 37 ? mk('완료') : mk('이상', ['1'])]
  };
  for (const id in SETS) { await db.serverWrite('acts/' + id, SETS[id][0]); for (let i = 0; i < (id === 'M5' ? 392 : 220); i++) await db.serverWrite('acts/' + id + '/marks/' + R[i], SETS[id][1](i)); }
  const raw0 = JSON.stringify([...db.docs.entries()].filter(([p]) => /^acts\/M\d\/marks/.test(p)));

  const pM = await phone(browser, db, '관리자');
  await until(async () => (await pM.locator('[data-admin-in]').count()) === 1);
  await pM.click('[data-admin-in]'); await pM.click('[data-who="소장"]').catch(() => {}); await pM.fill('#pin', db.PW); await pM.click('.panel [data-do]');
  await until(async () => (await pM.locator('.amode [data-ac="open"]').count()) === 1, 10000);
  await pM.click('.amode [data-ac="open"]');
  await until(async () => (await pM.locator('[data-ac="edit"][data-id="M4"]').count()) === 1, 8000);
  const card = async id => (await pM.locator('.ac-item', { has: pM.locator('[data-ac="edit"][data-id="' + id + '"]') }).innerText()).replace(/\s+/g, ' ');
  console.log('① 목록');
  const c1 = await card('M1'), c2 = await card('M2'), c3 = await card('M3'), c4 = await card('M4');
  ok(/세척완료 220/.test(c1) && !/작업완료|이상/.test(c1) && /처리 220 \/ 417실/.test(c1), "'완료' 이름 작업완료 + 항목 세척완료 → 세척완료 220");
  ok(/세척 완료 220/.test(c2) && !/작업완료/.test(c2), '반대로 되어 있어도 220');
  ok(/세척완료 220/.test(c3) && /교체 필요 5/.test(c3) && !/작업완료/.test(c3), '둘 다 항목이어도 220 · 다른 항목 5 그대로');
  ok(/작업완료 37/.test(c4) && /부품 필요 183/.test(c4), '작업완료만 있는 다른 활동은 그대로');
  const c5 = await card('M5');
  ok(/처리 392 \/ 417실/.test(c5) && /이상 240/.test(c5) && /세척 완료 220/.test(c5) && /수전 교체 168/.test(c5) && /코팅 벗겨짐 68/.test(c5), '세척 완료 + 코팅 벗겨짐 같이 고른 68실도 세척 완료에 셈 → 220 · 168 · 68 · 처리 392');
  const cols = await pM.locator('.ac-item', { has: pM.locator('[data-ac="edit"][data-id="M5"]') }).locator('.ac-legend .ac-dot, .ac-legend .ac-n').evaluateAll(e => e.map(x => getComputedStyle(x).backgroundColor));
  ok(cols.length === 3 && new Set(cols).size === 3, '세 가지 색이 모두 다름 ' + cols.join(' '));
  await pM.screenshot({ path: '/tmp/merge_list.png' });

  console.log('② 도면 · 수정 저장');
  await pM.click('[data-ac="act"][data-id="M1"]');
  await until(async () => (await pM.locator('.ac-map').count()) === 1);
  const mt = (await txt(pM, '.ac')).replace(/\s+/g, ' ');
  ok(/✔ 세척완료/.test(mt) && !/작업완료/.test(mt) && /물때 심함/.test(mt), "도면: '세척완료' 단추 · 메모 그대로");
  await pM.screenshot({ path: '/tmp/merge_map.png' });
  await pM.click('[data-ac="list"]');
  const saveEdit = async (id, f) => { await until(async () => (await pM.locator('[data-ac="edit"][data-id="' + id + '"]').count()) === 1); await pM.click('[data-ac="edit"][data-id="' + id + '"]'); await until(async () => (await pM.locator('#ac-done').count()) === 1); if (f) await f(); await pM.click('[data-ac="save"]'); await until(async () => (await pM.locator('[data-ac="edit"][data-id="' + id + '"]').count()) === 1); };
  await saveEdit('M1');
  ok(/세척완료 220/.test(await card('M1')) && db.docs.get('acts/M1').items.length === 1 && db.docs.get('acts/M1').doneName === '세척완료', '수정 화면에서 그대로 저장해도 220 (숨긴 항목 번호 남음)');
  await saveEdit('M1', () => pM.fill('#ac-done', '제거 완료'));
  ok(/제거 완료 220/.test(await card('M1')), '이름을 바꿔도 다시 갈라지지 않음');
  await saveEdit('M1', () => pM.fill('#ac-done', '세척완료'));
  await saveEdit('M3');
  ok(/세척완료 220/.test(await card('M3')) && /교체 필요 5/.test(await card('M3')) && db.docs.get('acts/M3').items.length === 3, '항목 셋 활동도 저장 뒤 그대로');
  ok(JSON.stringify([...db.docs.entries()].filter(([p]) => /^acts\/M\d\/marks/.test(p))) === raw0, '객실 체크 기록(날짜 · 이름 · 번호)은 하나도 안 바뀜');

  await pM.click('[data-ac="act"][data-id="M5"]');
  await until(async () => (await pM.locator('.ac-row[data-v="13"]').count()) === 1);
  const rb = R[160], fb = String(Math.floor(rb / 100));
  await pM.click('.ac-row[data-v="' + fb + '"]');
  await pM.click('[data-ac="room"][data-r="' + rb + '"]');
  ok(await pM.locator('.ac-ik button[aria-pressed="true"]').count() === 2, '객실을 누르면 세척 완료 · 코팅 벗겨짐 둘 다 켜져 있음');
  await pM.click('.ac-ik [data-v="2"]'); await pM.click('[data-ac="issave"]');
  ok(await until(() => mark(db, 'M5', rb).t.join() === '1,2,3'), '항목을 더해도 세척 완료가 안 지워짐');
  ok(await until(async () => /세척 완료 220/.test((await txt(pM, '.ac')).replace(/\s+/g, ' '))), '도면도 세척 완료 220');
  await pM.evaluate(() => { document.querySelector('.ac').scrollTop = 0; }); await pM.screenshot({ path: '/tmp/m5_map.png', fullPage: true });
  await pM.locator('.ac-tiles').screenshot({ path: '/tmp/m5_tiles.png' });
  const p5 = await pM.ctx.newPage(); await p5.goto(BASE + 'print.html?id=M5'); await until(() => p5.evaluate(() => !!window.__printed), 15000);
  const d5 = await p5.evaluate(() => { const c = document.querySelector('canvas'); return c ? c.toDataURL() : (document.querySelector('img') || {}).src; });
  if (/^data:/.test(d5 || '')) fs.writeFileSync('/tmp/m5_print.png', Buffer.from(d5.split(',')[1], 'base64')); await p5.close();

  console.log('③ 출력');
  const pr = await pM.ctx.newPage(); watch(pr);
  await pr.goto(BASE + 'print.html?id=M1');
  ok(await until(() => pr.evaluate(() => !!window.__printed), 15000), '출력');
  const du = await pr.evaluate(() => { const c = document.querySelector('canvas'); return c ? c.toDataURL() : (document.querySelector('img') || {}).src; });
  if (/^data:/.test(du || '')) fs.writeFileSync('/tmp/merge_print.png', Buffer.from(du.split(',')[1], 'base64'));

  console.log('④ 정비보조');
  const pA = await phone(browser, db, 'A');
  await until(async () => (await pA.locator('[data-pick="김정비"]').count()) === 1);
  await pA.click('[data-pick="김정비"]');
  await until(async () => (await pA.locator('[data-ac="open"]').count()) === 1, 8000);
  await pA.click('[data-ac="open"]');
  await until(async () => (await pA.locator('[data-ac="act"][data-id="M1"]').count()) === 1);
  await pA.click('[data-ac="act"][data-id="M1"]');
  await until(async () => (await pA.locator('.ac-row[data-v="31"]').count()) === 1);
  await pA.click('.ac-row[data-v="31"]'); const nr = R[R.length - 1];
  await pA.click('[data-ac="room"][data-r="' + nr + '"]');
  ok(await until(() => { const d = mark(db, 'M1', nr); return d && d.s === '완료' && d.w === '김정비'; }), '새 객실을 누르면 세척완료로 저장');
  ok(await until(async () => /세척완료 221/.test((await txt(pA, '.ac')).replace(/\s+/g, ' '))), '221실로 늘어남');
  const errs = [pM, pA, pr].flatMap(p => p.errors); ok(!errs.length, '화면 오류 없음 ' + errs.join(' / '));
  console.log('\n결과: ' + pass + ' 통과 / ' + fail + ' 실패');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
