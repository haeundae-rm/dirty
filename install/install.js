// 앱 설치 페이지 (2026-12-26) — 휴대폰 · 브라우저를 알아보고 그 휴대폰에 맞는 단추와 순서만 보여 줌
// · 갤럭시(카톡 · 삼성 인터넷): 크롬으로 넘김. 삼성 인터넷으로 설치하면 「무시하고 설치」 경고가 뜰 수 있어서
// · 갤럭시 크롬: 단추 하나로 설치 (beforeinstallprompt). 크롬 규칙: 한 번 누르고 30초쯤 봐야 준비 신호가 옴
// · 아이폰: 애플이 설치 단추를 막아 둬서 공유 → 홈 화면에 추가 순서를 그림으로 안내. 카톡이면 사파리로 먼저 넘김
// · 컴퓨터: QR · 인쇄 (INST.pc 가 켜진 앱은 컴퓨터에도 설치)
// 앱마다 다른 것(이름 · 처음 열 때 할 일 · QR)은 index.html 의 window.INST 에만. 나머지는 dirty · hub 가 같은 파일
(function () {
  'use strict';
  var C = window.INST, NAME = C.name;
  var UA = navigator.userAgent, $ = function (i) { return document.getElementById(i); };
  var HERE = location.origin + location.pathname, APP = '../';
  var Q = new URLSearchParams(location.search);
  var ios = /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  var android = !ios && /Android/i.test(UA);
  var kakao = /KAKAOTALK/i.test(UA);
  var inapp = kakao || /NAVER\(|Instagram|FBAN|FBAV|Line\/|DaumApps|; wv\)/i.test(UA);
  var chrome = android && !inapp && /Chrome\//.test(UA) && !/SamsungBrowser|EdgA|OPR\/|Whale|Firefox|YaBrowser|DuckDuckGo|MiuiBrowser/i.test(UA);
  var standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  // 홈 화면 아이콘이 이 페이지로 열리면 앱으로 바로
  if (standalone) { location.replace(APP); return; }

  var QR = C.qr;
  function svg(d, s) { return '<svg viewBox="0 0 24 24" width="' + (s || 18) + '" height="' + (s || 18) + '" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var I = {
    down: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', out: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    share: '<path d="M12 3v12M8 6.5 12 3l4 3.5M7 10H5.5v10.5h13V10H17"/>', plus: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>',
    ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', dots: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.4"/>', vdots: '<path d="M12 5h.01M12 12h.01M12 19h.01" stroke-width="3.4"/>',
    back: '<path d="M15 5l-7 7 7 7"/>', book: '<path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z"/>'
  };
  var PC = !ios && !android && !!C.pc && /Chrome\//.test(UA) && 'onbeforeinstallprompt' in window;   // 컴퓨터에도 설치하는 앱 (크롬 · 엣지 · 웨일)
  var WHERE = PC ? '바탕 화면' : '홈 화면';
  var ICON = '<img src="../icon-192.png" alt="">';
  var P = {   // 순서 그림
    dialog: '<div class="sheet"><div class="rowi">' + ICON + '<span>' + C.short + '</span></div><span class="pill">설치</span></div>',
    button: '<div class="sheet"><div class="rowi">' + ICON + '<span>' + C.short + '</span></div><span class="pill">앱 설치</span></div>',
    chrome: '<div class="bar top"><span>메뉴</span><span class="hit">' + svg(I.vdots, 16) + '</span></div>',
    home: '<div class="home"><i></i><i></i><i></i><i></i>' + ICON + '<i></i></div>',
    menu: '<div class="sheet"><div class="ln"></div><div class="on">앱 설치' + svg(I.down, 14) + '</div><div class="ln"></div></div>',
    warn: '<div class="sheet"><div class="ln"></div><div class="on">무시하고 설치</div><div class="ln"></div></div>',
    pcbar: '<div class="bar top"><span>주소</span><span class="hit">' + svg(I.down, 16) + '</span></div>',
    iosbar: '<div class="bar">' + svg(I.back) + '<span class="hit">' + svg(I.share, 17) + '</span>' + svg(I.book) + '</div>',
    ios26: '<div class="bar fl"><span>주소</span><span class="hit">' + svg(I.dots, 17) + '</span></div>',
    crios: '<div class="bar top"><span>주소</span><span class="hit">' + svg(I.share, 16) + '</span></div>',
    iosshare: '<div class="sheet"><div class="ln"></div><div class="on">공유' + svg(I.share, 14) + '</div><div class="ln"></div></div>',
    iosadd: '<div class="sheet"><div class="ln"></div><div class="on">홈 화면에 추가' + svg(I.plus, 14) + '</div><div class="ln"></div></div>',
    iosok: '<div class="sheet"><div class="hd"><span>취소</span><em>추가</em></div><div class="rowi">' + ICON + '<span>' + C.short + '</span></div></div>'
  };
  function act(h) { $('act').innerHTML = h; }
  function steps(title, list) {
    $('steps').innerHTML = list ? '<h2>' + title + '</h2><ol class="steps">' + list.map(function (s, i) {
      return '<li><div><span class="n">' + (i + 1) + '</span><b>' + s[0] + '</b>' + (s[1] ? '<small>' + s[1] + '</small>' : '') + '</div><div class="pic" aria-hidden="true">' + P[s[2]] + '</div></li>';
    }).join('') + '</ol>' : '';
  }
  var LAST = [WHERE + ' 아이콘으로 열기', C.first, 'home'];
  function link(u, ic, t) { return '<a class="btn" id="go" href="' + u.replace(/&/g, '&amp;') + '">' + svg(I[ic], 24) + '<span>' + t + '</span></a>'; }
  function copyBtn() { return '<button class="btn2" id="copy">설치 주소 복사</button>'; }

  // ---------- 갤럭시 ----------
  function chromeUrl() {
    return 'intent://' + location.host + location.pathname + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(HERE + '?nochrome=1') + ';end';
  }
  function toChrome() {
    act(link(chromeUrl(), 'down', '앱 설치') + '<p class="sub">누르면 <b>크롬</b>으로 넘어가요. 거기서 설치해요.</p>');
    steps('설치 순서', [
      ['위의 [앱 설치] 누르기', kakao ? '카톡에서 크롬으로 넘어가요. 안 넘어가면 카톡 메뉴에서 「다른 브라우저로 열기」를 눌러 주세요.' : '크롬으로 넘어가요.', 'button'],
      ['크롬에서 [앱 설치] → [설치]', '', 'dialog'], LAST]);
  }
  function noChrome() {
    act('<div class="card help"><h3>이 휴대폰에 크롬이 없거나 꺼져 있어요</h3><p>크롬을 설치하거나 <b>사용</b>으로 켠 다음, 이 페이지로 돌아와 다시 눌러 주세요.</p>' +
      '<a class="btn" id="store" href="https://play.google.com/store/apps/details?id=com.android.chrome">플레이 스토어에서 크롬 열기</a><a class="btn2" id="again" href="' + chromeUrl().replace(/&/g, '&amp;') + '">크롬을 켰어요 · 이어서 하기</a></div>');
    steps('크롬 없이 설치하려면', (kakao ? [['카톡 메뉴에서 「다른 브라우저로 열기」', '', 'chrome']] : []).concat([
      ['인터넷 메뉴에서 [앱 설치]', '「현재 페이지 추가」나 「웹 앱으로 설치」로 보이기도 해요.', 'menu'],
      ['경고창이 뜨면 [무시하고 설치]', '삼성 인터넷으로 설치할 때 뜰 수 있어요. 「' + NAME + '」일 때만 눌러 주세요.', 'warn'], LAST]));
  }
  var T0 = Date.now(), READY = 32, GIVEUP = 50, timer = 0, phase = '';
  function chromeSteps() { steps('설치 순서', [[PC ? '위의 [이 컴퓨터에 설치] 누르기' : '위의 [앱 설치] 누르기', '처음엔 30초쯤 준비 시간이 걸릴 수 있어요.', 'button'], ['창이 뜨면 [설치] 누르기', '', 'dialog'], LAST]); }
  function installBtn(sub) {
    phase = 'idle'; act('<button class="btn" id="inst">' + svg(I.down, 24) + '<span>' + (PC ? '이 컴퓨터에 설치' : '앱 설치') + '</span></button><p class="sub">' + (sub || '누르고 [설치]를 고르면 끝나요.') + '</p>');
  }
  function drawWait() {
    if (phase !== 'wait') return;
    var s = Math.round((Date.now() - T0) / 1000);
    if (s >= GIVEUP) { clearInterval(timer); manual(); return; }
    var b = $('inst'), left = Math.max(0, READY - s);
    b.style.setProperty('--p', Math.min(100, s / READY * 100) + '%');
    b.querySelector('span').textContent = left ? '설치 준비 중 · ' + left + '초' : '거의 다 됐어요';
  }
  function wait() {
    if (Date.now() - T0 > (GIVEUP - 5) * 1000) T0 = Date.now() - (READY - 10) * 1000;   // 화면을 오래 켜 둔 뒤 눌러도 잠깐은 기다려 봄
    phase = 'wait';
    act('<button class="btn wait" id="inst" aria-disabled="true"><i></i><span>설치 준비 중</span></button><p class="sub">이 화면을 켜 둔 채로 잠시만 기다려 주세요.<br>준비되면 단추가 <b>진한 색</b>으로 바뀌어요.</p>');
    drawWait(); clearInterval(timer); timer = setInterval(drawWait, 1000);
  }
  function manual() {
    phase = 'manual';
    act('<div class="card help"><h3>이미 설치되어 있는지 봐 주세요</h3><p>' + (PC ? '바탕 화면이나 시작 메뉴에 ' : '홈 화면이나 앱 목록에 ') + '<b>' + NAME + '</b> 아이콘이 있으면 그걸로 열면 돼요. 없으면 아래 순서로 설치해 주세요.</p></div>');
    if (PC) { steps('주소창에서 설치하기', [['주소창 오른쪽 설치 아이콘 누르기', '안 보이면 오른쪽 위 메뉴에서 「설치」가 들어간 줄을 눌러 주세요.', 'pcbar'], ['[설치] 누르기', '', 'dialog'], LAST]); return; }
    steps('크롬 메뉴로 설치하기', [['오른쪽 위 점 세 개 누르기', '', 'chrome'], ['[앱 설치] 누르기', '「홈 화면에 추가」로 보이면 누른 뒤 「설치」를 골라 주세요.', 'menu'], LAST]);
  }
  function done(installing) {
    clearInterval(timer); phase = installing ? 'installing' : 'done';
    act('<div class="card ok"><div class="ck">' + svg(I.ok, 32) + '</div><h3>' + (installing ? '설치하고 있어요' : '설치가 끝났어요') + '</h3><p>' + (installing ? '잠시 뒤 ' + WHERE + '에 <b>' + NAME + '</b> 아이콘이 생겨요.' : WHERE + '의 <b>' + NAME + '</b> 아이콘으로 열어 주세요.') + '</p></div>');
    steps('이제 이렇게', [LAST]);
  }
  function prompt() {
    var e = window.__bip; if (!e) { wait(); return; }
    window.__bip = null; clearInterval(timer);
    Promise.resolve(e.prompt()).then(function () { return e.userChoice; }).then(function (r) {
      if (phase === 'done') return;
      if (r && r.outcome === 'accepted') done(true); else installBtn('취소했어요. 설치하려면 다시 눌러 주세요.');
    }).catch(function () { manual(); });
  }

  // ---------- 아이폰 ----------
  function iosSafari() {
    act('<div class="card help"><h3>아이폰은 순서대로 세 번만 누르면 돼요</h3><p>아이폰은 설치 단추를 따로 만들 수 없어서 <b>공유</b> 메뉴로 설치해요.</p></div>');
    var cr = /CriOS/i.test(UA), v = +((UA.match(/Version\/(\d+)/) || [])[1] || 0), list;
    if (cr) list = [['주소창 오른쪽 공유 버튼 누르기', '', 'crios']];
    else if (v >= 26) list = [['주소창 옆 점 세 개 누르기', '공유 버튼(□↑)이 바로 보이면 그걸 눌러도 돼요.', 'ios26'], ['[공유] 누르기', '', 'iosshare']];
    else list = [['아래쪽 공유 버튼 누르기', '네모에서 화살표가 위로 나온 그림이에요.', 'iosbar']];
    list.push(['[홈 화면에 추가] 누르기', '안 보이면 목록을 아래로 내리거나 「더 보기」를 눌러 주세요.', 'iosadd'], ['오른쪽 위 [추가] 누르기', '', 'iosok'], LAST);
    if (v >= 26) $('act').innerHTML = $('act').innerHTML.replace('세 번만', '네 번만');
    steps('설치 순서', list);
  }
  function iosInapp() {
    var u = kakao ? 'kakaotalk://web/openExternal?url=' + encodeURIComponent(HERE) : '';
    act((u ? link(u, 'out', '사파리로 열기') : '<div class="card help"><h3>사파리에서 열어 주세요</h3><p>주소를 복사해 <b>사파리</b> 주소창에 붙여 넣으면 돼요.</p></div>') +
      (u ? '<p class="sub">지금은 카톡 안이라 설치가 안 돼요.<br>안 넘어가면 카톡 메뉴에서 <b>Safari로 열기</b>를 눌러 주세요.</p>' : '') + copyBtn());
    steps('사파리에서 할 일', [['공유 버튼 누르기', '점 세 개만 보이면 그 안에 [공유]가 있어요.', 'iosbar'], ['[홈 화면에 추가] 누르기', '', 'iosadd'], ['오른쪽 위 [추가] 누르기', '', 'iosok'], LAST]);
  }

  // ---------- 컴퓨터 ----------
  function qrHtml() { return '<div class="card qr">' + QR + '<div><h3>휴대폰 카메라로 찍어 주세요</h3><p>카메라로 QR을 비추고 화면에 뜨는 주소를 누르면 설치 화면이 열려요.</p></div></div><div class="two">' + copyBtn() + '<button class="btn2" id="print">QR 안내 인쇄</button></div>'; }

  // 카톡에서 열면 한 번만 저절로 넘겨 봄 (막혀도 단추가 그대로 있음). 되돌아왔을 때 또 넘기지 않게 기억
  function autoOut(u) {
    if (!kakao || Q.has('nochrome')) return;
    try { if (sessionStorage.getItem('inst_out')) return; sessionStorage.setItem('inst_out', '1'); } catch (e) { return; }
    setTimeout(function () { location.href = u; }, 600);
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.id === 'inst') { if (phase === 'wait' && !window.__bip) return; prompt(); }
    if (b.id === 'print') window.print();
    if (b.id === 'copy') {
      var ok = function () { b.textContent = '복사했어요'; setTimeout(function () { b.textContent = '설치 주소 복사'; }, 2000); };
      var no = function () { window.prompt('이 주소를 복사해 주세요', HERE); };
      if (navigator.clipboard) navigator.clipboard.writeText(HERE).then(ok, no); else no();
    }
  });

  if (ios) { if (inapp) { iosInapp(); if (kakao) autoOut($('go').getAttribute('href')); } else iosSafari(); }
  else if (chrome || PC) {
    if (PC) { $('phone').innerHTML = '<h2>휴대폰에 설치하기</h2>' + qrHtml(); document.body.classList.add('pc'); }
    installBtn(); chromeSteps();
    document.addEventListener('inst-ready', function () { if (phase === 'wait' || phase === 'manual') { clearInterval(timer); chromeSteps(); installBtn('준비됐어요. 이제 눌러 주세요.'); } });
    window.addEventListener('appinstalled', function () { done(false); });
  }
  else if (android) { if (Q.has('nochrome')) noChrome(); else { toChrome(); autoOut(chromeUrl()); } }
  else { act(qrHtml()); document.body.classList.add('pc'); }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js').catch(function () {});
})();
