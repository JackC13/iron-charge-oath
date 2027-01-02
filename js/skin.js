'use strict';
// 比賽中的騎士跟著換裝：頭盔、身甲、護腿（戰錘、長槍也一樣）各一層，進場前依身上的裝備疊成一張姿勢圖集，之後每格畫的張數不變。
// 圖在 assets/fight/，位置與關節在 assets/fight-atlas.js（tools/tall-assets.py、tall-joust.py 產生）。只抓身上穿的那三層。
// 這裡只負責抓圖與疊圖；抓不到時由 foot.js、joust-view.js 退回舊的藍騎士整張圖，比賽照打。
const Skin = (() => {
const F = window.FIGHT, IMG = {}, wait = {}, ONE = { light: 'l', medium: 'm', heavy: 'h' }, KIND = { l: 'light', m: 'medium', h: 'heavy' }, PART = ['legs', 'body', 'head'];
const code = () => ['head', 'body', 'legs'].map(k => ONE[G.gear[k]] || 'm').join('');      // 例：lhm＝輕盔、重身甲、中護腿
const pic = async n => { const q = new Image(); q.src = `assets/${n}.webp?v=${BUILD}`; await q.decode(); return q; };
const get = n => IMG[n] ? Promise.resolve(IMG[n]) : wait[n] || (wait[n] = pic('fight/' + n).then(q => IMG[n] = q).finally(() => { delete wait[n]; }));
const twice = async fn => { try { return await fn(); } catch (e) { await new Promise(r => setTimeout(r, 300)); return fn(); } };      // 網路偶爾漏一張：隔一下再試一次
// 四組姿勢：sword、hammer＝擂台，rider＝馬背側面，high＝人馬俯視。at＝每個姿勢在疊好的圖上的位置，只和姿勢有關，和穿什麼無關
const SET = {};
for (const n of ['sword', 'hammer', 'rider', 'high']) {
  const S = F[n], q = SET[n] = { S, w: 0, h: 0, at: {}, neck: k => S.neck ? S.neck[k] : S.pose[k].neck }; let x = 0, y = 0, row = 0;
  for (const k in S.cell || S.pose) { const c = (S.cell ? S.cell[k] : S.pose[k].cell).slice(-2), w = Math.ceil(c[0] * S.scale), h = Math.ceil(c[1] * S.scale); if (x && x + w > 1500) { x = 0; y += row + 4; row = 0; } q.at[k] = [x, y, w, h]; x += w + 4; row = Math.max(row, h); q.w = Math.max(q.w, x); q.h = y + row; }
}
// 疊一張；由用的人保管，換了裝就丟掉舊的。混搭時頭跟著身甲的脖子走
async function sheet(n, c) {
  const { S, w, h, at, neck } = SET[n], L = PART.map((p, i) => [p, KIND[c[2 - i]]]), im = await Promise.all(L.map(q => twice(() => get(`${n}-${q.join('-')}`)))), e = document.createElement('canvas'), x = e.getContext('2d'); e.width = w; e.height = h;
  const put = (i, back) => { const [p, k] = L[i]; for (const m in at) { const v = S.part[p + '-' + k][m + back], o = at[m], d = p === 'head' && neck(m), a = d ? d[KIND[c[1]]] : [0, 0], b = d ? d[k] : [0, 0]; if (v) x.drawImage(im[i], v[0], v[1], v[2], v[3], o[0] + (v[4] + a[0] - b[0]) * S.scale, o[1] + (v[5] + a[1] - b[1]) * S.scale, v[2], v[3]); } };
  put(0, ''); put(2, '~'); put(1, ''); put(2, '');      // ~＝頭盔與領口之間補縫的深色片，墊在身甲後面
  for (const [p, k] of L) delete IMG[`${n}-${p}-${k}`]; return e;      // 疊好就不留原圖，瀏覽器自己有快取
}
// 擂台：每個姿勢的關節（公尺）。crown＝輕盔的帽頂（相對於髖），裂痕畫在那裡；頭換到別件身甲上時跟著移
const table = w => { const S = F[w], o = {}; for (const n in S.pose) { const { crown, neck, cell, ...j } = S.pose[n]; o[n] = { ...j, src: SET[w].at[n], crown: () => { const k = KIND[code()[1]]; return [crown[0] + (neck ? (neck[k][0] - neck.light[0]) / 380 : 0), crown[1] - (neck ? (neck[k][1] - neck.light[1]) / 380 : 0)]; } }; } return o; };
// 長槍：疊好的圖上每一格（同 ATLAS 的寫法：圖上的位置，再加原圖上的外框）
const cells = n => Object.fromEntries(Object.keys(SET[n].at).map(k => [k, [...SET[n].at[k], ...F[n].cell[k]]]));
return { F, foe: F.foe, code, sheet, table, cells, pic, twice };
})();
