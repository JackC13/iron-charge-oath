'use strict';
// 騎士對龍的規則（試驗，只有網址帶 ?beast=dragon 才載入）。
// 騎士那邊完全沿用 rules.js 的 <arena> 與 zones.js：起手、蓄力、戰錘跟拍、舉盾、格擋窗、體力、後撤步都一樣。這裡只換掉對手與勝負。
// 龍借用擂台對手的那一格（A.f[1]）與同樣的狀態名，畫面、圓環、操作板才能直接用：wind 起手、swing 撲過來、rec 收招、parried 露出空檔、roar 暴怒、down 倒下。
// <brules>（只算規則、不碰畫面；tools/beast-sim.js 直接抽這一段來跑）
const BR = {
  HP: 5.9,                                    // 龍的生命：等於幾條騎士的站穩條
  WIND: { head: 1.00, chest: 1.02, leg: 1.04 },      // 起手（秒）：咬、爪、火
  SWING: { head: 0.28, chest: 0.30, leg: 0.42 },     // 起手擺完到碰到人
  REC: { head: 1.15, chest: 1.50, leg: 1.75 },       // 收招：這段時間可以放心打
  HEAVY: 1.42,                                // 重招：起手多久倍（眼睛和喉嚨發紅、圓環變橘）
  HEAVY_P: 0.26,                              // 重招出現的機率
  GAP: [0.40, 1.05],                          // 收完招到下一次起手
  DMG: { head: 0.065, chest: 0.062, leg: 0.056 }, BIG: 2.40,      // 打掉騎士多少生命；重招的倍率
  VS: { light: 1.19, medium: 1.0, heavy: 0.86 },      // 三套盔甲
  COST: 0.085, COST_BIG: 0.20,                // 擋下時花的體力
  OPEN: 0.72, OPEN_BIG: 1.70, OPEN_BIGP: 2.20,      // 空檔：格擋普通招、擋住重招、格擋重招
  OPEN_LAME: 1.35,                            // 前腳壞了：爪子被盾擋下，牠站不穩也會露出空檔
  SKIN: 0.55, FLESH: 1.38, DEAD: 0.72,        // 身上有鱗／鱗片掉了／頭或前腳已經壞了，再打同一處的傷害倍率
  TOUGH: { head: 3.7, chest: 4.7, leg: 3.4 },     // 部位有多耐打（除以兵器的部位損傷）
  WV: { sword: 1, hammer: 1.4 }, CHARGED: 0.65,      // 兩種兵器對龍的傷害；蓄力重擊的折扣（牠不會躲、也不會被打斷，不折的話一直重擊最划算）
  WEAK_FIRE: 0.50, SLOW_CLAW: 1.38,           // 頭壞了火剩幾成、前腳壞了爪慢幾倍
  RAGE_AT: 0.5, ROAR: 2.6, FAST: 0.80, FAST_SW: 0.90, LINK_P: 0.50, LINK_REC: 0.62, FLOOR: 0.78,      // 暴怒：剩幾成、吼多久、起手與撲咬快幾倍、咬完接第二招的機率與間隔；起手最短幾秒
  SAME: [4, 0.35],                            // 連續幾下都打同一處，牠會把那裡縮起來，傷害剩幾成；換個地方打一下就解除（擂台對手也會看穿）
  READ: 0.30,                                 // 連三次舉同一面盾：打那裡的比重剩幾成
  EASY: { dmg: 0.75, wind: 1.18 }, HARD: { dmg: 1.04, wind: 1 },      // 見習／正式：主畫面上選的。只差傷害與起手，整場固定，不看誰領先。騎士生涯會換成自己的一組，另外帶 hp、tough、open（生命、部位耐打、空檔長短的倍率，沒寫就是 1）
  KINDS: ['head', 'chest', 'leg'],
};
const beastHP = f => clamp(f.poise, 0, 1);
function makeBeast(armor, weapon, mod, ease = false) {
  const A = makeArena([armor, 'heavy'], [1, 1], [null, null], [weapon, 'sword'], mod ? [mod] : []), d = A.f[1];
  A.beast = true; A.ease = ease; A.level = ease ? BR.EASY : BR.HARD; A.left = 60; A.ref = { away: false, at: 1e9 }; A.rage = 0; A.secs = 0;
  d.beast = true; d.b = { c: {}, feint: 0, bt: null, heavy: false, bias: 0, open: {}, mem: [], next: 0, last: [], shields: [], link: 0, n: 0 }; d.slow = 1;
  return A;
}
function beastFast(A) { return A.rage > 1 ? BR.FAST : 1; }
function beastWind(A, t, heavy, link) {      // 這一招的起手要多久
  let w = BR.WIND[t] * A.level.wind * beastFast(A) * (heavy ? BR.HEAVY : 1) * (t === 'chest' && A.f[1].wear.leg >= 1 ? BR.SLOW_CLAW : 1); return Math.max(BR.FLOOR * A.level.wind, w * (link ? 0.96 : 1));
}
function beastAttack(A, t, heavy, link) {
  const d = A.f[1], b = d.b; d.target = t; d.atkId++; d.heavy = false; b.heavy = heavy; b.link = link ? 1 : 0; b.n++;
  toState(d, 'wind', beastWind(A, t, heavy, link)); A.ev.push({ k: 'wind', i: 1, target: t, heavy, link });
}
function beastBrain(A) {
  const d = A.f[1], b = d.b; if (d.st !== 'idle') return;
  if (!A.rage && d.poise <= BR.RAGE_AT) { A.rage = 1; toState(d, 'roar', BR.ROAR); A.ev.push({ k: 'rage' }); return; }
  if (A.t < b.next) return;
  const w = { head: 1, chest: 1, leg: 0.92 }, L = b.last; if (L.length > 1 && L[0] === L[1]) w[L[0]] = 0;      // 同一招最多連兩次
  const Z = b.shields; if (Z.length > 2 && Z.every(g => g === Z[0])) { w[ZN.at(Z[0])] *= BR.READ; if (b.told !== Z[0]) { b.told = Z[0]; A.ev.push({ k: 'read', target: ZN.at(Z[0]) }); } } else b.told = null;      // 你連三次都舉同一面盾，牠就少打那裡
  let r = Math.random() * (w.head + w.chest + w.leg), t = 'leg'; for (const k of BR.KINDS) if ((r -= w[k]) <= 0) { t = k; break; }
  b.last = [t, ...L].slice(0, 2); beastAttack(A, t, b.n > 2 && Math.random() < BR.HEAVY_P, false);
}
// 龍打騎士
function beastStrike(A) {
  const a = A.f[1], d = A.f[0], b = a.b, part = a.target, h = HIT_H[part], big = b.heavy, weak = part === 'leg' && a.wear.head >= 1; a.heavy = big;
  { const g = d.guard || A.t - d.parryT < 0.4 && d.parryH; if (g) b.shields = [g, ...b.shields].slice(0, 3); }
  const rest = k => { const link = A.rage > 1 && part === 'head' && !big && a.wear.head < 1 && Math.random() < BR.LINK_P; toState(a, 'rec', (link ? BR.LINK_REC : BR.REC[part]) * k); a.heavy = big; b.link = link ? 2 : 0; b.next = A.t + a.dur + (link ? 0 : rand(...BR.GAP) * beastFast(A)); };
  const open = q => { const t = q * (A.level.open || 1); toState(a, 'parried', t); a.heavy = big; b.link = 0; b.next = A.t + t + rand(0.35, 0.7); };
  if (d.st === 'step' && d.t <= AR.STEP_SAFE) { d.stats.dodge++; rest(1.1); A.ev.push({ k: 'dodge', i: 0, target: part }); return; }
  if (d.st === 'idle' && A.t - d.parryT <= parryWin(d) && d.parryH === h) {
    d.stam = Math.min(d.mod.top, d.stam + 0.06); d.stats.parry++; open(big ? BR.OPEN_BIGP : BR.OPEN); A.ev.push({ k: 'parry', i: 0, target: part, heavy: big }); return;
  }
  let dmg = BR.DMG[part] * (big ? BR.BIG : 1) * BR.VS[d.armor] * A.level.dmg * (weak ? BR.WEAK_FIRE : 1) * d.mod.recv; const bare = ZN && part === 'head' && ZN.bare(A, d); if (bare) dmg *= ZN.BARE;
  if (guardUp(A, d) && d.guard === h) {
    spend(A, d, (big ? BR.COST_BIG : BR.COST) * d.W.guard.cost * (weak ? 0.6 : 1) * d.mod.block); d.stats.block++; d.poise -= dmg * d.W.guard.leak * 0.5; if (d.poise <= 0) { d.poise = 0; a.stats.hits++; A.ev.push({ k: 'hit', i: 0, target: part, heavy: big, W: 'beast', n: 0, weak }); rest(1); beastEnd(A, 0); return; }
    if (d.stam <= 0) { toState(d, 'stun', 0.85); A.ev.push({ k: 'break', i: 0, target: part }); rest(1); return; }
    A.ev.push({ k: 'block', i: 0, target: part, heavy: big, n: 0, W: 'beast' }); if (big) open(BR.OPEN_BIG); else if (part === 'chest' && a.wear.leg >= 1) { open(BR.OPEN_LAME); A.ev.push({ k: 'lame', i: 0 }); } else rest(1); return;
  }
  d.poise -= dmg; d.hurtT = A.t; a.stats.hits++; A.ev.push({ k: 'hit', i: 0, target: part, heavy: big, W: 'beast', n: 0, weak, bare }); if (ZN) ZN.hit(A, a, d, part, big, bare);
  rest(1); if (d.poise <= 0) { d.poise = 0; beastEnd(A, 0); return; }
  toState(d, 'stun', big ? 0.80 : 0.52);
}
// 騎士打龍：不會打斷牠，也推不倒牠
function beastStruck(A) {
  const a = A.f[0], d = A.f[1], W = a.W, charged = a.heavy, fin = !!W.beat && a.n === 3, w = charged ? W.heavy : W.light, big = charged || fin, part = a.target, rec = w.rec * spdOf(a) * (ZN ? ZN.rec(A, a, d) : 1), go = W.beat && !charged && a.n < 3;
  const pow = charged ? 1 : W.beat ? W.beat.pow[a.n] * (a.q ? 1.12 : 1) : 1, counter = a.counter && d.st === 'parried', was = d.wear[part] >= 1;
  let dmg = w.poise * pow * (part === 'head' ? AR.HEAD_POISE : ZN ? ZN.POISE[part] : 1) * BR.WV[a.weapon] * (charged && !counter ? BR.CHARGED : 1) * (counter ? AR.COUNTER : 1 - AR.CHAIN_WEAK * a.chain) * a.mod.dmg * (big ? a.mod.big : 1);
  const S = d.b.same = d.b.same && d.b.same[0] === part ? [part, d.b.same[1] + 1] : [part, 1], tuck = S[1] > BR.SAME[0]; if (tuck) { dmg *= BR.SAME[1]; if (S[1] === BR.SAME[0] + 1) A.ev.push({ k: 'tuck', target: part }); }
  dmg *= part === 'chest' ? (was ? BR.FLESH : BR.SKIN) : was ? BR.DEAD : 1;
  d.wear[part] = Math.min(1, d.wear[part] + w.part * (charged ? 1 : W.beat ? W.beat.pow[a.n] * (a.q ? 1.25 : 1) : 1) / (BR.TOUGH[part] * (A.level.tough || 1))); const broke = !was && d.wear[part] >= 1;
  d.poise = Math.max(0, d.poise - dmg / (BR.HP * (A.level.hp || 1))); a.stats.hits++; if (big) a.stats.heavy++;
  A.ev.push({ k: 'hit', i: 1, target: part, heavy: big, counter, n: a.n, q: a.q, W: a.weapon, broke, tuck });
  if (go) startBeat(A, 0); else toState(a, 'rec', rec);
  if (d.poise <= 0) beastEnd(A, 1);
}
function beastEnd(A, fallen) {
  A.fallen = fallen; A.winner = 1 - fallen; A.phase = 'over'; A.phT = A.t; A.downs[fallen] = 1; toState(A.f[fallen], 'down', 99); const o = A.f[1 - fallen]; if (!fallen) o.b.next = 1e9; else if (o.st !== 'rec') toIdle(A, o); A.ev.push({ k: 'end', fallen });
}
function beastStepDragon(A, dt) {
  const d = A.f[1], b = d.b; d.t += dt;
  if (d.st === 'wind' && d.t >= d.dur) { toState(d, 'swing', BR.SWING[d.target] * (A.rage > 1 ? BR.FAST_SW : 1)); d.heavy = b.heavy; A.ev.push({ k: 'swing', i: 1, heavy: b.heavy, target: d.target }); }
  else if (d.st === 'swing' && d.t >= d.dur) beastStrike(A);
  else if (d.st === 'roar' && d.t >= d.dur) { A.rage = 2; toIdle(A, d); b.next = A.t + 0.5; A.ev.push({ k: 'raged' }); }
  else if ((d.st === 'rec' || d.st === 'parried') && d.t >= d.dur) { const link = b.link === 2; toIdle(A, d); if (link) { const q = BR.KINDS[Math.random() * 3 | 0]; b.last = [q, 'head']; beastAttack(A, q, false, true); } }
}
{
  const etaA = etaOf, strikeA = strike, stepA = stepArena, guardA = setGuard;
  // 戰錘接拍途中按盾＝收錘回來擋（龍打不斷，不能逼人把四拍打完）
  setGuard = (A, i, h) => { if (A.beast && !i && h && A.f[0].st === 'beat') toIdle(A, A.f[0]); guardA(A, i, h); };
  etaOf = f => !f.beast ? etaA(f) : f.st === 'swing' ? f.dur - f.t : f.st === 'wind' ? f.dur - f.t + BR.SWING[f.target] : Infinity;
  strike = (A, i) => A.beast ? beastStruck(A) : strikeA(A, i);
  stepArena = (A, dt) => {
    if (!A.beast) { stepA(A, dt); return; }
    A.t += dt; const el = A.t - A.phT, k = A.f[0];
    if (A.phase === 'intro') { if (el >= AR.BEAT * 3) { A.phase = 'fight'; A.phT = A.t; A.f[1].b.next = A.t + 1.1; A.ev.push({ k: 'fight' }); } return; }
    if (A.phase !== 'fight') { for (const f of A.f) if (f.st !== 'down') { f.t += dt; if (f.st !== 'idle' && f.t > f.dur) toIdle(A, f); } return; }
    A.secs += dt; if (k.b) brainStep(A, 0); beastBrain(A); k.hurtT = A.t;      // 生命不會自己回復
    stepFighter(A, 0, dt); if (A.phase === 'fight') beastStepDragon(A, dt);
  };
}
// </brules>
