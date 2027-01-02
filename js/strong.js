'use strict';
// ---------- m6.2：玩家砍頭的加重演出（預設開啟）。網址加 ?hit=normal 就不載入這個檔，回到一般版，除錯對照用 ----------
// 只加演出：人物停格、鏡頭、刀光、火花、對手的反應、聲音。不碰規則的 G.hitStop、V.slow 與 stepArena；多出來的亂數走自己的 rnd()，不動 Math.random，固定種子的比賽結果才會相同。
// 停格時規則照走，畫面落後的部分在收招裡追回來；玩家一有新動作（起手、舉盾、後撤）立刻結束停格，按鍵不會變慢。
{
  // stop 停格（秒；上限輕擊 0.14、重擊 0.24，再長會像按鍵變慢）、lean 後仰、push 打退（公尺）、shake 震動（點）、punch 鏡頭往前頂、sp 多加的火花、bit 甲片碎屑
  const HIT = {
    light: { stop: 0.120, lean: 1.50, push: 0.11, shake: 6.5, punch: 2.2, sp: 18, bit: 5 },
    heavy: { stop: 0.200, lean: 2.05, push: 0.20, shake: 9.5, punch: 3.0, sp: 30, bit: 9 },
    ko:    { stop: 0.240, lean: 1.80, push: 0.22, shake: 12,  punch: 3.4, sp: 36, bit: 10 },
  };
  let sd = 77; const rnd = (a, b) => { sd = Math.imul(sd ^ sd >>> 15, 2246822519) + 0x9e3779b9 | 0; return a + ((sd ^ sd >>> 13) >>> 0) / 4294967296 * (b - a); };
  const S = { arc: [], hit: null, A: null, stop: 0, u: -1 };      // arc：刀光走過的點、hit：命中的那一刻、u：出手後多久（看得到的時間）
  const chop = f => f.target === 'head' && f.weapon === 'sword' && !f.foul && !f.counter;

  // ----- 聲音：出手一聲短哨，命中加低頻與脆響，停格放開時再補一聲悶響 -----
  function nz(dur, type, freq, peak, dec, delay = 0) { if (!AC) return; const t = AC.currentTime + delay, s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; env(g, t, 0.003, peak, dec); s.connect(f); f.connect(g); g.connect(master); s.start(t, rnd(0, 0.5)); s.stop(t + dur); }
  const swish = hv => { nz(0.16, 'bandpass', hv ? 1500 : 2300, 0.42, 0.11, 0.015); nz(0.12, 'highpass', 4200, 0.12, 0.08, 0.03); };
  const slam = (hv, stop) => { tone('sine', hv ? 105 : 125, 30, hv ? 0.36 : 0.26, hv ? 0.85 : 0.65); nz(0.10, 'highpass', 2100, 0.55, 0.06); tone('triangle', 3100, 2600, 0.22, 0.07); nz(0.34, 'lowpass', 420, hv ? 0.6 : 0.4, 0.26, stop); tone('sine', 72, 32, 0.24, hv ? 0.5 : 0.3, stop); };

  const event0 = arenaEvent;
  arenaEvent = e => {
    event0(e); const A = G.A, V = G.V; if (e.k === 'swing' && e.i === 0 && chop(A.f[0])) { S.arc = []; swish(e.heavy); }
    if (e.k !== 'hit' || e.i !== 1 || e.target !== 'head' || !V.f[0].kind || V.f[0].kind.way !== 'over' || A.f[0].weapon !== 'sword') return;
    const ko = A.fallen === 1 && !A.judged, hv = e.heavy, g = HIT[ko ? 'ko' : hv ? 'heavy' : 'light'], v = V.f[1], calm = calmA(), p = Foot.touch(A, V, 0, false, 'head'), dir = -v.d;
    V.hold = S.stop = hv ? g.stop : Math.min(g.stop, 0.14);      // 輕擊打倒也只停 0.14
    v.push = Math.max(v.push, g.push); v.lean = g.lean; if (v.jolt) v.jolt.a = g.lean;
    if (!calm) { G.shake = Math.max(G.shake, g.shake); V.punch = Math.max(V.punch || 0, g.punch); }
    S.hit = { x: p.x, y: p.y, t: 0, hv: hv || ko, dir, calm }; slam(hv || ko, S.stop);
    for (let i = 0; i < g.sp; i++) { const a = rnd(-0.75, 1.15), q = rnd(3.5, 10) * (hv || ko ? 1.2 : 1); G.particles.push({ k: 'spark', c: i % 3, x: p.x, y: p.y, vx: dir * Math.cos(a) * q, vy: Math.sin(a) * q, life: rnd(0.16, 0.40), t: 0, size: rnd(1.0, 2.0) }); }
    for (let i = 0; i < g.bit; i++) { const vx = dir * rnd(1.2, 4.6), vy = rnd(1.4, 4.4); G.particles.push({ k: 'plate', c: i % 3, x: p.x + vx * 0.06, y: p.y + vy * 0.06, vx, vy, life: rnd(0.6, 1.0), t: 0, a: rnd(0, 6), va: rnd(-15, 15), size: rnd(0.022, 0.045) }); }
    for (let i = 0; i < (hv || ko ? 12 : 6); i++) G.particles.push({ k: 'dust', x: v.fb.x + rnd(-0.2, 0.2), y: 0.04, vx: dir * rnd(0.6, 2.2), vy: rnd(0.1, 0.8), life: rnd(0.35, 0.8), t: -rnd(0.03, 0.07), size: rnd(0.07, 0.17) });
  };

  const update0 = updateArena;
  updateArena = rdt => {
    const A = G.A, V = G.V; if (S.A !== A) Object.assign(S, { A, arc: [], hit: null, stop: 0, u: -1 });
    const f = A.f[0]; if (S.stop > 0 && V.hold > 0 && (attacking(f) || f.guard || f.st === 'step')) { V.hold = 0; S.stop = 0; V.f[0].lag = 0; }      // 玩家有新動作：停格馬上結束
    update0(rdt); const v = V.f[0], held = V.hold > 0; if (!held) S.stop = 0;
    if (S.hit) { S.hit.t += rdt; if (S.hit.t > 0.34) S.hit = null; }
    const on = v.kind && v.kind.way === 'over' && f.weapon === 'sword' && (f.st === 'swing' || f.st === 'rec'); S.u = !on ? -1 : f.st === 'swing' ? f.t : AR.SWING + Math.max(0, f.t - v.lag); S.dur = f.dur;
    for (const q of S.arc) q.t += held ? rdt * 0.25 : rdt; S.arc = S.arc.filter(q => q.t < 0.20);
    if (on && S.u < AR.SWING + 0.01) for (const q of v.rib) if (!q.st) { q.st = 1; const c = Foot.pt(v, 'sh'); S.arc.push({ x: q.x, y: q.y, cx: c[0], cy: c[1], t: q.t }); }
  };

  // ----- 姿勢：只在畫的那一刻加，畫完還原，下一格的計算不受影響 -----
  const draw0 = Foot.draw, trail0 = Foot.trail;
  Foot.draw = (x, A, v, toXY) => {      // 一樣是整塊移、整塊轉：E.rot 繞腳掌的傾角、E.hx 平移、E.hy 壓低的比例
    const E = v.E, k0 = { ...E }, x0 = v.x, f = A.f[v.i];
    if (v.weapon === 'sword' && !v.i && !(v.q && v.q.whole)) {      // 輕甲砍頭的新圖自己就有撲出去的姿勢，不再另外加
     
      if (f.target === 'head' && (f.st === 'wind' || f.st === 'charge') && !f.foul) { const g = f.st === 'charge' ? 1 : smooth(0.25, 0.8, f.t / f.dur); E.rot -= 0.045 * g; E.hx -= 0.05 * g; E.hy -= 0.008 * g; }      // 預備：重心坐到後腳，停住
      else if (S.u >= 0) {      // 出手：整個人撲過頭；命中後壓著，再順勢往下帶
        const u = S.u, r = clamp((u - AR.SWING) / (f.st === 'rec' ? f.dur : 0.36), 0, 1), go = smooth(0, 0.055, u), back = 1 - smooth(0.30, 0.85, r), low = smooth(0.04, 0.30, r) * (1 - smooth(0.42, 0.95, r));
        E.rot += lerp(-0.045, 0.055, go) * back; E.hx += lerp(-0.05, 0.10, go) * back; E.hy -= 0.018 * low;
      }
    }
    if (v.i && v.weapon === 'sword' && S.hit && f.st === 'stun') E.rot -= 0.05 * (1 - smooth(0.12, 0.34, S.hit.t));      // 被打的人整個往後掀
    if (v.i && S.hit && !S.hit.calm && S.stop > 0) { const w = Math.max(0, 1 - S.hit.t / S.stop); v.x += 0.030 * w * (Math.floor(G.rt * 60) % 2 ? 1 : -1); }      // 停格裡：抖
    draw0(x, A, v, toXY); Object.assign(E, k0); v.x = x0;
  };
  // ----- 刀光：一整片月牙，外緣白、往內變藍，尾巴收尖 -----
  Foot.trail = (x, v, toXY, front) => {
    if (v.i || S.u < 0 && !S.arc.length) { trail0(x, v, toXY, front); return; } if (S.arc.length < 4) return;
    const R = S.arc, n = R.length, hv = v.kind && v.kind.hv, P = R.map((q, j) => { const a = 1 - q.t / 0.20, w = (hv ? 0.52 : 0.42) * Math.pow((j + 1) / n, 0.8) * Math.min(1, a * 1.5), o = toXY(q.x, q.y), m = k => toXY(lerp(q.x, q.cx, k), lerp(q.y, q.cy, k)); return { o, m: m(w * 0.42), i: m(w), a }; });
    const band = (p, q, col, al) => { x.fillStyle = col; for (let j = 1; j < n; j++) { x.globalAlpha = al * Math.min(P[j].a, P[j - 1].a); x.beginPath(); x.moveTo(P[j - 1][p][0], P[j - 1][p][1]); x.lineTo(P[j][p][0], P[j][p][1]); x.lineTo(P[j][q][0], P[j][q][1]); x.lineTo(P[j - 1][q][0], P[j - 1][q][1]); x.closePath(); x.fill(); } };
    const line = (p, col, w, al) => { x.strokeStyle = col; x.lineWidth = w; for (let j = 1; j < n; j++) { x.globalAlpha = al * P[j].a; x.beginPath(); x.moveTo(P[j - 1][p][0], P[j - 1][p][1]); x.lineTo(P[j][p][0], P[j][p][1]); x.stroke(); } };
    x.save(); x.lineJoin = x.lineCap = 'round'; const s = R.length && toXY(0, 0)[2];
    if (!front) { band('o', 'i', hv ? '#ff7a34' : '#4f93f0', 0.62); band('o', 'm', hv ? '#ffd98a' : '#cfe6ff', 0.9); line('i', '#0b0a0c', 1.4, 0.5); line('o', '#0b0a0c', 0.045 * s, 0.8); }
    line('o', '#fffdf2', 0.026 * s, front ? 0.85 : 1); x.restore();
  };
  // ----- 命中：頭盔上一道斜劈的白光，外加兩根短刺與一圈碎光 -----
  const parts0 = drawParticles;
  drawParticles = () => {
    const h = S.hit; if (h) {
      const [x, y, s] = toS(h.x, h.y), q = clamp(h.t / (h.hv ? 0.30 : 0.24), 0, 1), k = (h.hv ? 1.3 : 1) * s, a = 1 - q * q, spike = (ang, l, w, col) => { ctx.save(); ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(-l, 0); ctx.lineTo(0, -w); ctx.lineTo(l, 0); ctx.lineTo(0, w); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.restore(); };
      ctx.save(); ctx.translate(x, y); ctx.scale(h.dir, 1); ctx.globalAlpha = a; const L = lerp(0.42, 0.66, Math.sqrt(q)) * k, w = 0.085 * k * (1 - q);
      spike(0.62, L * 1.08, w * 1.5, h.hv ? '#ff6a24' : '#ffb84a'); spike(-0.75, L * 0.55, w * 1.1, '#ffd98a'); spike(1.75, L * 0.42, w, '#ffd98a'); spike(0.62, L, w * 0.8, '#fffdf2'); spike(-0.75, L * 0.42, w * 0.5, '#fffdf2');
      ctx.lineWidth = Math.max(1, 0.05 * k * (1 - q)); ctx.strokeStyle = '#fff3cf'; for (let i = 0; i < 9; i++) { const t = i * 0.698 + 0.2, r = lerp(0.20, 0.52, Math.sqrt(q)) * k, l = 0.13 * k * (1 - q); ctx.beginPath(); ctx.moveTo(Math.cos(t) * r, Math.sin(t) * r); ctx.lineTo(Math.cos(t) * (r + l), Math.sin(t) * (r + l)); ctx.stroke(); } ctx.restore();
    }
    parts0();
  };
}
