// 캐시(옛 기록 2실) 먼저, 0.8초 뒤 서버(새 기록 5실)
export function onUser(cb){ setTimeout(()=>cb({uid:'x'}),0); }
export async function signInAnon(){}
const A={name:'비데',status:'진행',color:'g',start:'2026-12-01',excl:[],exclText:''};
const mk=n=>{const R=['1201','1202','1203','1204','1205'];return R.slice(0,n).map(r=>({id:r,data:{s:'완료',at:Date.parse('2026-12-08T10:00:00+09:00')}}));};
export function listenDoc(p,cb){ setTimeout(()=>cb(A,{fromCache:true}),0); setTimeout(()=>cb(A,{fromCache:false}),800); return()=>{}; }
export function listenQuery(c,w,cb){ setTimeout(()=>cb(mk(2),{fromCache:true}),0); if(!window.__offline) setTimeout(()=>cb(mk(5),{fromCache:false}),800); return()=>{}; }
