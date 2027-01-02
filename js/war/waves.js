'use strict';
// 守橋三波的規則（?war=bridge，不加 group 才載入，排在 group-rules.js 後面）：第一波一個人、第二波一對三、第三波隊長。只算規則，不碰畫面；tools/war/sim.js 直接讀這個檔案。
// 一對三的打法全部沿用 group=3；這裡只放守橋自己的數字：帶著傷打三個人，所以小兵比單獨那一場弱。全部固定，寫在規則頁，不看玩家打得好不好。
const Waves = (() => {
const N = {
  EACH: [0.60, 1.0, 0.85],         // 第二波三個人的站穩上限：前排、長柄錘兵、候補
  HURT: [0.34, 0.80, 0.34],        // 第二波三個人的力道（順序同上），和決鬥對手比
  WEAR: 0.5,                       // 第二波：小兵打壞你護甲的速度是決鬥對手的幾倍
  STALE: 3,                        // 第二波：連續幾次都等他先打，兩邊的站穩就不再自己恢復，而且……
  PUSH: 2, PUSH_GAP: 0.6,          // ……他們不等你了：出手的間隔縮成幾分之一、前排不再縮著；兩個人出手至少還隔幾秒，舉起來到打到的時間沒有變短
  WARY_AT: 8, WARY: 0.25,          // 連續這麼多次還在等：他們有防備，你的反擊剩幾成力。主動出手一次，全部恢復正常
};
Group.trio(); Object.assign(Group.N, { EACH: N.EACH, HURT: N.HURT, STALE: N.STALE, PUSH: N.PUSH, PUSH_GAP: N.PUSH_GAP, WARY: N.WARY, WARY_AT: N.WARY_AT, SMASH: War.N.SMASH }); Group.trio = () => {};      // trio.js 載入時會再叫一次，這裡的數字不要被蓋掉
ARENA_OPPS.reserve = { ...ARENA_OPPS.sword, col: 'ochre' }; Group.PAIR[2] = 'reserve';      // 候補：本事和隊長同一套，但只有小兵的站穩和力道；衣服是黃的
// 五個人一眼分得開：銅甲（第一波）、白衣、黑甲長柄、黃衣（第二波）、紅衣隊長（第三波）。art＝頭像，metal＝錘兵這一波穿什麼顏色的甲
const WHO = { first: { k: 'hammer', name: '銅甲錘兵', art: 'bronze' }, front: { k: 'thorn', name: '白衣劍兵', art: 'white' }, back: { k: 'hammer', name: '長柄錘兵', art: 'black' }, spare: { k: 'reserve', name: '黃衣劍兵', art: 'ochre' }, boss: { k: 'sword', name: '紅衣隊長', art: 'green' } };
const arm = (k, r) => { const W = ARENA_OPPS[k].armorW, K = Object.keys(W); let s = K.reduce((a, q) => a + W[q], 0) * r; for (const q of K) if ((s -= W[q]) <= 0) return q; return K[K.length - 1]; };
// 一趟的三波：foes[1] 是一組人（team）
const fresh0 = War.fresh; War.fresh = (rnd = Math.random) => { const s = fresh0(rnd), who = w => ({ ...WHO[w], armor: arm(WHO[w].k, rnd()) }); s.foes = [who('first'), { name: '三個小兵', team: [who('front'), who('back'), who('spare')] }, who('boss')]; s.kills = 0; return s; };
const team = s => (War.foe(s) || {}).team;
// 第二波：帶著前面的傷進去
function make(s, me, brain = null) {
  const A = Group.make(me, team(s), s.ease, brain), f = A.f[0]; f.mod = { ...f.mod, top: s.top, dmg: f.mod.dmg * s.dull, wearHead: f.mod.wearHead * N.WEAR, wearChest: f.mod.wearChest * N.WEAR }; f.stam = s.top; f.poise = s.poise; Object.assign(f.wear, s.wear); return A;
}
// 一波打完。第二波輸了也記下倒了幾個小兵（只寫在結算上，沒有另外的獎勵）
const after0 = War.after; War.after = (A, s) => { if (A.grp) s.kills = A.winner === 0 ? 3 : A.dn; return after0(A, s); };
return { N, WHO, team, make };
})();
