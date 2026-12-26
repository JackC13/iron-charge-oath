'use strict';
// 圖示總表：畫面上每一個小圖都從這裡拿。圖在 assets/ui.webp，格子位置在 assets/ui-atlas.js（tools/ui-assets.py 產生）。
// 換圖只要重跑打包工具，這裡與版面都不用改。座標表裡沒有的名稱（還沒畫好），或圖沒載到時，才用下面的備用 SVG，遊戲照樣能操作。
const Icons = (() => {
const UIA = window.UIA || {}, IMG = {}, FLAT = { blue: '#1f56a6', red: '#8a2624', gold: '#8a5710', green: '#285f3f', violet: '#463263', grey: '#3f3b42', ivory: '#665b47', fire: '#c2261f', night: '#141426' };
const url = n => new URL(`assets/${n}.webp?v=${BUILD}`, location.href).href;
// ---------- 備用畫法 ----------
const shieldP = (x, y, s, f, more = '') => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-13-15h26v14c0 10-7 15-13 18-6-3-13-8-13-18z" fill="${f}"/>${more}</g>`;
const CUPI = '<path d="M17 27c-9 0-9 14 3 14M41 27c9 0 9 14-3 14" fill="none" stroke="#0b0a0c" stroke-width="7"/><path d="M17 27c-9 0-9 14 3 14M41 27c9 0 9 14-3 14" fill="none" stroke="#e8b84a" stroke-width="3"/><path d="M16 20h26c0 18-4 25-10 27v7h7v6H19v-6h7v-7c-6-2-10-9-10-27z" fill="#e8b84a"/><path d="M20 22h6c0 12 1 18 3 23-6-3-9-11-9-23z" fill="#ffeaa8" stroke="none"/>';
const JOUSTI = shieldP(29, 43, 1.15, '#2459ab', '<path d="M-9 1l9-8 9 8v6l-9-8-9 8z" fill="#f3cf6a" stroke-width="1.6"/>') + '<path d="M9 64L48 20l3 3-39 44z" fill="#f3e6c6"/><path d="M49 64L10 20l-3 3 39 44z" fill="#d33a36"/>';
const HAMMER = m => `<g transform="rotate(24 29 42)"><path d="M26 28h6v38h-6z" fill="#a9701a"/><path d="M12 18h30v15H12z" fill="#b9c4cf"/><path d="M42 20l7 5.5-7 5.5z" fill="#b9c4cf"/><path d="M23 18h8v15h-8z" fill="${m}"/></g>`;
const SWORDI = m => shieldP(23, 44, 1.15, m, '<path d="M0-15V15M-13 0h26" stroke="#f3e6c6" stroke-width="3"/>') + '<path d="M36 60L49 17l5 2-13 43z" fill="#dfe7ee"/><path d="M31 50l17 6-1 4-17-6z" fill="#e8b84a"/>';
const ARENAI = shieldP(29, 44, 1.2, '#3f7a45') + '<path d="M12 64L43 18l5 3-31 46z" fill="#dfe7ee"/><path d="M46 64L15 18l-5 3 31 46z" fill="#dfe7ee"/><path d="M10 52l12 9M48 52l-12 9" stroke="#e8b84a" stroke-width="4"/>';
const FITI = {
  saddle: '<path d="M10 34q2-12 9-12 1 10 10 10t10-12q8 0 10 14-4 10-20 10T10 34z" fill="#a9572a"/><path d="M22 44l-3 16h10l-2-16z" fill="#7b4a22"/>',
  ash: '<path d="M8 62L46 16l5 4-38 46z" fill="#e0b56a"/><path d="M24 34l7 3-3 7 8 2" fill="none" stroke-width="3"/>',
  spurs: '<path d="M12 28q22-6 24 12T14 54" fill="none" stroke="#0b0a0c" stroke-width="9"/><path d="M12 28q22-6 24 12T14 54" fill="none" stroke="#b9c4cf" stroke-width="4.5"/><path d="M44 28l3 8 8 1-6 6 2 8-7-4-7 4 2-8-6-6 8-1z" fill="#e8b84a"/>',
  hilt: '<path d="M25 10h8v26h-8z" fill="#dfe7ee"/><path d="M12 36h34v6H12z" fill="#e8b84a"/><path d="M25 42h8v12h-8z" fill="#7b4a22"/><circle cx="29" cy="58" r="5" fill="#e8b84a"/>',
  pommel: '<path d="M25 8h8v24h-8z" fill="#dfe7ee"/><path d="M14 32h30v5H14z" fill="#e8b84a"/><path d="M26 37h6v9h-6z" fill="#7b4a22"/><circle cx="29" cy="55" r="10" fill="#c98a2c"/><circle cx="29" cy="55" r="4" fill="#ab2b2a"/>',
  visor: '<path d="M14 58V30q2-16 15-16t15 16v28q-15 8-30 0z" fill="#b9c4cf"/><path d="M14 32h30v8H14z" fill="#0b0a0c"/><path d="M29 14v44" stroke="#e8b84a" stroke-width="4"/>',
  strap: '<path d="M15 22h28v14c0 14-8 20-14 24-6-4-14-10-14-24z" fill="#2459ab"/><path d="M12 34h34v8H12z" fill="#a9572a"/><path d="M25 32h9v12h-9z" fill="#e8b84a"/>',
  padding: '<path d="M14 24l9-6h12l9 6-3 12v22H17V36z" fill="#efe2c2"/><path d="M23 20v38M29 20v38M35 20v38M17 34h24M17 46h24" stroke-width="1.6" fill="none"/>',
};
const BOX = '0 0 58 72', svg = (inner, box = BOX, w = 2.6) => `<svg viewBox="${box}"><g stroke="#0b0a0c" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round">${inner}</g></svg>`;
const SPARE = {
  cup: () => svg(CUPI), joust: () => svg(JOUSTI), arena: () => svg(ARENAI), sword: () => svg(SWORDI('#2459ab')), hammer: () => svg(HAMMER('#2459ab')),
  'trophy-gold': () => svg(CUPI, '10 12 38 46', 3), 'trophy-silver': () => svg(CUPI.replace(/#e8b84a/g, '#aeb9c4').replace('#ffeaa8', '#eef4f9'), '10 12 38 46', 3),
  'eye-open': () => '<svg viewBox="0 0 28 20"><path d="M2 10Q14-3 26 10 14 23 2 10z" fill="#3a2410" stroke="#ffdf8a" stroke-width="2.4"/><circle cx="14" cy="10" r="3.6" fill="#ffdf8a"/></svg>',
  'eye-shut': () => '<svg viewBox="0 0 28 20"><path d="M3 8q11 10 22 0M7 13l-2 4M14 14v5M21 13l2 4" fill="none" stroke="#a8ffc0" stroke-width="2.4" stroke-linecap="round"/></svg>',
};
for (const k in FITI) SPARE[k] = () => svg(FITI[k]);
for (const k of ['high', 'low', 'none']) SPARE[k] = () => svg(`<path d="M7 2h8v7l5 4v11H2V13l5-4z" fill="#6d7480"/>${k === 'none' ? '<path d="M3 3l16 20M19 3L3 23" stroke="#ff8a6a" stroke-width="2.6"/>' : `<path d="M5 ${k === 'high' ? 1 : 12}h12v6c0 4-3 6-6 7.5-3-1.5-6-3.5-6-7.5z" fill="#ffdf8a"/>`}`, '0 0 22 26', 1.5);
// ---------- 對外 ----------
const has = n => !!(IMG.ui && UIA[n]);
// 給 HTML 用：滿格的一塊，大小由外層決定（位置用百分比算，放多大都對）
function art(n) {
  if (!has(n)) return (SPARE[n] || (() => ''))();
  const [x, y, w, h] = UIA[n], [W0, H0] = UIA.size, p = v => +(v * 100).toFixed(3) + '%'; return `<i class="ic" style="background-size:${p(W0 / w)} ${p(H0 / h)};background-position:${p(x / (W0 - w))} ${p(y / (H0 - h))}"></i>`;
}
// 給畫布用：畫在 (x, y) 為中心、寬 w 的位置，高度照比例；沒有圖就回傳 false，由呼叫的人改用自己的畫法
// 每個小圖第一次用到時先切成自己的畫布：比賽中每格都要畫的徽記，直接從整張圖取會拖慢幀率
const cut = {};
function draw(c, n, x, y, w, rot = 0) { if (!has(n)) return false; const [sx, sy, sw, sh] = UIA[n], h = w * sh / sw; let m = cut[n]; if (!m) { m = cut[n] = document.createElement('canvas'); m.width = sw; m.height = sh; m.getContext('2d').drawImage(IMG.ui, sx, sy, sw, sh, 0, 0, sw, sh); } c.save(); c.translate(x, y); if (rot) c.rotate(rot); c.drawImage(m, -w / 2, -h / 2, w, h); c.restore(); return true; }
// 染色玻璃當畫布的填色；k＝一點對應圖上幾像素。沒載到就用單色
const pats = {};
function glass(c, n, k = 0.6, x = 0, y = 0) { if (!IMG['glass-' + n]) return FLAT[n]; const p = pats[n] || (pats[n] = c.createPattern(IMG['glass-' + n], 'repeat')); p.setTransform(new DOMMatrix([k, 0, 0, k, x, y])); return p; }
// 天空玻璃：鋪滿一塊長方形（保持比例，對齊底邊）
function sky(c, x, y, w, h) { const m = IMG.dusk; if (!m) { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#12306b'); g.addColorStop(0.6, '#2f6d8c'); g.addColorStop(1, '#d9a85e'); c.fillStyle = g; c.fillRect(x, y, w, h); return; } const s = m.width / Math.max(w, h); c.drawImage(m, (m.width - w * s) / 2, m.height - h * s, w * s, h * s, x, y, w, h); }
const NAMES = ['ui', 'sky', 'dusk', ...Object.keys(FLAT).map(k => 'glass-' + k)];
// 這些圖只影響外觀：載不到不擋遊戲（最多等 5 秒），晚到的下次重畫就會用上
function load() {
  const st = document.documentElement.style, one = async (n, retry = 1) => { try { const im = new Image(); im.src = url(n); await im.decode(); IMG[n] = im; st.setProperty('--' + n, `url("${url(n)}")`); if (window.KD && KD.G.P) UI.refresh(); } catch (e) { if (retry) return one(n, 0); } };
  for (const n of ['rose', 'trim', 'lead-h', 'lead-v']) st.setProperty('--' + n, `url("${url(n)}")`);
  return Promise.race([Promise.all(NAMES.map(n => one(n))), new Promise(ok => setTimeout(ok, 5000))]);
}
return { IMG, FLAT, has, art, draw, glass, sky, load };
})();
