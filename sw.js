// オフラインでも遊べるように、ゲーム一式を端末に置く。VERSION は tools/build_app.py が書き換える
const VERSION = "fb5e1f0f3f", GAME = "cloud-quest-" + VERSION, AUDIO = "cloud-quest-audio";
const FILES = ["./", "index.html", "style.css", "data.js", "episodes.js", "sprites.js", "sprites2.js", "radio.js", "game.js", "manifest.webmanifest", "icons/192.png", "icons/512.png", "icons/180.png"];

self.addEventListener("install", e => e.waitUntil(caches.open(GAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("cloud-quest-") && k !== GAME && k !== AUDIO).map(k => caches.delete(k)))).then(() => self.clients.claim())));

async function audio(req) {
  const hit = await (await caches.open(AUDIO)).match(req.url), range = /bytes=(\d+)-(\d*)/.exec(req.headers.get("range") || "");
  if (!hit) return fetch(req);
  if (!range) return hit;
  // 音声の途中からの再生には、部分だけを返す必要がある
  const all = await hit.blob(), from = +range[1], to = range[2] ? Math.min(+range[2], all.size - 1) : all.size - 1;
  if (from >= all.size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${all.size}` } });
  return new Response(all.slice(from, to + 1), { status: 206, headers: { "Content-Type": "audio/mpeg", "Content-Length": to - from + 1, "Content-Range": `bytes ${from}-${to}/${all.size}`, "Accept-Ranges": "bytes" } });
}
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  if (new URL(e.request.url).pathname.endsWith(".mp3")) { e.respondWith(audio(e.request)); return; }
  e.respondWith(caches.open(GAME).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
