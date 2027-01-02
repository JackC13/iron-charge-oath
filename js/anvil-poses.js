'use strict';
// ---------- 黑砧的關鍵姿勢：一律照舊圖量（座標同 js/anvil-rig.js） ----------
// W 皮帶扣、C 領口下緣、hd 面甲鉚釘、ha 頭的角度、pa 骨盆角度、k 膝、a 踝、f 腳掌（R＝靠鏡頭那側的後手後腳，L＝另一側）、s 肩、H 錘頭、th 錘柄朝哪（度，逆時針）、
// dR dL 兩手離錘頭多遠、yaw 錘往鏡頭轉多少（0＝朝前、90＝朝鏡頭、180＝朝後）、roll 錘在手裡翻面、h z 手肘往哪彎與手腕深淺、bl 看得到的柄長、on 前手在不在柄上（0＝放開，改用 wL 手腕位置與 wa 手掌方向）、by 各部位用哪張舊圖、od 前後順序
const AnvilPoses = (() => {
if (typeof Rig === 'undefined') return null;
const T = window.ANVIL, OD = {
  A: ['body', 'LU', 'LF', 'RU', 'ham', 'LH', 'RF', 'RH'], M: ['LU', 'LF', 'body', 'ham', 'LH', 'RU', 'RF', 'RH'], S: ['LF', 'body', 'ham', 'LH', 'RU', 'RF', 'RH'], B: ['body', 'RU', 'RF', 'ham', 'RH', 'LU', 'LF', 'LH'], G: ['body', 'LU', 'LF', 'LH', 'RU', 'ham', 'RF', 'RH'], F: ['LU', 'LF', 'LH', 'body', 'RU', 'ham', 'RF', 'RH'] };
// 完整的手臂（m7.4-c32）：舊圖裡被身體遮住的手臂，切下來只有半截，轉到別的角度就像斷掉。這幾個姿勢改用切得完整的那幾塊；左手借右手的（同一套鐵甲），不用新圖
for (const [n, k, q] of [['full', 'LU', 'heavy.RU'], ['full', 'LF', 'sweep.RF'], ['full', 'RU', 'heavy.RU'], ['full', 'RF', 'sweep.RF']]) T.P[n + '.' + k] = T.P[q];
OD.N = ['body', 'LU', 'LF', 'ham', 'LH', 'RU', 'RF', 'RH'];
const LEGS = ['kR', 'aR', 'fR', 'kL', 'aL', 'fL'], K = {}, joints = n => T.B[n] ? T.B[n].j : K[n], legs = n => { const o = {}; for (const k of LEGS) o[k] = joints(n)[k]; return o; };
// by：'身體 後手 前手'；只有一個字的部位照後面的補（後手＝RU/RF/RH、前手＝LU/LF/LH，用 / 分開）
function key(n, base, by, od, o) {
  const j = joints(base), q = { bl: 366, on: 1, yaw: 0, roll: 0, hR: [-40, 40, 58], zR: 5, hL: [10, 50, -30], zL: 20, ...j, ...o }, [b, r, l] = by.split(' '), a = { body: b }; r.split('/').forEach((v, i, L) => { for (const k of L.length > 1 ? [i] : [0, 1, 2]) a['R' + 'UFH'[k]] = v; }); l.split('/').forEach((v, i, L) => { for (const k of L.length > 1 ? [i] : [0, 1, 2]) a['L' + 'UFH'[k]] = v; });
  if (/^(step|hit|fold|back)$/.test(a.LU)) a.LU = 'full';
  q.by = a; q.od = od; if (q.on === 1 && !o.wL) q.wL = null; for (const k in q) if (Array.isArray(q[k])) q[k] = q[k].slice(); K[n] = q;
  if (o.st) { const J = Rig.solve(q, Object.fromEntries(Object.entries(a).map(([k, v]) => [k, { a: v, b: v, w: 0 }]))); for (const [h, l] of [['R', 181], ['L', 170]]) q['z' + h] = Math.sqrt(Math.max(0, (l * 0.975) ** 2 - (J['w' + h][0] - q['s' + h][0]) ** 2 - (J['w' + h][1] - q['s' + h][1]) ** 2)); }      // st：手臂差不多伸直，畫面上短是因為朝著鏡頭
}
const sh = (n, d) => { const q = joints(n), o = {}; for (const k in d) o[k] = Array.isArray(d[k]) ? [q[k][0] + d[k][0], q[k][1] + d[k][1]] : d[k]; return o; };      // 舊圖在遊戲裡演出時整個人往後坐、往前壓的量（量自舊版的那一格）
// ---- 站姿、架式
key('step', 'step', 'step step step', 'A', { sR: [207, 210], sL: [326, 212], H: [461, 215], th: 28.8, dR: 274, dL: 108, hR: [-60, 0, 57], zR: 7, hL: [-6, 20, -14], zL: 54 });
key('low', 'front', 'front step step', 'A', { ...sh('front', { W: [5, 0], C: [2, 0], hd: [2, 0], kR: [0, -1], aR: [1, -1] }), sR: [215, 226], sL: [334, 226], H: [484, 264], th: 19.6, dR: 306, dL: 104, hR: [-60, 0, 57], zR: 7, hL: [-6, 20, -14], zL: 50 });
key('high', 'front', 'front high high', 'A', { sR: [226, 212], sL: [342, 235], H: [504, 195], th: 2.2, dR: 308, dL: 102, hR: [-50, 34, 42], zR: 48, hL: [40, 70, -10], zL: 5 });
// ---- 打頭
key('raise', 'raise', 'raise raise raise', 'A', { ...sh('raise', { W: [-17, 9], C: [-27, 3], hd: [-32, -6], kR: [-8, 4], kL: [-7, 4] }), sR: [196, 215], sL: [312, 224], H: [72, 77], th: 135.5, dR: 111, dL: 279, hR: [-60, 20, 56], zR: 3, hL: [40, 45, -62], zL: -23 });
key('deep', 'raise', 'raise raise raise', 'A', { ...sh('raise', { W: [-11, 17], C: [-7, 21], hd: [-4, 22], kR: [-6, 6], kL: [-5, 6], ha: 14 }), sR: [188, 238], sL: [305, 245], H: [57, 100], th: 136.5, dR: 111, dL: 279, hR: [-60, 20, 56], zR: 3, hL: [40, 45, -62], zL: -23 });
key('upper', 'upper', 'upper upper full/full/sweep', 'N', { sR: [226, 214], sL: [335, 222], H: [508, 58], th: 60, dR: 146, dL: 205, hR: [-10, 10, 60], zR: 20, hL: [20, 80, -30], zL: 20, bl: 268 });
key('strike', 'sweep', 'sweep sweep full/full/sweep', 'N', { ...sh('sweep', { W: [14, -5], C: [12, -9], hd: [9, -15], kR: [9, -2], kL: [12, -2], aR: [8, 0], aL: [8, 0] }), sR: [261, 235], sL: [340, 232], H: [598, 193], th: 22, dR: 178, dL: 232, hR: [-5, 28, 58], zR: 35, hL: [-20, 60, -33], zL: 32, bl: 268 });
key('cut', 'sweep', 'sweep heavy full/full/sweep', 'N', { ...sh('sweep', { W: [6, 0], C: [12, 6], hd: [18, 6], ha: 17, kR: [4, 0], kL: [6, 0], aR: [4, 0], aL: [4, 0] }), sR: [270, 250], sL: [350, 258], H: [545, 432], th: -26.6, dR: 172, dL: 228, hR: [-5, 15, 42], zR: 5, hL: [10, 50, -30], zL: 20, bl: 268 });
key('heavy', 'heavy', 'heavy heavy full/full/sweep', 'N', { ...sh('heavy', { W: [6, 15], C: [18, 15], hd: [30, 15], kR: [1, 6], kL: [7, 7], aR: [5, 0], aL: [5, 0], ha: 35 }), sR: [306, 295], sL: [379, 303], H: [564, 528], th: -31, dR: 178, dL: 232, hR: [-5, 15, 42], zR: -2, hL: [20, 40, -30], zL: 20, bl: 268 });
// ---- 打身
key('back', 'back', 'back back back', 'B', { sR: [203, 218], sL: [322, 217], H: [-16, 349], th: 8.6, yaw: 180, dR: 124, dL: 259, hR: [-20, 40, 60], zR: 20, hL: [60, 60, 10], zL: 8, bl: 310 });
key('butt', 'front', 'front step full/full/butt', 'B', { ...sh('front', { W: [5, 0], C: [2, 0], hd: [2, 0], kR: [0, -1], aR: [1, -1] }), sR: [215, 226], sL: [344, 222], H: [86, 356], th: 11.5, yaw: 180, dR: 109, dL: 262, hR: [-60, 0, 57], zR: 10, hL: [-60, 50, 10], zL: 30 });      // 前手離柄尾 104 點（44 公分）：柄尾要露出一大截，才看得出是用柄尾戳（舊圖只露 28 公分，被拳頭蓋掉一半）
key('hitB', 'strike', 'sweep heavy/sweep/sweep full/full/sweep', 'N', { ...sh('strike', { C: [2, 6], hd: [5, 7], ha: 16 }), sR: [266, 242], sL: [346, 240], H: [607, 268], th: 8, dR: 178, dL: 232, hR: [-5, 28, 58], zR: 28, hL: [-10, 55, -33], zL: 30, bl: 268 });
// ---- 被招架
key('knock', 'hit', 'hit knl high', 'M', { W: [275, 322], C: [245, 238], hd: [215, 162], ha: 3, kR: [235, 468], aR: [200, 575], kL: [367, 415], aL: [388, 540], fL: -18, sR: [192, 232], sL: [288, 206], H: [296, 60], th: 99.8, dR: 173, dL: 107, hR: [-10, 80, 30], zR: 10, hL: [70, 50, -20], zL: 5, bl: 259 });
// ---- 挨打：頭
key('jolt', 'raise', 'hit step hit', 'G', { C: [256, 240], hd: [203, 168], ha: -17, sR: [187, 250], sL: [298, 222], fL: 14, H: [327, 378], th: 7, dR: 184, bl: 262, dL: 80, hR: [-22, 0, 60], zR: 10, on: 0, st: 1, wL: [366, 342], wa: 58, hL: [20, 40, -30], zL: 10 });
key('hithead', 'hit', 'hit step hit', 'G', { sR: [170, 238], sL: [283, 205], H: [312, 487], th: -31, dR: 180, bl: 254, dL: 80, hR: [-22, 0, 60], zR: 5, on: 0, st: 1, wL: [372, 305], wa: 45, hL: [-10, 40, -30], zL: 10 });
key('reel', 'hit', 'hit step hit', 'G', { ...sh('hit', { W: [-2, 2], C: [-5, 9], hd: [-14, 10] }), ha: -31, sR: [160, 246], sL: [274, 212], H: [300, 500], th: -35, dR: 184, bl: 258, dL: 80, hR: [-22, 0, 60], zR: 5, on: 0, st: 1, wL: [378, 262], wa: 28, hL: [-10, 40, -30], zL: 10 });
key('stagger', 'sweep', 'hit step hit', 'G', { C: [258, 252], hd: [212, 180], ha: -16, sR: [190, 256], sL: [299, 236], fL: 14, H: [305, 505], th: -29, dR: 184, bl: 258, dL: 80, hR: [-22, 0, 60], zR: 5, on: 0, st: 1, wL: [366, 372], wa: 62, hL: [30, 20, -30], zL: 10 });
// ---- 挨打：身
key('fold', 'raise', 'fold step hit/fold/fold', 'G', { W: [272, 344], C: [316, 262], hd: [326, 190], ha: 17, sR: [250, 224], sL: [350, 246], H: [458, 288], th: 17, dR: 226, bl: 300, dL: 90, hR: [-60, -10, 40], zR: 10, on: 0, wL: [312, 335], wa: 190, hL: [60, 30, -10], zL: 25 });
key('hitbody', 'fold', 'fold step fold', 'G', { sR: [262, 222], sL: [362, 262], H: [452, 418], th: -17.6, dR: 222, bl: 306, dL: 90, hR: [-60, -10, 30], zR: 5, on: 0, wL: [317, 342], wa: 193, hL: [60, 20, -10], zL: 20 });
// ---- 倒地、躺平、起身
key('fall', 'hit', 'hit step hit', 'G', { ...sh('hit', { W: [4, 24], C: [-8, 34], hd: [-22, 36], kR: [2, 8], kL: [8, 2], aL: [14, -4] }), ha: -34, fL: -28, sR: [156, 272], sL: [272, 236], H: [304, 520], th: -35, dR: 184, bl: 258, dL: 80, hR: [-22, 0, 60], zR: 5, on: 0, st: 1, wL: [374, 286], wa: 20, hL: [-10, 40, -30], zL: 10 });
key('sit', 'sit', 'sit step hit', 'G', { sR: [212, 325], sL: [330, 326], H: [272, 566], th: -38.7, dR: 170, bl: 246, dL: 80, hR: [-22, 0, 60], zR: 10, on: 0, st: 1, wL: [404, 426], wa: 48, hL: [-10, 60, -30], zL: 10 });
key('prop', 'flat', 'flat step hit', 'G', { C: [206, 388], hd: [138, 352], ha: -56, pa: -80, sR: [160, 440], sL: [234, 352], H: [401, 588], th: 0, dR: 186, bl: 268, dL: 80, hR: [-22, 0, 60], zR: 10, on: 0, st: 1, wL: [346, 352], wa: -8, hL: [0, 60, -30], zL: 10 });
key('flat', 'flat', 'flat step hit', 'F', { sR: [172, 494], sL: [212, 436], H: [452, 574], th: -4.3, dR: 140, bl: 308, dL: 80, hR: [10, 15, 60], zR: 20, on: 0, st: 1, wL: [268, 452], wa: 0, hL: [0, 40, -40], zL: 0 });
key('kneelB', 'knl', 'knl step fold', 'G', { ...sh('knl', { C: [-3, 3], hd: [10, 18], ha: 34 }), sR: [272, 344], sL: [362, 376], H: [444, 574], th: -31, dR: 230, bl: 312, dL: 90, hR: [-60, -10, 40], zR: 5, on: 0, wL: [322, 446], wa: 190, hL: [60, 20, -10], zL: 20 });
key('kneel', 'knl', 'knl knl high/high/knl', 'M', { sR: [280, 346], sL: [366, 346], H: [469, 596], th: -84.1, roll: 180, dR: 209, dL: 251, bl: 318, hR: [-10, 60, 40], zR: 3, hL: [0, 80, -20], zL: 10 });
key('rise', 'raise', 'heavy knl high/high/knl', 'M', { W: [272, 346], C: [338, 282], hd: [348, 206], ha: 33, sR: [300, 252], sL: [372, 268], H: [453, 594], th: -87, roll: 180, dR: 233, dL: 274, bl: 333, hR: [-10, 60, 40], zR: 3, hL: [0, 80, -20], zL: 10 });
// ---- 中間的過渡（舊圖沒有的）：打頭
const mid = (a, b, t) => { const p = joints(a), q = joints(b), o = {}; for (const k in p) o[k] = Array.isArray(p[k]) ? p[k].map((v, i) => v + (q[k][i] - v) * t) : p[k] + (q[k] - p[k]) * t; return o; };
key('m1', null, 'step step hit/hit/step', 'A', { ...mid('step', 'raise', 0.3), fL: -8, sR: [210, 214], sL: [330, 214], H: [470, 122], th: 49, dR: 218, dL: 140, hR: [-55, 30, 58], zR: 9, hL: [10, 50, -16], zL: 45 });
key('m2', null, 'upper raise high', 'A', { ...mid('step', 'raise', 0.55), fL: 0, sR: [211, 212], sL: [330, 216], H: [424, 40], th: 66, dR: 150, dL: 206, hR: [-50, 40, 60], zR: 15, hL: [50, 60, -20], zL: 25 });
key('m3', null, 'upper raise raise', 'A', { ...mid('step', 'raise', 0.75), fL: 0, sR: [210, 208], sL: [327, 217], H: [262, -44], th: 95, dR: 124, dL: 282, hR: [-60, 40, 58], zR: 10, hL: [55, 55, -26], zL: 26 });
key('m4', 'raise', 'raise raise raise', 'A', { ...sh('raise', { W: [-8, 4], C: [-12, 2], hd: [-14, -3] }), sR: [204, 212], sL: [320, 221], H: [152, -2], th: 114, dR: 113, dL: 280, hR: [-65, 30, 58], zR: 5, hL: [50, 50, -44], zL: 8 });
key('go', null, 'upper raise raise', 'A', { ...mid('raise', 'sweep', 0.55), W: [274, 363], C: [304, 264], hd: [276, 176], sR: [220, 228], sL: [328, 236], H: [64, 96], th: 142, dR: 112, dL: 276, hR: [-70, 10, 50], zR: 3, hL: [60, 60, -30], zL: -20 });
key('up1', null, 'upper upper high/high/raise', 'A', { ...mid('raise', 'sweep', 0.75), W: [284, 354], hd: [299, 171], sR: [246, 224], sL: [345, 232], H: [220, 19], th: 112, dR: 122, dL: 262, hR: [-60, -30, 55], zR: 5, hL: [60, 60, -15], zL: -5, bl: 340 });
key('up2', null, 'upper upper full/full/sweep', 'N', { ...mid('raise', 'sweep', 0.9), sR: [250, 228], sL: [338, 234], H: [430, -5], th: 72, dR: 145, dL: 236, hR: [-20, -30, 60], zR: 10, hL: [30, 80, -20], zL: 10, bl: 300 });
key('up3', null, 'sweep sweep full/full/sweep', 'N', { ...mid('raise', 'sweep', 0.97), sR: [252, 234], sL: [334, 236], H: [568, 92], th: 45, dR: 165, dL: 232, hR: [-10, 10, 60], zR: 25, hL: [-10, 70, -35], zL: 25, bl: 275 });
key('low1', null, 'sweep heavy/sweep/sweep full/full/sweep', 'N', { ...mid('sweep', 'heavy', 0.35), W: [288, 363], C: [351, 274], hd: [327, 188], sR: [274, 252], sL: [356, 254], H: [618, 300], th: 2, dR: 178, dL: 232, hR: [-5, 28, 55], zR: 25, hL: [-10, 50, -33], zL: 30, bl: 268 });
key('r1', null, 'sweep heavy full/full/sweep', 'N', { ...mid('heavy', 'sweep', 0.45), sR: [270, 264], sL: [352, 264], H: [560, 470], th: -24, dR: 190, dL: 218, hR: [-30, 20, 55], zR: 5, hL: [10, 60, -30], zL: 25, bl: 268 });
key('r2', null, 'upper step full/sweep/sweep', 'A', { ...mid('heavy', 'step', 0.6), fL: 0, sR: [232, 236], sL: [338, 238], H: [520, 340], th: -3, dR: 226, dL: 172, hR: [-55, 15, 60], zR: 8, hL: [34, 60, -22], zL: 40, bl: 330 });
key('r3', null, 'step step hit/hit/step', 'A', { ...mid('heavy', 'step', 0.88), fL: -8, sR: [213, 216], sL: [330, 218], H: [484, 248], th: 18, dR: 262, dL: 122, hR: [-60, 5, 58], zR: 7, hL: [12, 40, -20], zL: 52 });
// ---- 打身：錘從身前平平轉到身後，再平掃回來（朝鏡頭那一側經過）
key('n1', null, 'step step full/hit/step', 'A', { ...mid('step', 'back', 0.3), fL: -10, sR: [208, 214], sL: [328, 214], H: [432, 330], th: 2, yaw: 36, dR: 236, dL: 134, hR: [-60, 5, 57], zR: 8, hL: [0, 40, -14], zL: 54 });
key('n2', null, 'front step back/hit/butt', 'B', { ...mid('step', 'back', 0.6), fL: 0, sR: [208, 218], sL: [328, 214], H: [268, 392], th: 6, yaw: 92, dR: 160, dL: 208, hR: [-60, 20, 57], zR: 14, hL: [40, 60, 0], zL: 54 });
key('n3', null, 'front full/back/back back', 'B', { ...mid('step', 'back', 0.85), fL: 0, sR: [204, 220], sL: [324, 216], H: [64, 372], th: 6, yaw: 146, dR: 134, dL: 246, hR: [-50, 60, 20], zR: 20, hL: [60, 60, 10], zL: 20 });
key('goB', null, 'back back back', 'B', { ...mid('back', 'sweep', 0.4), W: [288, 350], C: [272, 246], hd: [266, 164], sR: [212, 232], sL: [336, 222], H: [-4, 366], th: 10, yaw: 172, dR: 124, dL: 259, hR: [-20, 40, 60], zR: 20, hL: [60, 60, 10], zL: 8, bl: 310 });
key('s1', null, 'front full/back/back back', 'B', { ...mid('back', 'sweep', 0.65), sR: [226, 238], sL: [344, 226], H: [96, 392], th: 6, yaw: 138, dR: 140, dL: 250, hR: [-50, 60, 20], zR: 20, hL: [60, 60, 10], zL: 12, bl: 300 });
key('s2', null, 'upper sweep full/full/sweep', 'N', { ...mid('raise', 'sweep', 0.85), sR: [244, 242], sL: [346, 234], H: [376, 392], th: 2, yaw: 82, dR: 164, dL: 236, hR: [-10, 40, 60], zR: 40, hL: [10, 60, -20], zL: 30, bl: 280 });
key('s3', null, 'sweep heavy/sweep/sweep full/full/sweep', 'N', { ...mid('raise', 'sweep', 0.97), sR: [258, 243], sL: [342, 238], H: [556, 322], th: 4, yaw: 34, dR: 174, dL: 234, hR: [-5, 28, 58], zR: 32, hL: [-10, 55, -33], zL: 30, bl: 270 });
key('pastB', 'hitB', 'sweep heavy/sweep/sweep full/full/sweep', 'N', { C: [346, 268], hd: [320, 184], sR: [274, 248], sL: [350, 246], H: [590, 330], th: -8, yaw: -16, dR: 178, dL: 232, hR: [-5, 28, 55], zR: 25, hL: [-10, 50, -33], zL: 30, bl: 268 });
// ---- 錘尾戳（連打第二下打身、違規）：butt 是舊圖的姿勢，只是整個人先收後送
const jab = (n, dx, o) => key(n, 'butt', 'front step full/full/butt', 'B', { ...o, sR: [215 + dx * 0.7, 226], sL: [344 + dx * 0.8, 222], H: [86 + dx * 1.3, 356 - dx * 0.1], hR: [-60, 0, 57], zR: 10, hL: [-60, 50, 10], zL: 30 });
jab('pull', -34, sh('butt', { W: [-14, 5], C: [-24, 3], hd: [-26, 1] })); jab('jab', 40, sh('butt', { W: [16, 4], C: [32, 6], hd: [38, 6] }));
// ---- 連打之間：從低處拉起來，不回站姿
key('lift', null, 'upper sweep full/full/sweep', 'N', { ...mid('sweep', 'raise', 0.4), sR: [240, 230], sL: [342, 234], H: [524, 74], th: 56, dR: 150, dL: 222, hR: [-20, 20, 60], zR: 15, hL: [20, 80, -25], zL: 20, bl: 300 });
key('carry', null, 'upper sweep full/full/sweep', 'N', { ...mid('sweep', 'raise', 0.5), sR: [238, 232], sL: [340, 234], H: [548, 330], th: -4, dR: 176, dL: 230, hR: [-10, 40, 58], zR: 20, hL: [0, 60, -30], zL: 30, bl: 280 });
// ---- 坐起到單膝跪：先把腳收回來，再換成跪姿的圖，後腳往後收到身下
key('tuck', 'sit', 'sit step hit', 'G', { W: [286, 440], C: [288, 342], hd: [264, 258], ha: 0, kR: [402, 484], aR: [478, 566], fR: -80, kL: [398, 420], aL: [448, 520], fL: -44, sR: [220, 322], sL: [334, 330], H: [318, 580], th: -36, dR: 182, bl: 260, dL: 80, hR: [-60, 0, 40], zR: 10, on: 0, st: 1, wL: [392, 440], wa: 60, hL: [20, 40, -30], zL: 10 });
key('tuck2', 'knl', 'knl step full/fold/fold', 'G', { W: [286, 448], C: [312, 366], hd: [310, 282], ha: 20, kR: [318, 548], aR: [262, 594], fR: -6, kL: [392, 474], aL: [362, 582], fL: -4, sR: [248, 334], sL: [348, 356], H: [384, 578], th: -33, dR: 206, bl: 288, dL: 85, hR: [-60, -5, 40], zR: 8, on: 0, wL: [352, 446], wa: 130, hL: [50, 30, -15], zL: 15 });
// ---- 站定（贏了）：錘頭著地、兩手扶柄，再交給舊的勝利圖
key('won', 'step', 'step knl high/high/knl', 'M', { W: [274, 306], C: [292, 204], hd: [252, 118], ha: 3, kR: [214, 452], aR: [196, 574], kL: [305, 446], aL: [288, 570], fL: 0, sR: [204, 184], sL: [312, 186], H: [348, 594], th: -90, roll: 180, dR: 310, dL: 330, bl: 340, hR: [-30, 60, 40], zR: 10, hL: [40, 60, -10], zL: 20 });
for (const n of ['flat', 'prop', 'sit']) for (const k in K[n]) if (Array.isArray(K[n][k]) && !/^h[rlRL]$/.test(k)) K[n][k][0] -= 28;      // 舊的演出裡躺著、坐著時整個人往後 0.12 公尺
return { K, OD, key, sh, mid };      // key sh mid：加打腿的姿勢用（js/anvil-leg.js）
})();
