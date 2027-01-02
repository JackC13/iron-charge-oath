'use strict';
// ---------- 黑砧的木偶：舊圖切出來的身體、手臂、錘，依關節當場組成一張圖（WebGL） ----------
// 為什麼不是一格一張：整套動作要兩百多張，解開後會超過 150 MB；零件只有一張圖，中間姿勢要幾張有幾張，挨打也能從任何姿勢接起。
// 身體是整張底圖依骨架變形（骨頭整塊轉，只在關節附近過渡）；上臂、前臂是固定長度的立體骨頭，畫面上變短只因為轉向鏡頭；錘永遠穿過握著它的拳頭。
// 兩張底圖要過渡時，外形用「離邊緣多遠」內插：邊緣一直是實的，不會有半透明的殘影。
// 座標：235.6 像素＝1 公尺，原點（兩腳中間的地面）在 (260, 620)，y 向下。零件與關節見 assets/anvil-atlas.js（trial/anvil/tools/pack.py 產生）。
const Rig = (() => {
const T = window.ANVIL, K = 235.6, OX = 260, OY = 620, D2 = Math.PI / 180, UP = { R: 95, L: 96 }, FORE = { R: 86, L: 74 }, NX = 18, NY = 30, N = (NX + 1) * (NY + 1), S = 1280, F = 1000;
const rot = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a); return [c * x - s * y, s * x + c * y]; }, clampR = (v, a, b) => v < a ? a : v > b ? b : v, ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
// ---------- 骨架：每根骨 [起點, 角度, 長度, 沿哪個方向伸縮, 用來算遠近的線段] ----------
function bones(j, segs) {
  const { W, C, hd, kR, aR, kL, aL } = j, pa = j.pa * D2, ha = j.ha * D2, at = (o, a) => (x, y) => { const [u, v] = rot(x, y, a); return [o[0] + u, o[1] + v]; }, w = at(W, pa), hR = [W[0] + j.hr[0], W[1] + j.hr[1]], hL = [W[0] + j.hl[0], W[1] + j.hl[1]], tA = ang(W, C) + Math.PI / 2, t = at(W, tA), h = at(hd, ha), add = (p, x, y) => [p[0] + x, p[1] + y], mid = (a, b, k) => [b[0] + (a[0] - b[0]) * k, b[1] + (a[1] - b[1]) * k];
  const B = [[W, pa, 1, 0], [W, tA, len(W, C), tA - Math.PI / 2], [hd, ha, 1, 0], [hR, ang(hR, kR), len(hR, kR)], [kR, ang(kR, aR), len(kR, aR)], [aR, j.fR * D2, 1, 0], [hL, ang(hL, kL), len(hL, kL)], [kL, ang(kL, aL), len(kL, aL)], [aL, j.fL * D2, 1, 0]]; for (const b of B) if (b[3] === undefined) b[3] = b[1];
  if (segs) B.segs = [[[w(-60, 14), w(20, 14)], [w(-60, 14), w(-85, 70)], [w(0, 20), w(0, 75)]], [[t(0, -30), t(-5, -80)], [t(-50, -35), t(-45, -110)], [t(30, -40), t(28, -100)]], [[h(-15, -10), h(25, 25)], [h(5, -40), h(-20, -70)], [h(-20, -70), h(-90, -5)]], [[mid(hR, kR, .28), kR]], [[kR, aR]], [[at(aR, j.fR0 || 0)(-2, 14), at(aR, j.fR0 || 0)(15, 38)]], [[mid(hL, kL, .3), kL]], [[kL, aL]], [[at(aL, j.fL0 || 0)(0, 14), at(aL, j.fL0 || 0)(48, 26)]]];
  return B;
}
const near = (x, y, [a, b]) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clampR(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); };
function prep() {      // 每張底圖的格點離各骨頭多遠只看原圖，算一次就好
  for (const n in T.B) {
    const b = T.B[n], j = { ...b.j }; if (Math.abs(j.fR) > 90) j.fR0 = j.fR * D2; if (Math.abs(j.fL) > 60) j.fL0 = j.fL * D2; const B = b.bones = bones(j, 1), [, , w, h] = b.s, p = b.p = new Float32Array(N * 2), u = b.u = new Float32Array(N * 2), W = b.w = new Float32Array(N * 9); let i = 0;
    for (let r = 0; r <= NY; r++) for (let c = 0; c <= NX; c++, i++) { const x = b.o[0] + w * c / NX, y = b.o[1] + h * r / NY; p[i * 2] = x; p[i * 2 + 1] = y; u[i * 2] = (b.s[0] + w * c / NX) / T.size[0]; u[i * 2 + 1] = (b.s[1] + h * r / NY) / T.size[1]; let s = 0; for (let k = 0; k < 9; k++) s += W[i * 9 + k] = (Math.min(...B.segs[k].map(q => near(x, y, q))) + 3) ** -4; for (let k = 0; k < 9; k++) W[i * 9 + k] /= s; }
  }
}
function skin(n, j, out) {      // 底圖 n 依關節 j 變形，回傳外框
  const b = T.B[n], B = bones(j), M = []; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let k = 0; k < 9; k++) { const [o, a, l, d] = b.bones[k], [q, a1, l1] = B[k], z = l === 1 ? 1 : l1 / l, R = a1 - a, c = Math.cos(R), s = Math.sin(R), C = Math.cos(d), E = Math.sin(d), xx = C * C * z + E * E, xy = C * E * (z - 1), yy = E * E * z + C * C, m = [c * xx - s * xy, c * xy - s * yy, s * xx + c * xy, s * xy + c * yy]; M.push([...m, q[0] - m[0] * o[0] - m[1] * o[1], q[1] - m[2] * o[0] - m[3] * o[1]]); }
  for (let i = 0; i < N; i++) { const x = b.p[i * 2], y = b.p[i * 2 + 1]; let X = 0, Y = 0; for (let k = 0; k < 9; k++) { const w = b.w[i * 9 + k], m = M[k]; X += w * (m[0] * x + m[1] * y + m[4]); Y += w * (m[2] * x + m[3] * y + m[5]); } out[i * 2] = X; out[i * 2 + 1] = Y; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; }
  return [x0, y0, x1, y1];
}
// ---------- 手臂：肩、腕之間兩段固定長度的骨頭（立體），手肘往 hint 那邊彎 ----------
function limb(s, w, z, hint, q) {
  let dx = w[0] - s[0], dy = w[1] - s[1], D = Math.hypot(dx, dy, z), S0 = s; if (D < 64) { z = (z < 0 ? -1 : 1) * Math.sqrt(64 * 64 - dx * dx - dy * dy); D = 64; }      // 手貼近肩膀：其實是伸到身前，手肘才不會突然翻面
  const m = UP[q] + FORE[q] - 0.6; if (D > m) { const k = m / D; S0 = [w[0] - dx * k, w[1] - dy * k]; dx *= k; dy *= k; z *= k; D = m; }
  const n = [dx / D, dy / D, z / D], a = (UP[q] ** 2 - FORE[q] ** 2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, UP[q] ** 2 - a * a)), d = hint[0] * n[0] + hint[1] * n[1] + hint[2] * n[2]; let e = [hint[0] - d * n[0], hint[1] - d * n[1], hint[2] - d * n[2]]; const l = Math.max(1e-6, Math.hypot(...e)); e = e.map(v => v / l);
  return { s: S0, e: [S0[0] + n[0] * a + e[0] * h, S0[1] + n[1] * a + e[1] * h], ez: n[2] * a + e[2] * h, slip: len(s, S0) };
}
// 關節：從參數算出兩手、手肘、手腕。art：R、L 各用哪張手（{ a, b, w }：由 a 過渡到 b）
// 錘柄在畫面上的方向與長短：yaw 轉向鏡頭時變短、錘頭略往下（鏡頭看下去，近的東西比較低）
function shaft(p) { const t = p.th * D2, y = (p.yaw || 0) * D2, c = Math.cos(y); return [Math.cos(t) * c, -Math.sin(t) * c + 0.38 * Math.abs(Math.sin(y))]; }
function solve(p, art) {
  const [ux, uy] = shaft(p), ua = Math.atan2(uy, ux), sep = Math.sqrt(Math.max(0, 40 ** 2 - (p.dR - p.dL) ** 2)) * (p.on > 0.5 ? 1 : 0), J = { H: p.H, butt: [p.H[0] - ux * p.bl, p.H[1] - uy * p.bl] };
  for (const q of 'RL') {
    const m = art[q + 'H'], A = T.P[m.a + '.' + q + 'H'].w, B = T.P[m.b + '.' + q + 'H'].w, v = [A[0] * (1 - m.w) + B[0] * m.w, A[1] * (1 - m.w) + B[1] * m.w], o = rot(...v, ua), d = p['d' + q], g = [p.H[0] - ux * d, p.H[1] - uy * d]; if (q === 'L' && sep) { const m = Math.hypot(ux, uy) || 1, z = ux < 0 ? -1 : 1; g[0] -= uy / m * sep * 0.6 * z; g[1] += ux / m * sep * 0.6 * z; }      // 兩手在柄上交換前後時，前手鬆開、從柄下面滑過去
     let w = [g[0] + o[0], g[1] + o[1]], G = g;
    if (q === 'L' && p.on < 0.999) { const t = p.on, a0 = ang(w, g), a1 = p.wa * D2; let da = (a0 - a1) % 6.2832; if (da > 3.1416) da -= 6.2832; if (da < -3.1416) da += 6.2832; w = [w[0] * t + p.wL[0] * (1 - t), w[1] * t + p.wL[1] * (1 - t)]; const a = a1 + da * t, l = Math.hypot(...A); G = [w[0] + Math.cos(a) * l, w[1] + Math.sin(a) * l]; }
    const r = limb(p['s' + q], w, p['z' + q], p['h' + q], q); J['s' + q] = r.s; J['e' + q] = r.e; J['ez' + q] = r.ez; J['w' + q] = w; J['g' + q] = G; J['slip' + q] = r.slip;
  }
  return J;
}
// ---------- WebGL ----------
let c = null, gl = null, dead = /[?&]gl=0/.test(location.search), P1, P2, P3, buf, ibuf, tC, tD, fbo = [], ok = false; const A0 = new Float32Array(N * 2), A1 = new Float32Array(N * 2), quad = new Float32Array(12);
const VS = 'attribute vec2 p,u,v;uniform vec4 m;varying vec2 a,b;void main(){a=u;b=v;gl_Position=vec4(p*m.xy+m.zw,0.,1.);}', HD = 'precision mediump float;varying highp vec2 a,b;uniform sampler2D C,D;uniform float w,q,R;', EDGE = 'vec4 fin(vec3 c,float d){float A=clamp(d*q+.5,0.,1.);return vec4(c*A,A);}';
const MIX = 'vec4 two(vec3 x,float dx,vec3 y,float dy){float ax=clamp(dx*q+.5,0.,1.)*(1.-w),ay=clamp(dy*q+.5,0.,1.)*w,s=ax+ay,d=dx*(1.-w)+dy*w;vec3 c=(x*ax+y*ay)/max(s,.01);float e=clamp((3.-d)/1.2,0.,1.)*clamp((.92-s)*4.,0.,1.);return fin(mix(c,vec3(.047,.039,.035),e),d);}';
async function init(rest) {      // 三支小程式分三格編，不擠在同一格
  c = document.createElement('canvas'); c.width = c.height = S; gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false }); if (!gl) { dead = true; return; }
  c.addEventListener('webglcontextlost', () => { dead = true; ok = false; });      // 掉了就退回舊的動作，不再重試
  const mk = fs => { const pr = gl.createProgram(), sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(pr, o); }; sh(gl.VERTEX_SHADER, VS); sh(gl.FRAGMENT_SHADER, HD + EDGE + fs); ['p', 'u', 'v'].forEach((n, i) => gl.bindAttribLocation(pr, i, n)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { dead = true; return null; } const o = { pr }; for (const n of ['m', 'C', 'D', 'w', 'q', 'R']) o[n] = gl.getUniformLocation(pr, n); return o; }, sd = u => `(texture2D(D,${u}).r-.5)*2.*R`;
  P1 = mk(MIX + `void main(){float x=${sd('a')};vec3 c=texture2D(C,a).rgb;if(w<.02)gl_FragColor=fin(c,x);else gl_FragColor=two(c,x,texture2D(C,b).rgb,${sd('b')});}`);
  await rest(); P2 = mk('void main(){gl_FragColor=vec4(texture2D(C,a).rgb,texture2D(D,a).r);}'); await rest(); P3 = mk(MIX + 'void main(){vec4 x=texture2D(C,a),y=texture2D(D,a);gl_FragColor=two(x.rgb,(x.a-.5)*2.*R,y.rgb,(y.a-.5)*2.*R);}'); if (dead) return;
  buf = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer()]; ibuf = gl.createBuffer(); const ix = []; for (let r = 0; r < NY; r++) for (let k = 0; k < NX; k++) { const a = r * (NX + 1) + k, b = a + NX + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); for (let i = 0; i < 3; i++) gl.enableVertexAttribArray(i); gl.clearColor(0, 0, 0, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
}
function tex(im, fmt, w = F, h = F) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); if (im) gl.texImage2D(gl.TEXTURE_2D, 0, fmt, fmt, gl.UNSIGNED_BYTE, im); else gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, fmt, gl.UNSIGNED_BYTE, null); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return t; }
// 大圖切成橫條、一格送一條，和 js/chop.js 的 pour 同一個做法；不是 ImageBitmap（退回 <img>）就整張送
async function pour(im, fmt, rest) {
  if (!im.close) { const t = tex(im, fmt); await rest(); return t; } const B = 400, t = tex(null, fmt, im.width, im.height);
  for (let y = 0; y < im.height; y += B) { const b = await createImageBitmap(im, 0, y, im.width, Math.min(B, im.height - y), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, fmt, gl.UNSIGNED_BYTE, b); b.close(); await rest(); } im.close(); return t;
}
async function load(get, rest = async () => {}, turn = f => f()) {      // get(檔名)＝抓圖。先把圖送上顯示卡並試畫一次，第一次出手才不會卡
  if (dead) throw 0; const [a, b] = await Promise.all([get('foe-anvil-parts'), get('foe-anvil-edge')]); await turn(async () => {
  await rest(); if (!gl) { await init(rest); if (dead) throw 0; await rest(); prep(); } await rest(); tC = await pour(a, gl.RGB, rest); tD = await pour(b, gl.LUMINANCE, rest); if (gl.isContextLost()) throw 0;
  for (let i = 0; i < 2; i++) { const t = tex(null, gl.RGBA), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); fbo[i] = { t, f }; } if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { dead = true; throw 0; } gl.bindFramebuffer(gl.FRAMEBUFFER, null); ok = true; });
}
function repaint(im) { if (!ok || gl.isContextLost()) return; const t = tex(im, gl.RGB); gl.deleteTexture(tC); tC = t; }      // 整套零件換一個顏色（守橋：銅甲、黑甲）
const put = (i, d) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf[i]); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); gl.vertexAttribPointer(i, 2, gl.FLOAT, false, 0, 0); }, bind = (t0, t1) => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t0); };
let view = null; const use = (p, m, w = 0, q = view.k) => { gl.useProgram(p.pr); gl.uniform4f(p.m, ...m); gl.uniform1i(p.C, 0); gl.uniform1i(p.D, 1); gl.uniform1f(p.w, w); gl.uniform1f(p.q, q); gl.uniform1f(p.R, T.R); };
// 畫一塊：目的地四角 → 兩張零件各自的位置
function patch(X, UA, UB, w) { const I = [0, 1, 2, 1, 3, 2], f = Q => { for (let i = 0; i < 6; i++) { quad[i * 2] = Q[I[i]][0]; quad[i * 2 + 1] = Q[I[i]][1]; } return quad; }; put(0, f(X)); put(1, f(UA)); put(2, f(UB)); use(P1, view.m, w); gl.drawArrays(gl.TRIANGLES, 0, 6); }
// 零件的兩端關節 a→b 對到 c→d；k＝沿骨頭方向伸縮（轉向鏡頭）
const fit = (P, c0, d0, k) => { const p = ang(P.a, P.b), q = ang(c0, d0), z = k ? clampR(len(c0, d0) / len(P.a, P.b), 0.2, 1.6) : 1; return { P, p, q, z, c: c0 }; }, fwd = (f, x, y) => { const [u, v] = rot(x - f.P.a[0], y - f.P.a[1], -f.p), [X, Y] = rot(u * f.z, v, f.q); return [f.c[0] + X, f.c[1] + Y]; }, inv = (f, X, Y) => { const [u, v] = rot(X - f.c[0], Y - f.c[1], -f.q), [x, y] = rot(u / f.z, v, f.p); return [((x + f.P.a[0] - f.P.o[0]) * (f.P.k || 1) + f.P.s[0]) / T.size[0], ((y + f.P.a[1] - f.P.o[1]) * (f.P.k || 1) + f.P.s[1]) / T.size[1]]; };
function part(m, k, c0, d0) {
  const s = k[1] !== 'H', A = fit(T.P[m.a + '.' + k], c0, d0, s), [, , w, h] = A.P.s, [ox, oy] = A.P.o, mixd = m.w > 0.02 && m.a !== m.b; let X = [[ox, oy], [ox + w, oy], [ox, oy + h], [ox + w, oy + h]].map(q => fwd(A, ...q)); if (!mixd) { const U = X.map(q => inv(A, ...q)); patch(X, U, U, 0); return; }
  const B = fit(T.P[m.b + '.' + k], c0, d0, s), [, , w2, h2] = B.P.s, [o2, o3] = B.P.o, all = [A, B].flatMap((f, i) => (i ? [[o2, o3], [o2 + w2, o3], [o2, o3 + h2], [o2 + w2, o3 + h2]] : [[ox, oy], [ox + w, oy], [ox, oy + h], [ox + w, oy + h]]).map(q => rot(...fwd(f, ...q), -A.q))), lim = (F_, i) => F_(...all.map(q => q[i]));      // 兩張各自的格子不一樣大：畫聯集，超出格子的地方夾在格邊（格邊都在外形之外）
  X = [[lim(Math.min, 0), lim(Math.min, 1)], [lim(Math.max, 0), lim(Math.min, 1)], [lim(Math.min, 0), lim(Math.max, 1)], [lim(Math.max, 0), lim(Math.max, 1)]].map(q => rot(...q, A.q)); cut2(X, A, B, m.w);
}
function cut2(X, A, B, w) {      // 聯集切成 8×8 小格，每格的取樣位置夾在自己的格子裡，才不會取到隔壁的零件
  const n = 8, L = [[], [], []], cl = (f, x, y) => { const [u, v] = inv(f, x, y), [sx, sy, sw, sh] = f.P.s; return [clampR(u, (sx + 1) / T.size[0], (sx + sw - 1) / T.size[0]), clampR(v, (sy + 1) / T.size[1], (sy + sh - 1) / T.size[1])]; }, at = (i, j) => { const u = i / n, v = j / n, x = X[0][0] + (X[1][0] - X[0][0]) * u + (X[2][0] - X[0][0]) * v, y = X[0][1] + (X[1][1] - X[0][1]) * u + (X[2][1] - X[0][1]) * v; L[0].push(x, y); L[1].push(...cl(A, x, y)); L[2].push(...cl(B, x, y)); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) at(i + a, j + b);
  L.forEach((l, i) => put(i, new Float32Array(l))); use(P1, view.m, w); gl.drawArrays(gl.TRIANGLES, 0, n * n * 6);
}
function hammer(p) {      // bl：錘頭到柄尾看得到多長（比原圖長就是接長的長柄，只有守橋的前後排會用；舊的揮擊圖裡錘柄朝鏡頭斜，柄尾短一截）。柄照 shaft 變短；錘頭是立體的，再怎麼朝鏡頭也看得到一塊，所以不會壓到比 KEEP 扁
  const H = T.H, th = -p.th * D2, z = 366 - p.bl, [, , w, h] = H.s, k = H.k, W = w / k, hh = h / k, [ox, oy] = H.o, cut = H.a[0] - 271, N = H.a[0] - 30, KEEP = 0.55, y = (p.yaw || 0) * D2, cy = Math.cos(y), sx = cy < 0 ? Math.min(cy, -KEEP) : Math.max(cy, KEEP), big = 1 + 0.14 * Math.abs(Math.sin(y)), cr = Math.cos((p.roll || 0) * D2), rl = Math.abs(cr) < 0.3 ? (cr < 0 ? -0.3 : 0.3) : cr, [ux, uy] = shaft(p), l = Math.hypot(ux, uy) || 1, nx = -uy / l, ny = ux / l;
  const seg = (x0, x1, dx, head, y0 = oy, y1 = oy + hh) => { const X = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]], U = X.map(([x, y]) => [((x - ox) * k + H.s[0]) / T.size[0], ((y - oy) * k + H.s[1]) / T.size[1]]); patch(X.map(([x, y]) => { const [u, v] = rot(x + dx - H.a[0], y - dx * 0.0237 - H.a[1], TILT); if (!head) return [p.H[0] + ux * u + nx * v, p.H[1] + uy * u + ny * v]; const [a, b] = rot(u * sx * big, v * rl * big, th); return [p.H[0] + a, p.H[1] + b]; }), U, U, 0); };
  if (z < -1) { seg(ox, cut, z); for (let q = z; q < 0; q += 200) seg(cut, cut + Math.min(200, -q), q); seg(cut, N, 0); } else if (z < 1) seg(ox, N, 0); else { seg(ox, cut, z); seg(cut + z, N, 0); } if (Math.abs(cy) < 0.98) seg(N, H.a[0], 0, 0, H.a[1] - 8, H.a[1] + 8); seg(N, ox + W, 0, 1);
}
const TILT = Math.atan(0.0237);
function body(m, j) {
  const mixd = m.w > 0.02 && m.a !== m.b, box = skin(m.a, j, A0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf); if (!mixd) { put(0, A0); put(1, T.B[m.a].u); put(2, T.B[m.a].u); use(P1, view.m); gl.drawElements(gl.TRIANGLES, NX * NY * 6, gl.UNSIGNED_SHORT, 0); return; }
  const b2 = skin(m.b, j, A1), x0 = Math.min(box[0], b2[0]), y0 = Math.min(box[1], b2[1]), x1 = Math.max(box[2], b2[2]), y1 = Math.max(box[3], b2[3]), k = Math.min(view.k, F / (x1 - x0), F / (y1 - y0)), fm = [2 * k / F, 2 * k / F, -x0 * 2 * k / F - 1, -y0 * 2 * k / F - 1]; gl.disable(gl.BLEND); gl.viewport(0, 0, F, F);
  [[m.a, A0], [m.b, A1]].forEach(([n, a], i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[i].f); gl.clear(gl.COLOR_BUFFER_BIT); put(0, a); put(1, T.B[n].u); put(2, T.B[n].u); use(P2, fm); gl.drawElements(gl.TRIANGLES, NX * NY * 6, gl.UNSIGNED_SHORT, 0); });
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, S - view.h, view.w, view.h); gl.enable(gl.BLEND); bind(fbo[0].t, fbo[1].t); const X = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]], U = X.map(([x, y]) => [(x - x0) * k / F, (y - y0) * k / F]), I = [0, 1, 2, 1, 3, 2]; put(0, new Float32Array(I.flatMap(i => X[i]))); put(1, new Float32Array(I.flatMap(i => U[i]))); put(2, new Float32Array(I.flatMap(i => U[i]))); use(P3, view.m, m.w); gl.drawArrays(gl.TRIANGLES, 0, 6); bind(tC, tD);
}
// 整個人占多大（像素座標）：身體大略的範圍，加上錘
function bound(p, J) { const X = [], Y = [], a = (q, r) => { X.push(q[0] - r, q[0] + r); Y.push(q[1] - r, q[1] + r); }; a(p.hd, 120); a(p.W, 130); a(p.aR, 80); a(p.aL, 80); a(p.kR, 50); a(p.kL, 60); a(p.H, 95); a(J.butt, 20); a(J.eR, 50); a(J.eL, 50); a(J.gR, 40); a(J.gL, 50); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; }
function draw(p, art, order, k, J = solve(p, art)) {      // k：一個座標畫成幾點。回傳 { im, src, box }
  if (!ok || gl.isContextLost()) return null; const [x0, y0, x1, y1] = bound(p, J), z = Math.min(k, S / (x1 - x0), S / (y1 - y0)), w = Math.ceil((x1 - x0) * z), h = Math.ceil((y1 - y0) * z); view = { k: z, w, h, m: [2 * z / w, -2 * z / h, -x0 * 2 * z / w - 1, y0 * 2 * z / h + 1] };
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, S - h, w, h); gl.clear(gl.COLOR_BUFFER_BIT); bind(tC, tD);
  for (const o of order) if (o === 'body') body(art.body, p); else if (o === 'ham') hammer(p); else { const q = o[0], [a, b] = { U: ['s', 'e'], F: ['e', 'w'], H: ['w', 'g'] }[o[1]]; part(art[o], o, J[a + q], J[b + q]); }
  return { im: c, src: [0, 0, w, h], box: [(x0 - OX) / K, (OY - y0) / K, w / z / K, h / z / K] };
}
return { load, draw, solve, repaint, lose: () => gl && gl.getExtension('WEBGL_lose_context').loseContext(), get ok() { return ok && !dead; }, get dead() { return dead; }, T, K, OX, OY };
})();
