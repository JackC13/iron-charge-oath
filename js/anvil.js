'use strict';
// ---------- 黑砧的動作（預設開啟；網址加 ?anvil=old 看舊的） ----------
// 只決定「這一刻擺什麼姿勢」，時間全部從規則的狀態與 t 算，不改 rules.js，也不用亂數。
// 姿勢＝js/anvil-poses.js 的關鍵姿勢（照舊圖量的）；這裡把它們排成時間表，中間平滑內插。每一段都從「現在正擺著的姿勢和速度」接起，所以挨打、倒地、被招架時錘不管在哪裡都接得上。
// 圖在進擂台之後才在背後抓；抓好、而且他正好站著時才換過來。抓不到、不支援 WebGL、或 WebGL 中途掉了，就是原本的動作。
if (typeof AnvilPoses !== 'undefined' && AnvilPoses) {      // 前面兩個檔案少了一個就整套不啟用
  const K = AnvilPoses.K, OD = AnvilPoses.OD, F = 1 / 60, M = 235.6, SHEET = 'hammer-black', SLOT = ['body', 'RU', 'RF', 'RH', 'LU', 'LF', 'LH'];
  // ---- 一個姿勢攤成一串數字
  const VEC = ['W', 'C', 'hd', 'kR', 'aR', 'kL', 'aL', 'sR', 'sL', 'H', 'wL', 'hr', 'hl', 'hR', 'hL'], NUM = ['ha', 'pa', 'fR', 'fL', 'th', 'yaw', 'roll', 'dR', 'dL', 'bl', 'zR', 'zL', 'wa', 'on'], at = {}; let N = 0; for (const k of VEC) { at[k] = N; N += k === 'hR' || k === 'hL' ? 3 : 2; } for (const k of NUM) at[k] = N++;
  const flat = p => { const o = new Float64Array(N); for (const k of VEC) for (let i = 0; i < p[k].length; i++) o[at[k] + i] = p[k][i]; for (const k of NUM) o[at[k]] = p[k]; return o; }, open = v => { const p = {}; for (const k of VEC) p[k] = v.subarray(at[k], at[k] + (k === 'hR' || k === 'hL' ? 3 : 2)); for (const k of NUM) p[k] = v[at[k]]; return p; };
  const plain = by => { const o = {}; for (const k of SLOT) o[k] = { a: by[k], b: by[k], w: 0 }; return o; }, V = {};
  for (const n in K) { const p = K[n]; if (!p.wL) { const J = Rig.solve(p, plain(p.by)); p.wL = [...J.wL]; p.wa = Math.atan2(J.gL[1] - J.wL[1], J.gL[0] - J.wL[0]) * 180 / Math.PI; } V[n] = flat(p); }
  // ---- 錘在肩後（th 135、yaw 0）和「朝後轉了半圈、又翻了面」（th −45、yaw 180、roll 180）是同一個樣子。要從肩後往下、往前時用後一種，錘就會從身側繞過來，不會從頭上翻過去
  const behind = v => { if (v[at.yaw] < 1 && v[at.th] > 95) { v = v.slice(); v[at.th] -= 180; v[at.yaw] = 180; v[at.roll] = 180; } return v; }, front = v => { if (v[at.yaw] > 179 && v[at.roll] > 150) { v = v.slice(); v[at.th] += 180; v[at.yaw] = 0; v[at.roll] = 0; } return v; }, over = v => v[at.yaw] < 1 && v[at.th] > 95;
  const LEG = typeof AnvilLeg === 'undefined' ? null : AnvilLeg, low = f => !!LEG && f.target === 'leg' && !f.foul;      // 打腿：js/anvil-leg.js；?zones=2 不載，LEG 是 null
  const near = (a, b) => { while (a - b > 180) a -= 360; while (a - b < -180) a += 360; return a; };
  // ---- 時間表：[[什麼時候, 姿勢, 怎麼換圖], …]。換圖：s＝這一段走到幾成時換，f＝換多久（秒）
  function build(from, vel, art, t0, L) {
    let v = front(from), keys = L.filter(e => e[0] > t0 + 0.004); if (!keys.length) keys = [[t0 + 0.02, ...L[L.length - 1].slice(1)]]; let ks = keys.map(e => { const q = (typeof e[1] === 'string' ? V[e[1]] : e[1]).slice(); return q; });
    let m = 0; while (m < ks.length && over(ks[m])) m++; if (over(v) && m < ks.length && (ks[m][at.yaw] > 90 || ks[m][at.th] < 60)) { v = behind(v); for (let i = 0; i < m; i++) ks[i] = behind(ks[i]); } if (v[at.yaw] > 90) for (let i = 0; i < ks.length && over(ks[i]); i++) ks[i] = behind(ks[i]);
    let p = v; for (const q of ks) { q[at.th] = near(q[at.th], p[at.th]); q[at.wa] = near(q[at.wa], p[at.wa]); if (Math.abs(q[at.yaw]) < 1 && Math.abs(p[at.yaw]) < 1) q[at.roll] = near(q[at.roll], p[at.roll]); p = q; }
    const T = [t0, ...keys.map(e => e[0])], Y = [v, ...ks], n = T.length, D = Y.map(() => new Float64Array(N));      // 單調三次內插：不會衝過頭；第一點接上原本的速度
    for (let c = 0; c < N; c++) { const S = []; for (let i = 0; i < n - 1; i++) S.push((Y[i + 1][c] - Y[i][c]) / (T[i + 1] - T[i])); for (let i = 1; i < n - 1; i++) { const a = S[i - 1], b = S[i], h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i]; if (a * b > 0) { const w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; D[i][c] = (w1 + w2) / (w1 / a + w2 / b); } } const u = vel ? vel[c] : 0, s = S[0]; D[0][c] = u * s > 0 ? Math.sign(s) * Math.min(Math.abs(u), 3 * Math.abs(s)) : clamp(u, -40, 40) * 0.25; }
    return { T, Y, D, key: keys, t0, art };
  }
  function sample(g, t, o) { const { T, Y, D } = g, n = T.length; let i = 0; while (i < n - 2 && t >= T[i + 1]) i++; const h = T[i + 1] - T[i], u = clamp((t - T[i]) / h, 0, 1), a = (1 + 2 * u) * (1 - u) ** 2, b = u * (1 - u) ** 2 * h, c = u * u * (3 - 2 * u), d = u * u * (u - 1) * h; for (let k = 0; k < N; k++) o[k] = a * Y[i][k] + b * D[i][k] + c * Y[i + 1][k] + d * D[i + 1][k]; return [g.key[i], u]; }
  // ---- 各狀態的時間表
  const S5 = { s: 0.5, f: 0.05 }, CUT = { s: 0.5, f: 0 }, QK = { s: 0.35, f: 0.03 }, SL = { s: 0.5, f: 0.09 };
  const lerpV = (a, b, t) => { const p = V[a], q = V[b], o = p.slice(); for (let i = 0; i < N; i++) o[i] += (q[i] - p[i]) * t; o.by = K[t < 0.5 ? a : b]; return o; }, shift = (n, o) => { const v = V[n].slice(); for (const k in o) if (Array.isArray(o[k])) { v[at[k]] += o[k][0]; v[at[k] + 1] += o[k][1]; } else v[at[k]] += o[k]; v.by = K[n]; return v; };
  const backDeep = shift('back', { W: [-5, 9], C: [-6, 12], hd: [-7, 13], sR: [-7, 12], sL: [-5, 12], kR: [-3, 5], kL: [-3, 5], H: [-8, 8] }), raise1 = shift('raise', { W: [3, -3], C: [6, -3], hd: [7, -3], sR: [4, -2], sL: [4, -2], H: [16, -14], th: -5 }), low2 = shift('low', { W: [0, 12], C: [4, 16], hd: [6, 18], sR: [4, 16], sL: [4, 16], kR: [0, 6], kL: [2, 6], H: [-6, 22] });
  const flatUp = shift('flat', Object.fromEntries(['W', 'C', 'hd', 'sR', 'sL'].map(k => [k, [0, -9]])));
  function windup(head, n, E, L, foul, hv) {      // E：幾秒後揮出；L：幾秒內舉好；hv：後面還要蓄力（輕擊到最後 0.085 秒髖先走，這裡才看得出是輕是重）
    if (hv) return windup(head, n, E + 1, L).filter(e => e[0] <= L + 0.001).concat([[E, head ? 'deep' : backDeep, S5]]);
    const W = 0.085; if (foul) return [[L * 0.45, 'n2', S5], [L, 'butt', S5], [E, 'pull', S5]];
    if (head) return [[L * 0.115, 'm1', QK], [L * 0.33, 'm2', S5], [L * 0.55, 'm3', S5], [L * 0.72, 'm4', S5], [L, raise1, S5], [Math.max(L + 0.03, E - W), 'deep', S5], [Math.max(L + 0.06, E), 'go', S5]];
    if (n === 1) return [[L * 0.34, 'n1', S5], [L * 0.60, 'n2', S5], [L, 'butt', S5], [Math.max(L + 0.05, E), 'pull', S5]];
    return [[L * 0.13, 'n1', QK], [L * 0.40, 'n2', S5], [L * 0.64, 'n3', S5], [L, 'back', S5], [Math.max(L + 0.03, E - W), backDeep, S5], [Math.max(L + 0.06, E), 'goB', S5]];
  }
  function rewind(head, n, E, foe) {      // 連打：從上一下的餘勢直接拉起來
    const L = Math.max(0.12, Math.min(E * 0.8, 0.62)); if (head) return [[L * 0.42, 'lift', S5], [L * 0.66, 'm3', S5], [L * 0.8, 'm4', S5], [L, raise1, S5], [Math.max(L + 0.03, E - 0.06), 'raise', S5], [Math.max(L + 0.05, E), 'go', S5]];
    if (n === 1) return [[L * 0.5, 'n2', S5], [L, 'butt', S5], [Math.max(L + 0.04, E), 'pull', S5]]; return [[L * 0.45, 'n2', S5], [L * 0.7, 'n3', S5], [L, 'back', S5], [Math.max(L + 0.05, E), 'goB', S5]];
  }
  const moved = (n, dy) => { const v = shift(n, { H: [0, -dy], th: dy / 178 * 57.3 * 0.7 }); return v; };      // 對手比較低或比較高：整支錘跟著低一點、高一點，剛好碰到
  const strike = (head, jab, dy) => jab ? [[0.045, 'butt', CUT], [0.096, 'jab', CUT]] : head ? [[0.034, 'up1', CUT], [0.062, 'up2', CUT], [0.082, 'up3', CUT], [0.099, moved('strike', dy), CUT]] : [[0.032, 's1', CUT], [0.058, 's2', CUT], [0.080, 's3', CUT], [0.099, moved('hitB', dy), CUT]];
  function after(kind, D, dy) {      // 揮完之後。D：這段多長
    const { head, jab, big, up, block, beat, leg } = kind, hit = moved(leg ? 'hitL' : head ? 'strike' : 'hitB', dy), L = [];
    if (jab) { L.push([0.05, 'jab', CUT], [0.20, 'butt', S5]); if (!beat) L.push([0.20 + (D - 0.22) * 0.45, 'n2', S5], [0.20 + (D - 0.22) * 0.72, 'n1', S5], [D - 0.02, 'step', S5]); else L.push([0.5, 'butt', S5]); return L; }
    if (block && leg) L.push(...LEG.blocked(hit, CUT, QK, S5)); else if (block) L.push([0.02, hit, CUT], [0.085, head ? 'up3' : shift('s3', { H: [-30, -10], yaw: 6 }), QK], [0.19, 'low1', S5], [0.27, 'carry', S5]);
    else if (leg) L.push(...LEG.after(hit, big, CUT, S5));
    else if (up) L.push([0.03, hit, CUT], [0.12, 'up3', S5], [0.22, 'upper', S5], [0.30, 'upper', S5]);
    else if (big) L.push([0.05, hit, CUT], [0.09, 'low1', S5], [0.145, 'cut', S5], [0.205, 'heavy', S5], [0.33, 'heavy', S5]);
    else L.push([0.045, hit, CUT], [0.10, head ? 'low1' : 'pastB', S5], [0.165, 'cut', S5], [0.24, shift('cut', { H: [-6, 10], C: [2, 4], hd: [3, 5] }), S5]);
    const t = L[L.length - 1][0]; if (beat) { L.push([Math.max(t + 0.3, 0.62), 'carry', SL]); return L; }
    const R = Math.max(0.16, D - t - 0.02), low = big; if (up) L.push([t + R * 0.35, 'lift', S5]); else if (!block) L.push([t + R * (low ? 0.28 : 0.2), 'r1', S5]); L.push([t + R * 0.56, 'r2', S5], [t + R * 0.8, 'r3', S5], [t + R, 'step', S5]); return L;
  }
  // 挨打的頭幾格：身體先被打歪，錘有慣性，還留在原來那隻手、那個地方，之後才掉下來
  const HAM = ['H', 'th', 'yaw', 'roll', 'dR', 'dL', 'bl', 'zR', 'zL', 'hR', 'hL', 'wL', 'wa', 'on'], keep = (r, n) => { const o = V[n].slice(), c = front(r.cur), by = { ...K[n].by }; for (const k of HAM) for (let i = 0; i < (k === 'hR' || k === 'hL' ? 3 : k === 'H' || k === 'wL' ? 2 : 1); i++) o[at[k] + i] = c[at[k] + i]; for (const k of ['H', 'wL']) for (let i = 0; i < 2; i++) o[at[k] + i] += V[n][at.sR + i] - c[at.sR + i]; for (const k of SLOT.slice(1)) by[k] = r.art[k].b; o.by = { by, od: r.od }; return o; };
  const hurt = (r, head, big, d) => [[0.045, keep(r, head ? big ? 'reel' : 'hithead' : 'hitbody'), QK], ...hurt1(head, big, d)], hurt1 = (head, big, d) => head ? big ? [[0.15, 'reel', S5], [d * 0.36, 'reel', S5], [d * 0.60, 'stagger', S5], [d * 0.82, 'jolt', S5], [d, 'step', S5]] : [[0.125, 'hithead', S5], [d * 0.54, lerpV('hithead', 'jolt', 0.3), S5], [d * 0.78, 'jolt', S5], [d, 'step', S5]] : [[0.13, 'hitbody', S5], [d * (big ? 0.5 : 0.54), 'hitbody', S5], [d * 0.8, 'fold', S5], [d, 'step', S5]];
  const stand = lerpV('rise', 'low', 0.5); stand[at.H] += 10; stand[at.H + 1] += 62; stand[at.hR] = -60; stand[at.hR + 1] = 0;      // 站起來時手從腰前過，不貼著肩膀，手肘才不會一格翻過去
  const FALL = r => [[0.045, keep(r, 'jolt'), QK], [0.17, 'fall', S5], [0.30, lerpV('fall', 'sit', 0.7), S5], [0.365, 'prop', { s: 0.4, f: 0.05 }], [0.43, 'flat', S5], [0.485, flatUp, S5], [0.55, 'flat', S5]], RISE = [[0.06, 'flat', S5], [0.17, 'prop', S5], [0.265, 'sit', S5], [0.35, 'tuck', S5], [0.43, 'tuck2', { s: 0.5, f: 0.04 }], [0.515, 'kneelB', S5], [0.60, 'kneel', S5], [0.63, 'kneel', S5], [0.74, 'rise', S5], [0.86, stand, S5], [1.02, 'step', S5]];
  const knock = d => [[0.03, 'up3', QK], [0.09, lerpV('upper', 'knock', 0.35), S5], [0.17, 'knock', S5], [Math.max(0.24, d * 0.72), shift('knock', { H: [-8, 6], C: [-3, 2], hd: [-5, 2] }), S5], [Math.max(0.34, d * 0.88), 'm1', S5], [Math.max(0.42, d), 'step', S5]];
  // ---- 打在戰錘的柄上（m7.4-c28，js/guard.js）：揮到柄碰柄就停住，頂幾格，再被推開；彈反整個人被掀開。都用原本的姿勢，只有錘、上身多移一點
  const mv = (v, o) => { const q = v.slice(); q.by = v.by; for (const k in o) if (Array.isArray(o[k])) { q[at[k]] += o[k][0]; q[at[k] + 1] += o[k][1]; } else q[at[k]] += o[k]; return q; }, back = (x, y = 0) => ({ W: [-x * 0.45, y * 0.6], C: [-x, y], hd: [-x * 1.5, y], sR: [-x, y], sL: [-x, y] });
  const CON = { head: lerpV('up3', 'strike', 0.12), chest: shift('hitB', {}), jab: shift('jab', {}), ...(LEG ? { leg: shift('hitL', { H: [0, -14] }) } : {}) }, A_ = { head: 34, chest: 34, leg: 38 }, GH = () => typeof Guard !== 'undefined' && Guard.anvil ? Guard.anvil() : null;
  const SHOVE = {}; for (const [z, a, b] of [['head', { H: [-52, -34], th: 14 }, { H: [-86, -10], th: 22 }], ['chest', { H: [-26, -84], th: 16 }, { H: [-84, -64], th: 24 }], ['jab', { H: [-44, 4] }, { H: [-74, 6] }], ['leg', { H: [-40, 14], th: -4 }, { H: [-92, -22], th: 16 }]]) { const c = CON[z] || CON.chest; SHOVE[z] = [mv(c, { ...back(34, 2), ...a }), mv(c, { ...back(54, 4), ...b })]; }
  const PT = (r, jab, z) => { const J = r.J; if (jab) { const u = [J.H[0] - J.butt[0], J.H[1] - J.butt[1]], l = Math.hypot(...u) || 1; return [J.butt[0] + u[0] / l * 6, J.butt[1] + u[1] / l * 6]; } const u = [J.butt[0] - J.H[0], J.butt[1] - J.H[1]], l = Math.hypot(...u) || 1; return [J.H[0] + u[0] / l * A_[z], J.H[1] + u[1] / l * A_[z]]; };
  const RCH = {}, CJ = {}; for (const z in CON) { const p = open(CON[z]), J = CJ[z] = Rig.solve(p, plain(CON[z].by.by)); RCH[z] = (PT({ J }, z === 'jab', z)[0] - Rig.OX) / M; }
  // 腳踩在地上：身體往前壓、往後退時腳留在原地，差太多才抬起來跨過去；大腿小腿長度不變，構不到才拖著走
  const LEGK = [['aL', 'kL', 'hl', 14], ['aR', 'kR', 'hr', 46]];
  function plant(v, dt, on) {
    const r = v.rg, q = r.cur; if (!on && !v.ft) return; const F0 = v.ft || (v.ft = LEGK.map(() => ({ P: null, u: 1 }))); let live = on;
    LEGK.forEach(([a, k, h, far], i) => {
      const o = F0[i], n = q[at[a]] - v.x * M; if (o.P === null) o.P = n; let e = o.P - n; if (Math.abs(e) > 150) { o.P = n; o.u = 1; e = 0; }
      if (o.u >= 1 && Math.abs(e) > (on ? far : 5) && F0[1 - i].u >= (on ? 0 : 1)) { o.u = 0; o.f = o.P; } if (o.u < 1) { o.u = Math.min(1, o.u + dt / 0.13); o.P = lerp(o.f, n, smooth(0, 1, o.u)); e = o.P - n; } if (Math.abs(e) > 0.5 || o.u < 1) live = true;
      const H = [q[0] + q[at[h]], q[1] + q[at[h] + 1]], kn = [q[at[k]], q[at[k] + 1]], an = [q[at[a]], q[at[a] + 1]], l1 = Math.hypot(kn[0] - H[0], kn[1] - H[1]), l2 = Math.hypot(an[0] - kn[0], an[1] - kn[1]), y = an[1] - (o.u < 1 ? 13 * Math.sin(Math.PI * o.u) * Math.min(1, Math.abs(n - o.f) / 30) : 0); let x = an[0] + e;
      const R = Math.max(l1 + l2 - 0.5, Math.hypot(an[0] - H[0], an[1] - H[1])) , dy = y - H[1], mx = Math.sqrt(Math.max(0, R * R - dy * dy)); if (Math.abs(x - H[0]) > mx) { x = H[0] + Math.sign(x - H[0]) * mx; o.P = x - an[0] + n; }
      const d = Math.max(1, Math.hypot(x - H[0], dy)), c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sd = Math.sign((an[0] - H[0]) * (kn[1] - H[1]) - (an[1] - H[1]) * (kn[0] - H[0])) || -1, w = Math.atan2(dy, x - H[0]) + sd * Math.acos(c);
      q[at[k]] = H[0] + Math.cos(w) * l1; q[at[k] + 1] = H[1] + Math.sin(w) * l1; q[at[a]] = x; q[at[a] + 1] = y;
    });
    if (!live) v.ft = null; r.p = open(q); r.J = Rig.solve(r.p, r.art); r.im = null;
  }
  // 手臂不夠長時（m7.4-c32）：以前只把肩膀拉過去，肩甲就離開身體。現在肩膀最多自己動 2.5 公分，其餘由錘退回來（hold：錘頂在對手的武器上不能動，改成上身跟過去）
  function near2(q, art, hold) {
    for (let n = 0; n < 3; n++) { const J = Rig.solve(open(q), art); let any = false; for (const s of 'RL') { const l = J['slip' + s]; if (l < 6.5) continue; any = true; const k = 1 - 6 / l, i = at['s' + s], dx = (J['s' + s][0] - q[i]) * k, dy = (J['s' + s][1] - q[i + 1]) * k; if (hold) for (const c of ['C', 'sR', 'sL', 'hd']) { q[at[c]] += dx; q[at[c] + 1] += dy; } else { const o = s === 'L' ? q[at.on] : 1; if (o > 0.02) { q[at.H] -= dx * o; q[at.H + 1] -= dy * o; } if (o < 0.98) { q[at.wL] -= dx * (1 - o); q[at.wL + 1] -= dy * (1 - o); } } } if (!any) break; }
  }
  window.AnvilHold = { plant, reach: RCH, con: CJ, point: PT, nudge(v, dx, dy, dt) { const r = v.rg, q = r.cur, add = (k, a) => { q[at[k]] += dx * a; q[at[k] + 1] += dy * a; }; add('H', 1); for (const k of ['C', 'sR', 'sL', 'wL']) add(k, 0.4); add('hd', 0.4); add('W', 0.15); near2(q, r.art, true); if (r.nd && dt > 0) for (let i = 0; i < N; i++) r.vel[i] = clamp((q[i] - r.nd[i]) / dt, -9e3, 9e3); r.nd = q.slice(); r.p = open(q); r.J = Rig.solve(r.p, r.art); r.im = null; } };
  function guarded(v, f) {
    const h = GH(); if (!h) return null; const jab = !!(v.kind && v.kind.jab), r = v.rg;
    if (f.st === 'swing') { const z = h.zone; if (!z) return r.id === 'swing' + v.swing + 'g' ? [r.id, f.t, () => []] : null; return ['swing' + v.swing + 'g', f.t, () => { const c = CON[jab ? 'jab' : z], L = jab ? [[0.045, 'butt', CUT], [0.096, c, CUT]] : z === 'head' ? [[0.034, 'up1', CUT], [0.066, 'up2', CUT], [0.098, c, CUT]] : z === 'leg' ? LEG.strike(c, CUT) : [[0.032, 's1', CUT], [0.058, 's2', CUT], [0.080, shift('s3', { H: [-26, -58] }), CUT], [0.099, c, CUT]]; r.dy = 0; return L.filter((e, i) => e[0] > f.t + 0.006 || i === L.length - 1).map(e => [Math.max(e[0], f.t + 0.006), e[1], e[2]]); }]; }
    const g = h.g; if (!g || !g.fr || g.ak !== f.atkId + '.' + f.n) return null; const c = CON[jab ? 'jab' : g.z0], S = SHOVE[jab ? 'jab' : g.z0], T = Guard.sec(g, g.fr) - (g.cut ? Guard.sec(g, g.cut) : 0), t0 = Math.max(0.03, T), D = f.dur;
    if (g.k === 'parry' && f.st === 'parried') return ['gp' + g.n, g.u, () => { const lo = g.z0 === 'leg', w = lo ? 0.09 : 0, m = g.z0 === 'head' || jab ? [] : lo ? [[t0 + 0.05, S[1], S5], [t0 + 0.115, mv(CON.chest, { ...back(40, 4), H: [-60, -70], th: 26 }), QK]] : [[t0 + 0.035, 'up3', QK]]; return [[0.02, c, CUT], [t0, mv(c, back(4)), S5], ...m, [t0 + 0.08 + w, 'upper', S5], [t0 + 0.17 + w, 'knock', S5], [Math.max(t0 + 0.27 + w, D * 0.66), shift('knock', { H: [-12, 10], C: [-6, 5], hd: [-10, 6], W: [-2, 4] }), S5], [Math.max(t0 + 0.38 + w, D * 0.84), 'm1', S5], [Math.max(t0 + 0.48 + w, D), 'step', S5]]; }];
    if (g.k !== 'block' || f.st !== 'beat' && f.st !== 'rec') return null; if (f.st === 'beat' && g.u > t0 + 0.13) return null;
    return ['gb' + g.n + f.st[0], g.u, () => [[0.02, c, CUT], [t0, mv(c, back(3)), S5], [t0 + 0.06, S[0], S5], [t0 + 0.15, S[1], S5], ...(f.st === 'rec' ? [[Math.max(t0 + 0.30, D * 0.72), 'm1', S5], [Math.max(t0 + 0.42, D), 'step', S5]] : [[t0 + 0.6, 'carry', SL]])].map(e => [e[0] + 0, e[1], e[2]])];
  }
  // ---- 這一刻是哪一段：回傳 [代號, 這一段的時間, 產生時間表]
  function which(v, f, el, s) {
    const A = G.A, head = f.target === 'head', leg = low(f), n = f.n, t = f.t, up = A.phase === 'down' ? A.t - A.phT - v.lag - AR.BEAT * 2 : -1, r = v.rg;
    if (f.st === 'down') return up >= 0 ? ['rise', up, () => RISE] : ['fall', el, () => FALL(r)];
    if (f.st === 'wind' || f.st === 'charge') {
      if (f.st === 'charge') return ['charge' + f.atkId, t, () => leg ? LEG.charge(f.dur, S5, r.id[0] === 'c' && t > 0.03) : [[Math.max(0.05, f.dur - 0.17), head ? 'deep' : backDeep, S5], [f.dur, head ? 'go' : 'goB', S5]]];
      if (r.id[0] === 'L' && r.id === 'L' + f.atkId + f.target) return [r.id, G.A.t - r.base, () => []];
      if (n > 0) return ['L' + f.atkId + f.target, t, () => leg ? LEG.rewind(f.dur, S5) : rewind(head, n, f.dur)];
      return ['wind' + f.atkId + f.target, t, () => { const E = f.dur - t, sw = r.id.startsWith('wind') && E < 0.72, L = clamp(E * (sw ? 0.72 : 0.55), 0.10, 0.56); return (leg ? LEG.windup(E, L, sw, f.b && f.b.heavy, S5, QK) : sw ? head ? [[L * 0.6, 'm4', S5], [L, raise1, S5], [Math.max(L + 0.05, E), 'go', S5]] : [[L * 0.65, 'n3', S5], [L, 'back', S5], [Math.max(L + 0.05, E), 'goB', S5]] : windup(head, n, E, L, f.foul, f.b && f.b.heavy)).map(e => [e[0] + t, e[1], e[2]]); }];
    }
    const hg = guarded(v, f); if (hg) return hg;
    const jab = !!(v.kind && v.kind.jab), big = f.heavy || n === 3;
    if (f.st === 'swing') return ['swing' + v.swing, t, () => { const a = v.aim || { k: 0 }, q = K[leg ? 'hitL' : head ? 'strike' : 'hitB']; r.dy = clamp(a.k * (q.H[0] - q.W[0]), -46, 46); return leg ? LEG.strike(moved('hitL', r.dy), CUT) : strike(head, jab, r.dy); }];
    if (f.st === 'beat' && f.b && f.b.bt !== null && t > 0.17) return ['L' + f.atkId + f.target, G.A.t - (r.id === 'L' + f.atkId + f.target ? r.base : G.A.t), () => leg ? LEG.rewind(Math.max(0.1, etaOf(f) - AR.SWING), S5) : rewind(head, n + 1, Math.max(0.1, etaOf(f) - AR.SWING))];
    const ko = A.phase !== 'fight' && A.fallen === 0 && !A.judged && !!v.aim, after0 = (D, beat) => after({ head: r.head, leg: r.leg, jab: r.jab, big: r.big, up: r.up, block: G.rt - v.stopFx < 0.5, beat }, D, r.dy || 0);
    if (f.st === 'rec' && /^(beat|L|off)/.test(r.id)) return ['off' + v.swing, t, () => [[Math.max(t + 0.1, f.dur * 0.6), 'r2', S5], [f.dur + 0.06, 'r3', S5]]];      // 連打沒接上：從剛才停著的地方收回來
    if (f.st === 'rec') return ['rec' + v.swing, t, () => after0(f.dur)]; if (f.st === 'beat') return ['beat' + v.swing, t, () => after0(9, true)];
    if (f.st === 'parried' || f.st === 'stun' && v.hurt === 'break') return ['knock' + f.st + Math.round(f.dur * 20), t, () => knock(f.dur)];
    if (f.st === 'stun') return ['stun' + v.hurtN, el, () => hurt(r, v.hurt === 'head', v.lean > 1.4, f.dur)];
    if (f.st === 'idle' && ko && el < 0.6 && /^(swing|ko)/.test(r.id)) return ['ko' + v.swing, el, () => after0(0.62)];
    if (A.judged && el < 0.32 && r.jab && /^(swing|judged)/.test(r.id)) return ['judged', el, () => [[0.06, 'jab', CUT], [0.4, 'jab', S5]]];      // 違規被抓：手還伸著就聽到「停手」
    if (f.st === 'step') return ['back', t, () => [[0.10, low2, S5], [0.26, low2, S5], [0.42, 'low', S5]]];
    if (f.st === 'gasp') return ['gasp', 0, () => [[t + 0.16, 'hitbody', S5]]];
    if (A.phase === 'over' && A.winner === 1 && el > 0.9) return ['won', el, () => [[el + 0.25, 'low', S5], [el + 0.62, 'won', { s: 0.6, f: 0.12 }]]];
    const p = s.p === 'low' || s.p === 'high' || LEG && LEG.guard[s.p] ? LEG && LEG.guard[s.p] || s.p : 'step'; return ['idle' + p, A.t, () => { const back = r.cur[at.dR] < 200 && p === 'step' ? 0.34 : 0; return back && r.cur[at.yaw] > 90 ? [[A.t + 0.17, 'n2', S5], [A.t + 0.31, 'n1', S5], [A.t + 0.44, p, S5]] : back ? [[A.t + back * 0.5, 'r2', S5], [A.t + back, p, S5]] : [[A.t + (p === 'step' ? 0.20 : p === 'low' || p === 'high' ? 0.11 : 0.13), p, S5]]; }];
  }
  // ---- 每格更新
  const now = new Float64Array(N);
  function step(v, f, s, el) {
    const r = v.rg, A = G.A, dt = clamp(A.t - r.t, 0, 0.1); r.t = A.t; if (f.st === 'stun' && (r.st !== 'stun' || f.t < r.ft)) v.hurtN = (v.hurtN || 0) + 1; r.st = f.st; r.ft = f.t;
    if (f.st === 'swing') { r.head = f.target === 'head'; r.jab = !!(v.kind && v.kind.jab); r.big = f.heavy || f.n === 3; r.leg = low(f); r.up = f.n === 2 && f.target !== 'head' && !r.leg; }
    let [id, t, mk] = which(v, f, el, s);
    if (id !== r.id) { r.base = A.t - t; r.id = id; r.seg = build(r.cur, r.vel, r.art, t, mk()); r.new = A.t; }
    const [key, u] = sample(r.seg, t, now), q = typeof key[1] === 'string' ? K[key[1]] : key[1].by, how = key[2], age = A.t - r.new;
    // 換圖：每個部位各自過渡
    if (u >= how.s) { r.od = q.od; for (const k of SLOT) { const a = r.art[k], n = q.by[k]; if (a.b !== n) { if (a.w < 0.5 && a.a === n) { a.a = a.b; a.b = n; a.w = 1 - a.w; } else { a.a = a.w > 0.5 ? a.b : a.a; a.b = n; a.w = 0; } a.f = how.f; } } }
    for (const k of SLOT) { const a = r.art[k]; if (a.w < 1) { a.w = a.f > 0.01 ? Math.min(1, a.w + Math.max(dt, 0) / a.f) : 1; if (a.w >= 1) { a.a = a.b; } } if (a.a === a.b) a.w = 0; }
    // 活著的感覺：呼吸、重心晃動、繃緊時微微發抖（沿用舊動作算好的量，慢慢加進來）
    const calm = smooth(0, 0.25, age) * (/^(wind|charge|L|idle|gasp|back)/.test(id) ? 1 : 0); r.k = calm < r.k ? Math.max(calm, r.k - dt * 8) : Math.min(calm, r.k + dt * 5); const wd = /^(wind|charge|L)/.test(id), fk = f.st === 'wind' && f.b && f.b.feint > 0, w = r.live, rt = G.rt, z = 1 - Math.exp(-dt * 14), to = wd ? fk ? [0, 0, 5 * Math.sin(rt * 27), 4 * Math.sin(rt * 19)] : [6 * Math.sin(rt * 2.9 + 1.7), 2.5 * Math.sin(rt * 4.1 + 1), 3 * Math.sin(rt * 5.2 + 1) + 6 * Math.sin(rt * 2.9 + 1.7), 5 * Math.sin(rt * 4.1 + 1)] : [s.hx * 40, -s.hy * M * 0.5, s.ex * 90, -s.ey * M * 0.7];
    for (let i = 0; i < 4; i++) w[i] += (clamp(to[i], -16, 16) * r.k - w[i]) * z; const add = (k, x, y) => { now[at[k]] += x; now[at[k] + 1] += y; };
    if (Math.abs(w[0]) + Math.abs(w[1]) + Math.abs(w[2]) + Math.abs(w[3]) > 0.02) { const [hx, hy, ex, ey] = w; add('W', hx, hy); add('kR', hx * 0.45, hy * 0.4); add('kL', hx * 0.45, hy * 0.4); add('C', (hx + ex) / 2, (hy + ey) / 2); add('hd', ex, ey); add('sR', ex * 0.8, ey * 0.8); add('sL', ex * 0.8, ey * 0.8); add('H', ex, ey); add('wL', ex, ey); }
    near2(now, r.art, /^(swing|ko|judged|g[bp])/.test(id));
    if (dt > 0) for (let i = 0; i < N; i++) r.vel[i] = clamp((now[i] - r.cur[i]) / dt, -9e3, 9e3); r.cur = now.slice(); r.p = open(r.cur); r.J = Rig.solve(r.p, r.art); r.im = null; r.wd = wd;
  }
  // ---- 給 foot.js 看的「姿勢」：只有一個，關節與圖每次都照現在的姿勢算
  const mx = x => (x - Rig.OX) / M, my = y => (Rig.OY - y) / M, me = () => G.V.f[1].rg || G.V.f[1].rg0, P1 = () => me().p, turn = (o, x, y, a) => { const c = Math.cos(a), s = Math.sin(a); return [mx(o[0] + x * c - y * s), my(o[1] + x * s + y * c)]; };
  const BEHIND = { head: 0.95, chest: 1.35, leg: 1.16 };      // 直式：錘頭最遠伸到身後多少公尺（量自畫面，含一點邊），打身橫著收，伸得最遠。橫式兩邊很空，不必多退
  const POSE = {
    whole: 1, get rear() { const o = G.A.f[1]; return me().wd || G.V.f[1].st === 'swing' ? LEG && portrait && !o.foul ? BEHIND[o.target] : 0.88 : 0; },      // 一起手鏡頭就退一點，錘在身後才不會切到
    get hip() { const p = P1(); return [mx(p.W[0]), my(p.W[1])]; }, get head() { const p = P1(); return turn(p.hd, 20, 20, p.ha * Math.PI / 180); }, get chest() { const p = P1(); return [mx(p.W[0] + (p.C[0] - p.W[0]) * 0.55 - 6), my(p.W[1] + (p.C[1] - p.W[1]) * 0.55)]; }, get sh() { const p = P1(); return [mx(p.sR[0]), my(p.sR[1])]; },
    get tip() { const r = me(), q = r.jab && /^(swing|rec|beat)/.test(r.id) ? r.J.butt : r.p.H; return [mx(q[0]), my(q[1])]; }, get grip() { const g = me().J.gR; return [mx(g[0]), my(g[1])]; }, get hand() { return this.grip; }, get ang() { return (P1().ha - 7) * 0.0165; },
    get bf() { const p = P1(), l = smooth(0.95, 0.75, my(p.W[1])) * smooth(0.6, 1, mx(p.aR[0])); return lerp(mx(p.aR[0]) + 0.06, -0.55, l); }, get ff() { return mx(P1().aL[0]) + 0.09; }, get img() { return shot().im; }, get src() { return shot().src; }, get box() { return shot().box; } };
  function shot() { const r = me(), k = clamp(G.cam.s * (typeof DPR === 'number' ? DPR : window.devicePixelRatio || 1), 120, 340) / M; if (r.im && Math.abs(r.im.k - k) < 0.02) return r.im; const o = Rig.draw(r.p, r.art, OD[r.od], k, r.J); if (!o) { const q = Skin.foe[SHEET].pose.step; return { im: Foot.IMG[`foot-${SHEET}`], src: q.src, box: q.box }; } o.k = k; return r.im = o; }
  const spot = n => { const p = K[n], J = Rig.solve(p, plain(p.by)), q = n === 'jab' ? J.butt : p.H; return { tip: [mx(q[0]) + 0.02, my(q[1])], hip: [mx(p.W[0]), my(p.W[1])] }; };
  let state = 0; const wait = () => new Promise(r => { requestAnimationFrame(r); setTimeout(r, 40); });
  async function get(n) { const u = `assets/fight/${n}.webp?v=${BUILD}`; try { const r = await fetch(u); if (!r.ok) throw 0; return await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch (e) { return Skin.pic('fight/' + n); } }
  function begin() { state = 1; Rig.load(get, wait, Chop.turn).then(() => { const T = Skin.foe[SHEET].pose; T['+rig'] = POSE; T['+strike'] = spot('strike'); T['+hitB'] = spot('hitB'); T['+jab'] = spot('jab'); if (LEG) T['+hitL'] = spot('hitL'); state = 2; }).catch(() => { if (!Rig.dead) setTimeout(() => { state = 0; }, 20000); }); }
  Rig.want = () => { if (!state) begin(); return state === 2 || Rig.dead; };      // 先載好零件再開打（守橋第二波一開場就要走上來）；平常還是打到黑砧才載
  // ---- 接到 foot.js 留的掛勾
  const mine = (v, f) => v.i === 1 && f.weapon === 'hammer' && !!Skin.foe[SHEET] && Foot.skin(1, 'hammer') === `foot-${SHEET}`, kind0 = Chop.kind, after0 = Chop.after, whole0 = Chop.whole, tag0 = tagSpot;
  Chop.kind = (v, f) => { kind0(v, f); if (v.rg) v.kind = { ...v.kind, hit0: v.kind.hit, hit: v.kind.jab ? '+jab' : low(f) ? '+hitL' : f.target === 'head' ? '+strike' : '+hitB' }; };      // 前踏多少用新的命中姿勢算
  tagSpot = (w, h, v, cur) => v.rg && cur ? [cur.gx, cur.gy] : tag0(w, h, v, cur);      // 字卡：同一下從頭到尾不搬家
  Chop.whole = (v, f) => {
    if (!mine(v, f)) return whole0 ? whole0(v, f) : false; if (!state) begin();
    if (v.rg && (!Rig.ok || Foot.table(Foot.skin(1, 'hammer'))['+rig'] !== POSE)) { v.rg = null; if (v.kind && v.kind.hit0) v.kind = { ...v.kind, hit: v.kind.hit0 }; }
    if (!v.rg && state === 2 && Rig.ok && /^(idle|wind|guard)$/.test(f.st) && (!v.p || V[v.p]) && Foot.table(Foot.skin(1, 'hammer'))['+rig'] === POSE) { v.rg = v.rg0 = { id: 'idlestep', seg: null, cur: V[v.p || 'step'].slice(), vel: new Float64Array(N), art: plain(K[v.p || 'step'].by), od: 'A', t: G.A.t, live: [0, 0, 0, 0], k: 0, new: G.A.t, base: 0 }; v.rg.seg = build(v.rg.cur, null, v.rg.art, G.A.t, [[G.A.t + (v.p && v.p !== 'step' ? 0.3 : 0.05), 'step', S5]]); }
    return !!v.rg || (whole0 ? whole0(v, f) : false);
  };
  Chop.after = (s, v, f, el) => {
    if (after0) after0(s, v, f, el); const r = v.rg; if (!r) return; const far = v.aim ? v.aim.l : 0; step(v, f, s, el); if (f.st !== 'stun' && f.st !== 'down') v.age = 0;      // 停格看「這張圖放了多久」：挨打的人先擺到受擊的姿勢才停
   
    s.p = '+rig'; s.hx = s.hy = s.ex = s.ey = s.k = s.rot = s.arm = s.bend = s.gx = s.gy = 0; s.to = null; s.r = 30; s.still = false;
    if (r.id === 'won' && el > 1.6) { v.rg = null; s.p = 'win'; return; }
    if (f.st === 'swing') { s.l = lerp(Math.min(0.04, far), far, smooth(0, 0.085, f.t)); s.vr = 26; } else if (r.wd) { s.l = f.st === 'beat' || f.n ? lerp(far, 0.04, smooth(0, 0.35, G.A.t - r.base)) : Math.min(s.l, 0.04); s.vr = 9; }
    else if (/^(rec|beat|ko)/.test(r.id)) { const D = f.st === 'beat' ? 1 : f.dur || 0.6; s.l = far * (1 - smooth(D * 0.42, D * 0.95, f.t)); s.vr = 9; }
    if (GH()) Guard.foeAnvil(s, v, f);
  };
}
