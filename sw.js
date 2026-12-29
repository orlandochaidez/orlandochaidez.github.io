var CACHE='orlando-home-v1';
var ASSETS=['./','index.html','manifest.webmanifest','icon.svg'];
var HOME=['/','/index.html','/manifest.webmanifest','/icon.svg'];
self.addEventListener('install',function(e){e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(ASSETS)}).then(function(){return self.skipWaiting()}))});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(keys){return Promise.all(keys.map(function(k){if(k!==CACHE&&k.indexOf('orlando-home')===0)return caches.delete(k)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener('fetch',function(e){
  if(e.request.method!=='GET')return;
  var url=new URL(e.request.url);
  if(url.origin!==self.location.origin||HOME.indexOf(url.pathname)===-1)return;
  e.respondWith(fetch(e.request).then(function(res){
    if(res&&res.ok){var copy=res.clone();caches.open(CACHE).then(function(c){c.put(e.request,copy)})}
    return res;
  }).catch(function(){return caches.match(e.request,{ignoreSearch:true}).then(function(hit){return hit||caches.match('index.html')})}));
});
