// 정비 지원 서비스 워커 — 바탕화면 앱(설치형)으로 인식 + 🔔 더티 요청 푸시 알림 (2026-11-22)
// 화면 파일은 저장하지 않고 그대로 통과. 서버 함수(dreqPush)가 데이터만 보내면 여기서 알림을 띄움
self.addEventListener('install', function(){ self.skipWaiting(); });
// 2027-01-02: 「이 sw 는 받은 표시를 남긴다」 + 언제부터 → 앱(push.js)은 이때부터 온 알림만 「못 받음」으로 셈
self.addEventListener('activate', function(e){ e.waitUntil(caches.open('dreq-push-sw').then(function(c){
  var k = new URL('__sw/2', self.registration.scope).href;
  return c.match(k).then(function(h){ return h || c.put(k, new Response(String(Date.now()))); });
}).catch(function(){}).then(function(){ return self.clients.claim(); })); });
self.addEventListener('fetch', function(){});
self.addEventListener('push', function(e){
  var d = {};
  try { var j = e.data ? e.data.json() : {}; d = j.data || j.notification || j || {}; } catch (_) { try { d = { body: e.data ? e.data.text() : '' }; } catch (__) {} }
  // 12/30 받은 표시: 서버가 붙인 번호(sid)를 적어 둠 → 앱(push.js missed)이 서버 「보낸 목록」과 견줘 못 받은 것을 찾음. 알림 띄우기와 따로 (여기가 실패해도 알림은 뜸)
  if (d.sid) e.waitUntil(caches.open('dreq-push').then(function(c){
    return c.put(new URL('__got/' + d.sid, self.registration.scope).href, new Response('1')).then(function(){ return c.keys(); }).then(function(k){ return Promise.all(k.slice(0, -40).map(function(x){ return c.delete(x); })); })
      .then(function(){ return self.clients.matchAll({ type: 'window', includeUncontrolled: true }); }).then(function(L){ L.forEach(function(x){ x.postMessage({ dreqGot: 1 }); }); });   // 열려 있는 앱이 경고를 바로 지움
  }).catch(function(){}));
  e.waitUntil(self.registration.showNotification(d.title || '🔔 더티 요청', {
    body: d.body || '정비 지원 앱을 열어 확인해 주세요', tag: d.tag || 'dreq', renotify: true, requireInteraction: true,
    icon: 'icon-192.png', badge: 'icon-192.png', vibrate: [300, 150, 300, 150, 300], data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', function(e){
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(L){
    for (var i = 0; i < L.length; i++) if (L[i].url.indexOf('/dirty/') >= 0 && 'focus' in L[i]) return L[i].focus();
    return self.clients.openWindow(url);
  }));
});
