'use strict';
// 前後排加第三人的畫面（守橋第二波和 ?war=bridge&group=3 用，排在 group-rules.js 和 group.js 中間）：遠處等的人、跑上來的腳步、碰到那一刻的明暗。
// 人還是紅衣那一張圖。跑步時把「舉著盾站好」那張拆成上身、大腿、小腿、腳四塊硬的，關節接關節，長短不變；腳踩下去就釘在橋面上，身體從上面過去，踩得到才往前。
// 這裡不碰規則：什麼時候開始跑、什麼時候算站定，都是 group-rules.js 的時間（N.RUN）。
const Trio = (() => {
Group.trio();
const WV = typeof Waves !== 'undefined', TAG = 'sword-' + ARENA_OPPS[Group.PAIR[2]].col, KEY = 'foot-' + TAG, N = Group.N, GO = 1.15, END = N.RUN - 0.25, HOME = 0.80, far = () => ({ x: 1.48, y: portrait ? 1.15 : 1.05, s: 0.44 });      // 等的位置：在前排和後排中間的空隙、橋面往遠處多高、看起來多大
const tab = () => Skin.foe['sword-green'].pose;      // 綠、白、黃三件衣服是同一套圖，位置都一樣
// 站姿那張圖上量的（圖上的點）：上身的外框、大腿、小腿、腳，和髖、膝、踝
const CUT = {
  body: [[-60, -60], [392, -60], [392, 300], [252, 300], [238, 321], [222, 315], [205, 319], [192, 332], [182, 346], [186, 362], [184, 371], [166, 376], [148, 372], [118, 377], [110, 370], [112, 356], [84, 361], [60, 366], [28, 352], [-60, 330]],
  thigh: [[188, 340], [199, 323], [222, 314], [238, 320], [262, 338], [266, 366], [256, 386], [240, 392], [221, 378], [204, 386], [194, 376], [200, 360], [184, 346]],
  shin: [[196, 374], [256, 374], [254, 400], [243, 440], [242, 482], [238, 494], [216, 506], [198, 500], [200, 470], [194, 420]],
  foot: [[180, 474], [196, 476], [204, 490], [216, 500], [238, 478], [252, 488], [288, 508], [288, 526], [196, 526], [194, 504], [180, 502]],
  // 站定時劍那一側的腿：腳尖朝外，和跑步用的側面不一樣。最後一步腳還在空中時就換成它，踩下去就是站姿那張圖
  thigh2: [[62, 352], [100, 340], [122, 350], [114, 380], [100, 396], [70, 384]], shin2: [[42, 362], [62, 358], [108, 364], [114, 386], [104, 406], [88, 424], [60, 486], [56, 506], [12, 504], [12, 466], [26, 420], [42, 394]], foot2: [[4, 500], [18, 488], [32, 482], [48, 490], [58, 504], [58, 538], [4, 538]],
};
const J2 = { hip: [138, 281], knee: [85, 378], ankle: [31, 498] };
const J = { hipF: [168, 268], hipN: [138, 281], knee: [228, 361], ankle: [217, 492], sole: 521 }, L1 = Math.hypot(J.knee[0] - J.hipF[0], J.knee[1] - J.hipF[1]), L2 = Math.hypot(J.knee[0] - J.ankle[0], J.knee[1] - J.ankle[1]), ANK = J.sole - J.ankle[1];
const pots = {}; let parts = null, buf = null, bx = null, held = null;      // pots：每種衣服各剪一次
const PAD = 60, zero = () => ({ hx: 0, hy: 0, ex: 0, ey: 0, k: 0, rot: 0 });
function still(im, n, armor, key = KEY) {      // 一張姿勢加上他這場穿的甲的徽記，和站到前排之後同一個樣子
  const q = tab()[n], [sx, sy, w, h] = q.src, k = w / q.box[2], c = document.createElement('canvas'); c.width = w + PAD * 2; c.height = h + PAD * 2; const x = c.getContext('2d'); x.drawImage(im, sx, sy, w, h, PAD, PAD, w, h); x.translate(PAD - q.box[0] * k, PAD + q.box[1] * k); x.scale(k, k);
  Foot.armor(x, { i: 1, weapon: 'sword', p: n, q, sheet: key, D: zero(), E: zero(), L: { ax: 0, ay: 0, bx: 0, by: 0, turn: 0 }, arm: 0, bend: 0, sq: 1 }, armor); return { c, k, q };
}
function cutUp(key = KEY, ar = G.A.third.armor) {      // 從現在的圖剪一次
  const im = Foot.IMG[key]; parts = pots[key]; if (!im || !tab().mid) return null; if (parts && parts.im === im && parts.ar === ar) return parts; const { c: src, k } = still(im, 'mid', ar, key), o = { im, ar, k, w: tab().mid.src[2], win: still(im, 'win', ar, key) };
  for (const n in CUT) { if (n.endsWith('2') && !WV) continue; const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d'); const put = (dx, dy) => { x.save(); x.translate(dx, dy); x.beginPath(); CUT[n].forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0] + PAD, p[1] + PAD)); x.closePath(); x.clip(); x.drawImage(src, 0, 0); x.restore(); }; if (n === 'thigh') { const u = [(J.hipF[0] - J.knee[0]) / L1, (J.hipF[1] - J.knee[1]) / L1]; for (const d of [52, 26]) put(u[0] * d, u[1] * d); } if (n === 'thigh2') { const dx = J2.hip[0] - J2.knee[0], dy = J2.hip[1] - J2.knee[1], l = Math.hypot(dx, dy); for (const d of [52, 26]) put(dx / l * d, dy / l * d); } put(0, 0); o[n] = c; }      // 大腿上半段本來被衣服蓋住，用同一塊往髖關節接上去
  for (const q in pots) if (!Foot.IMG[q]) delete pots[q]; return parts = pots[key] = o;
}
// ---------- 腳步：先排好每一步踩在哪裡 ----------
const pace = v => { const F = C.far; if (C.flat) return { x: lerp(C.x0, C.x1, v), y: F.y, s: F.s }; const z = 1 / lerp(1 / F.s, 1, v), q = (z - F.s) / (1 - F.s); return { x: lerp(F.x, HOME, q), y: F.y * (1 - q), s: z }; };      // 遠近：走直線、走等速，看起來越近越大、越快
const STEPS = 7, ease = u => u < 0 ? 0 : u > 1 ? 1 : u < 0.12 ? u * u / 0.24 / 0.91 : u > 0.94 ? 1 - (1 - u) * (1 - u) / 0.12 / 0.91 : (u - 0.06) / 0.91;      // 起步慢慢加速、最後煞住；中間等速
let C = null; const ON = t => C.flat ? dash(t / C.end) : ease((t - GO) / (END - GO)), dash = u => u < 0 ? 0 : u > 1 ? 1 : u < 0.8 ? u / 0.9 : (0.8 + (u - 0.8) - (u - 0.8) ** 2 / 0.4) / 0.9;      // dash：一開始就在跑，最後兩成時間煞住
function fresh() { return C = { far: far(), feet: null, k: -1, t: -1, log: null }; }
const at = (b, lx, ly = 0) => [b.x - b.s * lx, b.y + b.s * ly];
function plan(k) {      // 每一步：哪隻腳（F＝盾那一側、N＝劍那一側）、什麼時候離地、什麼時候踩下、踩在哪裡
  const go = C.flat ? 0 : GO, end = C.flat ? C.end : END, STEPS = C.steps || 7, T = (end - go) / STEPS, q = tab().mid, w = tab().win, L = [], body = t => pace(ON(t)), F0 = pace(0);
  const z = C.stand ? w : q, last = { F: at(pace(1), z.ff), N: at(pace(1), z.bf) }, foot = { F: at(F0, w.ff), N: at(F0, w.bf) }; L.push({ w: 'F', a: -9, b: -9, p: foot.F }, { w: 'N', a: -9, b: -9, p: foot.N });
  for (let i = 0; i < STEPS; i++) { const n = i % 2 ? 'N' : 'F', a = go + i * T, b = a + T * 0.92, c = body(Math.min(end, b + T * 0.55)); L.push({ w: n, a, b, p: i >= STEPS - 2 ? last[n] : at(c, n === 'F' ? 0.13 : 0.02) }); } return { L, body };
}
// 某一刻的骨架（圖上的點、面向右、還沒翻面）
function pose(t, k) {
  const go = C.flat ? -1 : GO, end = C.flat ? C.end : END, pl = C.plan || (C.plan = plan(k)), b = pl.body(t), run = smooth(go - 0.1, go + 0.25, t) * (1 - smooth(end - 0.28, end, t)), lean = 0.13 * run, feet = {};
  for (const n of ['F', 'N']) { const L = pl.L.filter(q => q.w === n), i = L.findIndex((q, j) => t >= q.a && (!L[j + 1] || t < L[j + 1].a)), q = L[i], o = L[i - 1]; const u = o ? clamp((t - q.a) / (q.b - q.a), 0, 1) : 1, e = smooth(0, 1, u), up = u < 1 ? Math.sin(Math.PI * u) : 0, p = u < 1 ? [lerp(o.p[0], q.p[0], e), lerp(o.p[1], q.p[1], e)] : q.p; feet[n] = { on: u >= 1, i, u, x: (b.x - p[0]) / b.s, y: (p[1] - b.y) / b.s + up * 0.24, tail: WV && !C.stand && n === 'N' && i === L.length - 1 && u > 0.35 ? smooth(0.35, 1, u) : -1, r: u < 1 ? 0.75 * Math.sin(Math.PI * Math.min(1, u * 1.25)) * (u < 0.8 ? 1 : 0) - 0.14 * Math.sin(Math.PI * clamp((u - 0.75) / 0.25, 0, 1)) : 0, want: p }; }
  // 髖的高度：踩在地上的腳都要搆得到，搆不到就蹲低一點，腿不拉長
  const box = tab().mid.box, X = v => (v - box[0]) * k, Y = v => (box[1] - v) * k, hx = J.hipF[0], rot = (p, a) => { const dx = p[0] - 155, dy = p[1] - 268, c = Math.cos(a), s = Math.sin(a); return [155 + dx * c - dy * s, 268 + dx * s + dy * c]; }; const hip = { F: rot(J.hipF, lean), N: rot(J.hipN, lean) }, ank = {}; let drop = (C.flat ? 0 : -14 * (1 - smooth(GO - 0.2, END, t) * 1)) - 5 * run;
  for (const n of ['F', 'N']) { const f = feet[n], c = Math.cos(f.r), s = Math.sin(f.r); ank[n] = [X(f.x), Y(f.y) - ANK * k / parts.k + (J.sole - Y(0))]; if (f.tail >= 0) { ank[n][0] += (J2.ankle[0] - X(tab().mid.bf)) * f.tail; ank[n][1] += (J2.ankle[1] - J.ankle[1]) * f.tail; f.r *= 1 - f.tail; } }
  for (const n of ['F', 'N']) { const R = L1 + L2 - 0.6, dx = ank[n][0] - hip[n][0], need = ank[n][1] - Math.sqrt(Math.max(0, R * R - dx * dx)) - hip[n][1]; if (feet[n].on) drop = Math.max(drop, need); }
  C.drop = C.dt0 === undefined || t <= C.dt0 ? drop : Math.max(drop, lerp(C.drop, drop, 1 - Math.exp(-(t - C.dt0) * 22))); C.dt0 = t; const out = {};
  for (const n of ['F', 'N']) { const h = [hip[n][0], hip[n][1] + C.drop]; let a = ank[n], dx = a[0] - h[0], dy = a[1] - h[1], d = Math.hypot(dx, dy), R = L1 + L2 - 0.5; if (d > R) { a = [h[0] + dx * R / d, h[1] + dy * R / d]; d = R; } const c = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), g = Math.atan2(a[1] - h[1], a[0] - h[0]) - Math.acos(c), kn = [h[0] + Math.cos(g) * L1, h[1] + Math.sin(g) * L1]; out[n] = { h, kn, a, tail: feet[n].tail, r: feet[n].r, on: feet[n].on, i: feet[n].i, want: feet[n].want, at: [b.x - b.s * (box[0] + a[0] / k), b.y + b.s * (J.sole - a[1] - ANK * k / parts.k) / k] }; }
  return { b, lean, drop: C.drop, legs: out };
}
const put = (x, c, p0, p1, a) => { x.save(); x.translate(p1[0], p1[1]); x.rotate(a); x.drawImage(c, -p0[0] - PAD, -p0[1] - PAD); x.restore(); };
const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), A1 = ang(J.hipF, J.knee), A2 = ang(J.knee, J.ankle);
const B1 = ang(J2.hip, J2.knee), B2 = ang(J2.knee, J2.ankle);
function leg(x, q) { if (q.tail >= 0) { put(x, parts.shin2, J2.knee, q.kn, ang(q.kn, q.a) - B2); put(x, parts.foot2, J2.ankle, q.a, q.r); put(x, parts.thigh2, J2.hip, q.h, ang(q.h, q.kn) - B1); return; } put(x, parts.shin, J.knee, q.kn, ang(q.kn, q.a) - A2); put(x, parts.foot, J.ankle, q.a, q.r); put(x, parts.thigh, J.hipF, q.h, ang(q.h, q.kn) - A1); }
const swapT = () => G.A.phase === 'swap' ? G.A.t - G.A.phT : -1, on = () => !!(G.A && G.A.third && G.state === 'arena' && C);
const where = () => WV && runAt('spare') || pace(!on() || swapT() < GO ? 0 : ease((swapT() - GO) / (END - GO)));
// 畫他：站著等用「站直」那張；要上來就換成跑的骨架。遠的時候壓暗
function draw() {
  if (WV && drawRun('spare', 0.46)) return;
  if (!on() || !cutUp()) return; const t = swapT(); paint(t, where(), 0.46 * (1 - smooth(0.3, 2.0, t)), t > 0.55);
}
function paint(t, b0, dim, go) {
  const sc = toS(b0.x, b0.y)[2] * b0.s, k = parts.k, pad = 0.5, w = Math.ceil((parts.w / k + pad * 2) * sc * DPR), h = Math.ceil(3.2 * sc * DPR), ox = (pad - tab().mid.box[0]) * sc * DPR, oy = h - 0.60 * sc * DPR;
  if (!buf) { buf = document.createElement('canvas'); bx = buf.getContext('2d'); } if (buf.width < w || buf.height < h) { buf.width = Math.max(buf.width, w); buf.height = Math.max(buf.height, h); } const key = go ? null : [w, h, dim.toFixed(2)].join(); let b = b0;
  if (!go && held === C && C.key === key && C.im === parts.im) { /* 站著等：圖沒變就不用重畫 */ } else {
    bx.setTransform(1, 0, 0, 1, 0, 0); bx.globalCompositeOperation = 'source-over'; bx.clearRect(0, 0, buf.width, buf.height); bx.translate(ox, oy);
    if (go) { const p = pose(t, k), z = sc * DPR / k, box = tab().mid.box; b = p.b; C.p = p; bx.scale(z, z); bx.translate(-(0 - box[0]) * k, -J.sole); bx.save(); leg(bx, p.legs.F); bx.globalCompositeOperation = 'source-atop'; bx.fillStyle = `rgba(20,16,24,${WV ? (0.30 * (1 - smooth((C.flat ? C.end : END) - 0.4, C.flat ? C.end : END, t))).toFixed(3) : '.30'})`; bx.fillRect(-400, -200, 1200, 1000); bx.restore(); leg(bx, p.legs.N); bx.translate(155, 268 + p.drop); bx.rotate(p.lean); bx.drawImage(parts.body, -155 - PAD, -268 - PAD); }
    else { const { c, q, k: kk } = parts.win, z = sc * DPR / kk; bx.scale(z, z); bx.drawImage(c, q.box[0] * kk - PAD, -q.box[1] * kk - PAD); }
    if (dim > 0.01) { bx.setTransform(1, 0, 0, 1, 0, 0); bx.globalCompositeOperation = 'source-atop'; bx.fillStyle = `rgba(52,44,58,${dim})`; bx.fillRect(0, 0, w, h); } C.key = key; C.im = parts.im; held = C;
  }
  const [X, Y] = toS(b.x, b.y); ctx.save(); ctx.fillStyle = `rgba(8,6,10,${go ? 0.34 : 0.28})`; ctx.beginPath(); ctx.ellipse(X, Y, sc * 0.52, sc * 0.06, 0, 0, 7); ctx.fill(); ctx.translate(X, Y); ctx.scale(-1 / DPR, 1 / DPR); ctx.drawImage(buf, 0, 0, w, h, -ox, -oy, w, h); ctx.restore();
}
// 每踩一步一聲，越近越大聲
function sound() { const t = swapT(); if (!on() || t < GO) { if (C) C.k = -1; return; } const T = (END - GO) / STEPS, k = Math.floor((t - GO) / T - 0.92); if (k > C.k) { C.k = k; SFX.step(0.15 + 0.5 * where().s); } }
// 後排碰到你的那幾格：前排壓暗，看得出長柄不是他的
let fb = null, fx = null;
function shade(x, a, paint) { const c = x.canvas; if (!fb) { fb = document.createElement('canvas'); fx = fb.getContext('2d'); } if (fb.width !== c.width || fb.height !== c.height) { fb.width = c.width; fb.height = c.height; } const M = x.getTransform(); fx.setTransform(1, 0, 0, 1, 0, 0); fx.globalCompositeOperation = 'source-over'; fx.clearRect(0, 0, c.width, c.height); fx.setTransform(M); paint(fx); fx.setTransform(1, 0, 0, 1, 0, 0); fx.globalCompositeOperation = 'source-atop'; fx.fillStyle = `rgba(30,24,40,${a})`; fx.fillRect(0, 0, c.width, c.height); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(fb, 0, 0); x.restore(); }
// ---------- 守橋第二波開場：三個小兵一起從右邊跑上來（只有畫面，規則還在數三聲鼓） ----------
// 前排和候補用上面同一副跑步的骨架，平著跑；錘兵的腿在 group.js 排。終點就是各自開打時站的地方
const M = { front: 1.72, spare: 1.66, back: 1.84 };
const runner = (key, armor, y, s, x0, x1, end, stand) => ({ sheet: key, armor, flat: 1, far: { x: x0, y, s }, x0, x1, end, stand, steps: Math.max(4, Math.round((x0 - x1) / s / 0.62)), feet: null, k: -1, t: -1 });
function march() { const edge = (LY.scene.x + LY.scene.w - toS(0, 0)[0]) / G.cam.s; const L = Waves.team(KD.War.R.s), F = far(); return { front: runner('foot-sword-white', L[0].armor, 0, 1, edge + 0.75, HOME, M.front), spare: runner(KEY, L[2].armor, F.y, F.s, (LY.scene.x + LY.scene.w - toS(0, F.y)[0]) / G.cam.s + 0.35, F.x, M.spare, 1), x0: edge + 1.25, end: M.back }; }      // x0、end：錘兵
const marchT = () => { const V = G.V; if (!V || !V.M || G.A.phase !== 'intro' || !LY.scene) return -1; if (V.M === 1) V.M = march(); return G.A.t - G.A.phT; };      // 第一次要畫的時候才量畫面右邊在哪裡
function with_(c, f) { const o = C; C = c; try { return f(); } finally { C = o; } }
const dashing = who => { const t = marchT(), m = t >= 0 && G.V.M[who]; return m && t < m.end ? m : null; };
function drawRun(who, dim = 0) { const m = dashing(who), t = marchT(); if (!m || !cutUp(m.sheet, m.armor)) return false; with_(m, () => paint(t, pace(ON(t)), dim, true)); return true; }
const runAt = who => { const m = dashing(who); return m && with_(m, () => pace(ON(marchT()))); };
// 點畫面（不是點操作格）或按空白、Enter：直接跳到他們站定，剩最後一聲鼓就開打
const skip = () => { const t = marchT(); if (t < 0.3 || t > M.back - 0.1) return false; G.A.phT = G.A.t - M.back; SFX.click(); return true; };
if (WV) { window.addEventListener('pointerdown', e => { if (G.state !== 'arena' || !LY.scene || e.target.closest('button')) return; const r = $('app').getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (![LY.padG, LY.padA, LY.foulBtn].some(b => b && inRect(x, y, b))) skip(); }); window.addEventListener('keydown', e => { if (!e.repeat && (e.key === ' ' || e.key === 'Enter') && G.state === 'arena') skip(); }); }
return { march, skip, marchT, dashing, drawRun, runAt, dash, TAG, fresh, draw, where, sound, shade, on, get C() { return C; }, GO, END, pose: t => cutUp() && pose(t, parts.k), L: [L1, L2], KEY };
})();
