'use strict';
// ---------- 玩家的戰錘：硬零件人偶（m7.3-c5～c13；?maul=old 看舊的） ----------
// 以前戰錘是整張圖拉彎、拉長去接下一個姿勢，手腳會像橡皮。這裡改成一塊一塊的硬零件：上臂、前臂、大腿、小腿、軀幹、頭、錘都不縮放，只在關節轉。每一招的手臂都有前後深度（m7.3-c10），朝向鏡頭時畫面上照透視變短，只會短、不會比原長更長。
// 姿勢＝K 表（關鍵姿勢照舊的戰錘圖），中間用角度內插，所以骨頭長度永遠一樣。兩手在柄上，換手時前手鬆開一下、後手一定握著；肩、肘、腕連著算，不會裂開。
// 腳踩在世界座標上，身體離太遠才抬腳踏一步（plant），不在地上滑。時間全部從規則的狀態與 t 算，不改 rules.js。
// 零件在 assets/maul-atlas.js 與 assets/fight/maul-*.webp（trial/hammer/tools/pack.py 產生）。抓不到就是原本的畫法。
const Hammer = (() => {
const T = window.MAUL, OFF = !T || /[?&]maul=old/.test(location.search), M = 235.6, OX = 260, OY = 620, D2 = Math.PI / 180, KIND = { l: 'light', m: 'medium', h: 'heavy' };
const hyp = Math.hypot, sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], len = (a, b) => hyp(a[0] - b[0], a[1] - b[1]), rot = (x, y, d) => { const c = Math.cos(d * D2), s = Math.sin(d * D2); return [c * x - s * y, s * x + c * y]; }, dir = (d, l) => [Math.cos(d * D2) * l, -Math.sin(d * D2) * l], deg = v => Math.atan2(-v[1], v[0]) / D2, near = (a, b) => { while (a - b > 180) a -= 360; while (a - b < -180) a += 360; return a; };
const bone = n => len(T.medium[n].p, T.medium[n].t), UA = OFF ? 92 : bone('UR'), FA = OFF ? 90 : bone('FR'), UB = 80, FB = 78, TH = OFF ? [129, 124] : [bone('TR'), bone('TL')], SH = OFF ? [96, 90] : [bone('SR'), bone('SL')], GY = [573, 567];      // GY：腳踩平時腳踝的高度（後腳、前腳）
// UB、FB：左臂在遠側，上臂、前臂（到握把）比右臂短一點、細一點。零件是從舊戰錘圖真正的左臂裁的（trial/hammer/tools/left.py）
// 肩、頸相對於腰的位置：正面的軀幹、轉過身的軀幹
const TOR = [{ sR: [-49, -118], sL: [69, -113], nk: [17, -130], hR: [-48, 10], hL: [28, 10] }, { sR: [-34, -110], sL: [42, -100], nk: [28, -130], hR: [-36, 10], hL: [20, 10] }];
// ---------- 一個姿勢攤成一串數字。角度：手臂、錘是逆時針為正（0＝朝前），軀幹、頭、腳是順時針為正 ----------
const NUM = ['Wx', 'Wy', 'ta', 'ha', 'pa', 'tw', 'aRx', 'aRy', 'aLx', 'aLy', 'fR', 'fL', 'th', 'dR', 'dL', 'on', 'pl', 'bk', 'RX', 'RY', 'LX', 'LY', 'zR', 'lo', 'rx', 'ry', 'rz', 'ex', 'ey'], N = NUM.length, at = Object.fromEntries(NUM.map((k, i) => [k, i]));
const LS = [2, -20];      // 上身轉過去時左肩和右肩差不多高（照舊圖量），左臂才看得出從肩膀出來
const mix2 = (k, w) => [TOR[0][k][0] + (TOR[1][k][0] - TOR[0][k][0]) * w, TOR[0][k][1] + (TOR[1][k][1] - TOR[0][k][1]) * w];
function trunk(v) { const W = [v[at.Wx], v[at.Wy]], pa = v[at.pa], ta = v[at.ta], w = v[at.tw], t = add(W, rot(0, -13, pa)), up = w, on = k => { const q = mix2(k, w); return add(t, rot(q[0] + (k === 'sL' ? up * LS[0] : 0), q[1] + (k === 'sL' ? up * LS[1] : 0), ta)); }, hp = k => add(W, rot(...mix2(k, w), pa)); return { W, t, sR: on('sR'), sL: on('sL'), nk: on('nk'), hR: hp('hR'), hL: hp('hL') }; }
const ik2 = (r, a, b, s) => { let D = clamp(hyp(...r), Math.abs(a - b) + 0.05, a + b - 0.05); const q = deg(r), A = Math.acos(clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1)) / D2, B = Math.acos(clamp((b * b + D * D - a * a) / (2 * b * D), -1, 1)) / D2; return [q - s * A, q + s * B]; };      // s＝1：肘在手臂方向的順時針那一側（垂手時在後、平舉時在下）；−1：另一側
// 直接指定畫面上手肘離肩多遠，前後深度由真長反推（key3 的說明）
const elbow = (v, n) => {
  const put = (e, r, z, i) => { const ua = UA, fa = FA; if (z === 'zL') { v[at.ex] = e[0]; v[at.ey] = e[1]; return; } const m = Math.sqrt(Math.max(0, ua * ua - e[0] ** 2 - e[1] ** 2)) * (e[2] || 1), w = Math.sqrt(Math.max(0, fa * fa - (r[0] - e[0]) ** 2 - (r[1] - e[1]) ** 2)), g = Math.abs(m - w) < Math.abs(m + w) ? m - w : m + w; if (hyp(e[0], e[1]) > ua + 1 || hyp(r[0] - e[0], r[1] - e[1]) > fa + 1) WARN.push(n + ' 肘放不到 ' + z); v[at[z]] = g; [e[0] - r[0] / 2, e[1] - r[1] / 2, m - g / 2].forEach((c, k) => { v[i + k] = c / 80; }); };
  const aim = (e, r) => { if (Array.isArray(e)) return e; let b = null, m = -1; for (let k = 1; k > 0.3; k -= 0.01) { const d = dir(e.e, FB * k), p = [r[0] - d[0], r[1] - d[1]], u = hyp(...p) / UB; if (u <= 1 && Math.min(k, u) > m) { m = Math.min(k, u); b = p; } } if (!b) { WARN.push(n + ' 前臂方向做不到'); b = [r[0] / 2, r[1] / 2]; } return [b[0], b[1], e.s || -1]; };
  return { put, aim };
};
// ---------- 關鍵姿勢。R：後手離後肩多遠；d：後手、前手離錘頭多遠；s：兩肘往哪邊彎；L：前手放開時離前肩多遠 ----------
const K = {}, WARN = [];
function key(n, W, ta, ha, R, th, d, s = [1, 1], o = {}) {
  const v = new Float64Array(N), set = (k, x) => { v[at[k]] = x; }; set('Wx', W[0]); set('Wy', W[1]); set('ta', ta); set('ha', ha); set('pa', o.pa || 0); set('tw', o.tw || 0); const aR = o.aR || [150, GY[0]], aL = o.aL || [345, GY[1]]; set('aRx', aR[0]); set('aRy', aR[1]); set('aLx', aL[0]); set('aLy', aL[1]); set('fR', o.fR || 0); set('fL', o.fL || 0); set('th', th); set('dR', d[0]); set('dL', d[1]); set('on', o.L ? 0 : 1); set('pl', o.pl === undefined ? 1 : o.pl); set('bk', o.bk || 0);
  const B = trunk(v), r = ik2(R, UA, FA, s[0]); if (hyp(...R) > UA + FA + 2) WARN.push(n + ' 後手太遠 ' + Math.round(hyp(...R))); 
  let l; if (o.L) l = o.L; else { const g = add(B.sR, add(dir(r[0], UA), dir(r[1], FA))); let dL = d[1], k = 0; const u = dir(th, 1); do { l = sub(add(g, [u[0] * (d[0] - dL), u[1] * (d[0] - dL)]), B.sL); if (hyp(...l) <= UB + FB - 0.5) break; dL += dL > d[0] ? -3 : 3; } while (k++ < 60); if (o.bL !== undefined) { const D = (UB + FB) * Math.cos(o.bL / 2 * D2) * 0.99, f = x => hyp(...sub(add(g, [u[0] * (d[0] - x), u[1] * (d[0] - x)]), B.sL)) - D; let q = null; for (let x = 70; x < 291; x++) if (f(x) * f(x + 1) <= 0 && (q === null || Math.abs(x - d[1]) < Math.abs(q - d[1]))) q = x; if (q === null) WARN.push(n + ' 前手彎不到'); else { dL = q; l = sub(add(g, [u[0] * (d[0] - dL), u[1] * (d[0] - dL)]), B.sL); } } else if (Math.abs(dL - d[1]) > 12) WARN.push(`${n} 前手 ${d[1]}→${Math.round(dL)}`); set('dL', dL); }
  const q = ik2(l, UB, FB, s[1]), eb = dir(q[0], UB); set('ex', eb[0]); set('ey', eb[1]); const put = (h, u, x, i) => { set(x + 'X', h[0]); set(x + 'Y', h[1]); if (x === 'L') return; const e = dir(u, UA), p = [e[0] - h[0] / 2, e[1] - h[1] / 2], m = hyp(...p) || 1; v[i] = p[0] / m; v[i + 1] = p[1] / m; }; put(R, r[0], 'R', at.rx); put(l, q[0], 'L'); if (o.zR) set('zR', o.zR); if (o.pR) o.pR.forEach((c, i) => { v[at.rx + i] = c; }); if (o.eL) { const e = elbow(v, n); e.put(e.aim(o.eL, l), l, 'zL'); } K[n] = v; return v;
}
// ---------- 有深度的手臂：x 往前、y 往下、z 朝鏡頭。給手的位置和「手肘朝哪邊」，上臂、前臂的真長不變，手肘最多彎 145 度；投影到畫面只會變短、不會變長 ----------
const NEARD = (a, b) => hyp(a + b * Math.cos(145 * D2), b * Math.sin(145 * D2)), NR = NEARD(UA, FA);      // 彎到 145 度時手離肩多遠
function arm3(r, z, p) {      // r：手離肩（畫面），z：手比肩靠近鏡頭多少，p：手肘朝哪
  const UA_ = UA, FA_ = FA, ND = NR, d2 = r[0] * r[0] + r[1] * r[1], top = (UA_ + FA_ - 0.4) ** 2; z = clamp(z, -Math.sqrt(Math.max(0, top - d2)), Math.sqrt(Math.max(0, top - d2))); if (d2 + z * z < ND * ND) z = (z < 0 ? -1 : 1) * Math.sqrt(ND * ND - d2);
  const D = Math.sqrt(d2 + z * z), a = [r[0] / D, r[1] / D, z / D], t = (UA_ * UA_ + D * D - FA_ * FA_) / (2 * D), h = Math.sqrt(Math.max(0, UA_ * UA_ - t * t)), k = p[0] * a[0] + p[1] * a[1] + p[2] * a[2]; let q = [p[0] - k * a[0], p[1] - k * a[1], p[2] - k * a[2]]; const m = hyp(...q); q = m > 1e-4 ? q.map(c => c / m) : [0, 1, 0];
  return { e: [a[0] * t + q[0] * h, a[1] * t + q[1] * h, a[2] * t + q[2] * h], g: [r[0], r[1], z], bend: Math.acos(clamp((D * D - UA_ * UA_ - FA_ * FA_) / (2 * UA_ * FA_), -1, 1)) / D2 };
}
// 左臂：手肘在畫面上的位置直接照表走（不由深度反推，中途才不會忽然翻面），再推到上臂、前臂都不超過原長、也不短於 SHORT 的地方；深度由真長反推
const SHORT = 0.67;
function armL(l, e) {
  for (let i = 0; i < 12; i++) { let D = hyp(l[0] - e[0], l[1] - e[1]) || 1, k = clamp(D, FB * SHORT, FB) / D; e = [l[0] + (e[0] - l[0]) * k, l[1] + (e[1] - l[1]) * k]; D = hyp(...e) || 1; k = clamp(D, UB * SHORT, UB) / D; e = [e[0] * k, e[1] * k]; }
  const m = Math.sqrt(Math.max(0, UB * UB - e[0] ** 2 - e[1] ** 2)), w = Math.sqrt(Math.max(0, FB * FB - (l[0] - e[0]) ** 2 - (l[1] - e[1]) ** 2)), z = m + w, D2_ = l[0] ** 2 + l[1] ** 2 + z * z;
  return { e: [...e, m], g: [l[0], l[1], z], bend: Math.acos(clamp((D2_ - UB * UB - FB * FB) / (2 * UB * FB), -1, 1)) / D2 };
}
const mixv = (a, b, w) => [lerp(a[0], b[0], w), lerp(a[1], b[1], w)], pole = (v, i) => [v[i], v[i + 1], v[i + 2]];
// 有深度的關鍵姿勢。o.eR、o.eL：直接指定畫面上手肘離肩多遠（第三個數：1＝肘比較靠近鏡頭、−1＝比較遠），深度由真長反推。o.eL 也可以只給前臂朝哪（e，度），自動挑縮得最少的手肘位置。R：後手離後肩；d：後手、前手離錘頭；o.lo：換手時前手離開柄多遠（往柄的旁邊），滑過另一手再握上去；o.zR：後手比肩靠近鏡頭多少；o.pR：後肘朝哪
function key3(n, W, ta, ha, R, th, d, o) {
  const v = new Float64Array(N), set = (k, x) => { v[at[k]] = x; }; set('Wx', W[0]); set('Wy', W[1]); set('ta', ta); set('ha', ha); set('tw', o.tw || 0); set('aRx', 150); set('aRy', GY[0]); set('aLx', 345); set('aLy', GY[1]); set('th', th); set('dR', d[0]); set('dL', d[1]); set('on', 1); set('pl', 1); set('bk', o.bk || 0);
  set('RX', R[0]); set('RY', R[1]); set('zR', o.zR || 0); set('lo', o.lo || 0); if (o.pR) o.pR.forEach((c, i) => { v[at.rx + i] = c; });
  const B = trunk(v), g = add(B.sR, R), l = sub(add(g, dir(th, d[0] - d[1])), B.sL), { put, aim } = elbow(v, n);
  if (o.eR) put(o.eR, R, 'zR', at.rx); if (o.eL) put(aim(o.eL, l), l, 'zL'); if (hyp(...R) > UA + FA) WARN.push(n + ' 後手太遠'); if (hyp(...l) > UB + FB + 2) WARN.push(n + ' 前手太遠 ' + Math.round(hyp(...l)));
  set('LX', l[0]); set('LY', l[1]); K[n] = v; return v;
}
const P = (a, l) => dir(a, l), Q = (u, f) => add(dir(u, UA), dir(u + f, FA)), FREE = d => [d, 100];
// 站姿、架式
key('step', [278, 352], 3, 0, [14, 137], 29, [270, 96], [1, 1], { eL: [2, 80] });
key('low', [282, 364], 1, 5, [-10, 138], 20, [278, 84], [1, 1], { eL: [3, 80] });
key('low2', [276, 372], 4, 6, [-14, 134], 14, [278, 84], [1, 1], { eL: [3, 80] });
// 舉起：左手先握穩，右手沿柄滑上來（k1）；右手握穩，左手沿柄滑到柄尾（k2→k3）；再一起提到肩後（kraise，照舊圖）
key3('k1', [277, 353], 2, 0, [104, 52], 42, [166, 95], { zR: 40, pR: [-0.6, 1, 0.2], eL: [13, 79] });
key3('k2', [274, 355], 1, 1, [66, 19], 78, [140, 155], { lo: 26, zR: 50, pR: [-0.7, 1, 0.2], eL: [17, 78] });
key3('k3', [268, 358], -1, 2, [24, -9], 106, [122, 212], { zR: 45, pR: [-0.9, 0.9, 0.1], eL: [8, 80] });
key3('kraise', [262, 361], -3, 4, [-45, -58], 136, [111, 269], { zR: 40, pR: [-1, 0.6, 0.2], eL: [16, 76] });
key3('kdeep', [264, 372], 0, 5, [-50, -58], 140, [111, 270], { zR: 40, pR: [-1, 0.6, 0.2], eL: [14, 66] });
key3('kgo', [276, 370], 6, 4, [-23, -29], 134, [111, 230], { zR: 27, pR: [-0.64, 0.84, 0.17], eL: [14, 73] });
// 打下：肘先往下往前帶，手和錘頭後到
key3('ku1', [284, 367], 11, 4, [-8, -17], 132, [121, 230], { tw: 0.31, eR: [-45, 51], eL: [8, 80] });
key3('kum', [296, 367], 15, 4, [33, -5], 124, [131, 202], { tw: 0.53, eR: [10, 73], eL: [4, 80] });
key3('ku2', [289, 363], 18, 5, [113, -12], 86, [146, 183], { tw: 0.84, eR: [48, 50], eL: [4, 66] });
key3('ku3', [294, 364], 18, 6, [153, -15], 42, [153, 191], { tw: 1, eR: [77, 27], eL: [5, 56] });
key3('kstrike', [298, 366], 20, 6, [178, 25], 21, [178, 224], { tw: 1, pR: [0, 1, 0], eL: [6, 72] });
key3('klow', [298, 370], 25, 10, [168, 62], 2, [178, 206], { tw: 1, pR: [-0.1, 1, 0], eL: [-9, 65] });
key3('kcut', [294, 374], 28, 11, [133, 116], -27, [176, 191], { tw: 1, pR: [-0.3, 1, 0], eL: [-20, 77] });
key3('kheavy', [290, 398], 37, 24, [109, 139], -31, [178, 192], { tw: 1, pR: [-0.4, 1, 0], eL: [-36, 71] });
key3('kupper', [286, 356], 8, 0, [165, -58], 60, [150, 210], { tw: 0.8, pR: [0.1, 1, 0.1], eL: [9, 62] });
key3('klift', [284, 360], 12, 3, [172, -20], 54, [152, 198], { tw: 0.8, pR: [0, 1, 0], eL: [6, 70] });
// 收招：錘收到胸前斜舉著（連打時停在這裡），右手沿柄滑回柄尾、左手滑到前面，和舉起時同一條路倒著走
key3('kr1', [289, 370], 18, 8, [162, 48], 14, [176, 190], { tw: 0.8, zR: 30, pR: [-0.2, 1, 0.1], eL: [10, 63] });
key3('kreb', [282, 362], 9, 3, [112, 62], 12, [176, 192], { tw: 0.9, zR: 40, pR: [-0.4, 1, 0.1], eL: [-14, 66] });      // 打身之後被胸甲彈回來：錘平平地抽回身前（m7.4-c32）
key3('kcarry', [284, 362], 8, 3, [148, -4], 52, [170, 197], { tw: 0.8, zR: 40, pR: [-0.2, 1, 0.1], eL: [27, 75] });
key3('kr2', [278, 357], 4, 2, [119, -35], 46, [146, 160], { lo: 14, tw: 0.79, zR: 50, pR: [-0.6, 1, 0.2], eL: [10, 74] });
key3('kr3', [277, 353], 3, 0, [112, 81], 41, [176, 84], { zR: 40, pR: [-0.6, 1, 0.2], eL: [20, 77] });
// 連打：從胸前斜舉直接拉到肩後（打頭），或從身前落下、擺到腰後（打身）。兩手的前後順序已經對了，不用換手
key3('kw1', [276, 355], 6, 3, [47, -11], 86, [153, 167], { tw: 0.95, zR: 2, pR: [0.17, 0.69, 0.86], eL: [-9, 79] });
key3('kw2', [273, 360], 1, 3, [13, -16], 137, [132, 210], { tw: 0.11, zR: 8, pR: [-0.17, 0.33, 1.07], eL: [23, 77] });
key3('kd1', [289, 362], 11, 3, [158, 87], -12, [174, 188], { tw: 0.95, zR: 10, pR: [-0.23, 0.35, -0.06], eL: [-14, 79] });
key3('kd2', [268, 354], -6, 0, [71, 161], -134, [173, 223], { tw: 0.91, zR: 19, pR: [-0.31, 0.11, 0.12], eL: [0, 64] });
key3('kd3', [270, 363], -9, -3, [1, 180], -157, [146, 287], { tw: 0, bk: 1, zR: -7, pR: [-0.28, -0.04, 0.2], eL: [14, 59] });
// 打身：錘頭從身前往下、往後擺到腰後（換手的順序和打頭一樣），再從下面甩回來平平掃中
key3('kb0', [279, 355], -1, 0, [59, 121], 4, [250, 103], { zR: 4, pR: [-0.5, 0.6, 0.02], eL: [11, 73] });
key3('kb1', [277, 357], -3, 0, [124, 131], -39, [162, 176], { lo: -6, tw: 0.04, zR: 4, pR: [-0.29, 0.23, 0.02], eL: [4, 55] });
key3('kb2', [275, 358], -5, -1, [92, 136], -96, [150, 191], { tw: 0, zR: -9, pR: [-0.51, 0.16, 0.27], eL: [9, 60] });
key3('kb3', [270, 356], -11, -3, [-16, 176], -147, [136, 254], { tw: 0.02, bk: 1, zR: 0, pR: [-0.53, -0.07, 0], eL: [17, 76] });
key3('kback', [262, 356], -15, -4, [-76, 150], -165, [124, 288], { zR: 30, bk: 1, pR: [-1, 0, 0.1], eL: [18, 77] });
key3('kbackD', [264, 366], -13, -4, [-82, 148], -168, [124, 289], { zR: 30, bk: 1, pR: [-1, 0, 0.1], eL: [19, 78] });
key3('kgoB', [277, 364], -9, 0, [-42, 161], -167, [124, 267], { bk: 1, zR: -8, pR: [-0.33, -0.16, 0.1], eL: [18, 78] });
key3('ks1', [284, 366], 5, 2, [3, 170.5], -158.2, [152, 263], { tw: 0.5, bk: 1, zR: 36, pR: [-0.36, -0.15, 0.23], eL: [17, 59] });
key3('ks2', [301, 369], 10, 4, [114, 128.5], -118, [178, 206], { tw: 0.95, zR: 15, pR: [-0.19, 0.19, 0.36], eL: [7.7, 61] });
key3('ks3', [296, 368], 18, 6, [142, 97], -31, [172, 194], { tw: 1, zR: 0, pR: [-0.09, 0.16, 0], eL: [-24, 76] });
key3('khitB', [298, 366], 21, 6, [172, 53], 8, [178, 213], { tw: 1, pR: [0, 1, 0], eL: [-20, 53] });
key3('kpastB', [298, 368], 25, 8, [174, 43], 24, [178, 220], { tw: 1, pR: [0, 1, 0], eL: [-14, 58] });
// 錘尾戳：錘頭轉到身後，錘尾朝前
key3('kbutt', [276, 360], 0, 4, [-24, 146], -168, [109, 249], { zR: 15, bk: 1, pR: [-1, 0.2, 0], eL: [30, 58] });
key3('kpull', [264, 364], -6, 3, [-52, 142], -168, [109, 254], { zR: 15, bk: 1, pR: [-1, 0.2, 0], eL: [-6, 61] });
key3('kjab', [310, 368], 13, 5, [49, 136], -172, [109, 161], { zR: 15, bk: 1, pR: [-1, 0.2, 0], eL: [37, 57] });
// 違規刺臉（m7.4-c32）：柄尾抬到對手面甲的高度往前送。以前和戳身共用 kbutt、kjab，只碰到腰
key3('kfbutt', [272, 360], -4, 2, [-20, 66], -161, [109, 206], { zR: 20, bk: 1, pR: [-1, 0.5, 0], eL: [34, 62] });
key3('kfpull', [262, 364], -9, 1, [-44, 70], -160, [109, 206], { zR: 20, bk: 1, pR: [-1, 0.5, 0], eL: [20, 70] });
key3('kface', [302, 365], 10, 3, [28, 44], -159, [109, 180], { zR: 20, bk: 1, pR: [-1, 0.5, 0], eL: [40, 56] });
// 打腿：換手和擺到身後的路和打身一樣，錘頭再低一點；貼著地面甩到膝蓋
key3('kl3', [266, 360], -9, -2, [-1, 177], -159, [138, 258], { bk: 1, zR: 8, pR: [-0.4, -0.07, 0.05], eL: [17, 75] });
key3('kl3c', [266, 360], -9, -2, [-1, 177], -159, [150, 282], { bk: 1, zR: 8, pR: [-0.4, -0.07, 0.05], eL: [8, 59] });      // 連打用：時間短，左手肘少往外
key3('kbackL', [262, 366], -14, -1, [-72, 156], -162, [124, 289], { zR: 30, bk: 1, pR: [-1, 0, 0.1], eL: [18, 77] });
key3('kdeepL', [265, 376], -12, 1, [-80, 152], -166, [124, 289], { zR: 30, bk: 1, pR: [-1, 0, 0.1], eL: [19, 78] });
key3('kgoL', [277, 374], -6, 2, [-4, 167], -156, [136, 247], { bk: 1, zR: 17, pR: [-0.4, -0.17, 0.11], eL: [20, 74] });
key3('ksL1', [284, 382], 6, 6, [86, 143], -126, [178, 196], { tw: 0.5, bk: 1, zR: 19, pR: [-0.2, 0.01, 0.29], eL: [16, 70] });
key3('ksL2', [290, 392], 20, 12, [95, 143], -64, [196, 210], { tw: 0.96, zR: 3, pR: [-0.26, 0.11, 0.43], eL: [-23, 50] });
key3('ksL3', [292, 394], 28, 17, [114, 128], -48, [182, 200], { tw: 1, zR: 9, pR: [-0.06, 0.05, 0.23], eL: [-74, 25] });
key3('khitL', [292, 394], 32, 20, P(-41, 178), -34, [178, 216], { tw: 1, pR: [-0.4, 1, 0], eL: [-58, 31] });
key3('kpastL', [292, 396], 35, 22, P(-44, 178), -22, [178, 205], { tw: 1, pR: [-0.4, 1, 0], eL: [-39, 51] });
// 高位橫架：柄橫在下巴前，兩肘往左右張開、前臂往上折（照舊圖）
key3('high', [280, 358], 1, 4, [-46, -19], -1, [285, 78], { zR: 83.3, pR: [-0.65, 0.74, -0.16], eL: [29, 75] });
key3('hmid', [281, 361], 1, 5, [25, 34], 8, [279, 79], { zR: 79, pR: [-0.85, 0.52, 0.07], eL: [27, 72] });      // 進出高位橫架都先經過這裡：手肘張在外側不動，前臂繞著它轉，不貼著肩膀硬翻
// 被格開：錘被彈回來，人往後仰，兩手還在身前
key3('kknock', [262, 356], -13, -4, [160, -24], 100, [173, 189], { tw: 0.2, pR: [0, 1, 0.3], eL: [13, 79] });
// 單膝跪、錘柄立在身前（護腿）
key('guardL', [282, 462], 20, 14, [150, 66], -86, [196, 216], [1, 1], { aR: [146, 580], fR: 62, aL: [345, GY[1]], tw: 0.3, eL: [26, 76] });
key('gmid', [280, 408], 10, 8, [141, 32], -19, [240, 210], [1, 1], { tw: 0.15, eL: [11, 79] });
// 被招架
// 挨打：前手放開，錘留在後手
key('jolt', [264, 354], -17, -18, [-26, 150], 4, FREE(184), [1, 1], { L: [123, 52], eL: [26, 76] });
key('hithead', [244, 352], -31, -30, [-10, 156], -30, FREE(180), [1, 1], { L: [69, 18], eL: [15, 63] });
key('reel', [236, 360], -36, -36, [-6, 152], -36, FREE(182), [1, 1], { L: [106, 63], eL: [30, 73] });
key('stagger', [254, 364], -19, -18, [-40, 160], -26, FREE(182), [1, 1], { L: [76, 121], eL: [10, 79] });
key('fold', [264, 358], 17, 14, [-6, 132], 12, FREE(224), [1, 1], { L: [96, 74], eL: [11, 79] });
key('hitbody', [252, 368], 29, 26, [-20, 132], -14, FREE(220), [1, 1], { L: [6, 84] });
key('burn', [256, 384], 34, 24, [-14, 136], -16, FREE(214), [1, 1], { L: [75, 110], eL: [5, 78] });
// 倒地、躺平、起身
key('fall', [236, 384], -42, -36, [-2, 150], -36, FREE(180), [1, 1], { L: [107, 56], aL: [372, 540], fL: -26, pl: 0, eL: [31, 73] });
key('drop', [222, 462], -27, -20, [22, 150], -22, FREE(174), [1, 1], { L: [99, 82], pa: -8, aR: [258, 568], fR: -4, aL: [408, 560], fL: -34, pl: 0, eL: [19, 77] });
key('seat', [214, 536], -22, -10, [2, 124], -10, FREE(170), [1, 1], { L: [92, 96], pa: -24, aR: [352, 567], fR: -24, aL: [420, 558], fL: -44, pl: 0 });
key('lean', [218, 538], -40, -26, [70, 128], -4, FREE(168), [1, 1], { L: [104, 82], pa: -44, aR: [402, 566], fR: -46, aL: [434, 554], fL: -54, pl: 0 });
key('prop', [228, 534], -50, -44, [112, 88], 0, FREE(166), [1, 1], { L: [122, 72], pa: -52, aR: [432, 566], fR: -56, aL: [444, 552], fL: -58, pl: 0 });
key('flat', [228, 541], -88, -80, [178, 2], 1, FREE(140), [1, 1], { L: [164, 50], pa: -58, aR: [434, 568], fR: -62, aL: [440, 556], fL: -62, pl: 0 });
key('flatUp', [228, 533], -87, -78, [177, 10], 1, FREE(140), [1, 1], { L: [163, 54], pa: -57, aR: [434, 566], fR: -62, aL: [440, 552], fL: -62, pl: 0 });
key('tuck', [234, 500], 2, 4, [-34, 118], -8, FREE(180), [1, 1], { L: [80, 96], aR: [352, 572], fR: -10, aL: [388, GY[1]], fL: -10, pl: 0 });
key('kneelB', [262, 466], 24, 24, [-20, 116], -8, FREE(214), [1, 1], { L: [26, 104], aR: [146, 580], fR: 62, aL: [345, GY[1]], pl: 0 });
key('kneel', [272, 464], 22, 16, [148, 70], -86, [192, 234], [1, 1], { aR: [146, 580], fR: 62, tw: 0.3, pl: 0 });
key('rise', [270, 384], 34, 20, [128, 116], -88, [232, 272], [1, 1], { tw: 0.3 });
key('stand', [276, 362], 10, 6, [58, 118], -40, [250, 139], [1, 1], { eL: [13, 68] });
// 打贏：站直，錘頭著地，兩手扶柄
key('won', [262, 346], 0, 0, [112, 130], -89, [244, 260], [1, 1], { aR: [216, GY[0]], aL: [302, GY[1]], eL: [34, 58] });
const shift = (n, o) => { const v = (typeof n === 'string' ? K[n] : n).slice(); for (const k in o) v[at[k]] += o[k]; return v; }, blend = (a, b, t) => { const p = K[a], o = p.slice(); for (let i = 0; i < N; i++) o[i] += (K[b][i] - p[i]) * t; return o; };
const ease = (n, d = 1) => shift(n, { RX: -0.02 * d * K[n][at.RX], RY: -0.02 * d * K[n][at.RY], Wy: 2 * d });      // 停住時手肘再微微收一點

// ---------- 從數字到關節 ----------

// feet：兩腳踝實際踩在哪（這個人自己的座標），沒給就照姿勢
const BEND = Math.sqrt(TH[0] ** 2 + SH[0] ** 2 + 2 * TH[0] * SH[0] * Math.cos(46 * D2));      // 後膝彎 46 度時，髖到腳踝多遠
function solve(v, feet, up = 0) {      // up：後膝彎太多時腰可以抬高多少（0～1）
  let B = trunk(v), dy = 0, dx = 0; const A = feet || [[v[at.aRx], v[at.aRy]], [v[at.aLx], v[at.aLy]]], F = [[...A[0]], [...A[1]]];
  if (up > 0) { const X = F[0][0] - B.hR[0], Y = F[0][1] - B.hR[1]; dy = -clamp(Math.sqrt(Math.max(0, BEND * BEND - X * X)) - Y, 0, 26) * up * (1 - smooth(400, 420, v[at.Wy])); }
  // 腿不能變長：腳踩得遠，腰就低一點、再往腳那邊靠一點；還是構不到，腳就被帶起來
  for (let n = 0; n < 6; n++) { let hit = 0; for (let i = 0; i < 2; i++) { const h = add(i ? B.hL : B.hR, [dx, dy]), m = TH[i] + SH[i] - 0.6, D = len(h, F[i]); if (D <= m) continue; hit = 1; const X = F[i][0] - h[0], c = Math.sqrt(Math.max(0, m * m - X * X)), y = F[i][1] - h[1] - c; if (Math.abs(X) < m * 0.8 && dy + y < 44) dy += Math.max(0, y); else { const k = m / D; F[i] = [h[0] + X * k, h[1] + (F[i][1] - h[1]) * k]; } } if (!hit) break; }
  if (dy || dx) { const o = [dx, dy]; for (const k in B) B[k] = add(B[k], o); }
  const J = { ...B, F }, lift = [0, 0]; for (let i = 0; i < 2; i++) { const h = i ? J.hL : J.hR, [a] = ik2(sub(F[i], h), TH[i], SH[i], -1); J[i ? 'kL' : 'kR'] = add(h, dir(a, TH[i])); lift[i] = F[i][1]; } J.aR = F[0]; J.aL = F[1];
  // 手臂：肩、肘、手都有前後深度。後手的位置照表；前手在柄上（on＝1）或放開（on＝0，照表離肩多遠）
  const R = arm3([v[at.RX], v[at.RY]], v[at.zR], pole(v, at.rx)), dR = v[at.dR], on = v[at.on]; J.gR = add(J.sR, R.g); J.eR = add(J.sR, R.e);
  const lo = t => J.gR[1] + dir(t, dR)[1] <= 594 ? t : (a => Math.cos(t * D2) >= 0 ? -a : 180 + a)(Math.asin(clamp((594 - J.gR[1]) / dR, -1, 1)) / D2), th = lo(v[at.th]), u = dir(th, 1), at1 = t => sub(add(J.gR, [u[0] * t, u[1] * t]), J.sL);      // lo：錘頭不會埋進地裡
  let t = dR - v[at.dL]; { const q = at1(0), c = -(q[0] * u[0] + q[1] * u[1]), h2 = q[0] * q[0] + q[1] * q[1] - c * c, m = Math.sqrt(Math.max(0, (UB + FB - 1) ** 2 - h2)); t = clamp(t, c - m, c + m); }      // 構不到就沿柄滑到構得到的地方
  const g = add(at1(t), [-u[1] * v[at.lo], u[0] * v[at.lo]]), l = on > 0.99 ? g : mixv([v[at.LX], v[at.LY]], g, clamp(on, 0, 1)), L = armL(l, [v[at.ex], v[at.ey]]); J.gL = add(J.sL, L.g); J.eL = add(J.sL, L.e); J.z = { eR: R.e[2], gR: R.g[2], eL: L.e[2], gL: L.g[2], bR: R.bend, bL: L.bend }; J.th = th; J.H = add(J.gR, dir(th, dR));
  const z = dir(J.th, 1); J.butt = [J.H[0] - z[0] * 300, J.H[1] - z[1] * 300]; J.v = v; J.neck = add(J.t, rot(...mix2('nk', v[at.tw]), v[at.ta])); return J;
}
// ---------- 畫：每一塊只有平移和旋轉 ----------
const IMG = {}; let kit = ['medium', 'medium', 'medium'], ok = false, cv = null, g2 = null;      // kit：頭、身、腿各穿哪一套
const PART = { head: 0, torso: 1, gorget: 1, skirt: 1, hem: 1, UL: 1, UR: 1, FL: 1, FR: 1, HL: 1, CR: 1, TL: 2, TR: 2, SL: 2, SR: 2, AL: 2, AR: 2 };
// 前後順序永遠是這一種，不在動作中途換（換了就會閃）。UL（左上臂）一直在胸甲後面，肩頭被胸甲的左袖口蓋住；FL（左前臂）在胸甲前面，上身轉過去時改成在後面（foreL 是後面那一份）；HL（左手）包在柄外面；CR＝右護肘
const ORDER = ['hem', 'UL', 'foreL', 'TR', 'AR', 'SR', 'TL', 'AL', 'SL', 'gorget', 'torso', 'skirt', 'head', 'FL', 'iron', 'HL', 'UR', 'FR', 'CR'], order = () => ORDER, COPY = { foreL: 'FL' };
// 上身轉過去：不換圖。把同一張胸甲當成貼在圓筒上，轉 0～32 度，先算好 25 張，每張只差一度多，花紋和亮面連著走
const SPIN = 24, spins = {};
function spin(k) {
  if (spins[k]) return spins[k]; const q = T[k].torso, [sx, sy, w, h] = q.s, b = q.b, e = document.createElement('canvas'); e.width = w; e.height = h; const g = e.getContext('2d', { willReadFrequently: true }); g.drawImage(IMG[k], sx, sy, w, h, 0, 0, w, h); const S = g.getImageData(0, 0, w, h).data, o = [];
  const L = [], R = []; for (let y = 0, j = 0; y < h; y++) { while (j < b.length - 6 && y > b[j + 3]) j += 3; const t = clamp((y - b[j]) / (b[j + 3] - b[j]), 0, 1); L.push(lerp(b[j + 1], b[j + 4], t)); R.push(lerp(b[j + 2], b[j + 5], t)); }
  const al = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : S[(y * w + x) * 4 + 3], rim = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 255; for (const [i, j] of [[-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, -2], [-2, 2], [2, 2]]) m = Math.min(m, al(x + i, y + j)); rim[y * w + x] = 1 - m / 255; }
  for (let n = 1; n <= SPIN; n++) {
    const u = n / SPIN, f = 32 * D2 * u, tt = Math.min(1, u * 4), I = g.createImageData(w, h), P = I.data;
    for (let y = 0; y < h; y++) { const c = (L[y] + R[y]) / 2, r = (R[y] - L[y]) / 2, lo = -(1 - 11 * tt / r), al0 = Math.asin(lo), xl = Math.sin(al0 + f); for (let x = 0; x < w; x++) {
      const X = (x + 0.5 - c) / r; if (Math.abs(X) >= 1) continue; const G0 = Math.asin(X) - f, v = G0 < al0 ? lo + xl - X : Math.sin(G0), px = clamp(c + v * (r - 3.6 * tt) - 0.5, 0, w - 1.001), i = Math.floor(px), t = px - i, a0 = (y * w + i) * 4, k0 = S[a0 + 3] * (1 - t), k1 = S[a0 + 7] * t, A = k0 + k1; if (A < 1) continue;
      const ct = x > c ? y - (74 * smooth(0, 0.7, u)) * Math.pow(clamp(1 - (R[y] - x) / 30, 0, 1), 1.5) + 6 * (1 - smooth(0, 0.12, u)) : 99; if (ct <= 0) continue; let dk = 1 - clamp((al0 - G0) / 0.5, 0, 1) * 0.3; let ink = clamp(3 - ct, 0, 1), iw = clamp(Math.abs(x + 0.5 - c) - (r - 3), 0, 1); ink = Math.max(ink, iw); let O = A * clamp((1 - Math.abs(X)) * r, 0, 1) * Math.min(1, ct);      // 左肩那一角：轉過去時順著肩膀修圓，不留尖角
       if (x < c) { O = Math.min(O, lerp(O, al(x, y), tt)); ink = Math.max(ink, rim[y * w + x]); } ink *= tt; const d = (y * w + x) * 4;
      for (let z = 0; z < 3; z++) P[d + z] = ((S[a0 + z] * k0 + S[a0 + 4 + z] * k1) / A * dk) * (1 - ink) + 14 * ink; P[d + 3] = O; } }
    const m = document.createElement('canvas'); m.width = w; m.height = h; m.getContext('2d').putImageData(I, 0, 0); o[n] = m;
  }
  return spins[k] = o;
}
// 量測用：胸甲圖上的一點，轉了 tw 以後跑到圖上哪裡（轉到看不見就是 null）
function spun(k, x, y, tw) { const lv = Math.round(clamp(tw, 0, 1) * SPIN); if (!lv) return [x, y]; const b = T[k].torso.b, u = lv / SPIN, tt = Math.min(1, u * 4); let j = 0; while (j < b.length - 6 && y > b[j + 3]) j += 3; const t = clamp((y - b[j]) / (b[j + 3] - b[j]), 0, 1), l = lerp(b[j + 1], b[j + 4], t), r = lerp(b[j + 2], b[j + 5], t), c = (l + r) / 2, q = (r - l) / 2, v = (x - c) / (q - 3.6 * tt); if (Math.abs(v) > 1 - 12 / q) return null; const g = Math.asin(v) + 32 * D2 * u; return g > 1.35 ? null : [c + q * Math.sin(g), y]; }
// 左手腕：手跟著柄稍微轉（最多 22 度），手指才會橫著包住柄
function wrist(J) { const a = deg(sub(J.gL, J.eL)), k = clamp(len(J.eL, J.gL) / FB, 0.8, 1), d = a + 22 * Math.sin(2 * (J.th - a + 66) * D2) * clamp(J.v[at.on], 0, 1), h = bone1(kit[1], 'HL') * k; return sub(J.gL, dir(d, h)); }
const bone1 = (k, n) => len(T[k][n].p, T[k][n].t);
// 每一塊放在哪：[圖上的關節, 畫面上的關節, 轉幾度（順時針）]
function place(n, J) {
  const v = J.v, q = T[kit[PART[n]]][n]; if (!q) return null; const al = (a, b) => { const p = deg(sub(q.t, q.p)); return [q, a, p - deg(sub(b, a)), Math.min(1, len(a, b) / len(q.p, q.t)), -p]; }, ak = (a, b) => { const p = deg(sub(q.t, q.p)); return [q, a, p - deg(sub(b, a))]; };
  switch (n) { case 'UR': return al(kit[1] === 'light' || kit[1] === 'L' ? J.sR : add(J.sR, rot(-9 * v[at.tw], 1, v[at.ta])), J.eR); /* 鐵肩甲跟著上身轉，蓋住肩頭 */ case 'FR': return al(J.eR, J.gR); case 'UL': { const k = kit[1] === 'light' || kit[1] === 'L' ? 0 : 1 - v[at.tw]; return al(add(J.sL, rot(-10 * k, 2 * k, v[at.ta])), J.eL); } /* 鐵肩甲往胸甲底下多塞一點，內側的黑框才不會露出來 */ case 'FL': return al(J.eL, wrist(J)); case 'HL': return al(wrist(J), J.gL); case 'TR': return ak(J.hR, J.kR); case 'SR': return ak(J.kR, J.aR); case 'TL': return ak(J.hL, J.kL); case 'SL': return ak(J.kL, J.aL); case 'AR': return [q, J.aR, v[at.fR]]; case 'AL': return [q, J.aL, v[at.fL]]; case 'CR': { const z = 'R', a = deg(sub(J['e' + z], J['s' + z])), b = deg(sub(J['g' + z], J['e' + z])); return [q, J['e' + z], -(a + (near(b, a) - a) / 2)]; } case 'head': return [q, J.neck, v[at.ha]]; case 'gorget': return [q, J.neck, v[at.ta]]; case 'torso': return [q, J.t, v[at.ta]]; default: return [q, J.W, v[at.pa]]; }
}
// 右手肘的外框：外側沿著前臂邊緣、繞過手肘、接到上臂；內側只在手臂快伸直時才有，彎起來就收掉，不留線頭
function rim(x, J) {
  const a = deg(sub(J.gR, J.eR)), b = near(deg(sub(J.sR, J.eR)), a), t = b - a, s = t < 0 ? 1 : -1, q = 180 - Math.abs(t), p = (d, r, f) => add(J.eR, add(dir(d, r), dir(a, f))), R = 19.3, f = 12 * Math.min(1, len(J.eR, J.gR) / FA); x.strokeStyle = 'rgb(14,13,14)'; x.lineWidth = 3.2; x.lineCap = 'round';
  x.beginPath(); x.moveTo(...p(a + 90 * s, R, f)); for (let i = 0; i <= 8; i++) x.lineTo(...p(a + (90 + q * i / 8) * s, R, 0)); x.stroke();
  const k = 1 - smooth(18, 50, q); if (k > 0.01) { x.globalAlpha *= k; x.beginPath(); x.moveTo(...p(a - 90 * s, R, f)); x.lineTo(...p(a - 90 * s, R, 0)); x.stroke(); x.globalAlpha /= k; }
}
function paint(x, J, only, src) {      // 畫布座標已經是像素座標（y 向下）。src：量測用，換成別的圖
  for (const n of order(J.v)) {
    if (only && n !== only && COPY[n] !== only) continue; if (n === 'iron') { if (api.bare) continue; const q = T.iron, [a, b, w, h] = q.s; x.save(); x.translate(...J.H); x.rotate(-J.th * D2); x.drawImage(src ? src(n, w, h) : IMG.iron, src ? 0 : a, src ? 0 : b, w, h, -q.p[0] / q.k, -q.p[1] / q.k, w / q.k, h / q.k); x.restore(); continue; }
    const pn = COPY[n] || n, m = place(pn, J); if (!m) continue; const [q, o, a, ks = 1, ka = 0] = m, sq = () => { if (ks < 0.999) { x.rotate(ka * D2); x.scale(ks, 1); x.rotate(-ka * D2); } }, [sx, sy, w, h] = q.s, kk = kit[PART[pn]], tw = J.v[at.tw]; x.save();
    if (n === 'skirt' || n === 'hem') { if (J.v[at.pa] < -20) { x.beginPath(); x.rect(-400, -400, 1600, 1022); x.clip(); } }
    if (n === 'FL' && tw > 0.76) {      // 上身轉過去多少，左前臂就被胸口擋住多少：邊界一路滑過去，不是一格換掉
      const X = lerp(-48, 40, smooth(0.76, 0.88, tw)); if (X > 39) { x.restore(); continue; } x.translate(...J.sL); x.rotate(J.v[at.ta] * D2); x.beginPath(); x.rect(X, -90, 400, 400); x.rotate(-J.v[at.ta] * D2); x.translate(-J.sL[0], -J.sL[1]); x.clip();
    }
    x.translate(...o); x.rotate(a * D2); sq(); const lv = n === 'torso' ? Math.round(clamp(tw, 0, 1) * SPIN) : 0;
    if (lv) x.drawImage(src ? src(n, w, h, spin(kk)[lv]) : spin(kk)[lv], -q.p[0], -q.p[1]); else x.drawImage(src ? src(COPY[n] || n, w, h) : IMG[kk], src ? 0 : sx, src ? 0 : sy, w, h, -q.p[0], -q.p[1], w, h); x.restore(); if (n === 'FR' && !src) rim(x, J);
  }
}
// 身體每一塊的外框（不含錘），一段一段交給 fn：[x, y, x, y] 世界座標（y 向上）。龍讓位用
const edge = (v, fn) => edgeOf(J0(), v, fn);
function edgeOf(J, v, fn) {
  for (const n of order(J.v)) { if (n === 'iron' || COPY[n]) continue; const m = place(n, J); if (!m) continue; const [q, o, a, ks = 1, ka = 0] = m, c = Math.cos(a * D2), s = Math.sin(a * D2), e = q.e, kc = Math.cos(ka * D2), kz = Math.sin(ka * D2); let px = 0, py = 0; for (let i = 0; i <= e.length; i += 2) { const k = i % e.length, X0 = e[k] - q.p[0], Y0 = e[k + 1] - q.p[1], g = (X0 * kc + Y0 * kz) * (ks - 1), X = X0 + g * kc, Y = Y0 + g * kz, x = v.x + v.d * (o[0] + X * c - Y * s - OX) / M, y = (OY - o[1] - X * s - Y * c) / M; if (i) fn(px, py, x, y); px = x; py = y; } }
}
const bound = J => { const X = [], Y = [], a = (q, r) => { X.push(q[0] - r, q[0] + r); Y.push(q[1] - r, q[1] + r); }; a(J.neck, 145); a(J.W, 130); for (const k of ['aR', 'aL', 'kR', 'kL', 'eR', 'eL', 'gR', 'gL', 'sR', 'sL']) a(J[k], 64); a(J.H, 84); a(J.butt, 16); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; };
function shot(r) {      // 整個人先畫在一張小畫布上，foot.js 再照一般的整張圖貼上去
  const k = clamp(G.cam.s * (typeof DPR === 'number' ? DPR : 1), 120, 360) / M, J = r.J; if (r.im && r.imJ === J && r.bare === api.bare && Math.abs(r.im.k - k) < 0.02) return r.im; const [x0, y0, x1, y1] = bound(J), w = Math.ceil((x1 - x0) * k), h = Math.ceil((y1 - y0) * k);
  if (!cv) { cv = document.createElement('canvas'); g2 = cv.getContext('2d'); } if (cv.width < w || cv.height < h) { cv.width = Math.max(cv.width, w + 40); cv.height = Math.max(cv.height, h + 40); } g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, w + 2, h + 2); g2.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); g2.imageSmoothingQuality = 'high'; paint(g2, J);
  r.imJ = J; r.bare = api.bare; return r.im = { im: cv, src: [0, 0, w, h], box: [(x0 - OX) / M, (OY - y0) / M, w / k / M, h / k / M], k };
}

// 平常畫人：直接對齊螢幕的點。先畫在兩倍大的小畫布（起點落在整數點上），再剛好縮成一半貼上去，等於每一點取四次平均；細線和鎖甲轉動時才不會一格亮一格暗
let cs = null, gs = null;
function show(x) {
  const t = x.getTransform(); if (Math.abs(t.b) > 1e-6 || Math.abs(t.c) > 1e-6 || t.a <= 0 || Math.abs(t.a - t.d) > t.a * 0.01) return false; const J = J0(), K1 = t.a / M, n = K1 < 1.1 ? 2 : 1, ox = t.e - OX * K1, oy = t.f - OY * K1, B = bound(J), x0 = Math.floor(B[0] * K1 + ox), y0 = Math.floor(B[1] * K1 + oy), w = Math.ceil(B[2] * K1 + ox) - x0, h = Math.ceil(B[3] * K1 + oy) - y0; if (w > 2400 || h > 2400) return false;
  if (!cs) { cs = document.createElement('canvas'); gs = cs.getContext('2d'); } if (cs.width < w * n || cs.height < h * n) { cs.width = Math.max(cs.width, w * n + 80); cs.height = Math.max(cs.height, h * n + 80); }
  gs.setTransform(1, 0, 0, 1, 0, 0); gs.clearRect(0, 0, w * n + 2, h * n + 2); gs.setTransform(K1 * n, 0, 0, K1 * n, (ox - x0) * n, (oy - y0) * n); gs.imageSmoothingQuality = 'high'; paint(gs, J); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = n > 1; x.imageSmoothingQuality = 'medium'; x.drawImage(cs, 0, 0, w * n, h * n, x0, y0, w, h); x.restore(); return true;
}

// ---------- 時間表 ----------
// 每一段都從「現在正擺著的姿勢和速度」接起，單調三次內插，不會衝過頭
function build(from, vel, t0, L) {
  let keys = L.filter(e => e[0] > t0 + 0.004); if (!keys.length) keys = [[t0 + 0.02, L[L.length - 1][1]]]; const Y = [from.slice(), ...keys.map(e => (typeof e[1] === 'string' ? K[e[1]] : e[1]).slice())], X = [t0, ...keys.map(e => e[0])], n = X.length, D = Y.map(() => new Float64Array(N));
  for (let i = 0; i < n; i++) { if (i) Y[i][at.th] = near(Y[i][at.th], Y[i - 1][at.th]); }
  for (let c = 0; c < N; c++) { const S = []; for (let i = 0; i < n - 1; i++) S.push((Y[i + 1][c] - Y[i][c]) / (X[i + 1] - X[i])); for (let i = 1; i < n - 1; i++) { const a = S[i - 1], b = S[i], h0 = X[i] - X[i - 1], h1 = X[i + 1] - X[i]; if (a * b > 0) { const w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; D[i][c] = (w1 + w2) / (w1 / a + w2 / b); } } const u = vel ? vel[c] : 0, s = S[0]; D[0][c] = u * s > 0 ? Math.sign(s) * Math.min(Math.abs(u), 3 * Math.abs(s)) : 0; }
  return { X, Y, D };
}
function sample(g, t, o) { const { X, Y, D } = g, n = X.length; let i = 0; while (i < n - 2 && t >= X[i + 1]) i++; const h = X[i + 1] - X[i], u = clamp((t - X[i]) / h, 0, 1), a = (1 + 2 * u) * (1 - u) ** 2, b = u * (1 - u) ** 2 * h, c = u * u * (3 - 2 * u), d = u * u * (u - 1) * h; for (let k = 0; k < N; k++) o[k] = a * Y[i][k] + b * D[i][k] + c * Y[i + 1][k] + d * D[i + 1][k]; }
const cat = (z, L) => z === 'head' ? L[0] : z === 'leg' ? L[2] : L[1];
function windup(z, n, E, L, foul, hv, hi) {      // E：幾秒後揮出；L：幾秒內舉好；hv：後面還要蓄力
  if (hi && (z !== 'head' || foul)) { const q = Math.max(0.141, L * 0.37); return [[q * 0.43, 'hmid'], [q, 'low'], ...windup(z, n, E - q, L - q, foul, hv).map(e => e[1] === 'kb0' ? [e[0] * 0.8, e[1]] : e).map(e => [e[0] + q, e[1]])]; }
  if (hv) return windup(z, n, E + 1, L).filter(e => e[0] <= L + 0.001).concat([[E, cat(z, ['kdeep', 'kbackD', 'kdeepL'])]]); const W = 0.085;
  if (foul) return [[L * 0.28, 'kb1'], [L * 0.6, 'kb2'], [L, 'kfbutt'], [Math.max(L + 0.05, E), 'kfpull']];
  if (z === 'chest' && n === 1) return [[L * 0.28, 'kb1'], [L * 0.6, 'kb2'], [L, 'kbutt'], [Math.max(L + 0.05, E), 'kpull']];
  if (z === 'head') return [[L * (hi ? 0.28 : 0.20), 'k1'], [L * (hi ? 0.50 : 0.46), 'k2'], [L * (hi ? 0.71 : 0.69), 'k3'], [L, 'kraise'], [Math.max(L + 0.03, E - W), 'kdeep'], [Math.max(L + 0.06, E), 'kgo']];
  if (z === 'leg') return [[L * 0.26, 'kb0'], [L * 0.53, 'kb1'], [L * 0.63, 'kb2'], [L * 0.86, 'kl3'], [L, 'kbackL'], [Math.max(L + 0.03, E - W), 'kdeepL'], [Math.max(L + 0.06, E), 'kgoL']];
  return [[L * 0.26, 'kb0'], [L * 0.53, 'kb1'], [L * 0.63, 'kb2'], [L * 0.86, 'kb3'], [L, 'kback'], [Math.max(L + 0.03, E - W), 'kbackD'], [Math.max(L + 0.06, E), 'kgoB']];
}
const CL = [11, 64], CB = [9, 75], NEAR = (k, e) => { const v = [...K[k]]; v[at.ex] = e[0]; v[at.ey] = e[1]; return v; };
function rewind(z, n, E, c) {      // 連打：從上一下的餘勢直接拉起來。c：現在的姿勢；人還正對著（不是剛揮完）就不必先轉身
  const q = E < 0.26, L = q ? Math.max(0.12, E) : Math.max(0.12, Math.min(E * 0.9, 0.62)), top = (a, b) => q ? [[L, b]] : [[L, a], [Math.max(L + 0.05, E), b]], gr = c[at.dL] > 160 && c[at.dR] < 220, bk = c[at.bk] > 0.5; if (z === 'head') return [...(gr && !bk ? [[L * 0.48, 'kw1'], [L * 0.78, 'kw2']] : [[L * 0.6, 'k3']]), ...top('kraise', 'kgo')];      // q：時間很短就直接拉到要揮出的樣子，不先停一下
  const dn = bk ? [] : gr ? [[L * 0.30, 'kd1'], [L * (q ? 0.78 : 0.75), 'kd2'], [L * (q ? 0.90 : 0.86), z === 'leg' ? 'kl3c' : 'kd3']] : [[L * 0.6, z === 'leg' ? 'kl3' : 'kb3']]; if (z === 'chest' && n === 1) return [...dn, ...top('kbutt', 'kpull')]; if (z === 'leg') return [...dn, ...top('kbackL', q ? NEAR('kgoL', CL) : 'kgoL')]; return [...dn, ...top('kback', q ? NEAR('kgoB', CB) : 'kgoB')];
}
const HIT = z => cat(z, ['kstrike', 'khitB', 'khitL']), aimed = (z, dy) => shift(HIT(z), { RY: -dy, th: dy * 0.22 });      // 對手比較高或比較低：手臂和錘一起抬高、放低
const face = dy => shift('kface', { RY: -dy });
const strike = (z, jab, dy, fc) => fc ? [[0.045, 'kfbutt'], [0.096, face(dy)]] : jab ? [[0.045, 'kbutt'], [0.096, 'kjab']] : z === 'head' ? [[0.025, 'ku1'], [0.043, 'kum'], [0.070, 'ku2'], [0.082, 'ku3'], [0.095, aimed(z, dy)]] : z === 'leg' ? [[0.032, 'ksL1'], [0.066, 'ksL2'], [0.083, 'ksL3'], [0.099, aimed(z, dy)]] : [[0.025, 'ks1'], [0.056, 'ks2'], [0.087, 'ks3'], [0.099, aimed(z, dy)]];
function after(o, D, dy) {      // 揮完之後。D：這段多長
  const { z, jab, big, up, block, beat } = o, hit = aimed(z, dy), L = [], leg = z === 'leg';
  if (jab) { if (o.face) L.push([0.06, face(dy)], [0.20, 'kfbutt']); else L.push([0.05, 'kjab'], [0.20, 'kbutt']); if (!beat) L.push([0.20 + (D - 0.22) * 0.42, 'kb2'], [0.20 + (D - 0.22) * 0.74, 'kb1'], [D - 0.02, 'step']); else L.push([0.5, 'kbutt']); return L; }
  if (block) L.push([0.02, hit], [0.085, leg ? 'ksL3' : z === 'head' ? 'ku3' : 'ks3'], [0.19, leg ? 'kcut' : 'klow'], [0.27, 'kcarry']);
  else if (leg) L.push([big ? 0.05 : 0.045, hit], [0.11, 'kpastL'], [0.18, 'kheavy'], [big ? 0.33 : 0.24, 'kheavy']);
  else if (up) L.push([0.03, hit], [0.12, 'ku3'], [0.22, 'kupper'], [0.30, 'kupper']);
  else { const q = shift(hit, z === 'head' ? { Wx: big ? 10 : 6, ta: 2, RY: -2, th: 1 } : { Wx: 3, ta: 2, RY: 3, th: -2 }), bk = K[z === 'head' ? 'kcarry' : 'kreb'], m = w => hit.map((x, i) => lerp(x, bk[i], w)); L.push([big ? 0.065 : 0.045, hit], [big ? 0.11 : 0.08, q], [big ? 0.20 : 0.15, m(z === 'head' ? 0.3 : 0.6)], [big ? 0.33 : 0.24, m(z === 'head' ? 0.5 : 1)]); }      // 頭、身（m7.4-c32）：錘頭停在打中的地方、人再壓上去一點，然後被鐵甲彈回來；不再穿過身體掉到大腿
  const t = L[L.length - 1][0], e = L[L.length - 1][1], c = z === 'head' ? 'kcarry' : 'kr1'; if (beat && !leg && !up && !block) { L.push([t + (z === 'head' ? 0.2 : 0.3), 'kcarry'], [Math.max(t + 0.4, 0.66), 'kcarry']); return L; } if (beat) { L[L.length - 1][1] = ease(e, 0.6); L.push([t + 0.06, ease(e)], [t + 0.22, 'kr1'], [Math.max(t + 0.36, 0.62), c]); return L; }
  const R = Math.max(0.16, D - t - 0.02); if (up) L.push([t + R * 0.35, 'klift']); else if (leg && !block) L.push([t + R * (R < 0.3 ? 0.55 : big ? 0.28 : 0.2), 'kr1']); if (R < 0.3) L.push([t + R, 'kcarry']); else L.push([t + R * 0.45, 'kcarry'], [t + R * 0.66, 'kr2'], [t + R * 0.84, 'kr3'], [t + R, 'step']); return L;      // 收招很短的時候只收到胸前，剩下的在待機時接著做完
}
// 挨打的頭幾格：身體先被打歪，手臂和錘慢一步
const ARM = ['RX', 'RY', 'LX', 'LY', 'zR', 'lo', 'rx', 'ry', 'rz', 'ex', 'ey', 'th', 'dR', 'dL'], keep = (r, n) => { const o = K[n].slice(); for (const k of ARM) { const a = k === 'th' ? near(r.cur[at[k]], o[at[k]]) : r.cur[at[k]]; o[at[k]] = a + (o[at[k]] - a) * 0.35; } return o; };
function hurt(r, w, big, d) { return late(r, hurt0(r, w, big, d)); }
const late = (r, L) => !(r.cur[at.RX] > 70 && r.cur[at.RY] < 90) ? L : G.A.beast ? L.map((e, i) => i > 1 ? [Math.max(e[0], 0.20 + 0.02 * i), e[1]] : [i ? 0.19 : 0.095, e[1]]) : /^(beat|rec)/.test(r.was) ? L.map((e, i) => i > 1 ? e : [i ? 0.16 : 0.075, e[1]]) : L;      // 手還伸在前面、舉得高（連打停著的時候）：放下來多給幾格，手臂才不會一格甩過去（m7.4-c32）
function hurt0(r, w, big, d) {
  if (w === 'head') return [[0.06, keep(r, big ? 'reel' : 'hithead')], [0.14, big ? 'reel' : 'hithead'], ...(big ? [[d * 0.36, 'reel'], [d * 0.60, 'stagger'], [d * 0.82, 'jolt']] : [[d * 0.50, blend('hithead', 'jolt', 0.3)], [d * 0.78, 'jolt']]), [d, 'step']];
  if (w === 'leg') return [[0.06, keep(r, 'fold')], [0.14, 'burn'], [d * 0.55, shift('burn', { Wy: 6, ta: 3 })], [d * 0.82, 'fold'], [d, 'step']];
  return [[0.06, keep(r, big ? 'jolt' : 'hitbody')], [0.13, big ? 'reel' : 'hitbody'], [d * (big ? 0.5 : 0.54), big ? 'stagger' : 'hitbody'], [d * 0.8, big ? 'jolt' : 'fold'], [d, 'step']];
}
const FALL = r => [[0.06, keep(r, 'jolt')], [0.13, 'fall'], [0.20, 'drop'], [0.25, 'seat'], [0.32, 'lean'], [0.40, 'prop'], [0.50, 'flat'], [0.54, 'flatUp'], [0.58, 'flat']], RISE = [[0.06, 'flat'], [0.18, 'prop'], [0.29, 'seat'], [0.38, 'tuck'], [0.50, 'kneelB'], [0.62, 'kneel'], [0.65, 'kneel'], [0.78, 'rise'], [0.90, 'stand'], [1.04, 'step']];
const knock = (d, z) => [...(z === 'head' ? [[0.03, shift('ku3', { th: 6 })], [0.09, 'kupper'], [0.17, 'kknock']] : [[z === 'leg' ? 0.07 : 0.045, 'klow'], [0.13, 'klift'], [0.21, 'kknock']]), [Math.max(0.26, d * 0.52), shift('kknock', { ta: 4, Wx: 4, RY: 6 })], [Math.max(0.32, d * 0.68), 'kcarry'], [Math.max(0.37, d * 0.80), 'kr2'], [Math.max(0.42, d * 0.91), 'kr3'], [Math.max(0.46, d), 'step']];
// 正舉著高位橫架時被打斷：手臂先從外側繞下來（hmid），再接原本的反應，不貼著肩膀硬翻
const high = r => r.was === 'idlehigh' && r.cur[at.RY] < 30, ARMR = ['RX', 'RY', 'zR', 'rx', 'ry', 'rz'];
function down(r, L) {
  if (!high(r)) return L; const to = typeof L[1][1] === 'string' ? K[L[1][1]] : L[1][1], m = to.map((x, i) => lerp(r.cur[i], x, .45)); for (const k of ARMR) m[at[k]] = K.hmid[at[k]]; m[at.on] = to[at.on];
  return [[0.095, m], [Math.max(0.20, L[1][0]), L[1][1]], ...L.slice(2)];
}
const opened = () => [[0.066, 'hmid'], [0.155, 'k1'], [0.25, 'kknock']];      // 高位橫架被打開：錘從身前被彈回去
const GB = () => typeof Guard !== 'undefined' && !Guard.OFF ? Guard : null;
// 這一刻是哪一段：回傳 [代號, 這一段的時間, 產生時間表]
function which(r, v, f, el, s) {
  const A = G.A, z = f.target, n = f.n, t = f.t, i = v.i, up = A.phase === 'down' ? A.t - A.phT - v.lag - AR.BEAT * 2 : -1;
  if (f.st === 'down') return up >= 0 ? ['rise', up, () => RISE] : ['fall', el, () => down(r, FALL(r))];
  if (f.st === 'wind' || f.st === 'charge') {
    if (f.st === 'charge') return ['charge' + f.atkId, t, () => [[Math.max(0.05, f.dur - 0.17), cat(z, ['kdeep', 'kbackD', 'kdeepL'])], [f.dur, cat(z, ['kgo', 'kgoB', 'kgoL'])]]];
    if (r.id === 'L' + f.atkId + z) return [r.id, A.t - r.base, () => []]; if (n > 0) return ['L' + f.atkId + z, t, () => rewind(z, n, f.dur, r.cur)];
    return ['wind' + f.atkId + z, t, () => { const E = f.dur - t, sw = r.was.startsWith('wind') && E < 0.72, L = clamp(sw ? E * 0.72 : Math.min(E * 0.88, E - 0.072), 0.10, 0.56); const w = GB() && GB().wound(r, z, n, E, f.foul, e => windup(z, n, e, Math.min(L, e - 0.05), f.foul, f.b && f.b.heavy)); return (w || (sw || r.cur[at.dL] > 160 && r.cur[at.dR] < 220 ? rewind(z, n, E, r.cur) : windup(z, n, E, L, f.foul, f.b && f.b.heavy, r.was === 'idlehigh' && r.cur[at.RY] < 60))).map(e => [e[0] + t, e[1]]); }];
  }
  if (f.st === 'swing') return ['swing' + v.swing, t, () => { const a = v.aim || { k: 0 }; const fc = r.jab && f.foul; r.dy = fc ? clamp((a.k * (spots.face.tip[0] - spots.face.hip[0])) * M, -46, 46) : z === 'head' && !G.A.beast && !r.jab ? clamp(a.k * (spots.head.tip[0] - spots.head.hip[0]) * M * 0.7, -12, 26) : clamp(a.k * 57, -12, 12); return strike(z, r.jab, r.dy, fc); }];
  if (f.st === 'beat' && f.b && f.b.bt !== null && t > 0.17) return ['L' + f.atkId + z, A.t - (r.id === 'L' + f.atkId + z ? r.base : A.t), () => rewind(z, n + 1, Math.max(0.1, etaOf(f) - AR.SWING), r.cur)];
  const ko = A.phase !== 'fight' && A.fallen === 1 - i && !A.judged && !!v.aim, end = (D, beat) => after({ z: r.z, jab: r.jab, face: r.face, big: r.big, up: r.up, block: G.rt - v.stopFx < 0.5, beat }, D, r.dy || 0);
  if (f.st === 'rec' && /^(beat|L|off)/.test(r.id)) return ['off' + v.swing, t, () => [[f.dur + 0.05, 'kr2']]];      // 連打沒接上：從剛才停著的地方收回來
  if (f.st === 'rec') return ['rec' + v.swing, t, () => end(f.dur)]; if (f.st === 'beat') return ['beat' + v.swing, t, () => end(9, true)];
  if (f.st === 'parried' || f.st === 'stun' && v.hurt === 'break') return ['knock' + f.st + Math.round(f.dur * 20), t, () => GB() && GB().broken(r) ? [...GB().broken(r), ...knock(f.dur, 'head').slice(3)] : high(r) ? [...opened(), ...knock(f.dur, 'head').slice(3)] : knock(f.dur, r.z)];
  if (f.st === 'stun') return ['stun' + r.hn, el, () => (GB() ? GB().flinch : (_, L) => L)(r, down(r, hurt(r, v.hurt === 'head' ? 'head' : v.hurt === 'leg' ? 'leg' : 'chest', v.hurt === 'head' ? v.lean > 1.4 || v.hurtHv : A.beast && v.hurt !== 'leg' || v.hurtHv && !!A.beast, f.dur)))];
  if (f.st === 'idle' && ko && el < 0.6 && /^(swing|ko)/.test(r.id)) return ['ko' + v.swing, el, () => end(0.62)];
  if (A.judged && el < 0.32 && r.jab && /^(swing|judged)/.test(r.id)) return ['judged', el, () => { const q = r.face ? face(r.dy || 0) : 'kjab'; return [[0.06, q], [0.4, q]]; }];
  if (f.st === 'step') return ['back', t, () => [...(GB() && GB().retreat(r) ? GB().retreat(r) : GB() && GB().mine(r) ? [[0.075, 'gO'], [0.17, 'low2']] : high(r) ? [[0.072, 'hmid'], [0.177, 'low2']] : [[0.10, 'low2']]), [0.26, 'low2'], [0.42, 'low']]];
  if (f.st === 'gasp') return ['gasp', 0, () => [[t + 0.16, 'hitbody']]];
  if (A.phase === 'over' && A.winner === i && el > 0.9) return ['won', el, () => [[el + 0.30, 'stand'], [el + 0.75, 'won']]];
  const gb = f.st === 'idle' && GB() && GB().idle(r, v, f); if (gb) return gb;      // 對手拿劍時的擋頭與彈反（js/guard.js）
  const p = GB() && GB().use() && !(A.beast && (v.zlow && (f.guard || s.p === 'kneel' || s.p === 'fold') || s.p === 'kneel')) ? 'step' : v.zlow && (f.guard || s.p === 'kneel' || s.p === 'fold') || s.p === 'kneel' ? 'guardL' : s.p === 'low' || s.p === 'high' ? s.p : 'step'; return ['idle' + p, A.t, () => {      // 兩手的前後順序和要去的守勢不同時，先走一段換手，不在一兩格裡硬翻
    const c = r.cur, T = A.t, butt = c[at.dL] > c[at.dR] + 4, kn = r.was === 'idleguardL' && c[at.th] < -45, hi = r.was === 'idlehigh' && c[at.RY] < 60, at0 = (...L) => L.map(e => [T + e[0], e[1]]), up = (a, b) => p === 'high' ? [[lerp(a, b, 0.6), 'hmid'], [b, p]] : [[b, p]];
    const gd = GB() && GB().drop(r, p, T); if (gd) return gd;
    if (p === 'guardL') return hi ? at0([0.08, 'hmid'], [0.20, 'gmid'], [0.26, p]) : butt ? at0([0.20, p]) : at0([0.10, 'gmid'], [0.22, p]);
    if (kn) return p === 'high' ? at0([0.07, 'gmid'], [0.205, 'hmid'], [0.365, p]) : at0([0.11, 'gmid'], [0.26, p]);
    if (c[at.bk] > 0.5) return at0([0.15, 'kb2'], [0.28, 'kb1'], ...up(0.28, 0.45));
    if (butt && c[at.dR] < 220) return p === 'step' ? c[at.dL] > 150 ? at0([0.14, 'kr2'], [0.27, 'kr3'], [0.42, p]) : at0([0.13, 'kr3'], [0.28, p]) : at0([0.11, 'kr2'], [0.19, 'kr3'], ...up(0.19, 0.37));
    if (p === 'step') return c[at.dR] < 220 ? at0([0.13, 'kr3'], [0.28, p]) : hi ? at0([0.088, 'hmid'], [0.229, p]) : at0([0.22, p]);
    if (c[at.dR] < 200) return at0([0.10, 'kr3'], ...up(0.10, 0.285));
    return hi && p === 'low' ? at0([0.072, 'hmid'], [0.177, p]) : at0(...up(0, 0.166)); }];
}
// ---------- 腳：踩住就不動；身體離太遠才抬起來踏一步，一次一隻（出手、被打退時快一點） ----------
function plant(v, f, dt) {
  const r = v.mr; if (!r) return; const free = r.cur[at.pl] < 0.6, want = [r.cur[at.aRx], r.cur[at.aLx]].map(q => v.x + v.d * (q - OX) / M), quick = v.brace || f.st === 'swing' || f.st === 'stun' || f.st === 'step' || f.st === 'parried' || f.st === 'down';
  if (!r.ft || r.ft.some((q, i) => Math.abs(q.x - want[i]) > 1.6)) r.ft = want.map(x => ({ x, t: 9, dur: 1, from: x, up: 0 }));
  if (dt > 0) { r.pv = lerp(r.pv || 0, clamp((v.x - (r.px === undefined ? v.x : r.px)) / dt, -6, 6), 0.35); r.px = v.x; } const F = r.ft, ah = clamp((r.pv || 0) * 0.07, -0.16, 0.16), bk = (r.pv || 0) * v.d < 0; want[bk ? 0 : 1] += bk ? clamp(ah, -0.08, 0.08) : ah * (f.st === 'swing' ? 1 - smooth(0.03, 0.07, f.t) : 1); if (free) { r.free = 1; F.forEach((q, i) => { q.x = want[i]; q.t = 9; q.dur = 1; q.up = 0; }); } else {
    if (r.free) r.free = 0; const e = F.map((q, i) => want[i] - q.x), mv = F.map(q => q.t < q.dur), fast = Math.abs(r.pv) > 1.2, fwd = (fast ? r.pv : e[0] + e[1]) * v.d > 0, lead = fwd ? 1 : 0;      // 人移動得快：腳先踏到身體要去的地方，前一隻踏到一半另一隻就跟上，膝蓋才不會被身體壓過去
    for (const i of [lead, 1 - lead]) { const q = F[i], o = 1 - i; if (mv[i]) continue; const far = Math.abs(e[i]), lim = quick ? 0.05 : 0.075; if (far < lim) continue; if (mv[o] && !(far > 0.16 && F[o].t > F[o].dur * (quick ? 0.35 : 0.6)) && !(fast && far > 0.09 && F[o].t > F[o].dur * 0.45) && far < 0.30) continue; q.from = q.x; q.t = 0; q.dur = quick ? 0.085 : fast ? 0.10 : clamp(0.12 + far * 0.18, 0.13, 0.20); q.h = clamp(7 + far * 55, 9, 30); mv[i] = true; }
    F.forEach((q, i) => { q.land = false; if (q.t < q.dur) { q.t += dt; q.land = q.t >= q.dur; const u = clamp(q.t / q.dur, 0, 1); q.x = lerp(q.from, want[i], u * u * (3 - 2 * u)); q.up = u >= 1 ? 0 : Math.max(1.5, q.h * Math.sin(Math.PI * u)); } else q.up = 0; });
  }
  pose(v); if (!r.free) { let again = false; r.J.F.forEach((p, i) => { const q = F[i], x = v.x + v.d * (p[0] - OX) / M; if (Math.abs(x - q.x) < 0.004) return; if (q.t >= q.dur) { q.from = x; q.t = 0; q.dur = quick ? 0.085 : 0.14; q.h = 9; again = true; } if (q.up < 6) { q.up = 6; again = true; } q.x = x; }); if (again) pose(v); }      // 腿不夠長、腳被帶著走：不在地上拖，馬上抬起來踏過去
}
// 把腳的世界位置帶進骨架，算出這一格的關節
function pose(v) {
  const r = v.mr, F = r.ft, c = r.cur, feet = !F || r.free ? null : F.map((q, i) => [OX + (q.x - v.x) * v.d * M, c[i ? at.aLy : at.aRy] - q.up]); r.J = solve(c, feet, feet ? r.lift || 0 : 0); r.vx = v.x; r.im = null;
}
// 被龍頂退 e 公尺：還在半空、這一格才落地的腳跟著退（踩住的不動），不然腳一直插在龍的位置，人會被一路往後推
function shove(v, e) { const F = v.mr.ft; if (F && !v.mr.free) for (const q of F) if (q.t < q.dur || q.land) { q.x -= v.d * e; q.from -= v.d * e; } pose(v); }
// ---------- 每格更新 ----------
const now = new Float64Array(N), DEEP = ['Wx', 'Wy', 'ta', 'ha'];
function step(v, f, s, el) {
  const r = v.mr, A = G.A, dt = clamp(A.t - r.t, 0, 0.1); r.t = A.t; if (f.st === 'stun' && (r.st !== 'stun' || f.t < r.ftm)) r.hn = (r.hn || 0) + 1; r.st = f.st; r.ftm = f.t;
  if (f.st === 'swing') { r.z = f.foul ? 'chest' : f.target; r.jab = !!(v.kind && v.kind.jab); r.face = r.jab && f.foul; r.big = f.heavy || f.n === 3; r.up = f.n === 2 && f.target === 'chest'; }
  const [id, t, mk] = which(r, v, f, el, s); if (id !== r.id) { r.base = A.t - t; r.was = r.id; r.id = id; if (r.J && r.cur[at.on] > 0.99) for (const [k, i] of [['LX', 0], ['LY', 1]]) { r.cur[at[k]] = r.J.gL[i] - r.J.sL[i]; r.vel[at[k]] = 0; if (r.raw) r.raw[at[k]] = r.cur[at[k]]; } if (/^(stun|fall)/.test(id)) r.cur[at.on] = r.raw[at.on] = 0; r.seg = build(r.cur.slice(), r.vel, t, mk()); r.new = A.t; } sample(r.seg, t, now);      // 前手放開時從柄上現在的位置離開；挨打就在那一格放手，不被柄扯著走
  const raw = now.slice();
  // 活著的感覺：呼吸、重心晃動、繃緊時微微發抖；全部加在腰和軀幹的角度上，手腳長度不變，腳還是踩住
  const wd = /^(wind|charge|L)/.test(id), calm = smooth(0, 0.25, A.t - r.new) * (/^(wind|charge|L|idle|gasp|back|won)/.test(id) ? 1 : 0), fk = f.st === 'wind' && f.b && f.b.feint > 0, q = G.rt, z = 1 - Math.exp(-dt * 14); r.k = calm < r.k ? Math.max(calm, r.k - dt * 8) : Math.min(calm, r.k + dt * 5);
  const tired = tiredOf(f), to = wd ? fk ? [0, 0, 2.6 * Math.sin(q * 27), 2 * Math.sin(q * 19)] : [5 * Math.sin(q * 2.9), 2.2 * Math.sin(q * 4.1), 1.6 * Math.sin(q * 2.9 + 0.6), 0.8 * Math.sin(q * 4.1)] : [1.5 * Math.sin(q * 1.3), (1.6 + 2.6 * tired) * Math.sin(q * (2.6 + 2.2 * tired)), (0.7 + tired) * Math.sin(q * (2.6 + 2.2 * tired) + 0.7), 0.8 * Math.sin(q * 1.3 + 1)];
  DEEP.forEach((k, i) => { r.live[i] += (to[i] * r.k - r.live[i]) * z; now[at[k]] += r.live[i]; }); if (v.jolt && f.st !== 'stun' && f.st !== 'down') now[at.ta] -= 7 * v.jolt.a * Math.exp(-v.jolt.t * 12);
  if (dt > 0) for (let i = 0; i < N; i++) r.vel[i] = clamp((raw[i] - r.raw[i]) / dt, -9e3, 9e3); r.raw = raw; r.cur = now.slice(); r.wd = wd; r.lift = clamp((r.lift || 0) + (/^(wind|charge|swing|down)/.test(f.st) || A.t - r.new < 0.05 && f.st !== 'idle' || v.brace ? -dt * 14 : dt * 8), 0, 1); pose(v);
}
// ---------- 給 foot.js 的「姿勢」：只有一個，關節與圖都照現在的樣子算 ----------
const mx = x => (x - OX) / M, my = y => (OY - y) / M, me = () => G.V.f[0].mr || last, J0 = () => { const v = G.V.f[0], r = me(); if (v.mr === r && r.vx !== v.x) pose(v); return r.J; }, pq = q => [mx(q[0]), my(q[1])]; let last = null;
const POSE = {
  whole: 1, get rear() { const f = G.A.f[0]; return me().wd || G.V.f[0].st === 'swing' ? portrait && !f.foul ? { head: 0.95, chest: 1.25, leg: 1.10 }[f.target] : 0.88 : 0; },
  get hip() { return pq(J0().W); }, get head() { const J = J0(); return pq(add(J.neck, rot(2, -44, J.v[at.ha]))); }, get chest() { const J = J0(); return pq(add(J.t, rot(12, -62, J.v[at.ta]))); }, get sh() { return pq(J0().sR); }, get tip() { const r = me(), J = J0(); return pq(r.jab && /^(swing|rec|beat|judged)/.test(r.id) ? J.butt : J.H); }, get grip() { return pq(J0().gR); }, get hand() { return pq(J0().gR); }, get ang() { return J0().v[at.ha] * D2; },
  get bf() { const J = J0(); return mx(J.aR[0]) - 0.04; }, get ff() { return mx(J0().aL[0]) + 0.10; }, get img() { return shot(me()).im; }, get src() { J0(); return shot(me()).src; }, get box() { J0(); return shot(me()).box; }, crown: () => { const J = J0(), p = pq(add(J.neck, rot(-4, -104, J.v[at.ha]))), h = pq(J.W); return [p[0] - h[0], p[1] - h[1]]; } };
const spot = n => { const J = solve(K[n]); return { tip: pq(n === 'kjab' ? J.butt : J.H), hip: pq(J.W), head: pq(J.neck), bf: mx(J.aR[0]), ff: mx(J.aL[0]) }; };
const spots = OFF ? {} : { face: spot('kface'), head: spot('kstrike') };
let want = '', state = 0;
async function load(c) {      // c：頭、身、腿的代號，例 lhm
  want = c; const need = [...new Set([...c].map(q => KIND[q])), 'iron']; await Promise.all(need.map(async n => { if (!IMG[n]) { const q = await Skin.twice(() => Skin.pic('fight/maul-' + n)); const e = document.createElement('canvas'); e.width = q.width; e.height = q.height; e.getContext('2d').drawImage(q, 0, 0); IMG[n] = e; } })); if (want !== c) return; kit = [...c].map(q => KIND[q]); ok = true; for (const n in spins) if (!kit.includes(n)) delete spins[n]; spin(kit[1]); for (const n in IMG) if (!need.includes(n)) delete IMG[n];
}
if (!OFF && typeof Chop !== 'undefined') {
  const sheet0 = Skin.sheet, table0 = Skin.table; Skin.sheet = async (n, c) => { const [e] = await Promise.all([sheet0(n, c), n === 'hammer' ? load(c).catch(() => { ok = false; }) : null]); return e; };      // 和原本的圖一起抓；抓不到就照原本的畫
  Skin.table = w => { const o = table0(w); if (w === 'hammer') { o['+maul'] = POSE; for (const [k, n] of [['+mhead', 'kstrike'], ['+mchest', 'khitB'], ['+mleg', 'khitL'], ['+mjab', 'kjab'], ['+mface', 'kface']]) o[k] = spot(n); } return o; };
  const mine = (v, f) => v.i === 0 && f.weapon === 'hammer' && ok && want === Skin.code() && !!Foot.table(Foot.skin(0, 'hammer'))['+maul'], kind0 = Chop.kind, after0 = Chop.after, whole0 = Chop.whole;
  Chop.kind = (v, f) => { kind0(v, f); if (v.mr) v.kind = { ...v.kind, hit: v.kind.jab ? f.foul ? '+mface' : '+mjab' : '+m' + (f.foul ? 'chest' : f.target), ...G.A.beast && v.kind.jab ? { past: 0.27, pastG: 0.27 } : v.kind.jab && f.foul ? { past: -0.08, pastG: -0.08 } : {} }; };      // 龍的肚子往後收，錘尾比較低，要多踏一點才戳得到
  Chop.whole = (v, f) => { if (!mine(v, f)) { if (v.mr) v.mr = null; return whole0 ? whole0(v, f) : false; } if (!v.mr) { const c = K.step.slice(); v.mr = last = { id: '', seg: null, cur: c, raw: c.slice(), vel: new Float64Array(N), t: G.A.t, live: [0, 0, 0, 0], k: 0, new: G.A.t, base: 0, ft: null }; v.mr.J = solve(c); } return true; };
  Chop.after = (s, v, f, el) => {
    if (after0) after0(s, v, f, el); const r = v.mr; if (!r) return; const far = v.aim ? v.aim.l : 0; step(v, f, s, el); if (f.st !== 'stun' && f.st !== 'down') v.age = 0;
    s.p = '+maul'; s.hx = s.hy = s.ex = s.ey = s.k = s.rot = s.arm = s.bend = s.gx = s.gy = 0; s.to = null; s.r = 30; s.still = false; if (f.st === 'down') s.l = 0;
    if (f.st === 'swing') { s.l = lerp(Math.min(0.04, far), far, smooth(0, 0.085, f.t)); s.vr = 26; } else if (r.wd) { s.l = f.st === 'beat' || f.n ? lerp(far, 0.04, smooth(0, 0.35, G.A.t - r.base)) : Math.min(s.l, 0.04); s.vr = 9; }
    else if (/^(rec|beat|ko)/.test(r.id)) { const D = f.st === 'beat' ? 1 : f.dur || 0.6; s.l = far * (1 - smooth(D * 0.42, D * 0.95, f.t)); s.vr = 9; }
  };
}
// ---------- 量測（tools/beast/bones.mjs）：把每塊零件換成座標漸層圖，單獨畫出來，看它是不是原來的大小；再看相鄰兩塊在關節有沒有錯開 ----------
const NAME = { UR: '後上臂', FR: '後前臂', UL: '前上臂', FL: '前前臂', HL: '前手', TR: '後大腿', SR: '後小腿', TL: '前大腿', SL: '前小腿', torso: '軀幹', turn: '軀幹', head: '頭', iron: '兵器' };
const api = { bare: 0, edge, edgeOf, key3, K, WARN, OFF, solve, paint, show, order, PART, spun, place, plant, pose, shove, bound, IMG, at, N, on: v => !!v.mr && v.p === '+maul', NAME, get kit() { return kit; }, set kit(k) { kit = k; }, load, blend, build, sample, windup, rewind, strike, after, RISE, FALL, J: J0, T, M, OX, OY }; return api;      // bare：畫的時候不畫錘（量身體用）
})();
if (typeof window !== 'undefined') window.Hammer = Hammer;
