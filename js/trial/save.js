'use strict';
// 試玩版（?trial=1）的存檔與難度。排在 rules.js 後面、其他會讀存檔的檔案前面。
// 遊戲原本的每一個 kd- 鍵，在試玩版裡讀和寫都轉到記憶體；記憶體整包只存成一個 kd-trial。所以原本的進度、裝備、設定完全不會被讀到，也不會被改到。
// 瀏覽器不給存（隱私模式、被嵌在別的網頁裡）也照玩，只是關掉就沒了。
const TSave = (() => {
const KEY = 'kd-trial', GEN = 5, P = typeof Storage === 'undefined' ? null : Storage.prototype, raw = P && { get: P.getItem, set: P.setItem }; let box = null, ok = true, kv = {};
const fresh = () => ({ v: 1, gen: GEN, now: 0, at: 'start', far: 0, loss: [0, 0, 0], fall: 0, plays: 0, held: 0, end: '', war: null, dragon: 0, slain: 0, again: 0, skip: 0, quit: 0, sec: [0, 0, 0, 0], all: 0, q1: 0, q2: 0, lance: 0, arena: 0, parry: 0, mute: 0, soft: 0, recap: 0, cap: null }), t = fresh();
try { box = window.localStorage; const o = JSON.parse(raw.get.call(box, KEY) || 'null'), f = fresh(); if (o && o.t && o.t.v === 1 && o.kv) { for (const k in f) if (typeof o.t[k] === typeof f[k]) t[k] = o.t[k]; for (const k in o.kv) kv[k] = String(o.kv[k]); for (const k of ['war', 'cap']) t[k] = o.t[k] && typeof o.t[k] === 'object' ? o.t[k] : null; for (const k of ['loss', 'sec']) if (!Array.isArray(t[k]) || t[k].length !== f[k].length || !t[k].every(Number.isFinite)) t[k] = f[k]; renew(o.t); } } catch (e) { ok = false; }
// 更早難度的存檔：比武的紀錄照留，守橋的清掉重打。一張結果碼裡只會有一種難度。第 4 代（m7.9-t4）的守橋和現在一樣，什麼都不用清
function renew(o) { if (o.gen === GEN) return; t.gen = GEN; if (o.gen === 4 || !o.plays) return; t.all = Math.max(0, t.all - t.sec[3]); t.sec[3] = t.held = t.fall = t.plays = t.dragon = t.slain = t.now = t.q1 = t.q2 = 0; t.end = ''; t.war = t.cap = null; t.far = 4; t.at = 'call'; }
function save() { try { raw.set.call(box, KEY, JSON.stringify({ t, kv })); ok = true; } catch (e) { ok = false; } return ok; }
if (P) {
  P.getItem = function (k) { return Object.hasOwn(kv, k) ? kv[k] : null; }; P.setItem = function (k, v) { kv[k] = String(v); save(); };
  P.removeItem = function (k) { delete kv[k]; save(); }; P.clear = () => {};
}
function wipe(again) { const m = t.mute; Object.assign(t, fresh(), { again, mute: m }); for (const k in kv) delete kv[k]; save(); }
// ---------- 難度：由易到難（tools/trial/sim.js 量）。只在試玩版的三場比武；守橋照原本的數字，只有第一、二波放鬆一點。這幾個數字一改，就要把 GEN 和 code.js 的 VER 一起加一 ----------
const EASY = { JTIME: 1.6, hammer: { guardP: 0.57, parryP: 0.10, beatP: 0.78, gap: [1.05, 1.75] }, TELL: { hammer: 1.12 / EASE.tell, sword: 1 }, sword: { guardP: 0.56, parryP: 0.12 } };      // JTIME：出槍時機放寬幾倍；TELL：起手時間再乘幾倍
const SOFT = { after: 2, recv: 1.08, foot: 0.75, dmg: 0.96 };      // 黑砧：連輸 after 場之後，他挨打多痛幾分、站穩回得慢、力道少一點。只降這一次，再輸也不再降。擋完停一兩秒才出手的新手，原本常打滿三回合、只贏三成（tools/trial/sim.js 量）
const WAVE1 = { dmg: 0.88 };      // 守橋第一波銅甲錘兵的力道剩幾成：試玩版沒有衝陣，每個人都得打他，新手原本只有 47% 守得住（tools/trial/bridge.js 量）
const WAVE2 = { LOAD: 11, FIRST: 0.2, HURT: [0.26, 0.54, 0.26], EACH: [0.52, 0.82, 0.67] };      // 第二波一對三：後排等久一點才插手（原本 9 秒、開場先集 0.3）、三個人的力道（原本 0.34、0.80、0.34）和站穩（原本 0.60、1.0、0.85）都少一些。人數、輪流出手、起手的時間都沒變。新手原本只有 15% 守得住
CUP_LINE0.splice(0, 3, 'j-oak', 'a-hammer', 'a-sword'); OPPONENTS[0].sigma *= 3;      // 先黑砧、再鐵柵；赤橡出槍比較不準
return { t, save, wipe, EASY, SOFT, WAVE1, WAVE2, get ok() { return ok; } };
})();
