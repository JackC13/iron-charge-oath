'use strict';
// ---------- 黑砧打腿與低架（?zones=2 不載入；在 anvil-poses.js 之後、anvil.js 之前） ----------
// 起手：錘頭從身側放下來，垂在身後、快碰到地上；出手：貼著地面掃過來，砸在膝蓋；收招：被錘頭帶到更低再拉起來。
// 姿勢的寫法見 js/anvil-poses.js；沒有新的圖，身體和手臂都用黑砧現有的零件。
const AnvilLeg = typeof AnvilPoses === 'undefined' || !AnvilPoses ? null : (() => {
  const { K, key, sh, mid } = AnvilPoses, o = (a, b, t, m) => ({ ...mid(a, b, t), ...m });
  // 垂在身後
  key('backL', 'back', 'back back back', 'B', { ...sh('back', { W: [2, 12], C: [-4, 16], hd: [-2, 18], kR: [-2, 5], kL: [2, 6], ha: 6 }), sR: [200, 236], sL: [318, 234], H: [58, 548], th: 58, yaw: 180, dR: 176, dL: 272, hR: [-30, 20, 60], zR: 14, hL: [50, 50, 20], zL: 12, bl: 330 });
  key('deepL', 'back', 'back back back', 'B', { ...sh('back', { W: [-3, 21], C: [-12, 30], hd: [-10, 33], kR: [-5, 10], kL: [0, 11], ha: 9 }), sR: [191, 250], sL: [309, 249], H: [36, 556], th: 54, yaw: 180, dR: 178, dL: 272, hR: [-30, 20, 60], zR: 14, hL: [50, 50, 20], zL: 12, bl: 330 });
  // 途中：從身前放低，貼著身側轉到身後（和打身分開：打身是平平地轉，這裡錘頭一路往下）
  key('l1', null, 'step step full/hit/step', 'A', { ...o('step', 'back', 0.3), fL: -10, sR: [208, 216], sL: [328, 216], H: [446, 420], th: -22, yaw: 24, dR: 236, dL: 134, hR: [-60, 5, 57], zR: 8, hL: [0, 40, -14], zL: 54 });
  key('l2', null, 'front step back', 'B', { ...o('step', 'back', 0.6), fL: 0, sR: [206, 226], sL: [326, 222], H: [292, 444], th: -34, yaw: 84, dR: 176, dL: 226, hR: [-60, 20, 57], zR: 14, hL: [40, 60, 0], zL: 50, bl: 340 });
  key('l25', null, 'front step back', 'B', { ...o('step', 'back', 0.72), fL: 0, sR: [204, 228], sL: [324, 224], H: [232, 450], th: 30, yaw: 112, dR: 174, dL: 250, hR: [-50, 28, 58], zR: 16, hL: [50, 60, 4], zL: 36, bl: 335 });
  key('l3', null, 'front full/back/back back', 'B', { ...o('step', 'back', 0.85), fL: 0, sR: [202, 230], sL: [322, 226], H: [150, 522], th: 40, yaw: 140, dR: 172, dL: 268, hR: [-30, 40, 60], zR: 18, hL: [60, 60, 10], zL: 20, bl: 330 });
  // 出手
  key('goL', null, 'front full/back/back back', 'B', { ...o('back', 'sweep', 0.4), W: [288, 362], C: [276, 264], hd: [272, 184], ha: 8, sR: [214, 248], sL: [336, 240], H: [84, 566], th: 50, yaw: 168, dR: 172, dL: 270, hR: [-20, 40, 60], zR: 18, hL: [60, 60, 10], zL: 12, bl: 330 });
  key('sL1', null, 'front full/back/back back', 'B', { ...o('back', 'heavy', 0.6), sR: [240, 262], sL: [352, 254], H: [190, 550], th: 40, yaw: 128, dR: 170, dL: 266, hR: [-20, 40, 60], zR: 20, hL: [60, 60, 10], zL: 14, bl: 310 });
  key('sL2', null, 'sweep heavy/sweep/sweep full/full/sweep', 'N', { ...o('sweep', 'heavy', 0.45), sR: [270, 264], sL: [354, 262], H: [380, 502], th: -36, yaw: 74, dR: 172, dL: 236, hR: [-10, 40, 60], zR: 34, hL: [10, 60, -20], zL: 26, bl: 290 });
  key('sL3', null, 'sweep heavy full/full/sweep', 'N', { ...o('sweep', 'heavy', 0.6), sR: [282, 270], sL: [360, 272], H: [518, 506], th: -34, yaw: 32, dR: 176, dL: 234, hR: [-5, 22, 50], zR: 16, hL: [0, 50, -30], zL: 24, bl: 276 });
  key('hitL', 'heavy', 'heavy heavy full/full/sweep', 'N', { ...o('sweep', 'heavy', 0.75), sR: [292, 274], sL: [368, 278], H: [572, 485], th: -33, dR: 178, dL: 232, hR: [-5, 15, 42], zR: 4, hL: [10, 45, -30], zL: 22, bl: 268 });
  key('pastL', 'heavy', 'heavy heavy full/full/sweep', 'N', { ...o('sweep', 'heavy', 0.95), sR: [302, 288], sL: [376, 294], H: [562, 520], th: -32, yaw: -12, dR: 178, dL: 232, hR: [-5, 15, 42], zR: 0, hL: [15, 42, -30], zL: 20, bl: 268 });
  // 低架：單膝跪，錘頭著地、錘柄立在腿前
  key('guardL', 'knl', 'knl knl high/high/knl', 'M', { ...K.kneel, by: undefined, od: undefined, wL: undefined, wa: undefined, H: [486, 596], th: -86 });
  return {
    guard: { kneel: 'guardL', fold: 'low' },
    windup(E, L, sw, hv, S5, QK) {
      if (hv) return [[L * 0.13, 'l1', QK], [L * 0.40, 'l2', S5], [L * 0.53, 'l25', S5], [L * 0.70, 'l3', S5], [L, 'backL', S5], [E + 1, 'deepL', S5]];
      const W = 0.085; if (sw) return [[L * 0.32, 'l2', S5], [L * 0.48, 'l25', S5], [L * 0.68, 'l3', S5], [L, 'backL', S5], [Math.max(L + 0.05, E), 'goL', S5]];
      return [[L * 0.13, 'l1', QK], [L * 0.40, 'l2', S5], [L * 0.53, 'l25', S5], [L * 0.70, 'l3', S5], [L, 'backL', S5], [Math.max(L + 0.03, E - W), 'deepL', S5], [Math.max(L + 0.06, E), 'goL', S5]];
    },
    charge: (D, S5, sw) => [[Math.max(0.05, D - 0.17), 'deepL', S5], [D, 'goL', S5]],
    rewind(E, S5) { const L = Math.max(0.12, Math.min(E * 0.8, 0.62)); return [[L * 0.36, 'l2', S5], [L * 0.50, 'l25', S5], [L * 0.70, 'l3', S5], [L, 'backL', S5], [Math.max(L + 0.05, E), 'goL', S5]]; },
    strike: (hit, CUT) => [[0.032, 'sL1', CUT], [0.058, 'sL2', CUT], [0.080, 'sL3', CUT], [0.099, hit, CUT]],
    after: (hit, big, CUT, S5) => [[big ? 0.05 : 0.045, hit, CUT], [big ? 0.10 : 0.11, 'pastL', S5], [0.17, 'heavy', S5], [big ? 0.33 : 0.24, 'heavy', S5]],
    blocked: (hit, CUT, QK, S5) => [[0.02, hit, CUT], [0.085, 'sL3', QK], [0.18, 'l2', S5], [0.27, 'r1', S5]],
  };
})();
