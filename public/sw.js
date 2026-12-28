// 정적 파일을 배포 판마다 따로 보관하는 서비스 워커.
// 이 게임은 모듈 수백 개를 그대로 내려받으므로, 다시 들어올 때마다 서버에 일일이 되묻지 않게 한다.
//   · /api/version 이 알려 주는 판 식별자마다 보관함을 하나씩 둔다. 한 판 안의 파일은 바뀌지 않으므로
//     보관함에 있으면 바로 쓴다. 판이 바뀌면 옛 보관함을 통째로 버린다(새 파일과 옛 파일이 섞이지 않는다).
//   · 문서(HTML)는 언제나 서버에서 새로 받는다.
//   · 식별자를 받지 못하면(로컬 실행, 서버가 꺼 둔 경우) 아무것도 보관하지 않고 그대로 통과시킨다.
const prefix="yuram-static-";
let release=null; // {id, checked}

async function currentRelease(force){
  if(release&&!force&&Date.now()-release.checked<60000)return release.id;
  let id=release?.id??null,answered=false;
  try{
    const response=await fetch(new URL("api/version",self.registration.scope),{cache:"no-store"});
    if(response.ok){
      const body=await response.json();
      id=typeof body.id==="string"&&/^[\w.-]{6,64}$/.test(body.id)?body.id:null;
      answered=true;
    }else if(response.status===404){id=null;answered=true;}
  }catch{} // 연결이 끊겼으면 마지막으로 알던 판을 그대로 쓴다.
  release={id,checked:Date.now()};
  if(answered){
    for(const key of await caches.keys())
      if(key.startsWith(prefix)&&key!==prefix+id)await caches.delete(key);
  }
  return id;
}

self.addEventListener("install",()=>{self.skipWaiting();});
self.addEventListener("activate",event=>{event.waitUntil(self.clients.claim());});
self.addEventListener("fetch",event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=="GET"||url.origin!==self.location.origin||request.headers.has("range"))return;
  const scope=new URL(self.registration.scope).pathname;
  if(!url.pathname.startsWith(scope)||url.pathname.startsWith(scope+"api/")||url.pathname===scope+"sw.js")return;
  event.respondWith(serve(event,request));
});
async function serve(event,request){
  const page=request.mode==="navigate";
  const id=await currentRelease(page);
  if(!id)return fetch(request);
  const cache=await caches.open(prefix+id);
  if(!page){
    const kept=await cache.match(request);
    if(kept)return kept;
  }
  try{
    const response=await fetch(request);
    if(response.status===200&&response.type==="basic")
      event.waitUntil(cache.put(request,response.clone()).catch(()=>{}));
    return response;
  }catch(error){
    const kept=await cache.match(request);
    if(kept)return kept;
    throw error;
  }
}
