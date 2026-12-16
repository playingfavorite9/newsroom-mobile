const name='newsroom-private-v1'
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(name)
 await cache.addAll(['./','./app.webmanifest','./open.js','./icon-180.png','./icon-192.png','./icon-512.png','./edition.bin'])
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 if(!event.request.url.startsWith(self.registration.scope)||event.request.method!=='GET')return
 event.respondWith((async()=>{
  const cache=await caches.open(name)
  try{
   const response=await fetch(event.request,{cache:'no-store'})
   if(response.ok)await cache.put(event.request,response.clone())
   return response
  }catch{return (await cache.match(event.request))||Response.error()}
 })())
})
