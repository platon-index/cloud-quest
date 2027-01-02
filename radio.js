// ラジオ。ゲームをしながら聞けるように、再生部分は画面の外（index.html の #radio）に置く
(function () {
  "use strict";
  const KEY = "cloud-quest-radio-v1", STORE = "cloud-quest-audio", EPS = window.EPISODES || [];
  const box = document.getElementById("radio"), title = box.querySelector("b"), [a1, a2] = box.querySelectorAll("audio");
  let au = a1, spare = a2; // au: 聞いている話。spare: 次の話の準備用
  let R = { done: {}, at: {}, rate: 1 }, cur = null, last = 0;
  try { R = Object.assign(R, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { /* 記録なしで続ける */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(R)); } catch (e) { /* 記録なしで続ける */ } };
  // 大きさを付けて、作り直した音声を別のものとして扱う
  const url = e => `${window.AUDIO_BASE}${e.file}?v=${e.size}`, full = e => new URL(url(e), location).href;

  // 画面を消している間に再生が一度でも途切れると、スマホが音を止めることがある。
  // そこで再生部分を2つ使い、今の話の最後の無音（TAIL秒以上ある）の間に、次の話を始めておく
  const AHEAD = 60, TAIL = 2.5;
  let ready = null, starting = false; // ready: spareに読み込んだ次の話。starting: その再生を始めている途中
  const next = () => EPS[EPS.indexOf(cur) + 1];

  // at: 始める位置。自分で選んだ話は続きから、自動で進んだ話は最初から始める
  function load(el, e, at) {
    el.onloadedmetadata = () => { if (at > 5 && at < el.duration - 10) el.currentTime = at; };
    el.preload = "auto"; el.src = url(e);
  }
  function unload(el) { el.onloadedmetadata = null; el.pause(); el.removeAttribute("src"); el.load(); }
  function show(e) {
    cur = e; last = 0; box.hidden = false; title.textContent = `${e.no} ${e.title}`; au.hidden = false; spare.hidden = true;
    if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: title.textContent, artist: "OCI設計ラジオ" });
  }
  function dropNext() { ready = null; starting = false; unload(spare); }
  function play(id, at = R.at[id] || 0) {
    dropNext(); const e = EPS.find(x => x.id === id);
    load(au, e, at); show(e); au.play().catch(() => { /* 失敗は onerror で知らせる */ });
  }
  const finish = () => { R.done[cur.id] = true; R.at[cur.id] = 0; save(); };
  function startNext() {
    const e = ready; starting = true;
    spare.play().then(() => {
      if (ready !== e) return; // 待つ間に、別の話が選ばれた
      finish(); [au, spare] = [spare, au]; ready = null; starting = false; show(e); render();
    }).catch(() => { if (ready !== e) return; dropNext(); if (au.ended) play(e.id, 0); });
  }
  // 読み込み直すと速さは defaultPlaybackRate に戻るので、両方の再生部分にそろえておく
  const setRate = () => { for (const el of [au, spare]) { el.defaultPlaybackRate = R.rate; if (el.playbackRate !== R.rate) el.playbackRate = R.rate; } };
  setRate();
  for (const el of [au, spare]) {
    el.onratechange = () => { if (el === au && el.playbackRate > 0 && el.playbackRate !== R.rate) { R.rate = el.playbackRate; save(); setRate(); } };
    el.ontimeupdate = () => {
      if (el !== au || !cur) return;
      const left = au.duration - au.currentTime, n = next();
      if (left > TAIL && Math.abs(au.currentTime - last) > 5) { last = au.currentTime; R.at[cur.id] = last; save(); }
      if (!n || au.paused || starting) return;
      if (left < AHEAD && !ready) { ready = n; load(spare, n, 0); }
      if (left < TAIL && ready) startNext();
    };
    el.onended = () => {
      if (el !== au) { if (!ready) unload(el); return; } // 次の話に移ったあとの、前の話の終わり
      finish(); const n = next(); if (n && !starting) play(n.id, 0); render();
    };
    el.onerror = () => {
      if (el === au && cur) title.textContent = `${cur.no}を再生できませんでした。通信か、音声ファイルを確認してください。`;
      else if (ready && !starting) ready = null; // 先読みの失敗。次の機会に読み込み直す
    };
  }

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
  box.querySelector("button").addEventListener("click", () => { au.pause(); dropNext(); box.hidden = true; });
})();
