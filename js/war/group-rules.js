'use strict';
// 「前後排」小樣本的規則（只有 ?war=bridge&group=2 或 3 才載入）：一個前排、一個後排，同一時間只有一個人出手。group=3 多一個在遠處等的人，前排倒一個補一個。
// 只算規則，不碰畫面；tools/war/group-sim.js 直接讀這個檔案。打鬥的判定、時間、對手的腦袋都用 rules.js、zones.js 現成的。
// A.f＝[你, 前排]，A.back＝後排。後排出手的那一刻用 pair 暫時換成 [你, 後排]，擋、彈反、挨打就和平常完全一樣。
const Group = (() => {
const N = {
  POISE: 0.90, TOP: 0.70,          // 小兵：站穩、體力的上限（決鬥對手是 1）。從頭到尾固定
  DMG: 0.68,                       // 小兵的力道是決鬥對手的幾倍。從頭到尾固定，開場寫明
  LOAD: 9.0, FIRST: 0.30,          // 後排的「插手」條：幾秒自己集滿、開場先有多少
  PRESS: 0.125,                     // 你每對前排出手一次，插手條多集多少
  GAP: 0.90,                       // 一個人打完之後，另一個人至少隔幾秒才能舉起武器
  BUMP: { open: 0.30, again: 0.50, stun: 1.00, load: 0.1 },   // 彈反前排：他撞到後排。破綻多幾秒、打中一下之後還開多久、後排停幾秒、插手條退多少
  FLING: -0.70,                    // 彈反後排：長柄被盪開，插手條退到負的，要更久才集滿
  SHELL: 2, SHELL_LOAD: 1.5,        // 你連續幾次只守不攻，前排就縮在盾後不出手，改由後排來打（插手條快幾倍），直到你主動打他
  EASE: 1,                         // 你主動出手一次，消掉幾次
  TURNS: 2,                        // 縮著的時候，後排打過幾次，前排就再出來打
  STALE: 5,                        // 連續擋（或挨）幾次都沒主動出手，就「僵住」：雙方的站穩都不會自己回，直到你主動出手
  PUSH: 0, PUSH_GAP: 0.6, WARY: 0, WARY_AT: 0, // 一直等他先打（到 STALE 次）之後：敵人出手快幾倍、兩個人出手至少隔幾秒、你的反擊剩幾成力。0＝不用（只有守橋第二波用，見 waves.js）
  CALM: 1.6,                       // 前排和後排出手的間隔是單挑時的幾倍
  WALK: 2.6,                       // 前排倒下到後排走上來開打
  SMASH: 1.5,                      // 戰錘打拿盾的前排幾倍力
};
// 加第三人（group=3）改的數字；沒寫的都和 group=2 一樣
const TRIO = {
  EACH: [0.60, 1.0, 0.85],         // 三個人的站穩上限：第一個前排、後排錘兵、補上來的第三人。越後面越難打倒，整場固定
  HURT: [0.34, 0.80, 0.34],        // 三個人的力道（順序同上）：比兩人那場輕，因為要連打三個；錘兵重一點，最後單挑才有壓力
  SMASH: 1.25,                     // 戰錘打拿盾的前排多幾成力：守橋和兩人那場是 1.5，這裡連著兩個拿盾的，照舊會太好打
  RUN: 3.3,                        // 前排倒下到第三人跑到前排站定、可以再打
  REST: 0.40,                      // 每次換人：你的站穩和體力各補回「少掉的」幾成
};
const trio = () => { Object.assign(N, TRIO); PAIR.length = 2; PAIR.push('sword'); };
const calm = b => ({ ...b, gap: b.gap.map(g => g * N.CALM) });
const PAIR = ['thorn', 'hammer'], smash = A => A.f[0].weapon === 'hammer' && A.f[1].weapon !== 'hammer' ? N.SMASH : 1;
// 武器力道：守橋原本就有的「戰錘專破盾」照舊，換人時跟著換
function power(A) { const f = A.f[0], q = smash(A) * (N.WARY && A.stale >= N.WARY_AT ? N.WARY : 1), old = f.mod.smash || 1; if (q !== old) f.mod = { ...f.mod, dmg: f.mod.dmg / old * q, smash: q }; }
const cap = f => { f.poise = Math.min(f.poise, f.max || N.POISE); f.stam = Math.min(f.stam, N.TOP); };
function make(me, foes, ease, brain = null) {      // me＝{ armor, weapon }；foes＝[{ k, armor }, { k, armor }]
  const tell = War.tell(ease), W = foes.map(q => ARENA_OPPS[q.k].weapon), A = makeArena([me.armor, foes[0].armor], [1, tell], [brain, calm(War.brain(foes[0].k, ease))], [me.weapon, W[0]], [MOD0]);
  const b = makeArena([me.armor, foes[1].armor], [1, tell], [null, calm(War.brain(foes[1].k, ease))], [me.weapon, W[1]], [MOD0]).f[1]; b.atkId = 1000; if (N.EACH) { A.f[1].max = N.EACH[0]; b.max = N.EACH[1]; }      // 兩個敵人的出手編號分開，才不會認錯
  const c = foes[2] ? makeArena([me.armor, foes[2].armor], [1, tell], [null, calm(War.brain(foes[2].k, ease))], [me.weapon, W[2]], [MOD0]).f[1] : null; if (c) { c.atkId = 3000; c.max = N.EACH[2]; }      // 遠處等的人：補上來之前完全不在規則裡，不出手、也打不到
  A.war = A.grp = true; A.back = b; A.third = c; A.dn = 0; A.foes = foes; A.load = N.FIRST; A.turn = 1; A.freeT = 0; A.meek = 0; A.shut = 0; A.stale = 0; A.evR = 0; A.ref.at = 1e9; A.gs = { front: 0, back: 0, frontHit: 0, backHit: 0, backStop: 0, bump: 0 };
  for (const f of c ? [A.f[1], b, c] : [A.f[1], b]) { f.mod = { ...f.mod, top: N.TOP, dmg: N.DMG }; f.b.heat = War.N.HEAT; cap(f); } if (N.HURT) [A.f[1], b, c].forEach((f, i) => { f.mod.dmg = N.HURT[i]; }); power(A); return A;
}
// 暫時把對手換成後排
function pair(A, fn) { const F = A.f, n = A.ev.length; A.f = [F[0], A.back]; try { return fn(); } finally { A.f = F; for (let i = n; i < A.ev.length; i++) A.ev[i].b = 1; } }
const busy = f => attacking(f) || f.st === 'beat' && f.b && f.b.bt !== null, backBusy = A => !!A.back && busy(A.back);
const shell = A => !!A.back && A.meek >= N.SHELL;      // 前排縮在盾後
function open(A) {      // 後排現在能不能舉起武器（你被前排彈開時不行，不然提示會短四成）
  const me = A.f[0], f = A.f[1], b = A.back; return A.load >= 1 && b.st === 'idle' && !busy(f) && f.st !== 'parried' && me.st !== 'stun' && me.st !== 'gasp' && me.st !== 'parried' && A.t >= A.freeT && b.stam > 0.1;
}
function swing(A) {
  if (shell(A) && ++A.shut >= N.TURNS) { A.meek = 0; A.shut = 0; }
  A.load = 0; A.turn = 2; A.gs.back++; const b = A.back; pair(A, () => { const t = ZN.aim(A, b, A.f[0]); b.b.heavy = false; b.b.feint = 0; b.b.feinted = false; pressAttack(A, 1, t); b.hold = false; });
}
function read(A) {      // 看這一步發生了什麼事
  while (A.evR < A.ev.length) {
    const e = A.ev[A.evR++], f = A.f[1], b = A.back; 
    if (e.k === 'wind' && e.i === 0 && !A.f[0].counter) A.stale = A.shut = 0; if (e.i === 0 && ['hit', 'block', 'parry', 'break', 'dodge'].includes(e.k) && ++A.stale === N.STALE) A.ev.push({ k: 'still', i: 0 }); if (N.WARY && e.i === 0 && ['hit', 'block', 'parry', 'break', 'dodge'].includes(e.k) && A.stale >= N.WARY_AT && (A.stale - N.WARY_AT) % 4 === 0) A.ev.push({ k: 'wary', i: 0 }); if (e.k === 'wind' && e.i === 0 && b) { A.load = Math.min(1, A.load + N.PRESS); if (!A.f[0].counter) A.meek = Math.max(0, A.meek - N.EASE); }
    if (e.k === 'wind' && e.i === 1 && !e.b) A.gs.front++;
    if (e.i === 0 && ['hit', 'block', 'parry', 'break', 'dodge'].includes(e.k)) { A.meek++; A.freeT = A.t + N.GAP; if (e.k === 'hit') A.gs[e.b ? 'backHit' : 'frontHit']++; else if (e.b) A.gs.backStop++; if (e.b) { A.turn = 1; f.b.next = Math.max(f.b.next, A.t + N.GAP); } }
    if (e.k === 'parry' && e.i === 0 && e.b) A.load = N.FLING;
    if (e.k === 'parry' && e.i === 0 && !e.b && b && f.st === 'parried') { A.gs.bump++; f.dur += N.BUMP.open; f.again = true; A.load = Math.max(0, A.load - N.BUMP.load); if (b.st === 'idle') pair(A, () => { toState(b, 'stun', N.BUMP.stun); A.ev.push({ k: 'bump', i: 1 }); }); }
    if (e.k === 'hit' && e.i === 1 && f.again && f.st === 'parried') { f.again = false; f.dur = f.t + N.BUMP.again; }
  }
}
function step(A, dt, base) {
  if (A.phase === 'swap') { base(A, dt); if (A.back.st !== 'idle') { A.back.t += dt; if (A.back.t > A.back.dur) pair(A, () => toIdle(A, A.back)); } if (A.t - A.phT >= (A.third ? N.RUN : N.WALK)) (A.third ? relieve : enter)(A); return; }
  const b = A.back; if (A.turn === 2 && A.phase === 'fight') A.f[1].b.next = Math.max(A.f[1].b.next, A.t + 0.1);      // 輪到後排：前排只守不攻
  const late = N.PUSH && A.stale >= N.STALE, sh = shell(A) && !late, f1 = A.f[1]; if (late && A.phase === 'fight') { f1.b.next -= dt * (N.PUSH - 1); A.freeT = Math.min(A.freeT, A.t + N.PUSH_GAP); } if (sh) f1.b.next = Math.max(f1.b.next, A.t + 0.4);
  if (b && A.t < A.freeT) A.f[1].b.next = Math.max(A.f[1].b.next, A.freeT);
  const p0 = A.f.map(f => f.poise), F0 = A.f.slice(), still = A.stale >= N.STALE, mid = busy(f1); base(A, dt); if (b && mid && !busy(f1)) A.freeT = Math.max(A.freeT, A.t + 0.5);      // 前排舉到一半被你打斷：後排也要隔一下才能接手
  if (still) F0.forEach((f, i) => { f.poise = Math.min(f.poise, p0[i]); }); if (sh && A.phase === 'fight' && f1.st === 'idle' && !f1.b.def) { if (!f1.shT) { f1.shT = A.t; } f1.guard = 'low'; f1.guardT = f1.shT; } else f1.shT = 0;
  for (const f of [A.f[1], b]) if (f) cap(f); War.tick(A); read(A); if (N.WARY) power(A);
  if (A.phase !== 'fight' || !A.back) return;
  A.load = Math.min(1, A.load + dt / N.LOAD * (late ? N.PUSH : sh ? N.SHELL_LOAD : 1)); if (open(A)) swing(A); pair(A, () => stepFighter(A, 1, dt)); cap(b); if (b.st === 'beat') b.b.bt = null;      // 後排一次只打一下，不接著連打
  if (A.turn === 2 && !busy(b)) A.turn = 1; read(A);
}
// 換人時喘一口氣：固定補回少掉的幾成（group=2 沒有）
const rest = f => { if (N.REST) for (const k of ['poise', 'stam']) f[k] = Math.max(f[k], f[k] + ((f.mod.top && k === 'stam' ? f.mod.top : 1) - f[k]) * N.REST); };
function relieve(A) {      // 第三人跑到前排站定：後排還在後排，插手條從頭集
  const c = A.third, F = A.f[0]; A.down = A.f[1]; A.f = [F, c]; A.third = null; A.phase = 'fight'; A.phT = A.t; A.fallen = -1; A.turn = 1; A.load = N.FIRST; A.meek = A.shut = A.stale = 0; A.freeT = A.t + N.GAP; c.b.next = A.t + 0.9; toIdle(A, c); power(A); rest(F); A.ev.push({ k: 'relief', i: 1 });
}
function enter(A) {      // 後排走上來，變成前排
  const b = A.back, F = A.f[0]; A.down = A.f[1]; A.f = [F, b]; A.back = null; A.phase = 'fight'; A.phT = A.t; A.fallen = -1; A.turn = 1; b.atkId += 1000; b.b.next = A.t + 0.9; toIdle(A, b); power(A); rest(F); A.ev.push({ k: 'front', i: 1 });
}
// 有人倒下：前排倒、後排還在，就換人；其他照原本的
function fall(A, fallen, foul, base) {
  if (!A.grp || fallen !== 1 || !A.back) { base(A, fallen, foul); if (A.grp) { for (const f of [A.f[1], A.back]) if (f && f.st !== 'down') toIdle(A, f); } return; }
  const f = A.f[1]; A.dn++; A.fallen = 1; A.judged = false; A.log.push({ fallen, foul }); toState(f, 'down', 9); const me = A.f[0]; if (me.st !== 'rec') toIdle(A, me); if (A.back.st !== 'stun') pair(A, () => toIdle(A, A.back)); A.load = 0; A.phase = 'swap'; A.phT = A.t; A.ev.push({ k: 'swap', i: 1 });
}
// 模擬的玩家（和自動遊玩）：後排打過來就看後排，其他時候看前排
const mind = (A, i, base) => { if (A.grp && A.back && i === 0 && A.turn === 2 && backBusy(A)) pair(A, () => base(A, 0)); else base(A, i); };
return { N, PAIR, trio, make, pair, shell, step, fall, mind, busy, backBusy, smash };
})();
{ const s0 = stepArena, r0 = endRound, b0 = brainStep; stepArena = (A, dt) => A.grp ? Group.step(A, dt, s0) : s0(A, dt); endRound = (A, f, foul = false) => A.grp ? Group.fall(A, f, foul, r0) : r0(A, f, foul); brainStep = (A, i) => Group.mind(A, i, b0); }
