// act.js — 객실 활동판을 휴대폰 안에서 계산 (2026-11-06 ⑧ 2부). Activity.gs 와 같은 규칙·같은 오류 문구
// 활동 = Firestore acts/{활동ID} 문서 하나, 객실 체크 = acts/{활동ID}/marks/{객실} 문서 하나 (같은 객실을 다시 누르면 덮어씀, 취소도 '취소' 로 남김)
// 시트 '활동'·'활동체크' 탭은 중계(SupFirebase.gs)가 1~2분 안에 그대로 이어서 쌓음 → 시트 기록·예전 출력도 그대로
(function (G) {
  'use strict';
  var TZ = 'Asia/Seoul';
  var COLORS = { '하늘색': '#3BA7E0', '민트': '#1FB59A', '연두': '#7CB518', '주황': '#F08C00', '보라': '#8E5CD9', '분홍': '#E0559A' };
  // 점검 항목 색 (2026-11-08) — 활동 하나에 최대 5개 (예: 식탁 노후도 → ① 상판 노후 빨강 · ② 다리 물듬 파랑 · ③ 다리 흔들림 주황)
  //  객실 체크 t = 항목 번호 목록 ['1','3'] → 상태는 '이상'. 칸에는 번호 동그라미(색 + 번호, 흑백 출력에서도 읽힘)
  var ITEM_COLORS = { '빨강': '#D93636', '파랑': '#2F6FD6', '주황': '#EF8A00', '보라': '#7A4CC2', '갈색': '#8A5A2B', '검정': '#3A3A3A' };
  var ITEM_MAX = 5;
  // 실제 객실 417실 (Activity.gs ACT_ROOMS 와 같음)
  var ROOMS = '401 402 403 404 405 406 407 408 409 501 502 503 504 505 506 507 508 509 510 511 512 513 514 515 516 517 601 602 603 604 605 606 607 608 609 610 611 612 613 614 615 616 617 701 702 703 704 705 706 707 708 709 710 711 712 713 714 715 716 717 801 802 803 804 805 806 807 808 809 810 811 812 813 814 815 816 817 901 902 903 904 905 906 907 908 909 910 911 912 913 914 915 916 917 1001 1002 1003 1004 1005 1006 1007 1008 1009 1010 1011 1012 1013 1014 1015 1016 1017 1101 1102 1103 1104 1105 1106 1107 1108 1109 1110 1111 1112 1113 1114 1115 1116 1117 1201 1202 1203 1204 1205 1206 1207 1208 1209 1210 1211 1212 1213 1214 1215 1216 1217 1301 1302 1303 1304 1305 1306 1307 1308 1309 1310 1311 1312 1313 1314 1315 1316 1317 1401 1402 1403 1404 1405 1406 1407 1408 1409 1410 1411 1412 1413 1414 1415 1416 1417 1501 1502 1503 1504 1505 1506 1507 1508 1509 1510 1511 1512 1513 1514 1515 1516 1517 1601 1602 1603 1604 1605 1606 1607 1608 1609 1610 1611 1612 1613 1614 1615 1616 1617 1701 1702 1703 1704 1705 1706 1707 1708 1709 1710 1711 1712 1713 1714 1715 1716 1717 1801 1802 1803 1804 1805 1806 1807 1808 1809 1810 1811 1812 1813 1814 1815 1816 1817 1901 1902 1903 1904 1905 1906 1907 1908 1909 1910 1911 1912 1913 1914 1915 1916 1917 2001 2002 2003 2004 2005 2006 2007 2008 2009 2010 2011 2012 2013 2014 2015 2016 2017 2101 2102 2103 2104 2105 2106 2107 2108 2109 2110 2111 2112 2113 2114 2115 2116 2117 2201 2202 2203 2204 2205 2206 2207 2208 2209 2210 2211 2212 2213 2214 2215 2216 2217 2301 2302 2303 2304 2306 2307 2308 2309 2310 2312 2313 2314 2315 2316 2317 2401 2402 2403 2404 2406 2407 2408 2409 2410 2412 2413 2414 2415 2416 2417 2501 2502 2503 2504 2506 2507 2508 2509 2510 2512 2513 2514 2515 2516 2517 2601 2602 2603 2604 2606 2607 2608 2609 2610 2612 2613 2614 2615 2616 2617 2701 2702 2703 2704 2706 2707 2708 2709 2710 2711 2712 2801 2802 2803 2804 2806 2807 2808 2809 2810 2811 2812 2901 2907 2908 2909 2910 2911 3001 3002 3007 3008 3009 3010 3011 3101 3102 3107 3108 3109 3110 3111'.split(' ');
  // 복도 구역 활동 (2026-12-17): 객실 대신 층마다 구역 3곳 (예: 복도 에어컨 정비). 칸 번호 = 층×100 + 91/92/93 (규칙 v10 의 marks/{3~4자리 숫자} 그대로 — 규칙 안 바꿈)
  var ZONES = [{ n: 91, s: '8호 앞', l: '8호 앞' }, { n: 92, s: '엘베홀', l: '고객용 엘베홀' }, { n: 93, s: '12호 앞', l: '12호 앞' }];
  // 층별 실제 객실 번호를 보고 칸을 만듦 (12/17): 그 층에 x08호가 있으면 '8호 앞', x12호가 있으면 '12호 앞', 엘베홀은 모든 층
  //  → 4층(401~409)·29~31층(x07~x11)은 12호가 없어 2칸, 나머지 층 3칸 = 모두 80곳
  var CORR = []; for (var cf = 4; cf <= 31; cf++) ZONES.forEach(function (z) { var rn = z.n === 91 ? 8 : z.n === 93 ? 12 : 0; if (!rn || ROOMS.indexOf(String(cf * 100 + rn)) >= 0) CORR.push(String(cf * 100 + z.n)); });
  function kindOf(v) { return v === '복도' ? '복도' : '객실'; }
  // 객실 활동의 덤 칸 (12/17): 객실이 아니지만 체크할 곳. 410 = 4층 고객용 엘리베이터 홀 (4층은 401~409라 10호 자리가 빔).
  //  기본은 대상 밖(제외) — 제외 글에 '+410' 이 있을 때만 대상 (도면에서 고르기로 넣으면 자동). 기존 활동은 그대로
  var EXTRA = ['410'], EXTRA_L = { '410': ['엘베홀', '4층 고객용 엘베홀'] };
  var ROOMS_X = ROOMS.concat(EXTRA);
  function unitsOf(k) { return kindOf(k) === '복도' ? CORR : ROOMS_X; }
  function zoneOf(r) { var l = Number(r) % 100; return ZONES.filter(function (z) { return z.n === l; })[0] || null; }
  function label(r, k, full) {   // 복도 칸 이름 = 그 층 실제 객실 번호 (예: 1208호 앞 · 12F 고객용 엘베홀 · 1212호 앞)
    if (kindOf(k) !== '복도') return EXTRA_L[String(r)] ? EXTRA_L[String(r)][full ? 1 : 0] : String(r) + (full ? '호' : '');
    var z = zoneOf(r), f = Math.floor(Number(r) / 100); if (!z) return String(r);
    return z.n === 92 ? (full ? f + 'F ' : '') + z.l : (f * 100 + (z.n === 91 ? 8 : 12)) + '호 앞';
  }
  var fmtC = null;
  function fmt(d, f) {
    fmtC = fmtC || new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    var p = {}; fmtC.formatToParts(d instanceof Date ? d : new Date(d)).forEach(function (x) { p[x.type] = x.value; });
    return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute);
  }
  function today() { return fmt(new Date(), 'yyyy-MM-dd'); }
  function iso(v) { if (v === null || v === undefined || v === '') return ''; var d = new Date(v); return isNaN(d) ? '' : d.toISOString(); }
  function day(v) { var m = String(v || '').trim().match(/^(\d{4})\D+(\d{1,2})\D+(\d{1,2})/); return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : ''; }
  function room(v, k) { var r = String(v || '').replace(/^'/, '').replace(/\.0$/, '').trim(); return unitsOf(k).indexOf(r) >= 0 ? r : ''; }
  function clean(v) { return String(v || '').replace(/\s+/g, ' ').trim().slice(0, 20); }
  // 제외 객실 글 → 낱말: '2901' · '29-31층' · (11/8~) 호수 라인 '1호' · '14-16호' (모든 층의 그 라인). '1,4,14~16호' · '29,30층' 처럼 묶어 써도 됨. '모든 층'·'전층'·'라인' 글자는 무시
  function words(s) {
    s = String(s || '').replace(/모든\s*층|전\s*층|각\s*층/g, ' ').replace(/호\s*라인|라인/g, '호');
    s = s.replace(/(\d{1,2}(?:\s*[-~]\s*\d{1,2})?(?:\s*[,·]\s*\d{1,2}(?:\s*[-~]\s*\d{1,2})?)*)\s*(호|층)/g, function (all, list, unit) {
      return ' ' + list.split(/\s*[,·]\s*/).map(function (x) { return x.replace(/\s+/g, '') + unit; }).join(' ') + ' ';
    });
    return s.split(/[,\s/·]+/).filter(Boolean);
  }
  function excl(s, k) {
    var out = {}, U = unitsOf(k);
    words(s).forEach(function (t) {
      var f = t.match(/^(\d{1,2})(?:[-~](\d{1,2}))?(층|호)$/);
      if (f) { var a = Number(f[1]), b = Number(f[2] || f[1]), lo = Math.min(a, b), hi = Math.max(a, b);
        U.forEach(function (r) { var v = f[3] === '층' ? Math.floor(Number(r) / 100) : Number(r) % 100; if (v >= lo && v <= hi) out[r] = 1; }); return; }
      var r = room(t, k); if (r) out[r] = 1;
    });
    if (kindOf(k) !== '복도') { var ws = words(s); EXTRA.forEach(function (r) { out[r] = ws.indexOf('+' + r) < 0; }); }   // 덤 칸: '+410' 일 때만 대상
    return U.filter(function (r) { return out[r]; });
  }
  function items(v) {   // 활동 문서의 items → [{k:'1', n:'상판 노후', c:'빨강', hex}] (번호는 한 번 붙으면 바뀌지 않음)
    var seen = {};
    return (Array.isArray(v) ? v : []).map(function (x) {
      x = x || {}; var k = String(x.k || '').trim(), n = String(x.n || '').replace(/\s+/g, ' ').trim().slice(0, 12), c = ITEM_COLORS[x.c] ? x.c : '빨강';
      if (!/^[1-9]$/.test(k) || !n || seen[k]) return null; seen[k] = 1;
      return { k: k, n: n, c: c, hex: ITEM_COLORS[c] };
    }).filter(Boolean);
  }
  // 같은 뜻의 결과 이름 하나로 합치기 (2026-12-24 소장님: 「작업완료」 37실 · 「세척완료」 183실 → 「세척완료」)
  //  ① 한 활동 안에 두 이름이 다 있으면 왼쪽 이름을 오른쪽 이름으로 봄 (하나만 있는 활동은 그대로) ② 이름이 같은 결과('완료' 이름 · 점검 항목)는 한 가지로 셈
  //  저장된 체크(날짜 · 이름 · 번호)는 바꾸지 않고 읽을 때만 합침
  var SAME = { '작업완료': '세척완료' };
  function nkey(n) { return String(n || '').replace(/\s+/g, ''); }
  function merge(doneRaw, raw) {   // → { done, items: 보이는 항목, alias: {숨긴 번호: '' = '완료' · '2' = 그 항목} }
    var has = {}; [doneRaw].concat(raw.map(function (i) { return i.n; })).forEach(function (n) { if (n) has[nkey(n)] = n; });
    function nm(n) { var to = SAME[nkey(n)]; return to && has[to] ? has[to] : n; }
    var done = nm(doneRaw), first = {}, alias = {};
    raw.forEach(function (i) { var k = nkey(i.n); if (nm(i.n) === i.n && !first[k]) first[k] = i.k; });   // 원래 그 이름인 항목이 대표
    var out = raw.filter(function (i) {
      var k = nkey(nm(i.n));
      if (done && k === nkey(done)) { alias[i.k] = ''; return false; }
      if (first[k] !== i.k) { alias[i.k] = first[k]; return false; }
      return true;
    });
    return { done: done, items: out, alias: alias };
  }
  // 활동 색과 이름이 같은 색을 고른 항목은 '완료'와 구별이 안 됨 → 안 쓰는 다른 색으로 보여 줌 (12/24 소장님: 세척 완료 · 코팅 벗겨짐이 둘 다 주황)
  var SPARE = ['빨강', '파랑', '보라', '검정', '갈색', '주황'];
  function recolor(its, color) {
    return its.map(function (i) {
      if (i.c !== color) return i;
      var c = SPARE.filter(function (q) { return q !== color && !its.some(function (o) { return o.c === q; }); })[0] || i.c;
      its = its.map(function (o) { return o === i ? { k: i.k, n: i.n, c: c, hex: ITEM_COLORS[c] } : o; });
      return { k: i.k, n: i.n, c: c, hex: ITEM_COLORS[c] };
    });
  }
  function tags(v, its) {   // 체크의 t → 활동에 있는 번호만, 번호 순
    var ok = {}; (its || []).forEach(function (i) { ok[i.k] = 1; });
    var out = {}; (Array.isArray(v) ? v : []).forEach(function (k) { k = String(k); if (ok[k]) out[k] = 1; });
    return Object.keys(out).sort();
  }
  function badExcl(text, k) { return words(text).filter(function (t) { return !/^\d{1,2}(?:[-~]\d{1,2})?(층|호)$/.test(t) && !room(t, k) && !(kindOf(k) !== '복도' && EXTRA.indexOf(t.replace(/^\+/, '')) >= 0); }); }

  /**
   * env = { acts(): [{id, …문서}], marks(id): {객실: 문서}, isAdmin(token), workerOk(이름), saveAct(id, 문서), saveMark(id, 객실, 문서), printUrl(id) }
   */
  // 제외 객실 집합 → 짧은 글 (11/8 도면에서 고르기): 모든 층이 빠진 호수 라인 → '1,4,14-16호', 전체가 빠진 층 → '29-31층', 나머지 → 객실 번호. excl(compact(x)) 는 x 와 같음
  function ranges(nums) {
    nums = nums.slice().sort(function (a, b) { return a - b; });
    var out = [], i = 0;
    while (i < nums.length) { var j = i; while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++; out.push(j - i >= 2 ? nums[i] + '-' + nums[j] : j === i ? String(nums[i]) : nums[i] + ',' + nums[j]); i = j + 1; }
    return out.join(',');
  }
  function compact(list) {
    var set = {}; (list || []).forEach(function (r) { r = room(r); if (r) set[r] = 1; });   // (덤 칸 410 도 room() 통과)
    var byLine = {}, byFloor = {}, cov = {};
    ROOMS.forEach(function (r) { var l = Number(r) % 100, f = Math.floor(Number(r) / 100); (byLine[l] = byLine[l] || []).push(r); (byFloor[f] = byFloor[f] || []).push(r); });
    var lines = Object.keys(byLine).map(Number).filter(function (l) { return byLine[l].every(function (r) { return set[r]; }); });
    lines.forEach(function (l) { byLine[l].forEach(function (r) { cov[r] = 1; }); });
    var floors = Object.keys(byFloor).map(Number).filter(function (f) { return byFloor[f].every(function (r) { return set[r]; }) && byFloor[f].some(function (r) { return !cov[r]; }); });
    floors.forEach(function (f) { byFloor[f].forEach(function (r) { cov[r] = 1; }); });
    var rest = ROOMS.filter(function (r) { return set[r] && !cov[r]; });
    var parts = [];
    if (lines.length) parts.push(ranges(lines) + '호');
    if (floors.length) parts.push(ranges(floors) + '층');
    if (rest.length) parts.push(rest.join(', '));
    EXTRA.forEach(function (r) { if (!set[r]) parts.push('+' + r); });   // 덤 칸을 대상에 넣었으면 '+410'
    return parts.join(', ');
  }
  G.actExcl = { rooms: ROOMS, roomsX: ROOMS_X, extra: EXTRA, corr: CORR, zones: ZONES, unitsOf: unitsOf, label: label, parse: function (t, k) { return excl(t, k); }, bad: function (t, k) { return badExcl(t, k); }, compact: compact };

  G.makeActServer = function (env) {
    function all() {
      return env.acts().filter(function (d) { return String(d.id).indexOf('CHECK-') !== 0; }).map(function (d) {   // 규칙 점검용 시험 활동은 안 보임
        var st = ['진행', '끝남', '보관'].indexOf(d.status) >= 0 ? d.status : '진행';
        var kd = kindOf(d.kind), raw = items(d.items), dr = String(d.doneName || '').replace(/\s+/g, ' ').trim().slice(0, 10), mg = merge(dr, raw);
        return { id: d.id, made: iso(d.made), status: st, kind: kd, name: String(d.name || ''), color: String(d.color || ''), start: day(d.start), due: day(d.due),
                 excl: excl(d.exclText, kd), exclText: String(d.exclText || ''), memo: String(d.memo || ''), ended: st === '끝남' ? iso(d.ended) : '', items: recolor(mg.items, String(d.color || '')), doneName: mg.done, alias: mg.alias, itemsRaw: raw, doneRaw: dr, lockAt: iso(d.lockAt) };
      }).filter(function (a) { return a.name; }).sort(function (a, b) { return (a.made < b.made ? -1 : a.made > b.made ? 1 : 0) || (a.id < b.id ? -1 : 1); });
    }
    function marksOf(a) {
      var src = env.marks(a.id) || {}, out = {};
      Object.keys(src).forEach(function (k) {
        var r = room(k, a.kind), x = src[k]; if (!r || !x) return;
        if (x.s !== '완료' && x.s !== '이상') return;
        var st = x.s, t = [], both = false;
        if (st === '이상') {
          var raw = tags(x.t, a.itemsRaw), dn = false;
          raw.forEach(function (q) { var to = q in a.alias ? a.alias[q] : q; if (to === '') dn = true; else if (t.indexOf(to) < 0) t.push(to); });
          t.sort();
          both = dn && t.length > 0;   // '완료' 이름과 다른 항목을 같이 고른 체크 (예: 세척 완료 + 코팅 벗겨짐) — 두 쪽 다 셈
          if (dn && !t.length) st = '완료';   // '완료' 이름과 같은 항목만 골라 둔 체크 = 완료
        }
        out[r] = { s: st, memo: String(x.m || ''), w: String(x.w || ''), at: iso(x.at), by: String(x.by || ''), t: t, dn: both };
      });
      return out;
    }
    function stats(a, marks) {
      var ex = {}; (a.excl || []).forEach(function (r) { ex[r] = 1; });
      var done = 0, both = 0, issue = 0, td = 0, t0 = today(), floors = {}, workers = {}, workersToday = {}, days = {}, byItem = {};
      (a.items || []).forEach(function (i) { byItem[i.k] = 0; });
      var target = unitsOf(a.kind).filter(function (r) { return !ex[r]; });
      target.forEach(function (r) {
        var f = Math.floor(Number(r) / 100), fo = floors[f] = floors[f] || { t: 0, d: 0, i: 0 };
        fo.t++;
        var m = marks[r]; if (!m) return;
        fo.d++;
        if (m.s === '이상') { issue++; fo.i++; if (m.dn) both++; (m.t || []).forEach(function (k) { if (k in byItem) byItem[k]++; }); } else done++;
        var d = m.at ? fmt(new Date(m.at), 'yyyy-MM-dd') : '';
        if (d) days[d] = (days[d] || 0) + 1;
        if (d === t0) td++;
        if (m.w) { workers[m.w] = (workers[m.w] || 0) + 1; if (d === t0) workersToday[m.w] = (workersToday[m.w] || 0) + 1; }
      });
      var n = target.length, proc = done + issue;
      return { target: n, done: done, doneAll: done + both, issue: issue, proc: proc, left: n - proc, pct: n ? Math.round(proc / n * 1000) / 10 : 0, today: td,
               floors: floors, workers: workers, workersToday: workersToday, days: days, items: byItem };
    }
    function pub(a, marks, admin) {
      var out = { id: a.id, kind: a.kind, name: a.name, color: a.color, hex: COLORS[a.color] || '#1FB59A', start: a.start, due: a.due, excl: a.excl, exclText: a.exclText, memo: a.memo, status: a.status, ended: a.ended || '', items: a.items || [], doneName: a.doneName || '', merged: Object.keys(a.alias || {}).length > 0, doneK: doneK(a), lockAt: a.lockAt || '', stats: stats(a, marks || {}) };
      if (admin) out.printUrl = env.printUrl(a.id);
      if (a.kind === '복도') { out.units = CORR; out.zones = ZONES; }
      else if (EXTRA.some(function (r) { return (a.excl || []).indexOf(r) < 0; })) out.units = ROOMS_X;   // 덤 칸(4층 엘베홀)을 넣은 객실 활동만
      return out;
    }
    function doneK(a) { return Object.keys(a.alias || {}).filter(function (k) { return a.alias[k] === ''; })[0] || ''; }   // '완료' 이름과 같은 항목 번호 (다른 항목과 같이 고를 때 씀)
    function find(id) { return all().filter(function (x) { return x.id === String(id); })[0]; }
    function needAdmin(token) { if (!env.isAdmin(token)) throw new Error('관리자 비밀번호가 필요해요. 관리자 모드로 다시 들어와 주세요.'); }
    function docOf(a, patch) {   // 활동 문서 전체 (수정할 때도 통째로 다시 씀)
      var d = { kind: a.kind, name: a.name, color: a.color, start: a.start, due: a.due || '', exclText: a.exclText || '', memo: a.memo || '', status: a.status, made: a.made ? new Date(a.made) : new Date(), ended: a.ended ? new Date(a.ended) : null,
                items: (a.itemsRaw || []).map(function (i) { return { k: i.k, n: i.n, c: i.c }; }), doneName: a.doneRaw || '', lockAt: a.lockAt ? new Date(a.lockAt) : null };
      Object.keys(patch || {}).forEach(function (k) { d[k] = patch[k]; });
      return d;
    }

    function actList(token) {
      var admin = env.isAdmin(token);
      var list = all().filter(function (a) { return admin ? a.status !== '보관' : a.status === '진행'; });
      var arch = admin ? all().filter(function (a) { return a.status === '보관'; }).length : 0;
      return { archived: arch, today: today(), admin: admin, rooms: ROOMS, colors: COLORS, itemColors: ITEM_COLORS, itemMax: ITEM_MAX, acts: list.map(function (a) { return pub(a, marksOf(a), admin); }) };
    }
    function actGet(id, token) {
      var admin = env.isAdmin(token), a = find(id);
      if (!a || (a.status === '보관' && !admin)) throw new Error('활동을 찾지 못했어요. 새로고침해 주세요.');
      if (a.status !== '진행' && !admin) throw new Error('끝난 활동이에요.');
      var marks = marksOf(a), out = pub(a, marks, admin);
      out.marks = marks; out.today = today();
      return out;
    }
    function actMark(id, rm, state, memo, worker, token, tg) {
      var admin = env.isAdmin(token), a = find(id);
      if (!a) throw new Error('활동을 찾지 못했어요. 새로고침해 주세요.');
      if (a.status !== '진행') throw new Error('끝난 활동이라 체크할 수 없어요.');
      var r = room(rm, a.kind); if (!r) throw new Error(a.kind === '복도' ? '구역을 확인해 주세요.' : '객실 번호를 확인해 주세요.');
      var L = label(r, a.kind, true) + (a.kind === '복도' ? '은' : '는');
      if ((a.excl || []).indexOf(r) >= 0) throw new Error(L + ' 이 활동 대상이 아니에요.');
      if (['완료', '이상', '취소'].indexOf(state) < 0) throw new Error('체크 방법을 확인해 주세요.');
      var nm = admin ? '관리자' : clean(worker);
      if (!admin && (!nm || nm === '관리자' || !env.workerOk(nm))) throw new Error('NOTMINE:' + nm + ' 님은 정비보조 명단에 없어서 저장하지 않았어요.');
      var cur = marksOf(a)[r];
      // 지난 날짜에 체크된 객실은 근무자가 못 바꿈 (2026-11-08 — 오늘 근무자의 잘못 누름으로 어제 기록이 지워지는 것 막기). 관리자는 됨. 규칙 v9 도 같은 검사
      if (!admin && cur && cur.at && fmt(new Date(cur.at), 'yyyy-MM-dd') < today()) throw new Error('LOCK:' + L + ' ' + Number(fmt(new Date(cur.at), 'MM')) + '/' + Number(fmt(new Date(cur.at), 'dd')) + '에 체크된 칸이라 바꿀 수 없어요. 고칠 게 있으면 관리자에게 말씀해 주세요.');
      // 관리자가 '지금까지 체크 잠그기'를 누른 뒤에는 그 전에 체크된 객실도 근무자가 못 바꿈 (11/8, 규칙 v10 도 같은 검사). 빈 칸은 계속 체크 가능
      if (!admin && cur && cur.at && a.lockAt && new Date(cur.at).getTime() <= new Date(a.lockAt).getTime()) throw new Error('LOCK:' + L + ' 관리자가 잠근 기록이라 바꿀 수 없어요. 고칠 게 있으면 관리자에게 말씀해 주세요.');
      var tt = state === '이상' ? tags(tg, a.items.concat(doneK(a) ? [{ k: doneK(a) }] : [])) : [];
      var mm = state === '이상' ? String(memo || '').replace(/\s+/g, ' ').trim().slice(0, 30) : '';
      if (state === '이상' && a.items.length && !tt.length && !mm) throw new Error('해당하는 항목을 하나 이상 골라 주세요.');
      var same = state === '취소' ? !cur : cur && cur.s === state && cur.memo === mm && cur.t.concat(cur.dn ? [doneK(a)] : []).sort().join(',') === tt.join(',');
      if (!same) { var doc = { s: state, m: mm, w: nm, by: admin ? '관리자 대신' : '본인' }; if (tt.length) doc.t = tt; env.saveMark(a.id, r, doc); }
      return actGet(a.id, token);
    }
    function actSave(token, x) {
      needAdmin(token);
      x = x || {};
      var name = String(x.name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
      if (!name) throw new Error('활동 이름을 적어 주세요. (예: 이불장 얼룩 점검)');
      var color = COLORS[x.color] ? x.color : '민트';
      var start = day(x.start) || today(), due = day(x.due);
      if (due && due < start) throw new Error('목표일이 시작일보다 빨라요.');
      var exclText = String(x.excl || '').replace(/\s+/g, ' ').trim().slice(0, 3000);   // 도면에서 고르면 객실 번호가 길어질 수 있어 3000자
      var list0 = all(), old0 = x.id ? list0.filter(function (q) { return q.id === String(x.id); })[0] : null;
      var kd = old0 ? old0.kind : kindOf(x.kind);   // 종류(객실/복도)는 만들 때만 정함
      var bad = badExcl(exclText, kd);
      if (bad.length) throw new Error('제외 객실을 확인해 주세요: ' + bad.slice(0, 5).join(', ') + ' (' + (kd === '복도' ? '예: 29-31층' : '예: 2901, 3001 · 29-31층 · 1,4,14-16호') + ')');
      var memo = String(x.memo || '').replace(/\s+/g, ' ').trim().slice(0, 100);
      var doneName = String(x.doneName || '').replace(/\s+/g, ' ').trim().slice(0, 10);   // '완료' 이름 (예: 정비 완료, 제거 완료) — 비우면 기본
      var its = [], used = {}, names = {};
      (Array.isArray(x.items) ? x.items : []).forEach(function (i) {
        i = i || {}; var n = String(i.n || '').replace(/\s+/g, ' ').trim(); if (!n) return;
        if (n.length > 12) throw new Error("항목 이름은 12자까지예요: '" + n + "'");
        if (names[n]) throw new Error("같은 항목 이름이 두 번 있어요: '" + n + "'"); names[n] = 1;
        its.push({ k: /^[1-9]$/.test(String(i.k || '')) ? String(i.k) : '', n: n, c: ITEM_COLORS[i.c] ? i.c : '빨강' });
      });
      if (its.length > ITEM_MAX) throw new Error('점검 항목은 ' + ITEM_MAX + '개까지예요.');
      its.forEach(function (i) { if (i.k) { if (used[i.k]) i.k = ''; else used[i.k] = 1; } });
      var list = all(), raw = env.acts(), id = String(x.id || ''), a;
      if (id) { var old = list.filter(function (q) { return q.id === id; })[0]; (old ? old.itemsRaw : []).forEach(function (i) { used[i.k] = 1; }); }   // 지운 항목 번호는 다시 안 씀 (예전 체크와 섞이지 않게)
      its.forEach(function (i) { if (!i.k) { for (var n2 = 1; n2 <= 9; n2++) if (!used[String(n2)]) { i.k = String(n2); used[i.k] = 1; break; } } });
      if (its.some(function (i) { return !i.k; })) throw new Error('항목을 너무 여러 번 바꿨어요. 새 활동으로 만들어 주세요.');
      if (id) {
        a = list.filter(function (q) { return q.id === id; })[0];
        if (!a) throw new Error('활동을 찾지 못했어요.');
        a.itemsRaw.forEach(function (i) {   // 합쳐서 숨긴 항목은 수정 화면에 안 보임 → 대표 이름을 따라 이름만 맞춰 남김 (그 번호로 체크된 객실이 살아 있게)
          if (!(i.k in a.alias) || its.some(function (q) { return q.k === i.k; })) return;
          var to = a.alias[i.k], rep = to ? its.filter(function (q) { return q.k === to; })[0] : null;
          if (to && !rep) return;   // 대표 항목을 지우면 같이 지움
          its.push({ k: i.k, n: to ? rep.n : doneName || a.doneName, c: i.c });
        });
        env.saveAct(id, docOf(a, { kind: a.kind, name: name, color: color, start: start, due: due, exclText: exclText, memo: memo, items: its, doneName: doneName }));
      } else {
        if (list.some(function (q) { return q.status === '진행' && q.name === name; })) throw new Error("'" + name + "' 활동이 이미 진행 중이에요.");
        var base = 'A' + today().slice(2).replace(/-/g, ''), k = 1;
        while (raw.some(function (q) { return q.id === base + '-' + k; }) || (env.usedId && env.usedId(base + '-' + k))) k++;   // 지운 활동 번호도 다시 안 씀 (시트 기록과 섞이지 않게)
        id = base + '-' + k;
        env.saveAct(id, { kind: kd, name: name, color: color, start: start, due: due, exclText: exclText, memo: memo, items: its, doneName: doneName, status: '진행', made: new Date(), ended: null });
      }
      var out = actList(token); out.saved = id; return out;
    }
    /** 보관함 (11/8): 보관한 활동 + 체크 건수(취소 포함 문서 수) — 완전 삭제는 보관함에서만, 두 번 눌러야 */
    function actArchived(token) {
      needAdmin(token);
      return { today: today(), acts: all().filter(function (a) { return a.status === '보관'; }).reverse().map(function (a) {
        var o = pub(a, marksOf(a), true), raw = env.marks(a.id) || {};
        o.docs = Object.keys(raw).length; o.ready = env.marksReady ? env.marksReady(a.id) : true; return o;
      }) };
    }
    function actStatus(token, id, kind) {
      needAdmin(token);
      if (['끝내기', '다시 열기', '보관', '잠그기', '잠금 풀기', '꺼내기', '삭제'].indexOf(kind) < 0) throw new Error('처리 방법을 확인해 주세요.');
      var a = find(id);
      if (!a) throw new Error('활동을 찾지 못했어요.');
      if (kind === '끝내기' && a.status !== '진행') throw new Error('진행 중인 활동만 끝낼 수 있어요.');
      if (kind === '다시 열기' && a.status === '진행') throw new Error('이미 진행 중이에요.');
      if (kind === '꺼내기') { if (a.status !== '보관') throw new Error('보관한 활동만 꺼낼 수 있어요.'); env.saveAct(a.id, docOf(a, { status: '끝남', ended: a.ended ? new Date(a.ended) : new Date() })); return actArchived(token); }
      if (kind === '삭제') {
        if (a.status !== '보관') throw new Error('보관함에 있는 활동만 지울 수 있어요.');
        if (env.marksReady && !env.marksReady(a.id)) throw new Error('체크 기록을 확인하는 중이에요. 잠시 뒤 다시 눌러 주세요.');
        env.deleteAct(a.id, Object.keys(env.marks(a.id) || {})); return actArchived(token);   // (12:38) 체크 기록이 있어도 관리자는 지울 수 있음 — 체크 문서 먼저, 활동 문서 나중. 시트 '활동체크' 탭 기록은 남음
      }
      if (kind === '잠그기' || kind === '잠금 풀기') { env.saveAct(a.id, docOf(a, { lockAt: kind === '잠그기' ? '__now' : null })); return actGet(a.id, token); }   // '__now' = 서버 시각
      env.saveAct(a.id, docOf(a, kind === '끝내기' ? { status: '끝남', ended: new Date() } : kind === '다시 열기' ? { status: '진행', ended: null } : { status: '보관' }));
      return actList(token);
    }
    /** 출력 페이지(print.html)에 넘길 숫자 — Activity.gs actPrintData_ 와 같은 모양 */
    function printData(id) {
      var a = find(id);
      if (!a) return { err: '활동을 찾지 못했어요. 앱에서 다시 열어 주세요.' };
      var marks = marksOf(a), d = pub(a, marks, false);
      d.marks = marks; d.rooms = unitsOf(a.kind).filter(function (r) { return EXTRA.indexOf(r) < 0 || (a.excl || []).indexOf(r) < 0; }); d.today = today();
      d.asOf = fmt(new Date(), 'yyyy.MM.dd HH:mm');
      d.endedDay = a.ended ? fmt(new Date(a.ended), 'yyyy-MM-dd') : '';
      return { d: d };
    }
    return { actArchived: actArchived, actList: actList, actGet: actGet, actMark: actMark, actSave: actSave, actStatus: actStatus, printData: printData, rooms: ROOMS, colors: COLORS, itemColors: ITEM_COLORS, room: room };
  };
})(typeof window !== 'undefined' ? window : globalThis);
