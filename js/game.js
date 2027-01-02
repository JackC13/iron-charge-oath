'use strict';
// 《鐵衝之約》流程：狀態、小賽程與存檔、長槍一回合的進行、輸入、主迴圈。
// 規則在 rules.js，畫面在 joust-view.js（長槍）、foot.js＋arena-view.js（擂台）、ui.js（所有選單與按鈕）；這裡不畫任何東西。

// ---------- 遊戲狀態 ----------
const G = {
  state: 'title',        // title（主畫面）| cup（賽程板）| refit（賽後二選一改造）| coach（操作提示）| loading（擂台的圖還沒載完）| rules | ready | charge | result | turn（換邊）| matchEnd | arena
  mode: 'joust',         // joust＝長槍比武、arena＝鐵欄之戰
  sel: 'cup',            // 主畫面選的模式：cup＝小賽程、joust、arena
  gear: { head: 'none', body: 'none', legs: 'none', weapon: 'sword' },      // 身上的裝備（紙娃娃）：整個遊戲只有這一份，主畫面與賽程板都改它；none＝那個部位沒穿
  tab: 'gear',           // 主畫面底部選單開在哪：gear＝換裝、mode＝選好的模式
  slot: 'body',          // 主畫面打開的是哪一格的裝備：head、body、legs、weapon、set（整套）
  coin: 0, own: {}, want: '', pay: null,      // 錢幣、擁有的裝備（部位-款式或兵器）、正在試穿的那件、上一場的收入與獎品
  info: 'armor', warnT: -9, warn: '', kb: null, kbOn: false,      // 說明列在講哪一項、沒穿盔甲就出戰的提醒、鍵盤焦點
  inCup: false, cup: null, cupMsg: null, coach: null,   // 小賽程進度、賽後訊息、操作提示
  ar: { opp: 'sword', ease: true, foe: 'oak' },   // 單獨模式的對手與見習／正式；小賽程的另外記在 cup 裡（第一次上場預設見習）
  A: null, V: null,      // 擂台：戰鬥核心狀態、畫面用狀態
  rules: RULES.courtly,
  t: 0,                  // 遊戲時間（受慢動作影響）
  rt: 0,                 // 真實時間
  ts: 1,                 // 時間倍率
  hitStop: 0,
  round: 0,
  scores: [0, 0],
  history: [],
  herald: '',
  heraldT: 0,
  cam: { x: 0, s: 6 },
  shake: 0, flash: 0,
  particles: [], floats: [],
  habit: null, res: null, contactT: null, strikeT: null, chargeT0: 0,
  zoneT: null, armed: false, armT: 0, tapT: -9, blockT: -9, blocked: 0,   // 出槍防誤觸：進區時刻、是否上膛、上次點擊、被擋下的點擊
  beat: 0, beatFlash: 0, spurMsg: '', spurMsgT: 0, streak: 0,
  fits: [], fitShown: {}, fitPop: null,      // fits：這一場帶著的改造；後兩個是改造第一次發生作用時的提示：這一屆提示過哪幾件、正在顯示的那一則
  mod: MOD0, fitSel: null,      // 玩家這一場生效的改造倍率（單獨模式永遠是 MOD0）、改造頁上目前點到的那件
  resultPanel: null, ff: false,      // ff：撞擊後點一下，快轉到結果
  P: null, O: null, opp: OPPONENTS[0],
  playerShield: 'high',
  playerArmor: 'medium', oppArmor: 'medium',
  stam: [1, 1],          // 體力（玩家、對手）：盔甲越重每回合掉越多
  playerTarget: 'body',
  hint: '',
  stateT: 0,             // 進入目前畫面的真實時間（防止連點直接跳過結果面板）
};

function makeRider(def, dir, lane) {
  return {
    def, dir, lane, x: -dir * START_X, sp: 0.3, v: 0,
    armor: def.armor, fat: 0, shield: 'high', target: 'body',
    tellK: 1, couchTarget: 0, seed: Math.random() * 100,
  };
}

// 槍尖晃動：馬越快越晃；高盾後仰也會讓自己的槍尖更晃（steady）
const modFor = r => r.dir > 0 ? G.mod : MOD0;
function wobAmp(r) { return wobAmpOf(r.sp, r.shield, r.fat || 0, r.armor) * modFor(r).wob; }
function wob(r, t) { return wobAmp(r) * (Math.sin(t * 6.1 + r.seed) * 0.7 + Math.sin(t * 10.7 + r.seed * 1.7) * 0.3); }
function riderV(r) { return (2.0 + 8.0 * r.sp) * ARMORS[r.armor].speed * modFor(r).jspeed; }
// 衝鋒進度 0（起跑）～1（接觸）
function chargeProg() {
  if (!G.P) return 0;
  return clamp(1 - (G.O.x - G.P.x - REACH) / (2 * START_X - REACH), 0, 1);
}
// 對手亮出盾位的進度：衝鋒 22% 開始動作、48%（中段）完全看得出來
const TELL_A = 0.22, TELL_B = 0.48;

const idleRiders = () => { G.opp = OPPONENTS[0]; G.P = makeRider(PLAYER, 1, 'near'); G.O = makeRider(OPPONENTS[0], -1, 'far'); G.res = null; };      // 選單頁：場地只當背景
const cap = () => G.cup.stage > 2 || !!G.cup.out || owePick();      // 賽程停在領獎、止步或選改造：不用穿盔甲也能看
// 主畫面按「出戰」：小賽程先看賽程板，單獨模式直接開打
function goHome() {
  if (G.sel === 'cup') { if (cap() || dressed()) { SFX.click(); openCup(); } return; }
  if (!dressed()) return; SFX.click(); soloOn(G.sel); goFight();
}
function soloOn(mode) { G.inCup = false; G.mod = MOD0; G.fits = []; G.mode = mode; G.playerArmor = fightArmor(); G.scores = [0, 0]; G.history = []; G.round = 0; G.stam = [1, 1]; G.habit = null; G.A = null; G.opp = mode === 'arena' ? ARENA_OPPS[arOpp()] : joOpp(); G.O = makeRider(G.opp, -1, 'far'); }
// 沒穿盔甲不進場：傳令官提醒一句，盔甲選項亮起來
function dressed() {
  const miss = SLOTS.filter(k => G.gear[k] === 'none'); if (!miss.length) return true;
  G.warnT = G.rt; G.tab = 'gear'; G.info = 'body'; G.slot = miss.length > 1 && !miss.includes('body') ? miss[0] : miss.includes('body') ? 'body' : miss[0];
  G.warn = miss.length === 3 ? '傳令官：「騎士，您還穿著短褲！先穿上盔甲吧。」' : `傳令官：「騎士，您還沒穿${miss.map(k => SLOT_NAME[k]).join('和')}！」`; SFX.spurBad(); G.kb = `wear:${G.slot}-light`; return false;
}
function openRules() { G.rulesFrom = G.state; if (G.state === 'title') G.mode = G.sel === 'cup' ? cupNow().mode : G.sel; G.state = 'rules'; G.stateT = G.rt; }
function closeRules() { G.state = G.rulesFrom; G.stateT = G.rt; }
function replayCoach() { const from = G.rulesFrom, ks = G.mode === 'joust' ? ['joust'] : [...(ZN ? ZN.coach(true) : []), 'arena', 'hammer', 'feint']; G.coach = { keys: ks, pages: ks.flatMap(k => COACH[k]), i: 0, replay: true, start() { G.state = from; G.stateT = G.rt; } }; G.state = 'coach'; G.stateT = G.rt; }
function openTitle(sel) { idleRiders(); if (sel) G.sel = sel; G.inCup = false; G.kb = null; G.warnT = -9; G.tab = gearClass() === 'none' ? 'gear' : 'mode'; G.info = G.tab === 'gear' ? 'hello' : 'mode'; warmHome(); G.mod = MOD0; G.cupMsg = null; G.particles = []; G.state = 'title'; G.stateT = G.rt; G.A = null; G.scores = [0, 0]; G.history = []; G.round = 0; }
// 單獨模式的對手與見習／正式。只記在這台裝置上，存不了也照玩
function saveAr() { try { localStorage.setItem('kd-arena', JSON.stringify(G.ar)); } catch (e) { /* 存不了就算了 */ } }
const readJ = k => { try { const o = JSON.parse(localStorage.getItem(k) || 'null'); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch (e) { return null; } };      // 讀不到或壞掉就當沒有
const oldAr = readJ('kd-arena');
if (oldAr) Object.assign(G.ar, { opp: Object.hasOwn(ARENA_OPPS, oldAr.opp) ? oldAr.opp : 'sword', ease: oldAr.ease === undefined || !!oldAr.ease, won: !!oldAr.won, foe: oldAr.foe === 'thorn' ? 'thorn' : 'oak' });
function setAr(k, v) {
  if (G.state === 'cup') { if (k === 'ease' && !G.cup.champ && G.cup.ease !== v) { G.cup.ease = v; saveCup(); SFX.click(); } return; }      // 賽程裡對手是排定的；見習／正式和單獨模式各記各的
  if (G.state !== 'title') return; if (k !== 'ease') G.info = k; if (G.ar[k] === v || k === 'foe' && !OPPONENTS.some(o => o.key === v) || k === 'opp' && !Object.hasOwn(ARENA_OPPS, v)) return;
  G.ar[k] = v; saveAr(); SFX.click(); warmHome();
}
// ---------- 裝備：主畫面與賽程板共用這一份，換了立刻存檔 ----------
// 紙娃娃：頭盔、身甲、護腿一件一件穿，可以混搭。戰鬥規則只認輕、中、重三種，所以依重量換算（輕 1、中 2、重 3，身甲算兩份），少穿一件就不能出戰
const GEAR_KEY = 'kd-gear', SLOTS = ['head', 'body', 'legs'], SLOT_NAME = { head: '頭盔', body: '身甲', legs: '護腿', weapon: '兵器', set: '整套' }, TABS = [...SLOTS, 'weapon', 'set'], ARMOR_PICK = ['none', ...ARMOR_ORDER], realArmor = k => ARMOR_ORDER.includes(k);
const PIECE = { head: { none: '光頭上陣', light: '寬邊鐵帽', medium: '羽飾桶盔', heavy: '高羽重盔' }, body: { none: '光著膀子', light: '皮甲棉襖', medium: '鎖甲藍袍', heavy: '全板胸甲' }, legs: { none: '四角短褲', light: '布褲長靴', medium: '鎖甲護腿', heavy: '全板腿甲' } };
const classOf = g => { if (SLOTS.some(k => g[k] === 'none')) return 'none'; const w = k => ARMOR_ORDER.indexOf(g[k]) + 1, v = (w('head') + 2 * w('body') + w('legs')) / 4; return v < 1.5 ? 'light' : v < 2.5 ? 'medium' : 'heavy'; };
const gearClass = () => classOf(G.gear), fightArmor = () => { const c = gearClass(); return c === 'none' ? 'medium' : c; }, sameSet = () => G.gear.head === G.gear.body && G.gear.body === G.gear.legs ? G.gear.body : '';
function saveGear() { try { localStorage.setItem(GEAR_KEY, JSON.stringify(G.gear)); } catch (e) { /* 存不了就只記在這次 */ } }
// m5.5 以前賽程與單獨模式各記一份：賽程打過就用賽程那份，否則用單獨模式的；從沒玩過的人只穿短褲
function loadGear() {
  const g = readJ(GEAR_KEY), c = G.cup, wp = w => typeof w === 'string' && Object.hasOwn(WEAPONS, w) ? w : 'sword', pick = (a, w) => { const k = realArmor(a) ? a : 'medium'; G.gear = { head: k, body: k, legs: k, weapon: wp(w) }; };
  if (g && SLOTS.every(k => ARMOR_PICK.includes(g[k]))) { G.gear = { head: g.head, body: g.body, legs: g.legs, weapon: wp(g.weapon) }; return; }
  const played = !!G.cupRaw && (c.stage > 0 || c.crowns > 0 || c.tries.some(t => t > 0) || !oldAr || !realArmor(oldAr.armor));
  if (played) pick(c.armor, c.weapon); else if (oldAr) pick(oldAr.armor, oldAr.weapon); else if (G.cupBad || Object.keys(G.seen).length) pick(); else return;
  saveGear();
}
// ---------- 錢幣與裝備：一開始有輕甲三件和長劍；其餘用錢幣買，或贏賽程當獎品。錢幣只從比賽來，不影響規則與數值 ----------
const PURSE_KEY = 'kd-purse', STARTER = ['head-light', 'body-light', 'legs-light', 'sword'], PRICE = { 'head-medium': 40, 'body-medium': 70, 'legs-medium': 40, hammer: 60, 'head-heavy': 80, 'body-heavy': 130, 'legs-heavy': 80 };
const PRIZE = { cup: ['legs-medium', 'hammer', 'body-medium'], champ: ['legs-heavy', 'head-heavy', 'body-heavy'] };      // 三場各給一件；已經有了就折成錢幣
const EARN = { win: 20, ease: 10, draw: 10, lose: 5, cup: 30, champ: 40, crown: 50, gold: 100, swap: 20 };      // ease＝單獨模式的見習賽贏一場
const allGear = () => [...STARTER, ...Object.keys(PRICE)], owns = k => k === 'none' || /-none$/.test(k) || !!G.own[k], parts = k => /^set-/.test(k) ? SLOTS.map(s => s + k.slice(3)) : [k];
const need = k => parts(k).filter(q => !owns(q)), cost = k => need(k).reduce((a, q) => a + PRICE[q], 0), gearName = k => { const [s, a] = k.split('-'); return a ? s === 'set' ? '整套' + ARMORS[a].name : PIECE[s][a] : WEAPONS[k].name; };
const prizeOf = i => PRIZE[G.cup.champ ? 'champ' : 'cup'][i];
function savePurse() { try { localStorage.setItem(PURSE_KEY, JSON.stringify({ v: 1, coin: G.coin, own: Object.keys(G.own) })); } catch (e) { /* 存不了就只記在這次 */ } }
// 沒有錢包的舊存檔：身上穿的和拿的都算自己的，再依以前的戰績補一筆錢幣
function loadPurse() {
  const p = readJ(PURSE_KEY), all = allGear(), wearing = [...SLOTS.map(k => k + '-' + G.gear[k]), G.gear.weapon]; for (const k of STARTER) G.own[k] = 1;
  if (p && Number.isInteger(p.coin) && p.coin >= 0 && p.coin <= 1e6 && Array.isArray(p.own)) {
    G.coin = p.coin; for (const k of p.own) if (all.includes(k)) G.own[k] = 1;
    for (const k of SLOTS) if (!owns(k + '-' + G.gear[k])) G.gear[k] = 'light'; if (!owns(G.gear.weapon)) G.gear.weapon = 'sword'; return;
  }
  const old = !!G.cupRaw || !!oldAr || Object.keys(G.seen).length > 0; for (const k of wearing) if (all.includes(k)) G.own[k] = 1;
  if (old) { G.coin = Math.min(600, 100 + 50 * G.cup.crowns + 100 * G.cup.gold + 30 * G.cup.stage); } if (old || gearClass() !== 'none') savePurse();
}
// 一場打完馬上入帳（在 cupRecord 之前呼叫，這時 stage 還是這一場）。won：1 勝、0 平、-1 敗
function payout(won) {
  const C = G.cup, cup = G.inCup; if (cup && !C.live) return; const p = G.pay = { coin: won < 0 ? EARN.lose : won === 0 ? EARN.draw : cup ? EARN[C.champ ? 'champ' : 'cup'] : G.mode === 'arena' && G.A.ease ? EARN.ease : EARN.win, item: '', swap: '' };
  if (cup && won > 0) { const k = prizeOf(C.stage); if (C.stage === 2) p.coin += C.champ ? EARN.gold : EARN.crown; if (owns(k)) { p.swap = k; p.coin += EARN.swap; } else { p.item = k; G.own[k] = 1; } }
  G.coin = Math.min(1e6, G.coin + p.coin); savePurse();
}
// 點到還沒有的裝備：先在騎士身上試穿，說明列出現價錢與「買下」。lack 回傳 true＝還沒有，不能真的穿上
function lack(k) { if (!need(k).length) return false; G.info = 'buy'; G.want = k; G.warnT = -9; if (G.state === 'title') { G.tab = 'gear'; const s = k.split('-'); G.slot = s[1] ? s[0] : 'weapon'; } SFX.click(); return true; }
function buy() {
  const k = G.want; if (!canDress() || G.info !== 'buy' || !need(k).length) return; const c = cost(k); if (G.coin < c) { SFX.spurBad(); return; }
  G.coin -= c; for (const q of need(k)) G.own[q] = 1; savePurse(); G.kb = null; const [s, a] = k.split('-'); if (!a) setWeapon(k); else if (s === 'set') wearSet(a); else wear(s, a, true);
}
// 騎士現在看起來穿什麼：試穿時換上那一件，身上真正的裝備不變
const look = () => { if (G.info !== 'buy') return G.gear; const g = { ...G.gear }; for (const q of parts(G.want)) { const [s, a] = q.split('-'); if (a) g[s] = a; else g.weapon = q; } return g; };
const canDress = () => G.state === 'title' || G.state === 'cup';
function changed(kind, info) { G.info = info; G.warnT = -9; saveGear(); G.playerArmor = G.P.armor = fightArmor(); if (kind === 'none') SFX.whoosh(); else SFX.equip(kind); }
// 穿一件；已經穿著就脫掉。put＝拖到身上：一定是穿
function wear(slot, kind, put) {
  if (!canDress() || !SLOTS.includes(slot) || !ARMOR_PICK.includes(kind) || lack(slot + '-' + kind)) return; const to = !put && G.gear[slot] === kind ? 'none' : kind; G.info = slot; if (G.gear[slot] === to) return;
  G.gear[slot] = to; changed(to, slot);
}
function wearSet(kind) { if (!canDress() || !ARMOR_PICK.includes(kind) || kind !== 'none' && lack('set-' + kind)) return; G.info = 'body'; if (sameSet() === kind) return; for (const k of SLOTS) G.gear[k] = kind; changed(kind, 'body'); }
function setWeapon(k) { if (!canDress() || !WEAPON_ORDER.includes(k) || lack(k)) return; G.info = 'weapon'; if (G.gear.weapon === k) return; G.gear.weapon = k; changed(k, 'weapon'); if (G.state === 'cup') warmArena(); }
function openGear() { if (G.state !== 'title') return; if (G.tab !== 'gear') SFX.click(); G.tab = 'gear'; G.info = G.slot === 'weapon' ? 'weapon' : 'body'; }
function setSlot(k) { if (G.state !== 'title' || !TABS.includes(k)) return; G.tab = 'gear'; G.info = k === 'set' ? 'body' : k; if (G.slot !== k) { G.slot = k; SFX.click(); } }
// 主畫面：先在背景抓選到的那個模式要用的大圖
const warmHome = () => Hero.after(warmNext);
function warmNext() { const m = G.sel === 'cup' ? cupNow().mode : G.sel; if (G.sel === 'arena') { G.mode = 'arena'; warmArena(); } else if (m === 'joust') Joust.want((G.sel === 'cup' ? cupNow().opp : joOpp()).col).catch(() => { /* 出陣時會再試並提示 */ }); }
function setMode(v) { if (G.state !== 'title' || !HOME_MODES.includes(v)) return; G.info = 'mode'; if (G.sel === v) { if (G.tab !== 'mode') SFX.click(); G.tab = 'mode'; return; } G.tab = 'mode'; G.sel = v; SFX.click(); try { localStorage.setItem('kd-mode', v); } catch (e) { /* 存不了就下次從小賽程開始 */ } warmHome(); }
const HOME_MODES = ['cup', 'joust', 'arena'];
try { const m = localStorage.getItem('kd-mode'); if (HOME_MODES.includes(m)) G.sel = m; } catch (e) { /* 讀不到就用預設 */ }
// ---------- 小賽程：進度、存檔、流程 ----------
const cupList = () => { const k = G.cup.line.join(); if (cupList.k !== k) { cupList.k = k; cupList.v = cupStages(G.cup.line); } return cupList.v; };
const cupNow = () => cupList()[Math.min(G.cup.stage, 2)], champOn = () => G.inCup && G.cup.champ;
const arOpp = () => G.inCup ? cupNow().key : G.ar.opp, arEase = () => G.inCup ? G.cup.ease && !G.cup.champ : G.ar.ease, arWeapon = () => G.gear.weapon;
const joOpp = () => { const o = G.inCup ? cupNow().opp : OPPONENTS.find(q => q.key === G.ar.foe); return champOn() ? champOpp(o) : o; };      // 冠軍賽的長槍對手：同一位，但更準、會記習慣
const CUP_KEY = 'kd-cup', SEEN_KEY = 'kd-seen';
// line：這一屆三場的對手與順序；champ：這一屆是不是冠軍賽；mods：已裝的改造；offer：贏了還沒選的兩件；gold：金獎盃數；out：冠軍賽輸掉後的紀錄（止步第幾場、前面的比分），按「從頭挑戰」才清掉
// 存檔版本沿用 v1，只多了欄位：m4.1 以前的存檔沒有這些欄位，就當成固定賽程，已贏的場次會補選改造
const newCup = (old, o = {}) => ({ v: 1, stage: 0, tries: [0, 0, 0], log: [null, null, null], live: false, ease: old ? old.ease : true, weapon: G.gear.weapon, armor: old ? old.armor : 'medium', crowns: old ? old.crowns : 0,
  gold: old ? old.gold : 0, champ: false, line: CUP_LINE0.slice(), mods: [], offer: null, out: null, ...o });
// 冠軍賽輸一場，這次挑戰就結束：場次、改造、出場次數歸零，資格、獎盃、對手順序留著
const champOut = (C, txt) => newCup(C, { champ: true, line: C.line.slice(), out: { i: C.stage, won: C.log.slice(0, C.stage).map(l => l.txt), txt } });
const nextCup = champ => newCup(G.cup, { champ: !!champ, line: rollLine(G.cup.line) });
const owePick = () => G.cup.stage > 0 && G.cup.stage < 3 && G.cup.mods.length < G.cup.stage;
function saveCup() { try { localStorage.setItem(CUP_KEY, JSON.stringify(G.cup)); G.noSave = false; } catch (e) { G.noSave = true; } }
// 讀檔：每個欄位都檢查，有一項不對就整份不用，絕不讓壞掉的存檔卡住遊戲
function readCup(raw) {
  const o = JSON.parse(raw), int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
  if (!o || o.v !== 1 || !int(o.stage, 0, 3) || !Array.isArray(o.tries) || o.tries.length !== 3 || !o.tries.every(t => int(t, 0, 1e6)) || !Array.isArray(o.log) || o.log.length !== 3) throw new Error('存檔格式不對');
  const log = o.log.map((l, i) => i < o.stage ? { txt: String(l && l.txt || '勝').slice(0, 24), ease: !!(l && l.ease) } : null);
  const line = o.line === undefined ? CUP_LINE0 : Array.isArray(o.line) && CUP_LINES.find(l => l.join() === o.line.join()); if (!line) throw new Error('賽程不對');
  const real = (a, n) => Array.isArray(a) ? [...new Set(a)].filter(k => MOD_KEYS.includes(k)).slice(0, n) : [], mods = real(o.mods, Math.min(o.stage, 2)), offer = real(o.offer, 2).filter(k => !mods.includes(k));
  const out = o.champ && o.stage === 0 && o.out && int(o.out.i, 0, 2) ? { i: o.out.i, won: Array.from({ length: o.out.i }, (_, i) => String(o.out.won && o.out.won[i] || '勝').slice(0, 24)), txt: String(o.out.txt || '').slice(0, 24) } : null;
  const C = { v: 1, stage: o.stage, tries: o.tries.slice(), log, live: !!o.live && o.stage < 3, ease: !!o.ease, weapon: Object.hasOwn(WEAPONS, o.weapon) ? o.weapon : 'sword', armor: ARMOR_ORDER.includes(o.armor) ? o.armor : 'medium', crowns: int(o.crowns, 0, 1e6) ? o.crowns : 0,
    gold: int(o.gold, 0, 1e6) ? o.gold : 0, champ: !!o.champ, line: line.slice(), mods, offer: offer.length === 2 ? offer : null, out };
  // m5.1 以前的存檔沒有 out 欄位：停在冠軍賽「打過、還沒贏、也不是打到一半」就當作輸了，這次挑戰已結束
  return o.out === undefined && C.champ && !C.live && C.stage < 3 && C.tries[C.stage] > 0 ? champOut(C, '') : C;
}
function loadCup() {
  let raw = null;
  try { raw = localStorage.getItem(CUP_KEY); } catch (e) { G.noSave = true; }
  if (raw !== null) { try { G.cup = readCup(raw); G.cupRaw = true; return; } catch (e) { G.cupBad = true; try { localStorage.removeItem(CUP_KEY); } catch (_) { /* 刪不掉就蓋掉 */ } } }
  G.cup = newCup(null);
}
function readSeen() { try { const o = JSON.parse(localStorage.getItem(SEEN_KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
G.seen = readSeen();
function markSeen(ks) { for (const k of ks) G.seen[k] = 1; try { localStorage.setItem(SEEN_KEY, JSON.stringify(G.seen)); } catch (e) { /* 存不了就下次再提示 */ } }
loadCup(); loadGear(); loadPurse();
const cupStarted = () => G.cup.stage > 0 || G.cup.tries[0] > 0;
function openCup() {
  G.inCup = true; G.state = 'cup'; G.stateT = G.rt; G.A = null; G.coach = null; G.hint = ''; G.askReset = -9;
  G.scores = [0, 0]; G.history = []; G.round = 0; G.res = null; G.floats = []; G.particles = []; G.shake = G.flash = 0; G.hitStop = 0;
  G.playerArmor = fightArmor(); G.info = 'body'; G.warnT = -9; G.kb = null; G.fits = G.cup.mods.slice(); G.mod = modOf(G.fits);      // 這一場帶著的改造：冠軍賽一輸存檔就清空，但結果畫面上還是這幾件
  const st = cupNow(); G.mode = st.mode; if (G.cup.stage < 3) warmArena(); G.opp = st.opp;
  G.P = makeRider(PLAYER, 1, 'near'); G.O = makeRider(G.opp, -1, 'far'); G.P.armor = G.playerArmor; G.P.x = -6; G.O.x = 6; G.P.sp = G.O.sp = 0;
  if (G.cupBad) { G.cupBad = false; G.cupMsg = { bad: true, head: '上次的進度讀不到', txt: '存檔壞掉了，賽程從第一場重新開始。' }; saveCup(); }
  else if (G.cup.live) { G.cup.live = false; saveCup(); G.cupMsg = { head: '接續賽程', txt: '上次這一場沒打完，從這一場重新開始；前面的勝場都還在。' }; }
  if (owePick()) openRefit();
}
// 改造：贏一場（決賽除外）從兩件裡選一件。先點卡片、再按「裝上」，連點不會誤選；沒選就離開，下次回來還是同樣兩件
function openRefit() {
  const C = G.cup; if (!C.offer) { C.offer = rollOffer(C.line, C.stage, C.mods); saveCup(); }
  G.fitSel = null; G.state = 'refit'; G.stateT = G.rt;
}
function pickFit(k) { if (G.state === 'refit' && G.cup.offer.includes(k) && G.fitSel !== k) { G.fitSel = k; SFX.click(); } }
// 這一場用得到的改造；第一次真的發生作用時提示一次（good＝好處，false＝代價），同一屆不再重複
const fitsNow = () => G.inCup ? G.fits.filter(k => MODS[k].mode === G.mode) : [];
function fitUse(k, good = true) { if (G.fitShown[k] || !fitsNow().includes(k)) return; G.fitShown[k] = 1; saveFit(); G.fitPop = { k, good, t: G.rt }; }
const saveFit = () => { try { localStorage.setItem('kd-fit', Object.keys(G.fitShown).join()); } catch (e) { /* 存不了就只記在這次 */ } };
try { for (const k of (localStorage.getItem('kd-fit') || '').split(',')) if (Object.hasOwn(MODS, k)) G.fitShown[k] = 1; } catch (e) { /* 讀不到就當沒提示過 */ }
function takeFit() {
  const C = G.cup, k = G.fitSel; if (G.state !== 'refit' || !k) return;
  C.mods.push(k); delete G.fitShown[k]; saveFit(); C.offer = null; saveCup(); SFX.armed(); G.cupMsg = null; openCup();      // 賽程板最上面就列著改造，不再另外跳提示
}
function cupGo(champ) {
  if (G.cup.out) { G.cup.out = null; saveCup(); G.cupMsg = null; openCup(); return; }      // 從頭挑戰冠軍賽：回到第一場的賽程板
  if (G.cup.stage > 2) { G.cup = nextCup(champ); saveCup(); G.cupMsg = null; openCup(); return; }
  if (!dressed()) return; G.cupMsg = null; goFight();
}
// 還沒開打的那一屆可以改打冠軍賽或改回來（奪冠過一次才有）
function setChamp(on) { const C = G.cup; if (G.state === 'title') { if (C.crowns && !cupStarted() && !C.out && C.champ !== on) { C.champ = on; saveCup(); SFX.click(); } return; } if (G.state !== 'cup' || !C.crowns || cupStarted() || C.out || C.champ === on) return; C.champ = on; saveCup(); SFX.click(); G.cupMsg = null; openCup(); }
function cupReset() {          // 按兩次才清；還是同一屆，對手不換
  if (G.rt - G.askReset > 3) { G.askReset = G.rt; SFX.spurBad(); return; }
  G.cup = newCup(G.cup, { line: G.cup.line, champ: G.cup.champ }); saveCup(); SFX.drum(); G.cupMsg = { head: '賽程重新開始', txt: `從${cupNow().title}打起，改造也重新選。` }; openCup();
}
function cupStart() { if (!G.inCup) return; G.cup.tries[G.cup.stage]++; G.cup.live = true; G.cup.armor = G.playerArmor; G.cup.weapon = arWeapon(); saveCup(); }
// 一場打完馬上記錄（還沒按「繼續」就關掉也算數）。won：1 勝、0 平、-1 敗
function cupRecord(won, note) {
  const C = G.cup; if (!G.inCup || !C.live) return; C.live = false;
  const st = cupNow();
  if (won > 0) {
    C.log[C.stage] = { txt: note, ease: st.mode === 'arena' && arEase() }; C.stage++; if (C.stage > 2) { if (C.champ) C.gold++; else C.crowns++; }
    G.cupMsg = C.stage > 2 ? null : { win: true, head: `打贏${st.opp.short}！`, txt: `晉級${cupNow().title}，對手是${cupNow().opp.short}。` };
  } else if (won < 0 && C.champ) { G.cup = champOut(C, note); G.cupMsg = null; }
  else G.cupMsg = { lose: true, head: won < 0 ? `敗給${st.opp.short}` : `與${st.opp.short}平手，還不能晉級`, txt: `${C.champ ? '平手不算輸，這一場重新比過。' : '輸了不會淘汰，可以換裝備再戰。'}${st.tip}` };
  saveCup();
}
// 出陣：第一次用到的操作先看提示（賽程與單獨模式共用，看過一次就不再出現，可跳過）
function goFight() {
  G.playerArmor = fightArmor(); if (G.mode === 'arena' ? !Foot.ready() : !Joust.has(G.opp.col)) { loadArena(); return; }
  const start = () => { cupStart(); if (G.mode === 'arena') newBout(); else newMatch(); };
  const need = (G.mode === 'joust' ? ['joust'] : [...(ZN ? ZN.coach(false) : []), 'arena', ...(arWeapon() === 'hammer' ? ['hammer'] : []), ...(arOpp() === 'thorn' ? ['feint'] : [])]).filter(k => !G.seen[k]);
  if (!need.length) { start(); return; }
  G.coach = { keys: need, pages: need.flatMap(k => COACH[k].map(q => ({ ...q }))), i: 0, start }; G.state = 'coach'; G.stateT = G.rt;
}
// 擂台的圖：選到擂台時先在背景抓，出陣時還沒好就停在載入頁；失敗可以重試或返回
function warmArena() { if (G.mode === 'arena') Foot.load(Foot.needs()).catch(() => { /* 出陣時會再試並提示 */ }); }
function loadArena() {
  const ar = G.mode === 'arena', need = ar ? Foot.needs() : Joust.sheets(G.opp.col), had = k => ar ? Foot.IMG[k] : Joust.IMG[k], get = k => ar ? Foot.load([k]) : Joust.fetch(k);
  const q = G.loadArt = { n: need.filter(had).length, of: need.length, t: G.rt, fail: false, opp: G.opp.col };
  G.state = 'loading'; G.stateT = G.rt; const live = () => G.state === 'loading' && G.loadArt === q;
  Promise.all(need.map(k => get(k).then(() => { q.n++; }))).then(() => { if (live()) goFight(); }, () => { if (live()) q.fail = true; });
}
function coachNext(skip) {
  const c = G.coach; if (!c) return; SFX.click();
  if (!skip && ++c.i < c.pages.length) { G.stateT = G.rt; return; }
  markSeen(c.keys); G.coach = null; c.start();
}
function pickOppArmor() {
  const w = G.opp.armorW || { [G.opp.armor]: 1 };
  return ARMOR_ORDER[pickW(ARMOR_ORDER.map(k => w[k] || 0))];
}
function newMatch() {
  G.round = 0; G.scores = [0, 0]; G.history = [];
  G.opp = joOpp();
  G.oppArmor = pickOppArmor();
  G.stam = [G.mod.top, 1]; G.habit = rollHabit();
  newPass();
  setHerald(`傳令官：「${PLAYER.short}身穿${ARMORS[G.playerArmor].name}，${G.opp.short}身穿${ARMORS[G.oppArmor].name}！第一回合，就位！」`);
}

function pickShield() { const w = shieldOdds(G.history, G.habit, G.opp), k = Object.keys(w); return k[pickW(k.map(q => w[q]))]; }

function newPass() {
  G.P = makeRider(PLAYER, 1, 'near');
  G.O = makeRider(G.opp, -1, 'far');
  G.P.shield = G.playerShield;
  G.P.target = G.playerTarget;
  G.P.armor = G.playerArmor; G.O.armor = G.oppArmor;
  G.P.fat = Math.min(1, fatigueOf(G.stam[0]) + G.mod.jfat); G.O.fat = fatigueOf(G.stam[1]);
  G.O.shield = pickShield();
  G.O.tellK = 0;           // 起跑時盾掛在背後，衝鋒中段才亮出盾位
  G.O.sp = 0.3;
  G.res = null; G.contactT = null; G.strikeT = null;
  G.zoneT = null; G.armed = false; G.tapT = G.blockT = -9; G.blocked = 0;
  G.beat = 0; G.streak = 0; G.resultPanel = null; G.ff = false; G.spurMsg = '';
  G.particles = []; G.floats = [];
  G.state = 'ready'; G.stateT = G.rt;
  const rn = ROUND_NAMES[G.round] || ('加賽' + (G.round - 2));
  const fell = G.history.length ? G.history[G.history.length - 1].fell : [], up = fell[0] && fell[1] ? '兩位騎士都重新上馬' : fell[0] ? `${PLAYER.short}重新上馬` : fell[1] ? `${G.opp.short}重新上馬` : '';      // 落馬只扣分，不結束比賽
  setHerald(up ? `傳令官：「${rn}！${up}，就位！」` : `傳令官：「${rn}！${PLAYER.short} 對 ${G.opp.short}，就位！」`);
  G.hint = ''; G.clues = makeClues();
  SFX.drum();
}

// 賽前線索：第一回合是傳聞，之後是上一回合的事實加上他的脾氣。只說看得到的事，結論留給玩家
function makeClues() {
  const l = G.history[G.history.length - 1], h = G.habit, c = [];
  if (!l) { c.push(['盾', HABITS.shield[h.shield].say + '。'], ['槍', HABITS.aim[h.aim].say + '。']); }
  else {
    const w = readShield(G.history, h, G.opp).why, aimW = l.pShield, still = G.opp.study && same2(G.history, 'pShield'), held = k => k === 'none' ? '沒舉盾' : '舉' + POSTURES[k].name, nm = held(l.oShield);
    c.push(['盾', w === 'study' ? `你連兩回合都打${TARGETS[l.pTarget].name}，他記住了，這次多半護那裡。`
      : w === 'mirror' ? `上回合你打${TARGETS[l.pTarget].name}。白棘的習慣：你打過哪裡，他就先護哪裡。`
      : w === 'head' ? `上回合他${nm}，頭盔被你打個正著。他挨打的地方，下回合就想護住。`
      : w === 'body' ? `上回合他${nm}，${l.pZone === 'chest' ? '胸口' : '盾面'}被你打個正著。他挨打的地方，下回合就想護住。`
      : w === 'keep' ? `上回合他${nm}，沒吃虧還得了分。他順手就不愛換。`
      : `上回合他${nm}，一分都沒拿到。他一急就把盾甩到背後硬拚。`]);
    c.push(['槍', still ? `你連兩回合都${held(aimW)}，他看準了你露出來的地方。`
      : G.opp.style === 'thorn' ? `你上回合${held(aimW)}。他算準你會換，會打${aimW === 'low' ? '盾／胸' : '頭盔'}。` : `他記得你上回合${held(aimW)}，會找你露出來的地方打。`]);
  }
  const a = [];
  if (G.round === 0 && G.oppArmor !== 'medium') a.push(G.oppArmor === 'light' ? '他穿輕甲，扎實打中就容易落馬。' : '他穿重甲，難挑落馬，但槍容易斷在他身上（+2）。');
  if (G.O.fat > 0.05) a.push('他開始喘了，出槍會變亂。'); if (G.P.fat > 0.05) a.push('你也喘了，槍尖更晃。');
  if (a.length) c.push(['甲', a.join('')]);
  return c;
}

function aiDecide() {
  const O = G.O, post = POSTURES[O.shield];
  O.target = Math.random() < aiTargetP(G.history, G.habit, G.opp) ? 'head' : 'body';   // 起跑前就鎖定：記得你上回合的盾位
  let e = gauss() * G.opp.sigma * post.aiSigma * ARMORS[O.armor].aim * (1 + 0.8 * O.fat);
  if (Math.random() < 0.12) e += (Math.random() < 0.5 ? -1 : 1) * rand(0.12, 0.25); // 偶爾失手
  O.dt = e;
}

function setHerald(s) { G.herald = s; G.heraldT = G.rt; }

function startCharge() {
  G.P.shield = G.playerShield;
  G.P.target = G.playerTarget;   // 鎖定，衝鋒中不能改
  aiDecide();
  G.state = 'charge'; G.stateT = G.rt;
  G.t = 0; G.beat = 0; G.chargeT0 = G.rt;
  setHerald(`傳令官：「放馬！」（你鎖定：${TARGETS[G.P.target].name}）`);
  G.hint = '跟著蹄聲點「催馬」。看對手近景：前傾就早一點出槍，後仰就稍等。慢動作一到先停手，按鈕變紅再點「出槍」。';
  SFX.horn(); SFX.cheer(0.6);
}

function timingLine(dt) {
  if (dt === null || Math.abs(dt) > TIMING.miss) return null;
  const ms = Math.round(Math.abs(dt) / 0.45 * 1000 / 10) * 10;  // 換算成慢動作下的真實毫秒（約略）
  return Math.abs(dt) <= TIMING.perfect ? `出槍時機：正好（差 ${ms} 毫秒）` : `出槍時機：偏${dt < 0 ? '早' : '晚'} ${ms} 毫秒`;
}

function resolve(dtP) {
  const P = G.P, O = G.O;
  const postO = POSTURES[O.shield], postP = POSTURES[P.shield];
  // 雙方同一套規則：自己的盾位影響自己的出槍力量與晃動（wob 內已含 steady），對方盾位決定擋不擋得住、好不好挑落
  // 盔甲：攻方的馬速與重量決定力道；守方的盔甲決定好不好咬住、槍會不會斷、會不會落馬
  const op = judgeStrike(strikeInput({ target: P.target, shield: P.shield, armor: P.armor, sp: P.sp, dtE: dtP, mod: G.mod, wobV: wob(P, G.t) },
    O, G.rules, G.opp.short));
  const oo = judgeStrike(strikeInput({ target: O.target, shield: O.shield, armor: O.armor, sp: O.sp, dtE: O.dt, wobV: wob(O, G.t + 3) },
    { shield: P.shield, armor: P.armor, mod: G.mod }, G.rules, '你'));
  // 判定說明：對手的徵兆與你的出槍時機（教玩家下次怎麼讀）
  const tl = timingLine(dtP);
  op.lines.unshift(`對手${postO.name}（${postO.tell}）`);
  if (tl) op.lines.push(tl);
  if (dtP === null && !G.armed && G.blocked) op.lines.push('連點沒有停手，槍沒放出去');
  oo.lines.unshift(`${P.shield === 'none' ? '你沒舉盾' : '你舉' + postP.name}，他瞄準你的${TARGETS[O.target].name}`);
  G.res = { p: op, o: oo, rt: G.rt, spP: P.sp, spO: O.sp };
  P.couchTarget = 1; O.couchTarget = 1;
  const any = !op.miss || !oo.miss;
  G.hitStop = Joust.hit(op, oo);      // 停格長短看這一擊多重
  if (op.brk) fitUse('ash'); if (!oo.miss && !oo.foul && !oo.glance && !oo.unh) fitUse('saddle');
  if (op.brk || oo.brk || op.unh || oo.unh) SFX.cheer(1.2);
  else if (op.foul) SFX.boo();
  else if (any) SFX.cheer(0.7);
  if (!any) SFX.whoosh();
  // 傳令官即時喊話
  const p = op;
  let msg;
  if (p.unh) msg = '「落馬！' + G.opp.short + '被挑下馬背！」';
  else if (p.horse) msg = '裁判官：「違規！擊中馬匹！」';
  else if (p.foul) msg = '裁判官：「違規！槍尖低於腰帶！」';
  else if (p.brk) msg = '「槍斷了！漂亮的一擊！」';
  else if (p.miss) msg = p.q === 'early' ? '「放槍太早了！」' : p.q === 'late' ? '「出槍太遲！」' : '「落空！」';
  else if (p.glance) msg = p.pts > 0 ? '「擦過了！」' : '「偏滑了！」';
  else msg = `「命中${ZI[p.zone].name}！」`;
  if (oo.unh) msg += '　你落馬了！';
  else if (oo.foul) msg += '　對手違規！';
  setHerald('傳令官：' + msg);
  const a = G.scores[0] + op.pts, b = G.scores[1] + oo.pts, end = matchOver(G.round + 1, a, b); if (end) { payout(Math.sign(a - b)); cupRecord(Math.sign(a - b), `${a} 比 ${b}`); }      // 決勝的一擊當下就存檔，看動畫時重新整理也躲不掉
}
const matchOver = (n, a, b) => n >= 3 && a !== b || n >= 5;      // 三回合分出高下；同分加賽，最多五回合

// ---------- 更新 ----------
let lastT = 0;
function update(rdt) {
  if (window.KD && KD.paused) return;
  G.rt += rdt; if (G.state === 'arena') { updateArena(rdt); return; }
  for (let i = G.ff && G.res && G.state === 'charge' ? 4 : 1; i > 0; i--) { tick(rdt); if (!G.ff) break; }
}
function tick(rdt) {
  // 時間倍率
  let ts = 1;
  if (G.hitStop > 0) { G.hitStop -= rdt; ts = 0.03; }
  else if (G.state === 'charge') {
    if (!G.res && timeToContact() < ZONE_T) ts = 0.45;
    else if (G.res && G.rt - G.res.rt < 0.6) ts = 0.7;
  }
  G.ts = lerp(G.ts, ts, ts < G.ts ? 1 : 0.15);
  const dt = rdt * G.ts;
  G.t += dt;
  if (G.state === 'charge' && !G.res) stepCharge(dt);
  G.beatFlash *= Math.exp(-rdt * 8);
  Joust.update(rdt, dt);
  if (G.state === 'charge' && G.res && Joust.done()) finishPass();
}
// 衝鋒中的一步：馬速、對手亮盾、出槍區、節拍、接觸。撞擊之後的跑動只是演出，由 Joust 自己處理
function stepCharge(dt) {
  const P = G.P, O = G.O;
  if (P.sp < 0.45) P.sp += 0.12 * ARMORS[P.armor].spur * G.mod.jspur * dt; else P.sp -= 0.025 * dt;
  O.sp = Math.min(aiTopSp(G.opp, O.armor, O.fat), O.sp + 0.25 * ARMORS[O.armor].spur * dt);
  for (const r of [P, O]) r.x += riderV(r) * r.dir * dt;
  // 對手徵兆：衝鋒中段亮出盾位、身體前傾或後仰；無盾者提早壓下槍尖
  const ttc = timeToContact();
  const prog = chargeProg();
  O.tellK = smooth(TELL_A, TELL_B, prog);
  if (O.shield === 'none') O.couchTarget = Math.max(O.couchTarget, 0.55 * smooth(0.30, 0.50, prog));
  if (ttc < ZONE_T) { if (P.couchTarget < 0.6) P.couchTarget = 0.6; if (O.couchTarget < 0.6) O.couchTarget = 0.6; }
  if (ttc < Math.max(0, -O.dt) + 0.02 && O.couchTarget < 1) O.couchTarget = 1;
  // 出槍防誤觸：進區先鎖定，停手後才上膛（按鈕變紅、鈴聲、震動）
  if (G.zoneT === null && ttc < ZONE_T) { G.zoneT = G.rt; G.spurMsg = ''; SFX.brace(); buzz(40); }
  if (G.zoneT !== null && !G.armed && G.rt - G.zoneT >= ARM_LOCK && G.rt - G.tapT >= ARM_QUIET) {
    G.armed = true; G.armT = G.rt; SFX.armed(); buzz([25, 40, 25]);
  }
  // 馬蹄節拍
  const period = 1 / (1.5 + 1.3 * P.sp);
  const nb = G.beat + dt / period;
  if (Math.floor(nb) > Math.floor(G.beat) && ttc > ZONE_T) { SFX.hoof(0.7 + P.sp * 0.5); G.beatFlash = 1; }
  G.beat = nb;
  // 接觸：實際接觸時刻依對手姿勢提早（前傾）或延後（後仰縮在高盾後）
  if (G.contactT === null && ttc <= POSTURES[O.shield].shift) G.contactT = G.t;
  if (G.contactT !== null) {
    if (G.strikeT !== null) resolve(G.strikeT - G.contactT);
    else if (G.t - G.contactT > TIMING.edge * G.mod.jtime + 0.02) resolve(null);
  }
}

function timeToContact() {
  const P = G.P, O = G.O; if (!P) return 99;
  const gap = O.x - P.x - REACH;
  return gap / Math.max(0.1, riderV(P) + riderV(O));
}

function finishPass() {
  const r = G.res;
  const ptsP = r.p.pts, ptsO = r.o.pts;
  G.scores[0] += ptsP; G.scores[1] += ptsO;
  G.history.push({ p: ptsP, o: ptsO, pTarget: G.P.target, pShield: G.P.shield, oTarget: G.O.target, oShield: G.O.shield, fell: [r.o.unh, r.p.unh], pZone: r.p.glance || r.p.miss ? null : r.p.zone });
  // 體力：盔甲越重、馬催得越快，消耗越多；回合間休息回復一些
  G.stam[0] = stamAfter(G.stam[0], G.playerArmor, r.spP, G.mod);
  G.stam[1] = stamAfter(G.stam[1], G.oppArmor, r.spO);
  G.round++;
  G.state = 'result'; G.stateT = G.rt; G.ff = false;
  const over = matchOver(G.round, G.scores[0], G.scores[1]);
  G.resultPanel = { over };
  if (G.round >= 3 && !over) setHerald('傳令官：「比分相同，加賽一回合！」');
  else if (over) setHerald('傳令官：「比武結束，請聽宣判！」');
  else setHerald(`傳令官：「目前 ${G.scores[0]} 比 ${G.scores[1]}。」`);
  G.hint = '';
  SFX.drum();
}

// ---------- 輸入 ----------
function onAction() {
  initAudio();
  if (G.state === 'title') { if (G.rt - G.stateT < 0.25) return; goHome(); return; }
  if (G.state === 'cup') { if (G.rt - G.stateT < 0.35) return; SFX.click(); cupGo(); return; }
  if (G.state === 'refit') { if (G.rt - G.stateT < 0.45) return; takeFit(); return; }
  if (G.state === 'coach') { if (G.rt - G.stateT < 0.3) return; coachNext(false); return; }
  if (G.state === 'rules') { if (G.rt - G.stateT < 0.25) return; SFX.click(); closeRules(); return; }
  if (G.state === 'loading') { if (G.loadArt.fail) { SFX.click(); loadArena(); } return; }
  if (G.state === 'arena') { if (G.A.phase === 'over' && G.A.t - G.A.phT > 1.95) { SFX.click(); backOut(); } return; }
  if (G.state === 'ready') { if (G.rt - G.stateT > 0.35) startCharge(); return; }
  if (G.state === 'charge') {
    if (G.res) { if (Joust.canSkip()) G.ff = true; return; }      // 錯身之後點一下：快轉到結果
    G.tapT = G.rt;
    if (G.zoneT !== null || timeToContact() < ZONE_T) {
      if (G.strikeT !== null) return;
      if (!G.armed) { G.blocked++; G.blockT = G.rt; }   // 還沒上膛：是催馬的餘波，不算出槍
      else {
        G.strikeT = G.t; G.P.couchTarget = 1; SFX.whoosh();
        if (G.contactT !== null) resolve(G.strikeT - G.contactT);
      }
    } else spur();
    return;
  }
  if (G.state === 'result') {
    if (G.rt - G.stateT < 0.35) return;     // 剛出結果，避免衝鋒時的連點直接跳過
    if (G.resultPanel && G.resultPanel.over) { G.state = 'matchEnd'; G.stateT = G.rt; announceWinner(); }
    else { SFX.click(); SFX.whoosh(); G.state = 'turn'; Joust.wipe(newPass); }      // 花窗光掃過，換邊再來
    return;
  }
  if (G.state === 'matchEnd') { if (G.rt - G.stateT < 0.35) return; SFX.click(); backOut(); return; }
}
const backOut = () => { if (G.inCup) openCup(); else openTitle(); };      // 打完或中途返回：賽程回賽程板，單獨模式回主畫面
// Esc：回上一層、結果→繼續、終局→再戰
function onEscape() {
  if (G.state === 'cup' || G.state === 'refit') { SFX.click(); openTitle(); return; }
  if (G.state === 'coach') { const c = G.coach; G.coach = null; SFX.click(); if (c.replay) c.start(); else backOut(); return; }
  if (G.state === 'loading') { SFX.click(); backOut(); return; }
  if (G.state === 'rules') { SFX.click(); closeRules(); return; }
  if (G.state === 'arena') { onAction(); return; }
  if (G.state === 'result' || G.state === 'matchEnd') onAction();
}

function announceWinner() {
  const [a, b] = G.scores;
  if (a > b) { setHerald(`傳令官：「勝者——${PLAYER.short}！」`); SFX.horn(); SFX.cheer(1.3); }
  else if (b > a) { setHerald(`傳令官：「勝者——${G.opp.short}！」`); SFX.drum(); }
  else { setHerald('傳令官：「雙方平手，榮譽均分！」'); SFX.cheer(0.8); }
}

function spur() {
  const P = G.P;
  const frac = G.beat % 1;
  const late = frac, early = 1 - frac;
  const ok = late <= 0.3 || early <= 0.2;
  if (ok) {
    const k = ARMORS[P.armor].spur * G.mod.jspur * (1 - 0.5 * P.fat);    // 輕甲加速快；重甲與疲勞時催不動
    P.sp = Math.min(1, P.sp + (0.11 * (1 - P.sp) + 0.02) * k);
    G.streak++; fitUse('spurs');
    G.spurMsg = G.streak >= 3 ? `穩！×${G.streak}` : '穩！';
    SFX.spurGood();
  } else {
    P.sp = Math.max(0.2, P.sp - 0.06);
    G.streak = 0; G.spurMsg = '亂步！';
    SFX.spurBad();
  }
  G.spurMsgT = G.rt; Joust.spurFx(ok);
}

function setTarget(t) {
  if (G.state !== 'ready' || !TARGETS[t]) return;   // 衝鋒開始後鎖定，不能改
  if (G.playerTarget !== t) { G.playerTarget = t; G.P.target = t; SFX.click(); }
}
function toggleShield() {
  if (G.state !== 'ready') return;
  G.playerShield = SHIELD_ORDER[(SHIELD_ORDER.indexOf(G.playerShield) + 1) % SHIELD_ORDER.length];
  G.P.shield = G.playerShield; SFX.click();
}
function setShield(k) { if (G.state !== 'ready' || !POSTURES[k] || k === G.playerShield) return; G.playerShield = G.P.shield = k; SFX.click(); }

const inRect = (x, y, r) => r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
// 畫面上的按鈕都有 data-do；場上的（.now）按下去就算，選單的放開才算（可以捲動、可以反悔）
const DO = {
  act: onAction, esc: onEscape, rules: openRules, coach: replayCoach, skip: () => coachNext(true), reset: cupReset,
  mode: setMode, gear: openGear, slot: setSlot, wear: v => wear(...v.split('-')), set: wearSet, weapon: setWeapon, buy, target: setTarget, shield: setShield, opp: v => setAr('opp', v), ease: v => setAr('ease', v === '1'), foe: v => setAr('foe', v), fit: v => { if (G.rt - G.stateT > 0.35) pickFit(v); }, champ: v => setChamp(v === '1'), gold() { if (G.state === 'cup' && G.cup.stage > 2 && G.rt - G.stateT > 0.35) { SFX.click(); cupGo(true); } },
};
function doBtn(b) { initAudio(); const k = b.dataset.do; if (k === 'rules' || k === 'coach') SFX.click(); DO[k](b.dataset.v); }
let downAt = '';      // 按下時在哪一頁：放開時已經換頁就不算
$('app').addEventListener('pointerdown', e => {
  if (e.button > 0) return; downAt = G.state; G.kbOn = false;
  const b = e.target.closest('[data-do]');
  if (G.state === 'arena') {      // 擂台：盾與劍各認一指（單手輪流按、雙手同時按都可以）
    if (b) return; e.preventDefault(); try { $('app').setPointerCapture(e.pointerId); } catch (_) { /* 略過 */ }
    padDown(e.pointerId, e.clientX, e.clientY); return;
  }
  if (!e.isPrimary) return;       // 多指觸控只認第一指
  if (b && b.classList.contains('now')) { e.preventDefault(); doBtn(b); return; }
  if (['charge', 'result', 'matchEnd'].includes(G.state)) { e.preventDefault(); initAudio(); onAction(); }      // 衝鋒與結果：點哪裡都算
});
// 把裝備拖到騎士身上：移動超過 8 點才算拖，影子跟著手指；放在騎士身上就穿，放別處就收回；從身上拖出去就脫掉。拖過之後的那一次 click 不算點
let drag = null, dragged = false;
$('app').addEventListener('pointerdown', e => { dragged = false; const free = G.state === 'title' && e.isPrimary && !(e.button > 0), z = free && e.target.closest('[data-hit]'), b = free && e.target.closest('[data-drag]') || (z && G.gear[z.dataset.hit] !== 'none' ? { dataset: { drag: `off:${z.dataset.hit}-${G.gear[z.dataset.hit]}` } } : null); drag = b ? { b, id: e.pointerId, x: e.clientX, y: e.clientY, on: false } : null; });
function dropped(ok) { const d = drag; drag = null; if (!d || !d.on) return; Hero.ghost(null); if (!ok) return; const [a, v] = d.b.dataset.drag.split(':'); initAudio(); if (a === 'off') { if (!d.over) wear(v.split('-')[0], 'none', true); } else if (d.over) { if (a === 'wear') wear(...v.split('-'), true); else if (a === 'set') wearSet(v); else setWeapon(v); } }
$('app').addEventListener('pointermove', e => {
  if (drag && drag.id === e.pointerId) { if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.on = dragged = true; if (drag.on) drag.over = Hero.ghost(drag.b.dataset.drag, e.clientX, e.clientY); }
  padMove(e.pointerId, e.clientX, e.clientY);
});
$('app').addEventListener('pointerup', () => dropped(true)); $('app').addEventListener('pointercancel', () => dropped(false)); window.addEventListener('blur', () => dropped(false));
$('app').addEventListener('pointerup', e => padUp(e.pointerId));
$('app').addEventListener('pointercancel', e => padUp(e.pointerId, true));
$('app').addEventListener('click', e => { const z = !dragged && G.state === 'title' && e.target.closest('[data-hit]'); if (z) { initAudio(); setSlot(z.dataset.hit); return; } const b = e.target.closest('[data-do]'); if (b && !dragged && !b.classList.contains('now') && downAt === G.state) doBtn(b); });
window.addEventListener('keydown', e => {
  if (e.repeat) { if (G.state === 'arena') e.preventDefault(); return; }
  const k = e.key;
  if (G.state === 'arena' && arenaKey(k, true)) { e.preventDefault(); return; }
  const nav = G.state === 'title' || G.state === 'cup';
  if (k === 'Escape' || k === 'Esc') { e.preventDefault(); onEscape(); }
  else if (nav && (k === 'Tab' || /^Arrow/.test(k))) { e.preventDefault(); G.kbOn = true; UI.move(k === 'Tab' ? e.shiftKey ? 'Prev' : 'Next' : k.slice(5)); }
  else if (nav && (k === ' ' || k === 'Enter')) { e.preventDefault(); const b = G.kbOn && UI.focused(); if (b) doBtn(b); else onAction(); if (G.kb) G.kbOn = true; }
  else if (k === ' ' || k === 'Enter' || k === 'j' || k === 'J') { if (nav) return; e.preventDefault(); onAction(); }
  else if (nav && k >= '1' && k <= '6') { initAudio(); if (k < '5') wearSet(ARMOR_PICK[+k - 1]); else setWeapon(WEAPON_ORDER[+k - 5]); }
  else if (G.state === 'title') { initAudio(); if (k >= '7' && k <= '9') setMode(HOME_MODES[+k - 7]); else if (k === '0') openGear(); else if (k === 'h' || k === 'H') openRules(); else if (k === 'c' || k === 'C') setChamp(!G.cup.champ); }
  else if (G.state === 'cup') { if (k === 'h' || k === 'H') openRules(); else if (k === 'r' || k === 'R') { if (cupStarted() && G.cup.stage < 3) cupReset(); } else if (k === 'c' || k === 'C') { if (G.cup.stage > 2) DO.gold(); else setChamp(!G.cup.champ); } }
  else if (G.state === 'refit') { const o = G.cup.offer; if (k === '1' || k === '2') DO.fit(o[+k - 1]); else if (/^Arrow/.test(k)) { e.preventDefault(); DO.fit(o[o.indexOf(G.fitSel) === 0 ? 1 : 0]); } }
  else if (G.state === 'rules') { if (k === 'h' || k === 'H') replayCoach(); }
  else if (G.state === 'coach') { if (k === 's' || k === 'S') coachNext(true); }
  else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === '1') { e.preventDefault(); setTarget('head'); }
  else if (k === 'ArrowDown' || k === 's' || k === 'S' || k === '2') { e.preventDefault(); setTarget('body'); }
  else if (k === 'q' || k === 'Q') toggleShield();
});
window.addEventListener('keyup', e => { if (G.state === 'arena') arenaKey(e.key, false); });
window.addEventListener('blur', releaseAll);
for (const ev of ['contextmenu', 'dblclick', 'gesturestart']) document.addEventListener(ev, e => e.preventDefault());


// ---------- 主迴圈 ----------
const perf = { last: 0, n: 0, slow: 0 };
function frame(now) {
  requestAnimationFrame(frame);
  const rdt = clamp((now - lastT) / 1000, 0, 0.05); lastT = now;
  update(rdt); UI.frame(); Hero.frame();
  if (G.state === 'arena') drawArena(); else Joust.draw();
  // 長槍畫面連續 2 秒低於 45 格就把解析度降一階（只降一次）
  perf.n++; if (now - perf.last > 500) { const fps = perf.n * 1000 / (now - perf.last); perf.slow = G.state !== 'arena' && document.visibilityState === 'visible' && fps < 45 ? perf.slow + 1 : 0; if (perf.slow >= 4 && !Joust.J.lowQ && !KD.keepQ) { Joust.J.lowQ = true; layout(); Joust.draw(); } perf.n = 0; perf.last = now; }
}
// 載入畫面把素材抓齊後呼叫一次
function boot() {
  openTitle(); Joust.init(); layout(); initAudio();      // 音訊先建好，第一次建立要 100ms，不要卡在起跑那一刻
  window.addEventListener('resize', layout); window.addEventListener('orientationchange', () => setTimeout(layout, 120)); if (window.visualViewport) window.visualViewport.addEventListener('resize', layout);
  const m = new URLSearchParams(location.search).get('mode'); if (HOME_MODES.includes(m)) { G.sel = m; warmHome(); }
  update(0.001); UI.frame(); Joust.draw(); requestAnimationFrame(t => { lastT = perf.last = t; frame(t); });
}

// 自動測試用
window.KD = { G, LY, Joust, Foot, Hero, DO, onAction, onEscape, setTarget, setShield, wear, wearSet, setWeapon, setSlot, buy, payout, savePurse, PRICE, PRIZE, owns, cost, gearClass, classOf, setMode, toggleShield, readShield, readAim, timeToContact, chargeProg, judgeStrike, update, layout, ZONE_T, TIMING, POSTURES, ARM_LOCK, ARM_QUIET, AR, etaOf, parryWin, incoming, HIT_H, padDown, padUp, CUP_LINES, cupList, rollLine, rollOffer, readCup };
