'use strict';
// ---------- m6.3：玩家輕甲的砍頭，一個姿勢一張完整的圖（圖與關節在 assets/chop-atlas.js，tools/chop-pack.py 產生） ----------
// 只換「畫哪一張」。時間全部從規則的 t 算，命中仍在揮出後 0.10 秒；不改 rules.js。foot.js 只留三個掛勾（ALT.wind、ALT.kind、ALT.swing），沒有這個檔就是 m6.2 的砍頭。
// 什麼時候用：劍盾、身甲與護腿都是輕甲。頭盔可以混搭（把圖上的頭擦掉，換上那頂頭盔）。圖抓不到、或其他穿法：維持 m6.2。網址加 ?chop=old 關掉，除錯對照用。
const Chop = (() => {
const T = window.CHOP || {}, OK = !!T.hit && !/[?&]chop=old/.test(location.search), KIND = { l: 'light', m: 'medium', h: 'heavy' }, PX = 235.6;
const REAR = Object.fromEntries('w1 w15 w2 lift w4 raise p0 push h1 h2 t1 t2 s2 hurtA'.split(' ').map(n => [n, 0.80]));      // 這幾張的劍在身後多遠（鏡頭要退多少，公尺）：一開始舉就先退，才來得及
const DOWN = { low: 1, high: 1, step: 1 };
let set = null, tok = 0;      // set：現在這套可用的圖 { code, im, at }；at＝換過頭盔時每個姿勢的新位置與外框
const fits = c => OK && c[1] === 'l' && c[2] === 'l';

// ---------- 圖：和三層裝備圖一起抓，抓不到就當沒有 ----------
async function build(c) {
  const main = Skin.twice(() => Skin.pic('fight/chop-light')); 
  if (c[0] === 'l') { const im = await main, e = document.createElement('canvas'); e.width = im.width; e.height = im.height; e.getContext('2d').drawImage(im, 0, 0); return { code: c, im: e, at: null }; }      // 先解開畫好，第一次出手才不會卡一下
  const kind = KIND[c[0]], [im, cut, hat] = await Promise.all([main, Skin.twice(() => Skin.pic('fight/chop-mix')), Skin.twice(() => Skin.pic(`fight/sword-head-${kind}`))]);
  // 頭盔用 raise 那一格的，依脖子的位置與傾角貼上（0.137、0.043 公尺與 0.031 弧度是兩邊的頭量出來的差距）
  const S = Skin.F.sword, P = S.pose.raise, v = S.part[`head-${kind}`].raise, bk = S.part[`head-${kind}`]['raise~'], N = T.raise.hd, place = q => [P.box[0] + q[4] * S.scale / PX + 0.03 - 0.137 - N[0], P.box[1] - q[5] * S.scale / PX - 0.043 - N[1], q[2] / PX, q[3] / PX], hats = [v, bk].filter(Boolean).map(q => [q, place(q)]);
  const at = {}; let x = 0, y = 0, row = 0, w = 0; const cell = {};
  for (const n in T) {      // 新的外框：原圖加上頭盔（羽飾比較高）
    const q = T[n], [bx, by, bw, bh] = q.box, [hx, hy, ha] = q.hd; let l = bx, t = by, r = bx + bw, b = by - bh;
    for (const [, [px, py, pw, ph]] of hats) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const X = px + pw * i, Y = py - ph * j, C = Math.cos(ha), Z = Math.sin(ha); l = Math.min(l, hx + X * C + Y * Z); r = Math.max(r, hx + X * C + Y * Z); t = Math.max(t, hy - X * Z + Y * C); b = Math.min(b, hy - X * Z + Y * C); }
    l -= 0.01; t += 0.01; cell[n] = [l, t, Math.ceil((r - l) * PX) + 2, Math.ceil((t - b) * PX) + 2];
  }
  for (const n of Object.keys(cell).sort((a, b) => cell[b][3] - cell[a][3])) { const [, , cw, ch] = cell[n]; if (x && x + cw > 1700) { x = 0; y += row + 2; row = 0; } at[n] = { src: [x, y, cw, ch], box: [cell[n][0], cell[n][1], cw / PX, ch / PX] }; x += cw + 2; row = Math.max(row, ch); w = Math.max(w, x); }
  const e = document.createElement('canvas'), g = e.getContext('2d'); e.width = w; e.height = y + row; g.imageSmoothingQuality = 'high';
  for (const n in T) {
    const q = T[n], [sx, sy, sw, sh] = q.src, o = at[n], X = o.src[0] + Math.round((q.box[0] - o.box[0]) * PX), Y = o.src[1] + Math.round((o.box[1] - q.box[1]) * PX), put = (m, k) => m && g.drawImage(k, m[0], m[1], m[2], m[3], X + m[4], Y + m[5], m[2], m[3]);
    g.drawImage(im, sx, sy, sw, sh, X, Y, sw, sh); g.globalCompositeOperation = 'destination-out'; put(q.cut, cut); g.globalCompositeOperation = 'source-over';
    for (const [m, [px, py]] of hats) { g.save(); g.beginPath(); g.rect(...o.src); g.clip(); if (m === bk) g.globalCompositeOperation = 'destination-over'; g.translate(o.src[0] + (q.hd[0] - o.box[0]) * PX, o.src[1] + (o.box[1] - q.hd[1]) * PX); g.rotate(q.hd[2] + 0.031); g.drawImage(hat, m[0], m[1], m[2], m[3], px * PX, -py * PX, m[2], m[3]); g.restore(); }
    put(q.front, cut);
  }
  return { code: c, im: e, at };
}
if (OK) {
  const sheet0 = Skin.sheet, table0 = Skin.table;
  Skin.sheet = async (n, c) => { const me = ++tok; set = null; const [e, s] = await Promise.all([sheet0(n, c), n === 'sword' && fits(c) ? build(c).catch(() => null) : null]); if (me === tok) set = s; return e; };
  // 關節表多掛這幾個姿勢（名字前面加 +）；圖、位置、外框依現在穿的那套
  Skin.table = w => { const o = table0(w); if (w === 'sword') for (const n in T) { const q = T[n], my = () => set && set.at && set.at[n] || q; o['+' + n] = { ...q, whole: 1, rear: REAR[n], crown: () => [q.head[0] - q.hip[0] - (n === 'w15' ? -0.05 : 0.09), q.head[1] - q.hip[1] + 0.24], get img() { return set && set.im; }, get src() { return my().src; }, get box() { return my().box; } }; } return o; };
}
const on = (v, f) => !!set && !v.i && f.weapon === 'sword' && f.target === 'head' && !f.foul && !f.counter && set.code === Skin.code();

// ---------- 時間表 ----------
// 起手：舉劍 → 停住蓄力 → 蹬地。前後兩段的格數固定，起手比較久就停久一點；太短就整段一起縮
const UP = [['w1', 2], ['w15', 2], ['w2', 2], ['lift', 2], ['w4', 2]], GO = [['p0', 2], ['push', 2], ['h1', 1]], sum = L => L.reduce((a, q) => a + q[1], 0), F = 1 / 60;
const at = (L, k) => { for (const [n, d] of L) { if (k < d) return n; k -= d; } return null; };
function wind(s, v, f, t0, q) {
  if (!on(v, f)) return false;
  const pre = v.p === 'ready' || v.c1 === f.atkId || DOWN[v.p] ? 0.034 : 0; if (f.st === 'wind' && t0 < 0.02) v.c1 = pre ? f.atkId : 0;      // 盾架著（劍尖朝下）出手：先墊一張劍放平的
  s.hx = s.ex = s.ey = 0; s.hy *= 0.5; s.l = -0.03; s.vr = 9;
  if (f.st === 'charge') { s.p = '+' + (t0 < 0.07 ? 'raise' : 'p0'); return true; }
  if (pre && t0 < pre) { s.p = 'ready'; return true; }
  const a = sum(UP), b = f.hold ? 0 : sum(GO), D = (f.dur - pre) / F, z = Math.min(1, D / (a + b + 1)), k = (t0 - pre) / F + 0.02;      // 還按著＝多半要蓄力，先不蹬地
  s.p = '+' + (at(UP, k / z) || (b && k >= D - b * z ? at(GO, (k - D + b * z) / z) || 'h1' : 'raise')); return true;
}
// 揮擊六格，一格一張；第七格就是命中。蓄力放開時身體還在後面，少一張蹬地、多一張側身
const CUT = ['h2', 't1', 't2', 's2', 'fling', 's3'], CUT2 = ['push', 'h1', 't1', 's2', 'fling', 's3'];
// 收招：[姿勢, 最少幾格, 時間有多時分到幾份]。停格花掉的時間從這裡扣，但每張都至少出現一格
const OUT = [['c1', 1, 0], ['cut', 1, 1], ['low', 1, 4], ['r1', 1, 1], ['back', 1, 1.5], ['r2', 1, 0.5], ['g1', 1, 1], ['g2', 1, 0.5], ['r3', 1, 1], ['recover', 1, 0.5]], BACK = [['c1', 1, 1], ['cut', 1, 1], ['r1', 1, 1], ['back', 1, 1.5], ['r2', 1, 0.5], ['g1', 1, 1], ['g2', 1, 0.5], ['r3', 1, 1], ['recover', 1, 0.5]];
function kind(v, f) { v.cq = on(v, f); if (v.cq && v.kind.way === 'over') { v.kind.hit = '+hit'; v.cs = v.p === '+p0' || v.p === '+raise'; v.c0 = 0; } }
function swing(s, v, f, u, t, dur, aim, blocked, held) {
  if (!v.cq || !set || v.kind.hit !== '+hit') return false;
  const far = Math.max(0, aim.l - 0.02), go = smooth(0, 0.09, u); s.hx = s.ex = s.ey = s.hy = 0; s.l = -0.03 + far * go; s.vr = 26; s.r = 30;
  if (u < AR.SWING - 1e-6) {
    const L = v.cs ? CUT2 : CUT; let i = Math.min(5, Math.floor(u / F + 0.02)); const was = L.indexOf((v.p || '').slice(1));
    if (v.age0 > 0.02 && AR.SWING - u <= v.age0 + 0.002) i = was === 4 ? 5 : 4;      // 手機漏格：命中前的最後一張一定是「甩出」，劍已經過頭、刀光接得上，不會從舉高直接跳到砍中
    s.p = '+' + L[i]; return true;
  }
  // 命中：停格時（held）停在頭盔上；停格放開後，把剩下的時間分給收招的每一張
  const real = f.st === 'rec' ? f.t : t; if (held || t < (blocked ? 0.10 : 0.058)) { v.c0 = real; s.p = '+hit'; if (blocked) { const B = Math.exp(-t * 14) * Math.min(1, t / 0.03); s.l -= 0.12 * B; } return true; }
  const L = blocked ? BACK : OUT, N = (dur - v.c0) / F, m = L.length, ex = L.reduce((a, q) => a + q[2], 0), more = Math.max(0, N - m), z = Math.min(1, N / m), k = (real - v.c0) / F - 0.02;
  s.vr = 8; s.l = lerp(s.l, 0, smooth(0.35, 1, k / N)); const n = k >= N ? 'mid' : at(L.map(q => [q[0], z * q[1] + more * q[2] / ex]), Math.max(0, k)) || 'recover'; s.p = T[n] ? '+' + n : n; return true;      // recover 是原本就有的收劍，接回站姿
}
// 被打斷：劍還舉在身後，下一張卻在身前。中間墊一兩張現成的，每張只一格
const HIGH = { '+w2': 1, '+lift': 1, '+w4': 1, '+raise': 1, '+p0': 1, '+push': 1, '+h1': 1, '+h2': 1, '+t1': 1, '+t2': 1, '+s2': 1 };
// 舉著劍時挨打、被打倒：劍從頭上一路落到身前，人先往後仰（打頭、打倒）或往前彎（打身），再接原本的挨打圖。el＝挨打後多久（停格時不走，所以停格停在第一張）
const FALLS = { head: [['hurtA', 0.060], ['hurtB', 0.085], ['hurtC', 0.105], ['jolt', 0.125]], chest: [['hurtD', 0.060], ['hurtE', 0.088], ['fold', 0.108]], down: [['hurtA', 0.060], ['hurtB', 0.080], ['hurtC', 0.100]], parry: [['hit', 0.012], ['s3', 0.028], ['fling', 0.045], ['s2', 0.062], ['raise', 0.079], ['lift', 0.096]] }, FROM = { '+w15': 1, '+w1': 2 };
function hurt(s, v, f, el, now) {
  if (f.st !== 'stun' && f.st !== 'down' && f.st !== 'parried' || !set || v.hurt === 'break') { v.ch = null; return false; }
  if (f.st !== v.cst) v.ch = f.st === 'parried' ? now[0] === '+' && !HIGH[now] ? { L: FALLS.parry, i: 0 } : null : T.hurtA && (HIGH[now] || FROM[now]) ? { L: FALLS[f.st === 'down' ? 'down' : v.hurt === 'head' ? 'head' : 'chest'], i: FROM[now] || 0 } : null;
  if (!v.ch) return false;
  const { L, i } = v.ch, j = Math.min(i, L.length - 1), off = j ? L[j - 1][1] - 0.025 : 0, k = L.findIndex((e, n) => n >= j && el + off < e[1]); if (k < 0) { v.ch = null; return false; }
  const n = L[k][0], w = Math.exp(-el * 12); if (f.st === 'parried') { s.p = '+' + n; s.hx = s.hy = s.ey = 0; s.ex = -0.14 * smooth(0.01, 0.07, el); s.r = 60; return true; }      // 被招架：劍從前面被彈過頭頂，再落到身後
  s.p = T[n] ? '+' + n : n; s.rot = 0; s.hy = s.ey = 0; s.hx = 0; s.ex = (v.ch.L === FALLS.chest ? 0.05 : -0.09) * w; s.r = 60; return true;
}
function after(s, v, f, el) {
  const now = v.p || ''; if (hurt(s, v, f, el, now)) { v.cx = null; v.cst = f.st; return; }
  if (now[0] === '+' && set && f.st !== v.cst) {
    v.cx = !HIGH[now] ? null : f.st === 'idle' ? now === '+w2' ? ['+w1', 'ready'] : ['+w2', '+w1', 'ready'] : null;
    if (v.cx && f.st === 'idle' && s.p === 'mid') v.cx.pop();
  }
  if (f.st !== v.cst) { if (now[0] !== '+') v.cx = null; v.cst = f.st; }
  if (v.cx && set) { s.p = v.cx.shift(); if (!v.cx.length) v.cx = null; }
}
return { wind, kind, swing, after, fits, T, get set() { return set; } };
})();
