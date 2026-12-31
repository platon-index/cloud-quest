// ドット絵。画像ファイルは使わず、小さなマス目に図形を置いて描く
(function () {
  "use strict";
  const INK = "#2b2233";
  const mix = (a, b, t) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");

  // ---- マス目に描く道具（名前の最後が2のものは左右対称に置く） ----
  function grid(w, h) {
    const a = Array.from({ length: h }, () => Array(w).fill(null));
    const g = {
      w, h, a,
      p(x, y, c) { x = Math.floor(x); y = Math.floor(y); if (a[y] && x >= 0 && x < w) a[y][x] = c; return g; },
      p2(x, y, c) { return g.p(x, y, c).p(w - 1 - x, y, c); },
      r(x, y, ww, hh, c) { for (let j = 0; j < hh; j++) for (let i = 0; i < ww; i++) g.p(x + i, y + j, c); return g; },
      r2(x, y, ww, hh, c) { return g.r(x, y, ww, hh, c).r(w - x - ww, y, ww, hh, c); },
      e(cx, cy, rx, ry, c) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1) a[y][x] = c; return g; },
      e2(cx, cy, rx, ry, c) { return g.e(cx, cy, rx, ry, c).e(w - cx, cy, rx, ry, c); },
      t(pts, c) {
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          let inside = false; const px = x + .5, py = y + .5;
          for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const [xi, yi] = pts[i], [xj, yj] = pts[j];
            if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
          }
          if (inside) a[y][x] = c;
        }
        return g;
      },
      t2(pts, c) { return g.t(pts, c).t(pts.map(([x, y]) => [w - x, y]), c); },
      l(x0, y0, x1, y1, c) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) g.p(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), c); return g; },
      // 目・ほお・口。dは中心から目までの距離
      face(y, d, o = {}) {
        const c = w / 2, eye = o.eye || INK, t = o.tall || 3;
        g.r2(c - d - 2, y, 2, t, eye); g.p(c - d - 2, y, "#ffffff").p(c + d, y, "#ffffff");
        if (o.cheek !== false) g.r2(c - d - 4, y + t, 2, 1, o.cheek || "#f59a9a");
        if (o.mouth !== false) g.r(c - 1, y + t, 2, 1, o.mouth || INK);
        return g;
      },
      angry(y, d) { return angry(g, y, d); },
      // 上のふちを明るく、下のふちを暗くして、最後に輪郭を付ける
      done(line) {
        const s = a.map(r => [...r]), at = (y, x) => (s[y] && s[y][x]) || null;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const v = s[y][x]; if (!v || v === INK || v === "#ffffff") continue;
          if (!at(y + 1, x) || !at(y, x + 1)) a[y][x] = mix(v, "#1c1440", .22);
          else if (!at(y - 1, x) || !at(y, x - 1)) a[y][x] = mix(v, "#ffffff", .28);
        }
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
          if (!s[y][x] && (at(y - 1, x) || at(y + 1, x) || at(y, x - 1) || at(y, x + 1))) a[y][x] = line || INK;
        return g;
      }
    };
    return g;
  }
  function toCanvas(g, scale) {
    const c = document.createElement("canvas"); c.width = g.w; c.height = g.h;
    c.style.width = g.w * scale + "px"; c.style.height = g.h * scale + "px"; c.setAttribute("aria-hidden", "true");
    const x = c.getContext("2d");
    g.a.forEach((r, j) => r.forEach((v, i) => { if (v) { x.fillStyle = v; x.fillRect(i, j, 1, 1); } }));
    return c;
  }

  // ---- 主人公（24×28） ----
  function person(o) {
    const g = grid(24, 28), sk = o.skin, dk = mix(o.cloth, "#1c1440", .3);
    if (o.cape) g.t([[7, 15], [17, 15], [20, 25], [4, 25]], o.cape);
    if (o.long) g.r2(4, 8, 3, 11, o.hair).r(6, 8, 12, 9, o.hair);
    if (o.tail) g.e(20, 9, 3, 2.5, o.hair).e(21, 13, 2, 4, o.hair);
    g.r2(8, 22, 3, 4, o.leg || dk).r2(7, 25, 4, 2, o.boots || "#5a3d2b");
    o.robe ? g.t([[8, 15], [16, 15], [19, 25], [5, 25]], o.cloth) : g.r(7, 15, 10, 8, o.cloth);
    g.r2(5, 16, 3, 5, o.sleeve || o.cloth).r2(5, 20, 2, 2, o.glove || sk);
    g.r(7, 20, 10, 1, o.belt || "#6b4a2f").p(11, 20, "#f2c14e").p(12, 20, "#f2c14e");
    g.e(12, 9, 7, 6.6, sk);
    if (o.hair) {
      g.t([[4, 9], [4, 5], [7, 2], [12, 1], [17, 2], [20, 5], [20, 9], [18, 9], [17, 6], [13, 7], [10, 5], [7, 7], [6, 10]], o.hair);
    }
    g.face(9, 2, { tall: 3 });
    if (o.extra) o.extra(g);
    return g.done();
  }
  const HEROES = [
    { name: "剣士", draw: () => person({ skin: "#f6cda4", hair: "#7a4a2a", cloth: "#3f7fc4", cape: "#c8453f", leg: "#3b4560", extra: g => g.r(20, 8, 2, 11, "#dfe8f0").r(18, 18, 6, 1, "#e0b040").r(20, 19, 2, 3, "#6b4a2f") }) },
    { name: "旅人", draw: () => person({ skin: "#e2ae7e", hair: "#3a3038", cloth: "#58a566", leg: "#7a5a3c", extra: g => g.t([[4, 7], [5, 2], [12, 0], [19, 2], [20, 7]], "#a8713f").r(4, 6, 19, 2, "#7d5230").t([[6, 3], [2, 0], [8, 1]], "#f0d060").r(16, 15, 2, 7, "#8a5f3a").r(7, 14, 10, 2, "#e8c25a") }) },
    { name: "学者", draw: () => person({ skin: "#f6d3b0", hair: "#c9c6d2", cloth: "#7b5bb0", robe: true, extra: g => g.r(7, 8, 4, 1, "#e0b040").r(13, 8, 4, 1, "#e0b040").r(7, 12, 4, 1, "#e0b040").r(13, 12, 4, 1, "#e0b040").r(11, 10, 2, 1, "#e0b040").r(1, 17, 6, 6, "#b5483f").r(2, 18, 4, 4, "#f4ecd0").r(11, 15, 2, 9, "#e9dcf5") }) },
    { name: "魔法使い", draw: () => person({ skin: "#f8d6b8", hair: "#c56a3a", long: true, cloth: "#5a4b9c", robe: true, extra: g => g.t([[5, 6], [10, -1], [15, -2], [19, 6]], "#453a80").e(12, 6, 10.5, 1.7, "#5a4b9c").r(7, 4, 10, 1, "#f2c14e").r(20, 10, 2, 16, "#8a5f3a").e(21, 8, 2.4, 2.4, "#6fe0e8") }) },
    { name: "狩人", draw: () => person({ skin: "#f3c79b", hair: "#e8b548", tail: true, cloth: "#3f8f7f", leg: "#5d4a35", belt: "#4a3626", extra: g => g.r(8, 4, 8, 1, "#c8453f").l(2, 9, 0, 14, "#8a5a30").l(0, 14, 0, 18, "#8a5a30").l(0, 18, 2, 23, "#8a5a30").l(3, 9, 3, 23, "#efe8d5").r(7, 15, 10, 2, "#2f6e61") }) },
    { name: "騎士", draw: () => {
      const m = "#c9d3df", d = "#8e9db0";
      return person({ skin: "#f3c9a0", cloth: m, sleeve: m, glove: d, leg: d, boots: "#6f7f94", belt: d, cape: "#3a5fa8", extra: g => {
        // 銀の兜：顔だけ開いた形に、赤い羽根飾り
        g.t([[4, 13], [4, 6], [8, 2], [12, 1], [16, 2], [20, 6], [20, 13], [17, 15], [17, 8], [7, 8], [7, 15]], m).r(7, 7, 10, 1, d).r(11, 2, 2, 5, d);
        g.t([[11, 2], [13, -1], [19, 0], [21, 5], [16, 2]], "#d8433f");
        g.e2(6, 16, 2.6, 2, "#e6edf4").r(11, 15, 2, 5, d).r(8, 17, 8, 1, "#e6edf4");
        g.t([[0, 15], [7, 15], [7, 20], [3.5, 25], [0, 20]], "#3a5fa8").r(3, 16, 1, 7, "#f2c14e").r(1, 18, 5, 1, "#f2c14e");
        g.r(21, 7, 2, 12, "#eef4f9").r(19, 18, 5, 1, "#e0b040");
      } });
    } }
  ];

  // ---- 仲間（24×24）。サービスの役割をもとにした小さな生き物 ----
  const PALS = {
    "Bastion": { nick: "モンタ", kind: "お城の門の子", draw: g => g.r(5, 7, 14, 14, "#e3c9a0").r2(4, 4, 4, 5, "#e3c9a0").r(10, 4, 4, 4, "#e3c9a0").r2(6, 21, 4, 2, "#a8845c").r(9, 16, 6, 5, "#8a5a38").r(12, 18, 1, 1, "#f2c14e").r2(5, 14, 2, 1, "#cbb088").face(10, 2, { mouth: false }) },
    "ZPR": { nick: "ナフダン", kind: "名札をつけた子ぎつね", draw: g => g.e(20, 16, 3, 4, "#f0954a").e(21, 13, 2, 2, "#fff3df").t2([[3, 8], [4, 0], [10, 5]], "#f0954a").t2([[5, 6], [5, 2.5], [8, 5]], "#ffd9b0").e(12, 18, 6, 5, "#f0954a").e(12, 9.5, 8.5, 6.5, "#f0954a").e(12, 13, 5, 3, "#fff3df").r2(7, 21, 3, 2, "#7a4a34").face(8, 3).r(11, 11, 2, 1, INK).r(8, 17, 8, 4, "#ffffff").r(9, 18, 6, 1, "#4a8fd0").r(9, 20, 4, 1, "#9ab") },
    "Network Firewall": { nick: "メラビ", kind: "見張りの炎", draw: g => g.t([[12, -1], [17, 6], [20, 4], [21, 14], [18, 21], [6, 21], [3, 14], [5, 6], [8, 8]], "#f2683c").e(12, 15, 7, 6.5, "#f79a3e").e(12, 17, 5, 4.5, "#ffd873").r2(8, 21, 3, 2, "#c8452f").face(13, 2) },
    "Cloud Guard": { nick: "モクケイ", kind: "雲の警備員", draw: g => g.e(6, 15, 5, 5, "#eef5fb").e(18, 15, 5, 5, "#eef5fb").e(12, 14, 8, 7.5, "#eef5fb").e(12, 18, 9, 4, "#eef5fb").t([[5, 7], [7, 2], [17, 2], [19, 7]], "#365f9c").r(4, 7, 16, 2, "#24426f").r(11, 3, 2, 3, "#f2c14e").r2(8, 22, 2, 2, "#9fb6cc").face(12, 3) },
    "Security Zones": { nick: "カコイガメ", kind: "決まりに厳しい亀", draw: g => g.e(12, 14, 10, 8, "#4f9a5c").e(12, 13, 7, 5, "#7cc47a").r(11, 6, 2, 8, "#4f9a5c").r2(3, 20, 4, 3, "#a9d98a").e(12, 16, 6.5, 5.5, "#c4e8a0").face(14, 2) },
    "NSG": { nick: "タテッコ", kind: "盾をもつヒヨコ", draw: g => g.e(12, 13, 8, 9, "#ffd95c").t([[10, 5], [12, 0], [13, 4], [16, 1], [14, 6]], "#f5a83c").r2(8, 22, 3, 1, "#e8873a").face(9, 3, { mouth: false }).r(10, 12, 4, 2, "#f0883a").t([[6, 14], [18, 14], [18, 18], [12, 23], [6, 18]], "#5b8fd6").r(11, 15, 2, 6, "#ffffff").r(8, 17, 8, 1, "#ffffff") },
    "IAM": { nick: "カギフクロ", kind: "鍵をあずかるフクロウ", draw: g => g.e(12, 13, 8.5, 9.5, "#9a7452").t2([[4, 7], [4, 1], [9, 5]], "#7c5a3e").e2(8.5, 10, 4, 4, "#fbf0d8").e(12, 18, 5, 4, "#e6cda4").r2(7, 9, 2, 3, INK).p(7, 9, "#ffffff").p(15, 9, "#ffffff").t([[10.5, 12], [13.5, 12], [12, 15]], "#f2a33c").r2(8, 22, 3, 1, "#e8873a").e(12, 18, 2, 2, "#f2c14e").p(11.5, 17.5, "#9a7452").r(12, 19, 1, 4, "#f2c14e").r(13, 21, 2, 1, "#f2c14e") },
    "WAF": { nick: "ワフ", kind: "受付のわんこ", draw: g => g.e(20, 15, 2, 3, "#e0a868").e(12, 18, 6.5, 5, "#fff6e6").e(12, 9.5, 8, 7, "#fff6e6").e2(4, 10, 2.6, 5.5, "#c07f45").e(16, 6, 4, 3, "#e0a868").r2(7, 21, 3, 2, "#e0a868").r(7, 16, 10, 2, "#d8433f").e(12, 18.5, 1.6, 1.6, "#f2c14e").face(8, 3, { mouth: false }).r(11, 11, 2, 1, INK).r(11, 13, 2, 2, "#f08a90") },
    "Certificates": { nick: "ショメリボン", kind: "証明書のうさぎ", draw: g => g.e2(8, 4, 2.3, 5, "#fbf7ff").e2(8, 4.5, 1, 3.3, "#f7b8c8").e(12, 17, 6.5, 6, "#fbf7ff").e(12, 11.5, 7.5, 6, "#fbf7ff").r2(7, 22, 3, 1, "#d9cfe6").face(10, 3).t2([[9, 19], [12, 19], [9, 24]], "#c8453f").e(12, 18, 3, 3, "#f2c14e").e(12, 18, 1.4, 1.4, "#fff3c0") },
    "KMS": { nick: "キンコハム", kind: "金庫番のハムスター", draw: g => g.e2(5, 6, 2.8, 2.8, "#e2a25e").e2(5, 6, 1.4, 1.4, "#f8c0b8").e(12, 14, 9.5, 8.8, "#f0bd7c").e(12, 17, 6.5, 5.5, "#fff4e0").r2(7, 22, 3, 1, "#e8938a").face(10, 3).e(12, 18, 2.4, 2.4, "#8fa3b8").e(12, 18, 1, 1, "#f2c14e").r2(7, 17, 2, 2, "#f0bd7c") },
    "Organizations": { nick: "オヤコペン", kind: "親子のペンギン", draw: g => g.e(9, 11, 7, 10, "#3f5f8f").e(9, 13, 5, 7.5, "#ffffff").e2(20, 20, 0, 0, "#fff").r(5, 21, 3, 2, "#f0a03c").r(10, 21, 3, 2, "#f0a03c").r(6, 8, 2, 3, INK).p(6, 8, "#ffffff").r(10, 8, 2, 3, INK).p(10, 8, "#ffffff").r(8, 11, 2, 1, "#f0a03c").e(18, 17, 4.5, 5.5, "#8fb0d8").e(18, 18, 3, 4, "#ffffff").r(15, 15, 2, 2, INK).r(19, 15, 2, 2, INK).p(15, 15, "#ffffff").p(19, 15, "#ffffff").r(17, 17, 2, 1, "#f0a03c").r(15, 22, 2, 1, "#f0a03c").r(19, 22, 2, 1, "#f0a03c") }
  };
  const OTHER = { nick: "ナゾタマ", kind: "正体不明のたまご", draw: g => g.e(12, 13, 7.5, 9.5, "#e8e2f4").e(8, 9, 2, 2, "#b9a7e0").e(16, 16, 2.4, 2.4, "#b9a7e0").face(12, 2) };
  function pal(name, lv, scale) {
    const p = PALS[name] || OTHER, g = grid(24, 30);
    const body = grid(24, 24); p.draw(body); body.done();
    body.a.forEach((r, y) => r.forEach((v, x) => { if (v) g.a[y + 6][x] = v; }));
    const fx = grid(24, 30);
    if (lv >= 5) fx.t([[7, 7], [7, 2], [10, 4.5], [12, 1], [14, 4.5], [17, 2], [17, 7]], "#f2c14e").p(9, 5, "#d8433f").r(11, 5, 2, 1, "#5bc0e8").p(14, 5, "#d8433f").done();
    else if (lv >= 3) fx.t([[12, 5], [7, 2], [7, 8]], "#e8607a").t([[12, 5], [17, 2], [17, 8]], "#e8607a").r(11, 4, 2, 2, "#ffd0d8").done();
    fx.a.forEach((r, y) => r.forEach((v, x) => { if (v) g.a[y][x] = v; }));
    return toCanvas(g, scale);
  }

  // ---- 敵 ----
  const angry = (g, y, d) => { const c = g.w / 2; return g.r2(c - d - 3, y, 3, 3, "#fff4c8").r2(c - d - 2, y + 1, 2, 2, "#c02838").l(c - d - 4, y - 2, c - d, y, INK).l(c + d + 3, y - 2, c + d - 1, y, INK); };
  const FOES = {
    "迷子のパケット": [28, 28, g => { g.r2(8, 22, 3, 4, "#c79a5a").r2(6, 25, 5, 2, "#8a5a38").r(4, 8, 20, 15, "#f0dcae").t([[4, 8], [24, 8], [14, 17]], "#d9ba7e").l(4, 8, 14, 17, "#a8844c").l(23, 8, 14, 17, "#a8844c").r(18, 18, 4, 3, "#d8433f"); g.r2(9, 10, 3, 4, "#ffffff").r2(10, 12, 2, 2, INK).p2(8, 15, "#6fc0f0").p2(8, 16, "#6fc0f0"); }],
    "ザルもんばん": [28, 28, g => { g.r2(8, 20, 4, 6, "#7a5a8c").e(14, 17, 9, 7, "#9a76b0").t([[2, 11], [5, 3], [14, 0], [23, 3], [26, 11]], "#d8b45c"); for (let y = 3; y < 10; y += 2) for (let x = 6; x < 23; x += 3) g.p(x + (y % 4 === 1 ? 1 : 0), y, "#7a5a24"); g.r(2, 10, 24, 2, "#b08a3c"); angry(g, 14, 2); g.r(11, 20, 6, 1, INK).r(25, 4, 1, 22, "#8a5a38").t([[23, 6], [25.5, 0], [28, 6]], "#cfd8e2"); }],
    "野良ポート": [28, 28, g => { g.l(22, 20, 27, 24, "#4f5a70").l(22, 21, 27, 25, "#4f5a70").r2(7, 22, 4, 4, "#3f6f7c").e(14, 14, 10.5, 9.5, "#56a0a8").e(14, 15, 7, 6, "#24343f").r2(7, 3, 3, 5, "#c8d4de"); g.r2(9, 12, 3, 3, "#ffe270").p2(10, 13, INK); g.t2([[9, 17], [12, 17], [10.5, 20]], "#ffffff").r(12, 18, 4, 2, "#c8453f"); }],
    "名札なしの影": [28, 28, g => { g.e(14, 11, 9, 9.5, "#6a5a9c").r(5, 11, 18, 11, "#6a5a9c").t2([[5, 21], [9, 21], [6, 27]], "#6a5a9c").t2([[10, 21], [14, 21], [12, 26]], "#6a5a9c").e2(3.5, 15, 2.5, 2, "#8576b8"); g.r2(8, 9, 4, 5, "#f4f0ff").r2(10, 11, 2, 3, INK).e(14, 17, 2, 2, INK).r(15, 19, 6, 4, "#f0ead8").r(17, 20, 2, 1, "#c02838").p(18, 21, "#c02838"); }],
    "行き止まりルート": [28, 28, g => { g.r(12, 14, 4, 11, "#8a5a38").e(14, 26, 7, 2, "#6fa050").r(3, 4, 22, 12, "#d8433f").r(5, 6, 18, 8, "#f6ead0"); angry(g, 8, 2); g.r(10, 13, 8, 1, INK).r2(0, 16, 6, 2, "#8a5a38").r2(0, 13, 2, 4, "#8a5a38").r2(8, 1, 2, 3, "#f2c14e"); }],
    "うっかり設定": [28, 28, g => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.e(14 + Math.cos(a) * 10, 14 + Math.sin(a) * 10, 2.8, 2.8, "#93a4b8"); } g.e(14, 14, 9.5, 9.5, "#b4c3d2").e(14, 15, 6.5, 6, "#dbe5ee"); g.r2(8, 11, 4, 4, "#ffffff").r(10, 12, 2, 2, INK).r(17, 13, 2, 2, INK).r(12, 18, 4, 2, INK).t([[22, 3], [25, 8], [19, 8]], "#6fc0f0").e(22, 8, 2.4, 2, "#6fc0f0"); }],
    "開けっぱなしゴーレム": [36, 34, g => { g.r2(9, 26, 7, 7, "#7d7568").e2(5, 19, 4.5, 7, "#8f8677").r(8, 10, 20, 18, "#a39a89").r(11, 1, 14, 11, "#b5ac9a").r2(11, 3, 2, 2, "#7fae5a").r(9, 12, 5, 2, "#7fae5a"); angry(g, 5, 1); g.r(14, 10, 8, 1, INK).r(13, 15, 10, 12, "#3a2a22").r(14, 16, 8, 11, "#ffcf5c").t([[23, 15], [29, 13], [29, 29], [23, 27]], "#8a5a38").p(27, 21, "#f2c14e"); }],
    "なりすまし男爵": [36, 34, g => { g.t([[10, 14], [26, 14], [33, 32], [3, 32]], "#4b2f5e").t([[14, 15], [22, 15], [20, 32], [16, 32]], "#e9e2f2").e(18, 12, 7.5, 7.5, "#f0cda8").r(10, 0, 16, 7, "#2d2740").r(6, 6, 24, 2, "#2d2740").r(10, 5, 16, 1, "#c8453f"); g.e2(14.5, 12, 3.6, 2.6, "#ffffff").r2(14, 11, 2, 2, "#c02838").l(12, 17, 16, 16, INK).l(23, 17, 19, 16, INK).t2([[14, 19], [18, 21], [14, 23]], "#c8453f").e(5, 21, 4, 4.5, "#ffe9b0").r(3, 20, 1, 2, INK).r(6, 20, 1, 2, INK).r(3, 23, 4, 1, INK); }],
    "全開放ドラゴン": [52, 46, g => {
      const b = "#c8453f", d = "#93303a", y = "#f6d58a";
      g.t([[14, 20], [0, 2], [3, 26], [8, 22], [10, 30], [16, 28]], d).t([[38, 20], [52, 2], [49, 26], [44, 22], [42, 30], [36, 28]], d);
      g.l(14, 20, 1, 4, y).l(37, 20, 50, 4, y).t([[34, 38], [48, 40], [50, 33], [51, 42], [36, 45]], b);
      g.e(26, 32, 13, 12, b).e(26, 34, 8, 10, y); for (let i = 28; i < 43; i += 3) g.r(20, i, 12, 1, "#d8ad5c");
      g.e2(16, 42, 5, 3.5, b).r2(12, 44, 2, 2, y).r2(16, 44, 2, 2, y);
      g.t2([[16, 10], [11, -1], [21, 6]], y).e(26, 14, 11, 9.5, b).e(26, 19, 8.5, 5, "#de6a55");
      angry(g, 11, 4); g.p2(23, 17, INK).r(19, 21, 14, 2, INK).t2([[20, 21], [23, 21], [21.5, 24.5]], "#ffffff").r2(13, 28, 3, 6, b);
    }],
    "かぎくい大蛇": [52, 46, g => {
      const b = "#4d9c6c", d = "#2f6f52", y = "#e8e6a0";
      g.e(26, 39, 23, 6.5, d).e(26, 35, 18, 6, b).e(26, 31, 13, 5, d).r(20, 14, 12, 18, b).r(23, 18, 6, 14, y);
      for (let i = 20; i < 32; i += 3) g.r(23, i, 6, 1, "#c2bd6a"); for (let i = 8; i < 46; i += 6) g.p(i, 38, y).p(i + 1, 38, y);
      g.e(26, 13, 13, 10, b).e2(14, 15, 5, 6, d).e(26, 17, 9, 5, "#7cc48c"); angry(g, 9, 4); g.p2(23, 15, INK).r(17, 19, 18, 1, INK).t2([[18, 19], [21, 19], [19.5, 24]], "#ffffff");
      g.r(25, 20, 2, 7, "#d8433f").p(24, 27, "#d8433f").p(27, 27, "#d8433f").e(42, 28, 3.5, 3.5, "#f2c14e").e(42, 28, 1.4, 1.4, d).r(41, 31, 2, 8, "#f2c14e").r(43, 35, 3, 1, "#f2c14e").r(43, 37, 2, 1, "#f2c14e");
    }],
    "野放し大王ダコ": [52, 46, g => {
      const b = "#8a5fc0", d = "#5f3f94";
      [[4, 30, 0, 44], [12, 34, 7, 45], [20, 36, 18, 45]].forEach(([x, y, a, c]) => { for (let k = 0; k < 6; k++) { g.l(x + k, y, a + k, c, k < 2 ? d : b).l(51 - x - k, y, 51 - a - k, c, k < 2 ? d : b); } });
      g.e(26, 20, 17, 15.5, b).e(26, 33, 15, 5, b).e2(15, 13, 3, 2.4, "#a884d8").t([[16, 7], [16, -1], [21, 3], [26, -2], [31, 3], [36, -1], [36, 7]], "#f2c14e").r2(20, 4, 2, 2, "#d8433f").r(25, 3, 2, 3, "#5bc0e8");
      angry(g, 19, 5); g.e(26, 29, 4, 3, INK).e(26, 29, 2, 1.4, "#d8433f"); for (let i = 0; i < 3; i++) g.e2(6 + i * 7, 39 + i, 1.4, 1.4, "#e6cdf6");
    }]
  };
  function foe(name, scale) {
    const f = FOES[name] || FOES["うっかり設定"], g = grid(f[0], f[1]); f[2](g); return toCanvas(g.done(), scale);
  }

  // ---- 背景（180×84） ----
  const SCENES = {};
  function scene(kind) {
    const W = 180, H = 84, c = document.createElement("canvas"); c.width = W; c.height = H; c.className = "scene"; c.setAttribute("aria-hidden", "true");
    const x = c.getContext("2d"); let s = 11; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const r = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); };
    const disc = (cx, cy, rr, col) => { for (let j = -rr; j <= rr; j++) { const w = Math.floor(Math.sqrt(rr * rr - j * j)); r(cx - w, cy + j, w * 2 + 1, 1, col); } };
    // 境目を市松模様にした空
    const sky = (cols, h) => cols.forEach((col, i) => { const y = Math.round(h * i / cols.length), n = Math.round(h * (i + 1) / cols.length); r(0, y, W, n - y, col); if (i) for (let a = 0; a < W; a += 2) { r(a, y - 1, 1, 1, col); r(a + 1, y - 2, .6, 1, col); } });
    const cloud = (a, b, col) => { disc(a, b, 5, col); disc(a + 8, b - 3, 7, col); disc(a + 17, b, 5, col); r(a - 5, b + 1, 28, 5, col); };
    const hill = (cx, top, w, col) => { for (let i = -w; i <= w; i++) { const y = top + (i * i) / (w * w) * 34; r(cx + i, y, 1, H, col); } };
    const ground = (y, a, b, tuft) => { r(0, y, W, H - y, a); r(0, y, W, 2, tuft); for (let i = 0; i < 90; i++) { const px = rnd() * W, py = y + 4 + rnd() * (H - y - 5); r(px, py, 2 + rnd() * 3, 1, b); } };
    const tower = (a, b, w, h, col, dk, roof) => { r(a, b, w, h, col); r(a + w - 3, b, 3, h, dk); if (roof) for (let i = 0; i < w / 2 + 3; i++) r(a + w / 2 - i, b - (w / 2 + 3) + i, i * 2, 1, roof); else for (let i = 0; i < w; i += 6) r(a + i, b - 3, 3, 3, col); r(a + w / 2 - 1, b + 7, 3, 5, "#3a3550"); };
    const bricks = (y0, y1, base, line) => { r(0, y0, W, y1 - y0, base); for (let y = y0, k = 0; y < y1; y += 7, k++) { r(0, y, W, 1, line); for (let a = k % 2 ? 0 : 8; a < W; a += 16) r(a, y, 1, 7, line); } };
    const torch = (a, b) => { for (const [q, col] of [[13, "#ffb84a22"], [8, "#ffb84a33"]]) disc(a + 1, b, q, col); r(a, b + 4, 3, 9, "#7a5030"); disc(a + 1, b + 1, 3, "#f2683c"); disc(a + 1, b + 2, 1, "#ffe27a"); };
    if (SCENES[kind]) { SCENES[kind]({ W, H, r, disc, sky, cloud, hill, ground, tower, bricks, torch, rnd }); return c; }
    if (kind === "field") {
      sky(["#5aa9e0", "#7cc0ea", "#a6d8f2", "#d3eef8"], 58); cloud(22, 14, "#ffffff"); cloud(120, 9, "#f2f9fd"); hill(30, 38, 60, "#8cc7a0"); hill(150, 34, 66, "#7ab98f");
      tower(84, 30, 12, 26, "#c9bfae", "#a89c8b", "#b5483f"); tower(98, 24, 14, 32, "#d8cebc", "#b3a794", "#b5483f"); tower(114, 32, 11, 24, "#c9bfae", "#a89c8b", "#b5483f");
      ground(56, "#6bb04f", "#58993f", "#8fd06a"); for (let i = 0; i < 12; i++) { const a = rnd() * W, b = 62 + rnd() * 18; r(a, b, 1, 3, "#3f7f34"); r(a - 1, b - 1, 3, 1, i % 2 ? "#ffd95c" : "#f49ab0"); }
    } else if (kind === "wall") {
      sky(["#4a3f78", "#8a5488", "#d9786a", "#f5b56a"], 56); disc(136, 40, 11, "#ffe09a"); cloud(30, 16, "#c77a8c"); hill(20, 40, 50, "#5a4570");
      r(0, 34, W, 24, "#7a6478"); for (let a = 0; a < W; a += 12) r(a, 29, 7, 5, "#7a6478"); for (let y = 39, k = 0; y < 58; y += 6, k++) { r(0, y, W, 1, "#5f4c64"); for (let a = k % 2 ? 0 : 7; a < W; a += 14) r(a, y - 6, 1, 6, "#5f4c64"); }
      tower(24, 18, 20, 40, "#8b7388", "#6b566c"); tower(140, 18, 20, 40, "#8b7388", "#6b566c"); torch(66, 40); torch(112, 40); ground(57, "#8a6b55", "#71543f", "#a88466");
    } else if (kind === "cave") {
      bricks(0, 57, "#36405a", "#262e44"); for (const a of [18, 86, 154]) { r(a - 7, 0, 14, 57, "#475372"); r(a + 4, 0, 3, 57, "#353f5a"); r(a - 9, 0, 18, 5, "#58668a"); r(a - 9, 51, 18, 6, "#58668a"); }
      torch(50, 20); torch(120, 20); ground(57, "#4a5068", "#3a3f55", "#646c8a"); for (let i = 0; i < 6; i++) { const a = rnd() * W; r(a, 60, 1, 4, "#6fae7a"); disc(a, 59, 2, "#8fe0b8"); }
    } else {
      bricks(0, 57, "#4a2c4a", "#371f38"); for (const a of [26, 154]) { r(a - 8, 0, 16, 57, "#6b4468"); r(a + 5, 0, 3, 57, "#52324f"); }
      for (const a of [52, 116]) { r(a, 4, 12, 28, "#c8453f"); for (let i = 0; i < 6; i++) r(a + i, 32, 12 - i * 2, 1, "#c8453f"), r(a + i, 32 + i, 12 - i * 2, 1, "#c8453f"); r(a + 5, 9, 2, 14, "#f2c14e"); r(a + 2, 14, 8, 2, "#f2c14e"); }
      r(76, 12, 28, 45, "#2a1830"); for (let i = 0; i < 14; i++) r(76 + i, 12 - Math.sqrt(196 - (14 - i) ** 2) * .7, 28 - i * 2, 1, "#2a1830"); torch(40, 24); torch(138, 24);
      ground(57, "#5a3a58", "#482c47", "#7a527a"); r(62, 57, 56, H - 57, "#a83844"); r(62, 57, 2, H, "#f2c14e"); r(116, 57, 2, H, "#f2c14e");
    }
    return c;
  }

  function hero(profile, scale) {
    if (profile.hero === "own" && profile.own) {
      const i = document.createElement("img"); i.className = "hero"; i.src = profile.own; i.alt = "";
      i.style.width = 24 * scale + "px"; i.style.height = 28 * scale + "px"; return i;
    }
    return toCanvas((HEROES[profile.hero] || HEROES[0]).draw(), scale);
  }
  const info = name => PALS[name] || OTHER;
  window.SPRITES = { HEROES, PALS, FOES, SCENES, hero, pal, foe, scene, info };
})();
