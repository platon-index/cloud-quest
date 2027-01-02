(function () {
  "use strict";
  const KEY = "cloud-quest-v1", DAY = 86400000;
  const QUESTIONS = window.TOPICS.flatMap(t => t.questions.map(q => ({ ...q, topic: t.topic })));
  // ネットワークの基礎は、双子の砦で出題する
  function zoneOf(q) { const t = q.topic.replace(/\d/g, ""); return t === "NET" ? "HA" : t === "ELITE" ? "KING" : t; }
  const Q = Object.fromEntries(QUESTIONS.map(q => [q.id, q]));

  // エリアごとの背景・敵・強敵・主。scenes は「入口・奥・主の部屋」
  const ZONES = [
    { id: "SEC", name: "関所の城下町", field: "セキュリティ 25%", mark: "盾", scenes: ["field", "wall", "cave", "boss"],
      foes: ["迷子のパケット", "ザルもんばん", "野良ポート", "名札なしの影", "行き止まりルート", "うっかり設定"], elites: ["開けっぱなしゴーレム", "なりすまし男爵"], bosses: ["全開放ドラゴン", "かぎくい大蛇", "野放し大王ダコ"] },
    { id: "CN", name: "コンテナ港", field: "クラウドネイティブ 20%", mark: "錨", scenes: ["port", "yard", "yard", "hold"],
      foes: ["あばれコンテナ", "もどれないフグ", "コールドスタ", "ずれた設計図"], elites: ["無法クレーン"], bosses: ["さびつき幽霊船"] },
    { id: "DB", name: "地下大書庫", field: "データベース 20%", mark: "書", scenes: ["library", "archive", "archive", "vault"],
      foes: ["ほこりんぼう", "かじりムシ", "うそつきコピー", "やぶれた目次"], elites: ["鎖の司書"], bosses: ["記憶喰いの魔導書"] },
    { id: "OBS", name: "星見の塔", field: "オブザーバビリティ 20%", mark: "星", scenes: ["night", "dome", "dome", "star"],
      foes: ["うそつきアラーム", "ノイズコウモリ", "黒ぬり巻物", "見のがしフクロウ"], elites: ["大音量スピーカー"], bosses: ["百目の星くらげ"] },
    { id: "HA", name: "双子の砦", field: "高可用性・災害対策 15%、ネットワークの基礎", mark: "砦", scenes: ["bridge", "fort", "fort", "storm"],
      foes: ["ひとりぼっち柱", "もらい火スパーク", "古すぎる避難地図", "かたわれの盾"], elites: ["停電の鎧"], bosses: ["双頭の災厄竜"] }
  ].map(z => ({ ...z, open: QUESTIONS.some(q => zoneOf(q) === z.id) }));
  const KINGS = { id: "KING", name: "四天王の間", field: "全分野の総合問題", mark: "王", names: ["要件の賢者", "障害の女王", "沈黙の黒騎士", "雲の覇王"], stats: [[44, 20], [54, 23], [66, 26], [84, 29]] };
  const PLACES = [...ZONES, KINGS], place = id => PLACES.find(z => z.id === id);
  const sceneOf = r => r.zone === "KING" ? "sky" : place(r.zone).scenes[[0, 0, 1, 2, 2, 3][r.floor]];

  // 補助カード（学習内容ではなく、戦い方を変えるカード）
  const CARDS = {
    scout: { name: "調査", cost: 1, text: "まちがいの答えを1つ消す" },
    guard: { name: "守りの構え", cost: 1, text: "ブロック8を得る" },
    boost: { name: "力をためる", cost: 2, text: "次の正解のダメージ2倍" },
    heal: { name: "ひと休み", cost: 1, text: "HPを6回復（戦闘中1回）", once: true },
    draw: { name: "ひらめき", cost: 0, text: "カードを1枚引く" },
    weak: { name: "足止め", cost: 1, text: "このターンの敵の攻撃を半分に" },
    bet: { name: "大勝負", cost: 1, text: "正解ならダメージ+12、不正解なら被ダメージ+6" },
    chain: { name: "追い風", cost: 1, text: "連続正解を1つ増やす" }
  };
  const RELICS = {
    lamp: { name: "予備のランプ", text: "戦闘開始時にブロック8" },
    book: { name: "旅の手引き", text: "毎ターンの気力+1" },
    boots: { name: "丈夫な靴", text: "不正解のとき、受けるダメージ-4" },
    flag: { name: "勝ちどきの旗", text: "連続正解のダメージがさらに+2" },
    coffee: { name: "熱いコーヒー", text: "戦闘に勝つとHPを6回復" }
  };
  // 相棒の特技の説明。n は強さ
  const EFFECTS = {
    block: n => `戦闘開始時にブロック${n}`, wall: n => `毎ターン、ブロック${n}`, atk: n => `敵の攻撃力-${n}`, guard: n => `不正解のとき、受けるダメージ-${n}`, calm: n => `正解したターンに受けるダメージ-${n}`,
    shield: n => `戦闘で最初に受ける攻撃を${n >= 100 ? "無効にする" : `${n}%減らす`}`, cap: n => `一度に受けるダメージの、${n}を超えた分を3分の1減らす`, alarm: n => `HPが半分以下の間、敵の攻撃力-${n}`, brace: n => `ダメージを受けた次のターンに、ブロック${n}`,
    dmg: n => `正解のダメージ+${n}`, big: n => `強敵・主・四天王へのダメージ+${n}`, open: n => `戦闘で最初の正解だけ、ダメージ+${n}`, again: n => `「再戦の要件」に正解すると、ダメージ+${n}`, revenge: n => `不正解の次の正解で、ダメージ+${n}`, streak: n => `連続正解1回ごとのダメージ+${n}`,
    combo: n => `連続正解${n}の状態で戦闘開始`, hint: () => "戦闘の最初に、まちがいを1つ消す", keep: () => "戦闘中1回、不正解でも連続正解が切れない", keepheal: n => `そのときHPを${n}回復`, endure: n => `冒険中1回、たおれてもHP${n}で耐える`,
    maxhp: n => `最大HP+${n}で出発`, rescue: n => `戦闘に勝ったときHPが半分以下なら、HPを${n}回復`, right: n => `正解するとHPを${n}回復`, camp: n => `野営の回復+${n}`, chest: n => `宝箱を開けるとHPも${n}回復`,
    card: n => `毎ターンのカード+${n}枚`, first: n => `戦闘の最初のターンは、カード+${n}枚`, energy: n => `戦闘の最初のターンは、気力+${n}`, tick: n => `${n > 1 ? `${n}ターンごと` : "毎ターン"}に気力+1`, carry: n => `使わずに残した気力を、${n}まで次のターンに持ちこす`,
    relic: n => `旅の道具を${n}つ持って出発`, ready: n => `戦闘の最初に、山札の${READY.slice(0, n).map(c => `「${CARDS[c].name}」`).join("")}が手札に加わる`, plus: n => `「守りの構え」のブロック+${n}`, search: n => `「調査」を使うと、カードを${n}枚引く`, seek: n => `「調査」を使うと、ブロック${n}`,
    offer: n => `勝利後にえらべるカード+${n}枚`, reroll: n => `勝利後のカードを、冒険中${n}回まで引き直せる`, grow: n => `仲間の育つ速さが${n}倍`
  };
  const READY = ["scout", "guard", "boost"];
  // サービスごとの特技。効果: [Lv1〜2, Lv3〜4, Lv5] の強さ。0はまだ使えない
  const SKILL = {
    "Bastion": { block: [6, 8, 10] }, "ZPR": { guard: [3, 4, 6] }, "Network Firewall": { dmg: [3, 4, 6] }, "Cloud Guard": { hint: [1, 1, 1], block: [0, 3, 6] }, "Security Zones": { shield: [50, 65, 80] }, "NSG": { atk: [2, 3, 4] },
    "IAM": { card: [1, 1, 1], first: [0, 1, 2] }, "WAF": { calm: [2, 3, 4] }, "Certificates": { keep: [1, 1, 1], keepheal: [0, 3, 6] }, "KMS": { chest: [12, 15, 20] }, "Organizations": { grow: [2, 2.25, 2.5] },
    "OKE": { big: [5, 7, 10] }, "Container Instances": { open: [8, 10, 13] }, "OCI DevOps": { offer: [2, 3, 4] }, "OCIR": { relic: [1, 1, 2], maxhp: [0, 4, 4] }, "Functions": { energy: [2, 3, 4], first: [1, 1, 2] }, "Resource Manager": { ready: [1, 2, 3] },
    "Data Guard": { endure: [1, 5, 10] }, "Autonomous": { right: [2, 3, 4] }, "Recovery Service": { camp: [12, 16, 20] }, "分散Database": { cap: [10, 8, 6] }, "OCI Cache": { first: [2, 3, 4] },
    "Monitoring": { alarm: [4, 5, 7] }, "Notifications": { combo: [1, 1, 1], block: [0, 3, 6] }, "Logging": { again: [8, 11, 15] }, "Audit": { revenge: [6, 9, 12] }, "Connector Hub": { carry: [1, 2, 3] }, "OCI Search": { search: [1, 1, 1], seek: [0, 2, 4] },
    "AD・FD": { brace: [3, 4, 5] }, "Compute": { tick: [2, 2, 1], energy: [0, 1, 0] }, "Load Balancer": { wall: [2, 2, 2], block: [0, 3, 5] }, "Object Storage": { maxhp: [8, 10, 12] }, "Block Volume": { plus: [3, 4, 6] }, "Full Stack DR": { rescue: [8, 11, 15] }, "DRG": { reroll: [1, 2, 3] }, "FastConnect・VPN": { streak: [2, 3, 4] }
  };
  const rank = lv => lv >= 5 ? 2 : lv >= 3 ? 1 : 0;
  const skillText = (s, lv = level(s)) => Object.entries(SKILL[s] || {}).filter(([, v]) => v[rank(lv)]).map(([e, v]) => EFFECTS[e](v[rank(lv)])).join("。") || "なし";
  // 今の相棒がその特技を持つときだけ、強さを返す
  const skill = e => { const s = S.run && S.run.buddy, k = s && SKILL[s] && SKILL[s][e]; return k ? k[rank(level(s))] : 0; };
  const VOWS = {
    nocard: { name: "カード断ち", text: "補助カードを使わない" },
    half: { name: "背水の陣", text: "最大HPが半分" },
    strong: { name: "強敵ぞろい", text: "敵の攻撃力が1.25倍" }
  };
  const STARS = { clear: "エリアをクリア", nocard: "「カード断ち」でクリア", half: "「背水の陣」でクリア", strong: "「強敵ぞろい」でクリア", all: "縛り3つ同時にクリア" };

  const fresh = () => ({ hero: null, own: null, badges: [], depth: 0, srs: {}, dex: {}, wins: 0, run: null, foes: {}, stars: {}, recent: [], buddy: null, vows: [], sound: false });
  let S = fresh(), storageOk = true, view = "home", fx = null, dest = null, audio = null;
  try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { storageOk = false; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); storageOk = true; } catch (e) { storageOk = false; } };

  const rand = n => Math.floor(Math.random() * n);
  const pick = a => a[rand(a.length)];
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ---- 効果音（最初は切ってある） ----
  const TUNES = { ok: [[660, .07], [880, .1]], ng: [[220, .12], [165, .16]], get: [[523, .1], [659, .1], [784, .1], [1047, .25]], win: [[523, .12], [523, .08], [659, .12], [784, .12], [1047, .35]] };
  function play8(name) {
    if (!S.sound) return;
    try {
      audio = audio || new AudioContext(); let t = audio.currentTime + .02;
      for (const [f, d] of TUNES[name]) {
        const o = audio.createOscillator(), v = audio.createGain(); o.type = "square"; o.frequency.value = f;
        v.gain.setValueAtTime(.05, t); v.gain.linearRampToValueAtTime(0, t + d); o.connect(v).connect(audio.destination); o.start(t); o.stop(t + d); t += d;
      }
    } catch (e) { /* 音が出せない環境では無音で続ける */ }
  }

  // ---- 復習の間隔 ----
  const GAP = [0, 1, 3, 7, 14, 30];
  const isRematch = id => !!(S.srs[id] && S.srs[id].miss);
  function record(id, ok) {
    const r = S.srs[id] || { box: 0, seen: 0, right: 0 };
    r.seen++;
    if (ok) {
      r.right++;
      // 期限前の正解では間隔を延ばさない
      if (!r.due || r.due <= Date.now()) r.box = Math.min(5, r.box + 1);
      r.miss = false;
    } else { r.box = 0; r.miss = true; }
    r.due = ok ? Math.max(r.due || 0, Date.now() + GAP[r.box] * DAY) : 0;
    S.srs[id] = r;
    const grown = [];
    if (ok) Q[id].services.forEach(s => {
      const n = S.dex[s] || 0, before = level(s);
      S.dex[s] = n + (skill("grow") || 1);
      grown.push({ s, type: !n ? "get" : level(s) > before ? "up" : "" });
    });
    return grown;
  }
  function nextQuestion(run) {
    const recent = run.asked.slice(-3), count = id => run.asked.filter(x => x === id).length;
    // 四天王の間では、総合問題と各エリアの問題を交互に出す
    const mixed = run.zone === "KING" && run.asked.length % 2 === 1;
    const pool = QUESTIONS.filter(q => (mixed ? zoneOf(q) !== "KING" : zoneOf(q) === run.zone) && !recent.includes(q.id)), inPool = new Set(pool.map(q => q.id));
    // 最近の冒険で見た問題は後回しにする
    const recent2 = new Set(S.recent.filter(x => inPool.has(x)).slice(-Math.floor(pool.length * .75)));
    const score = q => {
      const r = S.srs[q.id];
      return count(q.id) * 10 + (!r ? 2 : r.miss ? 0 : r.due <= Date.now() ? 1 : 4) + Math.random() * 1.5 - (r && r.miss ? 8 : 0) + (!(r && r.miss) && recent2.has(q.id) ? 7 : 0);
    };
    return pool.map(q => [score(q), q]).sort((a, b) => a[0] - b[0])[0][1];
  }
  const level = s => Math.min(5, Math.floor(Math.sqrt(S.dex[s] || 0)));

  // ---- 冒険 ----
  function startRun(zone) {
    const mid = () => shuffle(["battle", "battle", "rest", "chest"]).slice(0, 2);
    const max = (S.vows.includes("half") ? 20 : 40), king = zone === "KING";
    S.run = {
      buddy: S.buddy, vows: [...S.vows], events: [], zone, floor: 0, hp: max, max, deck: ["scout", "scout", "guard", "guard", "boost", "draw"], relics: king ? shuffle(Object.keys(RELICS)).slice(0, 2) : [], asked: [], right: 0, missed: [],
      floors: king ? [["king"], ["rest", "chest"], ["king"], ["rest", "chest"], ["king"], ["rest", "chest"], ["king"]] : [["battle"], mid(), ["battle", "chest"], ["elite"], ["rest", "chest"], ["boss"]], phase: "map", battle: null
    };
    S.run.max += skill("maxhp"); S.run.hp = S.run.max;
    for (const x of shuffle(Object.keys(RELICS)).filter(x => !S.run.relics.includes(x)).slice(0, skill("relic"))) S.run.relics.push(x);
    save(); go("run");
  }
  const vow = v => !!(S.run && S.run.vows && S.run.vows.includes(v));
  function enter(kind) {
    const r = S.run;
    if (kind === "battle" || kind === "elite" || kind === "boss" || kind === "king") {
      const z = place(r.zone), no = r.floor / 2, base = kind === "king" ? KINGS.stats[no] : { battle: [20, 9], elite: [34, 12], boss: [54, 14] }[kind];
      const k = 1 + S.depth * 0.06;
      // まだ会っていない敵を優先する
      const list = kind === "king" ? [KINGS.names[no]] : z[{ battle: "foes", elite: "elites", boss: "bosses" }[kind]], unseen = list.filter(x => !S.foes[x]);
      const name = pick(unseen.length ? unseen : list), hp = Math.round(base[0] * k);
      r.battle = { kind, name, hp, max: hp, atk: Math.max(1, Math.round(base[1] * k * (vow("strong") ? 1.25 : 1)) - skill("atk")), block: (r.relics.includes("lamp") ? 8 : 0) + skill("block"), combo: kind === "king" && r.floor ? r.combo : (kind === "king" ? 1 : 0) + skill("combo"), draw: shuffle(r.deck), discard: [], used: [], turn: 0 };
      r.phase = "battle"; newTurn();
    } else if (kind === "rest") { r.hp = Math.min(r.max, r.hp + 15 + skill("camp")); r.phase = "rest"; }
    else {
      const left = Object.keys(RELICS).filter(x => !r.relics.includes(x));
      r.gift = left.length ? pick(left) : null;
      if (r.gift) r.relics.push(r.gift); else r.hp = r.max;
      r.hp = Math.min(r.max, r.hp + skill("chest"));
      r.phase = "chest";
    }
    save(); render();
  }
  function drawCard(b) {
    if (!b.draw.length) { b.draw = shuffle(b.discard); b.discard = []; }
    if (b.draw.length) b.hand.push(b.draw.pop());
  }
  // 今の敵の攻撃力。警報の特技は、HPが減っている間だけ効く
  const foeAtk = () => { const r = S.run; return Math.max(1, r.battle.atk - (r.hp <= r.max / 2 ? skill("alarm") : 0)); };
  function newTurn() {
    const r = S.run, b = r.battle, q = nextQuestion(r);
    b.discard.push(...(b.hand || [])); b.hand = [];
    b.turn++; b.q = q.id; b.rematch = isRematch(q.id); r.asked.push(q.id);
    S.recent = [...S.recent.filter(x => x !== q.id), q.id].slice(-400);
    b.order = shuffle(q.options.map(o => o.id)); b.out = []; b.chosen = null; b.log = null;
    b.energy = 2 + (r.relics.includes("book") ? 1 : 0) + (b.turn === 1 ? skill("energy") : 0) + (skill("tick") && b.turn % skill("tick") === 0 ? 1 : 0) + (b.carry || 0); b.carry = 0; b.block += skill("wall") + (b.brace ? skill("brace") : 0); b.brace = false; b.mult = 1; b.weak = false; b.bet = 0;
    if (b.turn === 1) for (const c of READY.slice(0, skill("ready"))) { const i = b.draw.indexOf(c); if (i >= 0 && !vow("nocard")) b.hand.push(...b.draw.splice(i, 1)); }
    if (!vow("nocard")) for (let i = 0; i < 3 + skill("card") + (b.turn === 1 ? skill("first") : 0); i++) drawCard(b);
    if (skill("hint") && b.turn === 1) b.out.push(pick(wrongLeft(b)));
  }
  const wrongLeft = b => b.order.filter(id => id !== Q[b.q].answer && !b.out.includes(id));
  function canPlay(b, c) {
    if (CARDS[c].cost > b.energy || b.chosen) return false;
    if (c === "scout") return wrongLeft(b).length > 1;
    if (c === "draw") return b.draw.length + b.discard.length > 0;
    return true;
  }
  function play(i) {
    const r = S.run, b = r.battle, c = b.hand[i];
    if (!canPlay(b, c)) return;
    b.hand.splice(i, 1); b.energy -= CARDS[c].cost;
    if (c === "scout") { b.out.push(pick(wrongLeft(b))); b.block += skill("seek"); for (let n = skill("search"); n > 0; n--) drawCard(b); }
    if (c === "guard") b.block += 8 + skill("plus");
    if (c === "boost") b.mult *= 2;
    if (c === "heal") r.hp = Math.min(r.max, r.hp + 6);
    if (c === "draw") drawCard(b);
    if (c === "weak") b.weak = true;
    if (c === "bet") b.bet++;
    if (c === "chain") b.combo++;
    (CARDS[c].once ? b.used : b.discard).push(c);
    save(); render();
  }
  function answer(id) {
    const r = S.run, b = r.battle;
    if (b.chosen || b.out.includes(id)) return;
    const ok = id === Q[b.q].answer;
    b.chosen = id; const grown = record(b.q, ok);
    r.events = grown.filter(x => x.type);
    let dealt = 0, lvUp = 0, saved = false;
    if (ok) {
      const lv = Math.max(...Q[b.q].services.map(level));
      dealt = (10 + lv + b.combo * (2 + (r.relics.includes("flag") ? 2 : 0) + skill("streak")) + b.bet * 12) * b.mult + skill("dmg") + (b.kind !== "battle" ? skill("big") : 0) + (b.rematch ? skill("again") : 0) + (b.opened ? 0 : skill("open")) + (b.revenge ? skill("revenge") : 0);
      b.opened = true; b.revenge = false;
      lvUp = lv * b.mult;
      r.hp = Math.min(r.max, r.hp + skill("right"));
      b.combo++; r.right++; b.hp = Math.max(0, b.hp - dealt);
    } else { b.revenge = true; if (skill("keep") && !b.kept) { b.kept = true; r.hp = Math.min(r.max, r.hp + skill("keepheal")); } else b.combo = 0; if (!r.missed.includes(b.q)) r.missed.push(b.q); }
    let hurt = 0, blocked = 0;
    b.carry = Math.min(b.energy, skill("carry"));
    if (b.hp > 0) {
      // 正解すると、敵の攻撃は半分になる
      let atk = foeAtk() + (ok ? 0 : b.bet * 6);
      if (ok) atk = b.combo >= 3 ? 0 : Math.floor(atk / 2);
      if (b.weak) atk = Math.floor(atk / 2);
      if (!ok && r.relics.includes("boots")) atk = Math.max(0, atk - 4);
      atk = Math.max(0, atk - skill(ok ? "calm" : "guard"));
      if (atk && skill("shield") && !b.shielded) { b.shielded = true; atk = Math.floor(atk * (1 - skill("shield") / 100)); }
      if (skill("cap") && atk > skill("cap")) atk -= Math.ceil((atk - skill("cap")) / 3);
      blocked = Math.min(b.block, atk); b.block -= blocked; hurt = atk - blocked;
      r.hp = Math.max(0, r.hp - hurt);
      if (!r.hp && skill("endure") && !r.endured) { r.endured = true; r.hp = Math.min(r.max, skill("endure")); saved = true; }
      if (hurt) b.brace = true;
    }
    b.log = { ok, dealt, lvUp, hurt, blocked, grown, endured: saved };
    if (b.hp <= 0) S.foes[b.name] = (S.foes[b.name] || 0) + 1;
    play8(ok ? "ok" : "ng");
    fx = ok ? "foe" : "me";
    save(); render(); window.scrollTo(0, 0);
    if (r.events.length) play8("get");
  }
  function afterAnswer() {
    const r = S.run, b = r.battle;
    if (r.hp <= 0) { r.phase = "lose"; S.depth = Math.max(0, S.depth - 1); }
    else if (b.hp <= 0) {
      S.wins++; if (b.kind === "king") r.combo = b.combo;
      if (r.relics.includes("coffee")) r.hp = Math.min(r.max, r.hp + 6);
      r.hp = Math.min(r.max, r.hp + (r.hp <= r.max / 2 ? skill("rescue") : 0));
      if (r.floor === r.floors.length - 1) {
        r.phase = "win"; r.firstBadge = !(S.stars[r.zone] || []).includes("clear") && !S.badges.includes(r.zone);
        if (r.firstBadge && r.zone !== "KING") S.badges.push(r.zone);
        S.depth = Math.min(20, S.depth + 1);
        const have = S.stars[r.zone] || [], now = ["clear", ...(r.vows || []), ...((r.vows || []).length === 3 ? ["all"] : [])];
        r.newStars = now.filter(x => !have.includes(x)); S.stars[r.zone] = [...have, ...r.newStars]; play8("win");
      } else if (vow("nocard")) { r.phase = "reward"; r.offer = []; r.hp = Math.min(r.max, r.hp + 10); }
      else { r.phase = "reward"; r.offer = offer(); }
      r.battle = null;
    } else newTurn();
    save(); render(); window.scrollTo(0, 0);
  }
  const offer = () => shuffle(Object.keys(CARDS)).slice(0, 3 + skill("offer"));
  function reroll() { const r = S.run; r.rerolled = (r.rerolled || 0) + 1; r.offer = offer(); save(); render(); }
  function advance() { const r = S.run; r.floor++; r.phase = "map"; save(); render(); }
  function endRun() { S.run = null; save(); go("home"); }

  // ---- 画面 ----
  const app = document.getElementById("app");
  function h(tag, props, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k === "class") e.className = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (typeof v === "boolean") e[k] = v; else e.setAttribute(k, v);
    }
    kids.flat().forEach(c => { if (c != null && c !== false) e.append(c); });
    return e;
  }
  const btn = (text, fn, cls, dis) => h("button", { class: "btn " + (cls || ""), onclick: fn, disabled: !!dis }, text);
  const bar = (v, m, cls) => { const i = h("i"); i.style.width = (100 * v / m) + "%"; return h("div", { class: "bar " + (cls || "") }, i); };
  const go = v => { view = v; render(); window.scrollTo(0, 0); };

  function heroSelect() {
    const file = h("input", { type: "file", accept: "image/*", onchange: e => loadOwn(e.target.files[0]) });
    return [
      h("h1", {}, "主人公をえらぶ"),
      h("div", { class: "heroes" },
        SPRITES.HEROES.map((x, i) => h("button", { class: S.hero === i ? "on" : "", "aria-pressed": String(S.hero === i), onclick: () => { S.hero = i; save(); render(); } }, SPRITES.hero({ hero: i }, 3), x.name)),
        S.own ? h("button", { class: S.hero === "own" ? "on" : "", "aria-pressed": String(S.hero === "own"), onclick: () => { S.hero = "own"; save(); render(); } }, SPRITES.hero({ hero: "own", own: S.own }, 3), "自分の画像") : null,
        h("label", {}, "＋", h("span", {}, S.own ? "画像を変える" : "好きな画像を使う"), file)),
      h("p", { class: "sub" }, "読み込んだ画像は、この端末のブラウザの中だけに保存されます。ゲームのファイルには入りません。"),
      S.own ? btn("読み込んだ画像を消す", () => { S.own = null; if (S.hero === "own") S.hero = 0; save(); render(); }) : null,
      h("p", { id: "err", class: "bad", role: "alert" }),
      btn("この主人公で決定", () => go("home"), "main", S.hero === null)
    ];
  }
  function loadOwn(f) {
    if (!f) return;
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => {
      const k = Math.min(1, 192 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      const g = c.getContext("2d"); g.imageSmoothingEnabled = k < 1; g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); S.own = c.toDataURL("image/png"); S.hero = "own"; save(); render();
    };
    img.onerror = () => { URL.revokeObjectURL(url); document.getElementById("err").textContent = "この画像は読み込めませんでした。PNGかJPEGを選んでください。"; };
    img.src = url;
  }

  const ALL = [...new Set(QUESTIONS.flatMap(q => q.services))];
  const starText = z => Object.keys(STARS).map(k => (S.stars[z] || []).includes(k) ? "★" : "☆").join("");
  const LEVEL_NOTE = "仲間のサービスの問題に正解すると、その仲間のLvの分だけダメージが増えます（最大+5）。相棒にしていない仲間でも有効です。";
  function depart() {
    const z = place(dest), mine = ALL.filter(s => S.dex[s]);
    return [
      h("h1", {}, z.name + "へ出発"), h("p", { class: "gold stars" }, starText(z.id)),
      h("p", { class: "sub" }, "★の条件：" + (Object.entries(STARS).filter(([k]) => !(S.stars[z.id] || []).includes(k)).map(([, v]) => v).join("、") || "すべて達成")),
      z.id === "KING" ? h("p", {}, "4人と続けて戦う。敵は強いが、連続正解1から始まり、連続正解は次の戦いにも引き継がれる。旅の道具を2つ持って出発する。") : null,
      h("h2", {}, "相棒をえらぶ"), h("p", { class: "sub" }, "特技が使えるのは、えらんだ相棒だけです。特技はLv3とLv5で強くなります。" + LEVEL_NOTE),
      mine.length ? h("div", { class: "heroes" }, mine.map(s => h("button", { class: S.buddy === s ? "on" : "", "aria-pressed": String(S.buddy === s), onclick: () => { S.buddy = S.buddy === s ? null : s; save(); render(); } }, SPRITES.pal(s, level(s), 2), h("b", {}, SPRITES.info(s).nick), h("span", { class: "sub" }, SKILL[s] ? skillText(s) : "")))) : h("p", { class: "sub" }, "まだ仲間がいません。冒険中に正解すると、そのサービスが仲間になります。"),
      h("h2", {}, "縛りをえらぶ（なしでもよい）"),
      Object.entries(VOWS).map(([k, v]) => h("button", { class: "btn vow" + (S.vows.includes(k) ? " on" : ""), "aria-pressed": String(S.vows.includes(k)), onclick: () => { S.vows = S.vows.includes(k) ? S.vows.filter(x => x !== k) : [...S.vows, k]; save(); render(); } }, h("b", {}, (S.vows.includes(k) ? "■ " : "□ ") + v.name), h("br"), h("span", { class: "sub" }, v.text))),
      S.run ? h("p", { class: "bad" }, "途中の冒険があります。出発すると、その冒険は終わります。図鑑と復習の記録は残ります。") : null,
      btn("出発する", () => startRun(dest), "main"), btn("町へもどる", () => go("home"))
    ];
  }

  function home() {
    const due = QUESTIONS.filter(q => { const r = S.srs[q.id]; return r && (r.miss || r.due <= Date.now()); }).length;
    const left = ZONES.filter(z => !S.badges.includes(z.id)).length, kingOpen = !left;
    return [
      h("div", { class: "row between" }, h("h1", {}, "クラウド冒険記"), (S.stars.KING || []).includes("clear") ? h("b", { class: "gold" }, "殿堂入り") : null),
      h("div", { class: "stage town" }, SPRITES.scene("field"), h("div", { class: "me" }, SPRITES.hero(S, 3)), Object.keys(S.dex).slice(-4).map(s => h("div", { class: "walk" }, SPRITES.pal(s, level(s), 2)))),
      h("div", { class: "panel row" }, h("div", { class: "grow" },
        h("div", { class: "badges", "aria-label": `バッジ ${S.badges.length}/5` }, ZONES.map(z => h("span", { class: "badge" + (S.badges.includes(z.id) ? " got" : "") }, z.mark))),
        h("p", { class: "sub num" }, `勝利 ${S.wins}回 ・ 復習待ち ${due}問 ・ 難度 ${S.depth}`))),
      S.run ? btn("冒険のつづきから", () => go("run"), "main") : null,
      h("h2", {}, "行き先"),
      ZONES.map(z => h("button", { class: "btn zone", disabled: !z.open, onclick: () => { dest = z.id; go("depart"); } },
        h("span", { class: "badge" + (S.badges.includes(z.id) ? " got" : "") }, z.mark),
        h("span", {}, z.name, h("br"), h("span", { class: "sub" }, z.field), z.open ? h("span", { class: "gold stars" }, " " + starText(z.id)) : null), h("span", { class: "sub" }, z.open ? "出発" : "準備中"))),
      h("button", { class: "btn zone king", disabled: !kingOpen, onclick: () => { dest = "KING"; go("depart"); } }, h("span", { class: "badge" + ((S.stars.KING || []).includes("clear") ? " got" : "") }, "王"),
        h("span", {}, "四天王の間", h("br"), h("span", { class: "sub" }, kingOpen ? KINGS.field : `5つのバッジを集めると開く（あと${left}つ）`), kingOpen ? h("span", { class: "gold stars" }, " " + starText("KING")) : null), h("span", { class: "sub" }, kingOpen ? "挑戦" : "")),
      h("h2", {}, "準備"),
      btn(`図鑑（仲間 ${Object.keys(S.dex).length}/${ALL.length} ・ 敵 ${Object.keys(S.foes).length}/${Object.keys(SPRITES.FOES).length}）`, () => go("dex")), btn(`効果音：${S.sound ? "入" : "切"}`, () => { S.sound = !S.sound; save(); render(); play8("ok"); }), btn("主人公を変える", () => go("hero")),
      btn(`ラジオを聞く（全${RADIO.count}話 ・ 聞き終えた ${RADIO.heard()}話）`, () => { go("radio"); RADIO.refresh(); }),
      !storageOk ? h("p", { class: "bad" }, "このブラウザでは記録を保存できません。") : null
    ];
  }
  const radio = () => [...RADIO.panel(), btn("もどる", () => go("home"), "main")];
  RADIO.onchange = () => { if (view === "radio") render(); };

  const next = s => (level(s) + 1) ** 2;
  function dex() {
    return [
      h("h1", {}, "図鑑"), h("h2", {}, `仲間 ${Object.keys(S.dex).length}/${ALL.length}`),
      h("p", { class: "sub" }, "正解したサービスが仲間になり、正解を重ねると育ちます。Lv3でリボン、Lv5で王冠をもらい、特技も強くなります。負けても減りません。"), h("p", { class: "sub" }, LEVEL_NOTE),
      ALL.map(s => {
        const n = S.dex[s] || 0, lv = level(s), i = SPRITES.info(s);
        return h("div", { class: "panel dex" }, h("div", { class: n ? "" : "shade" }, SPRITES.pal(s, lv, 3)),
          n ? h("div", {}, h("b", {}, i.nick), h("span", { class: "gold num" }, `  Lv ${lv}`), h("p", { class: "sub" }, `${s} ・ ${i.kind}`), bar(lv >= 5 ? 1 : n - lv * lv, lv >= 5 ? 1 : next(s) - lv * lv, "xp"),
            h("p", { class: "sub" }, `特技：${skillText(s)}`), lv < 5 ? h("p", { class: "sub" }, `Lv${lv < 3 ? 3 : 5}で：${skillText(s, lv < 3 ? 3 : 5)}`) : null, lv ? h("p", { class: "sub num" }, `Lvの効果：${s}の問題でダメージ+${lv}`) : null) : h("div", {}, h("b", {}, "？？？"), h("p", { class: "sub" }, "まだ出会っていない")));
      }),
      h("h2", {}, `敵 ${Object.keys(S.foes).length}/${Object.keys(SPRITES.FOES).length}`),
      h("div", { class: "heroes" }, Object.keys(SPRITES.FOES).map(f => h("div", { class: "card" }, h("div", { class: S.foes[f] ? "" : "shade" }, SPRITES.foe(f, 2)), S.foes[f] ? f : "？？？", S.foes[f] ? h("span", { class: "sub num" }, `${S.foes[f]}回`) : null))),
      btn("もどる", () => go("home"), "main")
    ];
  }
  // 仲間になったとき・レベルが上がったときの演出
  function celebrate() {
    const e = S.run.events[0], lv = level(e.s), i = SPRITES.info(e.s), get = e.type === "get";
    const close = () => { S.run.events.shift(); save(); render(); if (S.run.events.length) play8("get"); };
    const extra = lv === 3 ? "リボンをもらって、特技も強くなった！" : lv === 5 ? "王冠をかぶって、特技も強くなった！" : "";
    return h("div", { class: "veil", role: "dialog", "aria-modal": "true", "aria-label": get ? "仲間になった" : "レベルアップ" },
      h("div", { class: "party" }, h("div", { class: "rays" }), Array.from({ length: 12 }, (_, k) => { const s = h("i", { class: "spark" }); s.style.setProperty("--a", k * 30 + "deg"); s.style.animationDelay = (k % 4) * .08 + "s"; return s; }), h("div", { class: "hop" }, SPRITES.pal(e.s, lv, 6))),
      h("p", { class: "gold big" }, get ? `${i.nick}が仲間になった！` : `${i.nick}が Lv ${lv} になった！`),
      h("p", {}, get ? `${e.s} ・ ${i.kind}` : `このサービスの問題で、ダメージ+${lv}　${extra}`),
      get ? h("p", { class: "sub" }, `特技：${skillText(e.s)}。次の冒険から相棒にできる。`) : null,
      btn(get ? "よろしく！" : "やった！", close, "main"));
  }
  const route = r => h("div", { class: "route", "aria-hidden": "true" }, r.floors.map((f, i) => h("span", { class: i < r.floor ? "past" : i === r.floor ? "now" : "" }, ({ boss: "主", elite: "強", king: "王" })[f[0]] || String(i + 1))));

  const LABEL = { battle: ["戦う", "カードがもらえる"], elite: ["強敵", "避けられない相手"], rest: ["野営", "HPを15回復"], chest: ["宝箱", "旅の道具が手に入る"], boss: ["エリアの主", "勝てばバッジ"], king: ["四天王に挑む", "総合問題が出る"] };
  const status = r => h("div", { class: "row between sub num" }, h("span", {}, `HP ${r.hp}/${r.max}`), h("span", {}, `${Math.min(r.floor + 1, r.floors.length)}/${r.floors.length} 階`), h("span", {}, `カード ${r.deck.length}枚`));
  function run() {
    const r = S.run;
    if (!r) return home();
    const relics = r.relics.length ? h("p", { class: "sub" }, "道具：" + r.relics.map(x => `${RELICS[x].name}（${RELICS[x].text}）`).join("、")) : null;
    if (r.phase === "battle") return battle(r);
    if (r.phase === "map") return [
      h("h1", {}, place(r.zone).name), status(r), bar(r.hp, r.max), route(r), h("div", { class: "stage" }, SPRITES.scene(sceneOf(r)), h("div", { class: "me" }, SPRITES.hero(S, 3)), r.buddy ? h("div", { class: "pal" }, SPRITES.pal(r.buddy, level(r.buddy), 2)) : null), h("div", { class: "panel" }, h("p", {}, r.floors[r.floor].length > 1 ? "道が分かれている。どちらへ進む？" : "この先に気配がする。")),
      r.floors[r.floor].map(k => h("button", { class: "btn", onclick: () => enter(k) }, h("b", {}, LABEL[k][0]), h("br"), h("span", { class: "sub" }, LABEL[k][1]))),
      relics, btn("中断して町へもどる", () => go("home"))
    ];
    if (r.phase === "reward") return [
      h("h1", {}, "勝利！"), status(r), h("p", {}, r.offer.length ? "カードを1枚えらんで、山札に加える。" : "カード断ちの旅。代わりにHPが10回復した。"),
      r.offer.map(c => h("button", { class: "btn", onclick: () => { r.deck.push(c); advance(); } }, h("b", {}, `${CARDS[c].name}（気力${CARDS[c].cost}）`), h("br"), h("span", { class: "sub" }, CARDS[c].text))),
      r.offer.length && skill("reroll") > (r.rerolled || 0) ? btn(`カードを引き直す（あと${skill("reroll") - (r.rerolled || 0)}回）`, reroll) : null,
      btn(r.offer.length ? "もらわずに進む" : "先へ進む", advance, r.offer.length ? "" : "main")
    ];
    if (r.phase === "rest") return [h("h1", {}, "野営"), status(r), h("p", {}, `たき火で休んだ。HPが${15 + skill("camp")}回復した。`), btn("先へ進む", advance, "main")];
    if (r.phase === "chest") return [h("h1", {}, "宝箱"), status(r), r.gift ? h("div", { class: "panel" }, h("b", { class: "gold" }, RELICS[r.gift].name), h("p", {}, RELICS[r.gift].text)) : h("p", {}, "道具はすべて持っている。代わりにHPが全回復した。"), btn("先へ進む", advance, "main")];
    const won = r.phase === "win", total = r.asked.length;
    return [
      h("h1", {}, won ? (r.firstBadge ? r.zone === "KING" ? "四天王に勝った！ 殿堂入り！" : `${place(r.zone).mark}のバッジを手に入れた！` : r.zone === "KING" ? "四天王に、また勝った！" : "エリアの主に勝った！") : "いったん撤退"),
      (r.newStars || []).length ? h("div", { class: "panel gold" }, r.newStars.map(k => h("p", {}, "★ " + STARS[k]))) : null,
      h("div", { class: "panel row" }, SPRITES.hero(S, 4), h("div", {}, h("p", { class: "num" }, `正解 ${r.right}/${total}問`), h("p", { class: "sub" }, won ? "次の冒険は、敵が少し強くなる。" : "図鑑と復習の記録は、そのまま残る。次の敵は少し弱くなる。"))),
      r.missed.length ? [h("h2", {}, "また戦う相手"), r.missed.map(id => h("div", { class: "panel" }, h("p", { class: "sub" }, Q[id].prompt), h("p", {}, h("b", { class: "good" }, Q[id].options.find(o => o.id === Q[id].answer).text)), h("p", { class: "sub" }, Q[id].options.find(o => o.id === Q[id].answer).why)))] : h("p", { class: "good" }, "全問正解！"),
      btn("相棒や縛りを変えて、もう一度", () => { dest = r.zone; go("depart"); }, "main"), btn("町へもどる", endRun)
    ];
  }
  function battle(r) {
    const b = r.battle, q = Q[b.q], done = !!b.chosen, log = b.log;
    const foe = h("div", { class: "foe" + (fx === "foe" ? " hit" : "") }, SPRITES.foe(b.name, 3), fx && log && log.dealt ? h("span", { class: "pop" }, `-${log.dealt}`) : null);
    const me = h("div", { class: "me" + (fx === "me" ? " hit" : fx === "foe" ? " dash" : "") }, SPRITES.hero(S, 3), fx && log && log.hurt ? h("span", { class: "pop bad" }, `-${log.hurt}`) : null);
    fx = null;
    return [
      h("div", { class: "row num" }, h("div", { class: "grow" }, h("span", { class: "sub" }, `あなた ${r.hp}/${r.max}`, b.block ? h("span", { class: "block" }, ` ブロック${b.block}`) : null), bar(r.hp, r.max)),
        h("div", { class: "grow" }, h("span", { class: "sub" }, `${b.name} ${b.hp}/${b.max}`), bar(b.hp, b.max, "foebar"))),
      h("div", { class: "stage" }, SPRITES.scene(sceneOf(r)), me, r.buddy ? h("div", { class: "pal" }, SPRITES.pal(r.buddy, level(r.buddy), 2)) : null, foe),
      done ? h("div", { class: "panel", role: "status" },
        h("b", { class: log.ok ? "good" : "bad" }, log.ok ? `正解！ ${log.dealt}ダメージ${log.lvUp ? `（うち仲間のLvで+${log.lvUp}）` : ""}` : "ちがう！ 攻撃は効かなかった"),
        h("p", { class: "sub num" }, b.hp <= 0 ? `${b.name}をたおした！` : `敵の攻撃。${log.blocked ? `ブロックで${log.blocked}防ぎ、` : ""}${log.hurt}ダメージを受けた。${log.endured ? "相棒のおかげで、HP${r.hp}で耐えた！" : ""}`),
        (log.grown || []).map(x => h("div", { class: "row grow1" }, SPRITES.pal(x.s, level(x.s), 1), h("span", { class: "sub num" }, SPRITES.info(x.s).nick), h("div", { class: "grow" }, bar(level(x.s) >= 5 ? 1 : S.dex[x.s] - level(x.s) ** 2, level(x.s) >= 5 ? 1 : next(x.s) - level(x.s) ** 2, "xp")), h("span", { class: "sub num" }, `Lv ${level(x.s)}`))),
        btn(r.hp <= 0 || b.hp <= 0 ? "結果へ" : "次のターン", afterAnswer, "main")) :
        h("p", { class: "sub num" }, `敵の攻撃力 ${foeAtk()}（正解で半分、3連続正解なら0）`, b.combo ? h("span", { class: "gold" }, ` ・ 連続正解 ${b.combo}`) : null, b.mult > 1 ? h("span", { class: "gold" }, ` ・ ダメージ${b.mult}倍`) : null, b.bet ? h("span", { class: "gold" }, " ・ 大勝負") : null, b.weak ? h("span", { class: "block" }, " ・ 足止め") : null, b.revenge && skill("revenge") ? h("span", { class: "gold" }, ` ・ 次の正解+${skill("revenge")}`) : null),
      h("div", { class: "panel req" }, b.rematch ? h("b", { class: "gold" }, "再戦の要件") : h("span", { class: "sub" }, "敵の要件"), h("p", {}, q.prompt)),
      !done && vow("nocard") ? h("p", { class: "sub" }, "カード断ち中。答えのカードだけで戦う") : !done ? [h("div", { class: "row between" }, h("span", { class: "sub" }, "補助カード（先に使える）"), h("b", { class: "gold num" }, `気力 ${b.energy}`)),
        h("div", { class: "tools" }, b.hand.map((c, i) => h("button", { class: "tool", disabled: !canPlay(b, c), onclick: () => play(i) }, h("b", {}, CARDS[c].name, h("span", {}, String(CARDS[c].cost))), CARDS[c].text))),
        h("p", { class: "sub" }, "答えのカードを出す")] : h("p", { class: "sub" }, "それぞれの理由"),
      b.order.map(id => {
        const o = q.options.find(x => x.id === id), out = b.out.includes(id);
        const cls = done ? (id === q.answer ? " ok" : id === b.chosen ? " ng" : "") : out ? " out" : "";
        const kids = done ? [h("b", {}, (id === q.answer ? "○ " : "× ") + o.text), h("small", {}, o.why)] : [o.text];
        const e = h(done ? "div" : "button", { class: "btn ans" + cls, ...(done ? {} : { disabled: out, onclick: () => answer(id) }) }, kids);
        e.dataset.id = id; return e;
      }),
      btn("中断して町へもどる", () => go("home"))
    ];
  }

  function render() {
    const v = S.hero === null || view === "hero" ? heroSelect : view === "dex" ? dex : view === "radio" ? radio : view === "depart" && dest ? depart : view === "run" && S.run ? run : home;
    // 初回は、決定を押すまで主人公えらびに留まる
    if (S.hero === null) view = "hero";
    app.replaceChildren(...v().flat(3).filter(x => x != null && x !== false));
    if (v === run && S.run.events && S.run.events.length) {
      const c = celebrate(); app.append(c); c.querySelector("button").focus({ preventScroll: true });
    }
  }
  render();
})();
