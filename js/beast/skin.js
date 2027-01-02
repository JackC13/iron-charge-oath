'use strict';
// 鐵喉龍的皮：一張圖（assets/beast/dragon.webp）切成幾十塊網格，跟著 rig.js 的骨頭走。輪廓線已經畫在圖上，不用再描。
// 平常交給顯示卡畫（一格送一次頂點），整條龍約 1500 點；沒有 WebGL 的機器改用畫布一片一片貼，樣子一樣、慢一點。
// Hide.load() 載圖；Hide.draw(ctx, P, X, Y, s, o) 畫一個姿勢（X,Y＝原點 (720,858) 在畫布上的位置，s＝一點幾像素），回傳 solve 的結果。o：headB 角斷、clawB 翼爪斷、scar 鱗片掉
const Hide = (() => {
const D = Dragon, F = 9, MAXV = 4096, V = new Float32Array(MAXV * F), I = new Uint16Array(MAXV * 6), pr = D.pr, M = () => window.DRAGON; let nv = 0, ni = 0, cmd = [], im = null, pend = null, gl = null, c = null, dead = typeof location !== 'undefined' && /[?&]gl=0/.test(location.search), buf, loc, tex = null, size = null, cv = null;
// ---------- 排三角形 ----------
const NONE = [0, 0, 0, 0], FAR = [6, 16, 26, .52].map((v, i) => i < 3 ? v / 255 : v), FARW = [18 / 255, 10 / 255, 22 / 255, .42];
function begin() { nv = ni = 0; cmd = []; }
function put(q, u, v, t, a) { const k = nv * F, W = M().w, H = M().h; V[k] = q[0]; V[k + 1] = q[1]; V[k + 2] = u / W; V[k + 3] = v / H; V[k + 4] = t[0]; V[k + 5] = t[1]; V[k + 6] = t[2]; V[k + 7] = t[3]; V[k + 8] = a; return nv++; }
// 模式：0 直接畫；1 記下軀幹的範圍（不上色）；4 記下近側翼膜的範圍；2 畫在軀幹外或翼膜上；3 只畫在沒被翼膜蓋住的軀幹上
function mode(m) { const l = cmd[cmd.length - 1]; if (!l || l.m !== m || m === 1 || m === 4) cmd.push({ m, i: ni, n: 0 }); }
function grid(G, U, m = 0, t = NONE, A = null, i0 = 0, i1 = G.length - 1, j0 = 0, j1 = G[0].length - 1, rev = false) {      // U：同樣排法的原圖座標（攤平）
  mode(m); const w = G[0].length, b = nv, n = j1 - j0 + 1; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = (i * w + j) * 2; put(G[i][j], U[k], U[k + 1], t, A ? A(i, j) : 1); }
  const o = cmd[cmd.length - 1], s = ni; for (let i = 0; i < i1 - i0; i++) for (let j = 0; j < n - 1; j++) { const p = b + i * n + j; I[ni++] = p; I[ni++] = p + 1; I[ni++] = p + n; I[ni++] = p + 1; I[ni++] = p + n + 1; I[ni++] = p + n; } o.n += ni - s; }
function quad(f, k, t = NONE, m = 0, a = 1) { const e = M().r[k], [x, y, w, h, a0, b0, a1, b1] = e; mode(m); const b = nv; put(f(a0, b0), x, y, t, a); put(f(a1, b0), x + w, y, t, a); put(f(a0, b1), x, y + h, t, a); put(f(a1, b1), x + w, y + h, t, a); for (const q of [0, 1, 2, 1, 3, 2]) I[ni++] = b + q; cmd[cmd.length - 1].n += 6; }
const ss = D.ss, U = k => M().g[k];
function limb(kind, g, t, body, hand = 'hand') {      // 根部壓在身體上的地方慢慢淡進身體（兩側的邊線也是），身體以外照樣實心；肘（膝）以下疊在上面
  const J = kind === 'arm' ? D.J4(g) : D.JL(g), L = D.limb(kind, J), G = D.limbGrid(L), u = D.TP[kind].u, c = D.ix(kind, kind === 'arm' ? 2 : 1), T = U(kind), w = G[0].length - 1;
  if (!body) grid(G, T, 0, t); else { const [a, b, e, f] = kind === 'arm' ? [.35, 1.05, 1.0, 1.75] : [.12, .5, .35, .85]; grid(G, T, 2, t, null, 0, c + 1); grid(G, T, 3, t, (i, j) => { const k = ss(a, b, u[i]); return j === 0 || j === w ? ss(e, f, u[i]) : j === 2 ? k : k * (.35 + .65 * ss(e - .3, f - .3, u[i])); }, 0, c + 1); grid(G, T, 0, t, (i, j) => i < c ? 0 : 1, c - 1); }
  if (kind !== 'arm') return; quad(D.handFrame(g), hand, t); const e = D.ix('arm', 2.5); grid(G, T, 0, t, i => ss(2.5, 2.75, u[i]), e); }      // 爪畫好之後，翼腕的皮再蓋一次，爪根就包在皮裡
function wing(g, far) { const W = D.wingGeo(g), t = far ? FARW : NONE; for (const i of [2, 1, 0]) grid(D.panGrid(W, i), U('pan' + i), 0, t); for (const i of [2, 1, 0]) grid(D.finGrid(W, i), U('fin' + i), 0, far ? FAR : NONE); }
function build(S, o = {}) {
  begin(); if (o.only === 'upper') { quad(S.HF, o.headB ? 'headb' : 'head'); if (S.P.eye < .98) quad(S.HF, 'lid', NONE, 0, 1 - S.P.eye); return S; } const P = S.P, on = k => !o.only || o.only === k, TG = D.trunkGrid(S), foot = g => (a, b) => pr([g.ball[0] + a, g.ball[1] + b, g.ball[2]]), sil = m => grid(TG, U('trunk'), m, NONE, null, 0, D.N, 1, TG[0].length - 2);
  const front = P.wy > 695 || (P.wz > 66 && P.wx > 430) ? 1 : 0;      // 近側翼膜在身體前面還是後面：揮到對面去時翼腕越過中線，翼膜就在身體後面。整片一次換，不做半透明
  if (on('farwing')) wing(S.f, 1); if (on('far')) { limb('arm', S.f, FAR); } if (on('farleg')) { limb('leg', S.hf, FAR); quad(foot(S.hf), 'foot', FAR); }
  if (on('wing') && !front) wing(S.n, 0);
  if (on('trunk')) { D.TH.forEach((e, i) => quad(D.thorn(S, e), 'th' + i)); grid(TG, U('trunk')); } if (!o.only || on('leg') || on('arm')) sil(1); if (on('trunk') && o.scar) grid(D.scarGrid(S), U('scar'), 3);
  if (on('head')) { quad(S.JF, 'jaw'); if (P.jaw > 2) grid(D.mouthGrid(S), D.mouthUV(U('mouth'))); quad(S.JF, 'jawt'); quad(S.HF, o.headB ? 'headb' : 'head'); if (P.eye < .98) quad(S.HF, 'lid', NONE, 0, 1 - P.eye); }
  if (on('leg')) { limb('leg', S.hn, NONE, 1); quad(foot(S.hn), 'foot'); }
  if (on('wing') && front) wing(S.n, 0);
  // 翼腕舉在鏡頭這側時翼膜會蓋到肩膀前面：把肩頭那一圈身體補回來、往外淡掉，上臂才像從胸側長出來，不是一顆球貼在翅膀上
  const up = ss(740, 620, P.wy) * front, c = pr(S.n.a); if (!o.only && up) grid(TG, U('trunk'), 0, NONE, (i, j) => up * (1 - ss(60, 115, Math.hypot(TG[i][j][0] - c[0], TG[i][j][1] - c[1]))));
  if (on('arm')) { if (!o.only && !up && front) { const W = D.wingGeo(S.n); for (const i of [0, 1, 2]) grid(D.panGrid(W, i), U('pan' + i), 4, NONE, null, 0, D.RR.length - 1); } limb('arm', S.n, NONE, 1, o.clawB ? 'handb' : 'hand'); }
  return S; }
// ---------- 顯示卡 ----------
function init() {
  const O = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: true }; try { c = new OffscreenCanvas(300, 150); gl = c.getContext('webgl', O); } catch (e) { gl = null; } if (!gl) { c = document.createElement('canvas'); gl = c.getContext('webgl', O); }      // 離屏畫布整張交出去，不必再抄一份，掉格少很多
  if (!gl || !gl.getContextAttributes().stencil) { dead = true; return; } c.addEventListener('webglcontextlost', () => { dead = true; });      // 掉了就改用畫布，不再重試
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 p,u;attribute vec4 t;attribute float a;uniform vec4 m;varying vec2 v;varying vec4 q;varying float k;void main(){v=u;q=t;k=a;gl_Position=vec4(p*m.xy+m.zw,0.,1.);}')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 v;varying vec4 q;varying float k;uniform sampler2D s;void main(){vec4 c=texture2D(s,v);c.rgb=mix(c.rgb,q.rgb*c.a,q.a);gl_FragColor=c*k;}'));
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { dead = true; return; } gl.useProgram(p); buf = [gl.createBuffer(), gl.createBuffer()]; gl.bindBuffer(gl.ARRAY_BUFFER, buf[0]); gl.bufferData(gl.ARRAY_BUFFER, V.byteLength, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I.byteLength, gl.DYNAMIC_DRAW);
  [['p', 2, 0], ['u', 2, 2], ['t', 4, 4], ['a', 1, 8]].forEach(([n, z, o]) => { const l = gl.getAttribLocation(p, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, z, gl.FLOAT, false, F * 4, o * 4); }); loc = gl.getUniformLocation(p, 'm'); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0); gl.clearStencil(0);
}
function upload() { if (tex || !im) return !!tex; if (Math.max(im.width, im.height) > gl.getParameter(gl.MAX_TEXTURE_SIZE)) { dead = true; return false; } tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return true; }      // 圖是 2048×2048，可以做縮圖層
const on = () => { if (!c && !dead) init(); return !dead && !gl.isContextLost() && upload(); };
function bounds() { let x0 = 9e9, y0 = 9e9, x1 = -9e9, y1 = -9e9; for (let k = 0; k < nv * F; k += F) { const x = V[k], y = V[k + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return [x0 - 2, y0 - 2, x1 + 2, y1 + 2]; }
function flush(x) {      // x 的座標已經是龍的座標；只畫看得到的那一塊
  const m = x.getTransform(), B = bounds(), W = x.canvas.width, H = x.canvas.height, s = m.a; const X0 = Math.max(0, Math.floor(B[0] * s + m.e)), Y0 = Math.max(0, Math.floor(B[1] * s + m.f)), X1 = Math.min(W, Math.ceil(B[2] * s + m.e)), Y1 = Math.min(H, Math.ceil(B[3] * s + m.f)), w = X1 - X0, h = Y1 - Y0; if (w <= 0 || h <= 0) return;
  if (!on()) { flat(x); return; }
  if (c.width < w || c.height < h) { c.width = Math.max(c.width, w + 64); c.height = Math.max(c.height, h + 64); } gl.viewport(0, c.height - h, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, c.height - h, w, h); gl.stencilMask(255); gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
  gl.uniform4f(loc, 2 * s / w, -2 * s / h, 2 * (m.e - X0) / w - 1, 1 - 2 * (m.f - Y0) / h); gl.bufferSubData(gl.ARRAY_BUFFER, 0, V.subarray(0, nv * F)); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, I.subarray(0, ni));
  for (const q of cmd) { const k = q.m; if (!k) gl.disable(gl.STENCIL_TEST); else { gl.enable(gl.STENCIL_TEST); const w1 = k === 1 || k === 4; gl.colorMask(!w1, !w1, !w1, !w1); gl.stencilMask(k === 1 ? 1 : k === 4 ? 2 : 0); gl.stencilOp(gl.KEEP, gl.KEEP, w1 ? gl.REPLACE : gl.KEEP); if (w1) gl.stencilFunc(gl.ALWAYS, 3, 3); else gl.stencilFunc(k === 2 ? gl.NOTEQUAL : gl.EQUAL, 1, 3); } gl.drawElements(gl.TRIANGLES, q.n, gl.UNSIGNED_SHORT, q.i * 2); if (k === 1 || k === 4) gl.colorMask(true, true, true, true); }
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); const b = c.transferToImageBitmap && c.transferToImageBitmap(); x.drawImage(b || c, 0, 0, w, h, X0, Y0, w, h); if (b) b.close(); x.restore();
}
// ---------- 沒有 WebGL：同一批三角形用畫布貼 ----------
function flat(x) {
  const m = x.getTransform(), W = x.canvas.width, H = x.canvas.height; cv = cv || document.createElement('canvas'); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const g = cv.getContext('2d'), w = M().w, h = M().h, shape = {}, area = q => { const p = new Path2D(); for (let k = q.i; k < q.i + q.n; k += 3) { const [a, b, d] = [I[k] * F, I[k + 1] * F, I[k + 2] * F], cr = (V[b] - V[a]) * (V[d + 1] - V[a + 1]) - (V[b + 1] - V[a + 1]) * (V[d] - V[a]), L = cr > 0 ? [a, b, d] : [a, d, b]; p.moveTo(V[L[0]], V[L[0] + 1]); p.lineTo(V[L[1]], V[L[1] + 1]); p.lineTo(V[L[2]], V[L[2] + 1]); p.closePath(); } return p; };
  for (const q of cmd) { if (q.m === 1 || q.m === 4) { (shape[q.m] = shape[q.m] || new Path2D()).addPath(area(q)); continue; } for (let k = q.i; k < q.i + q.n;) { const o = I[k] * F, T = V[o + 7], key = V[o + 4]; let e = k; while (e < q.i + q.n && V[I[e] * F + 7] === T && V[I[e] * F + 4] === key) e += 3; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.setTransform(m);
    for (; k < e; k += 3) { const [a, b, d] = [I[k] * F, I[k + 1] * F, I[k + 2] * F], al = (V[a + 8] + V[b + 8] + V[d + 8]) / 3; if (al < .02) continue; const x0 = V[a + 2] * w, y0 = V[a + 3] * h, x1 = V[b + 2] * w - x0, y1 = V[b + 3] * h - y0, x2 = V[d + 2] * w - x0, y2 = V[d + 3] * h - y0, Q = x1 * y2 - x2 * y1; if (Math.abs(Q) < 1e-4) continue; const px = V[a], py = V[a + 1], p1 = V[b] - px, q1 = V[b + 1] - py, p2 = V[d] - px, q2 = V[d + 1] - py, A = (p1 * y2 - p2 * y1) / Q, C = (p2 * x1 - p1 * x2) / Q, B = (q1 * y2 - q2 * y1) / Q, E = (q2 * x1 - q1 * x2) / Q, cx = (V[a] + V[b] + V[d]) / 3, cy = (V[a + 1] + V[b + 1] + V[d + 1]) / 3, ex = i => { const u = V[i] - cx, v = V[i + 1] - cy, l = Math.hypot(u, v) || 1, r = 1 + 1.1 / l; return [cx + u * r, cy + v * r]; };
      g.save(); g.globalAlpha = al; g.beginPath(); for (const i of [a, b, d]) g.lineTo(...ex(i)); g.clip(); g.transform(A, B, C, E, px - A * x0 - C * y0, py - B * x0 - E * y0); const u0 = Math.max(0, Math.min(x0, x0 + x1, x0 + x2) - 3), v0 = Math.max(0, Math.min(y0, y0 + y1, y0 + y2) - 3), uw = Math.min(w, Math.max(x0, x0 + x1, x0 + x2) + 3) - u0, vh = Math.min(h, Math.max(y0, y0 + y1, y0 + y2) + 3) - v0; if (uw > 0 && vh > 0) g.drawImage(im, u0, v0, uw, vh, u0, v0, uw, vh); g.restore(); }
    if (T) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(${[4, 5, 6].map(i => Math.round(V[o + i] * 255))},${T})`; g.fillRect(0, 0, W, H); }
    const stamp = f => { x.save(); f(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(cv, 0, 0); x.restore(); }, not = p => { const o = new Path2D(); o.rect(-9e3, -9e3, 2e4, 2e4); o.addPath(p); x.clip(o, 'evenodd'); };
    if (!q.m) stamp(() => {}); else if (q.m === 2) { stamp(() => not(shape[1])); if (shape[4]) stamp(() => { x.clip(shape[1]); x.clip(shape[4]); }); } else stamp(() => { x.clip(shape[1]); if (shape[4]) not(shape[4]); }); } } }
function load() { if (im) return Promise.resolve(); if (pend) return pend; return pend = new Promise((ok, no) => { const i = new Image(); i.onload = () => { im = i; pend = null; ok(); }; i.onerror = () => { pend = null; no(new Error('dragon')); }; i.src = 'assets/beast/dragon.webp?v=' + (typeof BUILD === 'string' ? BUILD : ''); }); }      // 已經載好就不重抓；失敗的下次再試
function draw(x, P, X, Y, s, o = {}) { const S = P.B ? P : D.solve(P); build(S, o); x.save(); x.translate(X, Y); x.scale(s, s); x.translate(-D.OX, -D.GY); flush(x); x.restore(); return S; }
// 開打前先把圖和畫布都準備好，免得第一次出招才卡
function warm(w = 0, h = 0) { if (!im || !on()) return; if (w > c.width || h > c.height) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); } }
return { load, draw, warm, build, get ready() { return !!im; }, set img(v) { im = v; }, get gl() { return on(); }, get count() { return [nv, ni / 3, cmd.length]; } };
})();
if (typeof window !== 'undefined') window.Hide = Hide;
