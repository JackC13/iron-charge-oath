'use strict';
// 步戰騎士：載入彩繪玻璃圖集、決定每一刻的姿勢、把整張姿勢圖變形接續、疊上盔甲配件與裂痕。
// 規則在 rules.js；這裡只讀 A.f[i]（st、t、dur…），不改任何判定。
//
// 動作怎麼接：每個姿勢都是一張完整的圖（assets/arena-atlas.js 記了頭、髖、兩腳、手、兵器尖的位置）。
// 換姿勢的那一格，新圖先被「拉」成舊圖的頭、髖、腳所在的位置，再用不到 0.1 秒彈回自己的形狀——永遠只有一張圖，不交叉淡化。
// 兩腳釘在世界座標上，只有踏步時才移動。
// m5.5：揮擊時手臂連兵器繞肩膀轉（v.arm），中間每一格都是真的弧線；光痕記下兵器尖走過的路。命中時人物停一下（v.lag＝演出落後規則多久），規則的時間照走。
// m5.1：手（兵器）與盾也會接續——換圖前先往下一個位置帶一點，換圖後從舊位置滑回來（區域變形，見 local）；盾由正面變背面時先側成一條邊再翻過去。
// 跨度太大的轉換（被格開、收招、直刺）中間再墊一張現成的姿勢。全部只是畫面，判定時機在 rules.js，不受影響。
// m6.2：劍盾改成「換圖＋整塊移動、轉動」（見 stiff、block），上面說的拉伸接續、釘腳、區域變形現在只有戰錘在用。揮擊的姿勢順序在 swing62，玩家與對手相同。
const Foot = (() => {
const ALT = () => typeof Chop === 'undefined' ? null : Chop;      // m6.3：輕甲砍頭的連續圖（js/chop.js），沒有就走原本的
const IMG = {}, wait = {}, P = window.FOOT.poses, HELM = 0.81 * 1.14;      // HELM：頭盔上的裝飾與裂痕跟著頭的大小（頭放大 14%，同 tools/tall-assets.py 的 BIGGER）
// ---------- 素材 ----------
function load(names, tick) {      // 已經載好的不重抓；失敗的下次再試
  return Promise.all(names.map(k => IMG[k] ? null : wait[k] || (wait[k] = (async () => {
    try { const [, w, c, dress] = k.split('-');
      if (dress) { const e = await spare(() => Skin.sheet(w, dress), k, `foot-${w}-blue`); for (const q in IMG) if (MY.test(q)) { delete IMG[q]; Mesh.drop(q); } IMG[k] = e; }      // 玩家：依裝備疊出來的，只留身上這一套
      else IMG[k] = foeKey(k) ? await spare(() => Skin.twice(() => Skin.pic(`fight/foe-${w}-${c}`)), k, k) : await Skin.pic(k);
      if (tick) tick();
    } finally { delete wait[k]; }
  })())));
}
// 新圖抓不到就退回舊的整張圖與舊的關節表（old 記著），比賽照打
const MY = /^foot-(sword|hammer)-blue-/, old = {}, TAB = {}, foeKey = k => k.startsWith('foot-') && Skin.foe[k.slice(5)];
async function spare(get, key, plain) { try { const e = await get(); delete old[key]; return e; } catch (e) { const im = await Skin.pic(plain); old[key] = 1; return im; } }
const isTall = k => !old[k] && (MY.test(k) || !!foeKey(k));
const table = k => { const [, w, c] = k.split('-'); return !isTall(k) ? P[w] : MY.test(k) ? TAB[w] || (TAB[w] = Skin.table(w)) : Skin.foe[`${w}-${c}`].pose; };      // 這張圖每個姿勢的關節
const more = v => !!table(skin(v.i, v.weapon)).chop1;      // 這個人的圖有沒有 m6.2 的中間姿勢（退回舊圖、戰錘都沒有）
const has = (v, n) => !!table(skin(v.i, v.weapon))[n];
const foe = () => G.state === 'arena' && G.opp.weapon ? G.opp : ARENA_OPPS[arOpp()];      // 打完那一刻賽程就推進了，但場上還是原來那位，不能跟著換人；回主畫面的途中 G.opp 會先換成長槍的對手（沒有兵器），這時也看選單
const skin = (i, weapon) => i ? `foot-${weapon}-${foe().col}` : `foot-${weapon}-blue-${Skin.code()}`;
const back = () => portrait ? 'arena-tall' : 'arena-wide';
const needs = () => [back(), skin(0, arWeapon()), skin(1, foe().weapon)];

// ---------- 木偶：每個人的演出狀態 ----------
const GRIP = {      // 握兵器那隻手（戰錘＝後手）的位置，公尺；圖集裡的 hand 有時是前手，接續要用同一隻
  hammer: { low: [-0.25, 0.87], high: [-0.22, 1.42], raise: [-0.30, 1.68], back: [-0.55, 1.00], cut: [0.50, 0.87], sweep: [0.66, 1.15], butt: [-0.25, 0.94], upper: [0.66, 1.56], hithead: [-0.38, 0.77], knock: [0.26, 1.39], heavy: [0.60, 0.69], hitbody: [-0.06, 0.95], fall: [-0.41, 0.74], flat: [0.16, 0.21], kneel: [0.71, 0.82], win: [0.34, 1.22], step: [-0.14, 0.95] } };
const SHIELD = { low: [0.48, 1.02], mid: [0.53, 1.28], raise: [0.52, 1.11], back: [0.48, 1.20], cut: [0.48, 1.09], sweep: [0.43, 1.07], high: [0.42, 1.34], hithead: [0.49, 1.22], hitbody: [0.56, 0.95], knock: [0.33, 1.29], thrust: [0.44, 1.05], kneel: [0.40, 0.49], fall: [0.39, 1.54], land: [0.26, 1.04], flat: [0.07, 0.68], win: [0.41, 1.01], heavy: [0.50, 1.35], step: [0.41, 1.09] };      // 盾心
const FACE = { low: 1, mid: 1, raise: 1, back: 1, high: 1, knock: 1, win: 1, step: 1, flat: 1, wind: 1, chop1: 1, under: 1, recover: 1, ready: 1, jolt: 1, fold: 1 };      // 看得到盾正面的姿勢，其餘是盾背
for (const w in P) for (const k in P[w]) { const q = P[w][k]; q.grip = GRIP[w] ? GRIP[w][k] : q.hand; q.shield = w === 'sword' ? SHIELD[k] : null; }
const ROOT = 0.80;      // 兩人各離中線多遠（公尺）
const make = i => ({ i, d: i ? -1 : 1, x: i ? ROOT : -ROOT, back: 0, push: 0, flash: 0, parryFx: -9, blockFx: -9, stopFx: -9, hurt: null, hurtHv: false, sway: 0, arm: 0, bend: 0, lag: 0, jolt: null, lean: 1, rib: [],
  p: null, sheet: null, D: { hx: 0, hy: 0, ex: 0, ey: 0, k: 0, rot: 0 }, E: { hx: 0, hy: 0, ex: 0, ey: 0, k: 0, rot: 0 }, V: { hx: 0, hy: 0, ex: 0, ey: 0, k: 0, rot: 0 }, VX: { x: 0 }, D0: null, L: { ax: 0, ay: 0, bx: 0, by: 0, turn: 0 }, L0: null, fb: null, ff: null, steps: 0 });
const SOFT = { '+fa': 1, '+fb': 1, '+fc': 1, '+fd': 1, '+ga': 1, '+gb': 1, '+f0': 1, '+gd': 1, '+ge': 1, '+fs': 1, '+fp': 1, '+gk': 1 };      // m6.5a 倒地與起身的中間姿勢（js/chop.js）：一樣整張移，只接一小段
const RIGID = { fall: 1, land: 1, flat: 1, kneel: 1, prop: 1, sitA: 1, kneelB: 1, ...SOFT };      // 倒地與跪姿：整張圖移動與旋轉，不拉伸
const UP63 = { prop: 1, sitA: 1, kneelB: 1 };
const KEYS = ['hx', 'hy', 'ex', 'ey', 'k', 'rot'];
// m6.2：劍盾一律整塊移、整塊轉，圖不拉不彎（戰錘還是舊做法）。距離靠換圖和光痕接。這時 off 的意思是：rot 繞腳掌轉幾度、hx 平移；hy 以前是整個人壓扁最多 3%，m7.3-c5 拿掉（圖一律不縮放）
const stiff = v => (v.weapon === 'sword' || v.whole) && !RIGID[v.p];      // whole：黑砧挨打、起身時也用整張圖的做法（m6.3），其餘時候戰錘還是舊做法
const heel = (q, a) => a < 0 ? q.bf - 0.06 : q.ff + 0.10;      // 往後仰繞後腳跟、往前壓繞前腳尖：另一隻腳自然離地
function block(s, v, f) {      // 把姿勢表給的頭、髖位移換成整個人的傾角
  const m = f.st === 'stun' || f.st === 'parried' ? 0.10 : 0.065; s.rot = clamp((s.ex * 0.75 + s.hx * 0.35 + (f.st === 'stun' ? 0 : s.ey * 0.1)) / 1.8, -m, m); s.hy = 0; s.hx = s.ex = s.ey = s.k = s.arm = s.bend = s.gx = s.gy = 0;
}
const off = v => { const o = {}; for (const q of KEYS) o[q] = v.D[q] + v.E[q]; return o; };

// 手與盾的區域變形：兵器（握把到尖端）整條平移、盾平移加側轉，周圍慢慢淡出；頭、髖、腳不受影響
const capped = (x, y, m = 0.27) => { const d = Math.hypot(x, y), k = d > m ? m / d : 1; return [x * k, y * k]; };
const isLive = v => { const l = v.L; return !!v.q && v.weapon !== 'sword' && !v.whole && Math.abs(l.ax) + Math.abs(l.ay) + Math.abs(l.bx) + Math.abs(l.by) + l.turn + Math.abs(v.arm) + Math.abs(v.bend || 0) > 0.004; };
function local(v, x, y) {
  const q = v.q, l = v.L, [gx, gy] = q.grip, dx = q.tip[0] - gx, dy = q.tip[1] - gy, t = clamp(((x - gx) * dx + (y - gy) * dy) / (dx * dx + dy * dy), 0, 1), dw = Math.hypot(x - gx - dx * t, y - gy - dy * t), core = 1 - smooth(0.07, 0.20, dw);      // core：兵器本身，一定整條一起動才不會彎
  const hd = Math.hypot(x - q.head[0], y - q.head[1]), keep = smooth(0.13, 0.32, hd) * smooth(0.02, 0.16, Math.hypot(x - q.hip[0], y - q.hip[1])), w = Math.max(core, keep * smooth(0.45, 0.80, y) * (1 - smooth(0.06, 0.46, dw)));
  let X = x + w * l.ax, Y = y + w * l.ay;
  if (q.shield) { const [cx, cy] = q.shield, u = (1 - core) * smooth(0.05, 0.19, hd) * smooth(cy - 0.58, cy - 0.40, y) * (1 - smooth(1, 2.2, Math.hypot((x - cx) / 0.25, (y - cy) / 0.36))); X += u * (l.bx - (x - cx) * 0.8 * l.turn); Y += u * l.by; }
  if (v.arm) {      // 揮擊：手臂與兵器繞肩膀轉，離手臂越遠帶得越少
    const [sx, sy] = q.sh, seg = (ax, ay, bx, by, m) => { const ex = bx - ax, ey = by - ay, u = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey), 0, m); return Math.hypot(x - ax - ex * u, y - ay - ey * u) - (m > 1 && !q.shield ? 0.16 * smooth(0.55, 0.9, u) : 0); };      // 錘頭比柄寬，整顆一起轉
    const d = Math.min(seg(sx, sy, q.hand[0], q.hand[1], 1), seg(q.hand[0], q.hand[1], q.tip[0], q.tip[1], 1.25)), a = v.arm * (1 - smooth(q.shield ? 0.09 : 0.13, q.shield ? 0.18 : 0.24, d)) * smooth(0.12, 0.30, Math.hypot(x - q.head[0], y - q.head[1]) + (d < 0.08 ? 0.3 : 0));
    if (a) { const c = Math.cos(a), z = Math.sin(a), dx = X - sx, dy = Y - sy; X = sx + dx * c - dy * z; Y = sy + dx * z + dy * c; }
  }
  return [X, Y];
}
// 跪姿轉動時把整個人墊高一點，後腳才不會插進石板
const rigidY = (v, o) => v.p !== 'kneel' ? o.hy : Math.max(o.hy, -0.17) + Math.max(-0.31 * Math.sin(o.rot), 0.9 * Math.sin(o.rot), 0);
// 圖上的點（公尺，圖的座標）→ 變形後（同一座標系）
function warp(v, x, y, bone) {
  const q = v.q, o = off(v); if (!bone && isLive(v)) [x, y] = local(v, x, y);
  if (v.bend && (v.p === 'flat' || v.p === 'land')) { const [hx, hy] = [q.hip[0], v.p === 'flat' ? 0.16 : 0.22], a = v.bend * smooth(-0.06, 0.26, hx - x), c = Math.cos(a), z = Math.sin(a), dx = x - hx, dy = y - hy; x = hx + dx * c + dy * z; y = hy - dx * z + dy * c; }      // 躺著的人撐起上身：從腰彎起來，腿還在地上
  if (RIGID[v.p]) { const px = q.bf, c = Math.cos(o.rot), s = Math.sin(o.rot), dx = x - px; y *= v.sq; return [px + dx * c + y * s + o.hx, -dx * s + y * c + rigidY(v, o) + (v.hop || 0)]; }
  if (stiff(v)) { const px = heel(q, o.rot), c = Math.cos(o.rot), z = Math.sin(o.rot), dx = x - px; y *= 1 + o.hy; return [px + dx * c + y * z + o.hx, -dx * z + y * c + (v.hop || 0)]; }
  const [hx, hy] = q.hip, ey = q.head[1]; let a = 1, b, Y, k = 0;
  if (y >= hy) { const t = clamp((y - hy) / (ey - hy), 0, 1); b = lerp(o.hx, o.ex, t) + Math.max(0, y - ey) * (o.ex - o.hx) * 0.5; Y = y + lerp(o.hy, o.ey, t); k = o.k * smooth(0, 0.45, t); }
  else { const t = clamp(y / hy, 0, 1), [fa, fb] = feet(v); a = lerp(fa, 1, t); b = lerp(fb, o.hx, t); Y = y + o.hy * t; }
  return [a * x + b, Y + k * (x - hx)];
}
// 兩腳的世界位置 → 圖底部的橫向縮放與位移
function feet(v) {
  const q = v.q, b = v.d * (v.fb.x - v.x), f = v.d * (v.ff.x - v.x), a = clamp((f - b) / (q.ff - q.bf), 0.5, 1.7);
  return [a, (b + f) / 2 - a * (q.bf + q.ff) / 2];
}
const pt = (v, name) => { const [x, y] = warp(v, ...v.q[name], name === 'head' || name === 'hip'); return [v.x + v.d * (x + (v.tilt || 0) * y), y]; };      // 關節的世界座標。tilt：上身往前歪多少，腳不動（js/guard.js）

function setPose(v, name, t, s) {
  if (v.p === name) return;
  const nq = table(skin(v.i, v.weapon))[name], first = !v.p, rigid = RIGID[name];
  const h0 = first ? null : pt(v, 'hip'), e0 = first ? null : pt(v, 'head'), g0 = first ? null : pt(v, 'grip'), s0 = first || !v.q.shield || !nq.shield ? null : pt(v, 'shield'), turn = v.L.turn;
  v.sq = 1; v.sq0 = 0; v.prev = v.p; v.p = name; v.q = nq; v.pt = t; v.age = 0; if (v.sn) v.sn = v.sa = 0; v.T = s.T || 0.12; v.arm = s.arm || 0; v.bend = s.bend || 0; v.L.ax = v.L.ay = v.L.bx = v.L.by = v.L.turn = 0;
  if (first) { v.fb = { x: v.x + v.d * nq.bf, t: 9, dur: 1 }; v.ff = { x: v.x + v.d * nq.ff, t: 9, dur: 1 }; return; }
  const D = v.D, E = v.E, sit = (v.prev === 'flat' && (name === 'kneel' || (name === 'land' && v.weapon === 'sword'))) || (v.prev === 'land' && name === 'kneel') || UP63[name] || UP63[v.prev] && rigid, c = SOFT[name] ? 0.09 : sit ? 0.62 : rigid || RIGID[v.prev] ? 1.3 : 0.5;      // sit：起身時兩張圖角度差太多，只接一小段，腳才不會插進地裡、人也不會在空中翻
  D.hx = D.hy = D.ex = D.ey = D.k = D.rot = 0;
  if (stiff(v)) { if (RIGID[v.prev]) for (const q of KEYS) E[q] = v.V[q] = 0; v.D0 = v.L0 = null; if (s.plant) E.hx = s.hx; else if (s.glide) { const e1 = pt(v, 'head'); E.rot = clamp(v.d * (e0[0] - e1[0]) / 1.75, -0.085, 0.085); v.V.rot = 0; } return; }
  if (rigid) for (const q of KEYS) E[q] = s[q];      // 倒地：目標位移直接就位，和舊姿勢的差距全部交給 D 慢慢收，才不會第一格就跳過去
  const h1 = pt(v, 'hip'), e1 = pt(v, 'head');
  D.hx = clamp(v.d * (h0[0] - h1[0]), -c, c); D.hy = clamp(h0[1] - h1[1], -c, c);
  if (rigid) {      // 角度也接續：用頭與髖的連線
    const a0 = Math.atan2(v.d * (e0[0] - h0[0]), e0[1] - h0[1]), a1 = Math.atan2(v.d * (e1[0] - h1[0]), e1[1] - h1[1]); const m = SOFT[name] ? 0.09 : (name === 'flat' && (v.weapon === 'sword' || v.prev === 'prop') || name === 'prop' || name === 'sitA') ? 0.16 : UP63[name] || v.prev === 'sitA' ? 0.25 : sit ? 0.55 : 1.8; D.rot = clamp(a0 - a1, -m, m);
    const h2 = pt(v, 'hip'); D.hx = clamp(D.hx + v.d * (h0[0] - h2[0]), -c, c); D.hy = clamp(D.hy + h0[1] - h2[1], -c, c);
    if (sit) { v.sq0 = clamp((e0[1] + 0.05) / pt(v, 'head')[1], v.weapon === 'sword' ? 1 : 0.76, 1) - 1; v.sq = 1 + v.sq0; }      // 起身：兩張圖坐高不同，新姿勢從矮的長起來，頭才不會跳
    for (const q of KEYS) v.V[q] = 0;
  } else { D.ex = clamp(v.d * (e0[0] - e1[0]), -c, c); D.ey = clamp(e0[1] - e1[1], -c, c); }
  // 手與盾：從舊圖的位置接過來（位移有上限，太遠的由中間姿勢與揮擊軌跡補）；盾換面＝從側面翻開
  if (Mesh.on()) {
    const g1 = pt(v, 'grip'); [v.L.ax, v.L.ay] = capped(v.d * (g0[0] - g1[0]), g0[1] - g1[1], name === 'cut' || name === 'heavy' ? 0.09 : 0.27);
    if (s0) { const s1 = pt(v, 'shield'); [v.L.bx, v.L.by] = capped(v.d * (s0[0] - s1[0]), s0[1] - s1[1], 0.27); v.L.turn = !FACE[name] !== !FACE[v.prev] ? 0.95 : turn; }
  }
  v.D0 = { ...D }; v.L0 = { ...v.L };
}

// ---------- 踏步：腳只在踏步時移動 ----------
function stepFoot(v, f, goal, delay, dur) { if (Math.abs(f.goal - goal) < 0.012 && f.t < f.dur) return; f.from = f.x; f.goal = goal; f.t = -delay; f.dur = dur; }
function walk(v, tx, dt, still, quick) {
  const moving = v.fb.t < v.fb.dur || v.ff.t < v.ff.dur;
  for (const f of [v.fb, v.ff]) if (f.t < f.dur) { f.t += dt; const q = clamp(f.t / f.dur, 0, 1); f.x = lerp(f.from, f.goal, q * q * (3 - 2 * q)); if (q >= 1) { f.x = f.goal; v.steps++; } }
  if (still || RIGID[v.p]) return;
  const gb = tx + v.d * v.q.bf, gf = tx + v.d * v.q.ff, eb = v.d * (gb - (moving ? v.fb.goal ?? v.fb.x : v.fb.x)), ef = v.d * (gf - (moving ? v.ff.goal ?? v.ff.x : v.ff.x));
  if (Math.max(Math.abs(eb), Math.abs(ef)) < 0.065) return;
  const dur = quick ? 0.075 : 0.15, gap = quick ? 0.03 : 0.10, fwd = eb + ef > 0;      // 前進：前腳先；後退：後腳先
  if (Math.abs(ef) > 0.02) stepFoot(v, v.ff, gf, fwd ? 0 : gap, dur);
  if (Math.abs(eb) > 0.02) stepFoot(v, v.fb, gb, fwd ? gap : 0, dur);
}

// ---------- 姿勢表：高舉過頭＝打頭，收到腰後＝打身（劍盾的打身是刺，由 chop.js 換成「收在腰旁、劍尖指著對手」，這裡是戰錘用的） ----------
// 回傳 p 姿勢、l 前後移動（公尺）、hx hy 髖、ex ey 頭、k 上身上仰、r 變形速度、vr 身體移動速度、still 腳不動
function pick(A, V, i) {
  const f = A.f[i], v = V.f[i], hm = f.weapon === 'hammer', tt = Math.max(0, f.t - v.lag), el = Math.max(0, A.t - A.phT - v.lag), head = f.target === 'head', rt = G.rt, s = { l: 0, hx: 0, hy: 0, ex: 0, ey: 0, k: 0, rot: 0, r: 16, vr: 9, arm: 0, bend: 0, gx: 0, gy: 0 };
  const tired = tiredOf(f), br = Math.sin(rt * (2.6 + 2.2 * tired) + i * 2), bob = (0.007 + 0.013 * tired) * br, rest = hm ? 'step' : 'mid';
  if (f.st === 'down') {
    const up = A.phase === 'down' ? el - AR.BEAT * 2 : -1; s.vr = 5; s.still = true;
    if (up < 0) {
      if (v.whole && el < 0.034 && has(v, 'jolt')) { s.p = 'jolt'; s.r = 60; }      // 黑砧：先震一下，兩手鬆開，再往後倒
      else if (el < 0.22) { s.p = 'fall'; const q = el / 0.22; s.rot = -0.42 * q * q; s.hx = 0.10 * q; s.r = 60; }
      else if (hm && el < 0.44) { s.p = 'fall'; const q = (el - 0.22) / 0.22; s.rot = -0.42 - 0.72 * q; s.hx = 0.10 + 0.72 * q; s.hy = -0.10 * q; s.r = 60; }      // 戰錘沒有「背著地」那一格：直接整個人倒平
      else if (!hm && el < (has(v, 'prop') ? 0.50 : 0.56)) { s.p = 'land'; const q = clamp((el - 0.22) / 0.18, 0, 1); s.hx = -0.12; s.hy = 0.42 * (1 - q * q) + (q >= 1 ? 0.05 * Math.sin(clamp((el - 0.40) / 0.13, 0, 1) * Math.PI) : 0); s.rot = -0.10 * q; s.r = 90; }
      else if (has(v, 'prop') && el < (hm ? 0.50 : 0.58)) { s.p = 'prop'; s.hx = -0.12; s.r = 60; }      // 坐倒與躺平之間：先撐在手肘上
      else { s.p = 'flat'; s.hx = -0.12; const b = el - (hm ? 0.44 : 0.56); s.hy = 0.05 * Math.max(0, Math.sin(b * 20)) * Math.exp(-b * 8); s.r = 40; if (!hm) s.bend = 0.58 * (1 - smooth(0.01, 0.20, b)); }      // 劍士從坐倒躺平：腿留在地上，上身往後倒
    } else if (has(v, 'rise')) rise63(s, up, hm);
    else if (up < 0.34) { s.p = hm ? up < 0.26 ? 'flat' : 'kneel' : up < 0.13 ? 'flat' : 'land'; if (!hm && up < 0.13) { s.hx = -0.12; s.bend = 0.72 * smooth(0, 0.13, up); s.r = 20; return s; } if (hm) { if (up < 0.26) { s.bend = 1.12 * smooth(0, 0.26, up); s.hy = 0.10 * smooth(0.14, 0.26, up); s.r = 20; } return s; } s.hx = -0.12; s.bend = 0.66 * smooth(0.16, 0.34, up); s.hy = 0.13 * smooth(0.20, 0.34, up); s.r = 14; s.to = 'kneel'; s.tq = (up - 0.22) / 0.12; }
    else if (up < 0.76) { s.p = 'kneel'; s.hy = 0.05 * smooth(0.5, 0.76, up); s.r = 12; s.to = 'hitbody'; s.tq = (up - 0.66) / 0.10; }
    else if (up < (more(v) ? 0.82 : 0.87)) { s.p = 'hitbody'; s.hy = -0.10; s.ey = -0.04; s.r = 12; s.still = false; s.to = has(v, 'fold') ? 'fold' : 'low'; s.tq = (up - 0.77) / 0.10; }      // 起身：先把兵器收回身前
    else if (has(v, 'fold') && up < 0.90) { s.p = 'fold'; s.hy = -0.10; s.ey = -0.04; s.r = 12; s.still = false; s.to = 'mid'; s.tq = (up - 0.84) / 0.06; }
    else if (more(v)) { s.p = !has(v, 'fold') && up < 0.90 ? 'ready' : 'mid'; s.hy = -0.10 * (1 - smooth(0.80, 1.0, up)); s.r = 12; s.still = false; }      // 彎腰、半站、站直，不再繞到低架
    else { s.p = 'low'; s.hy = -0.10 * (1 - smooth(0.80, 1.0, up)); s.r = 12; s.still = false; }
    return s;
  }
  if (A.phase === 'over' && A.winner === i && el > 0.9) { s.p = 'win'; s.ey = 0.006 * Math.sin(rt * 1.7); s.r = 7; s.vr = 4; return s; }      // 安靜站定
  const ko = A.phase !== 'fight' && A.fallen === 1 - i && !A.judged && f.st !== 'swing' && !!v.kind && !!v.aim && el < 0.42, t = ko ? el : tt, strike = f.st === 'swing', rec = ko || f.st === 'rec', beat = !ko && f.st === 'beat', plan = beat && f.b && f.b.bt !== null, n = f.n, fin = hm && n === 3, blocked = rt - v.stopFx < 0.5;
  if (f.st === 'wind' || f.st === 'charge' || (plan && t > 0.17)) {
    const nx = plan ? n + 1 : n, q = f.st === 'wind' ? clamp(t / f.dur, 0, 1) : 0.6, ck = f.st === 'charge' ? f.k : 0, hv = f.b && f.b.heavy, fk = f.st === 'wind' && f.b && f.b.feint > 0, t0 = plan ? t - 0.17 : t;
    const pre = !fk && n === 0 && t0 < 0.045 && f.st === 'wind';
    if (f.foul && !i && ALT() && ALT().wind(s, v, f, t0, q)) return s;      // 違規刺臉（玩家的劍）
    if (f.foul) { s.p = hm ? 'butt' : 'mid'; s.hx = -0.06 - 0.08 * q; s.hy = -0.04; s.ex = -0.05 - 0.10 * q; s.ey = -0.05; s.k = 0.03 + 0.08 * q; s.l = 0.05; s.r = 34; return s; }
    const g = smooth(0, 1, q), live = fk || f.foul ? 0 : smooth(0.06, 0.40, t0), w = Math.sin(rt * 5.2 + i) * live, sw = Math.sin(rt * 2.9 + i * 1.7) * live, bre = Math.sin(rt * 4.1 + i) * live;      // g：重心慢慢坐到後腳；w：兵器緩緩繞圈；sw：重心在兩腳間挪；bre：呼吸。虛晃時這三個都是 0，腰與腳才會不動
    const stay = pre && (v.p === 'mid' || v.p === 'low' || v.p === 'high' || v.p === 'step' || v.p === 'ready') ? v.p : null;      // 起手的頭幾格留在原來的架式、手先往上（往後）帶
    if (head) { s.p = pre ? stay || (hm ? 'high' : 'low') : 'raise'; s.hx = -0.02 - 0.10 * g; s.hy = -0.01 - 0.03 * g - 0.10 * ck; s.ex = -0.02 - 0.13 * g - 0.05 * ck + 0.012 * w; s.ey = 0.05 * g - 0.12 * ck; s.k = 0.02 + 0.09 * g + 0.018 * w; if (nx === 3) { s.ey += 0.07; s.hy += 0.05; s.k += 0.05; } }
    else { s.p = hm && nx === 1 ? 'butt' : pre ? stay || (hm ? 'butt' : 'low') : 'back'; s.hx = -0.01 - 0.05 * g; s.hy = -0.02 - 0.08 * g - 0.07 * ck; s.ex = 0.02 + 0.03 * g + 0.010 * w; s.ey = -0.03 - 0.10 * g - 0.08 * ck; s.k = 0.015 * w - 0.03 * g; if (nx === 2) { s.hy -= 0.07; s.ey -= 0.08; } }
    if (pre) { s.to = head ? 'raise' : hm ? nx === 1 ? 'butt' : 'back' : 'back'; s.tq = t0 / 0.045; }
    if (!hm && !(i && fk)) wind62(s, v, f, t0, q, head, stay);
    if (!hm && !head && (s.p === 'back' || s.p === 'wind')) s.p = has(v, 'ready') ? 'ready' : 'mid';      // 刺身的圖還沒到（或抓不到）：用現成的劍身放平、直刺頂著，看起來還是刺，和教學說的一樣
    if (!i && ALT() && ALT().wind(s, v, f, t0, q)) return s;
    if (hm && plan && s.p === 'back' && t0 < 0.05) s.p = 'butt';      // 兩拍之間要收到腰後：先把錘頭帶回身後
    s.l = (head ? 0.04 : 0.15) + (ck || (hv && q > 0.4) || q > 0.6 ? 0.07 : 0); s.r = q < 0.2 ? 20 : 9; s.vr = 11;
    // 緊繃度 tn：離出手越近，左右晃得越小、身子越沉、手越抖。只看「畫面圓環也看得到的剩餘時間」；虛晃（紫色）時一律是 0
    const eta = etaOf(f), tn = fk || plan ? 0 : f.st === 'charge' ? Math.max(smooth(0, 1, f.k) * 0.9, isFinite(eta) ? 1 - clamp(eta / 0.9, 0, 1) : 0) : 1 - clamp((isFinite(eta) ? eta : 1) / 0.75, 0, 1), loose = 1 - 0.75 * tn, shk = Math.sin(rt * 47) * tn * live;
    s.hx += 0.034 * sw * loose - 0.035 * tn; s.hy += (0.014 * bre - 0.010 * Math.abs(sw)) * loose - 0.035 * tn; s.ex += (0.018 * sw + 0.016 * w) * loose - 0.02 * tn + 0.005 * shk; s.ey += 0.022 * bre * loose - 0.03 * tn; s.k += (head ? 0.060 : 0.045) * w * loose + 0.012 * shk;
    s.gx = live * (0.026 * Math.sin(rt * 2.3 + i) * loose - 0.03 * tn + 0.007 * shk); s.gy = live * (0.022 * Math.cos(rt * 3.1 + i) * loose + (head ? 0.03 : -0.02) * tn);
    if (f.st === 'wind' && !fk && q > 0.82) { s.hx += hm ? 0.04 : 0.07; s.ex -= hm ? 0.05 : 0.01; }      // 髖先走，手晚一點
    if (fk) { s.hx = 0; s.hy = 0; s.l = head ? 0 : 0.10; s.still = true; s.r = 20; s.ex += Math.sin(rt * 27) * 0.035; s.ey += Math.sin(rt * 19) * 0.018; s.k += Math.sin(rt * 27) * 0.05; }      // 虛晃：只動肩和手，髖與腳不動
    if (i && ALT()) ALT().tell(s, v, f, t0);      // 對手的起手換成連續的圖
    return s;
  }
  if (strike || rec || beat) {
    // u＝揮出後多久，0.10 命中（規則固定）。劍：一出手就快、碰到就過；錘：先沉、越揮越快，碰到後壓住再慢慢收
    const u = strike ? t : AR.SWING + t, hv = f.heavy, L = v.kind || {}, hold = ko ? 0.34 : rec ? f.dur * (hm ? 0.50 : 0.40) : 0.30, T1 = hm ? 0.042 : 0.022, T2 = hm && L.mid ? 0.066 : T1, over = L.way === 'over', aim = strike ? v.aim = reach(A, V, i, L) : v.aim || { l: L.l || 0, k: 0 };
    s.r = 34; s.vr = 26; s.l = aim.l; if (ALT() && ALT().swing(s, v, f, u, rec ? t : 0, ko ? Math.min(0.42, f.dur) : f.dur, aim, blocked && !strike, V.hold > 0)) return s; if (!hm && !L.jab) return swing62(s, v, f, u, rec ? t : 0, ko ? 0.42 : f.dur, head, hv, aim, blocked && !strike);
    if (u < T1 && !L.jab) { s.p = L.from; const g = u / T1; s.hx = (hm ? 0.02 : 0.10) + 0.07 * g; s.ex = (hm ? -0.10 : 0.04) + 0.10 * g; s.hy = hm ? -0.05 : -0.02; s.l = aim.l * 0.5; s.to = L.via || L.mid || L.hit; s.tq = (u + 0.008) / T1; if (L.via && u >= T1 * 0.5) { s.p = L.via; s.to = L.hit; s.tq = (u - T1 * 0.4) / T1; } return s; }
    if (L.jab && L.via && u < 0.034) { s.p = u < 0.012 ? L.from : L.via; s.to = u < 0.012 ? L.via : L.hit; s.tq = (u + 0.008) / 0.034; s.hx = 0.10; s.ex = 0.02; s.l = aim.l * 0.6; return s; }
    if (rec ? t > hold || v.last === 'beat' : beat && t > 0.17) {      // 收招：先回低架，再回站姿
      s.r = 13; s.vr = 8; s.T = 0.14; if (v.retId !== v.swing) { v.retId = v.swing; v.retT = t; v.ret = !hm && !FACE[v.p]; }
      if (v.ret && t - v.retT < 0.06) { s.p = 'hitbody'; s.to = 'low'; s.tq = (t - v.retT) / 0.06; s.hx = -0.02; s.ex = -0.16; s.ey = 0.07; s.r = 22; return s; }      // 收劍：先把手收到胸前、盾還沒轉過來，再回到架式
      s.p = 'low'; s.hy = beat ? -0.03 : 0; s.ey = beat ? -0.03 : 0; s.l = beat ? 0.12 : 0;
      if (beat) { const g = clamp(t / f.ideal, 0, 1); s.hx = -0.05 * g; s.ex = -0.04 * g; } return s;
    }
    if (rec && hold - t < 0.05 && !FACE[v.p]) { s.to = hm ? 'low' : 'hitbody'; s.tq = 1 - (hold - t) / 0.05; }
    if (plan) { s.to = f.target === 'head' ? 'raise' : 'butt'; s.tq = (t - 0.11) / 0.06; }
    const bounce = blocked && !strike ? Math.exp(-t * 11) : 0;      // 砍在盾上：兵器彈回來
    if (L.jab) { s.p = L.hit; s.k = aim.k; s.hx = 0.06; s.ex = 0.08; if (bounce) { s.l -= 0.12; s.hx = -0.02; } return s; }
    if (L.mid && u < T2) { s.p = L.mid; s.hx = 0.10; s.ex = 0.12; s.k = 0.06; s.arm = 0.34 * (1 - (u - T1) / (T2 - T1)) - 0.10; return s; }
    if (u < 0.10 + (L.end ? hm ? 0.10 : 0.045 : 9) || (blocked && L.end)) {
      s.p = L.hit; s.k = aim.k; s.hx = 0.06; s.ex = 0.09;
      if (strike) { const q = clamp((u - T2) / (AR.SWING - 0.012 - T2), 0, 1); s.arm = (over ? hm ? 0.62 : 1.15 : hm ? -0.80 : -0.62) * (1 - Math.pow(q, hm ? 2.1 : 0.85)); }
      else if (bounce) { s.l -= 0.13; s.hx = -0.05; s.ex = -0.05; s.arm = (over ? 0.36 : 0.22) * bounce * Math.min(1, t / 0.03); }
      else s.arm = L.end ? hm ? -0.06 * smooth(0, 0.03, t) - 0.40 * smooth(0.045, 0.10, t) : -0.25 * smooth(0.01, 0.045, t) : 0.30 * smooth(0.02, 0.16, t) - (hm ? 0.12 : 0);
      return s;
    }
    { const e0 = u - 0.10 - (hm ? 0.10 : 0.045), q = smooth(0, hm ? 0.15 : 0.07, e0), low = L.end === 'cut' || L.end === 'heavy'; s.p = L.end; s.arm = low ? hm ? 0 : 0.30 * (1 - q) : -0.5 * (1 - q); s.hx = 0.03; s.ex = 0.05; if (hv || fin) { s.hy = -0.07 * q; s.ey = -0.12 * q; s.ex = 0.10; } } return s;
  }
  if (f.st === 'parried' || (f.st === 'stun' && v.hurt === 'break')) { const q = clamp(t / f.dur, 0, 1); let via = hm ? 'upper' : 'hitbody'; const side = hm ? v.p !== 'knock' && v.p !== 'butt' : !FACE[v.p]; if (more(v)) via = 'recover';
    if (f.st === 'parried' && t < 0.010) { s.p = v.p; s.l = (v.kind || s).l; s.hx = 0.06; s.ex = 0.09; s.to = side ? via : 'knock'; s.tq = 0; s.vr = 13; return s; }      // 兵器相碰的那一瞬停在碰上的姿勢
    if (f.st === 'parried' && side && t < 0.075) { s.p = via; s.to = 'knock'; s.tq = (t - 0.01) / 0.065; if (hm) s.arm = 0.25 * s.tq; s.hx = -0.05; s.ex = hm ? -0.10 : -0.24; s.ey = 0.06; s.r = 20; s.vr = 13; return s; }      // 兵器被彈起來，手先退到胸前
    s.p = q > 0.86 ? 'low' : 'knock'; s.T = 0.14; const w = Math.exp(-t * 6); s.hx = -0.10 * w; s.ex = -0.16 * w + 0.03 * Math.sin(rt * 9) * (1 - q); s.ey = -0.02; s.r = 20; s.vr = 13; return s; }
  if (f.st === 'stun') {
    // 後仰看這一擊多重（v.lean）：輕擊晃一下就回來，重擊整個人被掀開、還會踉蹌
    const q = clamp(t / f.dur, 0, 1), hv = v.lean, w = Math.exp(-t * (hv > 1.4 ? 5.5 : 9)), stg = hv > 1.4 ? Math.sin(t * 15) * Math.exp(-t * 5) : 0; s.r = 30; s.vr = 14; s.T = 0.09;
    if (v.i && has(v, 'reel')) return hurt63(s, v, t, q, hv, w, stg);
    const half = v.hurt === 'head' ? 'jolt' : 'fold', two = has(v, half), end = two ? 0.72 : 0.80;      // half：挨打的半途姿勢（玩家的劍盾才有），進去與回來都經過它
    if (two && t < 0.030 && v.p !== 'hithead' && v.p !== 'hitbody') { s.p = half; s.r = 40; s.to = v.hurt === 'head' ? 'hithead' : 'hitbody'; s.tq = t / 0.030; if (v.hurt === 'head') { s.ex = -0.05 * hv; s.hx = 0.02; } else { s.hx = -0.06 * hv; s.ex = 0.04; s.ey = -0.03 * hv; } return s; }
    if (q > end) { s.r = 15; s.T = 0.10; const g = clamp((q - end) / 0.14, 0, 1); s.p = two && g < 1 ? half : more(v) ? two || q > 0.93 ? 'mid' : 'ready' : 'low'; return s; } s.to = two ? half : more(v) ? 'ready' : 'low'; s.tq = clamp((t - f.dur * end + 0.05) / 0.05, 0, 1);
    if (v.hurt === 'head') { s.p = 'hithead'; s.ex = -0.11 * w * hv + 0.07 * q + 0.05 * stg; s.ey = -0.04 * w * hv + 0.01 * q; s.hx = 0.03 * w - 0.05 * stg; s.hy = -0.04 * (hv - 1) * w; } else { s.p = 'hitbody'; s.hx = -0.13 * w * hv + 0.03 * stg; s.ex = 0.08 * w * hv + 0.04 * stg; s.ey = -0.07 * w * hv; s.hy = -0.03 - 0.05 * w * Math.max(0, hv - 1); }
    return s;
  }
  if (f.st === 'gasp') { s.p = 'hitbody'; const b = Math.sin(rt * 7.5); s.hy = -0.05 + 0.012 * b; s.ey = -0.06 + 0.03 * b; s.r = 10; return s; }
  if (f.st === 'step') { const q = t / AR.STEP; s.p = 'low'; s.hy = 0.05 * Math.sin(Math.min(1, q * 2) * Math.PI) - 0.03; s.hx = -0.08 * (1 - q); s.ex = 0.05 * (1 - q); s.vr = 11; s.r = 22; return s; }
  // 站立：舉盾、剛格擋、剛擋下
  if (A.judged && el < 0.32 && (v.p === 'thrust' || v.p === 'butt' || /^\+y[abh]$/.test(v.p))) { s.p = v.p[0] === '+' ? '+yh' : v.p; s.l = 0.2; if (s.p === '+yh') { s.l = v.fl ?? 0.2; s.vr = 400; s.own = 1; } return s; }      // 違規被抓：手還伸著就聽到「停手」
  s.T = 0.085; const pf = A.t - f.parryT, bf = rt - v.blockFx; s.ey = bob; s.ex = bob * 0.5 + 0.05 * tired; s.hy = bob * 0.4 - 0.03 * tired; s.ey -= 0.05 * tired;
  if (pf < 0.20 && f.parryH) { s.p = f.parryH; s.hx = 0.10; s.ex = 0.13; s.k = 0.08; s.l = 0.10; s.r = 36; s.vr = 20; }      // 放盾格擋：前腳踏半步、盾往前頂
  else if (f.guard) { s.p = f.guard; s.r = 28; if (f.guard === 'low') { s.hy -= 0.06; s.ey -= 0.09; s.ex += 0.03; } else { s.hy -= 0.02; s.ey -= 0.03; } }
  else { s.p = f.guard === null && bf < 0.3 ? v.p && (v.p === 'high' || v.p === 'low') ? v.p : rest : rest; }
  if (s.p === rest && (v.p === 'low' || v.p === 'high')) { if (v.relP !== v.pt) { v.relP = v.pt; v.relT = A.t; } const q = (A.t - v.relT) / (more(v) ? 0.035 : 0.07); if (q < 1) { s.p = v.p; s.to = rest; s.tq = q; } } else v.relP = null;      // 放下盾：盾先滑回中間再換圖
  if (bf < 0.22) { const w = Math.cos(bf * 26) * Math.exp(-bf * 10); s.hx -= 0.09 * w; s.ex -= 0.05 * w; s.k -= 0.05 * w; s.r = 40; }      // 震盾：盾壓向身體再頂回，頭幾乎不動
  return s;
}
// ---------- m6.3：劍士起身。每一段都是一張完整的圖，整張移、整張轉；站直的時刻和 m6.2 相同（規則的硬直沒有變） ----------
// 躺平 → 手肘撐起 → 坐起 → 單膝跪、劍尖往前點地 → 雙手扶劍 → 撐著劍站起 → 把劍拔起來 → 收劍 → 站姿
const GETUP = [['flat', 0.08], ['prop', 0.20], ['sitA', 0.34], ['kneelB', 0.46], ['kneel', 0.62], ['rise', 0.75], ['cut', 0.82], ['recover', 0.90], ['mid', 9]], GETUPH = [['flat', 0.08], ['prop', 0.21], ['sitA', 0.34], ['kneelB', 0.46], ['kneel', 0.60], ['rise', 0.75], ['cut', 0.82], ['fold', 0.90], ['low', 9]];      // 黑砧同樣的順序，把劍換成錘
function rise63(s, up, hm) {
  let a = 0; for (const [p, b] of hm ? GETUPH : GETUP) { if (up < b) { s.p = p; break; } a = b; } const g = smooth(0, 0.14, up - a); s.r = 22;
  if (s.p === 'flat' || s.p === 'prop' || s.p === 'sitA') s.hx = -0.12;
  if (s.p === 'prop') s.rot = 0.05 * g; else if (s.p === 'sitA') s.rot = 0.10 * g; else if (s.p === 'kneelB') s.rot = 0.05 * g; else if (s.p === 'kneel') s.hy = 0.03 * g;
  else if (s.p === 'rise') { s.still = false; s.plant = 1; s.ex = -0.10 * g; } else if (s.p === 'cut') { s.still = false; s.ex = 0.06; s.hy = -0.05; } else if (s.p === 'recover' || s.p === 'fold') { s.still = false; s.ex = 0.08 * (1 - g); s.hy = -0.05 * (1 - g); } else s.still = false;
}
// ---------- m6.3：對手挨打。進去快（兩格就到最深）、回來慢；輕擊晃一下，重擊後仰再踉蹌幾步。硬直多長仍然看規則 ----------
// 表：[姿勢, 到硬直的幾成為止]；第一張 jolt、fold 固定 0.03 秒
const HURT = {
  head: [['hithead', 0.56], ['jolt', 0.80], ['mid', 9]], reel: [['reel', 0.44], ['hithead', 0.62], ['jolt', 0.84], ['mid', 9]], headHv: [['reel', 0.36], ['stagger', 0.62], ['low', 0.76], ['ready', 0.89], ['mid', 9]],
  body: [['hitbody', 0.58], ['fold', 0.82], ['mid', 9]], bodyHv: [['hitbody', 0.48], ['fold', 0.62], ['jolt', 0.82], ['mid', 9]],
  hammerHead: [['reel', 0.36], ['stagger', 0.64], ['jolt', 0.86], ['mid', 9]],      // 黑砧的低架和站姿一樣高，改從 jolt 回來
  hammerBody: [['hitbody', 0.50], ['fold', 0.80], ['mid', 9]],
};
function hurt63(s, v, t, q, hv, w, stg) {
  const head = v.hurt === 'head', big = hv > 1.4, hm = v.weapon === 'hammer', half = head ? 'jolt' : 'fold';
  if (t < 0.030) { s.p = half; s.r = 40; s.ex = (head ? -0.05 : 0.04) * hv; s.hx = head ? 0 : -0.05 * hv; return s; }
  const L = HURT[!head ? v.hurtHv ? hm ? 'hammerBody' : 'bodyHv' : 'body' : v.hurtHv ? hm ? 'hammerHead' : 'headHv' : big ? 'reel' : 'head'], k = L.findIndex(e => q < e[1]), a = k ? L[k - 1][1] : 0, g = smooth(0, 0.16, q - a); s.p = L[k][0] === 'mid' && hm ? 'step' : L[k][0]; s.r = 26;
  if (v.hurtHv) s.l -= 0.13 * smooth(0.22, 0.45, q) * (1 - smooth(0.78, 1, q));      // 重擊：往後踉蹌一步再站回來
  if (s.p === 'reel' || s.p === 'hithead') { s.ex = -0.12 * w * hv; s.ey = -0.03 * w; } else if (s.p === 'hitbody') { s.hx = -0.10 * w * hv; s.ex = 0.10 * w * hv; s.ey = -0.05 * w * hv; }
  else if (s.p === 'stagger') { s.ex = -0.10 * (1 - g) + 0.03 * stg; s.hy = -0.03 * (1 - g); } else if (s.p === 'jolt') s.ex = -0.07 * (1 - g); else if (s.p === 'fold') s.ex = 0.05 * (1 - g);
  return s;
}
// ---------- m6.2：站姿（劍尖朝上）和低架、高架（劍尖朝下）之間差了一公尺，中間墊一張劍身放平的 ready ----------
const UPR = { mid: 1, recover: 1 }, DOWN = { low: 1, high: 1 };
function route(s, v, t) {
  const now = v.p, w = v.thru; if (v.weapon !== 'sword' || !now) return;
  if (s.p[0] === '+') { v.thru = null; return; }
  if (w && w.to === s.p && t >= w.t && t < w.t + w.n) { s.p = 'ready'; return; }
  v.thru = null; if (!(UPR[now] && DOWN[s.p] || DOWN[now] && UPR[s.p]) || !has(v, 'ready')) return;
  v.thru = { to: s.p, t, n: DOWN[s.p] ? 0.032 : 0.050 }; s.p = 'ready';      // 舉盾要快：只墊兩格
}
// ---------- m6.2：劍的起手、揮擊、收招。時間都從規則的 t 算（命中固定在揮出後 0.10 秒），只決定那一刻畫哪一張、身體在哪 ----------
// 起手：砍身先過「劍豎在肩旁」再收到腰後；砍頭直接往上舉。對手（foe）換圖的時刻和姿勢都和 m6.1 相同：砍身不經過豎劍的 wind，那兩格會像要砍頭
function wind62(s, v, f, t0, q, head, stay) {
  const foe = v.i, k0 = foe ? 0.045 : 0.030, w = f.st === 'wind';
  s.p = w && t0 < k0 ? stay || (foe ? 'low' : v.p || 'mid') : w && !head && more(v) && !foe && t0 < 0.092 ? 'wind' : head ? 'raise' : 'back';
}
// 揮擊表：[姿勢, 到哪一刻為止（秒）]
const CHOP = [['raise', 0.018], ['chop1', 0.046], ['chop2', 0.074], ['strike', 0.1]], RISE = [['back', 0.018], ['under', 0.046], ['cut', 0.078], ['sweep', 0.1]];
const CHOP0 = [['raise', 0.034], ['sweep', 0.1]], RISE0 = [['back', 0.034], ['cut', 0.078], ['sweep', 0.1]];      // 抓不到新圖、退回舊圖時用
function swing62(s, v, f, u, t, dur, head, hv, aim, blocked) {
  const mid = more(v), S = head ? mid ? CHOP : CHOP0 : mid ? RISE : RISE0, q = clamp(u / AR.SWING, 0, 1);
  s.hx = 0.05 + 0.06 * smooth(0, 0.45, q); s.hy = -0.03 * Math.sin(q * Math.PI); s.ex = lerp(head ? -0.06 : 0.02, 0.09, smooth(0.2, 0.95, q)); s.l = lerp(aim.l * 0.35, aim.l, smooth(0, 0.75, q));      // 出手時整個人從後腳壓到前腳
  if (u < AR.SWING) { s.p = S.find(e => u < e[1])[0]; if (!has(v, s.p)) s.p = 'sweep'; return s; }
  // 命中之後：停格由 hold 管，這裡從碰到的那一格往下走。砍頭停在頭盔上再劈到低處，砍身直接收
  const k = t / dur, B = blocked ? Math.exp(-t * 14) * Math.min(1, t / 0.03) : 0, low = head || hv; s.r = 26; s.vr = 13; s.hx = 0.10; s.ex = 0.09;
  const A = blocked ? 0.34 : low ? 0.15 : 0.32, C = blocked ? 0.34 : hv ? 0.46 : low ? 0.42 : 0.32, E = blocked ? 0.62 : hv ? 0.72 : 0.68;
  if (k < A) { s.p = head && has(v, 'strike') && (blocked || t < Math.min(A * dur * 0.72, A * dur - 0.018)) ? 'strike' : 'sweep'; if (blocked) { s.l -= 0.12 * B; s.hx -= 0.10 * B; } return s; }
  if (k < C) { const g = smooth(A, C, k); s.p = hv ? 'heavy' : 'cut'; s.hy = (hv ? -0.07 : -0.03) * g; s.ey = (hv ? -0.11 : -0.04) * g; return s; }
  s.r = 13; s.vr = 8; s.l = aim.l * 0.4 * (1 - smooth(C, 1, k)); const g = smooth(C, E, k);
  if (mid && k < E) { s.p = 'recover'; s.hx = 0.04 - 0.05 * g; s.ex = 0.05 - 0.06 * g; s.hy = -0.03 * (1 - g); return s; }
  s.p = 'mid'; s.hx = -0.02 * (1 - smooth(E, 1, k)); s.ex = 0; s.hy = 0; return s;
}
// 揮出的那一刻決定整套動作：from 起手、mid 中途、hit 命中、end 隨勢收尾、l 前踏、way 軌跡方向
function kindOf(f) {
  const hm = f.weapon === 'hammer', head = f.target === 'head', from = head ? 'raise' : 'back';
  if (f.foul) return { from: hm ? 'butt' : 'mid', hit: hm ? 'butt' : 'thrust', jab: 1, l: hm ? 0.62 : 0.22 };
  if (f.counter && !hm) return { from, hit: 'thrust', via: 'hitbody', jab: 1, l: 0.16 };      // 反擊：直刺
  if (!hm && !head) return { from: 'ready', hit: 'thrust', jab: 1, l: f.heavy ? 0.30 : 0.16, hv: f.heavy ? 1 : 0 };      // 刺身的圖沒到時
  if (!hm) return f.heavy ? { from, via: head ? null : 'hitbody', hit: 'sweep', end: 'heavy', l: 0.26, k: head ? 0.20 : 0, way: head ? 'over' : 'under', hv: 1 } : head ? { from, hit: 'sweep', end: 'cut', l: 0.14, k: 0.20, way: 'over' } : { from, via: 'hitbody', hit: 'sweep', l: 0.08, k: -0.02, way: 'under' };
  if (f.heavy) return { from, mid: head ? 'upper' : null, hit: 'sweep', end: 'heavy', l: 0.34, k: head ? 0.20 : 0, way: head ? 'over' : 'under', hv: 1 };
  if (f.n === 1) return head ? { from, mid: 'upper', hit: 'sweep', end: 'cut', l: 0.24, way: 'over' } : { from: 'butt', hit: 'butt', jab: 1, l: 0.36 };      // 第二拍：錘尾戳身、短劈頭
  if (f.n === 2) return head ? { from, mid: 'upper', hit: 'sweep', l: 0.20, k: 0.22, way: 'over' } : { from, hit: 'sweep', end: 'upper', l: 0.22, k: -0.10, way: 'under' };      // 第三拍：由下往上撩
  if (f.n === 3) return { from, mid: head ? 'upper' : null, hit: 'sweep', end: 'heavy', l: 0.36, k: head ? 0.20 : 0, way: head ? 'over' : 'under', hv: 1 };
  return head ? { from, mid: 'upper', hit: 'sweep', end: 'cut', l: 0.16, k: 0.20, way: 'over' } : { from, via: 'butt', hit: 'sweep', l: 0.18, k: -0.02, way: 'under' };
}

// 這一下要踏多近、兵器要抬多高，才會剛好碰到對手的頭盔、胸甲或盾。兩人至少隔 1 公尺，身體不會疊在一起
const shieldUp = (A, f, h) => f.st === 'idle' && (f.guard === h || (f.parryH === h && A.t - f.parryT < 0.25));
function touch(A, V, i, guard, target, fx) {      // i＝出手的人；回傳碰到的那一點（世界座標）
  const w = V.f[1 - i], d = V.f[i].d, h = target === 'head', L = V.f[i].kind, tp = L && L.tipFx && !h && table(skin(i, 'sword'))[guard && L.hitG || L.hit]; if (!w.p) return { x: w.x, y: h ? 1.6 : 1.15 };
  if (tp) { const c = touch(A, { f: V.f.map((v, j) => j === i ? { ...v, kind: null } : v) }, i, guard, target); return { x: fx ? c.x + d * ((guard ? L.pastG : L.past) - 0.11) : c.x, y: tp.tip[1] }; }      // 刺擊：火花（fx）就在劍尖
  if (guard && w.q.shield && FACE[w.p]) { const [x, y] = pt(w, 'shield'); return { x: x - d * 0.06, y: y + (h ? 0.12 : 0) }; }
  const [x, y] = pt(w, h ? 'head' : 'chest'); return { x: x - d * (guard ? 0.34 : h ? 0.12 : 0.17), y: y + (h ? 0.02 : 0) };
}
function reach(A, V, i, L) {
  const f = A.f[i], v = V.f[i], w = V.f[1 - i], hm = f.weapon === 'hammer', g = shieldUp(A, A.f[1 - i], HIT_H[f.target]), q = table(skin(i, f.weapon))[g && L.hitG || L.hit]; if (!q || !w.p) return { l: L.l || 0, k: 0 };
  const c = touch(A, V, i, g, f.target), root = (i ? ROOT : -ROOT) + v.sway, tip = q.tip[0] + 0.075, dd = A.f[1 - i], miss = dd.st === 'step' && dd.t + Math.max(0, AR.SWING - f.t) <= AR.STEP_SAFE, past = miss ? -0.12 : L.past !== undefined ? g ? L.pastG : L.past : hm ? L.jab ? 0.02 : 0.05 : L.jab ? 0.05 : g ? 0.14 : 0.30;      // past：兵器尖越過接觸點多少（劍用劍身砍、錘用錘頭砸）。對手已經後撤閃開：兵器停在他身前，一眼看得出沒碰到
  const cx = miss && w.q.shield ? pt(w, 'shield')[0] - v.d * 0.22 : c.x;
  const gap = (w.x - root) * v.d + v.back - 1.0, l = clamp((cx - root) * v.d - tip + past + v.back, miss ? L.minM !== undefined ? L.minM : -0.50 : L.min !== undefined ? L.min : hm ? 0.04 : 0.02, Math.max(0.02, Math.min(0.80, gap)));
  return { l, g, miss, k: clamp((c.y - q.tip[1]) / (q.tip[0] - q.hip[0]), -0.26, 0.30) };
}

// 整張圖的人（劍盾）換位置：兩隻腳都在動就是在滑，改成一小步一小步離地跳過去，每 0.34 公尺落地一次；踩著不動的那隻腳有一隻沒動（往前刺、砍）就不跳
function skip(v, f, dt) {
  const F = [v.x + v.d * v.q.bf, v.x + v.d * v.q.ff], P = v.fp; if (dt <= 0 || !v.p) return; v.fp = F; if (!P || f.st === 'down' && RIGID[v.p]) { v.hop = 0; v.trek = 0; return; }
  const m = Math.min(Math.abs(F[0] - P[0]), Math.abs(F[1] - P[1])), u = m / dt; if (m < 0.0012) { v.trek = 0; v.hop = lerp(v.hop || 0, 0, 1 - Math.exp(-dt * 45)); if (v.hop < 0.002) v.hop = 0; return; }
  v.trek = (v.trek || 0) + m; const h = clamp(0.014 + u * 0.022, 0.014, 0.075) * (0.2 + 0.8 * Math.abs(Math.sin(Math.PI * v.trek / 0.34))); v.hop = Math.max(0.006, lerp(v.hop || 0, h, 1 - Math.exp(-dt * 60)));
}
// ---------- 每格更新 ----------
// 換姿勢後殘留的位移還剩多少（1→0）：固定時間、緩起緩停，沒有哪一格特別大。倒地與起身位移大，用更長的時間
const LAND = { '+f0': 0.05, '+gd': 0.06, '+ge': 0.05, '+fa': 0.08, '+fb': 0.08, '+fc': 0.08, '+fd': 0.05, '+ga': 0.08, '+gb': 0.06, '+fs': 0.08, '+fp': 0.07, '+gk': 0.07, land: 0.17, flat: 0.24, kneel: 0.26, prop: 0.12, sitA: 0.14, kneelB: 0.13 };
const span = (v, f) => f.st === 'down' && (LAND[v.p] || (v.prev === 'kneel' ? 0.26 : 0)) || (RIGID[v.p] || RIGID[v.prev] ? 0.2 : f.st === 'swing' ? 0.066 : v.T);
// 沒有過衝的彈簧：起步也是慢慢加速，第一格不會衝出去
function spring(o, V, k, to, w, dt) { const x = o[k] - to, j = V[k] + w * x, e = Math.exp(-w * dt); o[k] = to + (x + j * dt) * e; V[k] = (V[k] - w * j * dt) * e; }
function update(A, V, i, dt, rdt = dt, hold = false) {
  const f = A.f[i], v = V.f[i], t = A.t; v.weapon = f.weapon; v.age0 = rdt;
  if (f.st !== v.st) { v.last = v.st; v.st = f.st; v.lag = 0; v.sn = 1; v.sa = v.age; }      // sa：進入這個狀態後的第一張圖放了多久。倒地的停格看這個，中間多換幾張圖，落地的時刻也不變
  // 停格：規則照走，只有演出停住（lag 記住落後多少；挨打的人先進到受擊姿勢才停），之後加快一點追上。正在出手的人不停，看得到的預備動作永遠和規則同步
  if (attacking(f)) v.lag = 0; else if (hold) { const d = (f.st === 'down' ? v.sa : f.st === 'stun' ? v.age : 9) < 0.055 ? rdt : Math.min(dt, rdt * 0.05); v.lag += dt - d; dt = d; } else if (v.lag > 0) { const c = Math.min(v.lag, dt * 0.9); v.lag -= c; dt += c; }
  if (f.st === 'swing' && v.swing !== f.atkId + '.' + f.n) { v.swing = f.atkId + '.' + f.n; v.kind = kindOf(f); v.aim = null; if (v.kind.way === 'over' && has(v, 'strike')) v.kind.hit = 'strike'; if (ALT()) ALT().kind(v, f); }
  // 被打退：身體後移並踏步接住；沒事之後一小步一小步走回來
  if (v.push) { v.back = Math.max(v.back, Math.min(0.6, v.push)); v.push = 0; v.backT = t; }
  if (v.back > 0 && t - v.backT > 0.55 && f.st !== 'stun' && f.st !== 'parried' && f.st !== 'down' && f.st !== 'step') { v.back = Math.max(0, v.back - 0.17); v.backT = t - 0.30; }
  if (t > (v.swayT || 0) && f.st === 'idle' && !f.guard) { v.swayT = t + rand(1.8, 3.6); v.sway = rand(-0.05, 0.05) + (Math.abs(v.sway) < 0.02 ? 0.05 : 0); }      // 站著時偶爾挪一小步
  v.whole = i === 1 && f.weapon === 'hammer' && (f.st === 'stun' && v.hurt !== 'break' || f.st === 'down') && has(v, 'reel') || !!(ALT() && ALT().whole && ALT().whole(v, f)); const whole = v.weapon === 'sword' || v.whole;
  const s = pick(A, V, i); route(s, v, t); if (ALT()) ALT().after(s, v, f, Math.max(0, (f.st === 'down' ? A.t - A.phT : f.t) - v.lag)); if (whole && !RIGID[s.p]) { if (v.jolt && f.st !== 'stun') s.ex -= 0.10 * v.jolt.a * Math.exp(-v.jolt.t * 12); { block(s, v, f); if (s.plant && v.p) { const T = table(skin(i, v.weapon)); s.hx = v.p === 'rise' ? v.pin : v.pin = (v.p === '+gc' ? T['+gc'] : T.kneel).tip[0] - T.rise.tip[0]; } s.glide = f.st === 'stun' || f.st === 'down' || v.last === 'stun' && t - v.pt < 0.2; } } else if (whole) s.bend = 0;
  if (v.jolt) { const J = v.jolt; J.t += dt; if (J.t > 0.4) v.jolt = null; else if (!stiff(v) && f.st !== 'stun' && f.st !== 'down') { const w = J.a * Math.exp(-J.t * 12) * Math.cos(J.t * 16); s.ex -= 0.10 * w; s.hx -= 0.05 * w; s.ey -= 0.02 * w; } }      // 沒被打斷的人也會被震一下
  v.bk = lerp(v.bk ?? v.back, v.back, 1 - Math.exp(-dt * 24));      // 被打退的距離慢慢加進去（vr 400＝腳步照姿勢走，不經過彈簧，見 chop.js 的 stride）
  const root = (i ? ROOT : -ROOT) + v.sway, tx = root + v.d * (s.l - (s.vr === 400 ? v.bk : v.back)), tip0 = v.p ? pt(v, 'tip') : null, was = v.p;
  v.tx = tx;
  if (!v.p) v.x = tx;
  setPose(v, s.p, t, s); if (!Mesh.on()) s.arm = s.bend = 0; v.arm = s.arm; v.bend = s.bend;
  if (f.st === 'down' && whole && !v.mr && RIGID[v.p]) v.VX.x = 0; else if (dt > 0) spring(v, v.VX, 'x', tx, s.vr * 1.75, dt);      // 已經倒下去的人不再往後滑，起身後才踏步走回來
  const e = 1 - Math.exp(-dt * s.r), rigid = RIGID[v.p]; v.age += dt; v.sa += dt; const k = v.D0 ? 1 - smooth(0, span(v, f), v.age) : 0;
  for (const q of KEYS) { if (rigid) v.E[q] = lerp(v.E[q], s[q], e); else spring(v.E, v.V, q, s[q], s.r * 1.75, dt); if (v.D0) v.D[q] = v.D0[q] * k; } v.sq = 1 + v.sq0 * k;
  if ((s.gx || s.gy) && !v.L0) v.L0 = { ax: 0, ay: 0, bx: 0, by: 0, turn: 0 };
  if (v.L0) {      // 手與盾：殘留往 0 收；知道下一張是什麼（s.to）就先往那邊帶（s.tq：0～1）
    const L = v.L, L0 = v.L0, n = s.to && s.to !== v.p && Mesh.on() ? table(skin(i, v.weapon))[s.to] : null, g = n ? smooth(0, 1, s.tq) : 0; for (const q in L) L[q] = L0[q] * k; if (Mesh.on()) { L.ax += s.gx; L.ay += s.gy; }
    if (g) { const a = capped(n.grip[0] - v.q.grip[0], n.grip[1] - v.q.grip[1], v.p === 'cut' || v.p === 'heavy' ? 0.09 : 0.27); L.ax += a[0] * g; L.ay += a[1] * g; if (n.shield) { const b = capped(n.shield[0] - v.q.shield[0], n.shield[1] - v.q.shield[1]); L.bx += b[0] * g; L.by += b[1] * g; if (!FACE[s.to] !== !FACE[v.p]) L.turn = Math.max(L.turn, 0.95 * g); } }
  }
  if (RIGID[was] && !RIGID[v.p]) { for (const [g, w] of [[v.fb, 'bf'], [v.ff, 'ff']]) { g.x = v.x + v.d * v.q[w]; g.t = 9; } v.VX.x = 0; }
  if (stiff(v)) {      // 腳跟著人走；人在移動時離地小跳步，見 skip
    for (const [g, w] of [[v.fb, 'bf'], [v.ff, 'ff']]) { g.x = g.goal = v.x + v.d * v.q[w]; g.t = 9; }
  }
  if (whole && !v.mr && !A.beast) skip(v, f, dt);      // 打龍時等 room.js 讓完位才算
  if (!whole || v.mr) v.hop = 0;
  if (v.mr) { if (!A.beast) Hammer.plant(v, f, dt); }      // 戰錘人偶：腳踩住、自己踏步（打龍時等 room.js 讓完位才踏）
  if (!stiff(v)) walk(v, tx, dt, s.still, f.st === 'swing' || f.st === 'stun' || f.st === 'step' || f.st === 'parried');
  // 光痕：記下兵器尖每一格走過的路，兩格之間繞著肩膀補成弧線
  const on = f.st === 'swing' && f.t > (v.kind && v.kind.late || 0.012) || (f.st === 'rec' || f.st === 'beat') && f.t - v.lag < (v.kind && v.kind.end ? 0.16 : 0.05) && !(G.rt - v.stopFx < 0.5) && !(v.weapon === 'sword' && UPR[v.p]) && !(v.mr && f.st === 'rec' && !/^(rec|swing)/.test(v.mr.id));      // 收劍、連打停頓之後才收錘，不留光痕
  for (const q of v.rib) q.t += hold ? rdt * 0.35 : dt; v.rib = v.rib.filter(q => q.t < q.life);
  if (tip0 && on && dt > 0) {
    const b = pt(v, 'tip'), c = pt(v, 'sh'), at = p => [Math.atan2(p[1] - c[1], v.d * (p[0] - c[0])), Math.hypot(p[0] - c[0], p[1] - c[1])], [a0, r0] = at(tip0), [a9, r1] = at(b); let a1 = a9; while (a1 - a0 > 3.142) a1 -= 6.283; while (a1 - a0 < -3.142) a1 += 6.283; if (Math.abs(a1 - a0) > 1.3 && v.kind && v.kind.way) a1 = v.kind.way === 'under' ? (a1 < a0 ? a1 + 6.283 : a1) : a1 > a0 ? a1 - 6.283 : a1;
    const n = Math.max(1, Math.min(12, Math.ceil(Math.hypot(b[0] - tip0[0], b[1] - tip0[1]) / 0.10))); for (let j = 1; j <= n; j++) { const q = j / n, a = lerp(a0, a1, q), r = lerp(r0, r1, q); v.rib.push({ x: c[0] + v.d * Math.cos(a) * r, y: c[1] + Math.sin(a) * r, t: (1 - q) * dt, life: f.weapon === 'hammer' ? 0.17 : 0.13, hv: v.kind && v.kind.hv, gap: !v.rib.length && j === 1, on: j === n }); }
  }
  v.flash *= Math.exp(-dt * 11);
}
// ---------- 繪圖 ----------
// 把目前姿勢畫到任意畫布（座標：公尺、y 向下、原點在腳底中心，已面向自己的方向）
// 手或盾正在接續時改用三角網格（WebGL 畫到小畫布再貼上來）；平常與不支援 WebGL 時用下面的橫條
function body(x, v) {
  if (v.mr && v.p === '+maul' && Hammer.show(x)) return;
  if (v.p === '+ward' && Ward.show(x, v)) return;
  if (isLive(v) && Mesh.draw(x, v)) return;
  const q = v.q, im = q.img || IMG[v.sheet], [bx, by, bw, bh] = q.box, [sx, sy, sw, sh] = q.src, o = off(v);
  if (RIGID[v.p]) { x.save(); x.translate(q.bf + o.hx, -rigidY(v, o) - (v.hop || 0)); x.rotate(o.rot); x.scale(1, v.sq); x.translate(-q.bf, 0); x.drawImage(im, sx, sy, sw, sh, bx, -by, bw, bh); x.restore(); return; }
  if (stiff(v)) { const px = heel(q, o.rot); x.save(); x.translate(px + o.hx, -(v.hop || 0)); x.rotate(o.rot); x.scale(1, 1 + o.hy); x.translate(-px, 0); x.drawImage(im, sx, sy, sw, sh, bx, -by, bw, bh); x.restore(); return; }
  const [hx, hy] = q.hip, ey = q.head[1], [fa, fb] = feet(v), Y = [by];
  for (let j = 0; j <= 6; j++) Y.push(lerp(ey, hy, j / 6)); for (let j = 1; j <= 9; j++) Y.push(lerp(hy, 0, j / 9)); Y.push(by - bh);
  const at = y => { if (y >= hy) { const t = clamp((y - hy) / (ey - hy), 0, 1); return [1, lerp(o.hx, o.ex, t) + Math.max(0, y - ey) * (o.ex - o.hx) * 0.5, y + lerp(o.hy, o.ey, t), o.k * smooth(0, 0.45, t)]; } const t = clamp(y / hy, 0, 1); return [lerp(fa, 1, t), lerp(fb, o.hx, t), y + o.hy * t, 0]; };
  const pm = sh / bh, eps = 0.8 / pm;
  for (let j = 0; j < Y.length - 1; j++) {
    const y1 = Y[j], y0 = Y[j + 1]; if (y1 - y0 < 1e-4) continue;
    const [a1, d1, Y1, k1] = at(y1), [a0, d0, Y0, k0] = at(y0), a = (a1 + a0) / 2, k = (k1 + k0) / 2, m = (Y1 - Y0) / (y1 - y0), mx = (q.bf + q.ff) / 2;
    const b1 = d1 + (a1 - a) * mx, b0 = d0 + (a0 - a) * mx, c = -(b1 - b0) / (y1 - y0), e = b0 + c * y0, f = -Y0 + m * y0 + k * hx;      // 腿的橫向縮放以兩腳中點為軸，段與段之間才不會錯開
    const t1 = Math.min(by, y1 + eps), t0 = Math.max(by - bh, y0 - eps);
    x.save(); x.transform(a, -k, c, m, e, f); x.drawImage(im, sx, sy + (by - t1) * pm, sw, (t1 - t0) * pm, bx, -t1, bw, t1 - t0); x.restore();
  }
}
const Mesh = (() => {
  const NX = 26, NY = 28, SZ = 1280, PAD = 0.32, tex = {}; let c = null, gl = null, pos = null, uv = null, bp, bu, loc, dead = /[?&]gl=0/.test(location.search);
  function init() {
    c = document.createElement('canvas'); c.width = c.height = SZ; gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false }); if (!gl) { dead = true; return; }
    c.addEventListener('webglcontextlost', () => { dead = true; });      // 掉了就退回橫條畫法，不再重試
    const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; }, pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p,u;varying vec2 t;void main(){t=u;gl_Position=vec4(p,0.,1.);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 t;uniform sampler2D s;void main(){gl_FragColor=texture2D(s,t);}'));
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { dead = true; return; } gl.useProgram(pr);
    const ix = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    const n = (NX + 1) * (NY + 1) * 2; pos = new Float32Array(n); uv = new Float32Array(n); bp = gl.createBuffer(); bu = gl.createBuffer(); loc = [gl.getAttribLocation(pr, 'p'), gl.getAttribLocation(pr, 'u')];
    gl.enableVertexAttribArray(loc[0]); gl.enableVertexAttribArray(loc[1]); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
  }
  function texture(k) {
    if (tex[k]) { gl.bindTexture(gl.TEXTURE_2D, tex[k]); return true; } const im = IMG[k]; if (!im || Math.max(im.width, im.height) > gl.getParameter(gl.MAX_TEXTURE_SIZE)) return false;
    tex[k] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex[k]); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
    for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return true;
  }
  const on = () => { if (!c && !dead) init(); return !dead; };
  function draw(x, v) {
    if (!on() || gl.isContextLost()) return false; if (!texture(v.sheet)) return false;
    const im = IMG[v.sheet], [bx, by, bw, bh] = v.q.box, [sx, sy, sw, sh] = v.q.src, m = x.getTransform(), TOP = v.arm > 0.05 || v.bend ? 1.0 : PAD, W0 = bw + PAD * 2, H0 = bh + PAD + TOP, k = Math.min(Math.hypot(m.a, m.b), SZ / W0, SZ / H0), pw = Math.ceil(W0 * k), ph = Math.ceil(H0 * k);
    let n = 0; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const px = bx + bw * i / NX, py = by - bh * j / NY, [X, Y] = warp(v, px, py); pos[n] = (X - bx + PAD) * k / pw * 2 - 1; pos[n + 1] = 1 - (by + TOP - Y) * k / ph * 2; uv[n] = (sx + sw * i / NX) / im.width; uv[n + 1] = (sy + sh * j / NY) / im.height; n += 2;
    }
    gl.viewport(0, SZ - ph, pw, ph); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindBuffer(gl.ARRAY_BUFFER, bp); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW); gl.vertexAttribPointer(loc[0], 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, bu); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.DYNAMIC_DRAW); gl.vertexAttribPointer(loc[1], 2, gl.FLOAT, false, 0, 0); gl.drawElements(gl.TRIANGLES, NX * NY * 6, gl.UNSIGNED_SHORT, 0);
    x.drawImage(c, 0, 0, pw, ph, bx - PAD, -by - TOP, pw / k, ph / k); return true;
  }
  return { on, draw, drop: k => { if (tex[k]) { gl.deleteTexture(tex[k]); delete tex[k]; } }, warm: ks => { if (on()) for (const k of ks) if (IMG[k]) texture(k); } };      // warm：開打前先把圖送上顯示卡，免得第一次出手卡一下
})();
const LEAD = '#0b0a0c';
// 盔甲輕重的配件（與長槍場同一套徽記）：輕甲＝皮革肩墊與羽毛，重甲＝星芒肩甲、頸甲與頭盔金冠；中甲是原圖
function armor(x, v, kind, only) {      // only：只畫頭（head）或肩（sh），人偶分層時用
  if (kind === 'medium') return;
  const q = v.q, hv = kind === 'heavy', tl = isTall(v.sheet), put = (p, a, fn) => { if (only && (only === 'head') !== (p === q.head)) return; const [X, Y] = warp(v, ...p), z = tl ? p === q.head ? HELM : 1.1 : 1; x.save(); x.translate(X, -Y); x.rotate(a); x.scale(z, z); fn(); x.restore(); }, tilt = (RIGID[v.p] ? off(v).rot : 0);
  x.lineJoin = 'round'; x.strokeStyle = LEAD;
  if (Icons.has('mark-heavy')) {      // 裁自花窗與騎士圖的徽記：重甲＝金花（肩與頭盔）、輕甲＝白羽
    put(q.sh, q.ang * 0.5 + tilt, () => Icons.draw(x, hv ? 'mark-heavy' : 'mark-light', 0, 0, hv ? 0.31 : 0.38, hv ? 0 : -0.25)); if (hv) put(q.head, q.ang + tilt, () => { if (!Icons.draw(x, 'crown', -0.015, -0.085, 0.32)) Icons.draw(x, 'mark-heavy', -0.085, -0.045, 0.17); }); return;
  }
  put(q.sh, q.ang * 0.5 + tilt, () => {
    if (hv) {      // 三片疊甲＋星芒
      for (const [y, w, col] of [[0.10, 0.118, '#9aa6b2'], [0, 0.150, '#e8b84a']]) { x.fillStyle = col; x.lineWidth = 0.022; x.beginPath(); x.ellipse(0, y, w, w * 0.86, 0, 0, 7); x.fill(); x.stroke(); }
      x.fillStyle = '#d6e0e9'; x.lineWidth = 0.013; x.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 0.052 : 0.118, t = i * Math.PI / 8; x.lineTo(Math.cos(t) * r, Math.sin(t) * r); } x.closePath(); x.fill(); x.stroke();
      x.fillStyle = '#ab2b2a'; x.beginPath(); x.arc(0, 0, 0.036, 0, 7); x.fill(); x.stroke();
    } else {
      x.fillStyle = '#6b3f1d'; x.lineWidth = 0.022; x.beginPath(); x.moveTo(-0.15, 0.10); x.quadraticCurveTo(-0.15, -0.12, 0, -0.13); x.quadraticCurveTo(0.15, -0.12, 0.15, 0.10); x.quadraticCurveTo(0, 0.17, -0.15, 0.10); x.fill(); x.stroke();
      x.strokeStyle = '#c98a45'; x.lineWidth = 0.012; x.setLineDash([0.025, 0.02]); x.beginPath(); x.moveTo(-0.115, 0.075); x.quadraticCurveTo(-0.115, -0.09, 0, -0.098); x.quadraticCurveTo(0.115, -0.09, 0.115, 0.075); x.stroke(); x.setLineDash([]); x.strokeStyle = LEAD;
      x.fillStyle = '#f3e6c6'; x.lineWidth = 0.014; x.beginPath(); x.moveTo(-0.045, 0.085); x.quadraticCurveTo(-0.075, -0.03, 0.04, -0.078); x.quadraticCurveTo(0.065, 0.02, -0.045, 0.085); x.fill(); x.stroke(); x.beginPath(); x.moveTo(-0.045, 0.085); x.lineTo(0.03, -0.055); x.stroke();
    }
  });
  if (hv) put(q.head, q.ang + tilt, () => { x.translate(-0.015, -0.055); x.fillStyle = '#e8b84a'; x.lineWidth = 0.018; x.beginPath(); x.moveTo(-0.155, 0.005); x.lineTo(-0.165, -0.085); x.lineTo(-0.095, -0.045); x.lineTo(-0.045, -0.125); x.lineTo(0.02, -0.055); x.lineTo(0.09, -0.105); x.lineTo(0.125, -0.015); x.quadraticCurveTo(-0.01, -0.055, -0.155, 0.005); x.closePath(); x.fill(); x.stroke(); });
}
// 部位損傷：1/4、1/2、3/4、打壞，四段裂痕。每一片是由撞擊點往外的尖細裂片；打壞後中間缺一塊、露出暗紅底
const CR = [[-2.2, 0.115], [0.5, 0.125], [2.3, 0.105], [-0.7, 0.10], [1.35, 0.13], [3.3, 0.095], [-1.4, 0.09]], CN = [0, 2, 4, 6, 7];
// 胸口裂痕的位置：閃開橫在胸前的手臂與兵器（相對於髖）
const CHEST = { sword: { mid: [0.02, 0.095, 0.7], cut: 1, sweep: 1, thrust: 1, heavy: 1, hitbody: 1, kneel: 1, land: 1, chop2: 1, strike: 1, recover: [0.02, 0.17, 0.7], fold: [0.05, 0.19, 0.7] }, hammer: { cut: 1, sweep: 1, heavy: 1, upper: 1, butt: 1, hitbody: 1, kneel: 1, raise: 1, knock: 1, win: [-0.02, 0.33, 0.7], back: [-0.03, 0.33, 0.7] } }, FLANK = [-0.13, 0.13, 0.72];
function cracks(x, v, wear) {
  const q = v.q, tilt = RIGID[v.p] ? off(v).rot : 0, c = q.at || CHEST[v.weapon][v.p], at = c === 1 ? FLANK : c, tl = isTall(v.sheet), B = tl ? 1.1 : 1, H = tl ? HELM : 1;
  for (const [part, w] of [['head', wear.head], ['chest', wear.chest]]) {
    const n = Math.floor(w * 4.01), hd = part === 'head'; if (!n) continue;
    const hat = hd && q.crown && Skin.code()[0] === 'l' && q.crown(), p = hat ? [q.hip[0] + hat[0], q.hip[1] + hat[1]] : hd ? [q.head[0] - 0.055 * H, q.head[1] + 0.035 * H] : at ? [q.hip[0] + at[0] * B, q.hip[1] + at[1] * B] : [q.chest[0], q.chest[1] - 0.01], [X, Y] = warp(v, ...p), z = hat ? tl ? 0.5 : 0.62 : hd ? 0.85 * H : (at ? at[2] * 1.25 : 1.2) * B;
    x.save(); x.translate(X, -Y); x.rotate((hd ? q.ang : q.ang * 0.5) + tilt); x.scale(z, z); x.lineJoin = 'round';
    x.beginPath(); for (let j = 0; j < CN[n]; j++) { const [a, l] = CR[j], g = l * (0.7 + 0.1 * n), C = Math.cos(a), S = Math.sin(a), k = j % 2 ? 0.016 : -0.016; x.moveTo(-S * 0.013, C * 0.013); x.lineTo(C * g * 0.5 - S * (k + 0.006), S * g * 0.5 + C * (k + 0.006)); x.lineTo(C * g, S * g); x.lineTo(C * g * 0.5 - S * (k - 0.007), S * g * 0.5 + C * (k - 0.007)); x.lineTo(S * 0.013, -C * 0.013); x.closePath(); }
    x.strokeStyle = hd ? 'rgba(240,246,252,.75)' : 'rgba(255,226,170,.65)'; x.lineWidth = 0.011; x.stroke(); x.fillStyle = LEAD; x.fill();
    if (n > 1) { x.beginPath(); const r = n === 4 ? 0.052 : 0.02 + 0.006 * n; for (let j = 0; j < 7; j++) { const a = j * 0.9, g = r * (j % 2 ? 1 : 0.66); x.lineTo(Math.cos(a) * g, Math.sin(a) * g); } x.closePath(); x.fillStyle = n === 4 ? '#7a1a14' : LEAD; x.strokeStyle = LEAD; x.lineWidth = 0.013; x.fill(); x.stroke(); }
    x.restore();
  }
}
const GLASS = { blue: ['#2f74d6', '#8dbcff', '#ffdf8a'], green: ['#2f8f55', '#a6e6b0', '#f3e6c6'], white: ['#efe6cc', '#fffaf0', '#6d6672'], black: ['#e8722a', '#ffc07a', '#8d7f92'], ochre: ['#d9a233', '#ffe3a0', '#f3e6c6'], hv: ['#ff5a24', '#ffd35a', '#e0372a'] };
// 光痕：沿著兵器尖走過的弧線，頭寬尾尖的一條玻璃。粗的部分畫在人後面，前面只留一條細亮線，不蓋住人
const curve = (P, m) => { const O = [P[0]], c = (a, b, d, e, t) => 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); for (let i = 1; i < P.length; i++) { const a = P[Math.max(0, i - 2)], b = P[i - 1], d = P[i], e = P[Math.min(P.length - 1, i + 1)]; for (let k = 1; k <= m; k++) { const t = k / m; O.push({ X: c(a.X, b.X, d.X, e.X, t), Y: c(a.Y, b.Y, d.Y, e.Y, t), sc: d.sc, w: d.w, a: b.a + (d.a - b.a) * t }); } } return O; };
function trail(x, v, toXY, front) {
  const R = v.mr ? v.rib.filter((q, j) => q.on || !j) : v.rib; let n = R.length; if (n < 3 || !v.sheet) return; const C = R[n - 1].hv ? GLASS.hv : GLASS[v.sheet.split('-')[2]], hm = v.weapon === 'hammer'; let P0 = R.map(q => { const [X, Y, sc] = toXY(q.x, q.y); return { X, Y, sc, w: q.w, a: 1 - q.t / q.life }; });
  if (v.mr) { P0 = curve(P0, 8); n = P0.length; }      // 零件版戰錘：只取每一格錘頭真正的位置，中間補成弧線，整條同一個顏色
  const W1 = (hm ? 0.115 : 0.13) * P0[0].sc, E = P0.map((q, j) => { const a = P0[Math.max(0, j - 1)], b = P0[Math.min(n - 1, j + 1)], dx = b.X - a.X, dy = b.Y - a.Y, l = Math.hypot(dx, dy) || 1, w = W1 * Math.pow((j + 1) / n, 1.2) * q.a; return [q.X - dy / l * w * 0.5, q.Y + dx / l * w * 0.5, q.X + dy / l * w * 0.5, q.Y - dx / l * w * 0.5]; });
  x.save(); x.lineJoin = x.lineCap = 'round';
  if (front) { for (let j = 1; j < n; j++) { x.globalAlpha = 0.65 * P0[j].a * j / n; x.strokeStyle = C[1]; x.lineWidth = Math.max(1.2, W1 * 0.16); x.beginPath(); x.moveTo(P0[j - 1].X, P0[j - 1].Y); x.lineTo(P0[j].X, P0[j].Y); x.stroke(); } }
  else {
    for (let j = 1; j < n; j++) { const a = E[j - 1], b = E[j]; x.globalAlpha = 0.85 * P0[j].a; x.fillStyle = C[v.mr ? 0 : Math.floor(j / 3) % 3]; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.lineTo(b[2], b[3]); x.lineTo(a[2], a[3]); x.closePath(); x.fill(); if (!v.mr && j % 3 === 0) { x.strokeStyle = LEAD; x.lineWidth = 1.4; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(a[2], a[3]); x.stroke(); } }
    for (const k of [0, 2]) for (let j = 1; j < n; j++) { x.globalAlpha = 0.8 * P0[j].a; x.strokeStyle = LEAD; x.lineWidth = 1.6; x.beginPath(); x.moveTo(E[j - 1][k], E[j - 1][k + 1]); x.lineTo(E[j][k], E[j][k + 1]); x.stroke(); }
  }
  x.restore();
}
// 兵器上的亮光：起手與蓄力（一眼看出兵器在哪）、虛晃是紫色
function glint(x, v, f) {
  const fk = f.st === 'wind' && f.b && f.b.feint > 0, plan = f.st === 'beat' && f.b && f.b.bt !== null; if (!attacking(f) && !plan) return;
  const hv = f.st === 'charge' || f.heavy || f.n === 3 || (f.b && f.b.heavy), h = warp(v, ...v.q.hand), t = warp(v, ...v.q.tip), hm = v.weapon === 'hammer', a = 0.30 + 0.22 * Math.sin(G.rt * 16) + (f.st === 'charge' ? 0.3 * f.k : 0);
  x.save(); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round'; const c = fk ? '190,110,255' : hv ? '255,110,40' : '255,226,150';
  if (hm) { const g = x.createRadialGradient(t[0], -t[1], 0, t[0], -t[1], 0.26); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.beginPath(); x.arc(t[0], -t[1], 0.26, 0, 7); x.fill(); }
  else { const p = [lerp(h[0], t[0], 0.22), lerp(h[1], t[1], 0.22)]; for (const [w, k] of [[0.13, 0.35], [0.06, 0.8]]) { x.strokeStyle = `rgba(${c},${a * k})`; x.lineWidth = w; x.beginPath(); x.moveTo(p[0], -p[1]); x.lineTo(t[0], -t[1]); x.stroke(); } }
  x.restore();
}
function draw(x, A, v, toXY) {
  const f = A.f[v.i]; v.sheet = skin(v.i, f.weapon); if (!v.p || !IMG[v.sheet]) return;
  const [X, Y, sc] = toXY(v.x, 0), flat = RIGID[v.p] && v.p !== 'kneel';
  // 影子：兩腳之間；躺下時是整個人
  const [l, r] = flat ? [toXY(v.x + v.d * (v.q.box[0] + off(v).hx + 0.1), 0)[0], toXY(v.x + v.d * (v.q.box[0] + v.q.box[2] + off(v).hx - 0.1), 0)[0]] : [toXY(v.fb.x - v.d * 0.10, 0)[0], toXY(v.ff.x + v.d * 0.16, 0)[0]];
  x.fillStyle = 'rgba(30,18,8,.34)'; x.beginPath(); x.ellipse((l + r) / 2, Y - 0.01 * sc, Math.abs(r - l) / 2 + 0.05 * sc, 0.055 * sc, 0, 0, 7); x.fill();
  x.save(); x.translate(X, Y); x.scale(sc * v.d, sc); if (v.tilt) x.transform(1, 0, -v.tilt, 1, 0, 0);
  if (v.mr) glint(x, v, f); body(x, v); if (v.i || old[v.sheet]) armor(x, v, f.armor, v.part); cracks(x, v, f.wear); if (!v.mr) glint(x, v, f);      // 戰錘的光暈畫在人後面，錘頭掃過腳邊時靴子才不會忽亮忽暗
  if (v.flash > 0.12) { x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = v.flash * 0.45; body(x, v); x.restore(); }
  x.restore();
}

// ---------- 操作示意用：把某個姿勢單獨畫在別的畫布上（X、Y＝腳底中心，sc＝一公尺幾點，d＝面向，o＝頭髖位移） ----------
const tried = {}, Z0 = () => ({ hx: 0, hy: 0, ex: 0, ey: 0, k: 0, rot: 0 });
function figure(x, key, name, X, Y, sc, d, o) {
  if (!IMG[key]) { if (!tried[key]) { tried[key] = 1; load([key]).catch(() => { /* 沒有圖就只看文字 */ }); } return false; }
  const weapon = key.split('-')[1], q = table(key)[name], v = { weapon, p: name, q, sheet: key, x: 0, d, fb: { x: d * q.bf }, ff: { x: d * q.ff }, D: Z0(), E: { ...Z0(), ...o }, arm: 0, bend: 0, L: { ax: 0, ay: 0, bx: 0, by: 0, turn: 0 } };
  x.fillStyle = 'rgba(8,6,10,.45)'; x.beginPath(); x.ellipse(X, Y, sc * 0.62, sc * 0.06, 0, 0, 7); x.fill();
  x.save(); x.translate(X, Y); x.scale(sc * d, sc); body(x, v); x.restore(); return true;
}

// ---------- 選單用：對手半身像、奪冠站姿、操作示意的單張姿勢 ----------
function portrait_(c, name) {      // 圖還沒來就先空著，載到再畫
  const w = c.clientWidth, h = c.clientHeight, d = Math.min(3, window.devicePixelRatio || 1), win = name.startsWith('win'), key = win ? skin(0, name.slice(4)) : 'portraits', im = IMG[key]; if (!w || !h) return;
  if (!im) { load([key]).then(() => { if (c.isConnected) portrait_(c, name); }, () => { /* 沒有圖就只看文字 */ }); return; }
  const x = c.getContext('2d'), m = win ? table(key).win.src : window.FOOT.port[name]; c.width = Math.round(w * d); c.height = Math.round(h * d); x.scale(d, d);
  if (!win) Icons.sky(x, 0, 0, w, h);
  const k = win ? Math.min(w / m[2], h / m[3]) : Math.max(w / (m[2] * 0.86), h / (m[3] * 0.92)); x.drawImage(im, m[0], m[1], m[2], m[3], win ? (w - m[2] * k) / 2 : w / 2 - m[2] * k * 0.54, win ? h - m[3] * k : h - m[3] * k * 0.98, m[2] * k, m[3] * k);
}
return { armor, skip, IMG, Mesh, table, figure, load, needs, back, skin, make, update, draw, trail, touch: (A, V, i, g, t) => touch(A, V, i, g, t, 1), pt, portraitOn: portrait_, ready: () => needs().every(k => IMG[k]) };
})();
