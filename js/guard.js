'use strict';
// ---------- 玩家拿戰錘、對手拿劍砍頭：舉錘架式 B、擋住頂開、彈反（m7.4-c24；擋身、擋腿 m7.4-c26；?guard=old 看舊的） ----------
// 樣張是 trial/hammer/tools/block.mjs（m7.3-c22）。玩家：柄尾靠胸前、錘頭在前上，刀落在錘頭下面的柄上。對手：揮砍全用整張原圖；刀壓在柄上時換成人偶（身體、上臂、「前臂＋拳頭＋整把劍」一整塊），只轉肩和肘，手腕永遠和原圖一樣，刀上的接觸點固定。
// 只管畫面。時間從規則發生的那一刻起算，體力、判定、破綻都不改；不用 Math.random，固定種子的比賽結果不變。
// 對手拿錘（黑砧）、打龍（m7.4-c28）：玩家用同一套架式，見下面「重的對手」。龍噴火維持單膝跪；玩家拿劍完全不走這裡。
const Guard = (() => {
const OFF = typeof Hammer === 'undefined' || Hammer.OFF || /[?&]guard=old/.test(location.search), D = Math.PI / 180, M = 235.6, OX = 260, OY = 620, H = Math.hypot, ROOT = 0.80;
const { K, at } = OFF ? {} : Hammer, REL = 16, OFFS = 7, AT = 49, LIFT = 6, DIST = 1.80, BACK = 0.10;      // REL：刀壓著幾格（樣張的格數，60 格一秒）；OFFS：劍的中線離柄的中線（像素）；AT：接觸點離錘頭；LIFT：碰到時上臂比 +hit 抬高幾度；DIST：碰到時兩人離多遠（公尺）；BACK：舉錘時自己先退半步，讓出揮刀的距離
if (!OFF) for (const [n, W, ta, ha, R, th, d, eR, eL] of [
  ['gB', [278, 356], 0, -2, [66, 50], 62, [228, 131], [-4, 74], [56, 4]], ['gO', [284, 360], 5, 0, [22, 126], 33, [261, 103], [-32, 82], [22, 76]],
  ['gPress', [252, 388], -12, -7, [57, 60], 62, [228, 131], [-16, 82], [36, 48]], ['gBear', [262, 374], -5, -4, [60, 55], 62, [228, 131], [-11, 79], [46, 28]],
  ['gRest', [282, 356], 2, -1, [68, 56], 59, [228, 131], [-2, 76], [60, 8]],
  ['gSweep', [286, 366], 6, 1, [86, 64], 42, [228, 131], [10, 84], [64, 40]], ['gPast', [288, 372], 9, 3, [80, 80], 22, [228, 144], [4, 88], [46, 58]],
]) Hammer.key3(n, W, ta, ha, R, th, d, { eR, eL });

// ---------- 普通擋：硬吃一記（m7.4-c24、c26）。力量一段一段傳：柄被打回來 → 停一下 → 肩、胸、頭往後，膝蓋沉、後腳退半步 → 撐住發抖 → 腿、身體、手依序頂開 ----------
// 每個姿勢：[第幾格, 腰, 上身, 頭, 後手離肩, 錘的角度, 後肘, 前肘, 後退幾成]。頭的角度故意晚 1～2 格。前手離肩太遠或太近都會讓前臂變短，改 R、th、ta 時要一起看
const HURT = [
  [1.6, [272, 363], -8, 0, [58, 58], 67, [-14, 83], [46, 26], 0], [4.2, [266, 376], -15, -5, [58, 54], 67, [-17, 82], [48, 28], .45], [6.6, [259, 390], -18, -17, [57, 55], 67, [-18, 81], [48, 30], .9], [8.8, [256, 398], -13, -19, [58, 64], 68, [-16, 82], [44, 34], 1],
  [10.6, [262, 397], -3, -5, [61, 69], 67, [-14, 83], [48, 24], 1], [12.4, [268, 392], 3, 5, [64, 69], 67, [-11, 82], [50, 15], 1], [14.2, [279, 374], 6, 5, [68, 66], 66, [-9, 82], [52, 7], .95], [16.2, [290, 359], 5, 1, [69, 54], 63, [-4, 78], [58, 0], .85], [19, [296, 355], 8, 0, [87, 39], 54, [12, 78], [68, 0], .7], [22, [295, 355], 7, 0, [86, 40], 54, [12, 78], [67, 0], .45],
];
const PW = { back: 0.16, foot: 20, hold: 0.067, shake: 4.4, sp: 9, dust: 8 }, BODY = { light: [1.2, 0.8, 1.3], medium: [1, 1, 1], heavy: [0.75, 1.2, 0.6] };      // BODY：[往後、往下、退步] 各幾倍：輕甲退得多，重甲沉得多
if (!OFF) for (const [n, W, ta, ha, R, th, eR, eL] of HURT) Hammer.key3('gh' + n, W, ta, ha, R, th, [228, 131], { eR, eL });
function brunt(g) { if (!g.h) return brunt0(g); return brunt0(g).map(([n, v]) => { const big = g.h === 'beast', o = toB(typeof v === 'string' ? K[v] : v, big ? 'gBt' : 'gBa'); if (big && n < 15) { const k = clamp(0.72 / g.w, 0.3, 0.7), u = n < 13 ? k : (k + 1) / 2; for (let i = 0; i < o.length; i++) if (i !== at.aLx && i !== at.aRx) o[i] = lerp(K.gBt[i], o[i], u); } return [n, o]; }); }      // 擋龍咬：頂住的時候柄不能退太多，不然龍頭構不到；推開以後才退一大步
function brunt0(g) {      // 這一次擋住的整串姿勢：照盔甲、對手出手輕重、自己還剩多少體力加減
  const [bx, by, bb] = BODY[g.armor] || BODY.medium, w = g.w, back = PW.back * bb * w * (g.h ? HV[g.h].bk : 1), b8 = q => g.h !== 'beast' ? q[8] : q[0] < 13 ? q[8] * 0.45 : Math.max(q[8], 0.9), L = HURT.filter(q => !g.late || q[0] > 3).map(q => { const v = K['gh' + q[0]].slice(), b = K.gB, n = q[0]; v[at.Wx] = b[at.Wx] + (v[at.Wx] - b[at.Wx]) * (v[at.Wx] < b[at.Wx] ? bx * w : 1); v[at.Wy] = b[at.Wy] + (v[at.Wy] - b[at.Wy]) * (v[at.Wy] > b[at.Wy] ? by * w : 1); if (v[at.ta] < 0) v[at.ta] *= w; v[at.aRx] -= PW.foot * (n > 3 && n < 20 ? 1 : 0) * bb; v[at.aLx] += back * b8(q) * M; return [n, v]; });
  const sh = (n, k) => { const i = L.findIndex(q => q[0] > n), a = L[i - 1], b = L[i], u = (n - a[0]) / (b[0] - a[0]), v = a[1].map((q, j) => lerp(q, b[1][j], u)); v[at.RX] += 2.2 * k; v[at.RY] -= 1.6 * k; v[at.th] -= 1.0 * k; v[at.Wx] += 1.2 * k; return [n, v]; };      // 撐住時兩手發抖：三下，越來越小
  if (!calmA()) L.push(sh(9.7, 1), sh(11.2, -0.8), sh(12.9, 0.5)); L.sort((a, b) => a[0] - b[0]); g.back = [[0, 0], ...HURT.map(q => [q[0], b8(q) * back]), [38, 0], [60, 0]]; return [...L, [32, K.gRest]];
}

// ---------- 對手的人偶：從遊戲原本的砍頭圖裁，每個對手的顏色各裁一次 ----------
const S = [197, 145], E = [286, 150], E3 = [281, 243.5], FA3 = 24;      // 肩、肘在 +hit 圖上的位置；+s3 那一塊的肘；前臂在 +s3 圖上的角度
const UP = [[174, 158], [177, 138], [188, 122], [203, 114], [224, 112], [240, 121], [252, 127], [264, 132], [271, 126], [288, 124], [300, 131], [302, 146], [301, 160], [308, 172], [297, 178], [276, 179], [258, 172], [236, 168], [216, 168], [207, 171], [194, 168], [184, 163]];
const FORE = [[283, 230], [292, 219], [304, 214], [310, 203], [317, 194], [334, 196], [345, 186], [356, 178], [362, 177], [350, 167], [348, 157], [358, 153], [367, 158], [374, 166], [424, 90], [483, 20], [500, 14], [500, 36], [457, 112], [396, 184], [411, 189], [414, 198], [406, 206], [393, 200], [395, 209], [389, 222], [376, 230], [352, 232], [350, 241], [345, 251], [336, 254], [325, 250], [320, 248], [308, 261], [300, 264], [290, 258], [282, 246]];
const REST = [[177, 152], [190, 136], [206, 126], [226, 118], [262, 116], [298, 116], [308, 150], [310, 186], [270, 190], [196, 190], [176, 174]], SHO = [[0, 0], [439, 0], [439, 330], [225, 330], [215, 385], [205, 408], [180, 412], [0, 412]];
let P = null;
const poly = (x, L) => { x.beginPath(); L.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); }, table = () => Foot.table(Foot.skin(1, 'sword'));
function cut(q, L) { const [sx, sy, w, h] = q.src, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); if (L) { poly(x, L); x.clip(); } x.drawImage(q.img, sx, sy, w, h, 0, 0, w, h); return c; }
function make() {
  const T = table(), h = T['+hit'], g = T['+s3'], b = T['+s2'].box, B = h.box, f = p => [(p[0] - g.box[0]) * M, (g.box[1] - p[1]) * M], er = (y, L, w) => { y.globalCompositeOperation = 'destination-out'; poly(y, L); y.fill(); if (w) { y.lineWidth = w; y.lineJoin = 'round'; y.stroke(); } };
  // 身體：+hit 拿掉手臂，露出來的洞用 +s2 的身體補（兩張的身體是同一個姿勢）
  const body = cut(h), y = body.getContext('2d'), b2 = cut(T['+s2']), dx = (B[0] - b[0]) * M, dy = (b[1] - B[1]) * M; er(y, UP.slice(8, 20), 9); er(y, UP); er(y, [[296, 122], [310, 112], [604, 0], [604, 168], [420, 168], [340, 171], [306, 173], [296, 160]]); er(y, [[294, 166], [309, 166], [308, 177], [303, 184], [293, 184]]); er(b2.getContext('2d'), SHO);
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = body.width; c.height = body.height; x.save(); poly(x, REST); x.clip(); x.fillStyle = '#25211f'; x.fillRect(166, 110, 84, 66); x.fillRect(240, 110, 44, 28); x.drawImage(b2, 4.4 - dx, 3.5 - dy); x.restore(); x.drawImage(body, 0, 0); x.globalCompositeOperation = 'destination-over'; x.fillStyle = foeCloth(); x.fillRect(174, 146, 7, 14);
  P = { key: h.img, B, q: h, body: c, up: cut(h, UP), fore: cut(g, FORE), g: f(g.grip), t: f(g.tip), sw: Math.atan2(g.tip[1] - g.grip[1], g.tip[0] - g.grip[0]) / D };
  const q = T['+fling'], z = reach(0, 0, [-q.grip[0] * M, OY - q.grip[1] * M], 0); P.fling = [z.u, z.a];      // 和原圖 +fling 的手在同一個位置
}
const foeCloth = () => Foot.skin(1, 'sword').endsWith('white') ? '#cfc6ae' : '#2b5f45';
const NEED = ['+hit', '+s3', '+s2', '+fling', '+low', '+g1', '+g2', '+r3'];
const NEEDL = 'ja jb jc jd je jf jh jp jr kc kd ke kf kh kv1 kv2 kv3 kv4 kv5 kv6 kvb kvc hd he rs f6 bo hurtA hurtB hurtE w4 pa pb pc qa ha'.split(' ').map(n => '+' + n);
const lowOk = () => { if (G.A && kindOf(G.A) !== 'sword') return true; const T = table(); return NEEDL.every(n => T[n] && T[n].img); };      // 擋身、擋腿用的原圖都載好了沒（分批載入，開場頭一兩秒可能還沒到）；沒好就照舊畫法
const pushOk = () => { const T = table(); return ['+u0', '+u1', '+u2', '+u3', '+u4', '+u5', '+u6', '+u7', '+qb'].every(n => T[n] && T[n].img); };      // 「剛被推開」的八張（m7.4-c27）；沒載好就用 c26 的接法
const FREE = { block: 11, parry: 9 }, rel = g => g.fr || REL;      // 刀第幾格離開柄：只是畫面，柄還會跟著往前推完
function ready() { const T = table(); if (!Chop.foe || !NEED.every(n => T[n] && T[n].img)) return false; if (!P || P.key !== T['+hit'].img) make(); return true; }
// 兩節手臂：u＝上臂比 +hit 多轉幾度，a＝前臂那一塊比原圖多轉幾度（往上為正）
const turn = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]; };
function ends(O, u, a) { const w = turn([E[0] - S[0], E[1] - S[1]], -u * D), e = [S[0] + w[0], S[1] + w[1]], f = p => { const v = turn([p[0] - E3[0], p[1] - E3[1]], -a * D); return [O - (e[0] + v[0]) - P.B[0] * M, OY - P.B[1] * M + e[1] + v[1]]; }; return { g: f(P.g), t: f(P.t), sw: P.sw + a, fa: FA3 + a }; }
// 剛碰到：人站在 O、上臂 u 度，前臂要轉幾度，劍才剛好壓在柄上的 Q；c＝碰到劍身的哪裡（0＝劍格、1＝劍尖）
function rest(O, u, Q, off) { let lo = -60, hi = 45; const k = a => { const e = ends(O, u, a), x = e.t[0] - e.g[0], y = e.t[1] - e.g[1], l = H(x, y); return [((Q[0] - e.g[0]) * y - (Q[1] - e.g[1]) * x) / l, ((Q[0] - e.g[0]) * x + (Q[1] - e.g[1]) * y) / l / l]; }; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (k(m)[0] < off) lo = m; else hi = m; } return { a: lo, c: k(lo)[1] }; }
// 壓著：腳不動，只轉肩和肘，劍身上同一點（w）一直在 Q
function reach(O, w, Q, off) {
  const p0 = [P.g[0] + (P.t[0] - P.g[0]) * w, P.g[1] + (P.t[1] - P.g[1]) * w], ang = (a, b) => Math.atan2(a[1] - b[1], b[0] - a[0]) / D, l1 = H(E[0] - S[0], E[1] - S[1]), l2 = H(p0[0] - E3[0], p0[1] - E3[1]), wrap = v => (v + 540) % 360 - 180; let sw = P.sw, z;
  for (let i = 0; i < 6; i++) { const X = [Q[0] + Math.sin(sw * D) * off, Q[1] - Math.cos(sw * D) * off], t = [O - P.B[0] * M - X[0], X[1] - OY + P.B[1] * M], d = Math.min(H(t[0] - S[0], t[1] - S[1]), l1 + l2 - .1), c = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)) / D; z = [-c, c].map(v => { const h = ang(S, t) + v, e = [S[0] + Math.cos(h * D) * l1, S[1] - Math.sin(h * D) * l1]; return { u: wrap(h - ang(S, E)), a: wrap(ang(e, t) - ang(E3, p0)), miss: H(t[0] - S[0], t[1] - S[1]) - l1 - l2 }; }).sort((a, b) => Math.abs(a.u) + Math.abs(a.a) - Math.abs(b.u) - Math.abs(b.a))[0]; sw = P.sw + z.a; }
  return z;
}
// 一串 [第幾格, 數字或陣列]，順順地接（單調，不衝過頭）
function track(L, t) {
  let i = 0; while (i < L.length - 2 && t >= L[i + 1][0]) i++; const v = (j, k) => Array.isArray(L[j][1]) ? L[j][1][k] : L[j][1], n = Array.isArray(L[0][1]) ? L[0][1].length : 0, h = L[i + 1][0] - L[i][0], u = clamp((t - L[i][0]) / h, 0, 1), u2 = u * u, u3 = u2 * u;
  const one = k => { const d = j => (v(j + 1, k) - v(j, k)) / (L[j + 1][0] - L[j][0]), m = j => { if (j <= 0 || j >= L.length - 1) return 0; const a = d(j - 1), b = d(j); return a * b <= 0 ? 0 : 2 * a * b / (a + b); }; return v(i, k) * (2 * u3 - 3 * u2 + 1) + h * m(i) * (u3 - 2 * u2 + u) + v(i + 1, k) * (3 * u2 - 2 * u3) + h * m(i + 1) * (u3 - u2); };
  return n ? Array.from({ length: n }, (_, k) => one(k)) : one(0);
}

// ---------- 重的對手（m7.4-c28）：黑砧（錘對錘）、龍（咬、揮爪） ----------
// 黑砧：他的柄打在我方錘頭下面那段柄上，錘頭停在柄的另一邊、我方身體外面。他整個人是 js/anvil-rig.js 的木偶，頂住的時候錘跟著我方的柄走（nudge），手腳長度照骨架算，不拉伸。
// 龍：咬＝嘴前端頂在柄上；揮爪＝爪根壓在柄上。龍的動作不改，只是對準的地方從盾換成柄（js/beast/play.js 的 aimAt），頂住幾格再彈開。
// at：我方的柄離錘頭多遠的地方被打到；a：他的柄離他的錘頭多遠；w：比擋劍重幾倍；dx：柄被壓回身前的量（柄不能退太多，不然他的錘頭會碰到身體）；push：彈反時自己退多少
const HV = { anvil: { w: 1.22, bk: 0.5, dx: 0.4, hold: 0.017, push: [0.26, 0.16] }, beast: { w: 1.5, bk: 1, dx: 0.4, hold: 0.025, push: [0.30, 0.24] } }, HAT = { head: { anvil: 46, beast: 84 }, chest: { anvil: 60, beast: 66 }, leg: { anvil: 80 } }, HFR = { block: 13, parry: 11 };
const kindOf = A => A.beast ? 'beast' : A.f[1].weapon === 'hammer' ? 'anvil' : 'sword', B0 = A => ({ beast: 'gBt', anvil: 'gBa', sword: 'gB' })[kindOf(A)];
if (!OFF) Hammer.key3('gBt', [274, 382], 3, 0, [88, 42], 66, [228, 131], { eR: [16, 82], eL: [52, 24] });      // 擋龍咬：蹲低、柄再往前送，嘴才頂得到柄、離臉遠一點
if (!OFF) Hammer.key3('gBa', [276, 364], 3, 0, [84, 48], 60, [228, 131], { eR: [12, 80], eL: [56, 12] });      // 擋黑砧打頭：柄往前送，他的錘頭才不會落在頭盔上
const toB = (v, n) => { const o = v.slice(); for (const k of ['Wx', 'Wy', 'ta', 'RX', 'RY', 'zR', 'rx', 'ry', 'rz', 'th', 'ex', 'ey']) o[at[k]] += K[n][at[k]] - K.gB[at[k]]; return o; };
const hspot = (J, z, h) => { const a = J.th * D, k = HAT[z][h]; return [J.H[0] - Math.cos(a) * k, J.H[1] + Math.sin(a) * k]; }, wq = (w, q) => [w.x + (q[0] - OX) / M, (OY - q[1]) / M];

// ---------- 什麼時候用 ----------
const use = (A, V) => !OFF && !!V.f[0].mr && (A.beast ? !!V.f[1].dv : A.f[1].weapon === 'sword' ? ready() : !!(V.f[1].rg && V.f[1].rg.J)), sword = A => !A.beast && A.f[1].weapon === 'sword', chop = o => attacking(o) && o.target === 'head' && !o.foul;
// 彈反是「放開」才算：放開後到刀碰到之前，錘還留在前面接刀；放得太早（接不到了）就照平常放下
const kept = (A, f) => { if (f.guard !== null || f.parryH !== 'high' || !chop(A.f[1])) return false; const left = parryWin(f) + 0.02 - (A.t - f.parryT), e = etaOf(A.f[1]); return left > 0 && !(isFinite(e) && e > left + 0.03); };
const up = (A, V) => { const f = A.f[0]; return f.st === 'idle' && (f.guard === 'high' || kept(A, f)) && use(A, V); };
// ev：{ k 擋住／彈反／被打開, u 從碰到開始過了多久（畫面的時間）, … }
const S1 = 1.08, tau = g => { const a = g.u * 60 * g.s1; return a < REL ? a : REL + (g.u - REL / 60 / g.s1) * 60 * g.s2; }, sec = (g, n) => n < REL ? n / 60 / g.s1 : REL / 60 / g.s1 + (n - REL) / 60 / g.s2;      // 樣張第幾格 ↔ 遊戲裡幾秒：收招短就走快一點，壓住那段少壓縮
const event0 = OFF ? null : arenaEvent;
if (!OFF) arenaEvent = e => {
  event0(e); const A = G.A, V = G.V, h = kindOf(A); if (A.beast && e.target === 'leg') return; const g = V.gd;
  if (e.k === 'hit' && e.i === 1 && g && g.k === 'parry' && g.foe && A.f[1].st === 'parried') { g.hurt = { u: g.u, w: e.target }; return; }
  if (e.i !== 0 || !['head', 'chest', 'leg'].includes(e.target) || !['block', 'parry', 'break'].includes(e.k) || !use(A, V) || e.target !== 'head' && !lowOk()) return; const f = A.f[1];
  V.gd = { k: e.k, n: V.gn = (V.gn || 0) + 1, u: 0, s1: e.k === 'block' ? S1 : 1, s2: e.k === 'block' ? clamp((45 - REL) / 60 / Math.max(0.16, f.dur + 0.06 - REL / 60 / S1), 1, 2) : 1, foe: 1, new: 1, armor: A.f[0].armor, w: ((e.heavy ? 1.12 : 1) + 0.18 * tiredOf(A.f[0])) * (HV[h] ? HV[h].w : 1) };
  if (HV[h]) Object.assign(V.gd, { h, fr: HFR[e.k] || 0, z0: e.target, ak: f.atkId + '.' + f.n, hvy: !!e.heavy });
  if (e.target !== 'head') { lowHit(e, A, V); return; }
  if (e.k === 'block') { const c = V.f[0].mr.cur; const b = K[B0(A)]; V.gd.late = Math.abs(c[at.th] - b[at.th]) > 10 || H(c[at.RX] - b[at.RX], c[at.RY] - b[at.RY]) > 14; jar(e, A, V); }      // late：刀到了錘還沒舉好，第一下要多用幾格，手臂才不會瞬間跳過去
  V.f[1].rib = []; if (e.k === 'parry') V.f[0].push = Math.max(V.f[0].push, V.f[0].back + (HV[h] ? HV[h].push[0] : 0.24));      // 彈開後自己退一步，讓刀從身前落下去
};
// 普通擋的輔助效果：停格、短短一震、火花、悶一點的聲音。都比彈反和被打中弱；不用 Math.random
const puff = (k, x, y, n, f) => { for (let i = 0; i < n; i++) G.particles.push({ k, x, y, t: 0, c: i % 3, ...f(i * 0.618 % 1, i * 0.382 % 1) }); };
function thump() {      // 悶、低的一聲，疊在原本的擋住聲上。不叫 SFX.blockHard：它的雜音會用掉一個 Math.random，固定種子的比賽就會走樣
  tone('sine', 120, 48, 0.24, 0.62); tone('triangle', 410, 300, 0.14, 0.12); if (!AC) return;
  const t = AC.currentTime, s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = 0.9; env(g, t, 0.005, 0.55, 0.15); s.connect(f); f.connect(g); g.connect(master); s.start(t, 0.2); s.stop(t + 0.2);
}
function lowHit(e, A, V) {      // 擋身、擋腿碰到的那一刻
  const g = V.gd, z = g.z = e.target, c = V.f[0].mr.cur, b = K[z === 'chest' ? 'gCm' : 'gDm']; g.late = Math.abs(c[at.th] - b[at.th]) > 10 || H(c[at.RX] - b[at.RX], c[at.RY] - b[at.RY]) > 14; lowPlay(g); V.f[1].rib = [];
  if (e.k === 'parry') { V.f[0].push = Math.max(V.f[0].push, V.f[0].back + (g.h ? HV[g.h].push[1] : 0.10)); return; } if (e.k !== 'block') return;
  V.hold = Math.max(V.hold, PW.hold + (V.gd.h ? HV[V.gd.h].hold : 0) + (e.heavy ? 0.017 : 0)); if (!calmA()) G.shake = Math.max(G.shake, LPW.shake + (e.heavy ? 1.4 : 0)); if (!e.heavy) { thump(); buzz(24); }
  const q = Foot.touch(A, V, 1, true, z); puff('spark', q.x, q.y, LPW.sp, (a, b) => ({ vx: -(1 + 4 * a), vy: -1 + 5 * b, life: 0.16 + 0.2 * b, size: 0.9 + 0.5 * a })); V.f[0].dusty = 1;
}
function jar(e, A, V) {
  const p = V.f[0]; V.hold = Math.max(V.hold, PW.hold + (V.gd.h ? HV[V.gd.h].hold : 0) + (e.heavy ? 0.017 : 0)); if (!calmA()) G.shake = Math.max(G.shake, PW.shake + (e.heavy ? 1.6 : 0)); if (!e.heavy) { thump(); buzz(28); }
  const q = Foot.touch(A, V, 1, true, 'head'); puff('spark', q.x, q.y, PW.sp, (a, b) => ({ vx: -(1 + 4.5 * a), vy: -1 + 5 * b, life: 0.16 + 0.2 * b, size: 0.9 + 0.5 * a })); p.dusty = 1;
}
// ---------- 玩家（js/hammer.js 的 which 來問） ----------
const MOVE = { parry: [[4, 'gBear'], [13, 'gSweep'], [17, 'gPast'], [27, 'k2'], [34, 'k3'], [44, 'kraise'], [52, 'kdeep'], [80, 'kraise'], [110, 'kdeep'], [140, 'kraise']] };
function idle(r, v, f) {      // 閒著的時候該擺什麼；沒事就回 null，照原本的
  const A = G.A, V = G.V, g = V.gd; if (!use(A, V)) return null; const lo = idleLow(r, v, f, A, V, g); if (lo) return lo;
  if (g && !g.z && g.k !== 'break' && !g.left) {
    const n = tau(g); if (n > (g.k === 'block' ? 32 : 140) || f.guard && f.guard !== 'high' && n > 3 || v.zlow && n > 3 || f.guard === 'high' && g.k === 'parry' && n > 22 || g.k === 'parry' && n > 24 && !(A.f[1].st === 'parried' && A.f[1].dur - A.f[1].t > 0.12)) g.left = 1; else return ['gd' + g.n, g.u, () => (g.k === 'block' ? brunt(g) : MOVE[g.k]).map(([a, k]) => [sec(g, a), k])];
  }
  if (up(A, V)) return ['idlegB', A.t, () => lift(r, A.t).map(e => [sword(A) ? e[0] : A.t + (e[0] - A.t) * (A.beast ? 1.4 : 1), e[1] === 'gB' ? B0(A) : e[1]])]; return null;
}
const high = c => c[at.dL] > c[at.dR] + 4 && c[at.th] > 100 && c[at.bk] < 0.5;      // 錘舉在肩後
function lift(r, T) {      // 從現在的樣子舉到架式 B
  const c = r.cur; if (mineL(r) && !high(c)) return (deepL(c) ? [[0.115, 'gE'], [0.25, 'gO'], [0.35, 'gB']] : c[at.th] < 25 ? [[0.13, 'gO'], [0.24, 'gB']] : [[0.09, 'gO'], [0.20, 'gB']]).map(e => [T + e[0], e[1]]); const L = r.was === 'idleguardL' && c[at.th] < -45 ? [[0.07, 'gmid'], [0.20, 'gB']] : c[at.bk] > 0.5 ? [[0.12, 'kb2'], [0.22, 'kb1'], [0.36, 'gB']] : high(c) ? [[0.07, 'k3'], [0.14, 'k2'], [0.21, 'k1'], [0.31, 'gB']] : c[at.dL] > c[at.dR] + 4 && c[at.dR] < 220 ? [[0.09, 'kr2'], [0.16, 'kr3'], [0.28, 'gB']] : c[at.dR] < 200 ? [[0.09, 'kr3'], [0.22, 'gB']] : /^gd/.test(r.was) ? [[0.12, 'gB']] : [[0.05, 'gO'], [0.125, 'gB']];
  return L.map(e => [T + e[0], e[1]]);
}
const mine = r => /^(gd|idlegB)/.test(r.was);
function drop(r, p, T) { const c = r.cur; if (p === 'guardL' && G.A.beast && (mine(r) || mineL(r))) return (high(c) ? [[0.09, 'k3'], [0.18, 'k2'], [0.27, 'k1'], [0.37, 'gmid'], [0.47, p]] : c[at.dR] < 200 ? [[0.10, 'k1'], [0.21, 'gmid'], [0.31, p]] : [[0.10, 'gO'], [0.20, 'gmid'], [0.30, p]]).map(e => [T + e[0], e[1]]); if (mineL(r) && p === 'step') return (high(c) ? [[0.09, 'k3'], [0.19, 'k2'], [0.29, 'k1'], [0.46, p]] : deepL(c) ? [[0.13, 'gE'], [0.27, p]] : [[0.24, p]]).map(e => [T + e[0], e[1]]); if (/^gd/.test(r.was) && p === 'guardL' && !high(c) && c[at.dR] > 200 && c[at.RY] < 76) return [[T + 0.07, 'gO'], [T + 0.16, 'gmid'], [T + 0.26, p]]; if (!mine(r) || p !== 'step') return null; return (high(c) ? [[0.09, 'k3'], [0.19, 'k2'], [0.29, 'k1'], [0.46, p]] : c[at.dR] < 200 ? [[0.10, 'k1'], [0.26, p]] : [[0.11, 'gO'], [0.24, p]]).map(e => [T + e[0], e[1]]); }
// 彈反後錘已經舉在肩後：直接打，不必先放下來再舉
function wound(r, z, n, E, foul, wind) {
  if (mineL(r) && !high(r.cur) && !foul && !n) {      // 從擋身、擋腿的架式（或彈反到一半）出手：左前臂要轉很多，給它夠的時間
    const c = r.cur, th = c[at.th], k = Math.min(1, E / 0.46), L = clamp(E - 0.05, 0.2, 0.46);
    if (z === 'head') return th > 50 ? null : [[0.15 * k, 'k1'], [0.22 * k, 'k2'], [0.29 * k, 'k3'], [0.37 * k, 'kraise'], [Math.max(0.40 * k, E - 0.085), 'kdeep'], [Math.max(0.43 * k, E), 'kgo']];
    if (/^lw/.test(r.was) && th > 35 && G.V.gd && G.V.gd.k === 'parry' && tau(G.V.gd) > 16) { const x = th >= 50 && c[at.dR] > c[at.dL], /* 後手還離錘頭比較遠：兩手要先交換，多留幾格 */ up = th < 74 || x, l = z === 'leg'; return [...(up ? [[L * (x ? 0.29 : 0.2), 'k2']] : []), [L * (x ? 0.42 : up ? 0.36 : 0.24), 'k3'], [L * 0.96, 'kl3'], [L * 1.12, l ? 'kbackL' : 'kback'], [Math.max(L * 1.12 + 0.02, E), l ? 'kgoL' : 'kgoB']]; }
    if (deepL(c)) return wind(E).filter(e => e[1] !== 'kb0'); if (/^lw/.test(r.was) && th < 60) return [[0.09 * k, 'kb0'], ...wind(E - 0.05).filter(e => e[1] !== 'kb0').map(e => [e[0] + 0.05, e[1]])];
  }
  if (mine(r) && !high(r.cur) && z !== 'head' && r.cur[at.dR] > 200 && r.cur[at.RY] < 76) { const q = clamp(E * 0.3, 0.075, 0.11); return [[q, 'gO'], ...wind(E - q).map(e => [e[0] + q, e[1]])]; }      // 架式 B 改打身、打腿：左手肘先放下來，再照原本的路
  if (/^gd/.test(r.was) && z === 'leg' && !foul && !n && r.cur[at.RY] >= 76) { return wind(E).map(e => e[1] === 'kb0' ? [Math.max(e[0], 0.08), e[1]] : e[1] === 'kb1' ? [Math.max(e[0], 0.12), e[1]] : e[1] === 'kb2' ? [Math.max(e[0], 0.14), e[1]] : e[1] === 'kl3' ? [Math.max(e[0], 0.175), e[1]] : e[1] === 'kbackL' ? [Math.max(e[0], 0.2), e[1]] : e); }
  if (!/^(gd|lw)/.test(r.was) || foul || n || r.cur[at.th] < 80 || r.cur[at.dL] < 180) return null; const L = Math.max(0.12, Math.min(E - 0.05, 0.4)); return z === 'head' ? [[L, 'kdeep'], [Math.max(L + 0.05, E), 'kgo']] : z === 'leg' ? [[L * 0.6, 'kl3'], [L, 'kbackL'], [Math.max(L + 0.05, E), 'kgoL']] : [[L * 0.6, 'kl3'], [L, 'kback'], [Math.max(L + 0.05, E), 'kgoB']]; }
const broken = r => mineL(r) && !high(r.cur) ? deepL(r.cur) ? [[0.10, 'gE'], [0.24, 'k1'], [0.33, 'kknock']] : [[0.055, 'gC'], [0.155, 'k1'], [0.25, 'kknock']] : mine(r) ? [[0.055, 'gPress'], [0.155, 'k1'], [0.25, 'kknock']] : null;      // 架擋被打開
const retreat = r => mineL(r) && !high(r.cur) ? deepL(r.cur) ? [[0.12, 'gE'], [0.23, 'low2']] : [[0.16, 'low2']] : null;
const flinch = (r, L) => { if (!mine(r) || high(r.cur) || r.cur[at.RY] > 76) return L; const a = Float64Array.from(L[0][1]), b = Float64Array.from(L[0][1]), put = (v, e, h) => { v[at.ex] = e[0]; v[at.ey] = e[1]; v[at.LX] = h[0]; v[at.LY] = h[1]; }; put(a, [52, 24], [100, -30]); put(b, [42, 52], [92, 88]); return [[0.075, a], [0.135, b], [L[1][0] + 0.08, L[1][1]], ...L.slice(2)]; };      // 舉著架式 B 挨打：前手放開後，手肘先往下

// ---------- 擋身、擋腿（m7.4-c26）：擋身＝錘頭朝上、柄往前送，刀落在錘頭下面；擋腿＝錘頭斜指地上，刀落在錘頭上面那段柄 ----------
// 樣張是 trial/hammer/tools/low.mjs（m7.4-c25）。對手永遠是整張原圖，不拆手臂、不轉劍：刀被撥開靠整個人以後腳跟為軸往後仰（rot），人跟著柄走，再換成劍已經揚起或被打回身後的原圖。柄畫在刀前面。
// Q：柄和刀碰到的地方（玩家自己的座標）；at：碰到的地方離錘頭；d：後手、前手離錘頭；c：碰在劍身哪裡（0＝護手、1＝劍尖）
const PIC = { chest: ['+jh', '+kh'], leg: ['+kv6', '+kv6'] }, LC = { chest: 0.80, leg: 0.78 }, GID = { chest: 'low', leg: 'leg' }, LB = { chest: 0.20, leg: 0.12 };      // LB：舉著時自己先退多少，讓出距離
const BASE = { chest: { tw: .8, at: 60, d: [178, 122], bR: 26, eL: [-4, 79], x: 412, aR: [138, 573], aL: [352, 567] }, leg: { tw: .5, at: 80, d: [255, 165], bR: 34, bL: 22, aL: [238, 567], aR: [140, 573], x: 420 } };
const BL = { chest: [[0.5649, 1.2984], [1.4482, 1.4701], -1.02], leg: [[0.7822, 1.0386], [1.6064, 0.6717], -0.473] };      // 原圖上護手、劍尖、後腳跟在哪
const bladeY = (z, rot) => { const [g, t, h] = BL[z], x = lerp(g[0], t[0], LC[z]) - h, y = lerp(g[1], t[1], LC[z]), a = -rot * D; return OY - (x * Math.sin(a) + y * Math.cos(a)) * M; };      // 人往後仰 rot 度（負的）時，刀上那一點多高
function grip(z, q) {      // 照「柄要在哪裡碰到刀」反推兩手、兩肘；手臂真長不變，多的補在前後深度
  const b = { ...BASE[z], ...q }, c = K.step.slice(), set = (n, x) => { c[at[n]] = x; }; for (const k of ['ta', 'ha', 'tw', 'th']) set(k, b[k]); set('Wx', b.W[0]); set('Wy', b.W[1]); set('dR', b.d[0]); set('dL', b.d[1]); if (b.aR) { set('aRx', b.aR[0]); set('aRy', b.aR[1]); } if (b.aL) { set('aLx', b.aL[0]); set('aLy', b.aL[1]); }
  const Q = [b.x, bladeY(z, b.rot || 0) + (b.dy || 0)], u = [Math.cos(b.th * D), -Math.sin(b.th * D)], G_ = i => [Q[0] - u[0] * (b.d[i] - b.at), Q[1] - u[1] * (b.d[i] - b.at)], gR = G_(0), gL = G_(1); set('RX', 60); set('RY', 50); const J = Hammer.solve(c);
  const mid = (S, g, w, a, e) => { const v = [g[0] - S[0], g[1] - S[1]], L = H(...v) || 1, k = a / (a + e), h = Math.sqrt(Math.max(0, a * a - (L * k) ** 2)), t = Math.min(Math.abs(w), h * .98) * Math.sign(w); let n = [-v[1] / L, v[0] / L]; if (n[1] < 0) n = [-n[0], -n[1]]; return [v[0] * k + n[0] * t, v[1] * k + n[1] * t]; };
  const R = [gR[0] - J.sR[0], gR[1] - J.sR[1]], UA = 92.1, FA = 90.3, eR = mid(J.sR, gR, b.bR, UA, FA), eL = b.bL !== undefined ? mid(J.sL, gL, b.bL, 80, 78) : b.eL, m = Math.sqrt(Math.max(0, UA * UA - eR[0] ** 2 - eR[1] ** 2)), w = Math.sqrt(Math.max(0, FA * FA - (R[0] - eR[0]) ** 2 - (R[1] - eR[1]) ** 2)), Z = m + w;
  set('RX', R[0]); set('RY', R[1]); set('zR', Z); set('rx', (eR[0] - R[0] / 2) / 80); set('ry', (eR[1] - R[1] / 2) / 80); set('rz', (m - Z / 2) / 80); set('ex', eL[0]); set('ey', eL[1]); set('LX', gL[0] - J.sL[0]); set('LY', gL[1] - J.sL[1]); return c;
}
// 每一列：[第幾格, 柄往前（正）或被推回來（負）, 對手往後仰幾度, 腰, 上身, 頭, 錘的角度, 後退幾成, 柄再抬高多少]
const PUSH = {
  chest: [[1.6, -12, 0, [256, 397], 0, 0, 60, 0], [4.2, -30, 0, [249, 402], -5, -4, 63, .5], [6.6, -40, 0, [244, 406], -8, -13, 64, .9], [8.8, -39, -.4, [245, 407], -5, -12, 63, 1], [10.6, -28, -1.4, [252, 405], 2, -3, 60, 1], [12.4, -13, -2.8, [261, 400], 7, 3, 56, 1], [14.2, 4, -4.4, [270, 392], 10, 4, 53, .95], [16.2, 17, -6, [277, 384], 10, 2, 51, .85], [19, 26, -7, [282, 378], 9, 0, 52, .7, -10], [22, 22, -6, [280, 379], 7, 0, 56, .45, -10]],
  leg: [[1.6, -7, 0, [236, 366], 12, 0, -66, 0], [4.2, -14, 0, [230, 374], 11, -7, -66, .4], [6.6, -18, 0, [224, 382], 12, -9, -65, .8], [8.8, -17, 0, [225, 386], 15, -8, -64, 1], [10.6, -15, -.8, [230, 384], 16, -6, -63, 1], [12.4, -3, -1.8, [239, 377], 15, -4, -61, 1], [14.2, 10, -3, [248, 369], 14, -1, -58, .95], [16.2, 22, -4, [255, 363], 13, 0, -54, .85], [19, 33, -4, [260, 359], 12, 1, -48, .7], [22, 28, -3, [257, 360], 12, 1, -50, .45]],
}, SWEEP = {
  chest: [[3, -4, 0, [255, 397], 0, 0, 59, 0], [8, 1, -2, [262, 395], 5, 1, 56, 0], [13, 18, -7, [276, 383], 9, 3, 53, 0], [16.5, 26, -11, [284, 373], 8, 0, 58, 0, -6]],
  leg: [[3, -4, 0, [237, 365], 13, 1, -66, 0], [8, 1, -1.5, [244, 366], 14, 0, -63, 0], [13, 22, -5, [256, 361], 14, 1, -56, 0], [16.5, 40, -8, [264, 356], 11, 1, -44, 0]],
}, UPS = { chest: [[20, 'gCs'], [30.5, 'k2'], [38, 'k3'], [47, 'kraise'], [53, 'kdeep'], [80, 'kraise'], [110, 'kdeep'], [140, 'kraise']], leg: [[22, 'gDs'], [29.5, 'k1'], [35.5, 'k2'], [41.5, 'k3'], [50, 'kraise'], [58, 'kdeep'], [80, 'kraise'], [110, 'kdeep'], [140, 'kraise']] };
const row = (z, [, dx, rot, W, ta, ha, th, , dy]) => grip(z, { W, ta, ha, th, rot, dy, x: BASE[z].x + dx, ...(z === 'leg' ? { aL: [238 + Math.min(0, dx) * .8, 567] } : {}) });
if (!OFF) {
  K.gC = grip('chest', { W: [259, 392], ta: 2, ha: 0, th: 62, x: 400, dy: 4 }); K.gCm = grip('chest', { W: [258, 395], ta: 3, ha: 0, th: 57 });
  K.gD = grip('leg', { W: [240, 361], ta: 13, ha: 4, th: -64, x: 408 }); K.gDm = grip('leg', { W: [238, 362], ta: 14, ha: 4, th: -66 });
  K.gCs = grip('chest', { W: [286, 362], ta: 6, ha: 0, th: 76, x: 428, dy: -78, at: 50 }); K.gDs = grip('leg', { W: [272, 356], ta: 7, ha: 0, th: -4, x: 505, dy: -122, at: 40 });
  K.gE = grip('leg', { W: [262, 360], ta: 7, ha: 2, th: -18, x: 440, dy: -44, at: 60, d: [262, 130], aL: [300, 567], aR: [145, 573] });      // 站姿 ↔ 擋腿中間
}
const lowPlay = g => {      // 擋住（或彈反）的整串姿勢
  const z = g.z, [bx, by, bb] = BODY[g.armor] || BODY.medium, b = K[z === 'chest' ? 'gCm' : 'gDm'], fix = q => { const s = q.slice(), i = z === 'chest' ? [258, 395] : [238, 362], x = q[3][0], y = q[3][1]; s[3] = [i[0] + (x - i[0]) * (x < i[0] ? bx * g.w : 1), i[1] + (y - i[1]) * (y > i[1] ? by * g.w : 1)]; if (q[1] < 0) s[1] = q[1] * (g.h ? HV[g.h].dx : Math.min(1.2, g.w)); if (g.h) s[2] = 0; return s; };
  if (g.k === 'parry') { g.rots = [[0, 0], ...SWEEP[z].map(q => [q[0], q[2]])]; return [...SWEEP[z].map(q => [q[0], row(z, g.h ? fix(q) : q)]), ...UPS[z]]; }
  const back = LPW.back * bb * g.w * (g.h ? HV[g.h].bk * 1.3 : 1), L = PUSH[z].filter(q => !g.late || q[0] > 3).map(fix).map(q => { const v = row(z, q), n = q[0]; v[at.aRx] -= PW.foot * (n > 3 && n < 20 ? 1 : 0) * bb; if (z === 'chest') v[at.aLx] += back * q[7] * M * .8; return [n, v]; });
  if (!calmA()) { const sh = (n, k) => { const i = L.findIndex(q => q[0] > n), a = L[i - 1], c = L[i]; if (!a) return null; const u = (n - a[0]) / (c[0] - a[0]), v = a[1].map((q, j) => lerp(q, c[1][j], u)); v[at.RX] += 1.7 * k; v[at.RY] -= 1.2 * k; v[at.th] -= .8 * k; return [n, v]; }; L.push(...[sh(9.7, 1), sh(11.4, -.7)].filter(Boolean)); L.sort((p, q) => p[0] - q[0]); }
  g.back = [[0, 0], ...PUSH[z].map(q => [q[0], q[7] * back]), [38, 0], [60, 0]]; g.rots = [[0, 0], ...PUSH[z].map(q => [q[0], q[2]]), [34, 0], [60, 0]]; return [...L, [32, z === 'chest' ? 'gC' : 'gD']];
}, LPW = { back: 0.10, shake: 3.4, sp: 7 };
const stab = (o, z) => attacking(o) && o.target === z && !o.foul, mineL = r => /^(lw|idlel[CD])/.test(r.was), deepL = c => c[at.th] < -20 && c[at.dR] > 200;
// 現在在擋哪裡（身／腿）；沒有就 null。V.gz 是規則真正的守勢（zones.js 更新自己時會把護腿先寫成護身）
function zone(A, V) {
  const f = A.f[0], q = V.gz; if (!q || f.st !== 'idle' || !use(A, V) || !lowOk()) return null; for (const z of A.beast ? ['chest'] : ['chest', 'leg']) { if (q.g === GID[z]) return z; if (q.g === null && q.p === GID[z] && stab(A.f[1], z)) { const left = parryWin(f) + 0.02 - (A.t - f.parryT), e = etaOf(A.f[1]); if (left > 0 && !(isFinite(e) && e > left + 0.03)) return z; } } return null;
}
function idleLow(r, v, f, A, V, g) {
  const z = zone(A, V);
  if (g && g.z && g.k !== 'break' && !g.left) {
    const n = tau(g), q = V.gz.g; if (n > (g.k === 'block' ? 32 : 140) || q && q !== GID[g.z] && n > 3 || q === GID[g.z] && g.k === 'parry' && n > 22 || g.k === 'parry' && n > 24 && !(A.f[1].st === 'parried' && A.f[1].dur - A.f[1].t > 0.12)) g.left = 1; else return ['lw' + g.n, g.u, () => lowPlay(g).map(([a, k]) => [sec(g, a), k])];
  }
  if (!z) return null; const o = A.f[1], C = z === 'chest', id = 'idlel' + (C ? 'C' : 'D'), e = o.st === 'swing' && stab(o, z) ? etaOf(o) : 9;
  if (e < 9 && (r.id === id && Math.abs(r.cur[at.th] - K[C ? 'gC' : 'gD'][at.th]) < 12 || r.id === id + 'm')) return [id + 'm', A.t, () => [[A.t + Math.max(0.02, e - 0.03), C ? 'gCm' : 'gDm']]];      // 刀來了：柄先迎上去
  return [id, A.t, () => (C ? toC : toD)(r, etaOf(o)).map(q => [A.t + q[0], q[1]])];
}
const knelt = r => r.was === 'idleguardL' && r.cur[at.th] < -45;
function toC(r, e) { const c = r.cur; return knelt(r) ? [[0.10, 'gmid'], [0.25, 'gC']] : c[at.bk] > 0.5 ? [[0.12, 'kb2'], [0.21, 'kb1'], [0.34, 'gC']] : high(c) ? [[0.07, 'k3'], [0.14, 'k2'], [0.27, 'gC']] : mineL(r) && deepL(c) ? [[0.13, 'gE'], [0.255, 'gC']] : c[at.dL] > c[at.dR] + 4 && c[at.dR] < 220 ? [[0.10, 'kr2'], [0.24, 'gC']] : /^(gd|idlegB)/.test(r.was) ? [[0.09, 'gO'], [0.20, 'gC']] : /^lw/.test(r.was) ? [[0.12, 'gC']] : e < 0.18 ? [[clamp(e - 0.02, 0.09, 0.16), 'gCm']] : [[0.16, 'gC']]; }      // 刀快到了：直接迎上去
function toD(r, e) { const c = r.cur; return c[at.bk] > 0.5 ? [[0.13, 'kb2'], [0.30, 'gD']] : high(c) ? [[0.07, 'k3'], [0.14, 'k2'], [0.21, 'k1'], [0.29, 'gE'], [0.38, 'gD']] : c[at.dL] > c[at.dR] + 4 && c[at.dR] < 220 ? [[0.09, 'kr2'], [0.17, 'kr3'], [0.27, 'gE'], [0.36, 'gD']] : /^lw/.test(r.was) ? deepL(c) ? [[0.12, 'gD']] : c[at.th] > 35 && !(c[at.dR] > 172 && c[at.dR] < 184) ? [[0.12, 'k1'], [0.27, 'gE'], [0.38, 'gD']] : [[0.15, 'gE'], [0.27, 'gD']] : /^(gd|idlegB)/.test(r.was) ? [[0.09, 'gO'], [0.22, 'gE'], [0.34, 'gD']] : e < 0.19 ? [[clamp(e - 0.01, 0.11, 0.16), 'gDm']] : [[0.115, 'gE'], [0.225, 'gD']]; }      // 來不及走整段路：錘頭直接往前下落到刀的路上

// ---------- 對手（擋身、擋腿） ----------
const reachOf = (z, p) => { const q = table()[p], g = q.grip, t = q.tip; return lerp(g[0], t[0], LC[z]); };      // 刀上要被碰到的那一點離他自己多遠
function lowGo(z, V, p) { return V.f[0].tx + (BASE[z].x - OX) / M + reachOf(z, p); }
const SHORTER = { chest: ['+jh', '+jf', '+je', '+jd'], leg: ['+kv6', '+kvb'] }, CUTP = { chest: [['+ja', '+jb', '+jc', '+jd', '+je', '+jf'], ['+jp', '+jb', '+kc', '+kd', '+ke', '+kf']], leg: [['+kv1', '+kv2', '+kv3', '+kv4', '+kv5', '+kv5'], ['+kv1', '+kv2', '+kv3', '+kv4', '+kv5', '+kv5']] };
const lof = p => table()[p] && table()[p].l || 0;
// 被推開（m7.4-c27）：撲著 → 剛被頂回來（u0）→ 重心壓到後腳、上身後仰、前腳離地（刺身 u1、砍腿 u2）→ 前腳踩下、手收回（kvc）→ 站穩。彈反的劍跟著錘子往上、往後，整個人被掀開（u3），再落回來
const OFFS_ = {
  block: { chest: [['+u0', 2], ['+u5', 1], ['+u1', 7], ['+u5', 2], ['+u2', 4], ['+kvc', 8], ['+f6', 7], ['+rs', 99]], leg: [['+kvb', 1], ['+u6', 1.5], ['+u2', 9], ['+kvc', 9], ['+f6', 8], ['+rs', 99]] },
  parry: { chest: [['+u0', 1.6], ['+u5', 1], ['+u1', 2.4], ['+u4', 1.6], ['+u3', 7], ['+pb', 4], ['+pc', 4], ['+qa', 4], ['+qb', 4], ['+u7', 3.5]], leg: [['+kvb', 0.8], ['+u6', 1.2], ['+u2', 2.4], ['+u5', 1.2], ['+u1', 1.8], ['+u4', 1.6], ['+u3', 7], ['+pb', 4], ['+pc', 4], ['+qa', 4], ['+qb', 4], ['+u7', 3.5]] },
};
function pushed(s, v, f, g, n, base, C) {
  const T = table(), A = G.A, t = n - g.fr, L = g.L || OFFS_[g.k][g.z]; let k = t, p = null; for (const [q, d] of L) { if (k < d) { p = q; break; } k -= d; }
  if (!g.skid && t > (C ? 2 : 1.5)) { g.skid = 1; puff('dust', v.x - T['+u1'].bf, 0.03, g.k === 'parry' ? 7 : 5, (a, b) => ({ vx: 0.3 + 1.2 * a, vy: 0.2 + 0.5 * b, life: 0.3 + 0.35 * a, size: 0.05 + 0.07 * b })); }      // 後腳被推著往後蹬住：腳跟揚起一點土
  if (g.k !== 'parry') { if (n >= 50) { g.foe = 0; return true; } s.p = p; v.gr = track([[0, g.rel || 0], [2, C ? -2 : -1], [7, -4.5], [13, -1], [19, 0], [60, 0]], t); go(s, v, lerp(base, g.home, track(C ? [[0, 0.1], [2, 0.5], [2.8, 0.8], [7, 1], [60, 1]] : [[0, 0], [1.5, 0.15], [2.3, 0.75], [7, 1], [60, 1]], t)) - lof(s.p), 399); return true; }
  v.backT = A.t; const left = f.dur - f.t, h = g.hurt, prop = T['+gr'] ? '+gr' : '+r1'; v.gr = track([[0, g.rel || 0], [2, -4], [8, -6], [15, -3], [24, 1], [36, 0], [150, 0]], t); v.gt = track(LEAN.parry, n) * (n > 38 ? 1 : 0);
  if (n >= 24 && left < 0.17) { s.p = at1([[0, T['+gs'] ? '+gs' : '+g2'], [0.07, T['+f6'] ? '+f6' : '+r3'], [0.13, T['+rs'] ? '+rs' : '+r3']], 0.17 - left); v.gt *= clamp(left / 0.17, 0, 1); v.gr *= clamp(left / 0.17, 0, 1); }
  else if (n >= 24 && h && T['+hh']) { const u = g.u - h.u, d = h.w === 'head'; s.p = u < 0.03 ? d ? '+ha' : '+hb' : u < 0.26 ? d ? '+hh' : '+hd' : d ? '+ha' : '+hb'; v.gt = (d ? -0.09 : 0.06) * Math.exp(-u * 6); v.gr = 0; }
  else s.p = p || (n < 74 || !(T['+gs'] && T['+gr']) ? prop : '+gs');
  go(s, v, track([[0, base + 0.02], [1.6, base + 0.06], [2.4, base + 0.11], [7, base + 0.18], [13, base + 0.20], [28, base + 0.17], [44, g.home], [150, g.home]], t) - lof(s.p), 399); return true;
}
function foeLow(s, v, f, A, V, g, root) {      // 回 true＝這一格由這裡決定
  if (g && g.z && g.foe) {
    const ok = g.k === 'parry' ? f.st === 'parried' : f.st === 'rec' || f.st === 'idle'; if (!ok) { g.foe = 0; v.E.rot = 0; } else {
      if (g.X === undefined) { g.X = v.x; g.p = v.lp && v.lz === g.z ? v.lp : PIC[g.z][f.heavy ? 1 : 0]; g.l = lof(g.p); g.fr = FREE[g.k] && pushOk() ? FREE[g.k] : 0; } let n = tau(g); const S = rel(g), loose = A.f[0].st !== 'idle' && g.k !== 'break' || g.left; if (loose && n < S && g.cut === undefined) g.cut = S - n; if (g.k === 'break' && n >= 6 && !g.cut) g.cut = REL - 6; if (g.cut) n += g.cut; g.n1 = n;
      const base = g.X + g.l, C = g.z === 'chest'; still(s); v.gf = 0; v.gt = 0;      // base：後腳釘住時，站直的人應該在哪
      if ((n >= S || g.k === 'break') && g.home === undefined) { g.home = clamp(base + (g.k === 'parry' ? 0.12 : 0.22), root, root + 0.6); v.back = g.home - root; v.backT = A.t; v.push = 0; }
      if (g.k === 'break') { if (g.t0 === undefined) g.t0 = A.t; n = Math.max(n, (A.t - g.t0) * 60); const T = [[0, g.p], ...(C ? [[1.5, '+je'], [3, '+jd'], [6, '+jc'], [23, '+jr'], [31, '+rs']] : [[1.5, '+kvb'], [4, '+kvc'], [23, '+bo'], [31, '+f6']])]; if (n >= 50) { g.foe = 0; return true; } s.p = at1(T, n); v.gr = 0; go(s, v, lerp(base, g.home ?? base, track([[1, 0], [18, 1], [60, 1]], n)) - lof(s.p), 399); return true; }      // 架擋被打開：柄飛開了，刀不跟著柄走，直接收回去
      if (n < S) { s.p = g.p; v.gm = 'low'; go(s, v, g.X, 399); return true; }
      if (g.fr) return pushed(s, v, f, g, n, base, C);
      const T = table(); if (g.k !== 'parry') {
        if (n >= 50) { g.foe = 0; return true; }
        s.p = at1(C ? [[REL, '+je'], [18, '+jd'], [20, '+hd'], [25, '+he'], [32, '+rs']] : [[REL, g.p], [18, '+kvb'], [22, '+kvc'], [28, '+jr'], [34, '+f6']], n); v.gr = track([[REL, g.rel || 0], [19, C ? -10 : -2], [23, C ? -8 : 3], [29, C ? -3 : 1], [36, 0], [60, 0]], n);      // 盾從頭到尾朝同一面，劍一格一格往上、往後走
        go(s, v, lerp(base, g.home, track([[REL, 0], [28, 1], [60, 1]], n)) - lof(s.p), 399); return true;
      }
      v.backT = A.t; const left = f.dur - f.t, h = g.hurt, prop = T['+gr'] ? '+gr' : '+r1'; v.gr = track([[REL, g.rel || 0], [20, C ? -12 : -10], [28, C ? -7 : -6], [38, 1.5], [50, 0], [140, 0]], n); v.gt = track(LEAN.parry, n) * (n > 34 ? 1 : 0.3);
      if (n >= 24 && left < 0.17) { s.p = at1([[0, T['+gs'] ? '+gs' : '+g2'], [0.07, T['+f6'] ? '+f6' : '+r3'], [0.13, T['+rs'] ? '+rs' : '+r3']], 0.17 - left); v.gt *= clamp(left / 0.17, 0, 1); v.gr *= clamp(left / 0.17, 0, 1); }
      else if (n >= 24 && h && T['+hh']) { const u = g.u - h.u, d = h.w === 'head'; s.p = u < 0.03 ? d ? '+ha' : '+hb' : u < 0.26 ? d ? '+hh' : '+hd' : d ? '+ha' : '+hb'; v.gt = (d ? -0.09 : 0.06) * Math.exp(-u * 6); v.gr = 0; }
      else s.p = at1(C ? [[REL, '+je'], [17.5, '+hd'], [19.5, '+hurtE'], [21.5, '+hurtB'], [23.5, '+hurtA'], [25, '+w4'], [27, '+pa'], [30, '+pb'], [34, '+pc'], [38, '+qa'], [43, '+ha'], [49, prop], [72, T['+gs'] && T['+gr'] ? '+gs' : prop]] : [[REL, '+kv5'], [18, '+kv4'], [20, '+kv3'], [22, '+kv2'], [25, '+qa'], [34, '+hh'], [42, '+ha'], [48, prop], [72, T['+gs'] && T['+gr'] ? '+gs' : prop]], n);
      go(s, v, track([[REL, base], [20, base + 0.14], [27, base + 0.25], [40, base + 0.20], [56, g.home], [140, g.home]], n) - lof(s.p), 399); return true;
    }
  }
  const z = zone(A, V); if (!z || !stab(f, z)) { v.lX = undefined; v.lp = null; return false; }
  v.gf = 0; const w = V.f[0], hv = f.st === 'swing' && f.heavy ? 1 : 0;
  if (f.st === 'swing') {
    if (v.lsw !== v.swing) { v.lsw = v.swing; v.lx0 = v.x; v.lz = z; v.lp = null; for (const p of [PIC[z][hv], ...SHORTER[z]]) if (table()[p] && (v.lp === null || lowGo(z, V, v.lp) > v.x + 0.12)) v.lp = p; }      // 舉得太晚、來不及拉開：手還沒伸直就碰到柄，用前面幾格的原圖
    const u = f.t / AR.SWING, L = CUTP[z][hv], i = Math.min(5, Math.floor(f.t * 60 + 0.02)), end = lof(v.lp), nx = L.slice(0, i + 1).filter(p => p !== v.lp && (z === 'leg' || lof(p) <= end)).pop() || L[0]; still(s); s.p = u > 0.99 ? v.lp : nx;
    const X1 = lowGo(z, V, v.lp), k = u * u * (3 - 2 * u); go(s, v, lerp(v.lx0, X1, k), 399); return true;
  }
  if (f.b && f.b.feint > 0) { if (v.lX !== undefined) go(s, v, v.lX, 9); return true; }      // 虛晃：腳不動
  const e = etaOf(f), X1 = lowGo(z, V, PIC[z][0]); v.lX = clamp(X1 + (z === 'chest' ? 0.02 : 0.10), root - 0.22, root + 0.62); go(s, v, v.lX, isFinite(e) && e < 0.35 ? 11 : 7); return true;
}
// 碰住的時候：整個人（連劍）往後仰 rot 度，再左右挪到刀上那一點剛好在柄上
const FAR = 0.6;
function poseLow(A, V) {
  const v = V.f[1], w = V.f[0], g = V.gd; if (!g || !g.z || !g.foe || !w.mr) return; if (v.gm !== 'low') { v.E.rot = (v.gr || 0) * D; v.V.rot = v.D.rot = 0; return; }
  const rot = track(g.rots || [[0, 0], [60, 0]], Math.min(g.n1, rel(g))) * (g.z === 'chest' && SHORTER.chest.indexOf(g.p) > 1 ? 1.6 : 1); g.rel = rot; for (const k in v.E) v.E[k] = v.V[k] = v.D[k] = 0; v.E.rot = rot * D; v.hop = 0;
  const J = Hammer.J(), a = J.th * D, b = Foot.pt(v, 'grip'), t = Foot.pt(v, 'tip'), c = LC[g.z], y = lerp(b[1], t[1], c), py = OY - y * M, bx = lerp(b[0], t[0], c); let k = (py - J.H[1]) / Math.sin(a), x = w.x + (J.H[0] - Math.cos(a) * k - OX) / M; if (!(Math.abs(x - bx) < FAR)) { x = bx; k = AT; } const dx = x - bx;      // 剛揮完、柄還幾乎水平就被砍到：柄和刀的延長線交在好幾公尺外，這時不搬人
  v.x += dx; g.X = v.x; v.VX.x = 0; g.pt = { x, y }; g.on = k; g.dx = dx;
  const l = g.at; g.at = [x, y]; if (!l) G.particles.forEach((p, i) => { if (p && p.k === 'spark' && p.t < 0.05 && Math.abs(p.x - x) < 0.6) { const e = i * 7 % 5 < 3 ? 1 : -0.6; p.x = x + 0.02 * e; p.y = y; p.vx = Math.abs(p.vx) * e; } });      // 火花從刀和柄交叉的地方散開，大多往對手那邊，才不像打在膝蓋、胸口上
  if (l) for (const p of [V.ring, ...G.particles]) if (p && (p === V.ring || p.k === 'spark')) { p.x += x - l[0]; p.y += y - l[1]; } v.rib = [];
}
// ---------- 對手 ----------
const spot = J => { const a = J.th * D; return [J.H[0] - Math.cos(a) * AT, J.H[1] + Math.sin(a) * AT]; }, O_ = V => OX + (V.f[1].x - V.f[0].x) * M;
const go = (s, v, X, vr) => { s.l = (X - (ROOT + v.sway)) * v.d + v.back; s.vr = vr; }, still = s => { s.hx = s.hy = s.ex = s.ey = s.k = s.rot = s.arm = s.bend = s.gx = s.gy = 0; s.to = null; s.r = 40; };
const LEAN = { block: [[0, 0], [2, .06], [4, .10], [8, .15], [12.5, .12], [16, -.04], [20, -.19], [25, -.16], [38, 0], [60, 0]], parry: [[0, 0], [4, .05], [12, .03], [17, .02], [21, -.03], [28, .13], [34, .19], [41, .10], [48, .21], [58, .09], [66, .15], [76, .01], [88, .08], [100, .02], [114, .07], [140, .03]] };      // 上身往前（正）、往後（負）歪
const ARM = { block: k => [[REL, k.rel], [21, P.fling], [25, P.fling], [33, [-38, 2]], [38, [-72, -28]]], parry: k => [[REL, k.rel], [19, [-88, -34]], [21, [-78, -62]], [23, [-54, -84]]], break: k => [[REL, k.rel], [21, P.fling], [30, P.fling], [37, [-60, 4]], [41, [-72, -28]]] };
const at1 = (L, n) => { let k = null; for (const [a, p] of L) if (n >= a) k = p; return k; };
function foe(s, v, f) {      // 排在原本的時間表之後：決定這一格畫哪張、站哪裡、歪多少
  const A = G.A, V = G.V, w = V.f[0]; v.gm = null; v.gt = 0; v.gf = null; if (v.i !== 1 || !sword(A) || !use(A, V)) { return; } const g = V.gd, root = ROOT + v.sway; if (foeLow(s, v, f, A, V, g, root)) return;
  if (g && g.foe && !g.z) {
    const st = f.st, ok = g.k === 'parry' ? st === 'parried' : st === 'rec' || st === 'idle'; if (!ok) g.foe = 0; else {
      if (g.X === undefined) g.X = v.x; let n = tau(g); const loose = A.f[0].st !== 'idle' && g.k !== 'break' || g.left; if (loose && n < REL && g.cut === undefined) g.cut = REL - n; if (g.k === 'break' && n >= 6 && !g.cut) g.cut = REL - 6; if (g.cut) n += g.cut;      // 玩家提早打出去：刀馬上離開
      g.n1 = n; if (n >= REL && g.home === undefined) { g.home = g.k !== 'parry' ? clamp(g.X + (g.k === 'break' ? 0.55 : 0.56), root, root + 0.6) : clamp(g.X + 0.22, root, root + 0.6); v.back = g.home - root; v.backT = A.t; v.push = 0; }
      if (g.k !== 'parry') {
        if (n >= 50) { g.foe = 0; return; } still(s); s.p = n < 21 ? '+hit' : n < (g.k === 'break' ? 30 : 25) ? '+fling' : n < (g.k === 'break' ? 41 : 38) ? '+hit' : at1([[38, '+g1'], [g.k === 'break' ? 43 : 41, '+g2'], [45, '+r3']], n); if (s.p === '+hit') v.gm = n < REL ? 'bite' : 'arm';
        go(s, v, n < REL ? g.X - (g.k === 'block' && g.back ? track(g.back, n) * 0.6 : 0) : lerp(g.X, root + v.back, track([[REL, 0], [22, g.k === 'break' ? 0.6 : 0.42], [g.k === 'break' ? 24 : 28, 1], [60, 1]], n)), n < REL ? 26 : 22); v.gt = track(LEAN.block, n) * (g.k === 'break' && n < REL ? 0.5 : 1); v.gf = n < REL + 8 ? 1 : 0; return;
      }
      still(s); const T = table(), left = f.dur - f.t, h = g.hurt, prop = T['+gr'] ? '+gr' : '+r1'; v.backT = A.t; v.gf = n < REL + 5 ? 1 : 0; v.gt = track(LEAN.parry, n);
      if (n < 23) { s.p = '+hit'; v.gm = n < REL ? 'bite' : 'arm'; }
      else if (left < 0.17) { s.p = at1([[0, T['+gs'] ? '+gs' : '+g2'], [0.07, T['+f6'] ? '+f6' : '+r3'], [0.13, T['+rs'] ? '+rs' : '+r3']], 0.17 - left); v.gt *= clamp(left / 0.17, 0, 1); }
      else if (h && T['+hh']) { const u = g.u - h.u, d = h.w === 'head'; s.p = u < 0.03 ? d ? '+ha' : '+hb' : u < 0.26 ? d ? '+hh' : '+hd' : d ? '+ha' : '+hb'; v.gt = (d ? -0.09 : 0.06) * Math.exp(-u * 6); }
      else s.p = at1([[23, '+low'], [35, T['+kv5'] ? '+kv5' : '+r1'], [40, prop], [70, T['+gs'] && T['+gr'] ? '+gs' : prop]], n);
      go(s, v, track([[0, g.X], [3, g.X], [REL, g.X + 0.22], [20, g.X + 0.38], [24, g.X + 0.42], [36, g.X + 0.24], [48, g.X + 0.22], [58, g.home], [140, g.home]], n), n < REL ? 26 : 22); return;
    }
  }
  if (!chop(f) || !up(A, V)) { if (!chop(f)) v.gX = undefined; return; }
  if (f.st === 'swing') { go(s, v, v.gX = w.x + DIST, 26); if (f.t > 4.9 / 60 && !(v.age0 > 0.02)) { still(s); s.p = '+hit'; v.gm = 'near'; } return; }
  if (f.b && f.b.feint > 0) { if (v.gX !== undefined) go(s, v, v.gX, 9); return; }      // 虛晃：腳不動
  v.gX = clamp(w.tx + DIST + 0.06, root - 0.1, root + 0.5); go(s, v, v.gX, 6);      // 起手時先慢慢拉開到揮得到的距離
}
// 位置都定了以後，算這一格手臂怎麼轉
function pose(A, V, dt) {
  const v = V.f[1], w = V.f[0], g = V.gd, m = v.gm; v.tilt = lerp(v.tilt || 0, v.gt || 0, 1 - Math.exp(-dt * (v.gm || g && g.foe ? 40 : 14))); if (Math.abs(v.tilt) < 1e-4) v.tilt = 0; v.gp = null; poseLow(A, V); if (m === 'low') return; if (!m || !w.mr || v.p !== '+hit') return;
  let O = O_(V); const Q0 = spot(Hammer.J()), Q = [Q0[0] + v.tilt * (OY - Q0[1]), Q0[1]]; let u, a;
  if (m === 'near') { const z = rest(O, LIFT, Q, OFFS); const k = clamp((A.f[1].t - 4 / 60) / (2 / 60), 0.3, 0.7); u = lerp(P.fling[0], LIFT, k); a = lerp(P.fling[1], z.a, k); }
  else if (m === 'bite') { if (g.c === undefined) g.c = clamp(rest(O, LIFT, Q, OFFS).c, 0.30, 0.90); let z; for (let i = 0; i < 4; i++) { z = reach(O, g.c, Q, OFFS); if (z.miss <= -2) break; v.x -= (z.miss + 2.5) / M; g.X -= (z.miss + 2.5) / M; O = O_(V); } u = z.u; a = z.a; g.rel = [u, a]; g.miss = z.miss; }
  else { const L = ARM[g.k](g); if (!g.rel) g.rel = [LIFT, 0]; L[0][1] = g.rel; [u, a] = track(L, g.n1); }
  for (const k in v.E) v.E[k] = v.V[k] = v.D[k] = 0; v.hop = 0; const e = ends(O, u, a), q = p => [(O - p[0]) / M, (OY - p[1]) / M]; v.gp = { u, a, ...e, Q: Q0, c: g && g.c, bite: m === 'bite' }; v.q = { ...P.q, tip: q(e.t), grip: q(e.g), hand: q(e.g) };
  if (m === 'bite') { const c = [w.x + (Q0[0] - OX) / M, (OY - Q0[1]) / M], l = g.at; g.at = c; if (l) for (const p of [V.ring, ...G.particles]) if (p && (p === V.ring || p.k === 'spark')) { p.x += c[0] - l[0]; p.y += c[1] - l[1]; } }      // 火花跟著刀和柄碰到的地方走，不留在半空中
  if (m === 'near') v.rib = v.rib.filter(p => p.t >= dt); else if (m === 'bite') v.rib = [];
}
if (!OFF) {
  const upd = Foot.update, after0 = Chop.after, touch0 = Foot.touch;
  Foot.update = (A, V, i, dt, rdt = dt, hold = false) => {
    if (!i) V.gz = { g: A.f[0].guard, p: A.f[0].parryH }; const g = V.gd; if (!i && g) { if (g.new) g.new = 0; else g.u += hold ? g.k === 'block' ? Math.max(0, Math.min(rdt, (g.late ? 4.2 : 1.6) / 60 / g.s1 - g.u)) : rdt * (g.k === 'parry' ? 0.22 : 0.10) : Math.max(dt, g.k === 'parry' ? rdt * 0.6 : 0); }      // 彈反的慢動作只慢到六成，不會像定格
    upd(A, V, i, dt, rdt, hold); if (i === 1 && sword(A)) pose(A, V, rdt); else if (i === 1 && !A.beast) poseAnvil(A, V, rdt); else if (i === 1 && V.gd && V.gd.h === 'beast' && V.gd.k !== 'break' && V.gd.u < 0.6) V.f[1].rib = [];
  };
  Chop.after = (s, v, f, el) => { after0(s, v, f, el); if (!v.i) v.brace = false; if (G.A.beast && v.i) return; const pg = !v.i && v.mr && G.V.gd; if (pg && pg.k === 'parry' && !pg.back && (f.st === 'idle' ? !pg.left && tau(pg) > 25 : attacking(f) && pg.u > 0.1)) { pg.back = 1; v.backT = Math.min(v.backT, G.A.t - 0.56); }      // 彈開後退的那一步：舉好錘、或馬上要打，就踏回來
    if (v.i) foe(s, v, f); else if (v.mr && f.st === 'idle' && use(G.A, G.V)) { const g = G.V.gd; const z = zone(G.A, G.V) || g && g.z && !g.left && g.k !== 'break' && g.z; if (z || up(G.A, G.V) || g && !g.left && g.k !== 'break') { s.l = z ? -LB[z] : -BACK; if (z) v.brace = true; s.vr = g && g.k === 'parry' && !g.left ? 14 : 10; if (g && g.k === 'block' && !g.left && g.back) { const n = tau(g); s.l -= track(g.back, n); s.vr = n < REL ? 20 : 12; v.brace = !!z || n < 14; if (v.dusty && v.mr.ft && v.mr.ft[0].land) { v.dusty = 0; puff('dust', v.mr.ft[0].x, 0.04, PW.dust, (a, b) => ({ vx: -1.5 * a + 0.3, vy: 0.2 + 0.6 * b, life: 0.35 + 0.4 * a, size: 0.06 + 0.08 * b })); } } } else if (f.guard !== 'high' && !G.A.beast) s.l = 0; } };
  Foot.touch = (A, V, i, guard, t) => { if (i === 1 && guard && t !== 'head' && GID[t] && use(A, V) && V.f[0].p === '+maul' && (zone(A, V) === t || V.gd && V.gd.z === t)) { if (V.gd && V.gd.z === t && V.gd.pt && V.gd.u < 0.3) return { ...V.gd.pt }; const J = Hammer.J(), a = J.th * D, k = A.beast || sword(A) ? BASE[t].at : HAT[t].anvil; return { x: V.f[0].x + (J.H[0] - Math.cos(a) * k - OX) / M, y: (OY - J.H[1] - Math.sin(a) * k) / M }; } if (i !== 1 || !guard || t !== 'head' || !use(A, V)) return touch0(A, V, i, guard, t); const q = spot(Hammer.J()); return { x: V.f[0].x + (q[0] - OX) / M, y: (OY - q[1]) / M }; };      // 火花在刀和柄碰到的地方
}
// ---------- 黑砧 ----------
const hzone = (A, V) => { const f = A.f[1]; return chop(f) && up(A, V) ? 'head' : (z => z && stab(f, z) ? z : null)(zone(A, V)); };      // 他正要打、而且我方擋對了的地方
const QX = { head: 0, chest: 412, leg: 420 };
function foeAnvil(s, v, f) {      // js/anvil.js 排完姿勢之後來問：站哪裡
  const A = G.A, V = G.V, w = V.f[0], g = V.gd, root = ROOT + v.sway, R = v.rg && AnvilHold.reach; if (!R || !use(A, V)) return;
  if (g && g.h === 'anvil' && g.foe && g.fr) {
    const ok = g.ak === f.atkId + '.' + f.n && (g.k === 'parry' ? f.st === 'parried' : f.st === 'rec' || f.st === 'beat'); if (!ok) g.foe = 0; else {
      if (g.X === undefined) g.X = v.x; let n = tau(g); if ((A.f[0].st !== 'idle' || g.left) && n < g.fr && g.cut === undefined) g.cut = g.fr - n; if (g.cut) n += g.cut; g.n1 = n; v.backT = A.t; v.push = 0;
      if (n < g.fr) { go(s, v, g.X, 399); return; } const t = n - g.fr, P = g.k === 'parry'; if (g.home === undefined) { g.home = clamp(g.X + (P ? 0.34 : 0.18), root, root + 0.6); v.back = g.home - root; }
      if (t > (P ? 40 : 16)) { g.foe = 0; return; } go(s, v, lerp(g.X, g.home, P ? track([[0, 0], [3, .35], [9, 1.12], [18, 1.1], [34, 1], [60, 1]], t) : track([[0, 0], [2, .3], [8, 1], [40, 1]], t)), 399); return;
    }
  }
  const z = hzone(A, V); if (!z) { v.hX = undefined; v.hsw = 0; return; } if (QX.head === 0) QX.head = hspot(Hammer.solve(K.gBa), 'head', 'anvil')[0];
  const jab = f.st === 'swing' ? v.kind && v.kind.jab : z === 'chest' && f.n === 1, X1 = clamp(w.tx + (QX[z] - OX) / M + R[jab ? 'jab' : z], root - 0.35, root + 0.62);
  if (f.st === 'swing') { if (v.hsw !== v.swing) { v.hsw = v.swing; v.hx0 = v.x; } const u = clamp(f.t / 0.09, 0, 1); go(s, v, lerp(v.hx0, X1, u * u * (3 - 2 * u)), 399); return; }
  if (f.b && f.b.feint > 0) { if (v.hX !== undefined) go(s, v, v.hX, 9); return; }      // 虛晃：腳不動
  const e = etaOf(f); v.hX = lerp(root, X1, 0.8); if (f.st !== 'beat' || e < 0.4) go(s, v, v.hX, isFinite(e) && e < 0.35 ? 11 : 6);
}
function poseAnvil(A, V, dt) { const v = V.f[1], r = v.rg; v.tilt = 0; if (!r || !r.J) return; if (typeof Ward !== 'undefined' && Ward.anvil && Ward.anvil(A, V, dt)) return; follow(A, V, dt); const g = V.gd; AnvilHold.plant(v, dt, !!(g && g.h === 'anvil' && g.foe && g.fr) && use(A, V)); }
function burst(V, g, Q, jab) {      // jab：柄尾戳，火花往上、往我方噴，不蓋住柄尾
       // 火花從兩邊碰到的地方散開，大多往對手那邊，之後跟著接觸點走
  const l = g.at; g.at = Q; if (l) { for (const p of [V.ring, ...G.particles]) if (p && (p === V.ring || p.k === 'spark')) { p.x += Q[0] - l[0]; p.y += Q[1] - l[1]; } return; }
  if (V.ring && H(V.ring.x - Q[0], V.ring.y - Q[1]) < 0.8) { V.ring.x = Q[0]; V.ring.y = Q[1]; } G.particles.forEach((p, i) => { if (p && p.k === 'spark' && p.t < 0.05 && Math.abs(p.x - Q[0]) < 0.8) { const e = i * 7 % 5 < 3 ? 1 : -0.6; p.x = Q[0] + 0.02 * e; p.y = Q[1]; p.vx = Math.abs(p.vx) * e; } }); if (jab) for (const p of G.particles) if (p && p.k === 'spark' && p.t < 0.05 && Math.abs(p.x - Q[0]) < 0.8) { p.x -= 0.05; p.y += 0.13; p.vx *= p.vx > 0 ? -0.3 : 0.6; p.vy = 0.8 + Math.abs(p.vy) * 0.6; }
}
function follow(A, V, dt) {      // 位置都定了以後：錘跟著我方的柄
  const v = V.f[1], w = V.f[0], g = V.gd, f = A.f[1], r = v.rg; if (!r || !r.J || !use(A, V)) return; const held = g && g.h === 'anvil' && g.foe && g.fr && g.n1 < g.fr, z = held ? g.z0 : f.st === 'swing' && f.t > 0.06 ? hzone(A, V) : null; if (!z) { r.nd = null; return; }
  const jab = !!(v.kind && v.kind.jab), J = Hammer.J(), Q = wq(w, hspot(J, z, 'anvil')), P = AnvilHold.point(r, jab, z), k = held ? 1 : smooth(0.06, 0.098, f.t); let dx = OX + (v.x - Q[0]) * M - P[0], dy = OY - Q[1] * M - P[1];
  if (held && Math.abs(dx) > 38) { const e = clamp(dx - Math.sign(dx) * 38, -26, 26); v.x -= e / M; g.X -= e / M; v.VX.x = 0; dx -= e; } dx = clamp(dx, -52, 52); dy = clamp(dy, -78, 78); AnvilHold.nudge(v, dx * k, dy * k, dt); if (!held) return; g.pt = { x: Q[0], y: Q[1] }; g.miss = H(OX + (v.x - Q[0]) * M - AnvilHold.point(r, jab, z)[0], OY - Q[1] * M - AnvilHold.point(r, jab, z)[1]);
  burst(V, g, Q, jab); v.rib = [];
}
// ---------- 龍（js/beast/play.js、room.js 來問） ----------
const Drake = {
  ok: t => !OFF && t !== 'leg' && use(G.A, G.V) && (t === 'head' ? up(G.A, G.V) : zone(G.A, G.V) === 'chest'),
  to(t) { const w = G.V.f[0], q = hspot(Hammer.solve(K[t === 'head' ? 'gBt' : 'gCm']), t, 'beast'); return [w.tx + (q[0] - OX) / M, (OY - q[1]) / M]; },      // 出手時先對準架式擺好以後柄會在的地方
  held() { const g = G.V.gd; if (!g || g.h !== 'beast' || !g.fr || !g.foe) return null; const s = G.A.f[1].st, n = g.n1 = tau(g) + (g.cut || 0); if (s !== 'rec' && s !== 'parried') { g.foe = 0; return null; } if ((G.A.f[0].st !== 'idle' || g.left) && n < g.fr && !g.cut) { g.cut = g.fr - n; g.n1 = g.fr; } return g.n1 < g.fr ? g : null; },
  mark(q) { const g = G.V.gd; if (g) burst(G.V, g, q); },
  now(t) { const q = wq(G.V.f[0], hspot(Hammer.J(), t, 'beast')); return q; },
};
// ---------- 畫：對手的身體在後，玩家在中，壓在柄上的手臂和劍在最前 ----------
function body(x, A, v, toS) { const q = v.q; v.q = { ...q, img: P.body, src: [0, 0, P.body.width, P.body.height] }; v.part = 'head'; try { Foot.draw(x, A, v, toS); } finally { v.q = q; v.part = null; } }
function arm(x, A, v, toS) {
  const [X, Y, sc] = toS(v.x, 0), { u, a } = v.gp, w = turn([E[0] - S[0], E[1] - S[1]], -u * D); x.save(); x.translate(X, Y); x.scale(sc * v.d, sc); x.transform(1, 0, -(v.tilt || 0), 1, 0, 0); x.save(); x.translate(P.B[0], -P.B[1]); x.scale(1 / M, 1 / M);
  x.save(); x.translate(S[0] + w[0], S[1] + w[1]); x.rotate(-a * D); x.drawImage(P.fore, -E3[0], -E3[1]); x.restore(); x.save(); x.translate(...S); x.rotate(-u * D); x.drawImage(P.up, -S[0], -S[1]); x.restore(); x.restore(); Foot.armor(x, v, A.f[1].armor, 'sh'); x.restore();
}
function draw(x, A, V, front, toS) {      // 兩個人都畫完就回 true
  const v = V.f[1]; if (OFF || !v || !v.p) return false; const g = V.gd; if (v.gp && v.p === '+hit') { body(x, A, v, toS); Foot.draw(x, A, V.f[0], toS); arm(x, A, v, toS); return true; }
  if (v.gf === null || v.gf === undefined || A.f[0].st === 'down') return false; const o = v.gf ? [0, 1] : [1, 0]; for (const i of o) Foot.draw(x, A, V.f[i], toS); return true;
}
return { OFF, pushed, track, at1, thump, puff, pushOk, lowOk, mine: r => mine(r) && !high(r.cur) && r.cur[at.RY] < 76, flinch, retreat, idle, drop, wound, broken, draw, body, arm, Drake, anvil: () => !OFF && G.A && !G.A.beast && G.A.f[1].weapon === 'hammer' && use(G.A, G.V) ? { zone: hzone(G.A, G.V), g: G.V.gd && G.V.gd.h ? G.V.gd : null } : null, foeAnvil, hspot, HAT, sec, up: () => up(G.A, G.V), use: () => use(G.A, G.V), tau, ends, spot, get P() { return P; }, LC, zone: () => zone(G.A, G.V) };
})();
if (typeof window !== 'undefined') window.Guard = Guard;
