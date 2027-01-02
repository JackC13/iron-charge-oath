'use strict';
// 守橋的畫面（只有 ?war=bridge 才載入）：同一支敵軍的配色和徽記、石橋和河岸的背景、衝陣時橋頭的旗和插在地上的長矛、遠處軍隊和風的聲音。
// 做法：圖還是原本那幾張，載入時才換色；背景抓不到就自己畫一張簡單的，照樣能玩。不用 Math.random 影響規則：這裡的亂數自己一組。
const WarView = (() => {
const RED = '#a8231f', DARK = '#16100f', CREAM = '#f0e2c0', rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77);
// 紅枝軍的徽記：一棵三叉的枯枝。c＝畫布、r＝半徑
function crest(c, x, y, r, col = CREAM, bg = RED, a = 0, sx = 1) {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(sx, 1); c.lineJoin = c.lineCap = 'round'; if (bg) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = bg; c.fill(); c.lineWidth = r * 0.16; c.strokeStyle = DARK; c.stroke(); }
  c.strokeStyle = col; c.lineWidth = r * 0.19; c.beginPath(); for (const L of [[0, 0.68, 0, -0.66], [0, 0.22, -0.46, -0.24], [-0.46, -0.24, -0.46, -0.5], [0, 0.22, 0.46, -0.24], [0.46, -0.24, 0.46, -0.5], [0, -0.14, -0.2, -0.36], [0, -0.14, 0.2, -0.36]]) { c.moveTo(L[0] * r, L[1] * r); c.lineTo(L[2] * r, L[3] * r); } c.stroke(); c.restore();
}
// ---------- 換色 ----------
// 綠布→深紅；白布留著米白；黑砧的橘邊和盔纓→同一種深紅。銀灰的鋼、皮帶、木頭都不動
const idle = () => new Promise(r => setTimeout(r, 0)), canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const isG = (r, g, b) => g > r * 1.12 && g > b * 1.06 && g > 24, isO = (r, g, b) => r > 120 && r > g * 1.55 && g > b * 1.05, isW = (r, g, b) => r > 120 && r > b + 22 && r - b < 92 && g > b && r < g * 1.3;
async function paint(im, fix, stamps, all) {      // 一次一條，不卡住畫面。stamps＝要印徽記的位置 [x, y, r, 角度]，只印在布上，被盾和手臂擋住的地方自然留空
  const w = im.width, h = im.height, c = canvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); let mk = null;
  for (let y = 0; y < h; y += 256) {
    const n = Math.min(256, h - y), q = x.getImageData(0, y, w, n), d = q.data;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 8) fix(d, i, (i >> 2) % w, y + ((i >> 2) / w | 0));
    const L = stamps.filter(s => s[1] + s[2] > y && s[1] - s[2] < y + n); if (L.length) {
      mk = mk || canvas(w, 256); const m = mk.getContext('2d', { willReadFrequently: true }); m.clearRect(0, 0, w, 256); for (const s of L) crest(m, s[0], s[1] - y, s[2], CREAM, RED, s[3], s[4]); const e = m.getImageData(0, 0, w, n).data;
      for (let i = 0; i < e.length; i += 4) if (e[i + 3] && (all ? d[i + 3] > 8 : s0(d, i))) { const a = e[i + 3] / 255 * 0.92, l = Math.min(1.12, 0.45 + (d[i] + d[i + 1] + d[i + 2]) / 480); for (let k = 0; k < 3; k++) d[i + k] = d[i + k] * (1 - a) + e[i + k] * l * a; }
    }
    x.putImageData(q, 0, y); await idle();
  }
  return c;
}
const s0 = (d, i) => { const r = d[i], g = d[i + 1], b = d[i + 2]; return isW(r, g, b) || r > 60 && r > g * 2.1 && r > b * 2; };      // 布：米白或換好的深紅
const green = (d, i) => { const r = d[i], g = d[i + 1], b = d[i + 2]; if (isG(r, g, b)) { const v = Math.max(r, b); d[i] = Math.min(255, g * 1.42 + 8); d[i + 1] = v * 0.42; d[i + 2] = v * 0.40; } };
const orange = (d, i) => { const r = d[i], g = d[i + 1], b = d[i + 2]; if (isO(r, g, b)) { const v = (r + g) / 2; d[i] = Math.min(255, v * 1.28); d[i + 1] = v * 0.24; d[i + 2] = v * 0.22; } };
// 守橋的三波還要分得出誰是誰：候補的綠布→土黃；第一波的錘兵整身銅色、米白盔纓
const ochre = (d, i) => { const r = d[i], g = d[i + 1], b = d[i + 2]; if (isG(r, g, b)) { const v = Math.max(r, b); d[i] = Math.min(255, g * 1.55 + 14); d[i + 1] = Math.min(255, g * 1.02 + v * 0.16 + 4); d[i + 2] = v * 0.40; } };
const bronze = (d, i) => { const r = d[i], g = d[i + 1], b = d[i + 2]; if (isO(r, g, b)) { const v = (r + g) / 2; d[i] = Math.min(255, v * 1.32 + 24); d[i + 1] = Math.min(255, v * 1.22 + 18); d[i + 2] = Math.min(255, v * 0.98 + 6); } else { d[i] = Math.min(255, r * 1.38 + 8); d[i + 1] = g * 0.96 + 3; d[i + 2] = b * 0.52; } };
const spot = T => Object.values(T || {}).filter(q => q.chest && q.src && q.box).map(q => { const [sx, sy, sw, sh] = q.src, [bx, by, bw, bh] = q.box, k = sw / bw, [hx, hy] = q.hip, [ex, ey] = q.head; return [sx + (q.chest[0] - 0.02 - bx) * k, sy + (by - q.chest[1]) * k, 0.098 * k, Math.atan2(ex - hx, ey - hy)]; });
let metal = 'black';      // 錘兵現在穿什麼顏色的甲
const FOE = { green: (im, T) => paint(im, green, spot(T)), ochre: (im, T) => paint(im, ochre, spot(T)), white: (im, T) => paint(im, () => {}, spot(T)), black: (im, T, n, m = metal) => paint(im, m === 'bronze' ? bronze : orange, ANVIL[n] || [], true) };
// 碎門匠兵胸前原本是鐵砧：每一格蓋上紅枝徽記 [x, y, 半徑, 角度, 橫向壓扁]（位置是看圖量的）
const ANVIL = { 'foe-hammer-black': [[168,204,33,0,1],[577,204,33,0,1],[1037,265,22,0,1],[671,807,26,0,0.55],[1264,808,33,0,1],[1606,866,33,0,0.7],[170,1356,33,-0.2,1],[1383,1388,25,0.4,1],[1687,1376,33,0,1],[152,1998,33,0,1],[556,1947,33,-0.3,1],[962,1847,33,-1.45,1],[206,2526,33,0,1],[558,2525,33,0,1],[887,2540,33,0.3,1],[1688,2534,33,0.3,1],[195,2969,33,-0.9,1],[748,3054,33,0,1],[1214,3025,33,-0.25,1]], 'foe-anvil-parts': [[159,201,33,0,1],[455,210,33,0,1],[762,210,33,0,1],[1007,201,33,0,1],[1363,208,33,0,0.7],[206,769,33,0,0.9],[467,718,33,-0.3,1],[833,753,33,0.35,1],[1171,776,33,0.5,0.95],[211,1304,33,0.4,1],[454,1282,33,0,1],[209,1579,33,-1.57,1]] };
const SHEETS = { 'foe-sword-green': ['green', () => Skin.foe['sword-green'].pose], 'foe-sword-white': ['white', () => Skin.foe['sword-white'].pose], 'foe-hammer-black': ['black'], 'foe-anvil-parts': ['black'] };
const joints = (f, T) => () => { const X = (window.FOEX || {})[f] || f === 'leg' && window.LEGSX || f === 'push' && window.PUSHX || {}, o = {}; for (const n in X) if (T[n]) o[n] = { ...T[n], ...X[n] }; return o; };      // 位置和關節分開記在兩個檔
{ const P = Skin.foe['sword-green'].pose, o = {}; for (const n in P) o[n] = { ...P[n] }; Skin.foe['sword-ochre'] = { ...Skin.foe['sword-green'], pose: o }; SHEETS['foe-sword-ochre'] = ['ochre', () => o]; }      // 黃衣：和綠衣同一套圖、同一張關節表，只換顏色（刀光的顏色在 foot.js 的 GLASS）
for (const c of ['green', 'white', 'ochre']) for (const [f, T] of [['chop', window.CHOP], ['fall', window.FALL], ['stab', window.STAB], ['leg', window.LEGS], ['push', window.PUSH]]) SHEETS[`foe-${f}-${c}`] = [c, joints(f, T || {})];
async function dye(name, im) { const q = SHEETS[name]; if (!q) return im; if (name === 'foe-anvil-parts') worn = metal; try { return await FOE[q[0]](im, q[1] && q[1](), name); } catch (e) { return im; } }      // 換不了色就用原來的
const real = n => n.replace(/^(foe-[a-z]+)-ochre$/, '$1-green');      // 黃衣沒有自己的圖檔
async function faces(im0) { const P = window.FOOT.port, [gx, gy, pw, ph] = P.green, [bx, by] = P.black, y0 = im0.height + 4, im = canvas(Math.max(im0.width, pw * 2 + 4), y0 + ph), x = im.getContext('2d'); x.drawImage(im0, 0, 0); x.drawImage(im0, gx, gy, pw, ph, 0, y0, pw, ph); x.drawImage(im0, bx, by, pw, ph, pw + 4, y0, pw, ph); P.ochre = [0, y0, pw, ph]; P.bronze = [pw + 4, y0, pw, ph]; const at = (m, x, y) => m && x >= m[0] && x < m[0] + m[2] && y >= m[1] && y < m[1] + m[3]; return paint(im, (d, i, x, y) => { if (at(P.green, x, y)) green(d, i); else if (at(P.black, x, y)) orange(d, i); else if (at(P.ochre, x, y)) ochre(d, i); else if (at(P.bronze, x, y) && d[i + 3] > 8) bronze(d, i); }, []); }


// ---------- 背景 ----------
function plain(tall) {      // 背景抓不到時的替身：天、對岸、河、矮牆、石板
  const w = tall ? 550 : 950, h = tall ? 803 : 532, c = canvas(w, h), x = c.getContext('2d'), y = v => h * v, g = x.createLinearGradient(0, 0, 0, h * 0.5); g.addColorStop(0, '#d9b66a'); g.addColorStop(1, '#f3e3b4'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = '#7b8a6a'; x.fillRect(0, y(0.40), w, y(0.06)); x.fillStyle = '#6f9a9c'; x.fillRect(0, y(0.45), w, y(0.12)); x.fillStyle = '#9b958a'; x.fillRect(0, y(0.55), w, y(0.09)); x.fillStyle = '#b3a892'; x.fillRect(0, y(0.64), w, h); x.strokeStyle = '#2a231d'; x.lineWidth = 3; for (const v of [0.40, 0.45, 0.55, 0.64]) { x.beginPath(); x.moveTo(0, y(v)); x.lineTo(w, y(v)); x.stroke(); }
  for (let r = 0; r < 6; r++) { const a = y(0.64 + r * 0.06), b = y(0.70 + r * 0.06); x.beginPath(); x.moveTo(0, b); x.lineTo(w, b); for (let i = 0; i < 7; i++) { const p = (i + (r % 2) / 2) * w / 6; x.moveTo(p, a); x.lineTo(p, b); } x.stroke(); } return c;
}
function hills() { const c = canvas(1024, 256), x = c.getContext('2d'); x.lineWidth = 3; x.strokeStyle = '#1b1712'; for (const [col, b, a, f] of [['#6d7a5c', 150, 26, 0.012], ['#4d5f45', 186, 18, 0.021]]) { x.beginPath(); x.moveTo(0, 256); for (let i = 0; i <= 1024; i += 8) x.lineTo(i, b + a * Math.sin(i * f) + 8 * Math.sin(i * 0.05)); x.lineTo(1024, 256); x.closePath(); x.fillStyle = col; x.fill(); x.stroke(); } return c; }
const pic0 = Skin.pic, bare = n => pic0(n), got = {};
async function image(n, sub) { try { const q = await bare(n); got[n] = 1; return q; } catch (e) { try { const q = await new Promise((r, j) => setTimeout(() => bare(n).then(r, j), 400)); got[n] = 1; return q; } catch (e2) { got[n] = 0; return sub(); } } }
Skin.pic = async n => {
  if (n === 'arena-tall' || n === 'arena-wide') return image('war/bridge-' + n.slice(6), () => plain(n === 'arena-tall'));
  if (n === 'backdrop') { const q = await image('war/sky', () => null); if (q) dusk.getContext('2d').drawImage(q, 0, 0, 512, 512); return image('war/far', hills); }
  if (n === 'portraits') return faces(await pic0(n));
  const k = n.startsWith('fight/') ? n.slice(6) : ''; return SHEETS[k] ? dye(k, await pic0('fight/' + real(k))) : pic0(n);
};
// 錘兵換一身甲：大圖和零件圖先在背後染好（brew），要開打了才換上（look），前一個人倒在地上時不會突然變色
let worn = null, pot = null;
const raw = async n => createImageBitmap(await (await fetch(`assets/fight/${n}.webp?v=${BUILD}`, { raw: 1 })).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
function brew(m) {
  if (pot && pot.m === m) return pot.p; const o = pot = { m }; if (metal === m) return o.p = Promise.resolve(null);
  return o.p = (async () => { const two = []; for (const n of ['foe-hammer-black', 'foe-anvil-parts']) { let q; try { q = await raw(n); } catch (e) { q = await pic0('fight/' + n); } two.push(await FOE.black(q, null, n, m)); if (q.close) q.close(); } return two; })().catch(e => { if (pot === o) pot = null; throw e; });
}
const wears = m => metal === m && !!Foot.IMG['foot-hammer-black'] && (typeof Rig === 'undefined' || !Rig.ok || worn === m);
async function look(m) {
  if (metal !== m) { const q = await brew(m); metal = m; pot = null; if (q) { Foot.IMG['foot-hammer-black'] = q[0]; Foot.Mesh.drop('foot-hammer-black'); if (typeof Rig !== 'undefined' && Rig.ok) { Rig.repaint(q[1]); worn = m; } } }
  await Foot.load(['foot-hammer-black']); if (typeof Rig !== 'undefined' && Rig.ok && worn !== m) { Rig.repaint(await dye('foe-anvil-parts', await pic0('fight/foe-anvil-parts'))); }      // 零件圖剛好在換色的時候才載好：再染一次
}
// 對手後來才抓的那幾張走另一條路（js/chop.js 的 calm：fetch 之後解碼），一樣在解碼完換色
if (typeof createImageBitmap === 'function') { const f0 = window.fetch, b0 = window.createImageBitmap; window.fetch = (u, ...a) => { const m = !(a[0] && a[0].raw) && /fight\/(foe-[a-z-]+)\.webp/.exec(String(u)), p = f0.call(window, m ? String(u).replace(m[1], real(m[1])) : u, ...a); return m && SHEETS[m[1]] ? p.then(r => ({ ok: r.ok, blob: () => r.blob().then(b => { b.war = m[1]; return b; }) })) : p; }; window.createImageBitmap = (b, ...a) => { const p = b0.call(window, b, ...a); return b && b.war ? p.then(q => dye(b.war, q)) : p; }; }

// 衝陣的天空：和橋上同一個黃昏（原本是夜空）；圖沒到就只有漸層
const dusk = (() => { const c = canvas(512, 512), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 512); [[0, '#b9b3a6'], [0.4, '#dcc89a'], [1, '#f0d592']].forEach(q => g.addColorStop(...q)); x.fillStyle = g; x.fillRect(0, 0, 512, 512); return c; })();
Object.defineProperty(Icons.IMG, 'sky', { get: () => dusk, set() {}, configurable: true });

// ---------- 步戰：橋面 ----------
BG.tall = { feet: 0.865, seat: [0.5, 0.36], h: 0.046, fence: 0.545 }; BG.wide = { feet: 0.925, seat: [0.5, 0.34], h: 0.052, fence: 0.66 };
drawJudge = () => { LY.judge = null; LY.eye = null; };
const court0 = drawCourt;
drawCourt = () => { court0(); smoke(); };
const puff = (() => { const c = canvas(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(70,62,70,1)'); g.addColorStop(1, 'rgba(70,62,70,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; })();
function smoke() {      // 對岸的煙，慢慢往上飄；減少動態就不動
  const b = LY.bg; if (!b) return; const t = calmA() ? 3 : G.rt; for (const [fx, s] of b.q === BG.wide ? [[0.67, 1.2], [0.71, 0.8], [0.735, 1]] : [[0.145, 1], [0.78, 1.2], [0.89, 1.3]]) for (let i = 0; i < 6; i++) { const q = (i / 6 + t * 0.018 * s) % 1, x = b.x + b.w * (fx + 0.035 * q + 0.008 * Math.sin(q * 9 + i)), y = b.y + b.h * (b.q.seat[1] - 0.02 - 0.20 * q), r = b.h * (0.010 + 0.030 * q) * s; ctx.globalAlpha = 0.30 * Math.sin(Math.PI * q); ctx.drawImage(puff, x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2); } ctx.globalAlpha = 1;
}

// ---------- 衝陣：橋頭的路邊 ----------
function pole(x, y, k, side, i) {      // 長旗：你這邊藍、對岸紅
  const h = 900 * k, w = Math.max(2, 20 * k), red = side > 0; ctx.fillStyle = DARK; ctx.fillRect(x - w / 2 - 1, y - h, w + 2, h); ctx.fillStyle = '#9a6a38'; ctx.fillRect(x - w / 2, y - h, w, h);
  const bw = 210 * k, bh = 400 * k, t = calmA() ? 0 : G.rt, s = a => 16 * k * Math.sin(t * 2.3 + i * 1.7 + a * 4) * a; ctx.beginPath(); ctx.moveTo(x, y - h + 8 * k); for (let j = 0; j <= 6; j++) ctx.lineTo(x + bw * j / 6, y - h + 10 * k + s(j / 6)); ctx.lineTo(x + bw, y - h + bh * 0.92 + s(1)); ctx.lineTo(x + bw * 0.5, y - h + bh * 0.72 + s(0.5)); ctx.lineTo(x, y - h + bh); ctx.closePath(); ctx.fillStyle = red ? RED : '#2459ab'; ctx.fill(); ctx.lineWidth = Math.max(1.5, 9 * k); ctx.strokeStyle = DARK; ctx.stroke();
  if (red) crest(ctx, x + bw * 0.48, y - h + bh * 0.38 + s(0.5), 70 * k, CREAM, null); else { ctx.strokeStyle = '#f0b93c'; ctx.lineWidth = 20 * k; for (const q of [0.30, 0.46]) { ctx.beginPath(); ctx.moveTo(x + bw * 0.22, y - h + bh * (q + 0.1) + s(0.3)); ctx.lineTo(x + bw * 0.5, y - h + bh * q + s(0.5)); ctx.lineTo(x + bw * 0.78, y - h + bh * (q + 0.1) + s(0.8)); ctx.stroke(); } }
}
function litter(x, y, k, i) {      // 插在地上的長矛和箭、倒下的盾
  const n = Math.abs(i * 7) % 4, line = (a, b, c, d, w, col) => { for (const [ww, cc] of [[w + 8, DARK], [w, col]]) { ctx.lineWidth = Math.max(1, ww * k); ctx.strokeStyle = cc; ctx.beginPath(); ctx.moveTo(x + a * k, y - b * k); ctx.lineTo(x + c * k, y - d * k); ctx.stroke(); } }; ctx.lineCap = 'round';
  if (n < 2) { const d = i % 2 ? 1 : -1; line(0, 0, 110 * d, 520, 13, '#8f6233'); line(110 * d, 520, 124 * d, 580, 20, '#b9c0c8'); if (n) line(70, 0, 150 * d, 360, 11, '#7c5630'); } else if (n === 2) for (const a of [0, 46, 88]) { line(a, 0, a - 50, 170, 7, '#8f6233'); line(a - 50, 170, a - 62, 205, 20, '#d9cba6'); }
  else { ctx.beginPath(); ctx.moveTo(x - 90 * k, y); ctx.lineTo(x - 60 * k, y - 150 * k); ctx.quadraticCurveTo(x + 30 * k, y - 190 * k, x + 100 * k, y - 120 * k); ctx.lineTo(x + 84 * k, y); ctx.closePath(); ctx.fillStyle = i % 8 < 4 ? '#3a3236' : RED; ctx.fill(); ctx.lineWidth = Math.max(1.5, 11 * k); ctx.strokeStyle = DARK; ctx.stroke(); line(-40, 60, 50, 90, 9, '#c9ae74'); } ctx.lineCap = 'butt';
}
Joust.field = ({ row, C, proj, J, shadow }) => {
  const k0 = g => g.k * C.c, X = (x, g) => C.sx + (x - C.cx) * g.k, seen = (n, i) => { const m = J.seen = J.seen || {}, q = n + i; if (m[q] === undefined) m[q] = G.state === 'title' || J.pt < 0 && J.p < 0.72 || J.pt > 0.12; return m[q]; };      // 兩人相會的那一段後面留空，看得清楚
  row(2300, 0.86, 1300, 0.5, 500, (x, g, sg, i) => { if (seen('b', i)) pole(X(x, g), g.y, k0(g), J.P && X(x, g) > W * 0.5 && !(G.res && J.pt > 0.3) || i % 2 ? 1 : -1, i); });
  row(900, 0.95, 820, 0.3, 300, (x, g, sg, i) => { if (!seen('l', i)) return; const px = X(x, g); ctx.globalAlpha = 0.35; ctx.drawImage(shadow, px - 110 * g.k, g.y - 14 * g.k, 220 * g.k, 40 * g.k); ctx.globalAlpha = 1; litter(px, g.y, k0(g), i); });
};

// ---------- 聲音：風、遠處的軍隊。都是合成的 ----------
let wind = -9, far = 0; const air = (v, f, t, d = 0) => noise(t, 'bandpass', f, 0.5, v, t * 0.9, d);
SFX.cheer = (v = 1) => { noise(1.8, 'bandpass', 420, 0.7, 0.20 * v, 1.5); noise(1.5, 'bandpass', 760, 0.8, 0.09 * v, 1.2, 0.12); [0, 0.34].forEach(t => tone('sawtooth', 118, 104, 0.34, 0.018 * v, t)); };      // 遠處自己人的吼聲
SFX.boo = SFX.gavel = () => {};
function sound() { if (document.hidden) return; if (G.rt - wind > 1.0) { wind = G.rt; const q = rnd(); noise(1, 'bandpass', 260 + 220 * q, 0.6, 0.035 + 0.03 * q, 0.95); } if (G.rt > far) { far = G.rt + 5 + 6 * rnd(); const q = rnd(); if (q < 0.4) [0, 0.5, 1.0].forEach(t => tone('sine', 74, 46, 0.3, 0.07, t)); else if (q < 0.7) { air(0.05, 480, 0.95); air(0.03, 820, 0.9, 0.2); } else tone('triangle', 196, 192, 0.9, 0.022); } }
// 零件木偶載好沒有：最多等四秒，等不到就用整張圖打
async function rig() { const t = Date.now(); while (Date.now() - t < 4000 && !(typeof Rig !== 'undefined' && Rig.want && Rig.want())) await new Promise(r => setTimeout(r, 60)); rig.done = 1; }
return { rig, crest, sound, got, paint, brew, look, wears, RED, CREAM };
})();
