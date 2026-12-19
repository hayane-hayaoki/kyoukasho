// 強化書：圏外でも開けるようにする係（index.html と同じ場所に置く）
// つながる時は新しい版を取りに行き、圏外や遅い時は、覚えておいた版を出す。
const PRE='kyoukasho-', BOX=PRE+'v1';
const PAGE=new URL('./',self.location).href;      // 覚える場所の名前（いつも1つだけ）
const WAIT=3500;                                  // これより遅い時は、覚えた版を出す（ミリ秒）

// 新しい版を取ってきて覚える。途中で切れたものや、Wi-Fiのログイン画面などは覚えない
async function refresh(){
  const r=await fetch(PAGE,{cache:'no-cache',credentials:'same-origin'});
  if(!r.ok) throw new Error('status '+r.status);
  const t=await r.text();
  if(!t.includes('id="src-kyouka"') || !t.trimEnd().endsWith('<!--強化書ここまで-->')) throw new Error('not kyoukasho');
  const make=()=>new Response(t,{headers:{'Content-Type':'text/html; charset=utf-8'}});
  try{ await (await caches.open(BOX)).put(PAGE,make()); }catch(e){}
  return make();
}
const saved=async()=>(await caches.open(BOX)).match(PAGE);

self.addEventListener('install',e=>{ self.skipWaiting(); e.waitUntil(refresh()); });
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  // 消すのは強化書の古い分だけ（同じ置き場所にある、ほかのアプリの分はさわらない）
  for(const k of await caches.keys()) if(k.startsWith(PRE)&&k!==BOX) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const q=e.request, u=new URL(q.url);
  if(q.mode!=='navigate'||q.method!=='GET') return;
  if(u.origin+u.pathname!==PAGE && u.origin+u.pathname!==PAGE+'index.html') return;
  const net=refresh(); e.waitUntil(net.catch(()=>{}));
  e.respondWith((async()=>{
    const old=await saved().catch(()=>null);
    if(!old) return net.catch(()=>fetch(q));
    return Promise.race([net.catch(()=>old), new Promise(r=>setTimeout(r,WAIT,old))]);
  })());
});
