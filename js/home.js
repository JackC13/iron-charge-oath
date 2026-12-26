'use strict';
// 主畫面中間的紙娃娃：騎士只穿短褲當底，頭盔、身甲、護腿、兵器各是一層，穿哪件就疊哪件。
// 圖在 assets/home/，位置表在 assets/home-atlas.js（tools/home-assets.py、home-tall.py 產生）：每一件都畫在同一塊共同畫布的同一個位置，換裝時人不會動。
// 由下往上：護腿 → 身甲 → 兵器 → 拳頭（同一張身甲圖只露出拳頭，手指自然蓋在握柄上）→ 頭盔 → 盾。沒穿的部位用底圖的那一塊（xxx-none）。
// 第一次先抓縮小版（assets/home-mini.webp，每一層都在同一張）：馬上就看得到身上的裝備，大圖到了再換上；裝備格的小圖也用它。
// 大圖只抓目前穿的，其餘換上時才抓；抓不到就一直用縮小版，選項照樣能按。
const Hero = (() => {
const A = window.HOME, box = $('hero'), fig = $('fig'), im = [...fig.querySelectorAll('img')], gho = $('ghost'), IMG = {}, WAIT = {}, SWAP = 320;
let on = false, shown = null, token = 0, tag = '', k0 = '', mini = null, small = false, open = ''; const later = [];
const url = n => new URL(`assets/${n}.webp?v=${BUILD}`, location.href).href;
function get(n) { return IMG[n] ? Promise.resolve(IMG[n]) : WAIT[n] || (WAIT[n] = (async () => { const q = new Image(); q.src = url('home/' + n); try { await q.decode(); } catch (e) { delete WAIT[n]; throw e; } IMG[n] = q; return q; })()); }
// 手上拿什麼跟著模式走：長槍＝長槍加盾，鐵欄之戰＝選的武器，小賽程＝下一場要用的
const holding = () => !(G.info === 'buy' && WEAPONS[G.want]) && (G.sel === 'cup' ? cupNow().mode : G.sel) === 'joust' ? ['lance', 'shield'] : look().weapon === 'hammer' ? ['hammer'] : ['sword', 'shield'];
// 目前該顯示的六層：圖層順序和 #fig 裡的 img 一樣；shield 可以沒有
const layers = () => { const g = look(), h = holding(); return ['legs-' + g.legs, 'body-' + g.body, h[0], 'body-' + g.body, 'head-' + g.head, h[1] || '']; };
// 一層：b＝在共同畫布上的 [x, y, 寬, 高]，dx、dy＝這件身甲的手（或前臂）相對標準位置的偏移
function lay(e, n, dx = 0, dy = 0) { const b = A.box[n], [w, h] = A.size; if (e.dataset.n !== n) { e.dataset.n = n; e.src = IMG[n].src; } e.style.left = (b[0] + dx) / w * 100 + '%'; e.style.top = (b[1] + dy) / h * 100 + '%'; e.style.width = b[2] / w * 100 + '%'; }
function put(L) {
  const m = A.man[look().body], b = A.box[L[1]]; lay(im[0], L[0]); lay(im[1], L[1]); lay(im[2], L[2], m.hand[0] - A.grip[L[2]][0], m.hand[1] - A.grip[L[2]][1]); lay(im[3], L[3]); lay(im[4], L[4]);
  im[3].style.clipPath = `polygon(${m.fist.map(([x, y]) => `${((x - b[0]) / b[2] * 100).toFixed(2)}% ${((y - b[1]) / b[3] * 100).toFixed(2)}%`).join()})`;
  im[5].hidden = !L[5]; if (L[5]) lay(im[5], L[5], m.arm[0] - A.grip[L[5]][0], m.arm[1] - A.grip[L[5]][1]);
  fig.hidden = false; $('spare').hidden = true; for (const fn of later.splice(0)) fn();
}
// 縮小版：開場就抓，載好才算進遊戲（一張約 70 KB）；抓不到不擋人
const load = async tick => { try { const q = new Image(); q.src = url('home-mini'); await q.decode(); mini = q; } catch (e) { /* 等大圖 */ } if (tick) tick(); };
const cell = (x, n, X, Y, w, h) => { const m = A.mini[n]; x.drawImage(mini, m[0], m[1], m[2], m[3], X, Y, w, h); };
function sketch() {      // 用縮小版把目前這一身疊在 #spare 上，擺法同 put
  const L = layers(), m = A.man[look().body], c = $('spare'), k = c.width / A.size[0], x = c.getContext('2d'), at = (n, dx = 0, dy = 0) => { const b = A.box[n]; cell(x, n, (b[0] + dx) * k, (b[1] + dy) * k, b[2] * k, b[3] * k); }; if (!mini) return;
  x.clearRect(0, 0, c.width, c.height); at(L[0]); at(L[1]); at(L[2], m.hand[0] - A.grip[L[2]][0], m.hand[1] - A.grip[L[2]][1]);
  x.save(); x.beginPath(); for (const [a, b] of m.fist) x.lineTo(a * k, b * k); x.closePath(); x.clip(); at(L[3]); x.restore();
  at(L[4]); if (L[5]) at(L[5], m.arm[0] - A.grip[L[5]][0], m.arm[1] - A.grip[L[5]][1]); c.hidden = false; fig.hidden = true; small = true;
}
// 主畫面的騎士擺好以後才做的事（背景先抓比賽要用的圖），不和第一次載入搶頻寬
const after = fn => { if (shown) fn(); else { if (!later.length) setTimeout(() => { for (const f of later.splice(0)) f(); }, 6000); later.push(fn); } };
// 穿上：換掉的那幾件由上落定、輕輕彈一下，一道玻璃光掃過；減少動態效果時直接換
function pop(old, L) {
  if (!old || Joust.calm()) return; const up = [0, 1, 2, 3, 4, 5].filter(i => L[i] && old[i] !== L[i]); if (!up.length) return;
  for (const e of [...im, $('gleam')]) for (const q of e.getAnimations()) q.cancel();
  for (const i of up) im[i].animate([{ transform: 'translateY(-26px) scale(1.05)', filter: 'brightness(1.8)', opacity: 0.4 }, { transform: 'translateY(3px) scale(1.01,.98)', filter: 'brightness(1.2)', opacity: 1, offset: 0.6 }, { transform: 'none', filter: 'none', opacity: 1 }], { duration: SWAP, easing: 'ease-out' });
  const i = up.find(q => q !== 2 && q !== 3 && !/none$/.test(L[q])), g = $('gleam'); if (i === undefined) return; const s = im[i].style;
  g.style.cssText = `left:${s.left};top:${s.top};width:${s.width};height:${A.box[L[i]][3] / A.size[1] * 100}%;-webkit-mask-image:url("${im[i].src}");mask-image:url("${im[i].src}")`;
  g.animate([{ opacity: 0.95, backgroundPosition: '0 110%' }, { opacity: 0.8, backgroundPosition: '0 30%', offset: 0.6 }, { opacity: 0, backgroundPosition: '0 -20%' }], { duration: SWAP + 80, easing: 'ease-out' });
}
function want() {
  const L = layers(), key = L.join(); if (!on || shown && shown.join() === key) return; const me = ++token, need = [...new Set(L.filter(Boolean))];
  if (need.every(n => IMG[n])) { const old = shown; put(L); shown = L; pop(old, L); return; }
  if (!shown || small) sketch();
  Promise.all(need.map(get)).then(() => { if (me === token) { small = false; want(); } }, () => { if (me !== token) return; shown = null; sketch(); setTimeout(() => { if (me === token && on) want(); }, 4000); });      // 斷線：先用縮小版，四秒後再試
}
// 裝備格裡的小圖：由縮小版裁出那一件
function pics(root) { if (mini) for (const e of root.querySelectorAll('[data-pic]')) { const m = A.mini[e.dataset.pic], c = document.createElement('canvas'); c.width = m[2]; c.height = m[3]; cell(c.getContext('2d'), e.dataset.pic, 0, 0, m[2], m[3]); e.style.backgroundImage = `url("${c.toDataURL()}")`; } }
// 拖曳中的影子：跟著手指走；回傳手指是不是在騎士身上。n＝wear:部位-款式、set:款式、weapon:武器、off:部位-款式；null＝收起
function ghost(n, x, y) {
  if (!n) { gho.hidden = true; box.classList.remove('drop'); return false; } const [a, v] = n.split(':'), q = a === 'set' ? 'body-' + v : v, r = box.getBoundingClientRect(), [w, h] = A.size, f = A.foot[0] / w, over = Math.abs(x - r.left - f * r.width) < r.width * 0.36 && y > r.top + r.height * 0.18 && y < r.bottom + 10;
  if (gho.dataset.n !== q || !gho.src) { gho.dataset.n = q; if (IMG[q]) gho.src = IMG[q].src; else get(q).then(i => { if (gho.dataset.n === q) gho.src = i.src; }, () => { /* 沒圖也能拖 */ }); }
  const b = A.box[q], s = r.width / w; gho.style.width = b[2] * s + 'px'; gho.style.transform = `translate(${x - b[2] * s / 2}px,${y - b[3] * s * 0.6}px)`; gho.hidden = !IMG[q]; box.classList.toggle('drop', over); return over;
}
// 依版面留的位置決定大小；身上三段的觸控範圍也跟著擺
function place(r, hits) {
  const [w, h] = A.size, s = Math.min(r.height / A.fit[1], r.width / A.fit[0]), cx = r.left + r.width / 2 + (portrait ? 0 : 38 * s), k = [s, cx, r.bottom].map(q => q.toFixed(2)).join();
  if (k !== k0) { k0 = k; box.style.cssText = `width:${w * s}px;height:${h * s}px;left:${cx - A.foot[0] * s}px;top:${r.bottom - A.foot[1] * s}px`; }
  for (const e of hits) { const [y0, y1, hw] = A.zone[e.dataset.hit]; e.style.cssText = `left:${r.width / 2 + (portrait ? 0 : 38 * s) - hw * s}px;width:${2 * hw * s}px;top:${r.height - (A.foot[1] - y0) * s}px;height:${(y1 - y0) * s}px`; }
}
function frame() { const v = G.state === 'title'; if (v !== on) { on = v; box.hidden = !v; tag = ''; ghost(null); } if (!v) return; const k = layers().join(); if (k !== tag) { tag = k; want(); } const o = G.tab === 'gear' && shown && G.slot; if (o !== open) { open = o; ahead(o); } }
// 打開某一格裝備時，先把那一格的幾件抓好，點下去就能換
function ahead(o) { for (const n of o === 'set' ? ARMOR_ORDER.flatMap(k => SLOTS.map(p => p + '-' + k)) : o && o !== 'weapon' ? ARMOR_ORDER.map(k => o + '-' + k) : []) get(n).catch(() => { /* 換上時會再抓 */ }); }
return { load, after, frame, want, place, pics, ghost, holding, layers, IMG, get shown() { return shown ? shown.join() : ''; } };
})();
