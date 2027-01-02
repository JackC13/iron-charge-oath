'use strict';
// 讓位：龍和騎士的身體不能疊在一起。只管畫面上站在哪裡，不碰規則（判定、傷害、時間都在 rules.js）。
// 做法：每一格把兩個人的輪廓切成 4 公分一排，算龍要往後多少才剛好不碰到騎士。騎士的前緣量自每張姿勢圖（assets/beast/body.js），龍的輪廓就是骨架算出來的皮的邊線。
// 兵器不算（砍進龍身是打中）；龍正用來打人的部位，在碰到的前後一小段也不算（咬＝頭、揮＝近側翼爪），不然就變成隔空打中。
const Room = (() => {
const D = Dragon, B = window.BEAST_BODY, U = 307, DX = 2.62, STEP = 0.04, NB = 72, wx = x => DX + (x - 720) / U, wy = y => (858 - y) / U, K = new Float32Array(NB);
const dec = {}, rows = (w, p) => { const k = w + p; if (dec[k]) return dec[k]; const s = (B.man[w] || {})[p] || B.man[w].mid || B.man[w].low, o = []; for (let i = 0; i < s.length; i += 2) o.push(s[i] === '-' ? null : (parseInt(s.slice(i, i + 2), 36) - 50) / 50); return dec[k] = o; };
// 騎士這一格每一排的最前面（世界座標）；pt＝foot.js 把圖上的點變成世界座標的那一支
function man(v, pt) {
  K.fill(-9); if (v.mr) { Hammer.edge(v, seg); return; } if (v.sr && v.sr.J) { Ward.edge(v, seg); return; } front(v, pt, v.p, v.q); if (v.p === 'sweep' && v.age < 0.02 && v.rq && v.rp) { front(v, pt, v.rp, v.rq); for (let k = NB - 1; k >= 5; k--) for (let j = 1; j < 6; j++) if (K[k - j] > K[k]) K[k] = K[k - j]; }      // 戰錘剛揮下來那一格，圖是從上一個姿勢變形過來的，手還在前面、而且正往上抬：兩個姿勢都算，再往上多算 20 公分
}
const seg = (x0, a, x1, b) => { const y0 = a / STEP, y1 = b / STEP, n = Math.max(1, Math.ceil(Math.abs(y1 - y0) * 2)); for (let j = 0; j <= n; j++) { const k = Math.floor(y0 + (y1 - y0) * j / n), x = x0 + (x1 - x0) * j / n; if (k >= 0 && k < NB && x > K[k]) K[k] = x; } };
function front(v, pt, p, q) {
  const R = rows(v.weapon, p), z = [0, 0], u = Object.create(v); u.q = Object.create(q); u.q.z = z; let a = null;
  for (let i = 0; i < R.length; i++) { if (R[i] === null) { a = null; continue; } z[0] = R[i]; z[1] = (i + 0.5) * STEP; const b = pt(u, 'z'), y1 = b[1] / STEP, y0 = a ? a[1] / STEP : y1 - 0.5, x0 = a ? a[0] : b[0], n = Math.max(1, Math.ceil(Math.abs(y1 - y0) * 2)); for (let j = 1; j <= n; j++) { const k = Math.floor(y0 + (y1 - y0) * j / n), x = x0 + (b[0] - x0) * j / n; if (k >= 0 && k < NB && x > K[k]) K[k] = x; } a = b; }
}
// 龍往後多少才不碰到；no：這一刻不算的部位；only：只算這個部位。m：想留的空隙
function need(S, no, m, only, cap = 0) {      // cap：脖子接頭那一端的皮比最後一節再多出去多少點
  let g = -9; const one = (x, y) => { const k = Math.floor(wy(y) / STEP); if (k < 0 || k >= NB) return; const e = K[k] + m - wx(x); if (e > g) g = e; }, line = (a, b) => { const n = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 11)); for (let i = 0; i < n; i++) one(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); };
  let p0 = null, q0 = null; if (!only) for (let i = D.NL + 5; i <= D.N; i++) { const p = D.pr(S.g(i, 0)), q = D.pr(S.g(i, 1)); if (p0) { line(p0, p); line(q0, q); } p0 = p; q0 = q; if (cap && i === D.N) { const a = [p[0] - cap, p[1]], b = [q[0] - cap, q[1]]; line(p, a); line(a, b); line(b, q); } }
  if (only ? only === 'head' : no !== 'head') { for (const [a, b] of B.part.head) one(...S.HF(a, b)); for (const [a, b] of B.part.jaw) one(...S.JF(a, b)); }
  for (const [n, k, f] of [['arm', 'n', S.hand], ['far', 'f', S.handF]]) { if (only && only !== n) continue; if (no !== n) { for (const e of D.limb('arm', D.J4(S[k]))) { one(e.a[0], e.a[1]); one(e.b[0], e.b[1]); } for (const [a, b] of B.part.hand) one(...f(a, b)); } if (only) continue; const W = D.wingGeo(S[k]); for (let i = 0; i < 3; i++) for (let w = 0; w <= 1; w += 0.125) { let p = null; for (let r = 0; r <= 1; r += 0.125) { const q = W.pan[i](r, w), c = [q[0] - 14, q[1]]; if (p) line(p, c); else one(c[0], c[1]); p = c; } } }      // 翼指有粗細，多算 14 點；點和點之間要連起來，不然會漏掉中間那幾排
  return g;
}
// 這一刻哪個部位正在碰人：碰到前 0.1 秒開始，算 0.6 秒（出手被打斷也一樣，爪還在他身上）
function touching(A, d) { const f = A.f[1]; if (f.st === 'swing' && f.dur - f.t < 0.1 && d.hitId !== f.atkId) { d.hitId = f.atkId; d.hitT = A.t; d.hitP = { head: 'head', chest: 'arm' }[f.target] || ''; } return A.t - (d.hitT ?? -9) < 0.6 ? d.hitP : ''; }
const shift = (P, x) => { for (const c of ['x', 'wx', 'fx', 'hx', 'kx']) P[c] += x * U; }, slide = (v, x) => { v.x -= x; v.fb.x -= x; v.ff.x -= x; for (const q of v.rib) q.x -= x; }, down = (q, by) => Math.max(0, (q || 0) - by);
// 騎士自己的站位照原來的算法算，讓開的量另外記著：算之前先還回去
function undo(v) { if (v.yld) slide(v, -v.yld); v.yl0 = v.yld || 0; v.yld = 0; }
// 嘴、爪頂在戰錘的柄上（m7.4-c28）：上面的讓位和反應都算完以後再對準一次。嘴用彎脖子去就，爪用翼腕去就，身體和腳不動；放開時 play.js 會把這些慢慢退掉
function onHaft(d) {
  const P = d.P, bite = d.mv === 'bite', k = bite ? ['nb', 'nm', 'nt'] : ['wx', 'wy'], w = Guard.Drake.now(bite ? 'head' : 'chest'), q = [720 + (w[0] - DX) * U, 858 - w[1] * U], at = S => bite ? S.bite : S.claw, b0 = k.map(c => P[c]), lim = bite ? 40 : 340, cap = bite ? 7 : 160, lam = bite ? 6 : 1e-3;
  for (let n = 0; n < 10; n++) {
    const p = at(d.S), e = [q[0] - p[0], q[1] - p[1]]; if (Math.hypot(...e) < 2) break; const J = k.map(c => { const o = P[c]; P[c] = o + 1; const r = at(D.solve(P)); P[c] = o; return [r[0] - p[0], r[1] - p[1]]; });
    let a = lam, b = 0, c = lam; for (const g of J) { a += g[0] * g[0]; b += g[0] * g[1]; c += g[1] * g[1]; } const t = a * c - b * b, y = [(e[0] * c - e[1] * b) / t, (e[1] * a - e[0] * b) / t], u = J.map(g => g[0] * y[0] + g[1] * y[1]), z = Math.min(1, cap / Math.max(1e-6, ...u.map(Math.abs)));      // 阻尼最小平方：每一節一起分擔，脖子打直時也不會亂甩
    k.forEach((c, i) => { P[c] = clamp(P[c] + u[i] * z, b0[i] - lim, b0[i] + lim); }); d.S = D.solve(P);
  }
  Guard.Drake.mark(w); if (d.gof) k.forEach((c, i) => { d.gof[c] = (d.gof[c] || 0) + P[c] - b0[i]; });
}
// 每一格：騎士正往前踏、剛打完或被打退時，他晚一步進來（反正人就在動）；其他時候龍少往前一點
function step(A, v, d, pt, dt) {
  if (!v.p) return; if (v.p !== v.p1) { v.rp = v.p1; v.rq = v.q1; v.p1 = v.p; v.q1 = v.q; } man(v, pt); const f = A.f[0], o = A.f[1], left = o.st === 'swing' ? o.dur - o.t : 9, part = { head: 'head', chest: 'arm' }[o.target];
  // 咬、揮快到的時候騎士剛好退開一點，會差幾公分碰不到：身體再往前送，讓嘴、爪真的碰到人（後撤步閃開的不追）
  const haft = o.st === 'swing' ? d.haft : typeof Guard !== 'undefined' && Guard.Drake && [G.V.gd, G.V.wd].some(g => g && g.h === 'beast' && g.u < 0.6);      // 打在戰錘的柄上：對準的是柄，不用再往身上送
  if (left < 0.1 && part && f.st !== 'step' && !haft) { const m = need(d.S, '', 0.06, part); d.pull = Math.max(d.pull || 0, Math.min(0.45, Math.max(0, -m)) * Math.min(1, (0.1 - left) / 0.08)); } else if (d.pull) d.pull = down(d.pull, dt * 1.6);
  // 劍快砍到頭、剛砍到的時候一樣：差幾公分構不到，頭往前迎一點（只用掉中間的空隙，不會把騎士頂開；一格最多 8 公分）
  const near = f.st === 'swing' ? f.dur - f.t : 9; if (v.weapon === 'sword' && f.target === 'head' && (near < 0.05 || f.st === 'rec' && f.t < 0.15)) { const [tx, ty] = pt(v, 'tip'); let g = 9; for (const [a, b] of B.part.head) { const [x, y] = d.S.HF(a, b); if (Math.abs(wy(y) - ty) < 0.07) g = Math.min(g, wx(x) - tx); } const p0 = d.pull || 0; if (g < 9) d.pull = Math.max(p0, Math.min(p0 + 0.08, clamp(g + 0.16, 0, 0.3), -need(d.S, '', 0.02))); }
  if (d.pull > 0.001) { d.P.x -= d.pull * U; d.P.wx -= d.pull * U; d.P.fx -= d.pull * U; d.S = D.solve(d.P); }
  const mg = v.mr ? 0.045 : v.p === 'butt' ? 0 : 0.02, n = Math.max(0, need(d.S, touching(A, d), mg)), his = ['swing', 'rec', 'beat', 'stun', 'down'].includes(f.st), g = down(d.give, dt * 1.6), y0 = down(v.yl0, dt * (f.st === 'swing' ? 9 : 3)), y = his ? Math.max(n - g, y0) : y0;
  d.need = n; if (y > 0.001) { slide(v, y); v.yld = y; }
  // 騎士讓開以後爪子差一點才碰得到：只有爪再伸過去
  if (part === 'arm' && !haft && (left < 0.05 || o.st === 'rec' && o.t < 0.12) && y > 0.02 && f.st !== 'step') { const m = need(d.S, '', 0.14, 'arm') - y; if (m < 0) { d.P.wx -= Math.min(0.3, -m) * U; d.S = D.solve(d.P); } } d.give = Math.max(n - y, g); if (d.give > 0.001) { shift(d.P, d.give); d.S = D.solve(d.P); } else d.give = 0;
  // 踏步、抬腳以後膝蓋和高度會變：再量一次，還碰到就再讓一點
  if (v.mr) Hammer.plant(v, f, dt); else if (v.weapon === 'sword') Foot.skip(v, f, dt); else return;
  for (let i = 0; i < (v.mr ? 9 : 4); i++) {
    man(v, pt); const e = need(d.S, touching(A, d), v.mr ? 0.05 : 0.02, '', v.mr ? 24 : 0); if (e <= 0.001) break;
    if (his) { slide(v, e); v.yld = (v.yld || 0) + e; if (v.mr) Hammer.shove(v, e); else if (v.fp) v.fp = v.fp.map(x => x - e); } else { shift(d.P, e); d.S = D.solve(d.P); d.give += e; }
  }
  if (d.held) onHaft(d);
  // 戰錘：上面又多退了一點，爪子再跟過去，不然差幾公分碰不到
  if (v.mr && part === 'arm' && !haft && (left < 0.05 || o.st === 'rec' && o.t < 0.12) && v.yld > 0.02 && f.st !== 'step') { man(v, pt); const m = need(d.S, '', -0.04, 'arm'); if (m < 0) { d.P.wx -= Math.min(0.3, -m) * U; d.S = D.solve(d.P); const e = need(d.S, 'arm', 0.02, '', 24); if (e > 0) { d.P.wx += Math.min(-m, 0.3, e) * U; d.S = D.solve(d.P); } } }
}
return { step, undo, man, need, touching, K };
})();
if (typeof window !== 'undefined') window.Room = Room;
