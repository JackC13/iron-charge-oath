'use strict';
// 畫布與版面：兩個場景（長槍、擂台）共用同一塊畫布與尺寸；各自的版面由 Joust.layout()、arenaLayout() 負責。
const $ = id => document.getElementById(id);
const FONT = '"Songti TC","Noto Serif TC","Noto Serif CJK TC","PMingLiU","Microsoft JhengHei",serif';
const cv = $('c'), ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, portrait = true;
const TOUCH = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches) || navigator.maxTouchPoints > 0;
const SA = { t: 0, b: 0, l: 0, r: 0 };   // 安全區（瀏海、Home 指示條）
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function layout() {
  const cs = getComputedStyle(document.documentElement);
  for (const [k, v] of [['t', '--sat'], ['b', '--sab'], ['l', '--sal'], ['r', '--sar']]) SA[k] = parseFloat(cs.getPropertyValue(v)) || 0;
  DPR = Math.min(window.devicePixelRatio || 1, Joust.J.lowQ && G.state !== 'arena' ? 1.6 : 2.5);
  W = window.innerWidth; H = window.innerHeight; portrait = H > W * 1.1;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  $('app').classList.toggle('land', !portrait); $('app').classList.toggle('short', H < 480); $('app').classList.toggle('slim', portrait && H < 700); $('app').classList.toggle('tall', portrait && H >= 780);
  arenaLayout(); UI.refresh(); Joust.layout();
}
