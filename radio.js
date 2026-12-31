// ラジオ。ゲームをしながら聞けるように、再生部分は画面の外（index.html の #radio）に置く
(function () {
  "use strict";
  const KEY = "cloud-quest-radio-v1", STORE = "cloud-quest-audio", EPS = window.EPISODES || [];
  const box = document.getElementById("radio"), title = box.querySelector("b"), au = box.querySelector("audio");
  let R = { done: {}, at: {} }, cur = null, last = 0;
  try { R = Object.assign(R, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { /* 記録なしで続ける */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(R)); } catch (e) { /* 記録なしで続ける */ } };
  // 大きさを付けて、作り直した音声を別のものとして扱う
  const url = e => `${window.AUDIO_BASE}${e.file}?v=${e.size}`, full = e => new URL(url(e), location).href;

  function play(id) {
    cur = EPS.find(e => e.id === id); box.hidden = false; title.textContent = `${cur.no} ${cur.title}`;
    au.src = url(cur); const at = R.at[id] || 0;
    au.onloadedmetadata = () => { if (at > 5 && at < au.duration - 10) au.currentTime = at; };
    au.play().catch(() => { /* 失敗は onerror で知らせる */ });
    if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: title.textContent, artist: "OCI設計ラジオ" });
  }
  au.ontimeupdate = () => { if (cur && Math.abs(au.currentTime - last) > 5) { last = au.currentTime; R.at[cur.id] = last; save(); } };
  au.onended = () => { R.done[cur.id] = true; R.at[cur.id] = 0; save(); const n = EPS[EPS.indexOf(cur) + 1]; if (n) play(n.id); render(); };
  au.onerror = () => { if (cur) title.textContent = `${cur.no}を再生できませんでした。通信か、音声ファイルを確認してください。`; };

  // 端末への保存は、アプリとして配信したときだけ使える
  const canStore = () => "caches" in window && !!(navigator.serviceWorker && navigator.serviceWorker.controller);
  const stored = async () => {
    const box = await caches.open(STORE), keys = (await box.keys()).map(k => k.url), now = EPS.map(full);
    await Promise.all(keys.filter(k => !now.includes(k)).map(k => box.delete(k))); // 古い版を消す
    return EPS.filter(e => keys.includes(full(e))).map(e => e.id);
  };
  const store = async id => (await caches.open(STORE)).add(url(EPS.find(e => e.id === id)));
  const drop = () => caches.delete(STORE);

  // ---- 一覧 ----
  let kept = [], busy = "";
  const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
  const btn = (text, fn, cls, off) => { const b = el("button", "btn " + (cls || ""), text); b.disabled = !!off; b.addEventListener("click", fn); return b; };
  async function keepAll() {
    for (const e of EPS.filter(x => !kept.includes(x.id))) {
      busy = `${e.no}を保存しています…`; render();
      try { await store(e.id); kept.push(e.id); } catch (err) { busy = `${e.no}を保存できませんでした。通信と、端末の空き容量を確認してください。`; render(); return; }
    }
    busy = ""; render();
  }
  // 一覧の中身を返す。表示はゲーム側が行う
  const render = () => window.RADIO.onchange();
  function panel() {
    const out = [el("h1", "", "ラジオ"), el("p", "sub", "1話が終わると、次の話へ進みます。途中で止めても、続きから聞けます。ゲームをしながらでも聞けます。")];
    if (canStore()) {
      out.push(kept.length < EPS.length ? btn(`全話をこの端末に保存する（約${window.AUDIO_MB}MB）`, keepAll, "", busy.endsWith("…")) : btn("保存した音声をこの端末から消す", async () => { await drop(); kept = []; render(); }));
      const s = el("p", "sub", busy || `保存済み ${kept.length}/${EPS.length}話。保存した話は、電波がなくても聞けます。`); s.setAttribute("role", "status"); out.push(s);
    }
    for (const e of EPS) {
      const b = btn("", () => play(e.id), "ep");
      b.append(el("span", "", el("b", "", e.no), el("br"), e.title), el("span", "sub num", `${R.done[e.id] ? "済 ・ " : ""}${kept.includes(e.id) ? "保存 ・ " : ""}${e.min}分`)); out.push(b);
    }
    out.push(el("h2", "", "音声について"), el("p", "", "VOICEVOX:中国うさぎ"), el("p", "", "VOICEVOX:九州そら"),
      el("p", "sub", "この音声を使ったり配ったりするときも、上のクレジット表記と、VOICEVOX・各音声ライブラリの利用規約を守ってください。"));
    return out;
  }
  const refresh = async () => { if (canStore()) { kept = await stored(); render(); } };
  window.RADIO = { panel, refresh, onchange() {}, count: EPS.length, heard: () => EPS.filter(e => R.done[e.id]).length };
  // 閉じるボタンで再生をやめる
  box.querySelector("button").addEventListener("click", () => { au.pause(); box.hidden = true; });
})();
