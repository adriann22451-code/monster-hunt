/* Monster Hunt service worker
   - the page itself is network-first, so a new index.html shows up on the next
     load; if you're offline the cached copy is used instead
   - game art (assets/…) and the Google Fonts are cached as they are used and
     refreshed in the background (stale-while-revalidate), so after one full
     online session the game also starts offline
   - background music is streamed from another site and is never cached
   Bump VERSION when you want to throw the old caches away. */
const VERSION = 'v126';
const CORE_CACHE = 'mh-core-' + VERSION;
const RUNTIME_CACHE = 'mh-runtime'; // stable across versions: bumping VERSION must not throw away every cached arena/sheet and force a full re-download
const CORE = [
  './', 'index.html', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', function(e){
  e.waitUntil(caches.open(CORE_CACHE).then(function(c){ return c.addAll(CORE); }).then(function(){ return self.skipWaiting(); }));
});

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k.indexOf('mh-') === 0 && k !== CORE_CACHE && k !== RUNTIME_CACHE; })
        .map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

function cacheable(res){ return res && (res.status === 200 || res.type === 'opaque'); }

function networkFirst(req){
  return fetch(req).then(function(res){
    if(cacheable(res)){ var copy = res.clone(); caches.open(CORE_CACHE).then(function(c){ c.put('index.html', copy); }); }
    return res;
  }).catch(function(){
    return caches.match('index.html').then(function(r){ return r || caches.match('./'); });
  });
}

function staleWhileRevalidate(req){
  return caches.open(RUNTIME_CACHE).then(function(cache){
    return cache.match(req).then(function(hit){
      var net = fetch(req).then(function(res){
        if(cacheable(res)) cache.put(req, res.clone());
        return res;
      }).catch(function(){ return hit; });
      return hit || net;
    });
  });
}

self.addEventListener('fetch', function(e){
  var req = e.request;
  if(req.method !== 'GET' || req.headers.has('range')) return; // let audio/video streaming go straight to the network
  var url = new URL(req.url);
  if(req.mode === 'navigate'){ e.respondWith(networkFirst(req)); return; }
  if(url.origin === location.origin){
    if(url.pathname.endsWith('/sw.js')) return;
    e.respondWith(staleWhileRevalidate(req)); return;
  }
  if(FONT_HOSTS.indexOf(url.hostname) !== -1){ e.respondWith(staleWhileRevalidate(req)); return; }
});
