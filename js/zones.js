'use strict';
// 擂台的三個部位（m6.9 起是正式規則）：攻擊分頭、身、腿，盾分高、中、低。?zones=2 不載入這個檔，就是 m6.8 的兩部位，只留著對照。
// 內部代號沿用原本的：盾 high＝高盾護頭、low＝中盾護身（和舊的護身同一張圖）、leg＝低盾護腿；攻擊 head、chest、leg。
// <zrules>（只算規則、不碰畫面；tools/zones-sim.js 直接抽這一段來跑。rules.js 只在 ZN 有值時呼叫這裡）
AR.HEAD_WIND = 1.26; AR.HEAD_POISE = 1.17;      // 打頭：更慢、稍重（兩部位時 1.15、1.18）。兩部位時只打頭就最強，三選一時要壓下來
const Z_PART = ['head', 'chest', 'leg'], Z_AT = { high: 'head', low: 'chest', leg: 'leg' };
HIT_H.leg = 'leg'; PART_NAME.leg = '護腿';
ZN = {
  // POISE：站穩傷害倍率（打頭 1.17，寫在上面）。
  // 打腿：起手和打身差不多、傷害最低；打中讓對手腳步變慢。出手的人頭會露出來，被打頭更痛、而且一定被打斷
  WIND: 1.02, POISE: { chest: 1.12, leg: 0.98 }, REC: 1.06, REC_BLOCK: 1.25,
  BODY_REC: 0.92, BODY_BLOCK: 0.86,           // 打身最穩：收招最快，砍在盾上也不太吃虧
  BARE: 1.30, BARE_T: 0.35,                   // 頭露出來時挨打頭的倍率；收招後還露多久
  SLOW: 0.24, SLOW_T: 2.6, SLOW_BIG: 4.0,     // 腳步變慢：起手、收招各慢兩成多，持續幾秒（重擊較久）；期間輕甲也不能後撤
  LAME: 0.07, WOBBLE: 0.15,                   // 護腿打壞：整場都慢一點、不能後撤，挨打也比較站不住
  KNOW: 0.35,                                 // 料中你的習慣時，舉盾與格擋的機率各多這麼多
  NEVER: [10, 0.30],                          // 最近幾劍裡有一個部位完全沒打過：他只要防另外兩處，舉盾與格擋的機率各多這麼多（冠軍賽本來就更會記習慣，減半）
  HABIT: [5, 0.75],                           // 一直打同一個部位會被看穿：最近幾次裡佔幾成（正式賽就有；見習賽沒有；冠軍賽沿用 CHAMP 的標準）
  aimW: { head: 1, chest: 1.12, leg: 0.80 },  // 對手平常打哪裡的比重，各人不同的寫在 foeW
  foeW: { sword: { head: 1, chest: 1.2, leg: 0.75 }, hammer: { head: 1.15, chest: 1.1, leg: 0.65 }, thorn: { head: 0.95, chest: 1, leg: 1 } },
  init(f) { f.wear.leg = 0; f.limp = 0; f.bareT = -9; f.slow = 1; if (f.b) { f.b.open.leg = 0; f.b.to = null; } },
  rest(f) { f.limp = 0; f.bareT = -9; ZN.tick(f, 0); },
  tick(f, dt) { f.limp = Math.max(0, f.limp - dt); f.slow = 1 + (f.limp > 0 ? ZN.SLOW : 0) + (f.wear.leg >= 1 ? ZN.LAME : 0); },
  rec(A, a, d) { if (a.target === 'chest') return ZN.BODY_REC * (guardUp(A, d) && d.guard === 'low' ? ZN.BODY_BLOCK : 1); if (a.target !== 'leg') return 1; const r = ZN.REC * (guardUp(A, d) && d.guard === 'leg' ? ZN.REC_BLOCK : 1); a.bareT = A.t + ZN.BARE_T + a.W.light.rec * spdOf(a) * r; return r; },
  bare: (A, d) => d.target === 'leg' && (attacking(d) && d.st !== 'charge' || d.st === 'rec' || d.st === 'parried') || A.t < d.bareT && d.st !== 'stun',
  hit(A, a, d, part, big) { if (part !== 'leg') return; d.limp = Math.max(d.limp, big ? ZN.SLOW_BIG : ZN.SLOW_T); ZN.tick(d, 0); A.ev.push({ k: 'limp', i: A.f.indexOf(d) }); },
  // ---------- 對手的腦袋：三選一 ----------
  at: g => Z_AT[g],
  any(w) { let s = 0; for (const k of Z_PART) s += w[k]; let r = Math.random() * s; for (const k of Z_PART) if ((r -= w[k]) <= 0) return k; return 'chest'; },
  miss(h) { const q = Object.keys(Z_AT).filter(k => k !== h); return q[Math.random() < 0.5 ? 0 : 1]; },
  // 打哪裡：避開你護著的那格；你剛打完腿就打頭；你已經跛了就趁慢打頭，不再補腿
  aim(A, me, foe) {
    const w = { ...(me.b.c.aimW || ZN.aimW) }; if (foe.guard) w[ZN.at(foe.guard)] *= 0.22;
    if (foe.guard !== 'high' && ZN.bare(A, foe)) w.head *= 5; if (foe.slow > 1) { w.leg *= 0.45; w.head *= 1.35; }
    return ZN.any(w);
  },
  swap(me, now) { const w = { ...(me.b.c.aimW || ZN.aimW) }; w[now] = 0; return ZN.any(w); },      // 虛晃換到哪裡：先決定好，見習賽的盾板才能提早亮出該舉哪一格
  weak(me, foe, snatch) { const o = me.b.open, k = Z_PART.reduce((a, b) => o[b] > o[a] ? b : a); return me.b.c.study && !foe.guard && !snatch && o[k] > Math.min(o.head, o.chest, o.leg) && Math.random() < 0.5 ? k : null; },
  punish(A, me, foe) { if (me.b.c.dull) return; if (foe.st === 'rec' && ZN.bare(A, foe)) { if (me.b.pun !== foe.atkId) { me.b.pun = foe.atkId; me.b.next = Math.min(me.b.next, A.t + me.b.c.react * rand(0.9, 1.6)); } } },
  study(A, i, target) {      // 記習慣：和 studyFoe 同一套，部位從兩個變三個
    const b = A.f[i].b, s = b.trio = b.trio || [], old = b.never, m = b.mem, was = b.habit, [n, p] = b.c.study ? [CHAMP.studyN, 0.67] : ZN.HABIT; if (b.c.dull || b.c.human) return;
    s.push(target); if (s.length > ZN.NEVER[0]) s.shift(); b.never = s.length < ZN.NEVER[0] ? null : Z_PART.find(k => !s.includes(k)) || null; if (b.never && b.never !== old && !b.told) { b.told = true; A.ev.push({ k: 'study', i, target: b.never, never: true }); }
    if (m.length >= n) b.habit = Z_PART.find(k => m.filter(t => t === k).length / m.length >= p) || null;
    m.push(target); if (m.length > 6) m.shift(); if (b.habit && b.habit !== was) A.ev.push({ k: 'study', i, target: b.habit });
    ZN.drop(A, i, target);
  },
  // 被看穿的部位：他接拍途中也肯放棄下一拍、收錘回來擋；來不及擋時先縮起來挨，比較不痛（只有腦袋裡寫了 drop、brace 的人會）
  drop(A, i, target) { const f = A.f[i], b = f.b; if (f.st === 'beat' && b.habit === target && !b.c.dull && Math.random() < (b.c.drop || 0)) { b.bt = null; toIdle(A, f); } },
  brace: (d, part) => d.b && d.b.habit === part && !d.b.c.dull ? d.b.c.brace || 1 : 1,
  know: (b, foe) => b.habit && b.habit === foe.target ? b.c.know || ZN.KNOW : b.never && b.never !== foe.target ? ZN.NEVER[1] * (b.c.study ? 0.5 : 1) : 0,
  restudy(A, i, target) { const b = A.f[i].b; for (const m of [b.mem, b.trio || []]) if (m.length) m[m.length - 1] = target; ZN.drop(A, i, target); },      // 起手途中手指滑到別格：記最後那一格
};
for (const k in ZN.foeW) ARENA_OPPS[k].brain.aimW = ZN.foeW[k]; Object.assign(ARENA_OPPS.hammer.brain, { know: 0.90, drop: 0.3, brace: 0.9 });      // 黑砧平常最少舉盾，被連打同一處時要補得多一點
const brain0 = arenaBrain; arenaBrain = (key, ease, champ) => { const b = brain0(key, ease, champ); return ease ? { ...b, dull: true, aimW: { ...b.aimW, leg: b.aimW.leg * 0.6 } } : b; };      // dull：見習賽不追打、不記習慣，也少打腿
// </zrules>

// ============================================================
// 操作：兩種板子
// tap＝三格板：手指在哪一格就是哪一格，按著可以上下滑換格。slide＝滑動板：按下去是畫面上的哪一格就是哪一格，按著往上滑、往下滑也能換（看滑多遠，不用看準滑到哪裡）。
// 主畫面、每回合鼓聲時左板上方的「操作」小鈕切換，也可以用 ?pad=slide、?pad=tap 指定（記在 kd-zones，不碰原本的存檔）
// ============================================================
Object.assign(UP_G, { up: 'high', md: 'low', dn: 'leg' }); Object.assign(UP_A, { up: 'head', md: 'chest', dn: 'leg' });
(() => {
const ROWS = [0.32, 0.68], DEAD = 9, FLICK = 18, REACH = 30, EDGE = [0.26, 0.74], LEAN = 24, KEY = 'kd-zones';      // ROWS：三格的分界（中間那格上下都可能按過頭，做大一點）；FLICK：滑多遠算換格；REACH：手指最多離中心多遠，超過就把中心拖著走，往回滑才不用滑一大段；EDGE：滑動板畫出來的三格分界（css 的 26／48／26）；LEAN：一開始就按在上、下格時，中心放在手指的另一側多遠，要往回滑 14 點才換成身
const asked = (location.search.match(/[?&]pad=(tap|slide)/) || [])[1]; let mem = {}; try { mem = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { /* 讀不到就用預設 */ }
ZN.pad = asked || (mem.pad === 'tap' ? 'tap' : 'slide');      // 預設滑動：小手機上按錯格的比例最低
ZN.cut = () => ZN.pad === 'slide' ? 0.27 : ROWS[0] + 0.005;      // 「放開！」壓在高、中兩格的分界上，不蓋住字
ZN.setPad = v => { ZN.pad = v; try { localStorage.setItem(KEY, JSON.stringify({ pad: v })); } catch (e) { /* 存不了就只記在這次 */ } };
// r：板子、y：手指、p：這一指的紀錄（half＝現在哪一格）
ZN.touch = (r, y, p) => {
  if (ZN.pad === 'slide') {
    if (p.y0 === undefined) { const q = (y - r.y) / r.h, up = q < EDGE[0], dn = q > EDGE[1]; p.y = y; p.y0 = y + (up ? LEAN : dn ? -LEAN : 0); return up ? 'up' : dn ? 'dn' : 'md'; }      // 第一下按在哪一格就是哪一格（m7.9 以前一律是身）
    p.y = y; p.y0 = clamp(p.y0, y - REACH, y + REACH); const d = y - p.y0, on = p.half === 'md' ? FLICK : FLICK - 8;
    return d <= -on ? 'up' : d >= on ? 'dn' : 'md';
  }
  const a = r.y + r.h * ROWS[0], b = r.y + r.h * ROWS[1], c = p.half, i = y < a ? 0 : y > b ? 2 : 1;
  if (c === 'up' && y < a + DEAD || c === 'dn' && y > b - DEAD || c === 'md' && y > a - DEAD && y < b + DEAD) return c;      // 停在分界上不會來回跳
  return ['up', 'md', 'dn'][i];
};
// 鍵盤：左手 W／S／X（或 ↑／→／↓）三格盾，右手 K／J／L 頭、身、腿。原本的 W、S、J、K、空白鍵意思不變
ZN.KG = { w: 'high', ArrowUp: 'high', s: 'low', ArrowRight: 'low', x: 'leg', ArrowDown: 'leg' }; ZN.KA = { k: 'head', j: 'chest', ' ': 'chest', l: 'leg' };
ZN.keyRule = '按住 W／↑ 高盾護頭、S／→ 中盾護身、X／↓ 低盾護腿；K 打頭、J／空白鍵 打身、L 打腿（按住＝重擊）；A／← 後撤步；F 違規';
ZN.keys = (me, hm) => '按住 W 護頭、S 護身、X 護腿（或 ↑ → ↓；擊中前放開＝格擋）　K 打頭、J 打身、L 打腿' + (hm ? '（跟著圓環點＝連打）' : '（按住再放＝重擊）') + (me.armor === 'light' ? '　A／← 後撤步' : '') + '　F 違規';
ZN.NAME = { head: '▲ 打頭', get chest() { return G.opp.weapon === 'hammer' ? '◆ 打身' : '◆ 刺身'; }, leg: '▼ 打腿' }; ZN.tip = () => G.opp.weapon === 'hammer' ? '看錘頭：高舉過頭＝打頭、平收腰後＝打身、垂到地上＝打腿' : '看劍：高舉過頭＝打頭、收腰旁指著你＝刺身、垂到腰後＝打腿';

// ---------- 版面：板子能加高就加高（只用騎士腳下多出來的空地，不讓人變小） ----------
const lay0 = arenaLayout;
arenaLayout = () => {
  lay0(); const u = LY;
  if (portrait) {
    const need = Math.min(u.scene.w / (2 * (ROOT_X + REAR) + 0.02), (u.scene.h - FOOTGAP() - 12) / CAM.TALL) * CAM.TALL + FOOTGAP() + 12, more = Math.round(clamp(u.scene.h - need - 4, 0, 44));
    u.scene.h -= more; u.ctrl.y -= more; u.ctrl.h += more; u.foulBtn.y -= more; for (const p of [u.padG, u.padA]) { p.y -= more + 14; p.h += more + 18; }      // 板子上緣原本空 34 點，也拿 14 點來用
  } else { const h = clamp(H * 0.46, clamp(H - 172, 162, 220), 270), y = H - h - 14 - SA.b; for (const p of [u.padG, u.padA]) { p.y = y; p.h = h; } u.foulBtn.y = y - 56; }
  const A = u.padA, l = Math.round(clamp(A.w * 0.27, 40, 58)); u.ring = { x: A.x + l, y: A.y, w: A.w - l, h: A.h };
};

// ---------- 按鈕板與狀態列（ui.js 每格呼叫） ----------
const css = document.createElement('style'); css.textContent = `
.pad .z{flex:36 1 0;min-height:0;gap:0}.pad .z.zu,.pad .z.zl{flex:32 1 0}.pad .z b{font-size:clamp(20px,6.4vw,27px);line-height:1.1}.pad .z small{font-size:13px;line-height:1.15}
.pad .z::before{content:"";position:absolute;left:5px;top:9px;bottom:9px;width:5px;border-radius:3px;background:var(--zc);box-shadow:0 0 0 1px #0b0a0c}
.z.zu{--zc:#ffcf5a}.z.zm{--zc:#7fb4ff}.z.zl{--zc:#6fd38c}
.pad.sl{gap:0}.pad.sl .z{flex:26 1 0;background:#120f18}.pad.sl .z::before{opacity:.75}.pad.sl .z.zm{flex:48 1 0;background:none}.pad.sl{background:var(--iron)}#padG.sl{background:#1f4f96 var(--glass-blue,none) center/var(--gs)}#padA.sl{background:#8a2624 var(--glass-red,none) center/var(--gs)}.pad.sl .z.zu,.pad.sl .z.zl{background:rgba(10,8,14,.55)}.pad.sl .z.zu small,.pad.sl .z.zl small{display:none}.pad.sl .z.zu b,.pad.sl .z.zl b{font-size:18px}.pad.sl .z.on{background:rgba(255,226,140,.26)}
.pad.zr .z{align-items:flex-start;padding-left:15px}.pad.zr .z small{display:none}.pad.zr .z b{font-size:22px;letter-spacing:0}
.short .pad .z b,.slim .pad .z b{font-size:20px}.short .pad .z small{font-size:12px}
.pad .z.good{box-shadow:inset 0 0 0 4px #ffe27a}
#ahud .pt.z3{gap:3px}#ahud .pt .s{background:#6a2f8a;font-weight:700}
#zsw{position:absolute;z-index:5;display:flex;align-items:stretch;gap:6px;pointer-events:auto}#zsw[hidden]{display:none}
#zsw button{display:flex;align-items:center;justify-content:center;gap:5px;box-sizing:border-box;margin:0;font:700 15px "Songti TC","Noto Serif TC",serif;line-height:1.15;border:2px solid #0b0a0c;border-radius:8px;box-shadow:0 0 0 1px #c9a24e}
#zsw button{flex:1 1 auto;padding:0 6px;background:#1b2f55;color:#fff3d2;white-space:nowrap}
#zsw i{font-style:normal;padding:5px 7px;border-radius:5px;background:rgba(0,0,0,.45);color:#bfb59c}#zsw i.on{background:#a9701a;color:#fff}
`; document.head.appendChild(css);
const row = (h, on, t, s, x = '') => `<div class="hf z ${h}${on ? ' on' : ''}${x}"><b>${t}</b><small>${s}</small></div>`;
ZN.need = op => HIT_H[op.st === 'wind' && op.b.feint > 0 ? op.b.to : op.target];      // 見習賽的提示：該舉哪一格（虛晃時是換完之後的那一格）
ZN.pads = (set, A, need, ctr) => {
  const me = A.f[0], op = A.f[1], fight = A.phase === 'fight', hm = me.weapon === 'hammer', sl = ZN.pad === 'slide', g = me.guard, at = attacking(me) ? me.target : null, ring = fight && (me.st === 'beat' || me.st === 'charge') && !ctr, v = hm ? '錘' : '砍', k = hm ? '架' : '盾';
  const open = fight && !ctr && op.st !== 'stun' && ZN.bare(A, op) ? ' good' : '', hint = h => need && need !== g && need === h ? ' hint' : '';      // good：他剛打完腿，頭露出來
  const ar = !TOUCH ? ['W ', 'S ', 'X '] : sl && typeof TSave === 'undefined' ? ['↑滑 ', '', '↓滑 '] : ['', '', ''], ak = TOUCH ? ar : ['K ', 'J ', 'L '];      // 電腦上寫按鍵；用滑鼠點那一格也一樣。試玩版教的是點哪格就是哪格，不寫滑
  set('padG', ctr && TOUCH ? `<div class="big">點這裡<br>也能反擊</div>` : row('zu', g === 'high', ar[0] + '高' + k, '護頭', hint('high')) + row('zm', g === 'low', ar[1] + '中' + k, '護身', hint('low')) + row('zl', g === 'leg', ar[2] + '低' + k, '護腿', hint('leg')));
  const aim = ring ? me.target : at, big = ctr && !TOUCH;
  set('padA', big ? '<div class="big">反擊！</div>' : ring ? row('zu', aim === 'head', '頭', '') + row('zm', aim === 'chest', '身', '') + row('zl', aim === 'leg', '腿', '')
    : row('zu', aim === 'head', ak[0] + v + '頭', '慢・重', open) + row('zm', aim === 'chest', ctr ? '反擊！' : ak[1] + (hm ? '錘' : '刺') + '身', '穩・收招快') + row('zl', aim === 'leg', ak[2] + v + '腿', '輕・讓他變慢'));
  for (const id of ['padG', 'padA']) { const c = $(id).classList; c.toggle('sl', sl && !(id === 'padA' && ring)); c.toggle('zr', id === 'padA' && ring); c.remove('beat'); }
};
ZN.parts = f => Z_PART.map(k => { const w = f.wear[k], n = { head: '頭', chest: '身', leg: '腿' }[k], s = k === 'leg' && f.limp > 0; return `<span class="${s ? 's' : w >= 1 ? 'x' : w > 0.5 ? 'w' : ''}">${s ? '腿慢' : n + (w >= 1 ? '壞' : Math.round((1 - w) * 10) * 10)}</span>`; }).join('');

// ---------- 切換列：只在沒開打的時候出現，打鬥中不會誤按。主畫面選了有擂台的模式就有，鼓聲時在左板上方 ----------
const sw = document.createElement('div'); sw.id = 'zsw'; sw.hidden = true; $('app').appendChild(sw);
for (const e of ['pointerdown', 'pointerup', 'click']) sw.addEventListener(e, q => {
  q.stopPropagation(); if (e === 'pointerdown') { q.preventDefault(); return; } const b = e === 'pointerup' && q.target.closest('[data-z]'); if (!b) return;
  SFX.click(); ZN.setPad(ZN.pad === 'tap' ? 'slide' : 'tap');
});
const frame0 = UI.frame; let swK = '';
UI.frame = () => {
  frame0(); const s = G.state, ar = s === 'arena' && G.A && (G.A.phase === 'intro' || G.A.phase === 'down'), home = s === 'title' && G.tab !== 'gear' && G.sel !== 'joust', on = ar || home; sw.hidden = !on; if (!on) { swK = ''; return; }
  let r = null; if (ar) r = { left: LY.padG.x, top: LY.foulBtn.y, width: LY.padG.w, height: 46 }; else { const q = $('page').querySelector('.home .tell'); if (q) { const b = q.getBoundingClientRect(); r = { left: b.left, top: b.top < 58 ? b.bottom + 8 : b.top - 54, width: Math.min(260, b.width), height: 46 }; } }
  if (!r) { sw.hidden = true; return; } const k = [ZN.pad, home, r.left, r.top, r.width].map(q => typeof q === 'number' ? Math.round(q) : q).join(); if (k === swK) return; swK = k;
  const pads = `<button type="button" tabindex="-1" data-z="pad" aria-label="換操作">${home ? '擂台操作' : '操作'}<i class="${ZN.pad === 'slide' ? 'on' : ''}">滑動</i><i class="${ZN.pad === 'tap' ? 'on' : ''}">格子</i></button>`;
  sw.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:46px`; sw.innerHTML = pads;
};

// ---------- 聲音：打腿是短短兩下低音，和打身分得開 ----------
const tell0 = SFX.tell; SFX.tell = (high, t) => { if (t === 'leg') { tell0(false); setTimeout(() => tell0(false), 110); } else tell0(high); };

// ============================================================
// 動作：全部用現有的圖
// 打頭、刺身和 m6.8 相同。打腿＝m6.5d 由下往上的低位揮砍：順序表在 js/low-cut.js，圖在 assets/leg-atlas.js、leg-*、foe-leg-*（姿勢名前面加 k）
// ============================================================
const legCut = f => f.weapon === 'sword' && f.target === 'leg' && !f.foul, legOk = v => v.i ? !!Chop.foeLeg && Chop.foeCut === 2 : !!Chop.leg, latch = (v, f) => { if (v.za !== f.atkId) { v.za = f.atkId; v.zk = legOk(v); } };      // zk：這一劍開始時圖到了沒，中途不換
Chop.addCut('leg', LEG_CUT, 'k', v => !!v.zk);
// 起手途中換部位：姿勢排成一張路線圖，走最短的路過去，一格都不跳。[前後相鄰的姿勢, …]：高舉那一串 → 收到腰旁那一串；劍尖往下轉（bo、ku1）→ 垂到腰後；或從身後放下來（kuf、kug）
const LINK = {}; for (const L of ['h1 push p0 raise w4 lift w2 w15 w1 j1 j2 j3 jk jq', 'jk jp', 'j2 bo ku1 ku2 ku3 kuk kuc', 'j1 bo', 'w1 bo', 'kuk kv1', 'lift kuf kug kuk', 'kug ku3']) L.split(' ').forEach((n, i, a) => { if (i) for (const [x, y] of [[a[i - 1], n], [n, a[i - 1]]]) (LINK['+' + x] = LINK['+' + x] || []).push('+' + y); });
const HOLD = { head: ['+raise', '+p0'], chest: ['+jk', '+jq'], leg: ['+kuk', '+kuc'] }, OFF = { head: ['p0', 'push', 'h1'], chest: ['jp'], leg: ['kv1'] };
const WIDE = { '+kuf': 1, '+kug': 1 };      // 劍從身後繞一大圈，直式畫面裝不下
function path(from, to, slim) { if (!LINK[from]) return null; const by = { [from]: from }, q = [from]; for (const n of q) { if (n === to) { const L = []; for (let k = n; k !== from; k = by[k]) L.unshift(k); return L; } for (const m of LINK[n]) if (!by[m] && !(slim && WIDE[m])) { by[m] = n; q.push(m); } } return null; }
// 每格叫一次（起手與蓄力）。換了部位就算一條路，走完停在新部位的起手，最後照樣蹬地出手
function link(s, v, f) {
  const A = G.A, F = 1 / 60, st = f.st; if (f.weapon !== 'sword' || f.foul || st !== 'wind' && st !== 'charge') { v.zl = null; v.zt = null; return; }
  if (st === 'wind' && f.t < 0.017 || v.zt === null || v.zt === undefined) { v.zl = null; v.zt = f.target; return; }
  if (v.zt !== f.target) {
    v.zt = f.target; const T = Foot.table(Foot.skin(v.i, 'sword')), [h] = HOLD[f.target], L = path(v.p, h, portrait && !v.i); v.zl = null; if (L && (f.target !== 'leg' || v.zk) && L.concat(h).every(n => T[n])) { const w = L.length > (v.i ? 2 : 4) ? 1 : 2; v.zl = { at: A.t, L: L.slice(0, -1).map((n, i) => [n, i > L.length - 4 && !v.i ? 2 : w]), left: st === 'wind' ? f.dur - f.t : 0 }; }
  }
  const z = v.zl; if (!z) return; const k = (A.t - z.at) / F + 0.02, a = z.L.reduce((n, q) => n + q[1], 0), fk = f.b && f.b.feint > 0, go = OFF[f.target], b0 = st === 'charge' || f.hold || fk || f.b && f.b.heavy ? 0 : go.length + 2, D = st === 'wind' ? (f.dur - f.t) / F + k : 99, b = b0 && Math.min(b0, Math.max(1, Math.floor(D - a - 1))), u = Math.min(1, D / (a + b + 1)); let e = k / u;
  for (const [n, d] of z.L) { if (e < d) { s.p = n; return; } e -= d; }
  s.p = b && k >= D - b * u ? '+' + go[Math.max(0, Math.min(go.length - 1, Math.floor((k - D + b * u) / (b * u) * go.length)))] : HOLD[f.target][st === 'charge' && f.t > 0.07 ? 1 : 0];
}
// 打腿的圖還沒到（或抓不到）：用更早的舊動作——劍收到腰後、由下往上揮，和教學說的一樣，也不會看成刺身
const plainWind = (s, v, f, t0) => { if (legCut(f) && !v.zk && t0 >= 0.045 && (s.p === 'ready' || s.p === 'mid' || s.p === '+lift' || s.p === '+w2')) s.p = 'back'; };
const wind0 = Chop.wind, tellC = Chop.tell, kind0 = Chop.kind, after0 = Chop.after;
Chop.wind = (s, v, f, t0, q) => { latch(v, f); const r = wind0(s, v, f, t0, q); if (r) link(s, v, f); else plainWind(s, v, f, t0); return r; };
Chop.tell = (s, v, f, t0) => { latch(v, f); tellC(s, v, f, t0); link(s, v, f); plainWind(s, v, f, t0); };
Chop.kind = (v, f) => {
  latch(v, f); kind0(v, f); v.zt = v.zl = null; if (v.bq && legCut(f)) v.kind.end = 'cut';      // 收招時也留一點劍光
  if (legCut(f) && !v.zk) v.kind = f.heavy ? { from: 'back', via: 'hitbody', hit: 'sweep', end: 'heavy', l: 0.26, k: 0, way: 'under', hv: 1 } : { from: 'back', via: 'hitbody', hit: 'sweep', l: 0.08, k: -0.02, way: 'under' };
  if (f.weapon === 'hammer' && f.target === 'leg' && !f.foul) v.kind = { from: 'back', hit: 'cut', end: f.heavy || f.n === 3 ? 'heavy' : null, l: 0.24, way: 'under', hv: f.heavy || f.n === 3 ? 1 : 0 };      // 戰錘打腿：錘頭砸在膝蓋高度
};
const tell2 = Object.getOwnPropertyDescriptor(Chop, 'bodyTell').get; Object.defineProperty(Chop, 'bodyTell', { get: () => G.A && G.A.f[1].target === 'leg' ? ['+kuk', '+kv1'] : tell2.call(Chop) });      // 字卡要讓開的地方
const still = s => { s.hx = s.hy = s.ex = s.ey = s.k = s.rot = s.arm = s.bend = 0; s.r = 40; }, pic = (v, n) => { const q = Foot.table(Foot.skin(v.i, v.weapon))[n]; return q && (n[0] !== '+' || (v.i ? Chop.foe : Chop.fall)) ? q : null; };
Chop.after = (s, v, f, el) => {
  if (f.st !== 'wind' && f.st !== 'charge') v.zt = v.zl = null;
  after0(s, v, f, el); const hm = f.weapon === 'hammer';
  // 低盾：單膝跪下，盾立在腿前。先半蹲一格再跪；放開、出手、挨打也一樣先經過半蹲。抓不到圖就用原本的半跪。黑砧的骨架（v.rg）自己會連續蹲下去，直接給跪姿
  const want = v.zlow && (s.p === 'low' || s.p === 'ready'), deep = hm ? 'kneel' : pic(v, '+gk') ? '+gk' : 'kneelB', half = hm ? 'fold' : '+gs';
  if (want) { s.p = v.rg || v.p === deep || v.p === half && v.age > 0.025 || !pic(v, half) ? deep : half; still(s); }
  else if (v.p === deep && f.st !== 'down' && pic(v, half) && s.p !== deep) { s.p = half; still(s); }
  // 腿挨打：撐著劍、彎下腰（和打身不同），收回時照舊
  if (f.st === 'stun' && v.hurt === 'leg' && !hm && (s.p === 'hitbody' || s.p === '+hd') && pic(v, '+gr')) { s.p = '+gr'; s.ex *= 0.4; s.hx *= 0.4; }
  // 你的戰錘打腿的起手：同一張「收在腰後」，手臂帶著錘頭再往下垂、人壓低一點（慢慢加，中途換部位也不會一格就掉下去）
  const down = hm && f.target === 'leg' && !f.foul && (f.st === 'wind' || f.st === 'charge' || f.st === 'beat'); if (hm) v.zd = down ? Math.min(1, (v.zd || 0) + 0.14) : f.st === 'swing' ? 0 : Math.max(0, (v.zd || 0) - 0.2);
  if (down && s.p === 'butt' && f.st !== 'beat') s.p = 'back'; if (hm && s.p === 'back' && v.zd) { const q = smooth(0, 1, v.zd); s.arm = 0.42 * q; s.hy -= 0.05 * q; s.ey -= 0.10 * q; }
};
const upd0 = Foot.update;      // 演出那邊只認得高盾與低架：更新自己的姿勢時，低盾先當成低架，再由上面換成跪姿
Foot.update = (A, V, i, ...a) => { const f = A.f[i], g = f.guard, h = f.parryH; V.f[i].zlow = g === 'leg' || g === null && h === 'leg' && A.t - f.parryT < 0.20; if (g === 'leg') f.guard = 'low'; if (h === 'leg') f.parryH = 'low'; try { upd0(A, V, i, ...a); } finally { f.guard = g; f.parryH = h; } };
// 腿在哪：前腳膝蓋。圓環、火花、裂痕、字都用這個位置
const pt0 = Foot.pt, touch0 = Foot.touch, knee = v => { const [x] = pt0(v, 'hip'); return [(x + v.ff.x) / 2 + v.d * 0.03, 0.50]; };
Foot.pt = (v, n) => n === 'leg' ? knee(v) : pt0(v, n);
Foot.touch = (A, V, i, guard, t) => { if (t !== 'leg') return touch0(A, V, i, guard, t); const w = V.f[1 - i], [x, y] = knee(w); return { x: x - V.f[i].d * (guard ? 0.30 : 0.10), y: guard ? 0.62 : y }; };

// ---------- 場上的記號：護腿的裂痕、「腳慢」倒數、頭露出來 ----------
const draw0 = Foot.draw;
Foot.draw = (x, A, v, toXY) => {
  draw0(x, A, v, toXY); const f = A.f[v.i], n = Math.floor(f.wear.leg * 4.01); if (!n || !v.p || !v.ff || f.st === 'down') return; const [kx, ky] = knee(v), [X, Y, sc] = toXY(kx, ky); x.save(); x.translate(X, Y); x.lineJoin = x.lineCap = 'round';
  for (let p = 0; p < 2; p++) { x.strokeStyle = p ? '#e8eef4' : '#0b0a0c'; x.lineWidth = (p ? 0.010 : 0.026) * sc; x.beginPath(); for (let j = 0; j < n + 1; j++) { const a = -2 + j * 1.45, l = (0.05 + 0.014 * n) * sc; x.moveTo(0, 0); x.lineTo(Math.cos(a) * l * 0.5 + 2, Math.sin(a) * l * 0.55); x.lineTo(Math.cos(a) * l, Math.sin(a) * l); } x.stroke(); }
  if (n > 3) { x.fillStyle = '#7a1a14'; x.strokeStyle = '#0b0a0c'; x.lineWidth = 1.5; x.beginPath(); x.arc(0, 0, 0.045 * sc, 0, 7); x.fill(); x.stroke(); } x.restore();
};
const threat0 = drawThreat;
drawThreat = () => {
  const A = G.A; if (A.phase === 'fight') for (const v of G.V.f) {
    const f = A.f[v.i], [X, Y, sc] = toS(v.x, 0); if (f.limp > 0) { const y = Y + 6, w = 0.36 * sc, x0 = X - (w + 32) / 2, q = clamp(f.limp / ZN.SLOW_T, 0, 1); label(ctx, '腳慢', x0 + 14, y, 14, '#ecd2ff', undefined, 4); ctx.fillStyle = LEADC; ctx.fillRect(x0 + 30, y - 4, w + 4, 8); ctx.fillStyle = '#b06be0'; ctx.fillRect(x0 + 32, y - 2, w * q, 4); }
    if (v.i && A.f[0].st !== 'stun' && ZN.bare(A, f)) { const [hx, hy] = Foot.pt(v, 'head'), [x, y] = toS(hx, hy), r = (0.24 + 0.03 * Math.sin(G.rt * 18)) * sc; ctx.lineJoin = 'round'; for (const [c, w] of [[LEADC, 6], ['#ffe27a', 3]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); for (let j = 0; j < 4; j++) { const a = j * 1.571 + 0.785; ctx.moveTo(x + Math.cos(a - 0.35) * r, y + Math.sin(a - 0.35) * r); ctx.arc(x, y, r, a - 0.35, a + 0.35); } ctx.stroke(); } }
  }
  threat0();
};
// 滑動板：手指按著時畫出中心與方向
const pads0 = drawPads;
drawPads = () => {
  pads0(); if (ZN.pad !== 'slide' || G.A.phase !== 'fight') return;
  for (const id in G.V.pads) { const p = G.V.pads[id], r = p.k === 'g' ? LY.padG : LY.padA; if (p.y0 === undefined || p.used || p.k === 'a' && ['beat', 'charge'].includes(G.A.f[0].st)) continue; const x = r.x + r.w - 20, y = clamp(p.y0, r.y + 34, r.y + r.h - 34), d = clamp(p.y - p.y0, -26, 26); rDirty = true; rx.lineCap = 'round'; for (const [c, w] of [[LEADC, 15], ['rgba(255,243,210,.35)', 10]]) { rx.strokeStyle = c; rx.lineWidth = w; rx.beginPath(); rx.moveTo(x, y - 26); rx.lineTo(x, y + 26); rx.stroke(); } lring(x, y + d, 8, 6, { up: '#ffcf5a', md: '#7fb4ff', dn: '#6fd38c' }[p.half]); }
};

// ============================================================
// 教學與規則
// ============================================================
const TS = '主畫面或每回合鼓聲時可以換。';
// zones3：玩過兩部位的人也沒看過這一段，第一次進擂台會看到一次；zhammer：第一次遇到黑砧時多一頁
ZN.coach = all => ['zones3', ...(all || arOpp() === 'hammer' ? ['zhammer'] : [])];
COACH.zones3 = [
  { t: '看劍在哪，舉哪一格盾', d: '劍高舉過頭＝打頭，舉高盾。劍收腰旁、劍尖指著你＝刺身，舉中盾。劍尖垂到腰後＝打腿，舉低盾。', k: '按住 W 護頭、S 護身、X 護腿', f: 'z-guard' },
  { t: '三種打法，各有用處', d: '點一下＝快攻，按住到圈滿再放＝重擊。打頭最痛但慢；打身最穩；打腿讓他變慢，但自己的頭會露出來。老打同一處會被看穿。', k: 'K 打頭、J 打身、L 打腿', f: 'z-hit' },
  { t: '兩種操作，選順手的', d: `「滑動」：點哪格就是哪格，按著往上、往下滑也能換。「格子」：只看手指停在哪一格。${TS}`, k: '鍵盤兩種都一樣', f: 'z-pad' },
];
COACH.zhammer = [{ t: '黑砧的戰錘，看錘頭', d: '錘高舉過頭＝打頭，舉高盾。錘平收在腰後＝打身，舉中盾。錘頭垂到地上＝打腿，舉低盾。', k: '按住 W 護頭、S 護身、X 護腿', f: 'z-hammer' }];
COACH.arena = COACH.arena.filter(q => q.f === 'parry'); COACH.feint[0].d = '白棘爵士愛騙盾：兵器亂晃、腳和腰不動，圓環是紫色虛線，就一定會換部位。先別急著舉盾，等圓環變回實線，再照新的部位擋。'; COACH.feint[0].k = '等圓環變實線，再按 W、S 或 X'; COACH.arena[0].k = '放開 W／S／X 格擋，再按 J 反擊'; COACH.hammer[0].k = '跟著圓環按 J、K 或 L';
CUP_FOES['a-thorn'].tip = '紫色圓環就是虛晃，一定會換部位：等圓環變回實線，再照新的部位舉盾。'; ARENA_OPPS.thorn.rumor = '傳聞他愛虛晃，引你先舉盾再換地方打；晃的時候腳不動';
const rule = (k, t) => { const i = ARENA_RULES.findIndex(l => l[0] === k); ARENA_RULES[i] = `${k}｜${t}`; };
rule('②', `左板按住＝舉盾：高盾護頭、中盾護身、低盾護腿，按著可上下滑。對手的劍：高舉過頭＝打頭，收腰旁、劍尖指著你＝刺身，劍尖垂到腰後＝打腿。黑砧的錘：高舉過頭＝打頭，平收在腰後＝打身，錘頭垂到地上＝打腿。${TS}`);
rule('④', '右板點一下＝快攻：打頭慢但最重；打身穩，收招快；打腿最輕，打中讓對手一陣子出手、收招都變慢，但自己的頭會露出來。按住約一秒、圈滿放開＝重擊。連點越打越慢、越沒力。');
rule('虛', '對手認真起來會「虛晃」：紫色虛線圓環＝等一下會換部位，看準再舉盾。');
rule('力', '攻擊、擋、舉著盾都會累，太累會出手變慢、喘到彎腰。頭盔、胸甲、護腿打壞整場不會修復；護腿壞了動作慢一截，不能後撤。');
rule('冠', '一直打同一個部位、或從來不打某個部位，都會被看穿（見習賽不會）。冠軍賽輸一場就從頭再來，對手反應更快、看穿得更快，還會記住你哪一邊常漏掉。臨時換部位最能騙到他。');
const art0 = coachArt;
// 三種起手並排（assets/coach-zones.webp，tools/coach-zones.mjs 從場上的圖縮小；一公尺 105 點）：[圖上的 x, 寬, 高, 左緣與上緣離腳底中心多遠]，順序是鐵柵、白棘、黑砧各三張
const ZART = [[0, 186, 349, -86.1, 335.3], [188, 160, 219, -95.9, 216.6], [350, 190, 230, -108.1, 226.7], [542, 186, 349, -86.1, 335.3], [730, 160, 219, -95.9, 216.6], [892, 190, 230, -108.1, 226.7], [1084, 193, 298, -126.1, 284.3], [1279, 247, 277, -165.3, 262.1], [1528, 214, 269, -132.4, 254]]; let zart = null;
function three(x, w, h, i, hm) {
  if (!zart) { zart = new Image(); zart.src = 'assets/coach-zones.webp?v=' + BUILD; } const ready = zart.complete && zart.naturalWidth, W3 = (w - 16) / 3, o = hm ? 6 : G.opp.col === 'white' && G.opp.weapon ? 3 : 0, foot = h - 46, k = Math.min((foot - 26) / (hm ? 285 : 336), (W3 - 4) / (hm ? 240 : 186)), names = ['▲ 打頭', hm ? '◆ 打身' : '◆ 刺身', '▼ 打腿'], C = ['#ffcf5a', '#7fb4ff', '#6fd38c'], old = [['raise', 'raise'], ['ready', 'back'], ['under', 'cut']];
  for (let j = 0; j < 3; j++) {
    const X = 8 + W3 * j, on = i === j; x.beginPath(); x.rect(X + 2, 5, W3 - 4, h - 10); x.fillStyle = on ? 'rgba(255,226,140,.20)' : 'rgba(10,8,14,.35)'; x.fill(); x.lineWidth = on ? 3 : 1.4; x.strokeStyle = on ? '#ffdf8a' : '#a98442'; x.stroke();
    if (ready) { const [sx, sw, sh, lx, ty] = ZART[o + j], cx = X + W3 / 2 + (lx + sw / 2) * k; x.save(); x.beginPath(); x.rect(X + 3, 6, W3 - 6, h - 12); x.clip(); x.translate(cx, foot); x.scale(-1, 1); x.drawImage(zart, sx, 0, sw, sh, lx * k, -ty * k, sw * k, sh * k); x.restore(); }
    else if (zart.complete) Foot.figure(x, hm ? 'foot-hammer-black' : 'foot-sword-green', old[j][hm ? 1 : 0], X + W3 / 2, foot, k * 105, -1, {});
    label(x, names[j], X + W3 / 2, h - 32, 16, C[j], W3 - 8, 4); label(x, ['舉高盾', '舉中盾', '舉低盾'][j], X + W3 / 2, h - 14, 14, '#fff3d2', W3 - 8, 4);
  }
}
coachArt = (c, f, t) => {
  if (!f.startsWith('z-')) { art0(c, f, t); return; }
  const w = c.clientWidth, h = c.clientHeight, d = Math.min(2.5, window.devicePixelRatio || 1); if (!w || !h) return; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
  const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.lineJoin = 'round'; Icons.sky(x, 0, 0, w, h); x.fillStyle = 'rgba(7,7,14,.30)'; x.fillRect(0, 0, w, h);
  const COL = ['#ffcf5a', '#7fb4ff', '#6fd38c'], i = Math.floor(t / 1.7) % 3, ph = Math.min(h - (f === 'z-pad' ? 44 : 24), 210), y0 = (h - ph) / 2;
  const board = (X, Y, B, L, on, col) => L.forEach((s, j) => { const z = ph / 3, Q = Y + j * z; x.beginPath(); x.rect(X, Q, B, z - 5); x.fillStyle = Icons.glass(x, on === j ? col : 'grey', 0.5, X, Q); x.fill(); x.lineWidth = 5; x.strokeStyle = LEADC; x.stroke(); x.lineWidth = on === j ? 3 : 1.4; x.strokeStyle = on === j ? '#ffdf8a' : '#a98442'; x.stroke(); x.fillStyle = COL[j]; x.fillRect(X + 5, Q + 8, 5, z - 21); label(x, s, X + B / 2 + 4, Q + z / 2 - 2, 18, on === j ? '#fff' : '#cfc4aa', B - 22, 4); });
  const hand = (X, Y) => { x.fillStyle = 'rgba(255,240,180,.38)'; x.beginPath(); x.arc(X, Y, 22, 0, 7); x.fill(); Icons.draw(x, 'glove', X + 22, Y + 22, 48); }, B = Math.min(w * 0.40, 170), X = w * 0.05;
  if (f === 'z-guard' || f === 'z-hammer') three(x, w, h, i, f === 'z-hammer');
  else if (f === 'z-hit') { board(X, y0, B, arWeapon() === 'hammer' ? ['錘頭', '錘身', '錘腿'] : ['砍頭', '刺身', '砍腿'], i, 'red'); hand(X + B * 0.72, y0 + ph * (i + 0.5) / 3); [['慢，但最重', '他打腿時頭會露出來', '趁那時打最痛'], ['穩，收招最快', '被擋住也不吃虧', '沒把握就用這招'], ['打中他就變慢', '起手、收招都慢一截', '但小心自己的頭']][i].forEach((s, j) => label(x, s, w * 0.73, h / 2 + (j - 1) * 32, j ? 16 : 21, j ? '#fff3d2' : COL[i], w * 0.48)); }
  else { const q = (t / 1.7) % 1, up = i === 0 ? -1 : i === 2 ? 1 : 0, B2 = w * 0.38; label(x, '格子', w * 0.74, 14, 18, '#ffdf8a'); label(x, '滑動', w * 0.26, 14, 18, '#ffdf8a'); x.save(); x.translate(0, h < 220 ? 14 : 10); board(w * 0.55, y0, B2, ['頭', '身', '腿'], i, 'red'); hand(w * 0.55 + B2 * 0.7, y0 + ph * (i + 0.5) / 3); board(w * 0.07, y0, B2, ['↑ 頭', '身', '↓ 腿'], q < 0.25 ? 1 : i, 'red'); hand(w * 0.07 + B2 * 0.7, y0 + ph / 2 + up * smooth(0.15, 0.4, q) * 34); x.restore(); }
};
})();
