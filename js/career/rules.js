'use strict';
// 騎士生涯的規則（只算規則，不碰畫面；網址帶 ?career=1 才載入）。tools/career-test.js、career-sim.js 直接讀這個檔案。
// 全部的數字都在最上面。用到 rules.js 的對手與賽程表、game.js 的 PRICE。
const Career = (() => {
const N = {
  WEEKS: 12, BIG: [4, 8, 12], GATE: 25,      // 大比武在哪幾週；第 12 週要多少名聲
  COIN: 40, FAME: 10, FOOD: 6,               // 開局的錢與名聲、每週食宿馬料
  TRAIN: 15, FULL: 5, STEP: 4, LATE: 2,      // 訓練費；一年前幾次練滿一級；一級分幾格；之後每次練幾格
  MAX: 5,                                    // 每項幾級；每級多少寫在 AB
  BOUT: { 1: [26, 3], 0: [13, 1], '-1': [6, 0] },      // 一般比武：勝、平、敗的 [錢, 名聲]
  CUP: { win: [30, 3], lose: [5, 0], top: [60, 8], last: [110, 8] },      // 大比武：每勝一場、輸了、連贏三場另加（第 12 週用 last）
  HURT: { win: 0.15, lose: 0.30 },           // 打完受傷的機會
  MEND: 0.5,                                 // 訓練、差事時輕傷好起來的機會
  // 沒傷、輕傷、重傷：stam 體力少幾成；擂台 poise 站穩多掉幾成；長槍 wob 槍尖多晃幾成、fall 多幾成落馬機會
  WOUND: { stam: [0, 0.08, 0.15], poise: [0, 0.14, 0.33], wob: [0, 0.6, 1.2], fall: [0, 0.8, 2] },
  FOUL: -2, OWE: -1, DARK: 10,               // 違規被抓、付不出食宿的名聲；名聲低於多少會有見不得光的差事
  // 遠征：一年幾週有（從 AT 裡抽，大比武那幾週和第一週沒有）、準備費、贏的 [錢, 名聲]、材料、打壞部位多幾個、受傷機會、輸了又受傷時直接重傷的機會
  HUNT: { AT: [2, 3, 5, 6, 7, 9, 10, 11], TIMES: [4, 6], FEE: 15, WIN: [35, 5], MAT: 2, BROKE: 1, HURT: { win: 0.20, lose: 0.50 }, BAD: 0.40 }, CRAFT: 4,
  FAME_MIN: -30, FAME_MAX: 99, LV_MAX: 14, QUIT: 5,      // QUIT：長槍跑到一半關掉，那一趟算對手得幾分
};
// 每一項：在擂台、長槍各幫什麼。[名稱, 短名, 每級多少]
const AB = {
  str:  { name: '力量', arena: ['出手傷害', '傷害', 0.025], joust: ['撞擊力道', '撞擊', 0.04] },
  con:  { name: '體魄', arena: ['站穩、體力', '站穩', 0.035], joust: ['不易落馬', '坐穩', 0.10] },
  ride: { name: '騎術', arena: ['站穩回得快', '回穩', 0.06], joust: ['馬速、槍尖穩', '馬速', 0.05], beast: ['龍的空檔更久', '空檔', 0.08] },      // 打龍時生命不會自己回，騎術改成繞得快、逼出來的空檔更久（出手快慢不能動，動作會對不上、和龍疊到）；其他三項和擂台一樣
  eye:  { name: '眼力', arena: ['看招、格擋時間', '看招', 0.04], joust: ['出槍時機', '出槍', 0.06] },
}, ABK = Object.keys(AB), HURT = ['沒有傷', '輕傷', '重傷'], START = ['head-light', 'body-light', 'legs-light', 'sword'], SLOT = ['head', 'body', 'legs'];
// 用龍的材料打的部件：只在生涯裡有效，一次帶一件。m 是倍率（欄位見 MOD0）；擂台、打龍、長槍哪裡有用，畫面照 pro、con 寫
const PARTS = {
  horn: { name: '角刃護手', from: '龍角', pro: '擂台、打龍傷害 +12%；長槍撞擊 +12%', con: '擂台、打龍挨打多掉 6%', m: { dmg: 1.12, jmass: 1.12, recv: 1.06 } },
  hide: { name: '鱗皮襯裡', from: '龍皮', pro: '擂台、打龍少掉 15%；長槍落馬 −25%', con: '出手傷害 −6%；長槍撞擊 −6%', m: { recv: 0.85, junh: 0.75, dmg: 0.94, jmass: 0.94 } },
}, PARTK = Object.keys(PARTS);
const lim = (v, a, b) => Math.max(a, Math.min(b, v)), int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
// ---------- 亂數：種子跟著存檔走，重開再選一次還是同樣的結果 ----------
function roll(s) { s.rng = s.rng + 0x6D2B79F5 | 0; let t = Math.imul(s.rng ^ s.rng >>> 15, 1 | s.rng); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const pick = (s, a) => a[Math.floor(roll(s) * a.length)], pickBy = (s, w) => { const k = Object.keys(w); let r = roll(s) * k.reduce((a, q) => a + w[q], 0); for (const q of k) if ((r -= w[q]) <= 0) return q; return k[k.length - 1]; };
// ---------- 能力與傷勢 → 戰鬥裡的倍率（欄位見 rules.js 的 MOD0） ----------
const lv = (s, k) => Math.min(N.MAX, Math.floor(s.ab[k] / N.STEP)), abOf = (k, m) => AB[k][m] || AB[k].arena, pct = (k, m, n) => Math.round(n * abOf(k, m)[2] * 1000) / 10, total = s => ABK.reduce((a, k) => a + lv(s, k), 0), MODES = ['arena', 'joust'];
const abTell = (k, n) => MODES.map(m => `${m === 'arena' ? '擂台' : '長槍'}${AB[k][m][0]} +${pct(k, m, n)}%`).join('、');
// look：對手起手的時間變長（看招），由 play.js 乘到對手身上；其他都是玩家自己的倍率
function mod(s, fits = []) {
  const m = modOf(fits), W = N.WOUND, h = s.hurt, [A, J] = MODES.map(q => Object.fromEntries(ABK.map(k => [k, 1 + AB[k][q][2] * lv(s, k)])));
  m.dmg *= A.str; m.recv *= (1 + W.poise[h]) / A.con; m.cap *= A.con; m.foot *= A.ride; m.parry *= A.eye; m.look = A.eye;
  m.jmass *= J.str; m.junh *= (1 + W.fall[h]) / J.con; m.jspeed *= J.ride; m.jsolid *= J.ride; m.wob *= (1 + W.wob[h]) / J.ride; m.jtime *= J.eye;
  m.top = 1 - W.stam[h]; m.jfat = W.stam[h]; if (s.part) for (const k in PARTS[s.part].m) m[k] *= PARTS[s.part].m[k]; return m;
}
function huntMod(s) { const m = mod(s); m.foot = 1; m.open = 1 + abOf('ride', 'beast')[2] * lv(s, 'ride'); return m; }
const pc = v => Math.round(v * 100) + '%';
// 這個傷在擂台或長槍會怎樣：畫面上照寫
const woundTell = (h, m) => { const W = N.WOUND; return !h ? '' : m === 'beast' ? `生命多掉 ${pc(W.poise[h])}` : m === 'arena' ? `站穩多掉 ${pc(W.poise[h])}` : `槍尖多晃 ${pc(W.wob[h])}、落馬 +${pc(W.fall[h])}`; };
// ---------- 對手：只看第幾年第幾週（見習或正式是玩家年初自己選的） ----------
const level = s => Math.min(N.LV_MAX, (s.year - 1) * 3 + ((s.week - 1) >> 1));
function foe(s) {      // heat 認真程度（整場固定）、g 力氣與體力多幾成；長槍：sig 出槍誤差倍率、sp 馬速倍率
  const n = level(s), e = s.ease; return { n, ease: e, heat: e ? -0.40 + 0.07 * n : -0.50 + 0.10 * n, g: 0.01 * n, sig: (e ? 1.35 : 1.10) * (1 - 0.03 * n), sp: (e ? 0.92 : 0.97) + 0.01 * n };
}
const foeMod = f => Object.assign({}, MOD0, { dmg: 1 + f.g, recv: 1 / (1 + f.g), cap: 1 + f.g });
// 龍：同樣只看第幾年第幾週，越後面越耐打、力氣越大。和 ?beast=dragon 那隻比：hp 生命幾成、tough 部位耐打幾成、dmg 力氣幾倍、wind 起手時間（大＝慢）
// 生涯裡的龍血少、力氣大：一場約半分鐘。血多、力氣小的話，新手幾乎沒機會、熟練的人穩贏
function dragon(s) {
  const n = level(s), e = s.ease, hp = 0.34 + 0.015 * n; return { n, ease: e, hp, tough: hp * 1.4, dmg: (e ? 2.25 : 3.22) * (1 + 0.01 * n), wind: e ? 1.18 : 1, age: n < 6 ? '年輕的' : n < 11 ? '成年的' : '老練的' };
}
const foeKeys = () => Object.keys(CUP_FOES), armorOf = (s, k) => pickBy(s, CUP_FOES[k].opp.armorW);
// ---------- 一年 ----------
function fresh(o = {}) {
  const s = { v: 1, rng: o.seed === undefined ? Math.random() * 4294967296 | 0 : o.seed | 0, year: 1, week: 1, end: null, ease: o.ease !== false, coin: N.COIN, fame: N.FAME, hurt: 0, ab: { str: 0, con: 0, ride: 0, eye: 0 }, trained: 0,
    gear: { head: 'light', body: 'light', legs: 'light', weapon: 'sword' }, own: START.slice(), names: [], past: [], used: [], log: [], news: null, st: { win: 0, lose: 0, good: 0, bad: 0, foul: 0, crown: 0, hunt: 0, hlose: 0 }, offer: null, cup: null, live: null,
    mat: 0, merit: 0, parts: [], part: '', hunt: [] };      // mat 材料、parts 打好的部件、part 帶著哪一件、hunt 今年哪幾週有遠征；merit 功勳留給以後的戰爭，現在不會變、畫面上也沒有
  s.hunt = huntWeeks(s); openWeek(s); return s;
}
// 今年哪幾週有遠征：用存檔的亂數另外抽，不動原本的順序；抽好就存起來，舊存檔讀進來時補抽也永遠是同一組
function huntWeeks(s) {
  const q = { rng: s.rng ^ 0x5D3A91 + s.year * 7919 }, L = N.HUNT.AT.slice(), [a, b] = N.HUNT.TIMES, n = a + Math.floor(roll(q) * (b - a + 1)), out = []; while (out.length < n) out.push(L.splice(Math.floor(roll(q) * L.length), 1)[0]); return out.sort((x, y) => x - y);
}
const big = s => N.BIG.includes(s.week), gated = s => s.week === N.WEEKS && s.fame < N.GATE, cupWeek = s => big(s) && !gated(s);
function openWeek(s) {      // 這一週有什麼：一進來就定好、存起來
  const last = s.offer && s.offer.key, key = pick(s, foeKeys().filter(k => k !== last)), dark = s.fame < N.DARK && roll(s) < 0.6, pool = q => ERRANDS.filter(e => !!e.dark === q && !s.used.includes(e.id)), L = pool(dark).length ? pool(dark) : pool(false).length ? pool(false) : ERRANDS.filter(e => !e.dark);
  s.offer = { key, armor: armorOf(s, key), errand: pick(s, L).id };
  s.cup = cupWeek(s) ? newCup(s) : null;
}
function newCup(s) { const line = pick(s, CUP_LINES).slice(); return { line, armor: line.map(k => armorOf(s, k)), stage: 0, mods: [], offer: null, won: [] }; }
const can = {
  train: s => !cupWeek(s) && s.coin >= N.TRAIN && ABK.some(k => canTrain(s, k)), bout: s => !cupWeek(s) && s.hurt < 2, errand: s => !cupWeek(s), rest: () => true, cup: s => cupWeek(s),
  hunt: s => !cupWeek(s) && s.hunt.includes(s.week) && s.hurt < 2 && s.coin >= N.HUNT.FEE,
};
const huntHere = s => !s.end && !cupWeek(s) && s.hunt.includes(s.week), huntNo = s => s.hurt > 1 ? '重傷不能去，先休養' : s.coin < N.HUNT.FEE ? `準備要 ${N.HUNT.FEE} 錢，還差 ${N.HUNT.FEE - s.coin}` : '';
const canTrain = (s, k) => s.ab[k] < N.MAX * N.STEP, gainOf = s => s.trained < N.FULL ? N.STEP : N.LATE, grow = (s, k, n) => { s.ab[k] = lim(s.ab[k] + n, 0, N.MAX * N.STEP); };
const fame = (s, n) => { const a = s.fame; s.fame = lim(a + n, N.FAME_MIN, N.FAME_MAX); return s.fame - a; }, coin = (s, n) => { const a = s.coin; s.coin = Math.max(0, a + n); return s.coin - a; };
const heal = s => { const h = s.hurt; if (h > 1) s.hurt = 1; else if (h && roll(s) < N.MEND) s.hurt = 0; return h > 1 ? '重傷好轉成輕傷' : !h ? '' : s.hurt ? '輕傷還沒好' : '輕傷好了'; };      // 訓練、差事：重傷好成輕傷，輕傷有一半機會好；休養一定全好
// 過一週：記一筆、付食宿。錢不夠就賒帳：扣光、名聲 −1，不會欠債
function pass(s, k, head, lines) {
  const owe = s.coin < N.FOOD; if (owe) { s.coin = 0; fame(s, N.OWE); } else s.coin -= N.FOOD;
  s.log.push({ w: s.week, k, t: head }); s.news = { w: s.week, k, head, lines: [...lines, owe ? `食宿付不清，先賒帳：名聲 ${N.OWE}` : `食宿馬料 −${N.FOOD} 錢`] };
  s.week++; if (s.week > N.WEEKS) { s.week = N.WEEKS; s.offer = null; s.cup = null; s.end = ending(s); if (!s.names.includes(s.end)) s.names.push(s.end); } else openWeek(s); return s.news;
}
const sg = n => n >= 0 ? '+' + n : '−' + -n, gains = o => [o.coin ? `錢 ${sg(o.coin)}` : '', o.fame ? `名聲 ${sg(o.fame)}` : ''].filter(Boolean).join('、');
function train(s, k) {
  if (s.end || !can.train(s) || !canTrain(s, k)) return null; const a = lv(s, k), n = gainOf(s); s.coin -= N.TRAIN; grow(s, k, n); s.trained++; const b = lv(s, k), h = heal(s);
  return pass(s, 'train', `練${AB[k].name}`, [b > a ? `${AB[k].name}升到 ${b} 級：${abTell(k, b)}` : `${AB[k].name}進步一半，再練一次就升級`, `訓練費 −${N.TRAIN} 錢`, ...(h ? [h] : [])]);
}
function rest(s) { if (s.end || s.live || s.cup && s.cup.stage) return null; const h = s.hurt, c = cupWeek(s); s.hurt = 0; return pass(s, 'rest', c ? '沒去大比武，留在城裡養傷' : '休養一週', [h ? HURT[h] + '全好了' : '好好睡了幾天']); }
// 差事：成功機會＝基本＋對應能力每級一成，畫面上照寫
const errandOf = s => ERRANDS.find(e => e.id === s.offer.errand), chance = (s, o) => o.p === undefined ? 1 : lim(o.p + 0.1 * lv(s, o.by), 0, 0.95);
const optOk = (s, o) => s.coin >= (o.need || 0);
// 選之前就寫出來的收穫與風險：[成了會怎樣, 不成會怎樣（一定成就是空字串）]
const tell = o => [o.ok, o.no].map(r => !r ? '' : [r.coin ? `${sg(r.coin)} 錢` : '', r.fame ? `名聲 ${sg(r.fame)}` : '', r.ab ? `${AB[r.ab].name}長一點` : '', r.hurt ? '受傷' : ''].filter(Boolean).join('、') || '白忙一場');
function errand(s, i) {
  if (s.end || !can.errand(s) || !(i === 0 || i === 1) || !optOk(s, errandOf(s).opts[i])) return null; const e = errandOf(s), o = e.opts[i], ok = o.p === undefined || roll(s) < chance(s, o), r = ok ? o.ok : o.no, c = coin(s, r.coin || 0), f = fame(s, r.fame || 0), h = heal(s);
  if (r.hurt) s.hurt = Math.min(2, s.hurt + r.hurt); if (r.ab) grow(s, r.ab, 1); if (o.good) s.st.good++; if (o.bad) s.st.bad++; s.used.push(e.id);
  return pass(s, 'errand', r.deed, [r.say, gains({ coin: c, fame: f }) || '沒拿到錢', ...(r.ab ? [`${AB[r.ab].name}長了一點`] : []), ...(r.hurt ? [`受了${HURT[s.hurt]}`] : h ? [h] : [])]);
}
// ---------- 比武 ----------
const keyNow = s => s.cup ? s.cup.line[s.cup.stage] : s.offer.key, armorNow = s => s.cup ? s.cup.armor[s.cup.stage] : s.offer.armor, fits = s => s.cup ? s.cup.mods : [];
const canFight = s => !s.end && !(s.live && s.live.mode === 'beast') && (s.cup ? !s.cup.offer : can.bout(s));
// 開打：先記下「正在打」。live.in＝這一回合（這一趟）已經開始，這時關掉就算輸掉它
function start(s) {
  if (!canFight(s)) return null; const k = keyNow(s), m = CUP_FOES[k].mode; if (s.live) return s.live;
  return s.live = m === 'arena' ? { mode: m, in: false, round: 0, downs: [0, 0], log: [], wear: null, stam: null, foul: 0 } : { mode: m, in: false, round: 0, scores: [0, 0], hist: [], stam: null, habit: null, foul: 0 };
}
// ---------- 遠征 ----------
// 真的站到龍面前才付準備費。live.in＝已經開打，這時離開就算輸；還沒開打就離開，回來不用再付
function startHunt(s) { if (s.live) return s.live.mode === 'beast' ? s.live : null; if (s.end || !can.hunt(s)) return null; s.coin -= N.HUNT.FEE; return s.live = { mode: 'beast', in: false }; }
const spoils = n => N.HUNT.MAT + (n ? N.HUNT.BROKE : 0);
function finishHunt(s, won, broke = 0, txt = '') {
  if (!s.live || s.live.mode !== 'beast') return null; s.live = null; const H = N.HUNT, was = s.hurt, hit = roll(s) < (won ? H.HURT.win : H.HURT.lose), bad = roll(s) < H.BAD, name = '鐵喉龍'; let L = [];
  if (won) { const c = coin(s, H.WIN[0]), f = fame(s, H.WIN[1]), m = spoils(broke); s.mat = Math.min(99, s.mat + m); s.st.hunt++; L = [`錢 ${sg(c)}、名聲 ${sg(f)}、材料 +${m}`]; } else { s.st.hlose++; L = [txt || '空手回來']; }
  grow(s, 'con', 1); if (hit) s.hurt = was || !won && bad ? 2 : 1;
  return pass(s, 'hunt', won ? `獵到${name}` : `敗給${name}`, [...L, `${AB.con.name}進步`, ...(!hit ? [] : [s.hurt < 2 ? '受了輕傷' : was ? '傷上加傷：重傷' : '受了重傷'])]);
}
// 材料打部件：打好直接帶上；一次帶一件，隨時能換
const canCraft = (s, k) => !s.end && !s.live && Object.hasOwn(PARTS, k) && !s.parts.includes(k) && s.mat >= N.CRAFT;
function craft(s, k) { if (!canCraft(s, k)) return false; s.mat -= N.CRAFT; s.parts.push(k); s.part = k; return true; }
function wearPart(s, k) { if (s.end || s.live || k && !s.parts.includes(k)) return false; s.part = k; return true; }
const jOver = (n, a, b) => n >= 3 && a !== b || n >= 5;
// 重開時結清：正在打的那一回合算倒地一次；正在跑的那一趟算 0 比 5。打過的都照算。回傳 { won, txt }＝這一場已經結束，null＝接著打
function settle(L) {
  if (!L.in) return null; if (L.mode === 'beast') return { won: -1, txt: '' }; L.in = false; L.cut = true;
  if (L.mode === 'arena') { L.downs[0]++; L.round++; L.log.push({ fallen: 0, foul: false, t: 0 }); if (L.downs[0] < AR.DOWNS && L.round < AR.ROUNDS) return null; const [a, b] = L.downs, w = L.wear ? L.wear.map(q => q.head + q.chest + (q.leg || 0)) : [0, 0]; return { won: a !== b ? (a < b ? 1 : -1) : Math.abs(w[0] - w[1]) < 0.1 ? 0 : w[0] < w[1] ? 1 : -1, txt: `倒地 ${b} 比 ${a}` }; }
  L.scores[1] += N.QUIT; L.round++; L.hist.push({ p: 0, o: N.QUIT, pTarget: 'body', pShield: 'low', oTarget: 'body', oShield: 'low', fell: [true, false], pZone: null }); const [a, b] = L.scores; return jOver(L.round, a, b) ? { won: Math.sign(a - b), txt: `${a} 比 ${b}` } : null;
}
// 一場打完：won 1 勝、0 平、-1 敗；當下就入帳、受傷、過週（大比武贏了還有下一場就先不過週）
function finish(s, won, txt, foul = 0) {
  if (!s.live || s.live.mode === 'beast') return null; s.live = null; const k = keyNow(s), F = CUP_FOES[k], C = s.cup, name = F.opp.short, out = [], was = s.hurt, hit = roll(s) < (won > 0 ? N.HURT.win : N.HURT.lose); let c = 0, f = 0;
  if (hit) s.hurt = Math.min(2, s.hurt + 1); if (won > 0) s.st.win++; else if (won < 0) s.st.lose++; if (foul) { s.st.foul++; f += N.FOUL; }
  const hurtTxt = !hit ? [] : [was ? '傷上加傷：重傷' : '受了輕傷'], foulTxt = foul ? [`違規被抓，名聲 −${-N.FOUL}`] : [];
  const q = F.mode === 'joust' ? 'ride' : 'str'; grow(s, q, 1);      // 每打一場長一格：長槍長騎術、擂台長力量，輸贏都算
  if (!C) {
    const [a, b] = N.BOUT[won]; c = coin(s, a); f += b; f = fame(s, f);
    return pass(s, 'bout', `${won > 0 ? '打贏' : won < 0 ? '敗給' : '打平'}${name}`, [txt, gains({ coin: c, fame: f }), `${AB[q].name}進步`, ...foulTxt, ...hurtTxt]);
  }
  if (won === 0) { fame(s, f); return s.news = { w: s.week, k: 'cup', head: `和${name}打平`, lines: ['大比武平手不算，這一場重新比過', ...foulTxt, ...hurtTxt] }; }
  const last = s.week === N.WEEKS, [a, b] = won > 0 ? N.CUP.win : N.CUP.lose; c = a; f += b;
  if (won > 0) {
    C.won.push(txt); C.stage++;
    if (C.stage < 3) { c = coin(s, c); f = fame(s, f); C.offer = rollFit(s, C); return s.news = { w: s.week, k: 'cup', win: true, head: `打贏${name}`, lines: [txt, gains({ coin: c, fame: f }), ...foulTxt, ...hurtTxt] }; }
    const [x, y] = last ? N.CUP.last : N.CUP.top; c += x; f += y; s.st.crown++; if (last) s.st.champ = true;
  }
  c = coin(s, c); f = fame(s, f); const n = C.won.length;
  return pass(s, 'cup', won > 0 ? `${last ? '年終' : ''}大比武三連勝，奪冠` : `大比武止步第 ${n + 1} 場`, [`${won > 0 ? '最後打贏' : '敗給'}${name}　${txt}`, gains({ coin: c, fame: f }), ...foulTxt, ...hurtTxt]);
}
function rollFit(s, C) {      // 贏一場給兩件改造，和小賽程一樣：只給後面還用得到的
  const left = C.line.slice(C.stage).map(k => CUP_FOES[k].mode), pool = m => MOD_KEYS.filter(k => MODS[k].mode === m && !C.mods.includes(k)), J = left.includes('joust') ? pool('joust') : [], R = left.includes('arena') ? pool('arena') : [], one = a => a.splice(Math.floor(roll(s) * a.length), 1)[0];
  return J.length && R.length ? [one(J), one(R)] : (q => [one(q), one(q)])(J.length ? J : R);
}
function takeFit(s, k) { const C = s.cup; if (!C || !C.offer || !C.offer.includes(k)) return false; C.mods.push(k); C.offer = null; return true; }
// ---------- 店 ----------
const worth = s => s.own.reduce((a, k) => a + (PRICE[k] || 0), 0);
function buy(s, k) { if (s.end || s.live || !Object.hasOwn(PRICE, k) || s.own.includes(k) || s.coin < PRICE[k]) return false; s.coin -= PRICE[k]; s.own.push(k); return true; }
// ---------- 年底 ----------
// 由上往下，第一個符合的就是；最後一種一定符合
const HUNTED = 3, ENDS = [
  { id: 'crown', name: '石冠城冠軍', need: '年終大比武連贏三場', ok: s => !!s.st.champ, say: '最後一名對手倒下時，石冠城的鐘響了三遍。領主親手替你繫上藍綬帶。從今天起，別人報自己的名字之前，會先問你來了沒有。' },
  { id: 'black', name: '惡名黑騎士', need: '名聲掉到 0 以下', ok: s => s.fame <= 0, say: '你把盾面塗黑，省得別人認出來。付得起錢的人都知道去哪裡找你；其他人看到你的馬，會先把門關上。' },
  { id: 'hunter', name: '獵龍騎士', need: `一年獵到 ${HUNTED} 條龍`, ok: s => s.st.hunt >= HUNTED, say: '你把第三支斷角掛上城門，賣魚的婆婆收了攤，說今天不做生意，要看你。峽谷裡的火光，只有你敢走近。' },
  { id: 'ranger', name: '受人敬愛的遊俠', need: '名聲 40 以上，幫過 3 次忙', ok: s => s.fame >= 40 && s.st.good >= 3, say: '你沒有城堡，可是走到哪個村子都有人留一盞燈。孩子們搶著牽你的馬，老人把最靠近爐火的位子讓給你。' },
  { id: 'master', name: '城堡武術教頭', need: '四項能力合計 5 級', ok: s => total(s) >= 5, say: '城堡的隊長看了你一整年的苦練，把新兵都交給你。清晨的操場上，三十把木劍跟著你的口令起落。' },
  { id: 'rich', name: '自立門戶的騎士', need: '裝備加存款滿 250 錢', ok: s => worth(s) + s.coin >= 250, say: '一年前你只有一身舊皮甲。現在你有自己的甲冑、自己的馬房，門口掛著自己的盾。有兩個年輕人來問，能不能跟著你。' },
  { id: 'poor', name: '還在路上的窮騎士', need: '其他都沒達到', ok: () => true, say: '年終的雪落下來，你數了數錢袋，又把它繫緊。馬還在，劍還在，路也還在。明年開春，石冠城外照樣會吹號角。' },
];
const ending = s => ENDS.find(e => e.ok(s)).id, endOf = id => ENDS.find(e => e.id === id);
// 可以帶走的：買來的裝備或打好的部件，合起來一件；材料不能帶。有一級以上的能力一項。再來一年：錢、名聲、傷都從頭，對手高三級
const carryGear = s => [...s.own.filter(k => !START.includes(k)), ...s.parts], carryAb = s => ABK.filter(k => lv(s, k) > 0);
function again(s, g, a, ease = s.ease) {
  if (!s.end) return null; const n = fresh({ seed: s.rng, ease }); n.year = s.year + 1; n.names = s.names.slice(); n.past = [...s.past, { year: s.year, end: s.end, win: s.st.win, crown: s.st.crown, fame: s.fame }].slice(-30);
  if (s.parts.includes(g)) { n.parts.push(g); n.part = g; } else if (carryGear(s).includes(g)) { n.own.push(g); const [p, q] = g.split('-'); if (q) n.gear[p] = q; else n.gear.weapon = g; } if (carryAb(s).includes(a)) n.ab[a] = N.STEP; n.hunt = huntWeeks(n); n.offer = null; openWeek(n); return n;
}
// ---------- 讀檔：每一項都檢查；看不懂就回傳 null，由外面決定怎麼辦 ----------
function read(raw) {
  let o; try { o = JSON.parse(raw); } catch (e) { return null; } if (!o || o.v !== 1) return null;
  const all = [...START, ...Object.keys(PRICE)], ks = Object.keys(CUP_FOES), arm = a => ARMOR_ORDER.includes(a), str = (t, n) => String(t === undefined || t === null ? '' : t).slice(0, n).replace(/[<>&"]/g, ''), clean = L => Array.isArray(L) ? L : [];
  if (!int(o.rng, -4294967296, 4294967296) || !int(o.year, 1, 999) || !int(o.week, 1, N.WEEKS) || !int(o.coin, 0, 1e6) || !int(o.fame, N.FAME_MIN, N.FAME_MAX) || !int(o.hurt, 0, 2) || !o.ab || !ABK.every(k => int(o.ab[k], 0, N.MAX * N.STEP)) || !int(o.trained, 0, 99)) return null;
  const own = [...new Set([...START, ...clean(o.own).filter(k => all.includes(k))])], g = o.gear || {}, gear = { weapon: own.includes(g.weapon) && WEAPONS[g.weapon] ? g.weapon : 'sword' }; for (const p of SLOT) gear[p] = own.includes(p + '-' + g[p]) || g[p] === 'none' ? g[p] : 'light';
  const E = id => ENDS.some(e => e.id === id), T = o.st || {}, cnt = v => int(v, 0, 999) ? v : 0;
  const s = { v: 1, rng: o.rng | 0, year: o.year, week: o.week, end: E(o.end) ? o.end : null, ease: !!o.ease, coin: o.coin, fame: o.fame, hurt: o.hurt, ab: Object.fromEntries(ABK.map(k => [k, o.ab[k]])), trained: o.trained, gear, own, names: [...new Set(clean(o.names).filter(E))], past: clean(o.past).filter(p => p && int(p.year, 1, 999) && E(p.end)).map(p => ({ year: p.year, end: p.end, win: cnt(p.win), crown: cnt(p.crown), fame: int(p.fame, -30, 99) ? p.fame : 0 })).slice(-30),
    used: clean(o.used).filter(id => ERRANDS.some(e => e.id === id)), log: clean(o.log).filter(l => l && int(l.w, 1, N.WEEKS)).slice(0, N.WEEKS).map(l => ({ w: l.w, k: ['train', 'bout', 'errand', 'rest', 'cup', 'hunt'].includes(l.k) ? l.k : 'rest', t: str(l.t, 40) })), news: o.news && Array.isArray(o.news.lines) ? { w: cnt(o.news.w), k: str(o.news.k, 8), ...(o.news.win ? { win: true } : {}), head: str(o.news.head, 40), lines: o.news.lines.slice(0, 8).map(l => str(l, 80)) } : null,
    st: { win: cnt(T.win), lose: cnt(T.lose), good: cnt(T.good), bad: cnt(T.bad), foul: cnt(T.foul), crown: cnt(T.crown), hunt: cnt(T.hunt), hlose: cnt(T.hlose), ...(T.champ ? { champ: true } : {}) }, offer: null, cup: null, live: null, mat: cnt(o.mat), merit: cnt(o.merit), parts: PARTK.filter(k => clean(o.parts).includes(k)), part: '', hunt: [] };
  if (s.parts.includes(o.part)) s.part = o.part;
  const hw = [...new Set(clean(o.hunt))].filter(w => N.HUNT.AT.includes(w)).sort((x, y) => x - y); s.hunt = hw.length >= N.HUNT.TIMES[0] && hw.length <= N.HUNT.TIMES[1] ? hw : huntWeeks(s);      // 第 2 階段以前的存檔沒有這一項：補抽
  if (s.end) return s; const f = o.offer, C = o.cup, L = o.live;
  if (!f || !ks.includes(f.key) || !arm(f.armor) || !ERRANDS.some(e => e.id === f.errand)) return null; s.offer = { key: f.key, armor: f.armor, errand: f.errand };
  if (C) { const m = clean(C.mods).filter(k => MOD_KEYS.includes(k)), q = clean(C.offer).filter(k => MOD_KEYS.includes(k)), l = clean(C.line); if (!CUP_LINES.some(x => x.join() === l.join()) || clean(C.armor).length !== 3 || !C.armor.every(arm) || !int(C.stage, 0, 2)) return null; s.cup = { line: l.slice(), armor: C.armor.slice(), stage: C.stage, mods: m.slice(0, 2), offer: q.length === 2 ? q : null, won: clean(C.won).slice(0, 2).map(t => str(t, 24)) }; }
  if (L && L.mode === 'beast') { if (s.cup || !s.hunt.includes(s.week)) return null; s.live = { mode: 'beast', in: !!L.in }; }
  else if (L) {
    const m = CUP_FOES[keyNow(s)].mode, two = (a, f) => Array.isArray(a) && a.length === 2 && a.every(f), num = v => typeof v === 'number' && v >= 0 && v <= 1, base = { mode: m, in: !!L.in, round: L.round, foul: cnt(L.foul), ...(L.cut ? { cut: true } : {}) }; if (L.mode !== m || !int(L.round, 0, 5)) return null;
    if (m === 'arena') { if (!two(L.downs, v => int(v, 0, 1)) || L.round > 2) return null; s.live = { ...base, downs: L.downs.slice(), log: clean(L.log).slice(0, 3).map(l => ({ fallen: int(l && l.fallen, -1, 1) ? l.fallen : -1, foul: !!(l && l.foul), t: +(l && l.t) || 0 })), wear: two(L.wear, w => w && ['head', 'chest', 'leg'].every(k => num(w[k]))) ? L.wear.map(w => ({ head: w.head, chest: w.chest, leg: w.leg })) : null, stam: two(L.stam, num) ? L.stam.slice() : null }; }
    else { if (!two(L.scores, v => int(v, -99, 99)) || !Array.isArray(L.hist) || L.hist.length !== L.round) return null; const H = L.habit; s.live = { ...base, scores: L.scores.slice(), stam: two(L.stam, num) ? L.stam.slice() : null, habit: H && HABITS.shield[H.shield] && HABITS.aim[H.aim] ? { shield: H.shield, aim: H.aim } : null,
      hist: L.hist.map(h => ({ p: h.p | 0, o: h.o | 0, pTarget: h.pTarget === 'head' ? 'head' : 'body', pShield: SHIELD_ORDER.includes(h.pShield) ? h.pShield : 'low', oTarget: h.oTarget === 'head' ? 'head' : 'body', oShield: SHIELD_ORDER.includes(h.oShield) ? h.oShield : 'low', fell: [!!(h.fell && h.fell[0]), !!(h.fell && h.fell[1])], pZone: ['head', 'chest', 'shield', 'shoulder'].includes(h.pZone) ? h.pZone : null })) }; }
  }
  return s;
}
return { PARTS, PARTK, HUNTED, abOf, huntMod, dragon, huntHere, huntNo, startHunt, finishHunt, spoils, canCraft, craft, wearPart, huntWeeks, N, AB, ABK, HURT, START, ENDS, fresh, mod, lv, pct, abTell, woundTell, total, level, foe, foeMod, big, gated, cupWeek, can, canTrain, gainOf, train, rest, errand, errandOf, optOk, tell, chance, keyNow, armorNow, fits, canFight, start, settle, finish, takeFit, buy, worth, ending, endOf, carryGear, carryAb, again, read, roll, openWeek };
})();
