// store.js — 정비 지원(Firebase 판)의 Firestore 읽기·쓰기는 전부 여기 한 곳 (레포트 앱 store.js 와 같은 모양)
// 시험 때는 이 파일만 메모리 가짜로 바꿔 끼움. 2026-11-05 ⑧ 1부
// 레포트 앱과 같은 주소(haeundae-rm.github.io)라서, 로그인·휴대폰 보관이 섞이지 않게 Firebase 앱 이름을 'sup' 으로 따로 둠
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js';
import { getAuth, onAuthStateChanged, signInAnonymously, signInWithEmailAndPassword, signOut as fbSignOut } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, collection, onSnapshot, getDoc, getDocFromServer, getDocs, setDoc, deleteDoc, query, where, serverTimestamp, Timestamp
} from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js';

// 12/13 소장님 「허브에서 활동판을 열 때만 가끔 안 열림」: 이 앱은 로그인을 'sup' 이름으로 따로 보관해서, 허브에 소장으로 로그인돼 있어도
//   이 기기의 정비 지원 로그인이 풀려 있으면(관리자 모드 끄기 · 근무자 화면으로 씀 · 새 PC · 비밀번호 바꿈) 허브 안 활동판이 빈 화면 → 20초 뒤 「로그인 풀림」.
//   → 허브 창 안(?hub=act|sup, 같은 주소의 부모 창)에서 열릴 때만 허브와 같은 로그인([DEFAULT] 앱 = 정비 레포트 · 허브)을 그대로 씀. 정비보조 휴대폰은 예전 그대로 'sup'
export const hubMode = (() => { try { return /[?&]hub=\w/.test(location.search) && window.parent !== window && !!window.parent.location.href; } catch (e) { return false; } })();
const app = initializeApp({
  apiKey: 'AIzaSyCyESLB9lGONuwXQUWBz6hPw09u9Zq9yFQ',
  authDomain: 'haeundae-rm.firebaseapp.com',
  projectId: 'haeundae-rm',
  storageBucket: 'haeundae-rm.firebasestorage.app',
  messagingSenderId: '468580994597',
  appId: '1:468580994597:web:b2c841463ec39b577679cc'
}, hubMode ? '[DEFAULT]' : 'sup');
const auth = getAuth(app);
// 오프라인 보관: 누른 기록은 휴대폰에 먼저 남고, 연결되면 자동으로 보냄. 앱을 껐다 켜도 남아 있음
let db;
// 허브 안에서는 오프라인 보관을 안 씀 — 허브가 같은 저장소([DEFAULT])를 쓰고 있어서 창 둘이 나눠 쓰면 꼬임 (rm store 12/12 「INTERNAL ASSERTION FAILED」 참고). PC 라 바로 서버와 주고받음
if (hubMode) db = initializeFirestore(app, {});
else try { db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
catch (e) { console.warn('오프라인 보관을 켜지 못했어요 (사생활 보호 모드 등)', e); db = initializeFirestore(app, {}); }

export const SERVER_TIME = { __server: 1 };
export const kind = 'firebase';

function enc(v) {
  if (v === SERVER_TIME) return serverTimestamp();
  if (v instanceof Date) return Timestamp.fromDate(v);
  if (Array.isArray(v)) return v.map(enc);
  if (v && typeof v === 'object') { const o = {}; Object.keys(v).forEach(k => { if (v[k] !== undefined) o[k] = enc(v[k]); }); return o; }
  return v;
}
function dec(v) {
  if (v instanceof Timestamp) return v.toMillis();
  if (Array.isArray(v)) return v.map(dec);
  if (v && typeof v === 'object') { const o = {}; Object.keys(v).forEach(k => { o[k] = dec(v[k]); }); return o; }
  return v;
}
const ref = p => doc(db, ...p.split('/'));
const col = p => collection(db, ...p.split('/'));
const q = (c, w) => (w && w.length ? query(col(c), ...w.map(x => where(x[0], x[1], x[2]))) : col(c));
const snapData = s => dec(s.data({ serverTimestamps: 'estimate' }));

export function onUser(cb) {
  return onAuthStateChanged(auth, u => cb(u ? { uid: u.uid, anon: u.isAnonymous, email: u.email || '' } : null));
}
// 허브 안에서는 익명 로그인 금지 — 하면 허브의 소장 로그인을 덮어씀 (12/5 근무자 4자리 사고와 같은 일). 로그아웃도 허브 것이라 여기선 안 함
export function signInAnon() { return hubMode ? Promise.reject(Object.assign(new Error('허브 로그인이 필요해요'), { code: 'hub/no-login' })) : signInAnonymously(auth); }
export function signInEmail(email, pw) { return signInWithEmailAndPassword(auth, email, pw); }
export function signOut() { return hubMode ? Promise.resolve() : fbSignOut(auth); }
export async function idToken() { const u = auth.currentUser; if (!u) throw new Error('로그인 안 됨'); return u.getIdToken(); }

export function listenDoc(path, cb, onErr) {
  return onSnapshot(ref(path), { includeMetadataChanges: true },
    s => cb(s.exists() ? snapData(s) : null, { pending: s.metadata.hasPendingWrites, fromCache: s.metadata.fromCache }),
    e => onErr && onErr(e));
}
export function listenQuery(c, w, cb, onErr) {
  return onSnapshot(q(c, w), { includeMetadataChanges: true }, s => {
    const docs = s.docs.map(d => ({ id: d.id, data: snapData(d), pending: d.metadata.hasPendingWrites }));
    cb(docs, { fromCache: s.metadata.fromCache, pending: docs.filter(d => d.pending).length });
  }, e => onErr && onErr(e));
}
export async function get(path, serverOnly) { const s = await (serverOnly ? getDocFromServer : getDoc)(ref(path)); return s.exists() ? snapData(s) : null; }
export async function getQuery(c, w) { const s = await getDocs(q(c, w)); return s.docs.map(d => ({ id: d.id, data: snapData(d) })); }
export function set(path, data) { return setDoc(ref(path), enc(data)); }
export function del(path) { return deleteDoc(ref(path)); }   // 활동판 시험 활동 완전 삭제 (11/8, 관리자만 · 체크 0건)
export function add(c, data) { const r = doc(col(c)); return { id: r.id, done: setDoc(r, enc(data)) }; }
// 🔔 푸시 알림 토큰 (2026-11-22) — 알림 허락된 휴대폰에서만. 메시징 모듈은 이때 처음 받음 (평소 화면은 무거워지지 않게)
// VAPID 키를 안 주면 Firebase 기본 키를 씀. reg = 이 앱 sw.js 등록 (FCM 전용 서비스 워커 파일 없이 sw.js 가 직접 알림을 띄움)
export async function pushToken(reg) {
  const m = await import('https://www.gstatic.com/firebasejs/12.19.0/firebase-messaging.js');
  if (!(await m.isSupported())) return '';
  return m.getToken(m.getMessaging(app), { serviceWorkerRegistration: reg });
}
