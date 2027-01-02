'use strict';
// ---------- 玩家拿劍盾、對手拿劍：擋頭、擋身、擋腿和彈反（m7.4-c30；?ward=old 看舊的） ----------
// 樣張是 trial/shield（m7.4-c29）。舉盾、擋住、彈反、放下盾這幾段換成硬零件人偶（身體用 js/hammer.js 那套，加上盾、劍），其他動作（站、打、挨打、倒地）都還是整張原圖。
// 盾綁在左前臂上，從正面轉到背面：用原圖裁的五個角度（正面、斜正面、側邊、斜背面、背面）一格一格換，不壓扁、不拉伸。對手的刀畫在盾後面。
// 接整張圖：原本的流程照跑，當作玩家只是站著（v.p 一直是一張真的圖）。人偶開始時先擺成那張圖的樣子，結束時也先擺回那張圖的樣子再換，所以位置不會跳。
// 只管畫面：時間從規則發生的那一刻算，不改判定、不用 Math.random。圖沒載好、對手拿錘、打龍都照舊。
const Ward = (() => {
const T = window.WARD, OFF = !T || typeof Hammer === 'undefined' || Hammer.OFF || typeof Guard === 'undefined' || Guard.OFF || !Guard.pushed || /[?&]ward=old/.test(location.search);
if (OFF) return { OFF };
const RIG = {}; const { K, at, solve, M, OX, OY } = Hammer, D = Math.PI / 180, H = Math.hypot, UA = 92.1, FA = 90.3, FB = 78, N0 = Hammer.N, SD = N0, SR = N0 + 1, SG = N0 + 2, N = N0 + 3, { track } = Guard;
// SD：盾轉到哪（0 正面、1 斜正面、2 側邊、3 斜背面、4 背面）；SR：正面時盾斜幾度；SG：劍朝哪
const rot = (x, y, d) => { const c = Math.cos(d * D), s = Math.sin(d * D); return [x * c + y * s, -x * s + y * c]; }, near = (a, b) => { while (a - b > 180) a -= 360; while (a - b < -180) a += 360; return a; }, px = p => [OX + p[0] * M, OY - p[1] * M];
// ---------- 圖 ----------
const IMG = {}; let code = '', body = 'medium', ok = false, ask = 0;
const pic = n => Skin.twice(() => Skin.pic('fight/ward-' + n));
const rig = async n => RIG[n] || (RIG[n] = await pic('rig-' + n));      // 輕甲、中甲的零件改成和劍盾原圖同色（trial/shield/tools/tone.py）；錘子用的不動
async function load(c) {
  const me = ++ask, b = { l: 'light', m: 'medium', h: 'heavy' }[c[1]]; ok = false; code = c; if (!b) return;
  try { const [im] = await Promise.all([IMG[b] || pic(b), Hammer.load(c), c[1] === 'l' || c[2] === 'l' ? rig('light') : 0, c[1] === 'm' ? rig('medium') : 0]); if (me !== ask) return; for (const k in IMG) if (k !== b) delete IMG[k]; IMG[b] = im; body = b; ok = true; } catch (e) { if (me === ask) setTimeout(() => { if (me === ask && !ok) load(c); }, 20000); }
}
const sheet0 = Skin.sheet; Skin.sheet = (n, c) => { if (n === 'sword') load(c); else ask++, ok = false; return sheet0(n, c); };      // 在背後抓，不擋開場
// ---------- 姿勢 ----------
// W 腰、ta ha 上身頭前傾、tw 轉身；hand 左手離左肩（或 at：左手在畫面哪裡）、f 前臂抬幾度、k 前臂畫面上多長；gR eR 右手、右肘離右肩；s 劍朝哪
function make(q) {
  const c = new Float64Array(N); c.set(K.step); const set = (n, x) => { c[at[n]] = x; }; set('on', 0); set('th', 0); set('Wx', q.W[0]); set('Wy', q.W[1]); for (const k of ['ta', 'ha', 'tw']) set(k, q[k] || 0); if (q.aR) { set('aRx', q.aR[0]); set('aRy', q.aR[1]); } if (q.aL) { set('aLx', q.aL[0]); set('aLy', q.aL[1]); }
  set('RX', 60); set('RY', 50); const J = solve(c), L = q.at ? [q.at[0] - J.sL[0], q.at[1] - J.sL[1]] : q.hand, d = rot(FB * (q.k || 1), 0, q.f), ul = H(L[0] - d[0], L[1] - d[1]); if (ul > 81) for (const i of [0, 1]) L[i] = d[i] + (L[i] - d[i]) * 81 / ul;      /* 手臂真長不變：構不到就停在構得到的地方 */ set('LX', L[0]); set('LY', L[1]); set('ex', L[0] - d[0]); set('ey', L[1] - d[1]);
  const R = q.gA ? [q.gA[0] - J.sR[0], q.gA[1] - J.sR[1]] : q.gR, pR = q.pR; set('RX', R[0]); set('RY', R[1]);
  if (q.eR) { const e = q.eR, m = Math.sqrt(Math.max(0, UA * UA - e[0] ** 2 - e[1] ** 2)), w = Math.sqrt(Math.max(0, FA * FA - (R[0] - e[0]) ** 2 - (R[1] - e[1]) ** 2)), Z = Math.abs(m - w) < 12 ? m - w : m + w; set('zR', Z); [e[0] - R[0] / 2, e[1] - R[1] / 2, m - Z / 2].forEach((x, i) => { c[at.rx + i] = x / 80; }); } else { set('zR', q.zR || 0); pR.forEach((x, i) => { c[at.rx + i] = x; }); }
  c[SD] = q.sd === undefined ? 4 : q.sd; c[SR] = q.sr || 0; c[SG] = q.s; return c;
}
// 照一張整張圖擺：腰、上身、頭、兩腳、右手、劍、盾都放到那張圖的位置
const FACED = { '+xr3': 0, '+xg2': 1, '+xh2': 1, '+xg1': 2, '+xt1': 2, '+xt2': 3, '+xs2': 4, '+g1': 3, '+g2': 1, '+r3': 0 }, BACK = {}; for (const n of 'sweep strike cut heavy thrust hitbody chop2 +fling +s3 +hit +c1 +cut +low +r1 +back +r2'.split(' ')) BACK[n] = 4;
const HAND = [[10, -3], [8, 0], [16, -4], [18, -4], [20, -3]];      // 每個角度：左手離圖上的「盾」點多遠
const FIT = window.WARD_FIT || {}, memo = new Map();
function fix(n) { const [h, b, l] = code, B = (FIT[b] || {})[n]; return B ? { ...B, ha: FIT[h][n].ha, F: FIT[l][n].F } : {}; }      // 頭、身、腿可以穿不同套：各用各的微調
function fit(n, o) {
  const kk = code + n; if (!o && memo.has(kk)) return memo.get(kk).slice();
  const q = Foot.table(Foot.skin(0, 'sword'))[n]; if (!q) return null; const sd = FACED[n] ?? BACK[n] ?? 0, e = o || fix(n), hip = px(q.hip), hd = px(q.head), g = px(q.grip), t = px(q.tip), a = Math.atan2(hd[0] - hip[0], hip[1] - hd[1]) / D, sr = e.sr || 0, sh = q.shield ? px(q.shield) : [hip[0] + 110, hip[1] - 80], h = rot(...HAND[Math.round(sd)], sr), F = e.F || [0, 0, 0, 0], G_ = e.G || [0, 0], W = [hip[0] + (e.W ? e.W[0] : 0), hip[1] + (e.W ? e.W[1] : 0)];
  const r = { W, ta: a - 8 + (e.ta || 0), ha: (q.ang || 0) / D + (e.ha || 0), tw: e.tw || 0, aR: [OX + (q.bf + 0.04) * M + F[0], 573 + F[1]], aL: [OX + (q.ff - 0.10) * M + F[2], 567 + F[3]], at: [sh[0] + h[0] + (e.S ? e.S[0] : 0), sh[1] + h[1] + (e.S ? e.S[1] : 0)], f: 8 + sr + clamp(e.f || 0, sd < 1 ? 0 : -30, sd < 1 ? 26 : 30), k: e.k || 0.8, sd, sr, gA: [g[0] + G_[0], g[1] + G_[1]], pR: e.pR || [-1, 0.25, 0.35], zR: e.zR ?? 30, s: (e.s || 0) + Math.atan2(g[1] - t[1], t[0] - g[0]) / D }, v = make(r); if (!o) memo.set(kk, v.slice()); return v;
}
// ---------- 畫 ----------
const ROT = [0, 0, 0, 0, 0], view = c => c[SD] < .5 ? 0 : c[SD] < 1.6 ? 1 : c[SD] <= 2.4 ? 2 : c[SD] < 3.5 ? 3 : 4;      // 側邊最薄，只留一兩格
function spin(J) { const c = J.v, v = view(c), q = T[body][v], f = -Math.atan2(J.gL[1] - J.eL[1], J.gL[0] - J.eL[0]) / D, w = smooth(0.6, 2.4, c[SD]); return lerp(c[SR], near(f, 0) - q.a, w); }
function piece(x, q, o, a) { const [X, Y, w, h] = q.s; x.save(); x.translate(...o); x.rotate(-a * D); x.drawImage(IMG[body], X, Y, w, h, -q.h[0], -q.h[1], w, h); x.restore(); }
const REAR = ['hem', 'UL', 'foreL', 'TR', 'AR', 'SR', 'TL', 'AL', 'SL', 'gorget', 'torso', 'skirt', 'head', 'FL'], ARM = ['UR', 'FR', 'CR'];
function paint(x, J, only) { const I = Hammer.IMG, o = {}; for (const k in RIG) if (I[k]) { o[k] = I[k]; I[k] = RIG[k]; } try { paint1(x, J, only); } finally { Object.assign(I, o); } }
function paint1(x, J, only) {
  if (!only || only === 'body') for (const n of REAR) Hammer.paint(x, J, n);
  if (!only || only === 'shield') piece(x, T[body][view(J.v)], J.gL, spin(J));
  if (!only || only === 'sword') piece(x, T[body][5], J.gR, J.v[SG] - T[body][5].a);
  if (!only || only === 'body') for (const n of ARM) Hammer.paint(x, J, n);
}

// ---------- 架式與受力 ----------
const LOW = { gR: [14, 124], eR: [-44, 78], s: 13 }, UP = { gR: [-44, -92], eR: [-82, -12], s: 30 }, ZN3 = ['head', 'chest', 'leg'], GID = { head: 'high', chest: 'low', leg: 'leg' };
const B = {      // 擋頭：劍收在腰邊；擋身、擋腿：劍舉在頭上
  head: { W: [280, 370], ta: 6, ha: -3, at: [462, 181], f: 48, k: .9, ...LOW },
  chest: { W: [278, 376], ta: 11, ha: 4, at: [484, 288], f: 4, k: .95, ...UP },
  leg: { W: [264, 380], ta: 43, ha: 13, at: [450, 424], f: -14, k: .9, aR: [154, 573], ...UP },
};
// 普通擋：[第幾格, 手往前、往下, 前臂多抬幾度, 腰往前、往下, 上身, 頭]。盾先被打回來 → 停 → 肩、頭後仰、膝蓋沉、後腳退半步 → 腿、身體、手依序頂開
const ROWS = [[1.4, -14, 3, 4, -3, 5, -2, 0], [4.2, -38, 7, 10, -12, 18, -11, -6], [6.6, -50, 9, 12, -22, 29, -17, -17], [8.8, -47, 10, 11, -25, 34, -14, -19], [10.6, -35, 7, 7, -18, 31, -5, -9], [12.4, -14, 1, 2, -6, 20, 4, 2], [14.2, 7, -4, -2, 5, 10, 9, 4], [16.2, 20, -7, -4, 12, 3, 11, 3], [19, 23, -7, -4, 12, 1, 8, 1], [23, 14, -4, -2, 8, 2, 5, 0], [33, 0, 0, 0, 0, 0, 0, 0]];
// 彈反：後腳蹬地、前腳跨一步，整面盾推出去
const SIDE = ROWS.map(q => q[4] < 0 ? [q[0], q[1] * 1.12, q[2] + (q[0] > 2 ? 6 : 0), q[3] + (q[0] > 2 ? 8 : 0), q[4] * 1.7, q[5] * .62, q[6] * 1.25, q[7]] : q);      // 黑砧橫掃、龍揮爪打身：人往後帶多、往下沉少，和打頭分得出來
const PUSH = {
  head: [[2.5, { W: [273, 377], ta: 2, at: [446, 186] }], [6, { W: [294, 374], ta: 9, at: [492, 180], f: 45, k: .95 }], [10, { W: [328, 370], ta: 16, ha: 0, at: [543, 184], f: 38, k: 1, aL: [404, 567] }], [18, { W: [332, 370], ta: 16, ha: 0, at: [546, 186], f: 38, k: 1, aL: [408, 567] }], [30, { W: [306, 362], ta: 7, ha: 0, at: [474, 236], f: 30, k: .9, aL: [380, 567], gR: [-52, 60], eR: [-86, 20], s: 8 }]],
  chest: [[2.5, { W: [271, 382], ta: 7, at: [464, 292] }], [6, { W: [296, 376], ta: 13, at: [514, 284], f: 8, k: 1 }], [10, { W: [330, 372], ta: 18, ha: 4, at: [566, 272], f: 10, k: 1, aL: [406, 567] }], [18, { W: [334, 372], ta: 18, ha: 4, at: [569, 272], f: 10, k: 1, aL: [410, 567] }], [30, { W: [308, 364], ta: 7, ha: 1, at: [490, 272], f: 10, k: .9, aL: [380, 567] }]],
  leg: [[2.5, { W: [259, 379], ta: 37, at: [434, 416] }], [6, { W: [288, 372], ta: 36, ha: 8, at: [488, 412], f: -14, k: .95 }], [10, { W: [328, 373], ta: 36, ha: 6, at: [534, 398], f: -14, k: 1, aL: [408, 567] }], [18, { W: [332, 373], ta: 35, ha: 6, at: [538, 396], f: -12, k: 1, aL: [412, 567] }], [30, { W: [306, 364], ta: 15, ha: 3, at: [492, 318], f: 0, k: .9, aL: [380, 567] }]],
};
const BODY = { light: [1.15, .85, 1.2], medium: [1, 1, 1], heavy: [.85, 1.2, .7] }, KEY = {}; for (const z of ZN3) KEY[z] = make(B[z]);
// ---------- 重的對手（m7.4-c31）：黑砧（錘頭停在盾的另一邊）、龍（咬盾的下角、爪尖停在盾面上） ----------
// B：和擋劍同一套，人往後坐一點；w：重幾倍；back：整個人往後退多少（公尺，60 格一秒）；fr：頂住幾格才推開
const HB = {
  anvil: { head: { ...B.head, W: [272, 380], ta: 4, at: [466, 184] }, chest: { ...B.chest, W: [270, 386], ta: 9, at: [482, 288] }, leg: { ...B.leg, W: [258, 386], ta: 41 } },
  beast: { head: { ...B.head, W: [272, 384], ta: 6, at: [458, 192] }, chest: { ...B.chest, W: [270, 386], ta: 9 } },
}, HV = {
  anvil: { w: 1.3, hold: .034, shake: 1.4, back: { block: [[0, 0], [3, .02], [9, .10], [13, .12], [22, .26], [32, .24], [48, 0]], parry: [[0, 0], [60, 0]] } },
  beast: { w: 1.35, hold: .034, shake: 1.6, back: { block: [[0, 0], [3, .02], [9, .08], [13, .10], [24, .34], [34, .30], [52, 0]], parry: [[0, 0], [60, 0]] } },
}, HFR = { block: 13, parry: 11 }, HKEY = {}; for (const h in HB) { HKEY[h] = {}; for (const z in HB[h]) HKEY[h][z] = make(HB[h][z]); }
const kindOf = A => A.beast ? 'beast' : A.f[1].weapon === 'hammer' ? 'anvil' : 'sword', keyOf = z => (HKEY[kindOf(G.A)] || KEY)[z] || KEY[z];
const MIDT = z => { const q = B[z]; return make({ ...q, W: [(q.W[0] + 281) / 2, (q.W[1] + 353) / 2], ta: q.ta * .5, ha: q.ha * .5, at: z === 'head' ? [450, 232] : z === 'chest' ? [438, 274] : [430, 352], f: z === 'head' ? 28 : z === 'leg' ? -4 : 7, k: .8, sd: 2, sr: 0, ...(z === 'head' ? LOW : { gR: [-52, 30], eR: [-88, 14], s: 40 }) }); }, TURN = {}; for (const z of ZN3) TURN[z] = MIDT(z);      // 舉盾的半路：盾轉到側邊
function hitPlay(g) {
  const b = g.h ? HB[g.h][g.z] : B[g.z], [bx, by, bf] = BODY[g.armor] || BODY.medium, w = g.h && g.z === 'chest' ? Math.min(1.38, g.w) : g.w, cp = g.h && g.z === 'chest' ? Math.min(1.14, bx * w) : bx * w; if (g.k === 'parry') return [...PUSH[g.z].map(([n, q]) => [n, make({ ...b, ...q })]), [40, make({ ...b, ...PUSH[g.z][4][1] })]];
  const L = (g.k === 'break' ? [[1.4, -14, 4, 6, -4, 5, -4, 0], [4.5, -52, -18, 26, -16, 14, -16, -12], [9, -66, -34, 40, -26, 18, -22, -22]] : g.h && g.z === 'chest' ? SIDE : ROWS).filter(r => !g.late || r[0] > 3), lg = g.z === 'leg', R = L.map(q => lg ? [q[0], q[1] * (q[1] < 0 ? g.k === 'break' ? 1.06 : 1.15 : 1), q[2] * .6, q[3] * .8, q[4], q[5] * .8, q[6] * .8, q[7]] : g.z === 'chest' && g.k === 'block' && q[0] > 9 && q[0] < 30 ? [q[0], q[1] + 16 * smooth(9, 12, q[0]), q[2], q[3] * .5, q[4] * .7, q[5], q[6] * (q[6] > 0 ? .5 : 1), q[7]] : g.z === 'head' && g.k === 'block' ? [q[0], q[1], q[2] * -.3, q[3] * .6, ...q.slice(4)] : q).map(([n, hx, hy, f, x, y, ta, ha]) => [n, make({ ...b, W: [b.W[0] + x * (x < 0 ? cp : 1), b.W[1] + y * by * w], ta: b.ta + ta * (ta < 0 ? cp : 1), ha: b.ha + ha * (ha < 0 ? w : 1), at: [b.at[0] + hx * (hx < 0 ? Math.min(g.h ? 1.5 : 1.25, w) * (g.z === 'leg' ? .9 : 1) : 1), b.at[1] + hy], f: b.f + f, aR: [(b.aR ? b.aR[0] : 150) - (n > 3 && n < 23 ? 26 * bf : 0), 573] })]);
  if (!calmA() && g.k === 'block') for (const [n, k] of [[9.7, 1], [11.4, -.7]]) { const i = R.findIndex(q => q[0] > n), a = R[i - 1], c = R[i]; if (!a) continue; const u = (n - a[0]) / (c[0] - a[0]), v = a[1].map((q, j) => lerp(q, c[1][j], u)); v[at.LX] += 2 * k; v[at.ex] += 2 * k; v[at.LY] -= 1.2 * k; R.splice(i, 0, [n, v]); }      // 撐住時抖兩下
  return R;
}
// ---------- 什麼時候用 ----------
const NEED = '+hit +s3 +c1 +cut +r1 +back +r2 +r3 +jh +kh +kv6 +kvb +kvc +rs +f6 +u3'.split(' '), foeT = () => Foot.table(Foot.skin(1, 'sword'));
const use = A => ok && !!A && A.f[0].weapon === 'sword' && code === Skin.code() && !!G.V && (A.beast ? !!(G.V.f[1] && G.V.f[1].dv) : A.f[1].weapon === 'hammer' ? !!(window.AnvilHold && G.V.f[1].rg && G.V.f[1].rg.J) : sword(A)), sword = A => !A.beast && A.f[1].weapon === 'sword' && !!Chop.foe && Guard.pushOk() && NEED.every(n => { const q = foeT()[n]; return q && q.img; });
const at3 = (o, z) => attacking(o) && o.target === z && !o.foul;
function zone(A, f = A.f[0]) {      // 現在盾護著哪裡；彈反是放開才算，放開後到刀碰到之前盾還留在前面
  if (f.st !== 'idle') return null; for (const z of ZN3) { if (A.beast && z === 'leg') continue; if (f.guard === GID[z]) return z; if (f.guard === null && f.parryH === GID[z] && at3(A.f[1], z)) { const left = parryWin(f) + 0.02 - (A.t - f.parryT), e = etaOf(A.f[1]); if (left > 0 && !(isFinite(e) && e > left + 0.03)) return z; } } return null;
}
// ---------- 時間表：從現在的樣子和速度接起，單調三次內插 ----------
function build(from, vel, L) {
  const X = [0], Y = [from.slice()]; for (const [t, v] of L) { if (t <= X[X.length - 1] + .004) continue; X.push(t); Y.push(Float64Array.from(v)); } const n = X.length, Dv = Y.map(() => new Float64Array(N)); for (let i = 1; i < n; i++) Y[i][SG] = near(Y[i][SG], Y[i - 1][SG]);
  for (let c = 0; c < N; c++) { const S = []; for (let i = 0; i < n - 1; i++) S.push((Y[i + 1][c] - Y[i][c]) / (X[i + 1] - X[i])); for (let i = 1; i < n - 1; i++) { const a = S[i - 1], b = S[i]; if (a * b > 0) { const h0 = X[i] - X[i - 1], h1 = X[i + 1] - X[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; Dv[i][c] = (w1 + w2) / (w1 / a + w2 / b); } } if (S.length && vel && vel[c] * S[0] > 0) Dv[0][c] = Math.sign(S[0]) * Math.min(Math.abs(vel[c]), 3 * Math.abs(S[0])); }
  return { X, Y, D: Dv };
}
function sample(g, t, o) { const { X, Y, D: E } = g, n = X.length; if (n < 2) { o.set(Y[0]); return; } let i = 0; while (i < n - 2 && t >= X[i + 1]) i++; const h = X[i + 1] - X[i], u = clamp((t - X[i]) / h, 0, 1), a = (1 + 2 * u) * (1 - u) ** 2, b = u * (1 - u) ** 2 * h, c = u * u * (3 - 2 * u), d = u * u * (u - 1) * h; for (let k = 0; k < N; k++) o[k] = a * Y[i][k] + b * E[i][k] + c * Y[i + 1][k] + d * E[i + 1][k]; }
// ---------- 每一格：這時候該是哪個姿勢 ----------
const LEAVE = f => f.st === 'stun' || f.st === 'down' ? 0.066 : f.st === 'swing' ? 0.066 : f.st === 'wind' ? clamp(f.dur * 0.28, 0.066, 0.13) : f.st === 'step' ? 0.10 : 0.18, LB = { head: 0.15, chest: 0.13, leg: 0.15 };
function step(A, V, dt, rdt) {
  const v = V.f[0], f = A.f[0], g = V.wd; let r = v.sr; const on = use(A) && G.state === 'arena'; if (!on) { if (r) { v.sr = null; V.wd = null; } return; }
  const live = g && f.st === 'idle' && !g.left, z = zone(A); if (live) { const n = tau(g); if (g.k === 'break' ? n > 7 : n > (g.k === 'block' ? 33 : 38) || z && z !== g.z && n > 3 || z === g.z && g.k === 'parry' && n > 24 || !z && g.k === 'block' && n > 20) g.left = 1; } else if (g && !g.left && g.k !== 'break') g.left = 1; else if (g && g.k === 'break' && !g.left && tau(g) > 7) g.left = 1;
  const act = g && !g.left ? 'hit' + g.n : f.st === 'idle' && z ? 'up' + z : null; if (!r && !act) return; if (!v.p || !v.q || !r && A.beast && !(FIT[code[1]] || {})[v.p]) return;      // 龍噴火時跪著：先讓原本的圖站起來，再換人偶
 
  if (!r) { const c = fit(v.wp || v.p) || fit(v.p) || fit('mid'); r = v.sr = { cur: c, raw: c.slice(), vel: new Float64Array(N), id: '', t: 0, ft: null, lift: 0 }; r.J = solve(c); } const now = new Float64Array(N); let free = false;
  if (act) {
    if (r.id !== act) { const late = z => { const e = etaOf(A.f[1]); return at3(A.f[1], z) && isFinite(e) ? e : 9; }; r.id = act; r.t = 0; let L;
      if (act[0] === 'h') L = hitPlay(g).map(([n, q]) => [sec(g, n), q]); else { const e = late(z), turned = r.cur[SD] < 3, e1 = sword(A) ? e - .012 : e - .045, T = turned ? clamp(e1, .075, .165) : clamp(e1, .09, .20); L = turned ? [[T * .45, TURN[z]], [T, keyOf(z)]] : [[T, keyOf(z)]]; } r.seg = build(r.cur, r.vel, L); }
    else r.t = act[0] === 'h' ? g.u : r.t + dt;
    sample(r.seg, r.t, now);
  } else {      // 放下盾、出手、挨打：擺回原本流程的那張圖，到了就換成那張圖
    const T = A.beast && f.st === 'idle' && v.g0 === 'leg' ? .10 : f.st === 'stun' && !sword(A) ? .083 : LEAVE(f), q = fit(v.p); if (r.id !== 'out') { r.id = 'out'; r.t = 0; r.from = r.cur.slice(); r.x0 = r.xl ?? v.x; r.T = T; r.st = f.st; r.q = null; r.end = 0; } else if (r.st !== f.st) { r.st = f.st; if (r.T - r.t > T) { r.from = r.cur.slice(); r.x0 = r.xl ?? v.x; r.t = 0; r.T = T; r.q = null; r.go = 0; } }
    if (r.end || !q) { v.sr = null; return; } r.t += f.st === 'stun' || f.st === 'down' ? Math.max(dt, rdt * .5) : dt; const u = Math.min(1, (r.t + .004) / r.T), e = f.st === 'stun' ? 1 - (1 - u) ** 2 : u * u * (3 - 2 * u); if (u >= 1) r.end = 1;      // 先完全擺成那張圖，下一格才換
    q[SG] = near(q[SG], r.from[SG]); if (r.q && r.qp !== v.p) { r.dq = r.q.map((a, i) => a - q[i]); r.uq = r.uu; } if (r.q === null) r.dq = null; r.qp = v.p; r.uu = u; const w = r.dq ? clamp((1 - u) / Math.max(.01, 1 - r.uq), 0, 1) : 0; if (r.dq) for (let i = 0; i < N; i++) q[i] += r.dq[i] * w; r.q = q.slice();      // 中途那張圖換了：慢慢轉過去
    const sx = (v.x - r.x0) * v.d * M; for (let i = 0; i < N; i++) now[i] = lerp(r.from[i] - (i === at.Wx ? sx : 0), q[i], i === SD ? u : e); free = true; if (!r.go) r.go = 1;
  }
  if (Math.abs(now[SD] - r.cur[SD]) > .8) { now[SD] = r.cur[SD] + .8 * Math.sign(now[SD] - r.cur[SD]); if (r.end) r.end = 0; }      // 盾一格最多轉過一張圖
  const raw = now.slice(), live2 = G.rt, am = act ? 1 : 0; r.k = lerp(r.k || 0, am && act[0] === 'u' ? 1 : 0, 1 - Math.exp(-rdt * 8)); now[at.Wy] += 1.6 * Math.sin(live2 * 2.6) * r.k; now[at.ta] += .7 * Math.sin(live2 * 2.6 + .7) * r.k; now[at.LY] += 1.2 * Math.sin(live2 * 2.6 + .4) * r.k; now[at.ey] += 1.2 * Math.sin(live2 * 2.6 + .4) * r.k;
  if (dt > 0) for (let i = 0; i < N; i++) r.vel[i] = clamp((raw[i] - r.raw[i]) / dt, -9e3, 9e3); r.raw = raw; r.cur = now; r.free2 = free; feet(v, f, dt); r.xl = v.x;
}
// 腳：踩住不動，離太遠才踏一步（js/hammer.js 的 plant）；要換回整張圖時，兩腳一前一後踏到那張圖的位置
function feet(v, f, dt) {
  const r = v.sr, mr = v.mr, br = v.brace; v.mr = r; v.brace = true; try {
    if (r.free2) { const u = clamp((r.t + .004) / r.T, 0, 1), want = [r.cur[at.aRx], r.cur[at.aLx]].map(q => v.x + v.d * (q - OX) / M); if (r.go === 1) { r.go = 2; r.f0 = r.ft ? r.ft.map(q => q.x) : want.slice(); } const h = i => smooth(i ? 0 : .15, 1, u); r.ft = want.map((x, i) => { const e = h(i), far = Math.abs(x - r.f0[i]), X = lerp(r.f0[i], x, e); return { x: X, from: x, t: 9, dur: 1, up: e > 0 && e < 1 && far > .004 || r.ft && Math.abs(r.ft[i].x - X) > .005 ? Math.max(1.5, Math.min(14, 4 + far * 40) * Math.sin(Math.PI * e)) : 0 }; }); Hammer.pose(v); } else { r.go = 0; Hammer.plant(v, f, dt); } } finally { v.mr = mr; v.brace = br; }
}
// 擋住以後第幾格（60 格一秒）↔ 幾秒：收招短就走快一點
const REL = 16, tau = g => { const a = g.u * 60 * g.s1; return a < REL ? a : REL + (g.u - REL / 60 / g.s1) * 60 * g.s2; }, sec = (g, n) => n < REL ? n / 60 / g.s1 : REL / 60 / g.s1 + (n - REL) / 60 / g.s2;
// ---------- 盾上的點（世界座標） ----------
const INSIDE = { head: [-14, -52], chest: [-36, 0], leg: [-32, 0] }, sp = (J, x, y) => { const d = rot(x, y, spin(J)); return [J.gL[0] + d[0], J.gL[1] + d[1]]; }, wx = (v, x) => v.x + (x - OX) / M;      // INSIDE：刀尖停在盾後面的哪裡（離左手，盾直立時的右、下）
const edge = (J, z) => { const r = sp(J, 26, z === 'head' ? 6 : 0); return r; };
function jar(e, A, V) {      // 普通擋的輔助效果：停格、短短一震、火花、悶一點的聲音。不用 Math.random
  const q0 = HV[kindOf(A)] || { hold: 0, shake: 0 }; V.hold = Math.max(V.hold, 0.067 + q0.hold + (e.heavy ? 0.017 : 0)); if (!calmA()) G.shake = Math.max(G.shake, 3.8 + q0.shake + (e.heavy ? 1.5 : 0)); if (!e.heavy) { Guard.thump(); buzz(26); }
  const q = Foot.touch(A, V, 1, true, e.target); Guard.puff('spark', q.x, q.y, 8, (a, b) => ({ vx: -(1 + 4.2 * a), vy: -1 + 5 * b, life: 0.16 + 0.2 * b, size: 0.9 + 0.5 * a }));
}
const event0 = arenaEvent;
arenaEvent = e => {
  const n0 = G.particles.length; event0(e); const A = G.A, V = G.V; if (!V) return; const g = V.wd; if (e.k === 'hit' && e.i === 1 && g && g.k === 'parry' && g.foe && A.f[1].st === 'parried') { g.hurt = { u: g.u, w: e.target }; return; }
  if (e.i !== 0 || !ZN3.includes(e.target) || !['block', 'parry', 'break'].includes(e.k) || !use(A) || A.beast && e.target === 'leg') return; const f = A.f[1], v = V.f[0], z = e.target, S1 = 1.08;
  const n = V.wd = { k: e.k, z, n: V.wn = (V.wn || 0) + 1, u: 0, s1: e.k === 'block' ? S1 : 1, s2: e.k === 'block' ? clamp((45 - REL) / 60 / Math.max(0.16, f.dur + 0.06 - REL / 60 / S1), 1, 2) : 1, foe: 1, new: 1, armor: A.f[0].armor, w: (e.heavy ? 1.12 : 1) + 0.18 * tiredOf(A.f[0]), hv: e.heavy ? 1 : 0, fr: e.k === 'parry' ? 9 : 11, L: LEFT[e.k] && LEFT[e.k][z] }, h = kindOf(A); if (HV[h]) Object.assign(n, { h, fr: HFR[e.k] || 0, z0: z, ak: f.atkId + '.' + f.n, w: n.w * (e.k === 'break' ? 1 : HV[h].w) * (e.k === 'block' && h === 'anvil' && V.f[1].kind && V.f[1].kind.jab ? .8 : 1), L: null });
  const c = v.sr && v.sr.cur, k = keyOf(z); n.late = !c || c[SD] < 3.4 || H(c[at.LX] - k[at.LX], c[at.LY] - k[at.LY]) > 16; V.f[1].rib = []; if (h === 'beast' && e.k === 'parry') G.particles = G.particles.filter((p, i) => i < n0 || p.k !== 'dust');      /* 慢動作時腳邊的土會停成兩個圓點 */ if (e.k === 'block') jar(e, A, V);
};
// ---------- 對手：揮砍、被擋住、被推開都是整張原圖，只決定這一格畫哪張、站哪裡 ----------
const PIC = { head: ['+hit', '+hit'], chest: ['+jh', '+kh'], leg: ['+kv6', '+kv6'] }, CUTP = { chest: [['+ja', '+jb', '+jc', '+jd', '+je', '+jf'], ['+jp', '+jb', '+kc', '+kd', '+ke', '+kf']], leg: [['+kv1', '+kv2', '+kv3', '+kv4', '+kv5', '+kv5'], ['+kv1', '+kv2', '+kv3', '+kv4', '+kv5', '+kv5']] };
const LEFT = {      // 擋頭：刀彈起來，照舉刀的圖倒著收回去，盾也慢慢轉回正面；彈反：劍被掀過頭頂，盾跟著轉回正面（原圖就有轉到一半的）
  block: { head: [['+s3', 2.5], ['+fling', 2], ['+xs2', 1.6], ['+xt2', 1.6], ['+xt1', 1.6], ['+xh2', 1.6], ['+xh1', 2], ['+push', 2.5], ['+p0', 3], ['+raise', 5], ['+rs', 99]] },
  parry: { head: [['+s3', 1.2], ['+fling', 1.4], ['+xs2', 1.4], ['+xt2', 1.4], ['+xt1', 1.4], ['+xh2', 1.4], ['+u3', 8], ['+pb', 4], ['+pc', 4], ['+qa', 4], ['+qb', 4], ['+u7', 3.5]] },
};
const ROOT = 0.80, lof = p => { const q = foeT()[p]; return q && q.l || 0; }, tipX = p => foeT()[p].tip[0], still = s => { s.hx = s.hy = s.ex = s.ey = s.k = s.rot = s.arm = s.bend = s.gx = s.gy = 0; s.to = null; s.r = 40; }, go = (s, v, X, vr) => { s.l = (X - (ROOT + v.sway)) * v.d + v.back; s.vr = vr; };
const J9 = {}, goal = (w, z, p) => { const J = J9[z] = J9[z] || solve(KEY[z]), r = w.tx + (sp(J, ...INSIDE[z])[0] - OX) / M; return r + tipX(p); };      // 對手該站哪：刀尖剛好停在盾後面
function foe(s, v, f) {
  const A = G.A, V = G.V, w = V.f[0], g = V.wd, root = ROOT + v.sway; v.wr = null; if (!use(A) || !sword(A)) return;
  if (g && g.foe) {
    const isOk = g.k === 'parry' ? f.st === 'parried' : f.st === 'rec' || f.st === 'idle'; if (!isOk) g.foe = 0; else {
      let n = tau(g); if (g.X === undefined) { g.X = v.x; g.p = PIC[g.z][g.hv && g.z === 'chest' ? 1 : 0]; g.l = lof(g.p); } const loose = A.f[0].st !== 'idle' && g.k !== 'break' || g.left && g.k !== 'break'; if (loose && n < g.fr && g.cut === undefined) g.cut = g.fr - n; if (g.cut) n += g.cut; g.n1 = n; still(s); v.gt = 0; v.gf = 0;
      if (n < (g.k === 'break' ? g.z === 'leg' ? 6 : 7 : g.fr)) { s.p = g.p; g.hold = 1; go(s, v, g.X + (g.k === 'break' && g.z === 'leg' ? .05 * smooth(1, 4, n) : 0), 399); return; }
      const base = g.X + g.l, C = g.z === 'chest'; if (g.home === undefined) { g.home = clamp(base + (g.k === 'parry' ? 0.20 : 0.16), root, root + 0.62); v.back = g.home - root; v.backT = A.t; v.push = 0; }
      if (g.k === 'break') { const T = g.z === 'head' ? [[0, '+hit'], [9, '+c1'], [12, '+cut'], [15, '+low'], [20, '+r1'], [23, '+back'], [26, '+r2'], [28, '+xg1'], [30, '+xg2'], [33, '+r3'], [38, '+rs']] : C ? [[0, g.p], [9, '+je'], [11, '+jd'], [14, '+jc'], [26, '+jr'], [33, '+rs']] : [[0, g.p], [9, '+kvb'], [12, '+kvc'], [26, '+bo'], [33, '+f6']]; if (n >= 50) { g.foe = 0; return; } s.p = Guard.at1(T, n); go(s, v, lerp(base, g.home, track(g.z === 'leg' ? [[6, 0], [9, .6], [20, 1], [60, 1]] : [[7, 0], [22, 1], [60, 1]], n)) - lof(s.p), 399); return; }
      Guard.pushed(s, v, f, g, n, base, C); if (g.k === 'parry' && portrait) s.l -= track([[0, 0], [2, .03], [7, .32], [26, .32], [44, 0], [150, 0]], n - g.fr) * v.d;      /* 直式畫面窄：少退一點，頭才不會出畫面 */ v.wr = v.gr || 0; return;
    }
  }
  const z = ZN3.find(q => at3(f, q)); if (!z || zone(A) !== z) { if (v.wX !== undefined) v.wR = A.t; v.wX = undefined; v.wsw = null; if (f.st === 'wind' && A.t - v.wR < .4) s.vr = Math.min(s.vr || 9, 5); else if ((f.st === 'swing' || f.st === 'rec') && A.t - v.wR < .6) s.vr = Math.min(s.vr || 99, 15); return; }
  if (f.st === 'swing') { const U = clamp(f.t / AR.SWING, 0, 1); if (v.wsw !== v.swing) { if (U > .55) return; v.wsw = v.swing; v.wx0 = v.x; v.wu = U < .25 ? 0 : U; } const hv = f.heavy && z === 'chest' ? 1 : 0, p = PIC[z][hv], u = (U - v.wu) / (1 - v.wu), i = Math.min(5, Math.floor(f.t * 60 + .02)); if (CUTP[z]) { still(s); s.p = CUTP[z][hv][i]; } go(s, v, lerp(v.wx0, goal(w, z, p), u * u * (3 - 2 * u)), 399); v.gf = 0; v.wX = v.x; return; }
  if (f.b && f.b.feint > 0) { if (v.wX !== undefined) go(s, v, v.wX, 9); return; }      // 虛晃：腳不動
  const e = etaOf(f); v.wX = clamp(goal(w, z, PIC[z][0]) + .06, root - 0.22, root + 0.62); go(s, v, v.wX, isFinite(e) && e < 0.35 ? 11 : 7);
}
// 頂住的時候：對手整個人跟著盾走，刀尖一直停在盾後面同一處
function follow(A, V) {
  const v = V.f[1], w = V.f[0], g = V.wd; if (v.wr !== null && v.wr !== undefined) { for (const k in v.E) v.E[k] = v.V[k] = v.D[k] = 0; v.E.rot = v.wr * D; } else if (v.wl) v.E.rot = 0; v.wl = v.wr !== null && v.wr !== undefined;
  if (!g || !g.hold || !w.sr || !sword(A)) return; g.hold = 0; for (const k in v.E) v.E[k] = v.V[k] = v.D[k] = 0; const J = w.sr.J, t = sp(J, ...INSIDE[g.z]), X = wx(w, t[0]) + tipX(g.p), lim = g.late && g.n1 < 5 ? .14 : .30, d = clamp(X - v.x, -lim, lim); if (g.k !== 'break') { v.x += d; g.X = v.x; v.VX.x = 0; v.fb.x = v.x - v.q.bf; v.ff.x = v.x - v.q.ff; } v.hop = 0;
  const c = hitAt(w, J, v), l = g.at; g.at = c; for (const p of [V.ring, ...G.particles]) if (p && (p === V.ring || p.k === 'spark')) { if (l) { p.x += c[0] - l[0]; p.y += c[1] - l[1]; } else if (H(p.x - c[0], p.y - c[1]) < .8) { const k = p === V.ring ? 0 : 1; p.x = c[0] + .02 * k; p.y = c[1]; if (k) p.vx = .6 + Math.abs(p.vx); } } v.rib = [];
}
function hitAt(w, J, v) { const t = Foot.pt(v, 'tip'), g = Foot.pt(v, 'grip'), e = wx(w, sp(J, 42, 0)[0]), u = clamp((e - t[0]) / (g[0] - t[0] || 1), 0, .9); return [lerp(t[0], g[0], u), lerp(t[1], g[1], u)]; }      // 刀和盾邊相交的地方
// ---------- 黑砧（js/anvil.js、js/guard.js 來問）：站哪裡、錘頭停在哪 ----------
// 錘頭朝我方那一面停在盾的另一邊（畫在盾後面）；柄尾戳就用柄尾。盾被壓回來時錘跟著走（AnvilHold.nudge），手腳長度照骨架算
const HAT = { head: [40, 16], chest: [20, -2], leg: [16, 20], jab: [22, 0] }, face = (J, jab) => { const u = [J.butt[0] - J.H[0], J.butt[1] - J.H[1]], l = H(...u) || 1; if (jab) return [J.butt[0], J.butt[1]]; let n = [-u[1] / l, u[0] / l]; if (n[0] < 0) n = [-n[0], -n[1]]; return [J.H[0] + n[0] * 30, J.H[1] + n[1] * 30]; };
const hz = A => ZN3.find(z => at3(A.f[1], z) && zone(A) === z) || null, isA = () => !!G.A && !G.A.beast && G.A.f[1].weapon === 'hammer' && use(G.A), heldA = g => g && g.h === 'anvil' && g.foe && g.fr && g.n1 < g.fr;
const anvil0 = Guard.anvil, foeAnvil0 = Guard.foeAnvil, JK = {}, aimX = (z, jab) => { const J = JK[z] = JK[z] || solve(HKEY.anvil[z]); return sp(J, ...HAT[jab ? 'jab' : z])[0]; };
Guard.anvil = () => isA() ? { zone: hz(G.A), g: G.V.wd && G.V.wd.h === 'anvil' ? G.V.wd : null } : anvil0();
Guard.foeAnvil = (s, v, f) => {
  if (!isA()) return foeAnvil0(s, v, f); const A = G.A, V = G.V, w = V.f[0], g = V.wd, root = ROOT + v.sway;
  if (g && g.h === 'anvil' && g.foe && g.fr) {
    const fine = g.ak === f.atkId + '.' + f.n && (g.k === 'parry' ? f.st === 'parried' : f.st === 'rec' || f.st === 'beat'); if (!fine) g.foe = 0; else {
      if (g.X === undefined) g.X = v.x; let n = tau(g); if ((A.f[0].st !== 'idle' || g.left) && n < g.fr && g.cut === undefined) g.cut = g.fr - n; if (g.cut) n += g.cut; g.n1 = n; v.backT = A.t; v.push = 0;
      if (n < g.fr) { go(s, v, g.X, 399); return; } const t = n - g.fr, P = g.k === 'parry'; if (g.home === undefined) { g.home = clamp(g.X + (P ? .36 : .18), root, root + .62); v.back = g.home - root; }
      if (t > (P ? 40 : 16)) { g.foe = 0; return; } go(s, v, lerp(g.X, g.home, P ? track([[0, 0], [3, .35], [9, 1.12], [18, 1.1], [34, 1], [60, 1]], t) : track(g.z === 'chest' ? [[0, 0], [1.5, .45], [5, 1], [40, 1]] : [[0, 0], [2, .3], [8, 1], [40, 1]], t)), 399); return;
    }
  }
  const z = hz(A); if (!z) { v.hX = undefined; v.hsw = 0; return; } const jab = f.st === 'swing' ? !!(v.kind && v.kind.jab) : z === 'chest' && f.n === 1, X1 = clamp(w.tx + (aimX(z, jab) - OX) / M + (face(AnvilHold.con[jab ? 'jab' : z], jab)[0] - OX) / M, root - .35, root + .75);
  if (f.st === 'swing') { if (v.hsw !== v.swing) { v.hsw = v.swing; v.hx0 = v.x; v.ht0 = f.t < .03 ? 0 : f.t; } const u = clamp((f.t - v.ht0) / Math.max(.02, .09 - v.ht0), 0, 1); go(s, v, v.x + clamp(lerp(v.hx0, X1, u * u * (3 - 2 * u)) - v.x, -.15, .15), 399); return; }
  if (f.b && f.b.feint > 0) { if (v.hX !== undefined) go(s, v, v.hX, 9); return; }      // 虛晃：腳不動
  const e = etaOf(f); v.hX = lerp(root, X1, .8); if (f.st !== 'beat' || e < .4) go(s, v, v.hX, isFinite(e) && e < .35 ? 11 : 6);
};
function burst(V, g, Q, jab) {      // 火花從盾和兵器碰到的地方散開，之後跟著接觸點走
  const l = g.at; g.at = Q; for (const p of [V.ring, ...G.particles]) if (p && (p === V.ring || p.k === 'spark')) { if (l) { p.x += Q[0] - l[0]; p.y += Q[1] - l[1]; } else if (H(p.x - Q[0], p.y - Q[1]) < .9) { const k = p === V.ring ? 0 : 1; p.x = Q[0] + .02 * k; p.y = Q[1]; if (k) { p.vx = .6 + Math.abs(p.vx); if (jab) { p.x -= .03; p.y += .15; p.vx *= -.25; p.vy = .8 + Math.abs(p.vy) * .6; } } } }
}
function anvil(A, V, dt) {      // js/guard.js 的 poseAnvil：錘頭跟著盾走，再把腳踩住。回 true＝這裡處理了
  if (!isA()) return false; const v = V.f[1], w = V.f[0], g = V.wd, f = A.f[1], r = v.rg, held = heldA(g), z = held ? g.z : f.st === 'swing' && f.t > .05 ? hz(A) : null;
  if (!z || !on(w)) {
    r.nd = null; const o = r.of; if (o && g && g.ak === o.ak && g.k !== 'parry' && g.foe && A.t - o.t < .2) { const k = 1 - smooth(.02, .2, A.t - o.t); AnvilHold.nudge(v, (o.x - 28) * k, o.y * k, 0); } else r.of = null;      // 打身放手：對準盾的那一點偏移慢慢收掉，錘頭才不會一格跳進盾後面
  } else {
    const jab = !!(v.kind && v.kind.jab), t = sp(w.sr.J, ...HAT[jab ? 'jab' : z]), Q = [wx(w, t[0]), (OY - t[1]) / M], P = face(r.J, jab), k = held ? 1 : smooth(.05, .098, f.t); let dx = OX + (v.x - Q[0]) * M - P[0], dy = t[1] - P[1];
    if (held && Math.abs(dx) > 38) { const e = clamp(dx - Math.sign(dx) * 38, -26, 26); v.x -= e / M; g.X -= e / M; v.VX.x = 0; dx -= e; } dx = clamp(dx, -52, 52); dy = clamp(dy, -78, 78); AnvilHold.nudge(v, dx * k, dy * k, dt); r.of = held && z === 'chest' && !jab ? { x: dx, y: dy, t: A.t, ak: g.ak } : null;
    if (held) { const q = face(r.J, jab); g.miss = H(OX + (v.x - Q[0]) * M - q[0], t[1] - q[1]); const e = sp(w.sr.J, 34, HAT[z][1] - (z === 'head' ? 8 : 0)); burst(V, g, [wx(w, e[0]), (OY - e[1]) / M], jab); v.rib = []; }
  }
  AnvilHold.plant(v, dt, !!held); return true;
}
// ---------- 龍（js/beast/play.js、room.js 來問）：咬＝盾的下角伸進嘴裡；揮爪＝爪尖停在盾面上 ----------
const DAT = { head: [26, 66], chest: [2, 6] }, isB = () => !!G.A && !!G.A.beast && use(G.A), DK = {}, D0 = { ...Guard.Drake }, wq = (v, t) => [wx(v, t[0]), (OY - t[1]) / M];
Object.assign(Guard.Drake, {
  ok: t => isB() ? t !== 'leg' && zone(G.A) === t : D0.ok(t),
  soon() { const f = isB() && G.A.f[0], o = G.A && G.A.f[1]; return !!f && f.st === 'idle' && f.guard !== null && f.guardT + AR.RAISE <= G.A.t + o.dur - o.t - .008; },      // 這一下碰到之前盾會舉好：嘴和爪一開始就對準盾，不會先伸過頭再彈回來
  to(t) { if (!isB()) return D0.to(t); const w = G.V.f[0], J = DK[t] = DK[t] || solve(HKEY.beast[t]), q = sp(J, ...DAT[t]); return [w.tx + (q[0] - OX) / M, (OY - q[1]) / M]; },
  held() { if (!isB()) return D0.held(); const g = G.V.wd; if (!g || g.h !== 'beast' || !g.fr || !g.foe || !on(G.V.f[0])) return null; const s = G.A.f[1].st, n = g.n1 = tau(g) + (g.cut || 0); if (s !== 'rec' && s !== 'parried') { g.foe = 0; return null; } if ((G.A.f[0].st !== 'idle' || g.left) && n < g.fr && !g.cut) { g.cut = g.fr - n; g.n1 = g.fr; } return g.n1 < g.fr ? g : null; },
  mark(q) { if (!isB()) return D0.mark(q); const g = G.V.wd, w = G.V.f[0]; if (g) burst(G.V, g, g.z === 'chest' && on(w) ? wq(w, sp(w.sr.J, 32, 0)) : q); },      // 爪尖藏在盾後面：火花畫在盾邊
  now(t) { if (!isB()) return D0.now(t); const w = G.V.f[0]; return on(w) ? wq(w, sp(w.sr.J, ...DAT[t])) : this.to(t); },
});
const biting = () => { const d = isB() && G.V.f[1].dv, f = d && G.A.f[1]; return !!d && d.mv === 'bite' && on(G.V.f[0]) && (f.st === 'swing' && !!d.haft && f.dur - f.t < .05 || !!d.held || !!d.gof); };      // 上顎要再畫一次、蓋在盾前面：盾才像被上下顎夾住
const rim = (v, fn) => Hammer.edgeOf(v.sr.J, v, fn);      // 身體外框，龍讓位用（盾不算）
// ---------- 接進遊戲 ----------
const upd = Foot.update, after0 = Chop.after, pt0 = Foot.pt, touch0 = Foot.touch, draw0 = Foot.draw, gdraw = Guard.draw;
Foot.update = (A, V, i, dt, rdt = dt, hold = false) => {
  const g = V.wd; if (!i && g) { if (g.new) g.new = 0; else g.u += hold ? g.k === 'block' ? Math.max(0, Math.min(rdt, (g.late ? 4.2 : 1.6) / 60 / g.s1 - g.u)) : rdt * (g.k === 'parry' ? 0.22 : 0.10) : Math.max(dt, g.k === 'parry' ? rdt * 0.6 : 0); }
  const f = A.f[i]; if (i || !use(A)) { upd(A, V, i, dt, rdt, hold); if (i) { if (use(A)) { if (sword(A)) follow(A, V); } } else step(A, V, dt, rdt); return; }
  const gd = f.guard, ph = f.parryH, z = zone(A); V.f[0].wz = z; V.f[0].g0 = gd; if (A.beast && !V.f[0].sr && gd === 'leg') { upd(A, V, i, dt, rdt, hold); V.f[0].wp = V.f[0].p; return; } const sw = V.f[0].swayT; if (gd) V.f[0].swayT = Infinity; f.guard = null; f.parryH = null; try { upd(A, V, i, dt, rdt, hold); } finally { f.guard = gd; f.parryH = ph; if (gd) V.f[0].swayT = sw; }      /* 舉著盾時不會挪腳：那裡用到亂數，多用一次整場就不同 */ step(A, V, hold && V.wd && !V.wd.left ? rdt * .05 : dt, rdt); V.f[0].wp = V.f[0].p;
};
Chop.after = (s, v, f, el) => { after0(s, v, f, el); if (v.i) foe(s, v, f); else if (use(G.A) && v.sr && v.sr.id !== 'out' && f.st === 'idle') { const z = v.wz || G.V.wd && !G.V.wd.left && G.V.wd.z; if (z) { const g = G.V.wd, q = g && g.h && !g.left && HV[g.h].back[g.k]; s.l = -LB[z] - (q ? track(q, tau(g)) : 0); s.vr = q ? 16 : 10; } } };
// 畫人、問位置的時候才換成人偶
const mx = x => (x - OX) / M, my = y => (OY - y) / M, pq = q => [mx(q[0]), my(q[1])], J0 = () => G.V.f[0].sr.J, local = (o, x, y, d) => pq([o[0] + rot(x, y, -d)[0], o[1] + rot(x, y, -d)[1]]);
const POSE = { whole: 1, get hip() { return pq(J0().W); }, get head() { const J = J0(); return local(J.neck, 2, -44, J.v[at.ha]); }, get chest() { const J = J0(); return local(J.t, 12, -62, J.v[at.ta]); }, get at() { const J = J0(), h = pq(J.W), c = local(J.t, 2, -40, J.v[at.ta]); return [c[0] - h[0], c[1] - h[1], .7]; }, get sh() { return pq(J0().sR); }, get grip() { return pq(J0().gR); }, get hand() { return pq(J0().gR); }, get tip() { const J = J0(), d = rot(222, 0, J.v[SG]); return pq([J.gR[0] + d[0], J.gR[1] + d[1]]); }, get shield() { const J = J0(); return pq(sp(J, -12, 4)); }, get ang() { return J0().v[at.ha] * D; }, get bf() { return mx(J0().aR[0]) - .04; }, get ff() { return mx(J0().aL[0]) + .10; }, src: [0, 0, 1, 1], box: [-.6, 2.3, 1.5, 2.3], crown: () => { const J = J0(), p = local(J.neck, -4, -104, J.v[at.ha]), h = pq(J.W); return [p[0] - h[0], p[1] - h[1]]; } };
const ZERO = { hx: 0, hy: 0, ex: 0, ey: 0, k: 0, rot: 0 }, on = v => !v.i && !!v.sr && v.sr.J;
function as(v, fn) { const r = v.sr, o = [v.p, v.q, v.D, v.E, v.hop, v.sq, v.L0, v.mr]; if (r.vx !== v.x && r.ft) { v.mr = r; Hammer.pose(v); } v.p = '+ward'; v.q = POSE; v.D = ZERO; v.E = ZERO; v.hop = 0; v.sq = 1; v.L0 = null; v.mr = null; try { return fn(); } finally { [v.p, v.q, v.D, v.E, v.hop, v.sq, v.L0, v.mr] = o; } }
Foot.pt = (v, n) => on(v) ? as(v, () => pt0(v, n)) : pt0(v, n); Foot.touch = (A, V, i, g, t) => { if (i !== 1 || !on(V.f[0])) return touch0(A, V, i, g, t); if (g) { const w = V.f[0], z = V.wd && !V.wd.left ? V.wd.z : w.wz || t, J = w.sr.J, y = { head: 1.93, chest: 1.45, leg: .76 }[z]; return { x: wx(w, sp(J, 30, 0)[0]), y: lerp(y, my(sp(J, 30, 0)[1]), .4) }; } return as(V.f[0], () => touch0(A, V, i, g, t)); };
Foot.draw = (x, A, v, toS) => on(v) ? as(v, () => draw0(x, A, v, toS)) : draw0(x, A, v, toS);
Guard.draw = (x, A, V, front, toS) => { if (use(A) && A.f[0].st !== 'down' && V.f[1].p && (on(V.f[0]) || V.wd && V.wd.foe && V.wd.n1 < 30) && !A.beast) { Foot.draw(x, A, V.f[1], toS); Foot.draw(x, A, V.f[0], toS); return true; } return gdraw(x, A, V, front, toS); };      // 對手（連刀）畫在盾後面
// 和 js/hammer.js 的 show 一樣：對齊螢幕的點，先畫兩倍大再縮一半
let cs = null, gs = null;
function show(x, v) {
  const r = v.sr; if (!r || !r.J) return false; const t = x.getTransform(), J = r.J, K1 = t.a / M, n = K1 < 1.1 ? 2 : 1, ox = t.e - OX * K1, oy = t.f - OY * K1, b = Hammer.bound(J), e = (q, d) => { b[0] = Math.min(b[0], q[0] - d); b[1] = Math.min(b[1], q[1] - d); b[2] = Math.max(b[2], q[0] + d); b[3] = Math.max(b[3], q[1] + d); }; e(J.gL, 130); e(J.gR, 230); const x0 = Math.floor(b[0] * K1 + ox), y0 = Math.floor(b[1] * K1 + oy), w = Math.ceil(b[2] * K1 + ox) - x0, h = Math.ceil(b[3] * K1 + oy) - y0;
  if (!cs) { cs = document.createElement('canvas'); gs = cs.getContext('2d'); } if (cs.width < w * n || cs.height < h * n) { cs.width = Math.max(cs.width, w * n + 80); cs.height = Math.max(cs.height, h * n + 80); }
  gs.setTransform(1, 0, 0, 1, 0, 0); gs.clearRect(0, 0, w * n + 2, h * n + 2); gs.setTransform(K1 * n, 0, 0, K1 * n, (ox - x0) * n, (oy - y0) * n); gs.imageSmoothingQuality = 'high'; paint(gs, J); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = n > 1; x.imageSmoothingQuality = 'medium'; x.drawImage(cs, 0, 0, w * n, h * n, x0, y0, w, h); x.restore(); return true;
}
return { OFF, anvil, edge: rim, biting, back: () => isB() && on(G.V.f[0]), HAT, DAT, HKEY, HB, face, keyOf, play: hitPlay, fit, make, paint, load, show, on, use, zone, tau, B, KEY, TURN, ROWS, PUSH, FIT, N, SD, SR, SG, get ok() { return ok; }, T, IMG, view, spin, sp, INSIDE };
})();
if (typeof window !== 'undefined') window.Ward = Ward;
