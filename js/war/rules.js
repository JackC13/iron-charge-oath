'use strict';
// 戰爭任務「守橋」的規則（試玩，只有網址帶 ?war=bridge 才載入）。只算規則，不碰畫面；tools/war/sim.js 直接讀這個檔案。
// 打鬥的判定、時間、對手的腦袋都用 rules.js 和 zones.js 現成的；這裡只管：衝陣算不算撞得好、帶著什麼傷打下一波、刺臉的代價、每次選擇能拿多少。三波各是誰、第二波一對三的數字在 waves.js。
// 難度整場固定，不看誰領先：對手的認真程度固定在 HEAT，不會因為你打得好就變快。
const War = (() => {
const N = {
  GOOD: 3,                         // 衝陣：打落馬，或這一槍拿到幾分以上（扎實打中頭盔、或打斷槍），第一波就不用打，直接算守住
  FALL: { top: 0.25, poise: 0.20 },   // 自己落馬：體力上限、站穩各先少多少
  REST: 1 / 2,                     // 每守住一波：站穩和體力各補回「少掉的一半」，護甲不補
  SMASH: 1.5,                      // 戰錘砸拿盾的敵人：每一下幾倍力（三波都一樣，只在守橋；開場和規則頁都寫明）。只算玩家自己的力道，對手什麼都沒改
  TOP: 0.35,                       // 體力上限最低到哪裡
  STAB: { stam: 0.30, rec: 1.9, dull: 0.88 },  // 刺臉：多花的體力、收招變幾倍（這段時間頭露在外面）、刺完兵器崩口，之後每一下剩幾成力（帶到後面每一波，再刺再掉）；一波只能用一次
  HEAT: 0,                         // 對手的認真程度，每個人都一樣、整場不變
  // 守住一波、兩波、三波走得掉時各帶走多少
  MERIT: [0, 2, 7, 16], COIN: [0, 40, 130, 300],
  LOSE: { merit: 0, coin: 0.2 },   // 被打倒：已經拿到的功勳剩幾成、錢剩幾成，再多受一個傷
  EASE: 0.5,                       // 見習的錢剩幾成（和擂台見習賽一樣是一半）
};
// 三種敵人（前後排樣本 group=2、3 直接用；守橋的三波見 waves.js）
const FOES = [
  { k: 'hammer', name: '碎門匠兵', art: 'black' },
  { k: 'thorn', name: '白衣劍兵', art: 'white' },
  { k: 'sword', name: '紅衣隊長', art: 'green' },
];
const clampW = (v, a, b) => Math.min(b, Math.max(a, v)), up = v => v + (1 - v) * N.REST;
function pick(w, r) { const k = Object.keys(w); let s = k.reduce((a, q) => a + w[q], 0) * r; for (const q of k) if ((s -= w[q]) <= 0) return q; return k[k.length - 1]; }
// rnd＝亂數。每場的變化只有敵人穿什麼甲，照他們原本的習慣抽
function fresh(rnd = Math.random) { return { foes: FOES.map(f => ({ ...f, armor: pick(ARENA_OPPS[f.k].armorW, rnd()) })), rider: pick({ light: 0.3, medium: 0.35, heavy: 0.35 }, rnd()), i: 0, down: 0, ride: null, top: 1, poise: 1, wear: { head: 0, chest: 0, leg: 0 }, hurt: 0, dull: 1, ease: false, end: null }; }
// 衝陣的結果：r＝judgeStrike 的結果（p 你、o 對手）
function charge(s, r) {
  const good = !r.p.foul && (r.p.unh || r.p.pts >= N.GOOD), fell = !!r.o.unh; s.ride = { good, fell, unh: !!r.p.unh, pts: r.p.pts };
  if (good) { s.i = 1; s.down = 1; } if (fell) { s.top -= N.FALL.top; s.poise -= N.FALL.poise; s.hurt = 1; } return s.ride;
}
const left = s => s.foes.length - s.i, foe = s => s.foes[s.i];
const smash = (s, w) => w === 'hammer' && foe(s) && ARENA_OPPS[foe(s).k].weapon !== 'hammer' ? N.SMASH : 1;      // 三個敵人裡，拿劍的都帶盾
const mod = (s, w) => { const q = smash(s, w); return { ...MOD0, top: s.top, dmg: s.dull * q, smash: q }; };
const brain = (k, ease) => ({ ...arenaBrain(k, ease, false), even: true, heat: 1.3 }), tell = ease => AR.TELL * (ease ? EASE.tell : 1);      // ease：現有的「見習」，由玩家自己選
// 擺好下一場：A＝makeArena 做出來的
function enter(A, s) { const f = A.f[0]; A.war = true; f.stam = s.top; f.poise = s.poise; Object.assign(f.wear, s.wear); A.f[1].b.heat = N.HEAT; return A; }
// 一步：沒有時間限制；刺臉的代價
function tick(A) {
  A.left = AR.ROUND_T; const f = A.f[0]; if (!f.foul) return;
  if (f.st === 'wind' && f.stabW !== f.atkId) { f.stabW = f.atkId; f.stam = Math.max(0.03, f.stam - N.STAB.stam); f.spentT = A.t; }
  if (f.st === 'rec' && f.stabR !== f.atkId) { f.stabR = f.atkId; f.dur *= N.STAB.rec; f.bareT = A.t + f.dur; }
  if ((f.st === 'rec' || f.st === 'parried') && f.stabD !== f.atkId) { f.stabD = f.atkId; f.mod = { ...f.mod, dmg: f.mod.dmg * N.STAB.dull }; }
}
// 打完一波（s.i、s.down＝守住幾波）：贏了補一口氣、記下帶著的傷；輸了就結束
function after(A, s) {
  const f = A.f[0]; s.dull = f.mod.dmg / (f.mod.smash || 1); s.wear = { head: f.wear.head, chest: f.wear.chest, leg: f.wear.leg }; s.was = { top: f.stam, poise: f.poise };
  if (A.winner !== 0) { finish(s, 'lost'); return false; }
  s.i++; s.down++; s.poise = up(f.poise); s.top = clampW(up(f.stam), N.TOP, 1); if (!left(s)) finish(s, 'held'); return true;
}
const cut = (v, ease) => Math.round(v * (ease ? N.EASE : 1)), sum = (n, ease) => ({ merit: N.MERIT[n], coin: cut(N.COIN[n], ease) }), lose = (n, ease) => ({ merit: Math.floor(N.MERIT[n] * N.LOSE.merit), coin: cut(N.COIN[n] * N.LOSE.coin, ease) });
function finish(s, how) { s.end = how; s.pay = how === 'lost' ? lose(s.down, s.ease) : sum(s.down, s.ease); if (how === 'lost') s.hurt++; return s; }
const HURT = ['沒有傷', '輕傷', '重傷'];
return { N, FOES, HURT, fresh, charge, left, foe, smash, mod, brain, tell, enter, tick, after, sum, lose, finish, set() { AR.DOWNS = 1; AR.FOUL_SEEN = [0, 0]; } };      // set：只在這一頁改：倒一次就分勝負、沒有裁判抓違規
})();
