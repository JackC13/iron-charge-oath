'use strict';
// ---------- 音效（WebAudio 合成） ----------
let AC = null, master = null, noiseBuf = null;
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = 0.55; master.connect(AC.destination);
    noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { AC = null; }
}
function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
function noise(dur, filterType, freq, q, peak, dec, delay = 0) {
  if (!AC) return; const t = AC.currentTime + delay;
  const s = AC.createBufferSource(); s.buffer = noiseBuf;
  const f = AC.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q;
  const g = AC.createGain(); env(g, t, 0.005, peak, dec);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur);
}
function tone(type, f0, f1, dur, peak, delay = 0) {
  if (!AC) return; const t = AC.currentTime + delay;
  const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = AC.createGain(); env(g, t, 0.006, peak, dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
const SFX = {
  step(q = 0.5) { tone('sine', 96, 48, 0.07, 0.05 + 0.13 * q); noise(0.05, 'lowpass', 420 + 380 * q, 1, 0.03 + 0.08 * q, 0.04); },      // 每隻蹄子真的落地時的一聲，越快越重
  hoof(v = 1) { tone('sine', 110, 45, 0.09, 0.25 * v); noise(0.06, 'lowpass', 600, 1, 0.12 * v, 0.05); },
  spurGood() { tone('triangle', 880, 660, 0.08, 0.12); },
  spurBad() { tone('square', 140, 90, 0.12, 0.08); },
  drum() { tone('sine', 120, 50, 0.35, 0.5); noise(0.2, 'lowpass', 300, 1, 0.2, 0.15); },
  horn() { [392, 523, 659, 784].forEach((f, i) => { tone('sawtooth', f, f, i === 3 ? 0.5 : 0.16, 0.06, i * 0.15); tone('triangle', f, f, i === 3 ? 0.5 : 0.16, 0.08, i * 0.15); }); },
  impact(hard) { noise(0.25, 'bandpass', 1400, 0.8, 0.6, 0.18); tone('sine', 90, 35, 0.3, 0.6); if (hard) { noise(0.4, 'highpass', 2500, 0.7, 0.35, 0.3, 0.02); } },
  clang() { tone('triangle', 1250, 1100, 0.35, 0.18); tone('triangle', 1870, 1700, 0.25, 0.1); noise(0.1, 'highpass', 3000, 1, 0.2, 0.08); },
  // 長槍撞上：低頻的重量＋木頭被壓裂，越重越低、拖得越長（1 擦過、2 扎實、3 斷槍、4 落馬）
  lance(n) { const v = [0, 0.4, 0.7, 1, 1.25][n]; tone('sine', 105 - n * 9, 24, 0.16 + 0.11 * n, 0.75 * v); noise(0.06, 'bandpass', 2100, 0.8, 0.5 * v, 0.045); noise(0.12 + 0.07 * n, 'lowpass', 520, 0.9, 0.6 * v, 0.1 + 0.06 * n); if (n > 2) { [0.034, 0.06, 0.1, 0.16].forEach((t, i) => noise(0.09, 'bandpass', 2900 - i * 520, 1.6, 0.5 - i * 0.07, 0.07, t)); [0.3, 0.42, 0.6, 0.71].forEach((t, i) => tone('triangle', 520 - i * 60, 330, 0.06, 0.09, t)); } if (n > 3) tone('sine', 58, 21, 0.7, 0.9, 0.02); },
  whoosh() { noise(0.3, 'bandpass', 700, 0.6, 0.18, 0.25); },
  thud() { tone('sine', 70, 30, 0.45, 0.7); noise(0.3, 'lowpass', 400, 1, 0.4, 0.3); },
  cheer(v = 1) { noise(1.6, 'bandpass', 900, 0.4, 0.22 * v, 1.4); noise(1.4, 'bandpass', 1700, 0.6, 0.1 * v, 1.2, 0.1); },
  boo() { noise(1.2, 'lowpass', 350, 0.7, 0.25, 1.0); },
  equip(k) { const v = k === 'light' ? 0.45 : k === 'heavy' ? 1.25 : 0.85; tone('triangle', 1250, 1100, 0.3, 0.13 * v); tone('triangle', 1870, 1700, 0.2, 0.08 * v); noise(0.09, 'highpass', 3000, 1, 0.16 * v, 0.07); tone('sine', 140, 70, 0.12, 0.3 * v, 0.03); },      // 換裝：同一組金屬聲，盔甲越重越響
  click() { tone('triangle', 520, 480, 0.05, 0.1); },
  drumSoft() { tone('sine', 95, 50, 0.2, 0.16); },
  block() { tone('sine', 190, 90, 0.12, 0.4); noise(0.12, 'bandpass', 900, 1, 0.35, 0.09); },               // 劍砍在木盾上
  parry() { [1480, 2220, 2960].forEach((f, i) => tone('triangle', f, f * 0.96, 0.8, 0.2, i * 0.015)); tone('sine', 660, 640, 0.6, 0.16); noise(0.14, 'highpass', 3500, 1, 0.4, 0.1); },
  smash() { tone('sine', 80, 28, 0.4, 0.8); noise(0.3, 'bandpass', 500, 0.7, 0.6, 0.22); tone('triangle', 620, 480, 0.25, 0.14); },     // 戰錘砸中：沉、帶金屬凹陷聲
  blockHard() { tone('sine', 120, 48, 0.24, 0.62); noise(0.2, 'bandpass', 620, 0.9, 0.55, 0.15); tone('triangle', 410, 300, 0.14, 0.12); },      // 重擊砸在盾上：悶、低
  swordHit(v = 1) { noise(0.09, 'highpass', 3200, 0.9, 0.42 * v, 0.07); tone('triangle', 1650, 1380, 0.2, 0.15 * v); tone('triangle', 2480, 2200, 0.13, 0.08 * v); tone('sine', 150, 60, 0.13, 0.42 * v); if (v > 1.1) { tone('sine', 80, 34, 0.28, 0.5); noise(0.34, 'highpass', 2500, 0.7, 0.28, 0.26, 0.02); } },      // 劍：脆、短
  hammerHit(v = 1) { tone('sine', 84, 27, 0.34 * v, 0.78 * v); noise(0.26 * v, 'bandpass', 430, 0.7, 0.6 * v, 0.2 * v); tone('triangle', 560, 400, 0.22, 0.14); if (v > 1.1) { noise(0.5, 'lowpass', 260, 1, 0.5, 0.42, 0.03); tone('triangle', 930, 760, 0.3, 0.09, 0.01); } },      // 錘：沉、拖得長
  crack() { [0, 0.045, 0.1].forEach((t, i) => { noise(0.08, 'highpass', 2600 - i * 500, 1.2, 0.42, 0.06, t); tone('triangle', 1900 - i * 380, 1200 - i * 260, 0.12, 0.1, t); }); [0.24, 0.33, 0.47].forEach(t => tone('triangle', 2100, 1900, 0.07, 0.05, t)); },      // 甲片裂開、落地
  fall() { tone('sine', 62, 26, 0.5, 0.8); noise(0.35, 'lowpass', 380, 1, 0.5, 0.32); [0.05, 0.12, 0.21].forEach((t, i) => tone('triangle', 1100 - i * 190, 900 - i * 170, 0.1, 0.07, t)); },      // 整個人連甲摔在石板上
  beatOk(q) { tone('triangle', q ? 1175 : 880, q ? 1175 : 880, 0.09, 0.16); },
  beatCue() { tone('triangle', 620, 620, 0.06, 0.13); },                                     // 可以點下一拍了
  feint() { [0, 0.09, 0.18].forEach((t, i) => tone('triangle', i % 2 ? 430 : 560, i % 2 ? 560 : 430, 0.08, 0.13, t)); },   // 虛晃：高低來回的顫音
  gavel() { [0, 0.16, 0.32].forEach(t => { tone('square', 210, 150, 0.09, 0.2, t); noise(0.05, 'lowpass', 900, 1, 0.3, 0.04, t); }); },   // 裁判官白木杖敲地
  tell(high) { tone('triangle', high ? 760 : 300, high ? 900 : 240, 0.14, 0.14); },                       // 對手起手：高音＝砍頭、低音＝砍身
  brace() { tone('sine', 420, 160, 0.28, 0.22); },                                             // 進入出槍區：低沉下滑音＝停手
  armed() { tone('triangle', 1050, 1050, 0.09, 0.2); tone('triangle', 1570, 1570, 0.16, 0.2, 0.08); },   // 上膛：清脆兩聲＝可以出槍
};
function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* 不支援就略過 */ } }

