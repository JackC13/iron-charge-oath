'use strict';
// 貼地的火：一片片尖尖的火舌，像彩繪玻璃那樣一層鉛黑、一層橘紅、一層金、一層白。全部用算的，沒有圖。座標同 rig.js（像素、y 向下）。
const Fire = (() => {
const h = n => { const s = Math.sin(n * 127.1 + 31.7) * 43758.5453; return s - Math.floor(s); }, GY = 858, RATE = 78, LAST = .92, LIFE = .46;
// mouth：嘴裡的點；end：火燒到哪裡（x）；wall：碰到盾就往上翻
// big：火舌大小（頭壞了＝小火）
function parts(mouth, end, age, wall, big) {
  const L = []; for (let i = Math.max(0, Math.floor((age - LIFE * 1.3) * RATE)); i < Math.min(age, LAST) * RATE; i++) {
    const a = age - i / RATE, life = LIFE * (.75 + .55 * h(i)), u = a / life; if (u < 0 || u >= 1) continue;
    const run = 1 - Math.pow(1 - u, 1.55), over = 1 + .16 * h(i + 7), x0 = mouth[0] + (end - mouth[0]) * run * over, lick = Math.max(0, run * over - .72) / .44, up = lick * lick * (wall ? 400 : 150) * big * (.35 + h(i + 3)), y = mouth[1] + (GY - 26 - mouth[1]) * Math.min(1, run * 2.4) - up - 34 * u * h(i + 5), x = wall ? Math.max(x0, end - 8) + lick * 130 * h(i + 9) - (h(i + 21) < .3 ? lick * 90 : 0) : x0;      // 撞到盾：大半往上翻、往回捲，一部分從盾邊漏過去
    const r = big * (14 + (wall ? 56 : 46) * Math.sin(Math.PI * Math.min(1, u * 1.08 + .10)) * (.62 + .6 * h(i + 11))) * (age > LAST ? 1 - .3 * (age - LAST) / LIFE : 1), dir = Math.atan2(-up * .9 - 8 - 40 * u, (end - mouth[0]) * (1 - run) * .9 - 14) + (h(i + 13) - .5) * .7 + Math.sin(age * 19 + i) * .10;
    L.push({ x, y, r, dir, u, i });
  } return L;
}
function tongue(c, q, k) { const r = q.r * k, l = r * (1.5 + 1.1 * h(q.i + 17)); c.save(); c.translate(q.x, q.y); c.rotate(q.dir); c.beginPath(); c.moveTo(l, 0); c.quadraticCurveTo(r * .5, r * .72, -r * .45, r * .66); c.quadraticCurveTo(-r * 1.15, 0, -r * .45, -r * .66); c.quadraticCurveTo(r * .35, -r * .5, l, 0); c.closePath(); c.fill(); c.restore(); }
function draw(c, mouth, end, age, wall, big = 1) {
  const L = parts(mouth, end, age, wall, big); if (!L.length) return L; const k = Math.min(1, age / .15) * (1 - Math.max(0, Math.min(1, (age - LAST) / LIFE)));
  c.save(); c.globalCompositeOperation = 'lighter'; const m = (mouth[0] + end) / 2, g = c.createRadialGradient(m, GY - 20, 10, m, GY - 20, 330); g.addColorStop(0, `rgba(255,120,30,${.42 * k * big})`); g.addColorStop(1, 'rgba(255,90,20,0)'); c.fillStyle = g; c.fillRect(m - 340, GY - 340, 680, 420); c.restore();
  c.fillStyle = '#1a0806'; for (const q of L) { const p = { ...q, r: q.r + 5 }; tongue(c, p, 1); }
  c.fillStyle = '#c9291a'; for (const q of L) tongue(c, q, 1); c.fillStyle = '#f0702a'; for (const q of L) if (q.u < .86) tongue(c, q, .80); c.fillStyle = '#ffc23e'; for (const q of L) if (q.u < .7) tongue(c, q, .56); c.fillStyle = '#fff3c4'; for (const q of L) if (q.u < .5) tongue(c, q, .31);
  return L;
}
function glow(c, p, a) { if (a < .02) return; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(p[0], p[1], 2, p[0], p[1], 92); g.addColorStop(0, `rgba(255,190,80,${.85 * a})`); g.addColorStop(.35, `rgba(255,110,30,${.45 * a})`); g.addColorStop(1, 'rgba(255,80,20,0)'); c.fillStyle = g; c.beginPath(); c.arc(p[0], p[1], 92, 0, 7); c.fill(); c.restore(); }
return { draw, glow, LAST, LIFE };
})();
if (typeof window !== 'undefined') window.Fire = Fire;
