'use strict';
// 試玩版（?trial=1）的流程：家族的兩句話 → 一鍵穿好 → 長槍 → 黑砧 → 鐵柵奪冠 → 橋出事 → 趕到橋頭下馬 → 守橋三波（沒有衝陣） → 結尾。排在最後載入。
// 比武、擂台、守橋、打龍全用原本的；這裡只管：先後順序、邊打邊教、每一頁少寫一點字、靜音與離開、結果碼。守橋和龍的程式走到那裡才載入（它們一載入就會改掉擂台的設定）。
// 存檔在 save.js、結果碼在 code.js。遊戲不送出任何資料。
(() => {
const { btn, page, port, card, oppArt, cells } = UI.kit, T = TSave.t, save = TSave.save, app = $('app'), go = st => { G.state = st; G.stateT = G.rt; };
const X = () => window.KD.War || null;      // 守橋的程式載好才有
let HB = null, lastRt = 0, seg = -1, keepT = 0;

// ============================================================
// 故事（全部原創，不寫年份）
// ============================================================
const OATH = '等最後一個人回家，才放下劍';
const STORY = {
  open: `你家世代守著隼渡橋，祖先留下一把劍，和一句沒完成的誓言：「${OATH}。」<br>今天，你帶著這把劍，到石冠城比武。`,
  call: ['橋出事了', '獎盃還沒拿穩，信差就衝進場：「紅枝軍要過隼渡橋！」<br>村裡的人正往對岸逃，橋快守不住了。'],
  brief: '你趕到橋頭，下了馬。同伴在兩岸遠處放箭，中間由你守。<br>村裡的人還在過橋，你要替他們爭取時間。',
  held: ['橋守住了', '天亮時，紅枝軍退了，村裡的人都過了橋。<br>最後一個走回家的，是你。<br>原來誓言等的「最後一個人」，就是守橋的人。'],
  left: { 1: ['你讓出了橋', '你擋下一波，換來半個晚上，村裡的人躲進了山裡。<br>橋讓出去了，劍還在你手上。誓言還沒有完。'], 2: ['你讓出了橋', '你擋下兩波，最後一輛車也過了橋，你才轉身。<br>紅枝軍沒有追上來。橋，改天再拿回來。'] },
  lost: [['你倒在橋頭', '可是紅枝軍也停了一下，老人和孩子趁那一下過了橋。<br>家裡的人回頭把你扶起來，劍還握在你手裡。'], ['你擋下一波才倒下', '那段時間，村裡一半的人過了橋。<br>有人撿起你的劍，站到你前面。守橋的人沒有斷。'], ['你擋下兩波才倒下', '橋上只剩紅枝軍的隊長。他看了你一眼，收起劍，帶人走了。<br>橋還在，誓言也還在。']],
};
const whole = t => t.replace(/最後一個人/g, '<span class="nb">$&</span>'), lines = t => whole(t).split('<br>').map(q => `<p class="tstory">${q}</p>`).join('');      // 一句一段，折行才不會只剩一個字
const ending = () => T.end === 'held' ? STORY.held : T.end === 'left' ? STORY.left[Math.max(1, Math.min(2, T.now || T.held || 1))] : STORY.lost[Math.min(2, T.now || 0)];
const ask1 = [['1', '想'], ['2', '不一定'], ['3', '不想']], ask2 = [['1', '長槍'], ['2', '擂台'], ['3', '守橋'], ['4', '操作'], ['5', '看不懂在幹嘛'], ['6', '沒有卡住']];

// ============================================================
// 開場設定：裝備都算自己的、一律見習、原本的操作頁都不出現（長槍留一頁，改短）
// ============================================================
for (const k of allGear()) G.own[k] = 1; G.ar.ease = true; G.ar.won = true; G.cup.ease = true; G.cup.champ = false; G.sel = 'cup';
const hush = () => { for (const k in COACH) if (k !== 'joust') G.seen[k] = 1; }; hush();
COACH.joust = [{ t: '按鈕亮就催馬，變紅再出槍', d: '馬蹄每響一聲，按鈕就亮一下，這時點，馬會加速。慢動作一到先停手，按鈕變紅、圓環收緊，再點一下。', k: '催馬和出槍都按空白鍵', f: 'lance' }];
payout = () => {}; setChamp = () => {}; setMode = () => {}; cupReset = () => {}; openRules = () => {}; replayCoach = () => {}; Object.assign(DO, { rules() {}, coach() {}, mode() {}, champ() {}, gold() {}, reset() {}, gear() {}, slot() {}, wear() {}, set() {}, weapon() {}, buy() {}, opp() {}, ease() {}, foe() {} });
const far = n => { if (n > T.far) { T.far = n; save(); } };
// 對手的本事（只在三場比武）：守橋載入後照原本的
const brain0 = arenaBrain; arenaBrain = (k, ez, ch) => { const b = brain0(k, ez, ch), e = !X() && TSave.EASY[k]; return e ? { ...b, ...e } : b; };
const say0 = setHerald; setHerald = t => say0(t.replace('見習賽！', '鐵欄之戰！'));
const secs = dt => (Math.abs(dt) / 0.45).toFixed(2) + ' 秒';      // 換算成慢動作裡感覺到的秒數
timingLine = dt => dt === null || Math.abs(dt) > 0.5 ? null : Math.abs(dt) <= TIMING.perfect ? '出槍時機：正好' : `出槍時機：${dt < 0 ? '早' : '晚'}了 ${secs(dt)}`;

// ============================================================
// 三場比武
// ============================================================
const STAGE = ['長槍', '黑砧', '鐵柵']; let again = false;
const rec0 = cupRecord; cupRecord = (won, note) => { if (G.inCup && G.cup.live && won <= 0) { T.loss[G.cup.stage]++; save(); } rec0(won, note); };
const start0 = cupStart; cupStart = () => { if (G.inCup) { seg = G.cup.stage; far(seg + 1); } start0(); };
const cup0 = openCup; openCup = () => {
  T.at = 'cup'; L = null; cup0(); if (G.cup.stage > 2) { T.at = 'call'; far(4); go('tcall'); SFX.horn(); save(); return; }
  if (G.state === 'refit' && (G.cup.stage === 1 || G.cup.mods.length)) G.state = 'cup';      // 還沒打過擂台就選擂台的東西會亂選：打完第一場擂台才選一件
  if (!G.cup.stage) G.mod = { ...G.mod, jtime: TSave.EASY.JTIME }; const m = G.cupMsg; if (again && m && m.lose && G.state === 'cup') { again = false; G.cupMsg = null; goFight(); return; } again = false;
};
const tell0 = makeClues; makeClues = () => tell0().filter(q => q[0] !== '甲');      // 起跑前只有盾、槍兩條
const wise = () => [readShield(G.history, G.habit, G.opp).s === 'high' ? 'body' : 'head', readAim(G.history, G.habit, G.opp) === 'head' ? 'high' : 'low'];
const pass0 = newPass; newPass = () => { if (!G.history.length) runs = []; [G.playerTarget, G.playerShield] = wise(); pass0(); if (!T.lance) G.O.shield = readShield(G.history, G.habit, G.opp).s; };      // 預設的打法跟著線索走；這輩子的第一趟，線索一定說中
const ride0 = startCharge; startCharge = () => { ride0(); if (!T.lance) G.O.dt = 0.14; spurred = false; G.hint = '按鈕一亮就點「催馬」，變紅再點「出槍」。'; };
let spurred = false; const spur0 = spur; spur = () => { spur0(); spurred = true; if (!G.streak) G.spurMsg = G.beat % 1 < 0.5 ? '太晚了，一亮就點' : '太早了，等它亮'; };
const herald0 = setHerald; setHerald = t => herald0(t.replace(/「.*身穿.*！第一回合/, '「第一回合').replace(/（你鎖定[^）]*）/, ''));
let runs = []; const judge0 = resolve; resolve = dt => { judge0(dt); const q = G.res; runs.push({ dt, sp: q.spP, hit: !q.p.miss && !q.p.foul, hurt: !q.o.miss && q.o.pts > 0, at: G.O.target, sh: G.playerShield, mash: dt === null && !G.armed && G.blocked }); q.p.lines = q.p.lines.filter(l => !/^對手.*（|^出槍時機：正好/.test(l)); q.o.lines = q.o.lines.slice(1); };      // 結果只留「發生什麼事」
let open = false; DO.topen = () => { if (G.state === 'ready') { open = !open; SFX.click(); } };
const bout0 = newBout; newBout = () => { bout0(); if (!X() && G.inCup) { const A = G.A; A.f[1].tell = A.f[1].tell0 *= TSave.EASY.TELL[arOpp()] || 1; if (soft()) { const { recv, foot, dmg } = TSave.SOFT, f = A.f[1]; f.mod = { ...f.mod, recv: f.mod.recv * recv, foot: f.mod.foot * foot, dmg: f.mod.dmg * dmg }; T.soft = 1; save(); setHerald(TIRED + '這一場比較好打倒。'); } tally(); if (!T.arena) L = lesson(); } };
// 連輸兩場以後的黑砧：弱一點，只弱這一次（save.js 的 SOFT）。說成是他累了，不是你不行
const TIRED = '黑砧連打了好幾場，也累了，', soft = () => G.inCup && !X() && G.cup.stage === 1 && T.loss[1] >= TSave.SOFT.after;

// 場上的字讓開靜音和離開鈕，也不貼到邊（畫面震動時會放大一點）。違規刺臉在比武裡先收起來：三場都用不到，少一個要解釋的按鈕；守橋才有
const foul0 = doFoul; let foulT = -9; doFoul = () => { if (X()) { foulT = G.rt; foul0(); } };
// 頭上跳出的字：排好之後只要碰到任何一個按鈕或狀態牌，就搬到最近的空位。m＝多留的空隙（畫面震動時會位移、放大）
const wall = () => [...tb.children, ...['a0', 'a1', 'amid', 'gback', 'foul', 'zsw', 'padG', 'padA', 'tles'].map($)].map(e => e && e.getBoundingClientRect()).filter(r => r && r.width);
function room(x, y, w, h, m) {
  const S = LY.scene, L = S.x + w + m, R = S.x + S.w - w - m, B = wall(), xs = [x], ys = [y], bad = (a, b) => B.some(r => a + w > r.left - m && a - w < r.right + m && b + h > r.top - m && b - h < r.bottom + m); if (!bad(x, y) && x >= L && x <= R) return [x, y];
  for (const r of B) { xs.push(r.left - m - w - 1, r.right + m + w + 1); ys.push(r.top - m - h - 1, r.bottom + m + h + 1); } let best = [clamp(x, L, Math.max(L, R)), y], bc = 1e9; for (const a0 of xs) for (const b of ys) { const a = clamp(a0, L, Math.max(L, R)), c = Math.abs(a - x) + Math.abs(b - y); if (c < bc && b - h > S.y && b + h < S.y + S.h && !bad(a, b)) { bc = c; best = [a, b]; } } return best;
}
const near = (fn, m = () => 6 + G.shake * 2.2) => () => { const l0 = label, k = m(); label = (c, s, x, y, fs, ...z) => { if (!(LY.intent && s === LY.intent.s)) { c.font = `700 ${fs}px ${FONT}`;[x, y] = room(x, y, c.measureText(s).width / 2 + 3, fs * 0.55, k); } l0(c, s, x, y, fs, ...z); }; try { fn(); } finally { label = l0; } };
drawArenaFloats = near(drawArenaFloats);
const place1 = placeIntent; placeIntent = () => { place1(); const b = LY.intent, S = LY.scene; if (b && !(G.A && G.A.grp)) { const m = portrait ? 16 : 28; b.x = clamp(b.x, S.x + m, Math.max(S.x + m, S.x + S.w - b.w - m)); }; if (b && !(G.A && G.A.grp)) for (const [e, side] of [[tb, 1], [$('a0'), 0], [$('a1'), 0]]) { const R = e.getBoundingClientRect(); if (R.width && b.x < R.right + 6 && b.x + b.w > R.left - 6 && b.y < R.bottom + 12 && b.y + b.h > R.top - 6) { if (side) b.x = R.right + 10; else b.y = R.bottom + 14; } } if (b && L && L.say) b.y = Math.min(b.y, $('tles').getBoundingClientRect().top - b.h - 8); };
const threat1 = drawThreat; drawThreat = () => { const t0 = toS; if (!(G.A && G.A.grp)) toS = (x, y) => { const q = t0(x, y); if (y === 0) q[0] = clamp(q[0], LY.scene.x + 66, LY.scene.x + LY.scene.w - 66); return q; }; try { threat1(); } finally { toS = t0; } };

// ============================================================
// 邊打邊教：對手等你做對一次才繼續（時間停住），隨時可以略過
// ============================================================
let L = null; const lesson = () => ({ i: 0, sent: false, wait: 0.5, say: null, good: '' });
const P = (touch, desk) => TOUCH ? touch : desk, cellN = { high: ['高盾', 'W'], low: ['中盾', 'S'], leg: ['低盾', 'X'] };
const LESSON = [['block', 'head', 1], ['block', 'chest', 1], ['block', 'leg', 1], ['hit', '', 2], ['parry', 'head', 3], ['counter', '', 3]];
const SEE = { hammer: { head: '錘舉過頭＝要打頭', chest: '錘收腰後＝要打身', leg: '錘放低＝要打腿' }, sword: { head: '劍舉過頭＝要打頭', chest: '劍尖指著你＝要刺身', leg: '劍放低＝要砍腿' } };
const brainA = brainStep; brainStep = (A, i) => { if (L && i === 1 && A === G.A) { const f = A.f[1], b = f.b; b.bt = b.def = null; b.feint = 0; f.guard = null; return; } brainA(A, i); };
const stepA = stepArena; stepArena = (A, dt) => { if (L && A === G.A && teach(A, dt)) return; stepA(A, dt); if (L && A.phase === 'fight') A.left = AR.ROUND_T; };
const show = (a, b) => { L.say = [a, b]; };
function teach(A, dt) {      // 回傳 true＝時間停住
  if (A.phase !== 'fight') return false; const me = A.f[0], op = A.f[1], [k, at] = LESSON[L.i], h = at && HIT_H[at];
  if (L.wait > 0) { L.wait -= dt; return false; } L.good = '';
  if (k === 'hit') { show('換你打', P(`點一下「${arWeapon() === 'hammer' ? '錘' : '刺'}身」`, '按 J，或用滑鼠點右下的「刺身」')); me.stam = Math.max(me.stam, 0.3); return false; }
  if (k === 'counter') { if (me.st === 'idle' && op.st === 'parried') T.parry = 1; show('準時放＝格擋<u>，一直舉＝擋下</u>', P('馬上點「反擊！」', '馬上按 J，或點「反擊！」')); return me.st === 'idle' && op.st === 'parried'; }
  const hold = P(`按住「${cellN[h][0]}」`, `按住 ${cellN[h][1]}，或用滑鼠按住「${cellN[h][0]}」`);
  if (!attacking(op)) { show(SEE[op.weapon][at], hold); if (op.st === 'idle' && me.st === 'idle') { pressAttack(A, 1, at); op.hold = false; } return false; }
  op.hold = false; const right = me.guard === h, p = op.st === 'swing' ? 1 : op.t / op.dur, let0 = k === 'parry' && me.parryH === h && A.t - me.parryT < parryWin(me); if (let0) { show('放得好！', ''); return false; }
  if (p >= 0.5 && !right) { show(SEE[op.weapon][at], hold); L.held = true; if (me.st !== 'idle') toIdle(A, me); return true; }
  if (right && L.held) { L.held = false; me.guardT = Math.min(me.guardT, A.t - 0.25); me.heldT = Math.min(me.heldT, A.t - 0.3); me.parryT = -9; }      // 停住的時間不算，剛舉好的盾馬上有用
  if (k === 'block') { show(right ? '對，按著別放' : SEE[op.weapon][at], right ? '' : hold); return false; }
  if (right && etaOf(op) <= 0.17) { show('就是現在！', P('放開盾', `放開 ${cellN[h][1]}`)); me.heldT = Math.min(me.heldT, A.t - 0.3); return true; } show(right ? '圓環收緊就放開<u>，他會站不穩</u>' : '再擋一次，這次學反擊', right ? '先按著……' : hold); return false;
}
// 教學時兩個人和圓環都要整個在畫面裡（直式原本的鏡頭會跟著一邊跑）：鏡頭先退到裝得下，再擺在中間
const goalT = camGoal; camGoal = () => {
  const g = goalT(); if (!L || !portrait || !G.A || G.A.phase !== 'fight') return g; const A = G.A, [s, x, rest] = g, V = G.V.f, o = A.f[1], p = Foot.pt(V[0], o.target)[0], lo = Math.min(-1.66, camSpan(0) - 0.06, attacking(o) ? p - 0.25 - clamp(etaOf(o) / 1.5, 0, 1) * 0.62 : 0), hi = Math.max(1.74, -camSpan(1) + 0.14, V[1].x + 0.66);
  const z = Math.max(rest * 0.746, Math.min(s, LY.scene.w / (hi - lo))); return [z, clamp((lo + hi) / 2, -0.4, 0.66), rest];
};
function pass(t) { L.i++; L.say = null; L.good = t; L.wait = LESSON[L.i] && LESSON[L.i][0] === 'counter' ? 0 : 0.9; L.held = false; if (!LESSON[L.i]) done(); }
function done(skip) {      // 教完：兩邊都回到滿的，對手才開始認真打
  const A = G.A, [me, op] = A.f; L = null; tally(); T.arena = 1; if (skip) T.skip = 1; save(); if (A.phase !== 'fight') return; for (const f of A.f) { f.poise = 1; f.stam = f.mod.top; f.wear = { head: 0, chest: 0, leg: 0 }; f.limp = 0; }
  if (op.st !== 'idle' && op.st !== 'rec') toIdle(A, op); op.b.next = A.t + 1.4; op.b.raw = 0; op.b.seen = me.atkId; A.left = AR.ROUND_T; tipMsg(skip ? '先打倒他兩次就贏' : '學會了！把他的「站穩」打空兩次就贏'); SFX.horn();
}
// 被打中時說一句錯在哪。盾和手的樣子要記「打中之前」的，打中之後就被打開了
let was = {}; const stepB = stepArena; stepArena = (A, dt) => { const f = A.f[0]; if (A === G.A) { was = { g: f.guard, st: f.st, at: f.parryT, h: f.parryH, t: A.t }; if (S && A.phase === 'fight') { S.t += dt; if (S.blk >= 0) { if (A.t - S.blk > 0.35) S.blk = -1; else if (!f.guard) { S.late++; S.blk = -1; } } } } stepB(A, dt); };
// ---------- 輸了以後說一句「這一場最該改的事」：全部由這一場真的發生的事算出來 ----------
// S：這一場的帳。miss＝三個部位各有幾次沒舉對盾，early、late＝放盾太早、太晚（擋下之後才放），busy＝自己出手時挨打，shot＝出手幾次
let S = null; const tally = () => { S = { t: 0, miss: { head: 0, chest: 0, leg: 0 }, hurt: 0, early: 0, late: 0, busy: 0, block: 0, parry: 0, back: 0, hit: 0, shot: 0, blk: -1 }; };
function note(e) {
  if (!S || L) return; const k = e.k; if (e.i === 1) { if (k === 'hit') { S.hit++; if (e.counter) S.back++; } return; } if (k === 'wind') S.shot++; else if (k === 'parry') S.parry++; else if (k === 'block') { S.block++; S.blk = G.A.t; }
  else if (k === 'hit') { S.hurt++; const h = HIT_H[e.target]; if (was.g && was.g !== h) S.miss[e.target]++; else if (!was.g) { if (was.h === h && was.t - was.at < 0.7) S.early++; else if (/^(wind|charge|swing|rec|beat)$/.test(was.st)) S.busy++; else if (/^(idle|step)$/.test(was.st)) S.miss[e.target]++; } }
}
function advice(A) {
  const q = S; if (!q) return ''; const at = Object.keys(q.miss).reduce((a, b) => q.miss[b] > q.miss[a] ? b : a), ham = A.f[1].weapon === 'hammer', say = { head: '打頭', chest: ham ? '打身' : '刺身', leg: '打腿' }[at], jab = ham ? '錘' : '劍', full = A.log.filter(l => l.fallen < 0).length, hitBtn = P(arWeapon() === 'hammer' ? '點「錘身」' : '點「刺身」', '按 J');
  const C = [      // [分量：大約等於挨了幾下或少打了幾下, 說的話]；挑最重的一件
    [full ? (q.t / 4 - q.hit) * (full > 1 ? 1 : 0.6) : 0, `${q.hit ? `你平均 ${Math.round(q.t / q.hit)} 秒才打中一下` : '你一下都沒打中'}，他的「站穩」會自己補回來。擋完就${hitBtn}。`],
    [q.miss[at], `他${say}，打中你 ${q.miss[at]} 次，你都沒舉對盾。看到「${ZN.NAME[at].replace('打身', say)}」就按住「${cellN[HIT_H[at]][0]}」。`],
    [q.busy, `你出手時被他打中 ${q.busy} 次。看到他舉起${jab}，先舉盾，擋完再打。`],
    [q.early, `你放盾太早 ${q.early} 次。先按著，等圓環收緊變黃再放。`],
    [q.parry > 1 ? (q.parry - q.back) * 0.9 : 0, `你格擋了 ${q.parry} 次，只反擊 ${q.back} 次。看到「反擊！」馬上點下去。`],
    [q.late > 1 ? q.late * 0.25 : 0, `你放盾太晚 ${q.late} 次，只是擋下。圓環一變黃就放，他會站不穩。`],
    [q.block * 0.15 + 0.1, q.block ? `你擋下 ${q.block} 次，格擋 ${q.parry} 次。圓環變黃時放開盾，他會站不穩。` : '按住左邊的盾就能擋，圓環變黃時放開，他會站不穩。'],
  ]; return C.reduce((a, b) => b[0] > a[0] ? b : a)[1];
}
function adviceLance() {
  const n = runs.length; if (!n) return ''; const none = runs.filter(r => r.dt === null), D = runs.filter(r => r.dt !== null), off = D.filter(r => Math.abs(r.dt) > TIMING.perfect), e = off.filter(r => r.dt < 0), l = off.filter(r => r.dt > 0), W0 = e.length >= l.length ? e : l, avg = W0.reduce((a, r) => a + Math.abs(r.dt), 0) / (W0.length || 1), ms = secs(avg), hurt = runs.filter(r => r.hurt && (r.sh === 'none' || (r.at === 'head') !== (r.sh === 'high'))), slow = D.reduce((a, r) => a + r.sp, 0) / (D.length || 1);
  if (none.length && none.length >= W0.length) return none.some(r => r.mash) ? `有 ${none.length} 趟槍沒放出去：慢動作一到先停手，等按鈕變紅再點「出槍」。` : `有 ${none.length} 趟沒出槍：按鈕變紅、圓環合攏就點「出槍」。`;
  if (W0.length) return W0 === e ? `${n} 趟裡有 ${e.length} 趟出槍太早，平均早 ${ms}。等圓環合攏再點「出槍」。` : `${n} 趟裡有 ${l.length} 趟出槍太晚，平均晚 ${ms}。圓環一合攏就點「出槍」。`;
  if (hurt.length) return `他打中你 ${hurt.length} 趟，你的盾都沒擋在那裡。起跑前先看「槍」那條線索。`;
  return slow < 0.6 ? '出槍很準，但馬太慢。按鈕每亮一下就點一次「催馬」。' : '出槍很準，這次是運氣。再來一次。';
}
const tie = (t, re) => t.replace(re, '<span class="nb">$&</span>'), hint = (t, s) => t ? `<div class="thint"><b>${tie(t, /[^，。：]?「[^」]*」[。，]?/g)}</b>${s ? `<em>${tie(s, /[^，。]+[，。]/g)}</em>` : ''}</div>` : '';      // 引號裡的按鈕名字不從中間斷行
const why = e => { const h = HIT_H[e.target], he = '他' + (e.target === 'head' ? '打頭' : e.target === 'leg' ? '打腿' : e.W === 'hammer' ? '打身' : '刺身'); return was.g && was.g !== h ? `${he}，你舉${cellN[was.g][0]}` : was.g ? '' : was.h === h && was.t - was.at < 0.7 ? '放盾太早了，圓環收緊那一刻才放' : /^(wind|charge|swing|rec|beat)$/.test(was.st) ? `${he}，你正在出手，來不及舉盾` : /^(idle|step)$/.test(was.st) ? `${he}，你沒舉${cellN[h][0]}` : ''; };
const event0 = arenaEvent; arenaEvent = e => {
  if (G.inCup && !X()) note(e); event0(e); if (!L && e.i === 0 && G.A && !G.A.beast) { if (e.k === 'hit' && !e.broke && G.A.phase === 'fight') { const s = why(e); if (s) tipMsg(s); } else if (e.k === 'parry' && !T.parry) { T.parry = 1; save(); tipMsg('準時放開是格擋，他站不穩，快反擊！'); } }
  if (!L) return; const k = LESSON[L.i][0]; G.V.tipT = -9;
  if (k === 'block' && e.i === 0 && (e.k === 'block' || e.k === 'parry')) pass('擋住了！'); else if (k === 'hit' && e.i === 1 && (e.k === 'hit' || e.k === 'block')) pass('打中了！'); else if (k === 'parry' && e.i === 0 && e.k === 'parry') pass('格擋！'); else if (k === 'parry' && e.i === 0 && e.k === 'block') { L.wait = 0.6; L.say = null; L.good = '擋住了，再試一次'; } else if (k === 'counter' && e.i === 1 && e.k === 'hit') pass('漂亮！');
};
// 長槍的第一趟：圓環快合攏時停住，等他停手、變紅、點下去
const ride1 = stepCharge; let lanceMsg = null; stepCharge = dt => {
  if (!T.lance && !spurred && G.zoneT === null && G.beat >= 1 && G.beat % 1 < 0.2) { G.hitStop = Math.max(G.hitStop, 0.03); lanceMsg = ['按鈕亮起來了', P('點「催馬」，馬會加速', '按空白鍵催馬，馬會加速')]; return; }      // 第一下催馬：停在該點的那一刻
  if (!T.lance && G.zoneT !== null && G.strikeT === null && G.contactT === null && timeToContact() <= POSTURES[G.O.shield].shift + 0.035) {
    G.hitStop = Math.max(G.hitStop, 0.03); if (!G.armed && G.rt - G.zoneT >= ARM_LOCK && G.rt - G.tapT >= ARM_QUIET) { G.armed = true; G.armT = G.rt; SFX.armed(); buzz([25, 40, 25]); }
    lanceMsg = G.armed ? ['圓環合攏了，就是現在！', P('點「出槍」', '按空白鍵出槍')] : ['先停手', '手離開，等按鈕變紅']; return;
  }
  lanceMsg = null; if (!T.lance && G.strikeT !== null) { T.lance = 1; save(); } ride1(dt);
};

// ============================================================
// 趕回家：守橋
// ============================================================
const WARJS = ['rules', 'view', 'play', 'group-rules', 'waves', 'trio', 'group'].map(k => `js/war/${k}.js`), script = src => new Promise((ok, no) => { const e = document.createElement('script'); e.src = src + '?v=' + BUILD; e.onload = ok; e.onerror = () => { e.remove(); no(new Error(src)); }; document.head.appendChild(e); }); let got = 0, load = null;
function fetchJs(list, have, set, title, next) { load = { title, n: 0, of: list.length, fail: false, retry: () => fetchJs(list, have, set, title, next) }; const q = load; go('tload'); (async () => { for (let i = have(); i < list.length; i++) { await (typeof list[i] === 'string' ? script(list[i]) : list[i]()); set(i + 1); q.n = i + 1; } })().then(() => { if (G.state === 'tload' && load === q) next(); }, () => { q.fail = true; }); }
// 守橋的石橋、紅枝軍的配色，都是「抓圖的時候」換上的；比武用過的中庭、頭像、對手早就抓好了，不丟掉就會一直用舊的。所以：先清掉，再把橋和頭像都抓到，才進守橋；抓不到就停在這一頁，可以重試
const real = async (n, fn) => { await fn(); if (!WarView.got[n]) throw new Error(n); };
const MARCH = [() => Chop.forget(), ...WARJS, async () => { await Promise.allSettled([Foot.load(['portraits']), Foot.load([Foot.back()])]); Chop.forget(); for (const k in Foot.IMG) if (/^(arena-|portraits|foot-(sword|hammer)-(white|green|black|ochre)$)/.test(k)) { delete Foot.IMG[k]; Foot.Mesh.drop(k); } }, () => Foot.load(['portraits']), () => { const k = Foot.back(); return real('war/' + k.replace('arena', 'bridge'), () => { delete Foot.IMG[k]; return Foot.load([k]); }); }];
const count0 = drawCount;
function bridge(resume) {
  T.at = 'bridge'; seg = 3; save(); if (got < MARCH.length) { fetchJs(MARCH, () => got, n => { got = n; }, '趕回隼渡橋', () => { dressWar(); bridge(resume); }); return; }
  const W = X(), s = resume && (W.R.s && !W.R.s.end ? W.R.s : T.war); G.inCup = false; L = null; app.classList.add('war');
  give = 0; if (s && s.ride && !s.end) { soloOn('arena'); W.R.s = s; W.R.n++; G.playerArmor = fightArmor(); W.next(); return; } T.war = T.cap = null; T.plays++; far(5); save(); soloOn('arena'); G.ar.ease = true; G.playerArmor = fightArmor(); W.R.s = War.fresh(); W.R.s.ease = true; W.R.n++; go('wbrief'); WarView.brew(War.foe(W.R.s).art).catch(() => {}); Foot.load([Foot.back(), Foot.skin(0, arWeapon())]).catch(() => {});      // 看字的時候先抓第一波的圖
}
// 再打一次隊長：T.cap 是這一趟剛遇到他那一刻的樣子（站穩、體力、盔甲、兵器、他穿什麼甲），存在 kd-trial 裡，重新整理也在
function captain() {
  if (!T.cap) return; if (got < MARCH.length) { fetchJs(MARCH, () => got, n => { got = n; }, '趕回隼渡橋', () => { dressWar(); captain(); }); return; }
  T.recap++; T.war = JSON.parse(JSON.stringify(T.cap)); X().R.s = null; soloOn('arena'); bridge(true);
}
// 下馬守橋：試玩版沒有衝陣，所以也沒有落馬的輕傷、不會跳過第一波，三波都從滿的開始打
function stand() { const W = X(); G.ar.ease = true; W.R.s.ride = { good: false, fell: false, unh: false, pts: 0 }; W.next(); }
// 每一波開場的大標題：寫在兩個人的頭頂以上，不壓到臉（原本壓在頭上）。上面那句說明同時會佔位置，開場時先收起來
const headY = () => Math.min(...[0, 1].map(i => toS(0, Foot.pt(G.V.f[i], 'head')[1] + 0.30)[1]));
function title3(draw) {
  const l0 = label, top = Math.max(...['a0', 'a1', 'amid', 'gback'].map(k => $(k).hidden ? 0 : $(k).getBoundingClientRect().bottom)) + 6, low = headY(), R = portrait ? tb.getBoundingClientRect().right : 0, S = LY.scene, cx = portrait ? (R + 8 + W) / 2 : W / 2, wide = portrait ? W - R - 36 : Math.min(S.w - 30, 560), big = clamp((low - top) * 0.52, 19, 40); let n = 0;
  label = (c, s, x, y, fs, col, mw, lw) => { const sub = /^第.波，|略過$/.test(s), head = s === (G.opp && G.opp.short) || /^第二波：/.test(s); if (!sub && !head) { l0(c, s, x, y, fs, col, mw, lw); return; } if (head && !/^第/.test(s)) s = `${WN[X().R.s.i]}：${s}`; if (sub) s = s.replace(/^第.波，準備！$/, '準備！'); fs = head ? big : 14; c.font = `700 ${fs}px ${FONT}`; const w = c.measureText(s).width; if (w > wide) fs *= wide / w; if (head) n = fs; const tight = top + n * 1.1 + 17 > low + 6; if (!head && tight && s === '準備！') return; const a = c.globalAlpha, A = G.A; if (A.grp) c.globalAlpha = a * (1 - smooth(1.05, 1.25, A.t - A.phT)); l0(c, s, cx, head ? Math.max(top + fs * 0.55, low - fs * 0.6 - (tight ? 2 : 18)) : tight ? S.y + S.h - 20 : Math.max(top + n * 1.1 + 9, low - 8), fs, col, undefined, lw); c.globalAlpha = a; };      // 矮的畫面：頭頂上只放得下大字，「點一下略過」改放腳下；第二波的大字先收掉，再寫三個人的名字
  try { draw(); } finally { label = l0; }
}
function dressWar() {      // 守橋一載入就換掉了很多東西：把試玩版要管的再接回來
  drawArenaFloats = near(drawArenaFloats); const face = Foot.portraitOn; Foot.portraitOn = (c, n) => { if (n.startsWith('win') || window.FOOT.port[n]) face(c, n); else setTimeout(() => { if (c.isConnected) Foot.portraitOn(c, n); }, 120); };      // 守橋的臉要等圖載完才有，還沒有就先空著
  Object.assign(Group.N, TSave.WAVE2); const W = X(), count1 = drawCount, warBout = newBout; drawCount = () => { if (HB && HB.on) count0(); else if (G.A && (G.A.war || G.A.grp)) title3(count1); }; drawIntent = near(drawIntent, () => 3);
  newBout = () => { warBout(); give = 0; if (G.A.war && W.R.s && W.R.s.i === 2 && !T.cap) { T.cap = JSON.parse(JSON.stringify(W.R.s)); save(); } if (G.A.war && W.R.s && !W.R.s.i) { const f = G.A.f[1]; f.mod = { ...f.mod, dmg: f.mod.dmg * TSave.WAVE1.dmg }; } };
  hush(); openTitle = title; wrap(); Object.assign(UI.PAGES, PAGES, { arena() { if (HB && HB.on) return ''; if (!W.open()) return ''; if (!W.R.s.end) return pick(); return ''; }, wpick: pick, wend: () => '' });
  // 讓出橋要按兩次：第一次只換成「要讓出橋嗎」，那一頁剛出來 0.6 秒不收；按「守下去」那一格（鍵盤 2）就是回去
  const stay0 = DO.wstay, go0 = DO.wgo, back = () => { if (!W.R.ok) return; W.R.ok = false; give = 0; SFX.click(); }; DO.wback = back;
  DO.wstay = v => { if (give) { back(); return; } stay0(v); if (G.state !== 'wpick') { T.war = W.R.s; save(); } };
  DO.wgo = v => { if (!W.R.ok || !W.R.s || W.R.s.end) return; if (!give) { W.R.ok = false; give = G.rt; SFX.click(); return; } if (G.rt - give < 0.6) return; give = 0; go0(v); if (G.state === 'wend') ended(); }; Object.assign(DO, { wagain() {}, whome() {} });
}
let give = 0, seen = null; function ended() { const s = X().R.s; give = 0; if (s && seen !== s) { seen = s; T.end = s.end; T.now = s.down; T.held = Math.max(T.held, s.down); if (s.end === 'lost') T.fall++; T.war = null; if (s.end !== 'lost' || s.i !== 2) T.cap = null; } T.at = 'end'; far(9); X().R.s = null; X().R.pickT = 0; G.A = null; seg = -1; save(); go('tend'); }
// 守住一波之後：看一眼自己剩多少、下一波是誰；守下去或讓出橋
const BIO = { first: '', team: '前排、長柄後排、一個候補。最多兩個打得到你', boss: '劍盾，擋得勤' }, pc = v => Math.max(1, Math.round(v * 100)), toneOf = v => v < 0.45 ? 'bad' : v < 0.7 ? 'warn' : 'ok';
const bar = (t, v) => `<label><span>${t}</span>${cells(Math.ceil(v * 10), 10, toneOf(v))}<b>${pc(v)}</b></label>`, worn = (n, w) => w >= 1 ? n + '壞了' : w > 0.65 ? n + '快壞了' : '';
function pick() {
  const W = X(), s = W.R.s, f = War.foe(s), on = W.ready() || W.R.lit === s.i && G.rt - W.R.pickT > 1.1; if (on) W.R.lit = s.i; const hurt = [worn('頭盔', s.wear.head), worn('身甲', s.wear.chest), worn('護腿', s.wear.leg)].filter(Boolean).join('、');
  if (give) return `<div class="res arena wpk tpick tgive lead${G.rt - give < 0.6 ? ' wait' : ''}"><h2>要讓出橋嗎？</h2><p>讓出橋，試玩就到此結束，直接看結尾。</p><div class="two"><button class="gb lead grey tsmall" data-do="wgo" tabindex="-1">${TOUCH ? '' : '1 '}讓出橋，結束試玩</button><button class="gb lead fire" data-do="wback" tabindex="-1">${TOUCH ? '' : '2 '}回去繼續守</button></div></div>`;
  return `<div class="res arena wpk tpick lead${on ? '' : ' wait'}"><h2>守住 ${s.down} 波，還剩 ${War.left(s)} 波</h2><div class="wme lead">${bar('站穩', s.poise)}${bar('體力', s.top)}${hurt ? `<p>${hurt}</p>` : ''}</div><div class="wf lead">${f.team ? `<div class="trio">${f.team.map(q => port(q.art)).join('')}</div>` : port(f.art)}<div><b>下一波：${f.name}</b><p>${f.team ? BIO.team : BIO.boss}</p></div></div><div class="two"><button class="gb lead fire" data-do="wstay" tabindex="-1">${TOUCH ? '' : '2 '}守下去</button><button class="gb lead grey tsmall" data-do="wgo" tabindex="-1">${TOUCH ? '' : '1 '}讓出橋</button></div></div>`;
}

// ============================================================
// 去打龍（結尾的另一條路）
// ============================================================
const DRAGON = ['assets/beast/dragon.js', 'js/beast/rules.js', 'assets/beast/body.js', 'js/beast/rig.js', 'js/beast/room.js', 'js/beast/skin.js', 'js/beast/moves.js', 'js/beast/fx.js', 'js/beast/play.js']; let gotD = 0;
function dragon() {
  if (!HB) { if (typeof Career === 'undefined') window.Career = {}; fetchJs(DRAGON, () => gotD, n => { gotD = n; }, '往峽谷走', () => { HB = Beast.HOST; HB.result = slain; HB.done = home; HB.end = A => { T.dragon++; if (A.winner === 0) T.slain = 1; save(); }; wrap(); dragon(); }); return; }
  soloOn('arena'); app.classList.remove('war'); G.playerArmor = fightArmor(); G.mod = MOD0; HB.dress(true); const q = load = { title: '往峽谷走', n: 0, of: 3, fail: false, retry: dragon }; go('tload');
  Promise.all(HB.fetch().map(p => p().then(() => { q.n++; }))).then(() => { if (G.state !== 'tload' || load !== q) return; const meet = () => HB.open({ hp: 0.42, tough: 0.59, dmg: 1.9, wind: 1.22, open: 1.1 }); G.coach = { keys: [], pages: [COACH.beast[0]].map(p => ({ ...p })), i: 0, start: meet }; go('coach'); }, () => { q.fail = true; });
}
const slain = (A, bk) => `<div><h2>${A.winner === 0 ? '打倒鐵喉龍！' : '你倒下了'}</h2><p>${A.winner === 0 ? '石冠城會講這個故事講很久。' : `牠還剩 ${Math.max(1, Math.round(A.f[1].poise * 100))}% 生命。`}</p><p>${bk.length ? '打壞：' + bk.join('、') : '沒打壞任何部位'}・${Math.round(A.secs)} 秒</p></div><div class="row2"><button class="gb lead fire" data-b="again">回結尾</button></div>`;
function home() { HB.dress(false); G.A = null; go('tend'); save(); }

// ============================================================
// 輸入：主按鈕、鍵盤、靜音與離開
// ============================================================
function title() { title0('cup'); G.sel = 'cup'; seg = -1; } const title0 = openTitle; openTitle = title;
let armT = 0; function begin() { if (armT) return; if (gearClass() === 'none') { if (WEAPONS.sword) G.gear.weapon = 'sword'; G.slot = 'weapon'; wearSet('medium'); SFX.cheer(0.5); armT = G.rt + 1.15; return; } SFX.click(); onward(); }
function onward() {      // 從記著的地方接著玩
  armT = 0; if (T.at === 'end') { go('tend'); return; } if (T.at === 'bridge') { bridge(true); return; } if (T.at === 'call') { go('tcall'); return; }
  const first = T.at === 'start'; G.cupMsg = null; openCup(); if (G.state === 'cup' && G.cup.live !== true && first) goFight();
}
function mine() {      // 回傳 true＝這一下已經處理掉
  const s = G.state, old = G.rt - G.stateT; if (KD.paused) { box(false); return true; }
  if (s === 'title') { initAudio(); if (old > 0.25) begin(); return true; } if (held()) return true; if (s === 'tcall') { { initAudio(); SFX.click(); bridge(false); } return true; } if (s === 'tload') { if (load.fail) { SFX.click(); load.retry(); } return true; }
  if (s === 'wbrief') { { initAudio(); SFX.click(); stand(); } return true; } if (s === 'tleave') { if (old > 0.4) { initAudio(); SFX.click(); onward(); } return true; } if (s === 'tend' || s === 'wend') return true;
  if (G.inCup && (s === 'matchEnd' || s === 'arena' && G.A.phase === 'over')) again = true; return false;
}
// 劇情頁和輸贏的結果剛出來：0.5 秒不收，而且要停手 0.3 秒才收，打鬥的連點才不會把故事點掉。這段時間按鈕是暗的
const HOLD = 0.5, CALM = 0.3; let tapT = -9, showT = 0, showK = '', lit = true, early = false;
const scene = () => { const s = G.state, A = G.A; return ['tcall', 'wbrief', 'tend', 'matchEnd'].includes(s) ? s + G.stateT : s === 'arena' && G.inCup && !X() && A && A.phase === 'over' && A.t - A.phT >= 1.6 ? 'over' + A.phT : ''; }, held = () => { const k = scene(); return !!k && (k !== showK || !lit); };
function light() { const k = scene(); if (k !== showK) { showK = k; showT = k.startsWith('over') ? G.rt : G.stateT; lit = !k; } if (!lit && G.rt - showT >= HOLD && G.rt - tapT >= CALM) lit = true; app.classList.toggle('thold', !lit); }
for (const ev of ['pointerdown', 'click']) window.addEventListener(ev, e => { if (e.target.closest && e.target.closest('#tbtn,#tbox')) return; if (ev === 'pointerdown') { early = held(); tapT = G.rt; } if (early || held()) { e.stopPropagation(); e.preventDefault(); } }, true);
let layer = 0; function wrap() {      // 每載入一包，別的程式會再包一層；試玩版永遠要在最外面。裡面舊的那幾層就直接放行
  const id = ++layer, act0 = onAction, esc0 = onEscape, frame0 = UI.frame; onAction = () => { if (id === layer && mine()) return; act0(); }; DO.act = KD.onAction = onAction;
  onEscape = () => { if (id !== layer) { esc0(); return; } if (KD.paused) box(false); else if (FIGHT.includes(G.state)) box(true); else if (G.state === 'coach' || G.state === 'loading') return; }; DO.esc = KD.onEscape = onEscape; UI.frame = () => { frame0(); if (id === layer) patch(); };
}
const FIGHT = ['ready', 'charge', 'result', 'turn', 'matchEnd', 'arena', 'coach', 'cup', 'refit', 'loading', 'tcall', 'tload', 'wbrief', 'wpick'];
window.addEventListener('keydown', e => {      // 主畫面和賽程板原本有換裝、換模式的快捷鍵，這裡都不要
  const k = e.key, s = G.state; if (KD.paused) { if (k === 'Enter' || k === ' ' || k === 'Escape') box(false); e.preventDefault(); e.stopImmediatePropagation(); return; } if ((k === 'm' || k === 'M') && !e.repeat) { mute(); return; }
  if (give && /^(Enter| |Escape)$/.test(k)) { if (!e.repeat && X().ready()) { X().R.ok = true; DO.wback(); } e.preventDefault(); e.stopImmediatePropagation(); return; } { const no = held(); if (!e.repeat) tapT = G.rt; if (no && k !== 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); return; } }
  if ((s === 'title' || s === 'cup') && !/^(Enter| |Tab|Arrow.*)$/.test(k) || s === 'rules') e.stopImmediatePropagation(); if (L && k === 'Escape') { /* 照常出現離開框 */ }
}, true);
const tb = document.createElement('div'); tb.id = 'tbtn'; tb.innerHTML = '<button type="button" tabindex="-1" data-t="mute"></button><button type="button" tabindex="-1" data-t="leave" aria-label="離開"><svg viewBox="0 0 24 24"><path d="M14 4H5v16h9M10 12h11M17 8l4 4-4 4"/></svg></button>'; app.appendChild(tb);
const bx = document.createElement('div'); bx.id = 'tbox'; bx.hidden = true; bx.innerHTML = '<div class="lead"><h2>要先離開嗎？</h2><p>打到哪裡都會記著，回來接著打。</p><div class="row2"><button type="button" class="gb lead grey" data-t="quit" tabindex="-1">離開</button><button type="button" class="gb lead fire" data-t="stay" tabindex="-1">繼續打</button></div></div>'; app.appendChild(bx);
const ls = document.createElement('div'); ls.id = 'tles'; ls.hidden = true; app.appendChild(ls);
for (const ev of ['contextmenu', 'dblclick', 'pointerdown', 'mousedown']) $('page').addEventListener(ev, e => { if (e.target.closest('#tcode')) e.stopPropagation(); });      // 結果碼可以長按選取（遊戲其他地方都擋掉長按選單）
for (const q of [tb, bx, ls]) for (const ev of ['pointerdown', 'pointerup', 'click']) q.addEventListener(ev, e => { if (q === ls && !e.target.closest('[data-t]')) return; e.stopPropagation(); if (ev === 'pointerdown') { e.preventDefault(); return; } const b = ev === 'click' && e.target.closest('[data-t]'); if (!b) return; initAudio(); ({ mute, leave: () => box(true), stay: () => box(false), quit, skip: () => { if (L) { SFX.click(); done(true); } } })[b.dataset.t](); });
function box(on) { if (on === !bx.hidden) return; if (on) { if (G.state === 'arena') releaseAll(); } SFX.click(); bx.hidden = !on; KD.paused = on; }
function mute() { T.mute = T.mute ? 0 : 1; save(); sound(); SFX.click(); } let heard = -1;
function sound() { if (master && heard !== T.mute) { master.gain.value = T.mute ? 0 : 0.55; heard = T.mute; } const b = tb.firstChild; if (b.m !== T.mute) { b.m = T.mute; b.setAttribute('aria-label', T.mute ? '開聲音' : '靜音'); b.innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9h4l6-5v16l-6-5H4z" fill="currentColor"/>${T.mute ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M17 8.5q3 3.5 0 7M19.5 6q5 6 0 12"/>'}</svg>`; } }
function quit() { KD.paused = false; bx.hidden = true; SFX.click(); L = null; lanceMsg = null; if (HB && HB.on) { home(); return; } T.quit = 1; if (X() && X().R.s) { const s = X().R.s; T.war = s.ride && !s.end ? s : null; X().R.pickT = 0; give = 0; } G.A = null; G.res = null; idleRiders(); seg = -1; save(); go('tleave'); }

// ============================================================
// 每一頁
// ============================================================
const code = () => TCode.pack({ at: T.far, held: T.held, end: { held: 1, left: 2, lost: 3 }[T.end] || 0, l0: T.loss[0], l1: T.loss[1], l2: T.loss[2], fall: T.fall, plays: T.plays, dragon: T.dragon, slain: T.slain, again: T.again, soft: T.soft, recap: T.recap, skip: T.skip, quit: T.quit, t0: T.sec[0], t1: T.sec[1], t2: T.sec[2], t3: T.sec[3], all: T.all, q1: T.q1, q2: T.q2, touch: TOUCH ? 1 : 0, nosave: TSave.ok ? 0 : 1 });
const mmss = s => s < 60 ? `${Math.round(s)} 秒` : `${Math.floor(s / 60)} 分 ${Math.round(s % 60)} 秒`;
let copied = '', copyBad = '', resetT = -9;      // copied、copyBad：那時候的碼。之後改了答案，碼會變，就要再複製一次
const pickRow = (q, L0, now) => `<div class="tq">${L0.map(([v, t]) => `<button class="opt lead${now === +v ? ' on' : ''}" data-do="tq" data-v="${q}${v}" aria-pressed="${now === +v}" tabindex="-1">${now === +v ? '<em class="ck">✓</em>' : ''}${t}</button>`).join('')}</div>`;
const survey = () => `<h3>想再玩一次嗎？</h3>${pickRow(1, ask1, T.q1)}<h3>哪裡最卡？</h3>${pickRow(2, ask2, T.q2)}`, NOTE = '<p class="note">碼裡只有輸贏、時間和上面兩題的答案。沒有名字，遊戲也不會送出任何資料。</p>';
// 結果碼放在頁尾，不用捲動就看得到
const send = () => { const c = code(), ok = copied === c, no = copyBad === c; return `<div class="tsend"><p class="${no ? 'no' : ''}">${ok ? '已複製，傳回給分享連結的人' : no ? '沒能自動複製，請長按這串碼選取' : '把這串碼傳回給分享連結的人'}</p><div class="tcode"><code id="tcode">${c}</code>${btn('tcopy', ok ? '已複製' : '複製', { cls: ok ? 'green' : 'fire' })}</div></div>`; };
DO.tq = v => { const k = 'q' + v[0], n = +v[1]; T[k] = T[k] === n ? 0 : n; save(); SFX.click(); };
// 不給複製的時候先幫忙選好，也可以自己長按
DO.tcopy = () => { const s = code(), ok = () => { copied = s; copyBad = ''; SFX.armed(); }, old = () => { const a = document.createElement('textarea'); a.value = s; a.style.cssText = 'position:fixed;left:0;top:0;opacity:0'; document.body.appendChild(a); a.focus(); a.select(); let y = false; try { y = document.execCommand('copy'); } catch (e) { /* 下面會說 */ } a.remove(); if (y) { ok(); return; } copyBad = s; copied = ''; setTimeout(() => { const e = $('tcode'); if (e) getSelection().selectAllChildren(e); }, 60); }; try { navigator.clipboard.writeText(s).then(ok, old); } catch (e) { old(); } };
DO.tbridge = () => { SFX.click(); bridge(false); }; DO.tdragon = () => { SFX.click(); dragon(); }; DO.tcap = () => { SFX.click(); captain(); };
DO.treset = () => { if (G.rt - resetT > 3) { resetT = G.rt; SFX.spurBad(); return; } TSave.wipe(T.again + 1); location.reload(); };
const WN = ['第一波', '第二波', '第三波'], WD = ['一個人', '一對三', '隊長'], back = { start: '', cup: () => `接著比武：${cupNow().title}`, call: () => '接著趕回家', bridge: () => '接著守橋', end: () => '看結尾' };
const PAGES = {
  title() { const bare = gearClass() === 'none', mid = T.at !== 'start', ask = G.rt - resetT < 3; return `<div class="home thome${bare ? ' bare' : ''}"><div class="hd"><h1>鐵衝之約</h1></div><div class="slot"></div><div class="tell lead"><p>${whole(STORY.open)}</p></div>${mid && !armT ? `<div class="tre">${btn('treset', ask ? '再按一次，從頭來' : '從頭來', { cls: 'mini ' + (ask ? 'red' : 'grey') })}</div>` : ''}${btn('act', armT ? '穿好了！' : mid ? '接著玩' : bare ? '穿上盔甲，出發' : '出發', { cls: 'fire go', sub: armT ? '' : mid ? back[T.at]() : '' })}</div>`; },
  cup() {
    const C = G.cup, i = Math.min(2, C.stage), st = cupList()[i], m = G.cupMsg, won = m && m.win;
    return page({ title: '石冠城比武', wide: !portrait, cls: 'tcup', body: `<div class="tpips">${cupList().map((q, j) => `<span class="lead ${j < i ? 'w' : j === i ? 'n' : ''}">${j < i ? '✓ ' : ''}${['第一場', '第二場', '決賽'][j]}<small>${STAGE[j]}</small></span>`).join('')}</div>${won ? `<h2>${m.head}</h2>` : ''}${card({ tag: 'div', cls: 'stage red', art: oppArt(st.opp), title: (i === 2 ? '決賽：' : '下一個：') + st.opp.short, lines: [st.mode === 'joust' ? '騎馬對衝，三回合比分數。' : st.opp.weapon === 'hammer' ? '他拿大錘，動作大，一連打好幾下。' : '他拿劍和盾，擋得勤，常穿重甲。', st.mode === 'joust' ? '' : '先打倒他兩次就贏。'].filter(Boolean) })}<p class="note">${i === 1 && soft() ? TIRED + '這一場比較好打倒。' : '輸了可以馬上再打，進度都在。'}</p>`, foot: btn('act', C.tries[i] ? '再打一次' : '上場', { cls: 'fire', sub: `對${st.opp.short}` }) });
  },
  tcall: () => page({ title: '石冠城冠軍', cls: 'champ tcall', wide: !portrait, body: `<div class="trophy"><div class="rose"></div>${port('win-sword', 'winner')}</div><h2>${STORY.call[0]}</h2><div class="tst">${lines(STORY.call[1])}</div>`, foot: btn('act', '趕回隼渡橋', { cls: 'fire' }) }),
  tload: () => page({ title: load.title, cls: 'loadpg', body: `<h2>${load.fail ? '有些檔案沒載完' : '馬不停蹄……'}</h2>${cells(load.fail ? 0 : Math.min(6, 1 + Math.round(5 * load.n / load.of)), 6)}<p class="note">${load.fail ? '請檢查網路後再試一次，進度都還在。' : '&nbsp;'}</p>`, foot: load.fail ? btn('act', '重試') : '' }),
  wbrief: () => page({ title: '隼渡橋', wide: !portrait, cls: 'wbr', body: `<div class="tst">${lines(STORY.brief)}</div><div class="wrow">${X().R.s.foes.map((f, i) => `<div class="wv"><h4>${WN[i]}：${WD[i]}</h4><div class="wf lead${f.team ? ' team' : ''}">${f.team ? `<div class="trio">${f.team.map(q => port(q.art)).join('')}</div>` : port(f.art)}<div><b>${f.name}</b><p>${[`大錘，一連三四下`, BIO.team.split('。')[0], BIO.boss][i]}</p></div></div></div>`).join('')}</div><p class="note">每守住一波，會喘回一口氣；護甲打壞了不會修。</p>`, foot: btn('act', '下馬守橋', { cls: 'fire' }) }),
  tend() { const E = ending(), n = T.now || 0; return page({ title: '結尾', wide: !portrait, cls: 'tend', body: `<h2>${E[0]}</h2><div class="tst">${lines(E[1])}</div>${survey()}<div class="tally"><div><span>三場比武</span><span>${T.loss.some(Boolean) ? '輸：' + STAGE.map((k, i) => T.loss[i] && `${k} ${T.loss[i]}`).filter(Boolean).join('、') + ' 次' : '一場都沒輸'}</span></div><div><span>隼渡橋</span><span class="b">守住 ${n} 波${T.plays > 1 ? `（最多 ${T.held}）` : ''}</span></div><div><span>一共玩了</span><span>${mmss(T.all)}</span></div></div>${NOTE}`, foot: send() + `<div class="tmore${T.cap ? ' three' : ''}">${T.cap ? btn('tcap', '再打一次隊長', { cls: 'fire', sub: '從剛遇到他時接著打' }) : ''}${btn('tbridge', '再守一次橋', { cls: 'grey' })}${btn('tdragon', T.slain ? '再打一次龍' : '去打龍', { cls: 'grey', sub: '另外的挑戰，不算試玩' })}</div>` }); },
  tleave: () => page({ title: '先到這裡', wide: !portrait, cls: 'tend', body: `<h2>進度都記著</h2><p class="tstory">${TSave.ok ? '關掉也沒關係，下次打開同一個連結就能接著玩。' : '這台裝置存不了進度：不關掉這一頁，就能接著玩。'}</p>${survey()}${NOTE}`, foot: send() + `<div class="tmore">${btn('act', '接著玩', { cls: 'fire' })}</div>` }),
};
Object.assign(UI.PAGES, PAGES); { const a = UI.PAGES.arena, r = UI.PAGES.refit, coach0 = UI.PAGES.coach; PAGES.arena0 = a; UI.PAGES.arena = () => X() ? '' : a().replace('回賽程，可以重試', '馬上再打一次').replace('回賽程，重新比過', '馬上再打一次').replace('選改造、下一場', '下一場').replace('>領獎<', '>奪冠！<').replace(/(?=<button[^>]*data-do="act")/, () => G.A && G.A.winner !== 0 && G.inCup ? hint(advice(G.A), soft() ? TIRED + '下一場比較好打倒。' : '') : ''); UI.PAGES.coach = () => coach0().replace(/操作 \d／\d/, HB && HB.on ? '打龍' : '長槍'); UI.PAGES.refit = () => r().replace('・鐵欄之戰', '').replace('選一件，只在這一屆有效', '選一件，接下來都有效').replace('<h1>裝備改造</h1>', '<h1>贏的獎勵</h1>').replace(/<p class="note next">.*?<\/p>/, ''); delete PAGES.arena0; }

// ============================================================
// 每一格：改短長槍的選項、教學的字、按鈕的位置、計時
// ============================================================
// 長槍的浮字寫明是誰的；場上的提示看完就收，不一直掛著（原本一律 2.8 秒）
function words() {
  for (const f of (Joust.J && Joust.J.floats) || []) if (!f.own && !f.r) { f.own = 1; const me = f.txt === '落空' ? G.res && G.res.p.miss && !(G.res.o.miss && Joust.J.twice) : f.col === '#ffe28a'; if (f.txt === '落空') { Joust.J.twice = 1; f.txt = me ? '你落空' : '他落空'; f.fs = 30; } else if (/^\+?\d+$/.test(f.txt)) { f.txt = `${me ? '你' : '他'} ${f.txt}${f.txt === '0' ? ' 分' : ''}`; f.fs = 36; } } if (!G.res && Joust.J) Joust.J.twice = 0;
  if (X() && G.state === 'arena' && G.A && G.A.f[0]) { const e = $('foul'), s = G.A.f[0].fouled ? '這一波用過了' : '很痛，但收招慢', k = [s, TOUCH, e.h].join(); if (e.tk !== k || !e.querySelector('.tf')) { e.tk = k; e.innerHTML = `<div class="tf"><b>${TOUCH ? '' : 'F '}刺臉</b><small>${s}</small></div>`; } app.classList.toggle('tstab', G.rt - foulT < 0.18); }
  const V = G.state === 'arena' && G.V; if (V && V.tip && V.tipT > 0 && V.cutT !== V.tipT) { V.tipT = Math.min(V.tipT, V.tipT - 2.8 + clamp(0.9 + V.tip.length * 0.075, 1.6, 2.8)); V.cutT = V.tipT; }
}
Foot.load(['portraits']).catch(() => { /* 用到時會再抓 */ });      // 賽程頁的對手頭像：一開始就抓
let pk = '', lk = '', bk = '', jTop = 0, jKey = '';
function patch() {
  const s = G.state, dt = Math.max(0, Math.min(0.2, G.rt - lastRt)); lastRt = G.rt; if (armT && G.rt >= armT) onward(); words();
  if (!['title', 'tend', 'tleave', 'wend'].includes(s) && !(HB && HB.on)) { T.all += dt; if (seg >= 0 && !['cup', 'refit', 'tcall'].includes(s)) T.sec[seg] += dt; if ((keepT += dt) > 5) { keepT = 0; save(); } } sound();
  light(); if (s === 'matchEnd' && G.inCup && G.scores[0] <= G.scores[1] && !$('res').querySelector('.thint')) $('res').insertAdjacentHTML('beforeend', hint(adviceLance()));
  const W = X(); if (s === 'wend' || s === 'arena' && W && W.R.s && W.R.s.end && W.open()) { ended(); return; } if (T.at === 'bridge' && W && W.R.s && s === 'arena') far(6 + Math.min(2, W.R.s.i));
  // 起跑前：兩條線索，底下只剩一句「照線索打哪裡」；想自己選再打開
  if (s === 'ready') { const [t, h] = wise(), same = G.playerTarget === t && G.playerShield === h, k = [open, G.playerTarget, G.playerShield, same].join(), e = $('pick'); if (!e.querySelector('.topn') || pk !== k) { pk = k; const o = (c, d, v, x) => `<button class="opt lead now${c ? ' on' : ''}" data-do="${d}" data-v="${v}" tabindex="-1">${x}</button>`; e.innerHTML = (open ? `<div class="row">${['head', 'body'].map(q => o(G.playerTarget === q, 'target', q, `打${TARGETS[q].name} ${TARGETS[q].pts} 分`)).join('')}</div><div class="row">${SHIELD_ORDER.map(q => o(G.playerShield === q, 'shield', q, POSTURES[q].name)).join('')}</div>` : `<div class="tsum lead"><span>${same ? '照線索' : '你選的'}</span>打<b>${TARGETS[G.playerTarget].name}</b>，${G.playerShield === 'none' ? '<b>不舉盾</b>' : `舉<b>${POSTURES[G.playerShield].name}</b>`}</div>`) + `<div class="row topn"><button class="opt lead now" data-do="topen" tabindex="-1">${open ? '收起來' : '自己選打哪裡'}</button></div>`; UI.refresh(); } const g = $('actT').querySelector('small'); if (g && g.textContent) g.textContent = ''; } else pk = '';
  if (G.inCup && s === 'matchEnd' && /^回賽程/.test($('actT').textContent)) $('actT').textContent = '馬上再打一次'; else if (G.inCup && s === 'matchEnd' && /選改造、/.test($('actT').textContent)) $('actT').textContent = '下一場';
  app.classList.toggle('tready', s === 'ready'); app.classList.toggle('tcupa', !W); app.classList.toggle('tnew', !T.lance); app.classList.toggle('thit', !!(L && L.say && LESSON[L.i][0] === 'hit')); app.classList.toggle('tteach', !!L && s === 'arena'); app.classList.toggle('tintro', !!W && s === 'arena' && !(HB && HB.on) && G.A.phase === 'intro');
  // 教學的字：擂台放在兩塊板子之間（直式放在板子上面），長槍放在畫面中間
  const m = s === 'arena' && L && G.A.phase === 'fight' ? L.good ? [L.good, ''] : L.say : s === 'charge' ? lanceMsg : null, key = m ? [m, L ? L.i : 'j', W, innerWidth, innerHeight].join() : ''; if (key !== lk) { lk = key; ls.hidden = !m; if (m) { const n = L ? LESSON[Math.min(4, L.i)][2] : 0; ls.className = 'lead' + (L && L.good ? ' good' : ''); ls.innerHTML = `${L ? `<i>${n}／3</i>` : ''}<div><b>${m[0]}</b>${m[1] ? `<span>${m[1]}</span>` : ''}</div>${L ? '<button type="button" class="gb lead grey mini" data-t="skip" tabindex="-1">略過</button>' : ''}`; const q = LY.padG, a = LY.padA, sp = a.x - q.x - q.w - 24, c = $('ctl').getBoundingClientRect(); ls.style.cssText = !L ? `left:50%;transform:translateX(-50%);bottom:${Math.max(8, innerHeight - c.top + 10)}px;width:${Math.min(400, innerWidth - 24)}px` : portrait ? `left:8px;right:8px;bottom:${innerHeight - LY.ctrl.y + 6}px` : sp > 250 ? `left:${q.x + q.w + 12}px;width:${sp}px;bottom:${14 + SA.b}px` : `left:${q.x}px;right:${q.x}px;bottom:${innerHeight - q.y + 8}px`; } }
  // 靜音、離開：選單頁放在頁首左邊，打鬥時放在自己的狀態列下面
  const h = $('page').querySelector('.pg header'), pg = !['ready', 'charge', 'result', 'turn', 'matchEnd'].includes(s) && h && h.getBoundingClientRect(), b = pg ? null : $(s === 'arena' ? HB && HB.on ? 'bh' : 'a0' : 'pb'), r = b && (HB && HB.on && b.firstChild || b).getBoundingClientRect(), leave = FIGHT.includes(s) || !!(HB && HB.on && s === 'arena'), jy = pg || s === 'arena' ? 0 : (jTop = jKey === innerWidth + 'x' + innerHeight ? Math.max(jTop, UI.topB() + 8) : (jKey = innerWidth + 'x' + innerHeight, UI.topB() + 8)), at = s === 'wpick' ? [8 + SA.l, 8 + SA.t, 0] : s === 'title' ? [innerWidth - 46 - SA.r, 6 + SA.t, 0] : pg ? [pg.left + 7, pg.top + 7, 0] : r && r.width ? [r.left, portrait && jy ? jy : r.bottom + 7, portrait && !jy ? 1 : 0] : null, K = [at, leave].join(); if (K !== bk && at) { bk = K; tb.style.left = Math.round(at[0]) + 'px'; tb.style.top = Math.round(at[1]) + 'px'; tb.className = at[2] ? 'col' : ''; tb.lastChild.hidden = !leave; }
}
const css = document.createElement('style'); css.textContent = `
.nb{white-space:nowrap}#app.thold .pg footer .gb,#app.thold .pg .opt,#app.thold .res.arena .gb,#app.thold #act{opacity:.35;filter:grayscale(.7)}
.thint{margin:9px auto 11px;padding:8px 11px;max-width:420px;box-sizing:border-box;background:#1c2338;border:1px solid #a98442;border-radius:6px;text-align:center;line-height:1.4}.thint b{display:block;font-size:16px;font-weight:700;color:#fff3d2;text-wrap:balance}.thint em{display:block;font-style:normal;margin-top:4px;font-size:15px;color:var(--gold);text-wrap:balance}.slim .thint{margin:6px auto 8px;padding:6px 8px}.slim .thint b{font-size:15px}.slim .thint em{font-size:14px;margin-top:2px}.slim .res.arena:has(.thint) .tally+.note{display:none}.slim #res:has(.thint) h2{padding-left:76px}body:not(.land) .slim .res.arena:has(.thint){margin:auto auto 8px}body:not(.land) #app:not(.land) #tles{padding-top:5px;padding-bottom:5px}body:not(.land) #tles b{font-size:16px}
#tles u{text-decoration:none}body:not(.land) #app.slim:not(.land) #tles{padding:4px 8px;gap:6px}body:not(.land) .slim #tles u{display:none}body:not(.land) .slim #tles b{font-size:14.5px;line-height:1.2}body:not(.land) .slim #tles span{font-size:17px;line-height:1.2}body:not(.land) .slim #tles button{width:50px;min-height:34px}
.res.arena.tpick .two{display:flex;flex-direction:column;align-items:center;gap:10px}.tpick .two .fire{width:100%}.res.arena.tpick .two .tsmall{width:auto;min-height:38px!important;padding:4px 18px;font-size:15.5px;letter-spacing:0}.tgive p{margin:4px 0 12px;font-size:17px;line-height:1.5;text-align:center;color:#fff3d2;text-wrap:balance}.land.short .res.arena.tpick .two{grid-area:4/1/5/3;flex-direction:row-reverse;width:100%}.land.short .tpick .two .fire{flex:1;width:auto}.land.short .tgive p{grid-column:1/3;margin:2px 0 8px}.tmore.three{flex-wrap:wrap}.pg footer .tmore.three .gb:first-child{flex:1 0 100%}
#app .pg header [data-do=esc]{visibility:hidden}.land:not(.short) #tles b{font-size:20px}.land:not(.short) #tles span{font-size:23px}#zsw,.pay,.home .ver,#trade,#app.tready #met{display:none!important}.pg header>span:first-child{width:84px}
#tbtn{position:absolute;z-index:5;display:flex;gap:4px}#tbtn.col{flex-direction:column;gap:6px}#tbtn button{width:38px;height:36px;display:flex;align-items:center;justify-content:center;border:2px solid #0b0a0c;border-radius:8px;background:rgba(27,28,42,.82);box-shadow:0 0 0 1px #a98442;color:#fff3d2;position:relative}#tbtn button::after{content:"";position:absolute;inset:-4px -2px}#tbtn svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#tbox{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;background:rgba(5,5,9,.66)}#tbox>div{width:min(88%,360px);padding:16px 16px 18px;background:#14121f var(--glass-night,none) center/var(--gs);text-align:center}#tbox h2{margin:0;font-size:23px;color:var(--gold)}#tbox p{margin:8px 0 14px;font-size:16px;line-height:1.45}#tbox .row2{display:flex;gap:12px}#tbox .gb{flex:1;min-height:54px;font-size:19px}
#tles{position:absolute;z-index:6;display:flex;align-items:center;gap:9px;padding:7px 10px;background:rgba(20,18,31,.94);pointer-events:none;box-sizing:border-box}#tles i{font-style:normal;font-size:14px;color:var(--dim);flex:none}#tles div{flex:1;text-align:center;line-height:1.3}#tles b{display:block;font-size:17px;color:#fff3d2;font-weight:700}#tles span{display:block;font-size:20px;font-weight:700;color:var(--gold)}#tles button{pointer-events:auto;flex:none;width:58px;min-height:40px;font-size:15px;padding:0}#tles.good{background:#1f4a2c}#tles.good b{font-size:21px;color:#d8ffc8}
#app.tcupa #foul,#app.tnew #info em{display:none!important}#app.tteach .pad .z.good{box-shadow:none}#app.thit #padA .zm{box-shadow:inset 0 0 0 4px #ffe27a}body:not(.land) #app.arena:not(.land) #atop{left:52px;right:52px;width:auto;max-width:none;transform:none}.tst{width:100%}#app.tintro #asay,#app.tintro #atip,#app.tintro #foul{visibility:hidden}.tst .tstory+.tstory{margin-top:3px}#app.tteach #atop,#app.tteach #foul,#app.tteach #akeys,#app.tteach #afit{visibility:hidden}
.home.thome{display:flex;flex-direction:column;gap:10px;grid-template-areas:none}.thome .hd{flex:none}.thome .slot{flex:1;min-height:0;width:100%;align-self:stretch}.home.thome .tell{flex:none;padding:10px 15px;font-size:17.5px;line-height:1.5;display:block;min-height:0;width:auto;margin:0 3px}.thome .tell p{margin:0}.home.thome .go{flex:none;font-size:25px;letter-spacing:3px;min-height:64px;margin:0 3px}.thome .tre{position:absolute;left:4px;top:6px}.thome .tre .gb{width:auto;padding:2px 10px;min-height:36px;font-size:14px}
.slim .home.thome .tell{font-size:15.5px;padding:7px 11px}.land .home.thome{display:grid;grid-template-columns:1.1fr 1fr;grid-template-rows:auto minmax(0,1fr) auto auto minmax(0,.5fr);grid-template-areas:"s h" "s ." "s t" "s g" "s .";gap:12px 20px;max-width:1000px}.land .thome .hd{grid-area:h;text-align:center}.land .home.thome .slot{grid-area:s;grid-row:auto;grid-column:auto;grid-area:s}.land .home.thome .tell{grid-area:t;font-size:18.5px;padding:14px 18px}.land .home.thome .go{grid-area:g}.land.short .home.thome .tell{font-size:16px;padding:9px 13px}.land.short .home.thome{grid-template-columns:1fr 1.25fr;gap:8px 14px}
/* 刺臉：和其他按鈕一樣的金色玻璃，有厚度、按下去會陷；用過就變灰 */
#app.war:not(.beast) #foul{--flat:#8a5710;--tile:var(--glass-gold,none);--rg:6px;box-shadow:0 0 0 2px var(--gold),0 0 0 4px var(--iron),0 6px 0 2px #2a1a06,0 7px 0 4px var(--iron),inset 0 2px 0 rgba(255,240,190,.55),inset 0 -8px 12px rgba(0,0,0,.35);transform:translateY(-3px)}#app.war #foul .tf{line-height:1.12;padding-top:1px}body:not(.land) #app.slim.war.arena:not(.land) #atop.low{left:8px;right:auto}#app.slim.war #atop.low>*{max-width:138px}#app.war #foul b{font-size:16.5px;letter-spacing:1px;color:#fff3d2}#app.war #foul small{font-size:12.5px;letter-spacing:0;color:#ffe9b8}
#app.war #foul.no{--flat:#3f3b42;--tile:var(--glass-grey,none);opacity:.7;box-shadow:0 0 0 1px var(--rim),0 0 0 4px var(--iron);transform:none}#app.war.tstab #foul{opacity:1;transform:translateY(2px);box-shadow:0 0 0 2px var(--gold),0 0 0 4px var(--iron),inset 0 5px 12px rgba(0,0,0,.75)}
.pg footer:has(.tsend){flex-direction:column;gap:9px;padding-top:7px;border-top:2px solid var(--iron);background:rgba(7,7,11,.45);align-items:center}.tsend{width:100%;max-width:480px}.tsend p{margin:0 0 6px;text-align:center;font-size:15px;font-weight:700;color:var(--gold)}.tsend p.no{color:#ffb3a8}.tmore{display:flex;gap:14px;width:100%;max-width:480px}.pg footer .tmore .gb{flex:1;min-height:44px;font-size:16px;padding:2px 4px;letter-spacing:0}.tmore .gb small{font-size:12px;white-space:nowrap}.slim .tmore{gap:9px}.slim .tmore .gb small{font-size:11.5px;letter-spacing:-.3px}.slim .pg footer:has(.tsend){padding-left:11px;padding-right:11px}
.land.short .pg footer:has(.tsend){flex-direction:row;justify-content:center;padding:5px 12px 9px}.land.short .tsend p{margin-bottom:3px;font-size:13.5px}.land.short .tmore{max-width:330px;align-self:flex-end}
.tstory{margin:0;font-size:17.5px;line-height:1.6;text-align:center;text-wrap:balance;width:100%}.slim .tstory{font-size:16px;line-height:1.5}.tcall h2,.tend h2,.tcup h2{margin:0;text-align:center;color:var(--gold);font-size:25px;width:100%}.short .tend h2,.short .tcall h2{font-size:21px}
.tpips{display:flex;gap:10px;width:100%}.tpips span{flex:1;text-align:center;padding:6px 2px;font-size:16px;font-weight:700;background:#1c1a26;color:#a79c86}.tpips small{display:block;font-size:14px}.tpips .w{background:#1f4f96;color:#fff3d2}.tpips .n{background:#8a2624;color:#fff3d2}.bd.tcup{justify-content:center;gap:16px}.tcup .card p{font-size:16px}.land .bd.tcup{max-width:640px;margin:0 auto;width:100%}
#pick .tsum{padding:9px 10px;text-align:center;font-size:19px;background:#14121f var(--glass-night,none) center/var(--gs)}#pick .tsum span{font-size:15px;color:var(--dim);margin-right:8px}#pick .tsum b{color:var(--gold)}#pick .topn .opt{height:42px;min-height:0;font-size:16px;--flat:#3f3b42}
.bd.tend{align-items:center}.tend h3{margin:6px 0 0;font-size:16.5px;color:var(--gold);width:100%;text-align:center}.tend .tq{display:flex;flex-wrap:wrap;gap:9px;width:100%;max-width:480px;justify-content:center}.tend .tq .opt{flex:1 1 28%;min-height:46px;height:auto;font-size:16px;white-space:nowrap}.tcode{display:flex;gap:12px;align-items:center;justify-content:center;width:100%;max-width:480px}.tcode code{font:700 17px/1.2 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.5px;padding:10px 9px;background:#07070b;border:1px solid var(--rim);border-radius:6px;user-select:text;-webkit-user-select:text;-webkit-touch-callout:default;white-space:nowrap}.pg .tcode .gb{width:96px;flex:none;min-height:48px;font-size:19px;padding:2px}.slim .tcode code{font-size:14.5px;padding:10px 6px}.slim .tcode{gap:8px!important}.slim .pg .tcode .gb{width:76px;font-size:17px}
.land:not(.short) .pg.wide:has(.tend){max-height:740px;max-width:760px}.land .pg.wide:has(.tcall){max-width:760px}.land.short .tcall .trophy{display:none}
.gb.violet{--flat:#54406b;--tile:var(--glass-violet,none)}.res.arena.tpick{display:block;max-width:460px;margin:auto auto 0;padding:11px 14px 14px}.tpick h2{margin-bottom:8px!important}.tpick .wme{margin-bottom:9px}.tpick .two .gb{min-height:60px!important}.tpick .wf b{font-size:17px}.land .res.arena.tpick{margin:auto}.tpick .wf p{font-size:14.5px}.wbr .tstory{text-align:center}.slim .wbr .wf .niche{width:42px;height:50px}.slim .wbr .wf .trio .niche{width:29px;height:38px}.slim .wbr .tstory{font-size:15.5px;line-height:1.4}.slim .bd.wbr{gap:5px}.slim .wbr .note{display:none}.slim .wbr .wrow{gap:3px}
`; document.head.appendChild(css);
wrap(); window.KT = { T, get L() { return L; }, LESSON, STORY, code, bridge, captain, advice, adviceLance, get S() { return S; }, get runs() { return runs; }, held, dragon, onward, quit, box, done, get HB() { return HB; } };      // 自動測試用
})();
