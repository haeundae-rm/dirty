// 🔔 앱이 꺼져 있어도 더티 요청 알림 받기 (2026-11-22)
// 정비보조가 [알림 받기]를 한 번 누르면: 휴대폰 알림 허락 → sw.js 등록 → FCM 토큰 → push/{uid} {app:'dirty', name, token}
// 서버 함수 dreqPush 가 메이드 더티 요청(sup/{날짜}/req/{메이드})이 새로 오면 담당 정비보조(ws) 이름과 같은 휴대폰에 보냄
// 이름을 바꿔 고르거나 사흘이 지나면 앱을 열 때 저절로 다시 등록 (토큰 · 이름 · 3주 기준 '최근 사용' 갱신)
// 12/30 소장님 「더티요청도 마찬가지 아닌가」: 전엔 휴대폰에 적어 둔 것만 보고 「알림 켜짐」이라 했음 → 서버가 죽은 등록을 지워도 최대 사흘 켜짐으로 보이고 알림은 안 옴
//   이제 앱을 열 때와 30분마다 서버에 등록이 그대로 있는지 보고, 없거나 다르면 새로 연결 (메이드 앱 rm/app/push.js 와 같은 방식)
const VER = '2027.01.02-3';
const KEY = 'dust_push', AGAIN = 3 * 24 * 3600e3, CHECK = 30 * 60e3, MISS = 'dust_push_miss', LAG = 2 * 60e3, BURST = 5 * 60e3, SURE = 3 * 60e3;

export function initPush(store) {
  let uid = '', busy = false, err = '', tried = 0, checked = 0;
  const ls = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { return {}; } };
  const save = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} };
  const ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/.test(ua);
  const standalone = () => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } };
  const can = () => 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
  const perm = () => (can() ? Notification.permission : 'none');
  const redraw = () => { try { if (typeof window.render === 'function') window.render(); } catch (e) {} };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const late = (p, ms, msg) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(msg)), ms))]);
  // fresh = 죽은 구독을 버리고 새로 (그냥 부르면 Firebase 가 휴대폰에 적어 둔 옛 토큰을 그대로 돌려줄 수 있음)
  async function register(name, fresh) {
    const reg = await navigator.serviceWorker.register('sw.js');
    await late(navigator.serviceWorker.ready, 20000, '알림 준비가 늦어요. 앱을 닫았다 다시 열어 주세요');
    if (fresh) { const sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe().catch(() => {}); }
    let tok;
    try { tok = await late(store.pushToken(reg), 20000, '알림 등록이 늦어요. 인터넷 연결을 확인해 주세요'); }
    catch (e) { if (navigator.onLine !== false && !fresh) save(Object.assign(ls(), { dead: 1 })); throw e; }
    if (!tok) throw new Error('이 휴대폰 브라우저는 알림을 지원하지 않아요');
    await Promise.race([
      store.set('push/' + uid, { app: 'dirty', name, token: tok, at: store.SERVER_TIME, ua: ua.slice(0, 200), ver: VER }),
      new Promise((_, no) => setTimeout(() => no(new Error('저장이 늦어요. 인터넷 연결을 확인해 주세요')), 15000))
    ]);
    save({ uid, name, at: Date.now(), tok: tok.slice(-12) }); checked = Date.now();
  }
  // 서버에 이 휴대폰 등록이 그대로 있나: 'ok' / 'gone'(서버가 지움 = 죽은 등록) / 'diff'(휴대폰 구독이 없거나 이름 · 토큰이 다름)
  async function look(name) {
    const d = await late(store.get('push/' + uid, true), 15000, '확인이 늦어요');
    if (!d || !d.token) return 'gone';
    const reg = await late(navigator.serviceWorker.ready, 15000, '확인이 늦어요'), sub = await reg.pushManager.getSubscription();
    return sub && d.name === name && d.token.slice(-12) === ls().tok ? 'ok' : 'diff';
  }

  // 📭 못 받은 더티 요청 알림 찾기 (12/30, rm/app/push.js 와 같은 방식): 서버가 보낸 번호(dreq_sent/{uid}.sids) 중 이 휴대폰 sw.js 가 못 받은 것을 최근 것부터 이어서 셈
  //   → dreq_miss/{uid} { name, miss } (수가 바뀔 때만). 2번 이상이면 허브 첫 화면에 이름. 하나라도 받으면 0. 규칙 v64 전이면 읽기 거절 → 조용히 넘어감
  //   2027-01-02 소장님 「알림이 잘 온다는데 경고에 뜬다」 (메이드 앱과 똑같이):
  //     ① 받은 표시를 남기는 sw.js 가 이 휴대폰에서 돌기 시작한 때(sw 가 적어 둔 __sw/2)부터만 셈  ② 5분 안에 몰려 온 것은 한 번으로
  //     ③ 2번 이상이어도 3분 넘게 지나 다시 봐도 그대로일 때만 알림  ④ 하나라도 받으면 그 자리에서 0
  let who = '', gen = 0;
  const mGet = () => { let M = {}; try { M = JSON.parse(localStorage.getItem(MISS) || '{}') || {}; } catch (e) {} return { n: M.n || 0, sus: M.sus || 0 }; };
  const mPut = M => { try { localStorage.setItem(MISS, JSON.stringify(M)); } catch (e) {} };
  const mSend = async (name, n) => { await store.set('dreq_miss/' + uid, { name, miss: n, at: store.SERVER_TIME, ua: ua.slice(0, 200), ver: VER }); mPut({ n, sus: 0 }); };
  async function missed(name) {
    const g0 = gen, M = mGet(), reg = await late(navigator.serviceWorker.ready, 15000, '확인이 늦어요'), c = await caches.open('dreq-push');
    const mark = await (await caches.open('dreq-push-sw')).match(new URL('__sw/2', reg.scope).href), since = mark ? Number(await mark.text()) || 0 : 0;
    let n = 0;
    if (since) {
      const d = await store.get('dreq_sent/' + uid, true), L = (d && Array.isArray(d.sids) ? d.sids : []).map(String).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
      const got = {}; (await c.keys()).forEach(r => { got[r.url.split('/').pop()] = 1; });
      for (let i = L.length - 1, head = 0; i >= 0; i--) {
        const t = parseInt(L[i], 10);
        if (got[L[i]] || t < since) break;
        if (t >= Date.now() - LAG) continue;   // 방금 보낸 것은 아직 모름
        if (!head || head - t > BURST) { n++; head = t; }
      }
    }
    if (g0 !== gen) return;   // 세는 사이에 알림이 도착함
    if (n >= 2 && M.n < 2) {
      if (!M.sus) { mPut({ n: M.n, sus: Date.now() }); setTimeout(() => missed(name).catch(() => {}), SURE + 1000); return; }
      if (Date.now() - M.sus < SURE) return;
    } else if (M.sus && n < 2) mPut({ n: M.n, sus: 0 });
    if (n !== M.n) await mSend(name, n);
  }
  // sw.js 가 알림을 받았다고 알려 주면 (앱이 열려 있을 때) 바로 경고를 지움
  function gotOne() { gen++; const M = mGet(); if (M.sus) mPut({ n: M.n, sus: 0 }); if (M.n && uid && who) mSend(who, 0).catch(e => console.warn('못 받은 알림 지우기 실패', e)); }
  if (can() && navigator.serviceWorker.addEventListener) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.dreqGot) gotOne(); });

  const P = {
    // 근무자 화면 맨 위(출근 카드 아래)에 넣을 한 줄. 켜져 있으면 작은 표시만
    view(name) {
      if (!name) return '';
      if (!can()) {
        return ios && !standalone()
          ? '<div class="pushc off"><b>🔔 앱이 꺼져 있을 때도 더티 요청 알림을 받으려면</b><span>아이폰은 사파리 공유(⬆️) → \'홈 화면에 추가\'로 연 앱에서만 알림이 돼요.</span></div>'
          : '';
      }
      const L = ls(), p = perm();
      if (p === 'granted' && L.uid === uid && L.name === name) { P.sync(name); return '<p class="pushok">🔔 더티 요청 알림 켜짐 (앱이 꺼져 있어도 울려요)</p>'; }
      if (p === 'granted' && uid) P.sync(name);
      if (p === 'granted' && (busy || !uid) && !err) return '<p class="pushok">🔔 더티 요청 알림을 연결하는 중이에요…</p>';
      if (p === 'denied') return '<div class="pushc off"><b>🔕 이 휴대폰은 알림이 막혀 있어요</b><span>크롬 주소창 왼쪽 아이콘(또는 ⋮ → 설정 → 사이트 설정 → 알림)에서 이 사이트 알림을 \'허용\'으로 바꾼 뒤 다시 눌러 주세요.</span><button data-push-on="1">다시 확인</button></div>';
      return '<div class="pushc"><b>🔔 더티 요청 알림 받기</b><span>메이드가 더티를 요청하면 앱이 꺼져 있어도 휴대폰이 울려요. 한 번만 누르고 \'허용\'을 눌러 주세요.</span>' +
        (err ? '<em>' + esc(err) + '</em>' : '') +
        '<button data-push-on="1"' + (busy ? ' disabled' : '') + '>' + (busy ? '켜는 중…' : '알림 받기') + '</button></div>';
    },
    // 버튼 누름 (허락 창은 누른 순간에 바로 열어야 해서 await 전에 부름)
    enable(name) {
      if (busy || !name || !can()) return;
      busy = true; err = ''; redraw();
      const ask = Notification.permission === 'granted' ? Promise.resolve('granted') : Notification.requestPermission();
      return Promise.resolve(ask).then(async p => {
        if (p !== 'granted') { err = p === 'denied' ? '' : '\'허용\'을 눌러야 알림을 받을 수 있어요'; return; }
        if (!uid) throw new Error('잠시 후 다시 눌러 주세요 (로그인 중)');
        await register(name, !!ls().dead);
      }).catch(e => { err = (e && e.message) || '알림을 켜지 못했어요'; }).then(() => { busy = false; redraw(); });
    },
    // 허락된 휴대폰: 이름 · 로그인이 바뀌었거나 사흘 지났으면 조용히 다시 등록
    sync(name) {
      if (busy || !uid || !name || perm() !== 'granted') return;
      who = name;
      const L = ls(), now = Date.now(), go = fresh => { tried = Date.now(); busy = true; register(name, fresh).then(() => { err = ''; }, e => { err = (e && e.message) || '알림을 연결하지 못했어요'; }).then(() => { busy = false; redraw(); }); };
      if (L.uid === uid && L.name === name && !L.dead) {
        if (now - checked < CHECK) return;
        checked = now; busy = true;
        look(name).then(r => {
          busy = false;
          missed(name).catch(e => console.warn('못 받은 알림 확인 실패', e));
          if (r === 'ok' && now - (L.at || 0) < AGAIN) return;
          if (r !== 'ok') save({ dead: r === 'gone' ? 1 : 0 });
          go(r === 'gone'); redraw();
        }, () => { busy = false; checked = now - CHECK + 60e3; });   // 인터넷이 안 되면 그대로 두고 1분 뒤 다시 확인
        return;
      }
      if (now - tried < 60e3) return;   // 실패했으면 1분 뒤에 다시 (화면 그릴 때마다 되풀이 안 하게)
      go(!!L.dead);
    },
    _state: () => ({ uid, busy, err, perm: perm(), local: ls() })
  };
  store.onUser(u => { uid = u ? u.uid : ''; });
  window.SupPush = P;
  return P;
}
