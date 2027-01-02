'use strict';
// 鐵喉龍的骨架：兩腳兩翼，前肢就是翅膀。307 點＝1 公尺，地面 y＝858，x 向右、y 向下、z 朝鏡頭；龍面向左。骨頭在立體裡擺，用一台固定的鏡頭投影，手臂朝鏡頭伸就自然變短。
// 身體不會像果凍的原因：軀幹、脖子、尾巴是 48 節固定長度的中軸，每節站著一根硬的肋；姿勢只改節與節的夾角。手腳是一串硬肋，只有關節附近會轉。頭、下顎、翼腕、腳掌整塊硬的，會變形的只有翼膜。
// Dragon.solve(P) 只算位置（畫圖與接觸點共用）；Dragon.mesh(S) 把每塊皮的三角形排好，交給 skin.js 畫。姿勢 P 全是數字，見 REST。
const Dragon = (() => {
const R = Math.PI / 180, GY = 858, OX = 720, CX = 330, CY = -60, CD = 1950;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a)), nor = a => mul(a, 1 / (len(a) || 1)), cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const pr = p => { const s = CD / (CD - p[2]); return [CX + (p[0] - CX) * s, CY + (p[1] - CY) * s, s]; }, dir = (az, el) => [-Math.cos(az * R) * Math.cos(el * R), -Math.sin(el * R), Math.sin(az * R) * Math.cos(el * R)];      // az：0 朝騎士、90 朝鏡頭、180 朝後；el：往上為正
function curve(K) {      // 單調三次：到了關鍵姿勢速度自然歸零或順勢通過，不會衝過頭
  const n = K.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((K[i + 1][1] - K[i][1]) / (K[i + 1][0] - K[i][0]));
  for (let i = 0; i < n; i++) { if (!i || i === n - 1 || d[i - 1] * d[i] <= 0) m.push(0); else { const a = K[i][0] - K[i - 1][0], b = K[i + 1][0] - K[i][0]; m.push(3 * (a + b) / ((2 * b + a) / d[i - 1] + (b + 2 * a) / d[i])); } }
  return t => { if (t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (t > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / h, v = u * u, w = v * u; return (2 * w - 3 * v + 1) * K[i][1] + (w - 2 * v + u) * h * m[i] + (3 * v - 2 * w) * K[i + 1][1] + (w - v) * h * m[i + 1]; };
}
// ---------- 體型（骨長都是固定的） ----------
const Y = { trunk: 425, neck: 455, tail: 590, up: 208, fore: 284, th: 216, sh: 208, me: 122, HX: 990, HY: 416, hw: 66 }, FIN = [840, 770, 650];
const PROF = [[-1, 2, 2], [-.7, 17, 20], [-.4, 31, 38], [-.15, 46, 66], [0, 55, 86], [.22, 52, 78], [.45, 56, 116], [.70, 68, 184], [.90, 78, 196], [1.10, 60, 146], [1.32, 44, 92], [1.62, 38, 56], [2, 37, 43]], TT = curve(PROF.map(e => [e[0], e[1]])), BB = curve(PROF.map(e => [e[0], e[2]]));
const NL = 18, NT = 14, NN = 16, N = NL + NT + NN, SS = i => i <= NL ? i / NL - 1 : i <= NL + NT ? (i - NL) / NT : 1 + (i - NL - NT) / NN;      // 位置 s：-1 尾尖、0 骨盆、1 頸根、2 頭骨
const REST = {
  x: 0, y: 0, pit: 11, arch: 16,                       // 骨盆前後、上下（正＝低）；軀幹抬幾度；腰往上拱幾度
  nb: 146, nm: 98, nt: 170, ha: 14, jaw: 8,            // 頸根、頸中、頭後的方向（180 朝前、90 朝上）；低頭；張嘴
  psi: 0, tw: 0, sf: 0, su: 0,                         // 身體轉向鏡頭；肩帶多轉；近側肩胛往前、往上送幾點
  tb: -18, tm: -12, tt: 12, me: 62,                    // 尾根、尾中、尾尖；後腳掌立起幾度
  wx: 596, wy: 796, wz: 62, hd: 182, hl: 1,            // 近側翼腕的位置；大爪在畫面上的方向、因為朝向鏡頭而剩幾成長
  ex: 1, ey: -.12, ez: .22,                            // 近側肘往哪邊凸
  aa: 174, ae: 71, ba: 176, be: 21,                    // 近側翼指：前緣、後緣的方位與仰角
  fx: 486, fy: 806, fz: -84, fd: 190, fa: 84, fb: 56,  // 遠側翼腕、爪的方向、翼指前緣與後緣的仰角
  hx: 0, hy: 0, kx: 0, ky: 0,                          // 近、遠側後腳離開站位多少
  eye: 1 };
const CH = Object.keys(REST), quad = (a, b, c, u) => a * (1 - u) * (1 - u) + (4 * b - a - c) * u * (1 - u) + c * u * u, v2 = a => [Math.cos(a * R), -Math.sin(a * R)], LEN = i => i < NL ? Y.tail / NL : i < NL + NT ? Y.trunk / NT : Y.neck / NN;
function angles(P) { const a = []; for (let i = 0; i < NT; i++) { const u = (i + .5) / NT; a.push(180 - P.pit - P.arch * (.62 - cl((u + .05) / .80))); } for (let i = 0; i < NN; i++) a.push(quad(P.nb, P.nm, P.nt, (i + .5) / NN) + (P.nw ? P.nw[i] || 0 : 0)); const t = [], root = a[0] - 180; for (let i = 0; i < NL; i++) { const u = i / (NL - 1), k = ss(0, .34, u); t.push((root - 4) * (1 - k) + quad(P.tb, P.tm, P.tt, u) * k + 180 + (P.tail ? P.tail[i] || 0 : 0)); } let A = [...t.reverse(), ...a], B = A.slice(); for (let r = 0; r < 16; r++) { [A, B] = [B, A]; for (let i = 1; i < N - 1; i++) A[i] = (B[i - 1] + 2 * B[i] + B[i + 1]) / 4; A[0] = B[0]; A[N - 1] = B[N - 1]; } return A; }
const REF = { ...REST, pit: 10, arch: 14, nb: 141, nm: 92, nt: 168, tb: -18, tm: -8, tt: 14 };      // 皮是照這個姿勢畫的
const RIB = (() => { const a = angles(REF), p = Array(N + 1); p[NL] = [0, 0]; for (let i = NL; i < N; i++) { const f = v2(a[i]); p[i + 1] = [p[i][0] + f[0] * LEN(i), p[i][1] + f[1] * LEN(i)]; } for (let i = NL - 1; i >= 0; i--) { const f = v2(a[i]); p[i] = [p[i + 1][0] - f[0] * LEN(i), p[i + 1][1] - f[1] * LEN(i)]; }
  const ro = p.map((_, i) => (a[Math.max(0, i - 1)] + a[Math.min(N - 1, i)]) / 2), up = ro.map(r => { const f = v2(r); return [-f[1], f[0]]; }), top = p.map((q, i) => [q[0] + up[i][0] * TT(SS(i)), q[1] + up[i][1] * TT(SS(i))]), bot = p.map((q, i) => [q[0] - up[i][0] * BB(SS(i)), q[1] - up[i][1] * BB(SS(i))]);
  const I = p.map((_, i) => cl((SS(i) - .50) / .25) * cl((1.8 - SS(i)) / .25)); for (let k = 0; k < 36; k++) { const q = top.map(v => v.slice()); for (let i = 1; i < N; i++) for (const j of [0, 1]) top[i][j] += I[i] * .5 * ((q[i - 1][j] + q[i + 1][j]) / 2 - q[i][j]); }
  const m = p.map((_, i) => [(top[i][0] + bot[i][0]) / 2, (top[i][1] + bot[i][1]) / 2]), loc = (q, i) => { const f = v2(ro[i]), d = [q[0] - m[i][0], q[1] - m[i][1]]; return [d[0] * f[0] + d[1] * f[1], d[0] * up[i][0] + d[1] * up[i][1]]; }; return { L: m.slice(1).map((q, i) => Math.hypot(q[0] - m[i][0], q[1] - m[i][1])), de: m.slice(1).map((q, i) => { let d = Math.atan2(-(q[1] - m[i][1]), q[0] - m[i][0]) / R - a[i]; while (d > 180) d -= 360; while (d < -180) d += 360; return d; }), top: top.map(loc), bot: bot.map(loc) }; })();
// 中軸擺好；g(i,v)＝第 i 根肋上 v 的位置（0 背、1 腹），平面座標
function spine(P) { const a = angles(P), m = Array(N + 1), f = i => v2(a[i] + RIB.de[i]); m[NL] = [Y.HX + P.x, GY - Y.HY + P.y]; for (let i = NL; i < N; i++) { const d = f(i); m[i + 1] = [m[i][0] + d[0] * RIB.L[i], m[i][1] + d[1] * RIB.L[i]]; } for (let i = NL - 1; i >= 0; i--) { const d = f(i); m[i] = [m[i + 1][0] - d[0] * RIB.L[i], m[i + 1][1] - d[1] * RIB.L[i]]; }
  const q = m.map((_, i) => v2((a[Math.max(0, i - 1)] + a[Math.min(N - 1, i)]) / 2)); return { a, m, g: (i, v) => { const t = RIB.top[i], b = RIB.bot[i], u = t[0] + (b[0] - t[0]) * v, w = t[1] + (b[1] - t[1]) * v; return [m[i][0] + q[i][0] * u - q[i][1] * w, m[i][1] + q[i][1] * u + q[i][0] * w]; } }; }
let base = null; function strain(P) { base = base || spine(REF); const B = spine(P), o = []; for (let i = 1; i < N; i++) for (const v of [0, .25, .5, .75, 1]) { const d = S => { const p = S.g(i, v), q = S.g(i + 1, v); return Math.hypot(p[0] - q[0], p[1] - q[1]); }; o.push([d(B) / d(base), SS(i), v]); } return o; }      // 每格鱗片沿身體方向伸縮多少（1＝沒變）
function ik(a, w, l1, l2, pole) { const v = sub(w, a), D = len(v), d = Math.min(D, (l1 + l2) * .9995), f = nor(v), n = nor(sub(pole, mul(f, dot(pole, f)))), c = cl((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), s = Math.sqrt(1 - c * c); return { a, k: add(a, add(mul(f, l1 * c), mul(n, l1 * s))), e: add(a, mul(f, d)), miss: Math.max(0, D - d) }; }
function solve(P0) {
  const P = { ...REST, ...P0 }, B = spine(P), hx = B.m[NL][0], S = { P, B }, d3 = (q, s, z = 0) => { const w = P.psi * R * cl(s * 1.2), dx = q[0] - hx; return [hx + dx * Math.cos(w) + z * Math.sin(w), q[1], -dx * Math.sin(w) + z * Math.cos(w)]; };
  S.g = (i, v) => d3(B.g(i, v), SS(i)); const at = S.at = (s, v, z = 0) => { let i = 0; while (i < N - 1 && SS(i + 1) < s) i++; const k = cl((s - SS(i)) / (SS(i + 1) - SS(i))), a = B.g(i, v), b = B.g(i + 1, v); return d3([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], s, z); };
  S.skull = d3(B.m[N], 2); const ha = -P.ha * R, r2 = (v, an) => [v[0] * Math.cos(an) - v[1] * Math.sin(an), v[0] * Math.sin(an) + v[1] * Math.cos(an), 0]; S.head = v => add(S.skull, r2(v, ha)); S.jaw = v => add(S.head([-52, 22]), r2([v[0] + 52, v[1] - 22], ha - P.jaw * R)); S.HF = (a, b) => pr(S.head([a, b])); S.JF = (a, b) => pr(S.jaw([a, b]));
  // 肩胛頂 → 肩關節：貼著胸側，整塊往前送
  const sh = z => { const w = P.tw * R, k = z > 0 ? 1 : -.35, fw = nor(sub(at(1.02, .5), at(.80, .5))), a = add(at(.86, .02, z * .72), mul(fw, P.sf * k * .35)), b = add(add(at(.90, .55, z), mul(fw, P.sf * k)), [0, -P.su * k, 0]), c = at(.88, .5), tz = q => [q[0] + (q[2] - c[2]) * Math.sin(w), q[1], c[2] + (q[2] - c[2]) * Math.cos(w)]; return [tz(a), tz(b)]; };
  const wing = (z, w, pole) => { const h = sh(z), g = ik(h[1], w, Y.up, Y.fore, pole); g.s = h[0]; g.r = add(g.e, mul(nor(sub(g.k, g.e)), 6)); return g; };
  S.n = wing(Y.hw, [P.wx, P.wy, P.wz], [P.ex, P.ey, P.ez]); S.f = wing(-Y.hw, [P.fx, P.fy, P.fz], [1, -.12, -.2]); S.n.hd = P.hd; S.n.hl = P.hl; S.f.hd = P.fd; S.f.hl = 1;
  S.n.t = FIN.map((l, i) => add(S.n.r, mul(dir(P.aa + (P.ba - P.aa) * i / 2, P.ae + (P.be - P.ae) * i / 2), l))); S.f.t = FIN.map((l, i) => add(S.f.r, mul(dir(186 - 4 * i, P.fa + (P.fb - P.fa) * i / 2), l))); S.n.fl = at(.40, .60, 60); S.f.fl = at(.30, .6, -60);
  const leg = (z, fx, fy) => { const h = at(.03, .52, z), ball = [fx, GY - 18 + fy, z * 1.05], m = P.me * R, hk = add(ball, [Y.me * Math.cos(m), -Y.me * Math.sin(m), 0]), g = ik(h, hk, Y.th, Y.sh, [-1, -.05, 0]); g.ball = ball; g.s = add(h, mul(nor(sub(h, g.k)), 58)); return g; }; S.hn = leg(50, Y.HX - 30 + P.hx, P.hy); S.hf = leg(-50, Y.HX - 134 + P.kx, P.ky);
  S.hand = handFrame(S.n); S.handF = handFrame(S.f); S.claw = S.hand(158, 54); S.bite = [(S.HF(-236, 26)[0] + S.JF(-216, 26)[0]) / 2, (S.HF(-236, 26)[1] + S.JF(-216, 26)[1]) / 2]; S.miss = 0; for (const k of ['n', 'f', 'hn', 'hf']) if (S[k].miss > S.miss) { S.miss = S[k].miss; S.missN = k; S.missD = k[0] === 'h' ? 1 : S[k].a[0] > S[k].e[0] ? -1 : 1; }      // 哪隻構不到、差多少
  return S;
}
// 兩支爪：整塊硬的，a 沿大爪、b 往爪鉤的那一側；根部藏在翼腕的皮裡
const handFrame = g => { const E = pr(g.e), a = g.hd * R, s = E[2] * 1.06, c = [Math.cos(a) * s * g.hl, -Math.sin(a) * s * g.hl], u = [-Math.sin(a) * s, -Math.cos(a) * s]; return (p, q) => [E[0] + c[0] * p + u[0] * q, E[1] + c[1] * p + u[1] * q]; };
// ---------- 手腳：一串硬肋；關節 0 根部、1 肩（髖下）、2 肘（膝）… ----------
const ARM = [[0, 8, 8], [.08, 38, 44], [.17, 58, 66], [.3, 68, 76], [.6, 74, 82], [1, 66, 76], [1.3, 64, 74], [1.65, 54, 60], [1.9, 42, 50], [2, 39, 50], [2.12, 42, 48], [2.32, 46, 44], [2.62, 35, 34], [2.84, 30, 30], [3, 31, 33], [3.3, 34, 35], [3.7, 31, 29], [3.88, 27, 25], [3.97, 19, 18], [4, 12, 12]], LEG = [[0, 8, 10], [.08, 42, 48], [.17, 66, 74], [.3, 78, 84], [.55, 74, 78], [.82, 54, 54], [1, 49, 46], [1.22, 47, 58], [1.55, 39, 49], [1.85, 33, 38], [2, 33, 36], [2.25, 30, 31], [2.7, 29, 28], [3, 29, 28]];
const LN = 52, TP = {}, JW = { arm: [.34, .20, .34], leg: [.26, .22, .20] }; for (const [k, t] of [['arm', ARM], ['leg', LEG]]) { const f = curve(t.map(e => [e[0], e[1]])), b = curve(t.map(e => [e[0], e[2]])), end = t[t.length - 1][0]; TP[k] = { end, u: Array.from({ length: LN + 1 }, (_, i) => end * i / LN) }; TP[k].f = TP[k].u.map(f); TP[k].b = TP[k].u.map(b); }
const ix = (kind, u) => Math.min(LN, Math.round(LN * u / TP[kind].end)), CUFF = 74, J4 = g => [g.s, g.a, g.k, g.e, add(g.e, [Math.cos(g.hd * R) * CUFF * g.hl, -Math.sin(g.hd * R) * CUFF * g.hl, 0])],      // 手臂最後一節是翼腕：皮過了腕部往前收窄，像鞘一樣包住爪根
   JL = g => [g.s, g.k, g.e, g.ball];
function limb(kind, J) {      // J＝各關節的立體位置；回傳每根肋 { u, q 中心, a 前側, b 後側, s 遠近 }，畫面座標
  const T = TP[kind], Q = J.map(pr), W = JW[kind], nB = J.length - 1, D = [], o = []; for (let i = 0; i < nB; i++) { const d = [Q[i + 1][0] - Q[i][0], Q[i + 1][1] - Q[i][1]], l = Math.hypot(d[0], d[1]); D.push(l > 8 ? [d[0] / l, d[1] / l] : null); } for (let i = 0; i < nB; i++) if (!D[i]) D[i] = D[i - 1] || D[i + 1] || [0, 1];
  for (let i = 0; i <= LN; i++) { const u = T.u[i], j = Math.min(nB - 1, Math.floor(u)), f = u - j; let x = Q[j][0] + (Q[j + 1][0] - Q[j][0]) * f, y = Q[j][1] + (Q[j + 1][1] - Q[j][1]) * f, d = D[j]; const s = Q[j][2] + (Q[j + 1][2] - Q[j][2]) * f, jn = Math.round(u);
    if (jn > 0 && jn < nB) { const w = W[jn - 1], v = (u - jn) / w; if (Math.abs(v) < 1) { const h = (v + 1) / 2, e = h * h * (3 - 2 * h), A = D[jn - 1], C = D[jn], a0 = Math.atan2(A[1], A[0]); let a1 = Math.atan2(C[1], C[0]); while (a1 - a0 > Math.PI) a1 -= 2 * Math.PI; while (a1 - a0 < -Math.PI) a1 += 2 * Math.PI; const a = a0 + (a1 - a0) * e; d = [Math.cos(a), Math.sin(a)]; const bz = c => { const m = Q[jn][c], p0 = m + (Q[jn - 1][c] - m) * w, p2 = m + (Q[jn + 1][c] - m) * w; return p0 * (1 - h) * (1 - h) + 2 * m * h * (1 - h) + p2 * h * h; }; x = x * .35 + bz(0) * .65; y = y * .35 + bz(1) * .65; } }
    const F = T.f[i] * s, B = T.b[i] * s; o.push({ u, s, q: [x, y], a: [x - d[1] * F, y + d[0] * F], b: [x + d[1] * B, y - d[0] * B] }); }
  return o; }
// 翼：三根翼指從翼腕長出來，微彎；膜＝相鄰兩根之間的面，邊緣往內收成弧。pan[i](r 沿翼指 0…1, w 橫跨 0…1)
function wingGeo(g, SAG = SAG0) { const e = pr(g.r), T = g.t.map(pr), f = pr(g.fl), k = pr(g.k), sk = g.t[0][2] < 0 ? .5 : 1, q3 = (b, q) => r => { const i = (1 - r) * (1 - r), j = 2 * r * (1 - r), h = r * r; return [e[0] * i + b[0] * j + q[0] * h, e[1] * i + b[1] * j + q[1] * h]; }, C = [...T.map(q => q3([(e[0] + q[0]) / 2 + (q[1] - e[1]) * .10, (e[1] + q[1]) / 2 - (q[0] - e[0]) * .10], q)), q3([0, 1].map(c => k[c] * .55 + (e[c] + f[c]) / 2 * .45), f)];
  const pan = SAG.map((sag, i) => { const a = C[i](.9), b = C[i + 1](.9), so = cl(Math.hypot(a[0] - b[0], a[1] - b[1]) / 190, .3, 1); return (r, w) => { const q = r * (1 - sag * sk * so * 4 * w * (1 - w) * (.55 + .45 * Math.min(1, r * 1.2))), A = C[i](q), B = C[i + 1](q); return [A[0] + (B[0] - A[0]) * w, A[1] + (B[1] - A[1]) * w]; }; }); return { e, T, C, pan }; }
const SAG0 = [.25, .25, .2], finW = r => 16 - 13 * r + 3 * Math.exp(-(((r - .42) / .05) ** 2)), NF = 9;      // 翼指粗細：翼腕那頭粗，中間一節關節
// 背刺：長在肋上，跟著那根肋走
const TH = (() => { const H = [15, 21, 17, 26, 19, 30, 22, 33, 25, 35, 28, 32, 23, 29, 19, 25, 17, 21], o = []; let k = 0; for (let i = 8; i < N - 2; i += 1.5) { const a = Math.floor(i); o.push({ i: a, f: i - a, h: H[k++ % H.length] * (i < 16 ? .6 : 1) }); } return o; })();
const thorn = (S, e) => { const a = pr(S.g(e.i, 0)), b = pr(S.g(e.i + 1, 0)), v = pr(S.g(e.i, 1)), m = [a[0] + (b[0] - a[0]) * e.f, a[1] + (b[1] - a[1]) * e.f], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], g = -d[1] * (a[0] - v[0]) + d[0] * (a[1] - v[1]) > 0 ? 1 : -1; return (p, q) => [m[0] + d[0] * p - d[1] * g * q, m[1] + d[1] * p + d[0] * g * q]; };
// ---------- 皮：每一塊的格點。同一套格點在原圖上的位置記在 assets/beast/dragon.js ----------
const VC = [0, .3, .55, .8, 1], KC = [.16, .5, .84], RR = [0, .25, .5, .75, 1], WW = [0, .12, .25, .38, .5, .62, .75, .88, 1], PADW = 9;
const edge = (a, b, m) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = m / d; return [[a[0] + (a[0] - b[0]) * k, a[1] + (a[1] - b[1]) * k], [b[0] + (b[0] - a[0]) * k, b[1] + (b[1] - a[1]) * k]]; }, at2 = (a, b, v) => [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v];
const trunkGrid = S => { const o = []; for (let i = 0; i <= N; i++) { const a = pr(S.g(i, 0)), b = pr(S.g(i, 1)), e = edge(a, b, PADW), q = [e[0], ...VC.map(v => at2(a, b, v)), e[1]]; if (!i) { const m = at2(a, b, .5); q.forEach((v, k) => { q[k] = at2(v, m, .82); }); } o.push(q); } return o; };
const limbGrid = L => L.map(r => { const e = edge(r.a, r.b, PADW * r.s); return [e[0], ...KC.map(v => at2(r.a, r.b, v)), e[1]]; });
const panGrid = (W, i) => { const f = W.pan[i], s = W.e[2], G = RR.map(r => WW.map(w => f(r, w))); G.push(G[4].map((q, j) => { const p = G[3][j], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, k = PADW * s / l; return [q[0] + (q[0] - p[0]) * k, q[1] + (q[1] - p[1]) * k]; })); return G; };
const finGrid = (W, i) => { const s = W.e[2], o = [], C = W.C[i]; for (let j = 0; j <= NF; j++) { const r = j / NF, a = C(Math.max(0, r - .05)), b = C(Math.min(1, r + .05)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = 26 * s, q = C(r), x = -(b[1] - a[1]) / l * w, y = (b[0] - a[0]) / l * w; o.push([[q[0] + x, q[1] + y], [q[0] - x, q[1] - y]]); } const a = o[NF - 1], b = o[NF]; o[NF] = b.map((q, k) => { const l = Math.hypot(q[0] - a[k][0], q[1] - a[k][1]) || 1; return [q[0] + (q[0] - a[k][0]) * 8 / l, q[1] + (q[1] - a[k][1]) * 8 / l]; }); return o; };
const MR = 6, mouthGrid = S => { const [a, b] = [[S.HF(-10, 26), S.HF(-70, 24), S.HF(-130, 22), S.HF(-216, 20)], [S.JF(-10, 26), S.JF(-70, 26), S.JF(-130, 30), S.JF(-206, 22)]]; return Array.from({ length: MR + 1 }, (_, i) => { const r = a.map((q, k) => at2(q, b[k], i / MR)); r[3] = at2(r[3], r[2], .62 * Math.sin(Math.PI * i / MR)); return r; }); },      // 前緣往喉嚨裡收成弧形，不是一刀切
  mouthUV = u => { const o = []; for (let i = 0; i <= MR; i++) for (let k = 0; k < 8; k++) o.push(u[k] + (u[8 + k] - u[k]) * i / MR); return o; };
const scarGrid = S => [0, 1, 2, 3, 4].map(i => [0, 1, 2, 3, 4].map(j => pr(S.at(.86 + .46 * i / 4, .16 + .66 * j / 4))));
return { solve, pr, REST, REF, CH, N, NL, SS, TH, GY, OX, Y, FIN, FK: finW, NF, LN, TP, WW, RR, VC, KC, ix, limb, J4, JL, wingGeo, thorn, handFrame, trunkGrid, limbGrid, panGrid, finGrid, mouthGrid, mouthUV, scarGrid, strain, curve, ss, cl };
})();
if (typeof window !== 'undefined') window.Dragon = Dragon;
