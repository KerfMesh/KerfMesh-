const cacheName='km-duct-CACHE_VERSION'
const page='/?app=kerfmesh.duct&offline=1'
const assets=ASSET_LIST
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll([page,...assets])))
})
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('km-duct-')&&k!==cacheName).map(k=>caches.delete(k)))))
})
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url)
 if(r.method!=='GET'||u.origin!==location.origin)return
 if(u.pathname+u.search!==page&&!assets.includes(u.pathname))return
 event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(r))||fetch(r)))
})
