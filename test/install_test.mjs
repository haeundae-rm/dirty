// 앱 설치 페이지(install/) 시험: node test/install_test.mjs — 휴대폰 · 브라우저별 단추 주소, 크롬 설치 흐름, 가로 넘침
import { createRequire } from 'module';
import http from 'http';
import fs from 'fs';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', jpg: 'image/jpeg' };
const srv = http.createServer((q, r) => { let f = path.join(ROOT, new URL(q.url, 'http://x').pathname); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(e ? '' : d); }); });
await new Promise(r => srv.listen(8792, r));
const PCI = /pc: true/.test(fs.readFileSync(path.join(ROOT, 'install/index.html'), 'utf8'));   // 컴퓨터에도 설치하는 앱인지
const L='Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) ';
const I='Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ';
const UA={kakaoA:L+'Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36; KAKAOTALK 2610650',samsung:L+'SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36',chrome:L+'Chrome/143.0.0.0 Mobile Safari/537.36',
kakaoI:I+'Mobile/15E148 KAKAOTALK 26.5.0',safari18:I+'Version/18.6 Mobile/15E148 Safari/604.1',safari26:I+'Version/26.1 Mobile/15E148 Safari/604.1',crios:I+'CriOS/143.0.0.0 Mobile/15E148 Safari/604.1',naverI:I+'Mobile/15E148 NAVER(inapp; search; 2000)',win:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'};
const U='http://localhost:8792/install/';let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad++};
(async()=>{const b=await chromium.launch();
const mk=async(k,w=390,h=844,scale=2)=>{const c=await b.newContext({userAgent:UA[k],viewport:{width:w,height:h},deviceScaleFactor:scale,isMobile:!!UA[k]&&k!=='win',hasTouch:!!UA[k]&&k!=='win',serviceWorkers:'block',locale:'ko-KR'});if (!process.env.SHOT) await c.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());   // 글꼴은 사진 찍을 때만 (인터넷이 느려도 시험이 멈추지 않게)
const p=await c.newPage();p.on('pageerror',e=>ok(false,k+' error '+e.message));return p};
const fin=async(p,n)=>{const o=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);ok(o[0]<=o[1],n+' 가로 넘침 없음 '+o);await p.locator('.shots img').evaluateAll(a=>a.forEach(i=>i.loading='eager'));if (process.env.SHOT) { await p.waitForTimeout(300); await p.screenshot({ path: process.env.SHOT + '/o_' + n + '.png', fullPage: true }); }};
const simple=async(k,fn,w,n,q='')=>{const p=await mk(k,w);await p.goto(U+q);await p.waitForTimeout(1000);await fn(p);await fin(p,n||k);await p.context().close()};
const href=p=>p.locator('#go').getAttribute('href');
const jobs=[
simple('samsung',async p=>{const h=await href(p);ok(h.startsWith('intent://localhost:8792/install/#Intent;scheme=https;package=com.android.chrome;')&&h.includes(encodeURIComponent(U+'?nochrome=1')),'삼성 → 크롬 주소');}),
simple('samsung',async p=>{ok(await p.locator('#store').isVisible(),'크롬 없음 안내');},390,'nochrome','?nochrome=1'),
simple('kakaoA',async p=>ok((await href(p)).startsWith('intent://'),'카톡(갤럭시) → 크롬')),
simple('kakaoI',async p=>ok((await href(p))==='kakaotalk://web/openExternal?url='+encodeURIComponent(U),'카톡(아이폰) → 사파리')),
simple('safari18',async p=>ok(await p.locator('.steps li').count()===4,'사파리 순서')),
simple('safari26',async p=>ok(await p.locator('.steps li').count()===5,'사파리26 순서')),
simple('crios',async p=>ok(await p.locator('.steps').innerText().then(t=>t.includes('주소창 오른쪽')),'아이폰 크롬')),
simple('naverI',async p=>ok(await p.locator('#copy').isVisible(),'네이버 앱 주소 복사')),
...[320,360,412,768].map(w=>simple('chrome',async p=>ok(await p.locator('#inst').isVisible(),'크롬 단추 '+w),w,'chrome'+w)),
...[1000,1093,1288,1440].map(w=>simple('win',async p=>{ok(await p.locator('.qr svg').isVisible(),'PC QR '+w);ok((await p.locator('#inst').count()===1)===PCI,'PC 설치 단추 '+PCI)},w,'pc'+w)),
...(PCI ? ['chrome', 'win'] : ['chrome']).map(K => (async()=>{ // 크롬 전체 흐름 (시계를 돌려 봄)
 const p=await mk(K);await p.clock.install();await p.goto(U);
 const fire=(o)=>p.evaluate(o=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=()=>{window.__n=(window.__n||0)+1;return Promise.resolve()};e.userChoice=Promise.resolve({outcome:o});window.dispatchEvent(e)},o);
 await p.locator('#inst').click();ok((await p.locator('#act').innerText()).includes('설치 준비 중'),'준비 중 표시');await p.clock.runFor(12000);
 await fire('dismissed');ok((await p.locator('#act').innerText()).includes('준비됐어요'),'준비되면 단추');await p.locator('#inst').click();await p.clock.runFor(100);
 ok((await p.locator('#act').innerText()).includes('취소했어요')&&await p.evaluate(()=>__n)===1,'취소 → 다시');
 await fire('accepted');await p.locator('#inst').click();await p.clock.runFor(100);ok((await p.locator('#act').innerText()).includes('설치하고 있어요'),'설치 중');
 await p.evaluate(()=>window.dispatchEvent(new Event('appinstalled')));ok((await p.locator('#act').innerText()).includes('설치가 끝났어요'),'설치 끝');await p.clock.runFor(500);await fin(p,'done_'+K);
 const q=await mk(K);await q.clock.install();await q.goto(U);await q.locator('#inst').click();await q.clock.runFor(55000);ok((await q.locator('#act').innerText()).includes('이미 설치되어'),'신호 안 오면 메뉴 안내');await fin(q,'manual_'+K);
 // 한참 뒤 눌러도 잠깐 기다림
 const r=await mk(K);await r.clock.install();await r.goto(U);await r.clock.runFor(90000);await r.locator('#inst').click();ok((await r.locator('#act').innerText()).includes('준비 중'),'늦게 눌러도 기다림');
})())
];
await Promise.all(jobs);await b.close();srv.close();console.log(bad?'실패 '+bad:'모두 통과');process.exit(bad?1:0)})()
