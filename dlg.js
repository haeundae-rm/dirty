/* 앱 안의 확인 창 (2026-12-06 소장님 디자인 결정 15번) — 브라우저 회색 창(confirm · alert · prompt) 대신
   UI.ask(글, {ok, cancel, danger}) → true/false · UI.say(글) → 닫으면 끝 · UI.input(글, 기본값) → 글 또는 null
   지우기 · 삭제처럼 되돌릴 수 없는 일은 빨간 단추 (글에 '지울/지우/삭제/초기화'가 있으면 저절로)
   UI.toast(글, {bad, bottom}) = 알림 한 줄 (16번 결정: 아래 가운데 · 성공 남색 · 실패 빨강은 눌러야 닫힘, 글에 '못 했어요 · 실패 · 오류'가 있으면 저절로 빨강)
   Enter = 확인 · Esc = 취소. 자동 시험(navigator.webdriver)에서는 예전 브라우저 창을 그대로 씀 (시험이 누르는 방식 그대로) */
(function () {
  if (window.UI && window.UI.ask) return;
  const native = () => navigator.webdriver && !window.__dlgReal;
  const css = '.uid-bg{position:fixed;inset:0;z-index:2147483000;background:rgba(16,35,63,.42);display:flex;align-items:center;justify-content:center;padding:16px;font-family:"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif}' +
    '.uid{background:#fff;color:#111827;border-radius:16px;box-shadow:0 18px 50px rgba(16,35,63,.28);width:100%;max-width:400px;padding:20px 20px 16px;display:flex;flex-direction:column;gap:10px;max-height:calc(100vh - 32px);overflow:auto}' +
    '.uid b{font-size:17px;font-weight:800;line-height:1.4;word-break:keep-all;overflow-wrap:anywhere}' +
    '.uid p{margin:0;font-size:14px;line-height:1.55;color:#4B5563;white-space:pre-wrap;word-break:keep-all;overflow-wrap:anywhere}' +
    '.uid input{font:inherit;font-size:16px;border:1.5px solid #E0E5EC;border-radius:12px;padding:10px 12px;width:100%;box-sizing:border-box}.uid input:focus{outline:3px solid #C8A96A55;border-color:#1D3A6E}' +
    '.uid .bt{display:flex;gap:8px;margin-top:6px}.uid .bt button{flex:1;min-height:46px;border-radius:12px;font-weight:700;font-size:15px;font-family:inherit;cursor:pointer;border:1.5px solid #E0E5EC;background:#fff;color:#111827}' +
    '.uid .bt .ok{background:#1D3A6E;border-color:#1D3A6E;color:#fff}.uid .bt .ok.r{background:#B23A48;border-color:#B23A48}' +
    '.uid .bt button:focus-visible{outline:3px solid #C8A96A;outline-offset:2px}' +
    '.uit{position:fixed;left:50%;transform:translateX(-50%);z-index:2147482000;max-width:min(92vw,560px);background:#10233F;color:#fff;padding:11px 18px;border-radius:12px;font:700 15px/1.45 "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;box-shadow:0 10px 30px rgba(16,35,63,.25);white-space:pre-wrap;word-break:keep-all;overflow-wrap:anywhere;text-align:center}' +
    '.toast.bad{background:#B23A48!important;color:#fff!important;pointer-events:auto!important;cursor:pointer;opacity:1}.toast.bad:after{content:\"  ✕\";opacity:.85}' +
    '.uit.bad{background:#B23A48;cursor:pointer;padding-right:38px}.uit.bad:after{content:"✕";position:absolute;right:13px;top:50%;transform:translateY(-50%);opacity:.85}';
  let st = null, q = Promise.resolve();
  const ensure = () => { if (!st && document.head) { st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); } };
  ensure();
  function open(kind, msg, o) {
    o = o || {};
    ensure();
    const s = String(msg == null ? '' : msg), i = s.indexOf('\n'), t = i < 0 ? s : s.slice(0, i), rest = i < 0 ? '' : s.slice(i + 1).replace(/^\n+/, '');
    const danger = o.danger != null ? o.danger : kind === 'ask' && /지울|지우|지워|삭제|초기화|되돌릴 수 없/.test(s);
    return new Promise(res => {
      const prev = document.activeElement, bg = document.createElement('div');
      bg.className = 'uid-bg'; bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true');
      const box = document.createElement('div'); box.className = 'uid';
      const b = document.createElement('b'); b.textContent = t; box.appendChild(b);
      if (rest) { const p = document.createElement('p'); p.textContent = rest; box.appendChild(p); }
      let inp = null;
      if (kind === 'input') { inp = document.createElement('input'); inp.value = o.def == null ? '' : String(o.def); box.appendChild(inp); }
      const bt = document.createElement('div'); bt.className = 'bt';
      const mk = (txt, cls) => { const x = document.createElement('button'); x.type = 'button'; x.textContent = txt; if (cls) x.className = cls; bt.appendChild(x); return x; };
      const no = kind === 'say' ? null : mk(o.cancel || '취소');
      const yes = mk(o.ok || '확인', 'ok' + (danger ? ' r' : ''));
      box.appendChild(bt); bg.appendChild(box); document.body.appendChild(bg);
      const done = v => { document.removeEventListener('keydown', key, true); bg.remove(); try { prev && prev.focus && prev.focus(); } catch (e) {} res(v); };
      const yesV = () => kind === 'ask' ? true : kind === 'input' ? inp.value : undefined, noV = kind === 'ask' ? false : kind === 'input' ? null : undefined;
      const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(noV); } else if (e.key === 'Enter' && (!danger || e.target === yes || e.target === inp)) { e.preventDefault(); e.stopPropagation(); done(yesV()); } };
      document.addEventListener('keydown', key, true);
      yes.onclick = () => done(yesV()); if (no) no.onclick = () => done(noV);
      bg.addEventListener('click', e => { if (e.target === bg && kind !== 'say') done(noV); });
      setTimeout(() => { (inp || (danger && no) || yes).focus(); if (inp) inp.select(); }, 0);
    });
  }
  const run = (kind, msg, o) => { const p = q.then(() => open(kind, msg, o)); q = p.catch(() => {}); return p; };   // 여러 개가 겹치면 차례로
  let tEl = null, tH = 0;
  const BAD = /못 ?했|못 ?읽|못 ?넣|못 ?열|못 ?만들|못 ?보냈|못 ?불러|실패|오류|권한이 없|거부|denied|error/i;
  function toast(msg, o) {
    o = o || {};
    ensure();
    if (tEl) tEl.remove(); clearTimeout(tH);
    const bad = o.bad != null ? o.bad : BAD.test(String(msg));
    const el = document.createElement('div'); el.className = 'uit' + (bad ? ' bad' : ''); el.setAttribute('role', bad ? 'alert' : 'status');
    el.textContent = String(msg == null ? '' : msg); el.style.bottom = 'calc(' + (o.bottom || 24) + 'px + env(safe-area-inset-bottom))';
    document.body.appendChild(el); tEl = el;
    if (bad) el.onclick = () => { el.remove(); if (tEl === el) tEl = null; };   // 실패는 눌러야 닫힘
    else tH = setTimeout(() => { el.remove(); if (tEl === el) tEl = null; }, o.ms || 2600);
    return el;
  }
  window.UI = {
    toast, isBad: m => BAD.test(String(m)),
    ask: (msg, o) => native() ? Promise.resolve(window.confirm(msg)) : run('ask', msg, o),
    say: (msg, o) => native() ? Promise.resolve(window.alert(msg)) : run('say', msg, o),
    input: (msg, def, o) => native() ? Promise.resolve(window.prompt(msg, def == null ? '' : def)) : run('input', msg, Object.assign({ def }, o || {}))
  };
})();
