'use strict';
// 騎士對龍的畫面、聲音與流程（試驗，只有網址帶 ?beast=dragon 才載入，排在最後）。
// 規則在 rules.js；龍的骨架 rig.js、皮 skin.js、動作 moves.js、火 fx.js。做法：擂台那一套（輸入、圓環、操作板、騎士的動作、打擊感）照用，只在 A.beast 時把「對手」那一半換成龍。
// 這個模式不寫任何存檔：錢幣、裝備、進度、設定都只留在這一次；唯一會記的是「看過龍的教學」與「見習或正式」（kd-beast，寫成 1|1）。
// 騎士生涯的遠征也用這一份（js/career/play.js 要去遠征時才載入）：HOST 有值時只在 HOST.on 期間生效，不動存檔、裝備、對手名單，開打與收尾交給生涯；單獨試玩時 HOST 是 null，一切照舊。
const Beast = (() => {
const HOST = typeof Career === 'undefined' ? null : { on: false, tag: '', dress, open: openBout, fetch: () => need().map(q => q[1]), done() {}, end() {}, result: null };
const NAME = '鐵喉龍', DX = 2.62, U = 307, KEY = 'kd-beast', CH = Moves.CH, w2 = p => [DX + (p[0] - 720) / U, (858 - p[1]) / U], raw = (x, y) => [720 + (x - DX) * U, 858 - y * U];
const TAG = { head: '▲ 咬頭', chest: '◆ 揮翼爪', leg: '▼ 噴火燒腿' }, MOVE = { head: 'bite', chest: 'claw', leg: 'fire' }, on = () => !!(G.A && G.A.beast), DV = () => G.V.f[1].dv;

// ---------- 不碰存檔 ----------
let seen = false, keep = null; if (!HOST) {
{ const set0 = Storage.prototype.setItem, del0 = Storage.prototype.removeItem; Storage.prototype.setItem = function (k, v) { if (k === KEY) set0.call(this, k, v); }; Storage.prototype.removeItem = function (k) { if (k === KEY) del0.call(this, k); }; Storage.prototype.clear = () => {}; }
for (const k of allGear()) G.own[k] = 1; if (G.gear.head === 'none' || G.gear.body === 'none' || G.gear.legs === 'none') Object.assign(G.gear, { head: 'medium', body: 'medium', legs: 'medium' });
G.sel = 'arena'; G.ar.opp = 'sword'; G.ar.ease = true; G.ar.won = true; G.inCup = false;      // 沒選過就是見習；won 設成真，贏了也不會自己改成正式
try { const q = (localStorage.getItem(KEY) || '').split('|'); seen = q[0] === '1'; G.ar.ease = q[1] !== '0'; } catch (e) { /* 讀不到就當沒看過、沒選過 */ }
keep = () => { try { localStorage.setItem(KEY, `${seen ? 1 : 0}|${G.ar.ease ? 1 : 0}`); } catch (e) { /* 存不了就下次再提示 */ } };
for (const k of Object.keys(ARENA_OPPS)) if (k !== 'sword') delete ARENA_OPPS[k];
}
const OPP = Object.assign(HOST ? { ...ARENA_OPPS.sword } : ARENA_OPPS.sword, { name: NAME, short: NAME, rumor: '峽谷裡的老龍。會咬、會揮翼爪、會噴火，打不斷也推不倒' }), LEVEL = () => HOST ? HOST.tag : G.A.ease ? '見習' : '正式'; if (!HOST) G.opp = OPP;

// ---------- 聲音：都用現有的合成方式 ----------
const S = {
  roar(v = 1) { tone('sawtooth', 150, 62, 1.5 * v, 0.26); tone('sawtooth', 97, 44, 1.7 * v, 0.30, 0.03); tone('square', 61, 36, 1.4 * v, 0.12, 0.05); noise(1.7 * v, 'bandpass', 520, 0.8, 0.5, 1.4 * v); noise(1.2 * v, 'bandpass', 1500, 0.9, 0.16, 1.0 * v, 0.12); },
  growl() { tone('sawtooth', 84, 58, 0.5, 0.13); noise(0.5, 'lowpass', 340, 1, 0.22, 0.42); },
  bite() { noise(0.07, 'highpass', 1700, 1, 0.5, 0.05); tone('square', 190, 80, 0.10, 0.16); tone('sine', 95, 40, 0.25, 0.6); },
  claw() { [0, 0.035, 0.07].forEach(t => noise(0.13, 'bandpass', 2600, 1.6, 0.42, 0.10, t)); tone('sine', 110, 42, 0.26, 0.55); },
  fire() { noise(1.15, 'lowpass', 900, 0.7, 0.55, 0.95); noise(0.9, 'bandpass', 2300, 0.5, 0.14, 0.75, 0.05); tone('sine', 70, 42, 0.9, 0.22); },
  hurt() { tone('sawtooth', 210, 95, 0.24, 0.09); noise(0.22, 'bandpass', 700, 1, 0.16, 0.18); },
};

// ---------- 龍的動作：規則說現在是哪個狀態，這裡決定擺到哪一刻 ----------
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, FEET = [['wx', 'wy'], ['fx', 'fy'], ['hx', 'hy'], ['kx', 'ky']], HEADC = 'nb nm nt ha'.split(' '), ARMC = 'wx wy wz hd hl ex ey ez aa ae ba be sf su tw psi'.split(' ');
function fresh() { return { mv: 'idle', t: 0, clock: 0, lag: 0, D: null, bt: 9, B: 0.3, aim: null, aimed: -1, bounce: false, react: null, daze: 0, big: false, link: false, P: null, S: null, r: null, end: 0, wall: 0, burn: -9, hurtK: '', rate: 1, low: 1, dip: 0, armK: 0, dipT: 'chest', trail: [], done: true }; }
function start(d, mv, B = 0.26) {      // 換一招：從現在這個樣子慢慢過渡，腳要移動就抬起來走
  if (d.low < 1) d.daze *= d.low; d.low = 1; const P0 = mv === 'fall' ? d.P : d.P && d.P1; if (mv === 'fall') { d.dip = d.daze = 0; d.react = null; } d.mv = mv; d.t = 0; d.lag = 0; d.aim = d.aim1 = null; d.aimed = -1; d.bounce = false; d.done = mv === 'idle'; d.B = B; if (!P0) return;
  const N = Moves.at(mv, 0, d.clock).P; d.D = {}; for (const c of CH) d.D[c] = P0[c] - N[c]; d.bt = 0; let far = 0; for (const [x] of FEET) far = Math.max(far, Math.abs(d.D[x])); d.B = Math.max(B, Math.min(0.42, far / 520)); d.trail = [];
}
function aimAt(A, d, V) {      // 牙與翼爪要碰到哪裡：盾擋對了就碰在盾上，不然就是人身上
  const f = A.f[0], v = V.f[0], t = A.f[1].target, ok = (guardUp(A, f) || typeof Guard !== 'undefined' && Guard.Drake && Guard.Drake.soon && Guard.Drake.soon()) && f.guard === HIT_H[t] || A.t - f.parryT < 0.3 && f.parryH === HIT_H[t], x = Math.max(v.x, -1.15), hg = ok && typeof Guard !== 'undefined' && Guard.Drake && Guard.Drake.ok(t), q = (ok ? hg ? 2 : 1 : 0) + ':' + x.toFixed(1); if (d.aimed === q) return; d.aimed = q; d.ok = ok;
  if (t === 'leg') { d.wallTo = ok ? 1 : 0; d.endTo = raw(x + (ok ? 0.66 : 0.22), 0)[0]; if (!d.end || d.t < 1.36) d.end = d.endTo; return; }
  const to = t === 'head' ? [x + (ok ? 0.55 : 0.37), ok ? 1.66 : 1.78] : [x + (ok ? 0.66 : 0.44), ok ? 1.24 : 1.34]; if (hg) to.splice(0, 2, ...Guard.Drake.to(t)); d.haft = hg; const a = Moves.aim(MOVE[t], d.clock, raw(...to), false); if (!a) return; d.aim0 = d.aim || { a: 0, b: 0, c: 0 }; d.aim1 = a; d.aimT = 0; d.aim = { ...d.aim0 };
}
// 騎士出手時龍怎麼迎上來（整個姿勢往這裡靠）：砍頭＝低頭朝你撲咬；刺身＝抬頭挺胸往前壓；砍翼爪＝身體後坐、翼爪往前撐出來
const REST = Dragon.REST, HAMY = 672, MEET = { head: { ...REST, x: 108, y: 56, pit: 6, nb: 166, nm: 152, nt: 190, ha: 14 }, chest: { ...REST, x: -92, y: 12, nb: 140, nm: 90, ha: 20 }, leg: { ...REST, x: 84, y: 22, pit: 13, nb: 136, nm: 86, ha: 22, wx: 470, wz: 74, hd: 184, ae: 50, be: 8 } };
function pose(A, V, dt, rdt, hold) {
  const v = V.f[1], d = v.dv, f = A.f[1]; d.clock += dt; d.bt += dt; v.flash = Math.max(0, v.flash - rdt * 5);
  // 規則的時間 → 動作的時間
  const T = Moves.T[d.mv]; let to = d.t + d.lag;
  if (f.st === 'wind') { const n = Math.min(f.dur, T.set * (A.rage > 1 ? 0.86 : 1)), k = f.dur > n + 0.02 ? f.t < n ? f.t / n * 0.965 : 0.965 + 0.035 * (f.t - n) / (f.dur - n) : f.t / f.dur; to = T.set * k; }
  else if (f.st === 'swing') { to = T.set + (T.hit - T.set) * clamp(f.t / f.dur, 0, 1); aimAt(A, d, V); }
  else if (d.mv !== 'idle') to += dt * d.rate * (f.st === 'idle' && T.hit ? 1.3 : 1);
  const held = typeof Guard !== 'undefined' && Guard.Drake && Guard.Drake.held(); if (held) to = Math.min(to, d.lag + T.hit + 0.012 + 0.002 * held.n1);      // 嘴、爪頂在戰錘的柄上：停在碰到的那一刻，推開才往後彈
  if (f.st === 'wind' || f.st === 'swing') d.lag = 0; else if (hold) d.lag += (to - d.t - d.lag) * 0.95; else d.lag = Math.max(0, d.lag - dt * 0.8);
  d.t = Math.max(d.t, to - d.lag); if (hold && f.st !== 'wind' && f.st !== 'swing') d.t = to - d.lag;
  if (d.aim1) { d.aimT += dt; const k = f.st === 'swing' ? ss(0, 0.09, d.aimT) : 1; for (const c of ['a', 'b', 'c']) d.aim[c] = lerp(d.aim0[c], d.aim1[c], k); d.aim.bounce = d.bounce; }
  if (d.mv !== 'idle' && d.mv !== 'fall' && d.t >= T.end) { start(d, 'idle', 0.2); }
  const r = Moves.at(d.mv, d.t, d.clock, d.aim), P = r.P;
  if (d.D && d.bt < d.B) { const k = 1 - ss(0, d.B, d.bt), up = Math.sin(Math.PI * clamp(d.bt / d.B, 0, 1)); for (const c of CH) P[c] += d.D[c] * k; for (const [x, y] of FEET) { const l = Math.abs(d.D[x]); if (l > 12) P[y] -= Math.min(60, 12 + l * 0.18) * up; } }      // 腳和翼腕要換地方就抬起來走
  d.P1 = { ...P };      // 疊反應之前的樣子：換招要從這裡過渡，不然反應會被算兩次
  const air = ss(30, 160, REST.wy - P.wy);      // 近側翼腕離地多高：離地時身體的反應小一點
  // 挨打的反應：疊在上面。正在出招時只抖一下，看得出牠沒被打斷
  if (d.react && !held) { const R = d.react; R.t += dt; if (R.t > Moves.T[R.n].end) d.react = null; else { const D = Moves.delta(R.n, R.t), w = R.w * (1 - 0.75 * d.daze) * (1 - 0.7 * (1 - ss(0.05, 0.25, R.t)) * (R.n === 'reel' ? 0 : 1)); for (const c of CH) if (R.leg || !ARMC.includes(c)) P[c] += D[c] * (R.leg && ARMC.includes(c) ? 1 - air : w); P.eye = clamp(P.eye, 0, 1); P.jaw = Math.max(1, P.jaw); } }
  // 露出空檔：頭垂下來晃
  const open = f.st === 'parried', left = f.dur - f.t; d.daze = lerp(d.daze, open && !held && left > 0.22 ? d.big ? 1 : 0.45 : 0, 1 - Math.exp(-dt * (open ? 7 : 9)));
  const fl = d.low = d.mv === 'fire' ? 1 - ss(20, 80, P.y) : 1; if (d.daze > 0.01) {      // 往「頭垂在胸前」的樣子靠過去（不是一直加，不然趴著噴火時脖子會折過頭）
    const k = d.daze * fl, q = Math.sin(d.clock * 5.2); P.x = lerp(P.x, 112, k); P.y += 26 * k; P.pit -= 5 * k; for (const [c, to] of [['nb', 162 + 2 * q], ['nm', 158 + 4 * q], ['nt', 216 + 6 * q], ['ha', 44 + 6 * Math.sin(d.clock * 5.2 - 0.8)]]) P[c] = lerp(P[c], to, k); P.jaw += 12 * k; P.eye *= 1 - 0.6 * k; P.be -= 8 * k; P.fb -= 12 * k; }
  // 騎士出手時，龍也迎上來。只是演出：打不打得到、傷多少都由規則決定。牠正在起手時只在被打到的那一下閃一下，起手的樣子才看得清楚
  const k0 = A.f[0], hitting = (busy(k0) || k0.st === 'beat') && f.st !== 'down' && !(f.st === 'swing' && f.target !== 'leg'), goal0 = !hitting ? 0 : k0.st === 'swing' ? 1 : f.st === 'wind' || f.st === 'swing' ? 0 : k0.st === 'beat' ? 0.5 : k0.st === 'charge' ? 0.4 : k0.st === 'rec' ? 0 : 0.6 * ss(0.3, 1, k0.t / k0.dur), fwd = f.st === 'down' || f.st === 'swing' && !hitting || k0.st === 'wind' || k0.st === 'charge' ? 0 : Math.max(ss(0, 0.12, -V.f[0].back), d.mv === 'fire' && k0.st === 'rec' ? 1 - ss(0.75, 1, k0.t / k0.dur) : 0), goal = Math.max(goal0, k0.st === 'swing' && !hitting ? 0 : fwd); if (hitting && d.dipT !== k0.target && d.dip < 0.4) d.dipT = k0.target; if (goal === 1 && k0.st === 'swing') d.dip = Math.max(d.dip, ss(0.05, 0.72, k0.t / k0.dur)); d.dip += (goal - d.dip) * (1 - Math.exp(-dt * (goal > d.dip ? goal === 1 ? 20 : 14 : hold ? 0.5 : f.st === 'wind' ? 8 : 5)));
  // 翼腕：舉在空中就跟著身體走，踩著地就留在原地
  d.armK = lerp(d.armK, d.mv === 'claw' && f.st !== 'wind' && f.st !== 'swing' ? 1 : 0, 1 - Math.exp(-dt * 10));
  if (d.dip > 0.004 && d.mv !== 'fall') { const D = MEET[d.dipT], k = d.dip, wy = P.wy, ak = d.dipT === 'leg' ? k : k * d.armK, x0 = P.x; for (const c of CH) if (c !== 'eye' && c !== 'jaw') P[c] = lerp(P[c], c === 'wy' && d.dipT === 'leg' && k0.weapon === 'hammer' ? HAMY : D[c], ARMC.includes(c) ? ak : k); if (d.mv === 'claw' && d.dipT !== 'leg') P.wx += (P.x - x0) * (1 - d.armK) * ss(20, 120, REST.wy - wy); if (d.dipT === 'leg' && wy > REST.wy - 20) P.wy -= 60 * Math.sin(Math.PI * Math.pow(k, 1.3)); }
  if (d.mv === 'claw' && f.st === 'wind' && d.dipT === 'head' && k0.weapon === 'sword') P.ha += 10 * d.dip;      // 正要揮爪時被砍頭：鼻尖收下去、頭頂迎向劍，不會頂到他的手
  if (k0.weapon === 'hammer' && d.dipT === 'chest' && d.mv !== 'fall') { P.wx += 18 * d.dip; P.fx += 18 * d.dip; }      // 被錘尾頂胸口：前爪收後一點，不會頂著他的腳尖讓他搆不到
  if (A.rage > 1 && f.st !== 'down') { P.y += 3 * Math.sin(d.clock * 7); P.arch += 1.6 * Math.sin(d.clock * 7 - 0.5); P.jaw += 3 + 2 * Math.sin(d.clock * 7 - 0.6); P.ae += 3; P.be -= 3; }      // 暴怒後喘得又快又急
  d.room = lerp(d.room || 0, (d.mv === 'claw' || d.mv === 'fire' && (d.dip < 0.05 || !hitting)) && (f.st === 'swing' || f.st === 'rec' && !hitting) ? Math.min(150, Math.max(0, -V.f[0].back) * U) : 0, 1 - Math.exp(-dt * 24)); P.x += d.room;      // 騎士站得太前面時，揮的時候身體往後讓，只有爪過去
  d.neck = lerp(d.neck || 0, d.mv === 'claw' && f.st === 'swing' && k0.target === 'head' && k0.st === 'swing' ? 1 : hold ? d.neck || 0 : 0, 1 - Math.exp(-rdt * (k0.st === 'swing' ? 42 : 9))); if (d.neck > 0.01) for (const c of ['nb', 'nm', 'nt', 'ha']) P[c] = lerp(P[c], MEET.head[c], d.neck);      // 揮到一半被砍頭：脖子壓低往前，頭才在劍的高度
  // 騎士這一下要落在哪，龍被打的地方就移到那裡：差多少身體補多少（翼爪踩在地上，不補，免得滑），兵器才碰得到、也不會埋進去
  const kv = V.f[0], landing = k0.st === 'swing' || k0.st === 'rec' && k0.t < 0.07 || k0.st === 'beat' && k0.t < 0.15, fix = landing && k0.target !== 'leg' && f.st !== 'down' && !kv.push && !(f.st === 'swing' && (d.mv === 'bite' || d.mv === 'claw' && k0.target !== 'head')); if (fix && k0.st === 'swing') { d.P = P; d.S = Dragon.solve(P); const g0 = clamp(part(d, k0.target)[0] - (-ROOT_X + reach(k0) + (kv.adv || 0)), -0.25, 0.5), g = g0 * (g0 < 0 ? 0.55 : 1) * ss(0.1, 0.9, k0.t / k0.dur); d.gap = lerp(d.gap || 0, g, 1 - Math.exp(-dt * 40)); } else if (!fix) d.gap = lerp(d.gap || 0, 0, 1 - Math.exp(-dt * 7));
  if (Math.abs(d.gap) > 0.002) P.x -= d.gap * U;
  // 揮到一半、咬到一半被砍中：停格的時候爪或頭往回頓一下，不會停在騎士身上；接著照原來的時間打完
  d.jolt = lerp(d.jolt || 0, hold && f.st === 'swing' && (k0.st === 'rec' || k0.st === 'beat') ? 1 : 0, 1 - Math.exp(-rdt * (hold ? 80 : 30))); if (f.st === 'swing' && !hold) d.jolt = Math.min(d.jolt, clamp((f.dur - f.t) / 0.06, 0, 1)); if (d.jolt > 0.01) { if (d.mv === 'bite') { P.x += (k0.target === 'head' ? 60 : 130) * d.jolt; P.nb -= 10 * d.jolt; } else if (d.mv === 'claw') { const w = d.jolt * ss(1.12, 1.22, d.t); P.wx += 300 * w; P.wy -= 60 * w; P.x += 40 * w; if (k0.target === 'head') { P.x += 80 * d.jolt; P.nb -= 7 * d.jolt; } } }
  const grab = held && T.hit ? 1 : f.st === 'swing' && d.haft ? ss(f.dur - 0.05, f.dur, f.t) : 0; const g0 = { x: P.x, y: P.y, wx: P.wx, wy: P.wy }; if (grab) { const bite = d.mv === 'bite', q = raw(...Guard.Drake.now(bite ? 'head' : 'chest')); for (let k = 0; k < 3; k++) { const S1 = Dragon.solve(P), p = bite ? S1.bite : S1.claw, ex = clamp(q[0] - p[0], -70, 70) * grab, ey = clamp(q[1] - p[1], -50, 50) * grab; if (bite) { P.x += ex; P.y += ey * 0.6; } else { P.wx += ex; P.wy += ey; } if (grab < 1) break; } d.gof = { x: P.x - g0.x, y: P.y - g0.y, wx: P.wx - g0.wx, wy: P.wy - g0.wy }; d.goT = 0; } else if (d.gof) { d.goT += dt; const k = 1 - ss(0, 0.15, d.goT); if (k <= 0 || f.st === 'wind' || f.st === 'down') d.gof = null; else for (const c in d.gof) P[c] += d.gof[c] * k; }      // 柄被壓回來、再推出去，嘴和爪都跟著柄
  d.held = !!held; d.P = P; d.r = r; d.S = Dragon.solve(P); if (d.mv !== 'fall' || d.t < 0.6) for (let k = 0; k < 30 && d.S.miss > 0.5; k++) { P[d.S.missN === 'hn' || d.S.missN === 'hf' ? 'y' : 'x'] += d.S.missD * Math.min(12, d.S.miss * 0.7 + 0.5); d.S = Dragon.solve(P); }      // 踩著的腳或翼腕構不到了：身體移過去一點，腳留在原地
  Room.step(A, V.f[0], d, pt0, dt);      // 太靠近騎士就讓開（room.js）
  if (held || d.gof) { d.trail.splice(0, 4); d.noTr = f.atkId; } else if (d.noTr !== f.atkId && d.mv === 'claw' && d.t > 1.04 && d.t < 1.5) { d.trail.push([...d.S.claw, d.t, P.wz]); if (d.trail.length > 14) d.trail.shift(); } else if (d.trail.length) d.trail.shift();
  d.wall = lerp(d.wall, d.wallTo || 0, 1 - Math.exp(-dt * 14)); v.p = 'beast'; v.x = v.tx = w2([720 + P.x, 0])[0]; v.fb = { x: w2(d.S.hn.e)[0], y: 0 }; v.ff = { x: w2(d.S.n.e)[0], y: 0 }; v.lag = d.lag;
}
const part = (d, k) => k === 'head' ? w2(d.S.HF(-190, -18)) : k === 'leg' ? w2((q => [q[0], q[1] - 30])((d.P.wy < 640 ? d.S.handF : d.S.hand)(24, -20))) : w2(Dragon.pr(d.S.at(1.0, 0.72)));
const contact = (d, t) => t === 'head' ? w2(d.S.bite) : t === 'chest' ? w2(d.S.claw) : [w2([d.end, 0])[0] + 0.05, 0.34];

// ---------- 騎士：往前搆得到、三種傷各演各的 ----------
const update0 = Foot.update, draw0 = Foot.draw, touch0 = Foot.touch, pt0 = Foot.pt, trail0 = Foot.trail, after0 = Chop.after, REACH = { sword: { head: 1.55, chest: 1.34, leg: 1.24 }, hammer: { head: 1.32, chest: 1.32, leg: 0.97 } };
const LIGHT = { head: 0.04, chest: 0.06, leg: 0.05 }, reach = f => REACH[f.weapon][f.target] + (f.weapon === 'hammer' ? f.armor === 'light' ? LIGHT[f.target] : f.target === 'leg' ? 0.02 : 0 : 0);      // 輕甲拿戰錘的人像身體比較靠前，站遠幾公分
const busy = f => attacking(f) || f.st === 'rec';
const MET = {}, meet = (t, w) => MET[t + w] = MET[t + w] || part({ S: Dragon.solve({ ...MEET[t], ...t === 'leg' && w === 'hammer' ? { wy: HAMY } : {} }), P: { wy: 800 } }, t);      // 龍迎上來之後，要打的地方會在哪裡
function lunge(A, V, dt) {      // 龍退開或把頭縮起來時，出手要多踏一步；打完一小步一小步走回來（退回來的部分用擂台原本的踏步）
  const f = A.f[0], v = V.f[0], d = V.f[1].dv; if (v.push) { v.adv = 0; if (v.back < 0) v.back = 0; return; }
  const D = A.f[1], hot = D.st === 'swing' || D.st === 'wind' && D.t > D.dur * 0.45;      // 牠快打過來了：蓄力時先不往前站
  if (busy(f) && !((f.st === 'rec' || f.st === 'beat') && f.t > (f.st === 'beat' ? 0.15 : 0.07))) { const met = (D.st !== 'swing' || d.mv === 'fire') && D.st !== 'down' && f.st !== 'wind' && f.st !== 'charge', p = met ? meet(f.target, f.weapon) : part(d, f.target), need = clamp(p[0] - (-ROOT_X + reach(f)), 0, D.st === 'swing' && d.mv !== 'fire' ? d.mv === 'claw' && f.target === 'leg' ? 1.05 : 0.55 : 1.7); v.adv = need; const near = d.low < 1 ? 0 : hot || D.st === 'wind' || d.daze > 0.1 ? 0.1 : 0.5, goal = f.st === 'swing' || f.st === 'beat' || f.st === 'rec' ? need : f.st === 'wind' ? need * near * ss(0.15, 1, f.t / f.dur) : need * near, k = 1 - Math.exp(-dt * (f.st === 'swing' ? 34 : 12)); if (v.back > 0.02) v.back = Math.max(0, v.back - dt * 3); else v.back = lerp(Math.min(0, v.back), -goal, k); v.advT = A.t; }
  else if (v.back < 0) v.back = Math.min(0, v.back + dt * (hot ? 5.5 : 3.8));
}
// foot.js 算「這一劍要踏多近」時，對手要有人的關節表：給它一個替身，頭與身體就在龍現在的位置
const Z0 = () => ({ hx: 0, hy: 0, ex: 0, ey: 0, k: 0, rot: 0 }), stand = (v, t) => { const h = part(v.dv, 'head'), c = part(v.dv, t === 'leg' ? 'leg' : 'chest'), x = c[0] + 0.5; return { i: 1, p: 'beast', dv: v.dv, weapon: 'hammer', x, d: 1, back: 0, D: Z0(), E: Z0(), L: { ax: 0, ay: 0, bx: 0, by: 0, turn: 0 }, arm: 0, bend: 0, fb: { x: x - 0.3 }, ff: { x: x + 0.3 }, q: { bf: -0.3, ff: 0.3, hip: [c[0] - x, 0.01], head: [h[0] - x, h[1]], chest: [c[0] - x, c[1]], tip: [0, 1], grip: [0, 1] } }; };
Foot.update = (A, V, i, dt, rdt = dt, hold = false) => {
  if (!A.beast) { update0(A, V, i, dt, rdt, hold); return; }
  if (i) { pose(A, V, dt, rdt, hold); return; }
  Room.undo(V.f[0]); lunge(A, V, dt); const w = V.f[1]; V.f[1] = stand(w, A.f[0].target); try { update0(A, V, 0, dt, rdt, hold); } finally { V.f[1] = w; } const v = V.f[0]; if (v.shook > 0) { v.shook -= rdt; const d = DV(); if (d.mv === 'bite') { v.x += 0.030 * Math.sin((0.5 - v.shook) * 42) * clamp(v.shook * 4, 0, 1); } }
};
// 掃中：上身往後掀、劍甩到腰前低處（不會戳到龍的鼻子）；重抓會單膝跌一下。咬中：頭往後仰。燒腿：撐著劍彎下腰（zones.js 原本就有）
const seq = (L, t) => { for (const [n, e] of L) if (t < e) return n; return L[L.length - 1][0]; };
Chop.after = (s, v, f, el) => {
  after0(s, v, f, el); if (!on() || v.i || f.weapon !== 'sword' || f.st !== 'stun' || v.hurt !== 'chest' && v.hurt !== 'claw' || !DV()) return; const T = Foot.table(Foot.skin(0, 'sword')), D = f.dur;
  if (!T['+f0'] || !T['+fa']) return; s.p = seq(v.hurtHv ? [['+ha', 0.035], ['+f0', 0.10], ['+fa', 0.58 * D], ['+f0', 0.74 * D], ['+ha', 0.88 * D], ['mid', 9]] : [['+ha', 0.04], ['+f0', 0.66 * D], ['+ha', 0.84 * D], ['mid', 9]], el); s.hx = s.hy = s.ey = s.k = s.bend = s.arm = 0; s.rot = 0; s.ex = 0; s.to = null;
};
Foot.pt = (v, n) => v.dv ? part(v.dv, n === 'leg' ? 'leg' : n === 'head' ? 'head' : 'chest') : pt0(v, n);
Foot.touch = (A, V, i, g, t) => {
  if (!A.beast) return touch0(A, V, i, g, t); if (i) { const [x, y] = contact(V.f[1].dv, t); return { x, y }; }
  const v = V.f[0], a = pt0(v, 'tip'), b = pt0(v, 'grip'), p = part(V.f[1].dv, t), l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, k = v.weapon === 'hammer' ? 1 : clamp(((p[0] - b[0]) * (a[0] - b[0]) + (p[1] - b[1]) * (a[1] - b[1])) / l / l, 0.55, 1); return { x: b[0] + (a[0] - b[0]) * k, y: b[1] + (a[1] - b[1]) * k };
};
Foot.trail = (x, v, ...a) => { if (!v.dv) trail0(x, v, ...a); };
Foot.draw = (x, A, v, toXY) => { if (!v.dv) draw0(x, A, v, toXY); };
const bare0 = ZN.bare; ZN.bare = (A, d) => d.beast ? false : bare0(A, d);

// ---------- 開打 ----------
const bout0 = newBout, needs0 = Foot.needs; Foot.needs = () => HOST && !HOST.on ? needs0() : [Foot.skin(0, arWeapon())]; let back = null, backP = null;
const loadBack = () => back ? Promise.resolve() : backP || (backP = new Promise((ok, no) => { const i = new Image(); i.onload = () => { back = i; backP = null; ok(); }; i.onerror = () => { backP = null; no(new Error('gorge')); }; i.src = 'assets/beast/gorge.webp?v=' + BUILD; }));
function openBout(level) {
  Moves.init(); G.opp = OPP; G.oppArmor = 'heavy'; G.A = makeBeast(G.playerArmor, arWeapon(), G.mod, G.ar.ease); if (level) G.A.level = level;
  G.V = { evN: 0, beatN: -1, pads: {}, f: [0, 1].map(Foot.make), slow: 0, tip: '', tipT: -9, key: null, embers: [] }; G.V.f[1].dv = fresh(); Hide.warm(Math.min(W * DPR, 2600), Math.min(H * DPR, 1500)); if (G.A.f[0].weapon !== 'sword') Foot.Mesh.warm([Foot.skin(0, 'hammer')]);
  G.particles = []; G.floats = []; G.shake = G.flash = 0; G.hitStop = 0; G.cam.x = 0; G.state = 'arena'; G.stateT = G.rt; G.t = 0; panel(false); setHerald(`${LEVEL()}・${NAME}守在峽谷口，盯著你。`); pose(G.A, G.V, 0, 0, false); arenaCamera(1);
}
function again() { if (!on() || G.A.phase !== 'over') return; SFX.click(); if (HOST) HOST.done(); else newBout(); }
function need() { return [[() => Foot.ready() || Foot.needs().every(k => Foot.IMG[k]), () => Foot.load(Foot.needs())], [() => Hide.ready, () => Hide.load()], [() => back, loadBack]].filter(q => !q[0]()); }
if (!HOST) {
newBout = () => openBout();
goFight = () => {
  G.playerArmor = fightArmor(); G.mode = 'arena'; G.inCup = false; G.mod = MOD0; const left = need();
  if (left.length) {
    const q = G.loadArt = { n: 3 - left.length, of: 3, t: G.rt, fail: false, opp: 'green' }; G.state = 'loading'; G.stateT = G.rt; const live = () => G.state === 'loading' && G.loadArt === q;
    Promise.all(left.map(e => e[1]().then(() => { q.n++; }))).then(() => { if (live()) goFight(); }, () => { if (live()) q.fail = true; }); return;
  }
  if (seen) { newBout(); return; } G.coach = { keys: ['beast'], pages: COACH.beast.map(q => ({ ...q })), i: 0, start: newBout }; G.state = 'coach'; G.stateT = G.rt;
};
loadArena = () => goFight(); warmArena = () => { Foot.load(Foot.needs()).catch(() => {}); Hide.load().then(() => Hide.warm()).catch(() => {}); loadBack().catch(() => {}); };
markSeen = () => { seen = true; keep(); };
}
const replay0 = replayCoach; replayCoach = () => { if (HOST && !HOST.on) { replay0(); return; } const from = G.rulesFrom; G.coach = { keys: ['beast'], pages: COACH.beast, i: 0, replay: true, start() { G.state = from; G.stateT = G.rt; } }; G.state = 'coach'; G.stateT = G.rt; }; DO.coach = replayCoach;
const foul0 = doFoul; doFoul = () => { if (HOST && !HOST.on) foul0(); };
if (!HOST) { payout = () => {}; cupRecord = () => {}; saveAr = keep; } if (!HOST) DO.mode = () => { if (G.tab !== 'mode') { SFX.click(); G.tab = 'mode'; G.info = 'mode'; } }; const action0 = onAction; onAction = () => { if (G.state === 'arena' && on()) { if (G.A.phase === 'over' && G.A.t - G.A.phT > 2.6) again(); return; } action0(); }; const pad0 = padDown; padDown = (id, x, y) => { if (on() && G.A.phase === 'over') { initAudio(); return; } pad0(id, x, y); };

// ---------- 事件：聲音、停頓、震動 ----------
const event0 = arenaEvent, relabel = (i, s, col) => { const f = G.floats.filter(q => q.i === i).pop(); if (f && f.t < 0.02) { f.txt = s; if (col) f.col = col; } }, HITN = { head: ['咬中！', '狠狠咬住！'], chest: ['翼爪掃中！', '重重掃中！'], leg: ['燒到腿了！', '烈焰！'] }, HELP = { head: '看到牠縮脖子、張大嘴：舉高盾', chest: '看到牠把翅膀往後拉開：舉中盾', leg: '看到牠趴低、頭貼地：舉低盾' };
arenaEvent = e => {
  const A = G.A; if (!A.beast) { event0(e); return; } const V = G.V, me = e.i === 0, d = DV(), D = A.f[1], v = V.f[0];
  switch (e.k) {
    case 'intro': return;
    case 'fight': SFX.horn(); S.growl(); setHerald('打到牠倒下為止！'); tipMsg('縮脖子張嘴＝咬頭、翅膀往後拉開＝揮翼爪、趴下來＝噴火燒腿'); return;
    case 'wind': if (me) { event0(e); return; } start(d, MOVE[e.target], e.link ? 0.2 : 0.26); d.big = e.heavy; d.link = !!e.link; d.rate = 1; d.wallTo = 0; d.end = 0; d.fired = false; SFX.tell(e.target === 'head', e.target); if (e.heavy) { S.growl(); buzz(20); if (!V.sawBig) { V.sawBig = true; tipMsg('全身發紅＝重招！舉對盾擋下來，牠會露出一大段空檔'); } } else if (A.f[0].st === 'beat' && !V.sawBeat) { V.sawBeat = true; tipMsg('牠要出招了：接拍途中按盾，就能收錘回來擋'); } else if (e.link && !V.sawLink) { V.sawLink = true; tipMsg('暴怒後咬完會馬上接第二招，盾先別放'); } return;
    case 'swing': if (me) { event0(e); return; } SFX.whoosh(); if (e.target === 'head') S.growl(); return;
    case 'tuck': tipMsg(`老打同一處，牠把${e.target === 'head' ? '頭' : e.target === 'leg' ? '翼爪' : '身體'}縮起來了，換個地方打！`); return;
    case 'read': tipMsg(`你一直舉同一面盾，牠改打別的地方了，看清楚再舉`); return;
    case 'lame': d.big = true; relabel(0, '牠站不穩了！', '#ffe28a'); tipMsg('翼爪斷了：揮過來一被擋下，牠就露出空檔，快打！'); return;
    case 'rage': setHerald(`${NAME}暴怒了！`); tipMsg(D.wear.head >= 1 ? '牠要暴怒了：之後出招更快；角斷了，咬完不會再連一招' : '牠要暴怒了：之後出招更快，咬完還會連一招'); start(d, 'roar', 0.3); d.rate = 1; V.roarT = 0.80; SFX.brace(); buzz([60, 40, 60]); return;
    case 'raged': tipMsg('趁牠出招前先想好舉哪面盾'); return;
    case 'end': over(e.fallen); return;
    case 'dodge': event0(e); d.rate = 1.1; return;
    case 'hit': if (!me) { struck(e); return; } bitten(e); return;
    case 'block': case 'parry': case 'break': {
      snap(A, V); d.bounce = e.target !== 'leg'; if (d.bounce && (e.heavy || D.st === 'parried')) d.react = { n: 'reel', t: 0, w: e.heavy ? 1 : 0.6 }; if (d.aim) { d.aim.bounce = d.bounce; d.aim.flung = e.k === 'parry' && e.target === 'chest'; } d.rate = D.st === 'parried' ? 1 : rate(D); d.big = !!e.heavy; event0(e);
      if (e.k === 'parry') tipMsg(e.heavy ? '擋掉重招！牠頭垂下來了，用力打！' : '格擋成功！趁牠縮回去，補一下！'); else if (e.k === 'block' && e.heavy) { relabel(0, '擋下重招！', '#ffe28a'); tipMsg('擋住重招，牠露出空檔了，快打！'); SFX.cheer(0.3); }
      if (e.target === 'leg') { v.push = Math.max(v.push, 0.04); G.shake = Math.min(G.shake, 3); } return; }
    default: event0(e);
  }
};
const rate = D => { const T = Moves.T[DV().mv]; return T.hit ? clamp((T.end - T.hit) / Math.max(0.4, D.dur), 0.95, DV().mv === 'claw' ? 1.35 : 1.7) : 1; };
function snap(A, V) { const d = V.f[1].dv, T = Moves.T[d.mv]; if (!T.hit) return; d.t = T.hit; d.lag = 0; if (d.aim1) for (const c of ['a', 'b', 'c']) d.aim[c] = d.aim1[c]; d.S = Dragon.solve(d.P = Moves.at(d.mv, d.t, d.clock, d.aim).P); }
function bitten(e) {      // 騎士挨打
  const A = G.A, V = G.V, d = DV(), v = V.f[0], big = e.heavy, ko = A.fallen === 0, t = e.target, calm = calmA(); snap(A, V); d.rate = rate(A.f[1]); d.big = false; const p = Foot.touch(A, V, 1, false, t);
  const g = impact(0, ko ? 'ko' : big ? 'smash' : t === 'chest' ? 'heavy' : 'counter', { head: t === 'head', push: ko ? 0.3 : t === 'head' ? big ? 0.30 : 0.18 : t === 'chest' ? big ? 0.62 : 0.46 : big ? 0.26 : 0.14 });
  v.hurt = t; v.hurtHv = big; v.lean = big ? 1.7 : 1.1; v.flash = calm ? 0 : big ? 0.8 : 0.5; G.hitStop = big ? 0.12 : 0.07; if (!calm) G.flash = Math.max(G.flash, big ? 0.14 : 0.07); buzz(big ? [80, 30, 60] : 50);
  if (t === 'head') { S.bite(); v.shook = 0.5; sparks(p, g.sp, -1, 0.5); } else if (t === 'chest') { S.claw(); sparks(p, g.sp, -1, 0.35, 1.15); plates(p, big ? 7 : 3, -1, 0.4); V.slash = { t: G.rt, x: v.x + 0.02, y: 1.30, big }; } else { V.burnT = G.rt; V.burnBig = big && !e.weak; }
  if (!ko) SFX.thud(); floatAt(0, t, e.weak ? '小火燙了一下' : e.bare ? '露出的頭被咬！' : HITN[t][big ? 1 : 0], '#ffb3a8'); if (!ko) { V.miss = V.miss || {}; if (!A.rage && (V.miss[t] = (V.miss[t] || 0) + 1) < 3) tipMsg(HELP[t]); }
}
function struck(e) {      // 龍挨打
  const A = G.A, V = G.V, d = DV(), D = A.f[1], t = e.target, busy = D.st === 'wind' || D.st === 'swing', ko = A.fallen === 1; event0({ ...e, broke: false }); relabel(1, e.broke ? { head: '角斷了！', chest: '鱗片掉了！', leg: '翼爪斷了！' }[t] : e.tuck ? '縮起來了' : e.counter ? '反擊！' : e.n === 3 ? '收尾重錘！' : e.heavy ? '重擊！' : { head: '砍中頭', chest: D.wear.chest >= 1 ? '刺進肉裡！' : '鱗片擋掉一些', leg: '砍中翼爪' }[t], '#ffe28a');
  if (V.hold > 0.16 && !e.heavy && !e.broke && !ko) V.hold = 0.12; const still = d.mv === 'idle' || d.t > (Moves.T[d.mv].hit || 9) + 1.15; if (D.st !== 'roar' && !ko) d.react = { n: { head: 'hithead', chest: 'hitbody', leg: 'hitleg' }[t], t: 0, w: busy ? 0.16 : e.heavy || e.broke || e.counter ? 1 : 0.7, leg: t === 'leg' && d.mv === 'idle' && !busy }; if (!busy && still || e.heavy || e.broke) S.hurt();
  if (e.broke) {
    const p = Foot.touch(A, V, 0, false, t), [x, y] = part(d, t); SFX.crack(); S.roar(0.45); V.hold = Math.max(V.hold, 0.2); if (!calmA()) { G.shake = Math.max(G.shake, 11); G.flash = Math.max(G.flash, 0.12); } buzz([50, 30, 80]);
    for (let i = 0; i < 22; i++) G.particles.push({ k: 'shard', c: t === 'chest' ? i % 2 : 2, x: x + rand(-0.2, 0.2), y: y + rand(-0.15, 0.2), vx: rand(-3.2, 2.2), vy: rand(1.2, 4.6), life: rand(0.8, 1.3), t: 0, a: rand(0, 6), va: rand(-13, 13), size: rand(0.045, 0.10) }); sparks(p, 18, 1, 0.7, 1.2);
    setHerald({ head: `${NAME}的角斷了！`, chest: '胸口的鱗片掉了！', leg: `${NAME}的翼爪斷了！` }[t]); tipMsg({ head: '角斷了：火變小，暴怒後咬完也不會再連一招', chest: '鱗片掉了：刺身會更痛，趁現在！', leg: '翼爪斷了：揮得變慢，擋下來牠還會站不穩' }[t]);
  }
}
function over(fallen) {
  const A = G.A, V = G.V, d = DV(); if (HOST) HOST.end(A); V.tipT = -9; V.slow = 0.4; for (const id in V.pads) delete V.pads[id];
  if (fallen) { start(d, 'fall', 0.3); d.rate = 1; S.roar(1.1); SFX.cheer(0.8); V.f[0].sway = -0.38; V.f[0].swayT = 1e9; setHerald(`${NAME}倒下了！`); V.landT = 1.20; } else { V.thud = true; V.gloat = 1.35; setHerald('你倒下了……'); }
  setTimeout(() => { if (G.A !== A || G.state !== 'arena') return; if (fallen) { SFX.horn(); SFX.cheer(1.2); } else SFX.drum(); }, 1700);
}
const arena0 = updateArena; updateArena = rdt => {
  const A = G.A; if (!A.beast) { arena0(rdt); return; } arena0(rdt); if (G.A !== A) return; const V = G.V, d = DV(), D = A.f[1], el = A.t - A.phT;
  if (V.roarT > 0 && (V.roarT -= rdt * G.ts) <= 0) { S.roar(1.15); if (!calmA()) { G.shake = 13; V.punch = 1.4; } dustAt(w2(d.S.n.e)[0], 10, -1); V.wave = G.rt; }
  if (V.landT && d.t > V.landT) { V.landT = 0; SFX.fall(); SFX.thud(); if (!calmA()) G.shake = 15; for (const x of [1.0, 1.9, 2.9]) dustAt(x, 12, x < 1.5 ? -1 : 1); }
  if (V.gloat && el > V.gloat && d.mv === 'idle') { V.gloat = 0; start(d, 'roar', 0.3); V.roarT = 0.80; }
  if (D.st === 'swing' && D.target === 'leg' && !d.fired && d.t > 1.38) { d.fired = true; S.fire(); }
  // 火星：重招起手與暴怒後從嘴邊冒出來
  const hot = D.st === 'wind' && D.b.heavy || D.st === 'roar' || A.rage > 1 && D.st !== 'down'; if (hot && !calmA() && (V.emT = (V.emT || 0) - rdt) < 0) { V.emT = D.b.heavy || D.st === 'roar' ? 0.03 : 0.12; const [x, y] = w2(d.S.HF(-240 + Math.random() * 120, 20)); G.particles.push({ k: 'spark', c: Math.random() * 2 | 0, x, y, vx: rand(-0.5, 0.5), vy: rand(1.2, 2.6), life: rand(0.35, 0.7), t: 0, size: rand(0.5, 1) }); }
};

// ---------- 鏡頭：騎士的兵器與龍的頭都要在畫面裡，尾巴可以出去 ----------
const cam0 = arenaCamera, rest0 = camRest, RIGHT = 3.62;
// 橫的畫面：打完以後戰果框放左邊，鏡頭往左讓，騎士和龍都站到右邊去，誰倒下都看得到
const side = () => { const b = bh.children[0].getBoundingClientRect(), o = $('app').getBoundingClientRect(); return { x: 10 + SA.l, y: Math.max((b.bottom || 80) - o.top, LY.hud.h) + 8, w: clamp(W * 0.27, 218, 340) }; };
const left = () => { const A = G.A, v = G.V.f[0], f = A.f[0]; if (f.st === 'down') return (portrait ? -2.2 : -2.05) - (v.yld || 0); return -ROOT_X + Math.min(0, v.sway) - Math.max(0, v.back + (v.yld || 0)) - (portrait ? v.weapon === 'hammer' ? 1.22 : 1.35 : 0.8); };
camRest = () => { if (!on()) return rest0(); const Q = LY.scene, w = portrait ? Q.w : Q.w - 2 * (LY.padG.x + LY.padG.w) - 16, L = portrait ? G.A.f[0].weapon === 'hammer' ? 2.12 : 2.14 : 1.5; return Math.min(w / (RIGHT + L), (Q.h - (portrait ? 40 : 26)) / (portrait ? 2.95 : 3.16)); };
arenaCamera = (k, rdt = 0) => {
  if (!on()) { cam0(k, rdt); return; } const V = G.V, s0 = camRest(), w = portrait ? LY.scene.w : LY.scene.w - 2 * (LY.padG.x + LY.padG.w) - 16, L = left(), R = Math.max(RIGHT, L + w / s0), s1 = Math.max(s0 * 0.86, w / (Math.max(R - L, w / s0))), over = !portrait && G.A.phase === 'over' && G.A.t - G.A.phT > 1.2, q = over ? side() : null, Lo = over ? G.A.fallen ? -1.75 : -2.15 : 0, s = over ? clamp((W - 10 - q.x - q.w) / (3.5 - Lo), s0 * 0.86, s0) : s1, x = over ? Lo + (W / 2 - q.x - q.w - 6) / s : L + w / s / 2, c = V.cam = V.cam || { s, x, vs: 0, vx: 0, k: '' }, key = [W, H, portrait].join(), snapc = k >= 1 || c.k !== key; c.k = key;
  if (snapc) { c.s = s; c.x = x; c.vs = c.vx = 0; } else if (rdt > 0) for (const [q, o, to] of [['s', 'vs', s], ['x', 'vx', x]]) { const u = c[q] - to, j = c[o] + 6 * u, e = Math.exp(-6 * rdt); c[q] = to + (u + j * rdt) * e; c[o] = (c[o] - 6 * j * rdt) * e; }
  G.cam.s = c.s; G.cam.x = c.x; V.pz = snapc ? 0 : lerp(V.pz || 0, V.punch || 0, 1 - Math.exp(-rdt * 22)); V.zoom = 1 + V.pz * 0.014;
};
const layA = arenaLayout; arenaLayout = () => { layA(); if (!HOST || HOST.on) LY.foulBtn = { ...LY.foulBtn, w: LY.padA.w, x: LY.padA.x }; };

// ---------- 畫 ----------
// 騎士每疊動作圖 30～40 MB，第一次貼上畫面要送進顯示卡，會停 0.16 秒左右（以前第一次被翼爪掃中就卡在這裡）。趁沒人出手時先貼一點，馬上被背景蓋掉
const sent = new WeakSet(); let sentT = 0, meshT = null;
function send() { const A = G.A, f = A.f; if (G.rt - sentT < 0.12 || A.phase === 'fight' && (f[0].st !== 'idle' || f[1].st !== 'idle')) return; const v0 = G.V.f[0]; if (f[0].weapon !== 'sword' && v0.q && v0.sheet && meshT !== v0.sheet + G.playerArmor && Foot.IMG[v0.sheet]) { meshT = v0.sheet + G.playerArmor; sentT = G.rt; Foot.Mesh.draw(ctx, v0); return; }      // 戰錘用顯示卡拉彎：先真的畫一次（馬上被背景蓋掉），第一錘才不會卡
  for (const q of [Foot.IMG[Foot.skin(0, f[0].weapon)], Chop.set, Chop.fall, Chop.slash, Chop.leg]) { const im = q && (q.im || q); if (im && im.width && !sent.has(im)) { sent.add(im); sentT = G.rt; ctx.drawImage(im, 0, 0, 1, 1, 0, 0, 1, 1); return; } } }
function court() {
  send();
  const gy = groundY(), Q = LY.scene, bot = portrait ? Q.y + Q.h : H, z = G.cam.s * (G.V.zoom || 1), r = z / camRest(), k0 = Math.max(W * 1.16 / back.width, gy / (back.height * 0.815) / 0.86, (bot - gy) / (back.height * 0.185) / 0.86), w = back.width * k0 * r, h = back.height * k0 * r, room = Math.max(0, (w - W) / 2 - 2);
  ctx.drawImage(back, W / 2 - w / 2 - clamp((G.cam.x - 0.6) * z, -room, room), gy - h * 0.815, w, h); if (G.A.rage) { ctx.fillStyle = `rgba(120,20,10,${G.A.rage > 1 ? 0.13 : 0.20})`; ctx.fillRect(0, 0, W, bot); }
}
const inBeast = fn => { const [X, Y, s] = toS(DX, 0); ctx.save(); ctx.translate(X, Y); ctx.scale(s / U, s / U); ctx.translate(-720, -858); fn(); ctx.restore(); };
function glowAt(p, r, col, a) { const g = ctx.createRadialGradient(p[0], p[1], 2, p[0], p[1], r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fill(); }
function dragon() {
  const A = G.A, d = DV(), D = A.f[1], Q = d.S, P = d.P, big = D.b.heavy && (D.st === 'wind' || D.st === 'swing');
  const up = 1 - Math.min(0.85, Math.max(0, REST.wy - P.wy) / 420), gx = (x, z) => Dragon.pr([x, 858, z]);
  inBeast(() => { ctx.fillStyle = 'rgba(20,12,8,.34)'; for (const [p, r, q] of [[gx(850 + P.x, 0), 400, 1], [gx(Q.n.e[0] - 40, 40), 96, up], [gx(Q.f.e[0] - 40, -84), 84, 1], [gx(Q.hn.ball[0] - 20, 50), 96, 1], [gx(Q.hf.ball[0] - 20, -50), 88, 1]]) { ctx.globalAlpha = q; ctx.beginPath(); ctx.ellipse(p[0], p[1], r, r * 0.09 + 6, 0, 0, 7); ctx.fill(); } });
  const [X, Y, s] = toS(DX, 0), o = { headB: D.wear.head >= 1, clawB: D.wear.leg >= 1, scar: D.wear.chest >= 1 }; if (d.trail.length > 2 && !calmA()) inBeast(() => sweepArc(d.trail)); Hide.draw(ctx, Q, X, Y, s / U, o);
  inBeast(() => {
    // 還沒壞的部位：打到一半先裂幾條，看得出快壞了
    for (const [k, p, r] of [['head', Q.HF(-38, -66), 26], ['chest', Dragon.pr(Q.at(0.98, 0.50, 40)), 44], ['leg', Q.hand(8, -4), 26]]) { const w = D.wear[k], n = w >= 1 ? 0 : Math.floor(w * 4.01); if (!n) continue; ctx.save(); ctx.translate(...p); ctx.lineCap = ctx.lineJoin = 'round'; for (const [c, lw] of [['#0b0a0c', 9], ['#ffd9a0', 3.2]]) { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); for (let j = 0; j < n + 1; j++) { const a = -2.2 + j * 1.5, l = r * (0.7 + 0.2 * n); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * l * 0.5 + 5, Math.sin(a) * l * 0.55); ctx.lineTo(Math.cos(a + 0.2) * l, Math.sin(a + 0.2) * l); } ctx.stroke(); } ctx.restore(); }
    ctx.globalCompositeOperation = 'lighter'; const eye = Q.HF(-98, -30), pul = 0.5 + 0.5 * Math.sin(G.rt * 18);
    if (A.rage && D.st !== 'down') glowAt(eye, 46, '255,70,20', 0.75); if (big) { glowAt(eye, 60, '255,120,40', 0.8); glowAt(D.target === 'chest' ? Q.claw : D.target === 'head' ? Q.bite : Q.HF(-190, 40), 105, '255,90,20', 0.45 + 0.4 * pul); glowAt(Dragon.pr(Q.at(1.5, 0.6)), 120, '255,80,20', 0.22 + 0.2 * pul); glowAt(Dragon.pr(Q.at(0.95, 0.6)), 130, '255,80,20', 0.16 + 0.16 * pul); }
    if (G.V.f[1].flash > 0.12) glowAt(G.V.hitP || eye, 120, '255,240,210', G.V.f[1].flash * 0.5);
  });
}
// 揮擊的掃弧：翼爪剛走過的路，越舊越窄越淡。方向一眼看得出來
function sweepArc(L) { const n = L.length; ctx.save(); ctx.globalCompositeOperation = 'lighter'; const e = L.map((p, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(n - 1, i + 1)], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1, w = 70 * (i / n) * Math.sin(Math.PI * Math.min(1, 0.1 + 0.88 * i / n)); return [p[0] + y / l * w * 0.3, p[1] - x / l * w * 0.3, p[0] - y / l * w, p[1] + x / l * w]; }); for (let i = 1; i < n; i++) { const u = i / n, a = e[i - 1], b = e[i]; ctx.fillStyle = `rgba(255,190,110,${0.55 * u})`; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(b[2], b[3]); ctx.lineTo(a[2], a[3]); ctx.fill(); ctx.strokeStyle = `rgba(255,246,220,${0.9 * u})`; ctx.lineWidth = 8 * u; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } ctx.restore(); }
function flames() {
  const A = G.A, d = DV(), r = d.r, Q = d.S, weak = A.f[1].wear.head >= 1, big = weak ? 0.6 : A.f[1].b.heavy && d.mv === 'fire' ? 1.7 : 1.32; if (!r || !r.glow && r.fire === null || A.f[1].st === 'down') return;
  inBeast(() => { const a = Q.HF(-214, 22), b = Q.JF(-206, 24), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; Fire.glow(ctx, m, r.glow * (weak ? 0.4 : 0.85)); if (r.fire !== null) Fire.draw(ctx, m, d.end, r.fire, d.wall > 0.5, big); });
}
// 腿上的火：燒到之後在騎士小腿上跳一下子
const hs = n => { const q = Math.sin(n * 127.1 + 31.7) * 43758.5453; return q - Math.floor(q); };
function burning() {
  const V = G.V, t = G.rt - (V.burnT || -9), L = V.burnBig ? 1.25 : 0.95; if (t > L) return; const v = V.f[0], k = (V.burnBig ? 1.25 : 1) * Math.min(1, t * 12) * ss(L, L - 0.4, t);
  for (const [c, m] of [['#1a0806', 1.22], ['#c9291a', 1], ['#f0702a', 0.76], ['#ffc23e', 0.5], ['#fff3c4', 0.26]]) { ctx.fillStyle = c; for (let i = 0; i < 9; i++) { const u = (t * (1.7 + hs(i)) + hs(i + 5)) % 1, [x, y, s] = toS(v.x + (i % 2 ? 0.26 : -0.20) + (hs(i + 9) - 0.5) * 0.26, 0.10 + 0.62 * u * (0.6 + 0.5 * hs(i + 2))), r = 0.115 * s * k * m * Math.sin(Math.PI * Math.min(1, u + 0.14)); if (r < 0.6) continue; ctx.beginPath(); ctx.moveTo(x + Math.sin(t * 20 + i) * r * 0.3, y - r * 2.3); ctx.quadraticCurveTo(x + r * 1.0, y - r * 0.2, x, y + r * 0.8); ctx.quadraticCurveTo(x - r * 1.0, y - r * 0.2, x + Math.sin(t * 20 + i) * r * 0.3, y - r * 2.3); ctx.fill(); } }
}
function slashes() { const q = G.V.slash, t = q ? (G.rt - q.t) / 0.34 : 9; if (t > 1) return; const [x, y, s] = toS(q.x, q.y), k = q.big ? 1.3 : 1; ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round'; ctx.globalAlpha = 1 - t * t; for (const [c, w] of [['#0b0a0c', 0.075], ['#e0372a', 0.045], ['#ffe9b0', 0.018]]) { ctx.strokeStyle = c; ctx.lineWidth = w * s * k * (1 - 0.6 * t); ctx.beginPath(); for (let i = -1; i < 2; i++) { ctx.moveTo((0.26 + 0.02 * i) * s * k, (-0.30 + i * 0.13) * s * k); ctx.quadraticCurveTo((0.02) * s, (-0.10 + i * 0.13) * s, -0.26 * s * k * Math.min(1, t * 5), (0.14 + i * 0.13) * s * k); } ctx.stroke(); } ctx.restore(); }
const parts0 = drawParticles; drawParticles = () => {
  if (!on()) { parts0(); return; } const all = G.particles, sh = all.filter(p => p.k === 'shard'); for (const p of sh) { const [x, y, sc] = toS(p.x, p.y), l = p.size * sc, a = 1 - p.t / p.life; ctx.save(); ctx.globalAlpha = Math.min(1, a * 3); ctx.translate(x, y); ctx.rotate(p.a); ctx.beginPath(); ctx.moveTo(-l, -l * 0.3); ctx.lineTo(0, -l * 0.8); ctx.lineTo(l, 0); ctx.lineTo(-l * 0.2, l * 0.7); ctx.closePath(); ctx.fillStyle = ['#2f8f55', '#7fc49a', '#ecd2a0'][p.c]; ctx.fill(); ctx.strokeStyle = LEADC; ctx.lineWidth = 1.6; ctx.stroke(); ctx.restore(); }
  G.particles = all.filter(p => p.k !== 'shard'); parts0(); G.particles = all;
};
const intent0 = placeIntent; placeIntent = () => {
  if (!on()) { intent0(); return; } const A = G.A, o = A.f[1], d = DV(); LY.intent = null; if (A.phase !== 'fight') return; const wave = o.st === 'roar', open = o.st === 'parried'; if (!incoming(o) && !wave && !open) return;
  const s = wave ? '暴怒！' : open ? d.big ? '空檔！快打' : '補一下！' : (o.b.heavy ? '重招 ' : '') + TAG[o.target], fs = clamp(0.21 * G.cam.s, 17, 23), Q = LY.scene; ctx.font = `700 ${fs}px ${FONT}`; const w = ctx.measureText(s).width + 22, h = fs * 1.6, key = o.st === 'swing' ? 'wind' + o.atkId : o.st + o.atkId;
  if (d.tagK !== key) { d.tagK = key; const top = Math.max((LY.topB || 0) + 6, toS(0, 3.62)[1] - h); d.tag = [clamp(toS(portrait ? o.target === 'chest' && incoming(o) ? 0.7 : 1.35 : 1.2, 0)[0], Q.x + w / 2 + 8, Q.x + Q.w - w / 2 - 8), top]; } const [x, y] = d.tag;
  LY.intent = { x: x - w / 2, y: Math.max(y, (LY.topB || 0) + 6), w, h, s, fs, bg: wave || o.b.heavy && !open ? '#962814' : open ? '#7a5a10' : { head: '#7a4d10', chest: '#173f86', leg: '#1f5a35' }[o.target], col: o.target === 'head' || open || wave ? '#ffe9a8' : '#dcebff' };
};
const all0 = drawArena; drawArena = () => {
  if (!on()) { all0(); return; } const A = G.A, V = G.V, Q = LY.scene, v = V.f[0], f = A.f[0], d = DV(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalAlpha = 1; if (!v.p) { ctx.fillStyle = LEADC; ctx.fillRect(0, 0, W, H); return; }
  ctx.save(); if (G.shake > 0.3) { const z = 1 + 2.2 * G.shake / Math.min(Q.w, Q.h), mx = Q.x + Q.w / 2, my = groundY(); ctx.translate(mx + Math.cos(G.rt * 83) * G.shake * 0.75, my + Math.sin(G.rt * 67) * G.shake * 0.4); ctx.scale(z, z); ctx.translate(-mx, -my); }
  court(); const wd = typeof Ward !== 'undefined' && Ward.back ? Ward : null, front = wd && wd.back() || ['swing', 'rec', 'wind', 'charge', 'beat'].includes(f.st) && !['swing'].includes(A.f[1].st) || f.st === 'down' && A.phase === 'over'; Foot.trail(ctx, v, toS, false); if (!front) Foot.draw(ctx, A, v, toS); dragon(); if (front) Foot.draw(ctx, A, v, toS); if (wd && wd.biting()) { const [X, Y, s] = toS(DX, 0); Hide.draw(ctx, V.f[1].dv.S, X, Y, s / U, { only: 'upper', headB: A.f[1].wear.head >= 1 }); } Foot.trail(ctx, v, toS, true); flames(); burning(); slashes();
  const wv = G.rt - (V.wave || -9); if (wv < 0.7 && !calmA()) { const [x, y, s] = toS(...w2(d.S.bite)); for (const o of [0, 0.16]) { const q = clamp((wv - o) / 0.5, 0, 1); if (!q || q >= 1) continue; ctx.globalAlpha = (1 - q) * 0.7; for (const [c, w] of [[LEADC, 9], ['#ffb04a', 4]]) { ctx.strokeStyle = c; ctx.lineWidth = w * (1 - q * 0.6); ctx.beginPath(); ctx.arc(x, y, (0.2 + 2.2 * q) * s, 0, 7); ctx.stroke(); } ctx.globalAlpha = 1; } }
  placeIntent(); drawParticles(); drawThreat(); ctx.restore(); if (G.flash > 0.02) { ctx.fillStyle = `rgba(255,250,235,${G.flash})`; ctx.fillRect(Q.x, 0, Q.w, H); }
  if (A.phase === 'intro') { const n = Math.floor((A.t - A.phT) / AR.BEAT), fs = clamp(LY.u * 0.15, 46, 88) * (Q.h < 330 ? 0.8 : 1), y = Math.max((LY.topB || 0) + 14, toS(0, 2.35)[1] - 24 - fs); if (n < 3) { const cx = portrait ? W / 2 : toS(-0.35, 0)[0]; label(ctx, '三聲鼓後開打', cx, y, 16, '#fff3d2', W - 20, 5); label(ctx, String(n + 1), cx, y + 12 + fs * 0.55, fs * (1 + G.beatFlash * 0.2), '#ffdf8a', undefined, 9); } }
  drawIntent(); drawDeck(); drawPads();
};

// ---------- 狀態列、結果、選單 ----------
const css = document.createElement('style'); css.textContent = `
#app.beast #foul,#app.beast #afit{display:none!important}#app.beast #a0,#app.beast #a1,#app.beast #amid{visibility:hidden}
#app.beast [data-do=mode][data-v=cup],#app.beast [data-do=mode][data-v=joust],#app.beast .got{display:none!important}
#bh{position:absolute;inset:0;pointer-events:none}#bh[hidden]{display:none}#bh .plate{position:absolute;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;max-width:none;min-width:0}
#bh .hp{position:relative;height:15px;margin-top:4px;border-radius:5px;background:#120d12;box-shadow:0 0 0 1px var(--rim);overflow:hidden}#bh .hp i,#bh .hp u{position:absolute;left:0;top:0;bottom:0;transform-origin:0 50%;width:100%}#bh .hp u{background:#fff1c4;opacity:.75;transition:transform .5s .25s}#bh .hp i{background:linear-gradient(#ff8a5a,#c3281c 60%,#8a1712)}#bh .me .hp i{background:linear-gradient(#ffd873,#d9982c 60%,#94601a)}#bh .hp::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 calc(10% - 2px),#0b0a0c calc(10% - 2px) 10%)}#bh .hp s{position:absolute;left:50%;top:0;bottom:0;width:3px;margin-left:-2px;background:#ffe27a;z-index:2;box-shadow:0 0 0 1px #0b0a0c}
#bh .low .hp{animation:bhb .5s infinite alternate}@keyframes bhb{to{box-shadow:0 0 0 2px #ff5a3a}}
#bh .nm{display:flex;align-items:center;gap:4px;white-space:nowrap}#bh .nm b{font-size:15px;flex:1;text-align:left}#bh .nm em{font-style:normal;padding:0 4px;border-radius:4px;background:rgba(0,0,0,.45);font-size:12px}#bh .nm em.rg{background:#b3261a;color:#fff;font-weight:700}
#bh label{display:flex;align-items:center;gap:5px;margin-top:5px;white-space:nowrap;font-size:12.5px}#bh label .cells{flex:1;height:11px;margin:0}
#bh .pt{display:flex;gap:4px;margin-top:6px}#bh .pt span{flex:1;text-align:center;white-space:nowrap;background:rgba(0,0,0,.42);border-radius:4px;font-size:12px;padding:1px 0;box-shadow:0 0 0 1px rgba(0,0,0,.6);letter-spacing:-.3px}#bh .pt .w{background:#8a5a12}#bh .pt .x{background:#a02318;font-weight:700}
#bh .d{--flat:#5a1f1c;--tile:var(--glass-red)}#bh .me{--flat:#1f4f96;--tile:var(--glass-blue)}
#bres{position:absolute;left:50%;transform:translateX(-50%);width:min(94%,440px);z-index:6;pointer-events:auto;padding:13px 14px 15px;text-align:center}#bres[hidden]{display:none}#bres h2{margin:0 0 4px;font-size:25px}#bres p{margin:4px 0;font-size:15px;line-height:1.45}#bres .tally{margin:7px 0 10px;font-size:15px}#bres .row2{display:flex;gap:9px}#bres .row2 .gb{flex:1}#bres.side{display:block;left:var(--sx);transform:none;width:var(--sw);max-height:var(--sh);overflow:auto;padding:9px 11px 11px}#bres.side[hidden]{display:none}#bres.side h2{font-size:22px;margin:0 0 2px}#bres.side p{text-wrap:balance;font-size:14px;line-height:1.35;margin:3px 0}#bres.side .tally{font-size:14px;margin:4px 0 7px}#bres.side .row2{gap:7px}#bres.side .row2 .gb{padding-left:4px;padding-right:4px;white-space:nowrap}#bres.side.low h2{font-size:19px}#bres.side.low .row2 .gb{font-size:17px}#bres.side.low p,#bres.side.low .tally{font-size:13px;line-height:1.3;margin:1px 0}#app.bend #padG,#app.bend #padA{visibility:hidden}`; document.head.appendChild(css);
if (!HOST) $('app').classList.add('beast'); const bh = document.createElement('div'); bh.id = 'bh'; bh.hidden = true; bh.innerHTML = '<div class="plate lead me"></div><div class="plate lead d"></div>'; $('app').insertBefore(bh, $('page')); const [pm, pd] = bh.children, br = document.createElement('div'); br.id = 'bres'; br.className = 'res lead'; br.hidden = true; $('app').appendChild(br);
for (const e of ['pointerdown', 'pointerup', 'click']) br.addEventListener(e, q => { q.stopPropagation(); if (e !== 'click') return; const b = q.target.closest('[data-b]'); if (!b) return; initAudio(); if (b.dataset.b === 'again') again(); else { SFX.click(); panel(false); openTitle(); G.sel = 'arena'; } });
const put = (e, h) => { if (e.h !== h) { e.h = h; e.innerHTML = h; } }, bar = (v, mark) => `<div class="hp"><u></u><i></i>${mark ? '<s></s>' : ''}</div>`, setBar = (e, v) => { const k = `scaleX(${clamp(v, 0, 1).toFixed(3)})`, i = e.querySelector('.hp i'), u = e.querySelector('.hp u'); if (i && i.k !== k) { i.k = k; i.style.transform = k; u.style.transform = k; } };
function hud() {
  const A = G.A, f = A.f[0], D = A.f[1], n = v => Math.ceil(clamp(v, 0, 1) * 10), cells = (v, c) => `<span class="cells ${c}">${Array.from({ length: 10 }, (_, i) => `<i${i < v ? ' class="f"' : ''}></i>`).join('')}</span>`, key = [W, H, portrait].join(); bh.hidden = false;
  if (bh.k !== key || !bh.w) { bh.k = key; const o = $('app').getBoundingClientRect(), a = $('a0').getBoundingClientRect(), b = $('a1').getBoundingClientRect(), m = $('amid').getBoundingClientRect(); if (a.width > 20) { bh.w = 1; const h = Math.max(a.height, 78), R = o.right - (a.left - o.left), x = portrait ? m.left + 14 : R - Math.max(a.width, 210); pm.style.cssText = `left:${a.left - o.left}px;top:${a.top - o.top}px;width:${portrait ? x - 9 - a.left : Math.max(a.width, 210)}px;height:${h}px`; pd.style.cssText = `left:${x - o.left}px;top:${b.top - o.top}px;width:${R - x}px;height:${h}px`; } }
  put(pm, `<div class="nm"><b>${PLAYER.short}</b><em>${ARMORS[f.armor].name}</em></div>${bar()}<label>體力${cells(n(f.stam), f.st === 'gasp' || f.stam <= 0.22 ? 'bad' : f.stam < AR.TIRED ? 'warn' : 'ok')}</label>`); setBar(pm, f.poise); pm.classList.toggle('low', f.poise < 0.3 && A.phase === 'fight');
  put(pd, `<div class="nm"><b>${NAME}</b>${A.rage ? '<em class="rg">暴怒</em>' : `<em>${LEVEL()}</em>`}</div>${bar(0, !A.rage)}<div class="pt">${[['head', '頭', '角斷'], ['chest', '鱗', '鱗掉'], ['leg', '翼爪', '爪斷']].map(([k, t, x]) => { const w = D.wear[k]; return `<span class="${w >= 1 ? 'x' : w > 0.5 ? 'w' : ''}">${w >= 1 ? x : t + ' ' + Math.max(10, Math.round((1 - w) * 10) * 10)}</span>`; }).join('')}</div>`); setBar(pd, D.poise);
}
function panel(show) {
  if (!show) { if (!br.hidden || br.k) $('app').classList.remove('bend'); br.hidden = true; br.k = ''; return; } const A = G.A, win = A.winner === 0, s = A.f[0].stats, D = A.f[1], bk = [['head', '角'], ['chest', '鱗片'], ['leg', '翼爪']].filter(([k]) => D.wear[k] >= 1).map(q => q[1]); if (!br.hidden && br.k === [W, H].join()) return; br.k = [W, H].join();
  if (HOST) { br.innerHTML = HOST.result(A, bk); } else {
  br.innerHTML = `<div><h2>${win ? '屠龍成功！' : '你倒下了'}</h2><p>${LEVEL()}・${win ? `用了 ${Math.round(A.secs)} 秒打倒${NAME}` : `撐了 ${Math.round(A.secs)} 秒，牠還剩 ${Math.max(1, Math.round(D.poise * 100))}% 生命`}</p><p class="tally">命中 ${s.hits}（重擊 ${s.heavy}）・擋下 ${s.block}・格擋 ${s.parry}${s.dodge ? `・閃 ${s.dodge}` : ''}<br>${bk.length ? '打壞：' + bk.join('、') : '沒打壞任何部位'}</p>${win ? A.ease ? '<p>想要牠認真打，主畫面可以換成正式。</p>' : '' : `<p>${!bk.length ? '專心打壞一個部位，牠就少一樣本事。' : s.block + s.parry < D.stats.hits ? '先看牠怎麼起手，舉對盾再還手。' : '重招舉對盾擋下，空檔裡多打幾下。'}</p>`}</div><div class="row2"><button class="gb lead grey" data-b="home">換裝備</button><button class="gb lead fire" data-b="again">再打一次</button></div>`; } br.hidden = false;
  br.classList.toggle('side', !portrait); br.classList.toggle('low', !portrait && H < 480); $('app').classList.toggle('bend', !portrait);
  if (portrait) { const h = br.offsetHeight; br.style.top = Math.max((LY.topB || 0) + 6, Math.min(LY.ctrl.y + 14, H - h - 12 - SA.b)) + 'px'; return; }
  const q = side(); br.style.setProperty('--sx', q.x + 'px'); br.style.setProperty('--sw', q.w + 'px'); br.style.setProperty('--sh', H - q.y - 8 - SA.b + 'px'); const h = br.offsetHeight; br.style.top = Math.max(q.y, Math.min(H * 0.62 - h / 2, H - h - 8 - SA.b)) + 'px';
}
const frame0 = UI.frame, TXT = [['鐵欄之戰，對', '試驗，對'], ['鐵欄之戰', '騎士對龍'], ['鐵欄', '屠龍'], ['下馬擂台：劍盾或戰錘。', '打到牠倒下就贏，生命歸零就輸。'], ['看兵器舉盾，格擋後反擊。', '看起手舉對盾，打壞牠的角、鱗片、翼爪。'], ['贏一場得 20 錢幣，見習賽 10。', '見習的龍慢一點、打得輕；正式是認真打。不給錢幣，不動存檔。'], ['前往領主中庭', '前往峽谷'], ['正在點亮擂台…', '正在往峽谷走…'], ['擂台操作', '操作'], ['劍盾或戰錘', '劍盾或戰錘']];
UI.frame = () => {
  const A = G.A, ar = G.state === 'arena' && on(), t = A && A.phT; if (ar && A.phase === 'over') A.phT = 1e9; try { frame0(); } finally { if (ar) A.phT = t; }      // 擂台自己的結果頁不要出現
  if (ar) { hud(); if (A.phase === 'over' && A.t - A.phT > 2.6) panel(true); return; } if (!bh.hidden) bh.hidden = true; if (!br.hidden) panel(false);
  if (HOST && !HOST.on) return; const pg = $('page'), c = pg.firstElementChild; if (c && !c.beastTxt) { c.beastTxt = 1; const w = document.createTreeWalker(pg, NodeFilter.SHOW_TEXT); while (w.nextNode()) { let s = w.currentNode.nodeValue; for (const [a, b] of TXT) s = s.split(a).join(b); if (s.trim() === '鐵喉') s = NAME; if (s !== w.currentNode.nodeValue) w.currentNode.nodeValue = s; } }
};
const refresh0 = UI.refresh; UI.refresh = () => { refresh0(); bh.k = ''; };
const zp = ZN.pads; ZN.pads = (set, ...a) => HOST && !HOST.on ? zp(set, ...a) : zp((id, h) => set(id, h.replace('輕・讓他變慢', '打壞翼爪就慢').replace(/([砍錘])腿/, '$1翼爪').replace('<b>腿<', '<b>翼爪<').replace('慢・重', '打壞角火就小').replace('穩・收招快', G.A.f[1].wear.chest >= 1 ? '鱗掉了，更痛' : '鱗片會擋')), ...a);

// ---------- 教學與規則 ----------
COACH.beast = [
  { t: '看牠怎麼起手，舉哪一格盾', d: '縮脖子、張大嘴＝咬頭，舉高盾。翅膀往外後方拉開＝揮翼爪，舉中盾。趴下來、頭貼地＝噴火燒腿，舉低盾。', k: '按住 W 護頭、S 護身、X 護腿', f: 'b-tell' },
  { t: '打不斷、推不倒，等牠露出空檔', d: '全身發紅是重招，舉對盾擋下，牠會垂下頭一大段時間。通常只來得及打壞一兩處：角斷了火變小、鱗掉了刺身更痛、翼爪斷了揮得慢。剩一半生命會暴怒。', k: 'K 打頭、J 打身、L 打腿；按住＝重擊', f: 'b-open' },
];
const RULES0 = ARENA_RULES.slice(), RULES1 = ['勝｜把龍打到倒下就贏，你的生命歸零就輸。沒有回合、時間和裁判，輸了馬上能再打。', '看｜縮脖子、張大嘴＝咬頭，舉高盾；翅膀往外後方拉開＝揮翼爪掃身，舉中盾；趴下來、頭貼地＝噴火燒腿，舉低盾。', '擋｜圓環收緊變黃時放開盾＝格擋，牠會縮一下，可以補一下反擊。龍不會被打斷，也推不倒。', '重｜全身發紅是重招，起手比較久、很痛。舉對盾擋下，牠會垂下頭露出一大段空檔；格擋的話空檔更長。', '壞｜角斷：火變小，暴怒後不會連咬。鱗掉：刺身痛兩倍多。翼爪斷：揮得慢，擋下牠會站不穩。一場通常只壞一兩處，先挑一個專心打。', '縮｜連打同一處超過四下，牠會把那裡縮起來，傷害只剩三分之一；打別處一下就解除。一直舉同一面盾，牠也會改打別的地方。', '怒｜生命剩一半會吼一聲暴怒：之後出招更快，咬完會馬上接第二招。', '力｜攻擊、擋、舉著盾都會累。戰錘接拍途中按盾，可以收錘回來擋。輕甲快點一下左板＝後撤步。', '試｜主畫面可選見習或正式：見習的龍起手慢、打得輕，盾板還會亮出該舉哪一格。難度整場固定，不會看誰領先偷偷改。試驗關卡不給錢幣，不動你的存檔。'];
// 生涯：上路時換上龍的規則頁、按鈕位置和狀態列，回程時全部換回來
function dress(v) { if (HOST) { if (HOST.on === v) return; HOST.on = v; $('app').classList.toggle('beast', v); if (!v) { bh.hidden = true; panel(false); } } ARENA_RULES.splice(0, ARENA_RULES.length, ...(v ? RULES1 : RULES0)); if (HOST) layout(); }
if (!HOST) dress(true);
const art0 = coachArt; coachArt = (c, f, t) => {
  if (!f.startsWith('b-')) { art0(c, f, t); return; } const w = c.clientWidth, h = c.clientHeight, d = Math.min(2.5, window.devicePixelRatio || 1); if (!w || !h || !Hide.ready) return; Moves.init(); if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
  const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); const tall = h > w * 0.62;
  const draw = (mv, tt, X, Y, k, o = {}) => { const P = Moves.at(mv, tt, t).P; if (o.daze) { P.y += 26; P.pit -= 5; Object.assign(P, { nb: 162, nm: 158, nt: 216, ha: 44 }); P.jaw += 12; P.eye *= 0.4; } const Q = Hide.draw(x, P, X, Y, k, o); if (o.glow) { x.save(); x.translate(X, Y); x.scale(k, k); x.translate(-720, -858); x.globalCompositeOperation = 'lighter'; const p = Q.HF(-150, 20), g = x.createRadialGradient(p[0], p[1], 2, p[0], p[1], 170); g.addColorStop(0, 'rgba(255,110,30,.9)'); g.addColorStop(1, 'rgba(255,80,20,0)'); x.fillStyle = g; x.fillRect(p[0] - 170, p[1] - 170, 340, 340); x.restore(); } };
  const L = f === 'b-tell' ? [['bite', 0.98, '▲ 咬頭', '舉高盾', '#ffcf5a'], ['claw', 1.02, '◆ 揮翼爪', '舉中盾', '#7fb4ff'], ['fire', 1.05, '▼ 噴火', '舉低盾', '#6fd38c']] : [['bite', 0.98, '發紅＝重招', '舉對盾擋下', '#ff9a6a', { glow: 1 }], ['idle', 0, '露出空檔', '這時用力打', '#ffe27a', { daze: 1 }], ['idle', 0, '角、鱗、翼爪', '都能打壞', '#ffb3a8', { headB: 1, scar: 1, clawB: 1 }]], j = Math.floor(t / 1.6) % 3;
  for (let i = 0; i < 3; i++) { const rows = tall, bw = rows ? w - 12 : (w - 16) / 3, bh1 = rows ? (h - 16) / 3 : h - 10, X = rows ? 6 : 8 + bw * i, Y = rows ? 5 + (bh1 + 3) * i : 5, q = L[i]; x.beginPath(); x.rect(X, Y, bw - 3, bh1); x.fillStyle = i === j ? 'rgba(255,226,140,.20)' : 'rgba(10,8,14,.35)'; x.fill(); x.lineWidth = i === j ? 3 : 1.4; x.strokeStyle = i === j ? '#ffdf8a' : '#a98442'; x.stroke();
    x.save(); x.beginPath(); x.rect(X + 2, Y + 2, bw - 7, bh1 - 4); x.clip(); const k = rows ? Math.min((bh1 - 10) / 1010, (bw - 110) / 1160) : Math.min((bh1 - 62) / 1010, bw / 1160); draw(q[0], q[1], rows ? X + 118 + (bw - 118) / 2 + 20 * k : X + bw / 2 + 20 * k, Y + bh1 - (rows ? 8 : 52), k, q[5] || {}); x.restore();
    if (rows) { label(x, q[2], X + 60, Y + bh1 / 2 - 12, 17, q[4], 108, 4); label(x, q[3], X + 60, Y + bh1 / 2 + 12, 15, '#fff3d2', 108, 4); } else { label(x, q[2], X + bw / 2, Y + bh1 - 32, 16, q[4], bw - 8, 4); label(x, q[3], X + bw / 2, Y + bh1 - 13, 14, '#fff3d2', bw - 8, 4); } }
};
if (!HOST) warmArena();
return { HOST, DV, w2, again, MEET, REACH, DX, U, get back() { return back; } };
})();
