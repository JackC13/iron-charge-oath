'use strict';
// 守橋的流程（只有 ?war=bridge 才載入）：選裝備 → 戰前一頁 → 衝一趟 → 下馬守三波（一個人、一對三、隊長）→ 每守住一波選守或退 → 結算。
// 第二波一對三的打鬥和畫面在 group.js（單獨的樣本 group=2、3 也用它），這裡只負責接進去、接出來。
// 長槍和步戰都用原本的；這裡把「三回合比武」換成「衝一趟」、把「裁判、回合、倒兩次」換成「打倒就算贏」。規則數字在 rules.js。
// 不寫任何現有存檔：錢、功勳只顯示；唯一會記的是看過哪幾頁操作（kd-war）。
(() => {
const KEY = 'kd-war', { btn, page, card, port, cells } = UI.kit, RIDER = { ...OPPONENTS[0], name: '紅枝軍先鋒', short: '先鋒', rumor: '' }, LOCK = 1.1, QUIET = 0.45, WN = ['第一波', '第二波', '第三波'], WV = !/[?&]group=[23](&|$)/.test(location.search), R = { s: null, pickT: 0, tapT: -9, ok: false, at: '', n: 0 };
// ---------- 不碰存檔 ----------
{ const set0 = Storage.prototype.setItem, del0 = Storage.prototype.removeItem; Storage.prototype.setItem = function (k, v) { if (k === KEY) set0.call(this, k, v); }; Storage.prototype.removeItem = function (k) { if (k === KEY) del0.call(this, k); }; Storage.prototype.clear = () => {}; }
for (const k of allGear()) G.own[k] = 1; if (SLOTS.some(k => G.gear[k] === 'none')) Object.assign(G.gear, { head: 'medium', body: 'medium', legs: 'medium' });
setMode = () => {}; setChamp = () => {}; payout = () => {}; cupRecord = () => {}; saveAr = () => {}; G.inCup = false; G.sel = 'arena'; G.pay = null; War.set();
try { for (const k of (localStorage.getItem(KEY) || '').split(',')) if (k) G.seen[k] = 1; } catch (e) { /* 讀不到就當沒看過 */ }
markSeen = ks => { for (const k of ks) G.seen[k] = 1; try { localStorage.setItem(KEY, Object.keys(G.seen).join()); } catch (e) { /* 存不了就下次再提示 */ } };
const BIO = { reserve: '劍盾，擋得勤', hammer: '大錘，一連三四下，破綻也大', thorn: '劍盾，愛虛晃，看準再舉盾', sword: '劍盾，擋得勤，常穿重甲' };
if (WV) BIO.sword = '劍盾，擋得勤';      // 隊長穿什麼甲每場會變，畫面上另外寫
for (const f of War.FOES) Object.assign(ARENA_OPPS[f.k], { name: f.name, short: f.name, rumor: BIO[f.k] });

// ---------- 說話：沒有裁判和傳令官，只講發生什麼事 ----------
const MAP = [[/（你鎖定：/, '（瞄準'], [/違規！擊中馬匹！/, '打到馬了，這一槍白費！'], [/違規！槍尖低於腰帶！/, '打得太低，這一槍白費！'], [/對手違規！/, ''], [/被挑下馬背/, '被你挑下馬']];
const say = t => { G.herald = t; G.heraldT = G.rt; }; setHerald = t => { if (/勝者|就位|背部著地|時間到|違規！判|身穿|沒看見|回合/.test(t)) return; t = t.replace(/(傳令官|裁判官)：/g, '').replace(/[「」]/g, ''); for (const [a, b] of MAP) t = t.replace(a, b); say(t); };
const float0 = floatAt; floatAt = (i, p, t, c) => float0(i, p, t.replace('違規刺臉', '刺中臉'), c);

// ---------- 開場 ----------
const mine = () => WEAPONS[G.gear.weapon].name + '、' + ARMORS[fightArmor()].name, go = st => { G.state = st; G.stateT = G.rt; }, now = () => R.s && War.foe(R.s);
goFight = () => { G.playerArmor = fightArmor(); R.s = War.fresh(); R.s.ease = G.ar.ease; R.n++; G.mode = 'joust'; G.opp = RIDER; go('wbrief'); Joust.want(RIDER.col).catch(() => {}); };
loadArena = () => { const f = R.next; if (f) f(); }; warmArena = () => {};
// 圖沒到就停在載入頁；好了接著做
function fetchThen(list, next) { const L = list.filter(q => !q[0]()); if (!L.length) { next(); return; } R.next = () => fetchThen(list, next); const q = G.loadArt = { n: list.length - L.length, of: list.length, t: G.rt, fail: false, opp: G.mode === 'arena' && R.s ? crew(now())[0].art : G.opp.col }; go('loading'); const live = () => G.state === 'loading' && G.loadArt === q; Promise.all(L.map(e => e[1]().then(() => { q.n++; }))).then(() => { if (live()) next(); }, () => { if (live()) q.fail = true; }); }
function teach(keys, next) { const L = keys.filter(k => !G.seen[k]); if (!L.length) { next(); return; } G.coach = { keys: L, pages: L.flatMap(k => COACH[k].map(q => ({ ...q }))), i: 0, start: next }; go('coach'); }

// ---------- 衝陣 ----------
function ride() { G.mode = 'joust'; fetchThen([[() => Joust.has(RIDER.col), () => Joust.want(RIDER.col)]], () => teach(['joust'], () => { G.mode = 'joust'; G.opp = RIDER; G.oppArmor = R.s.rider; G.mod = MOD0; G.round = 0; G.scores = [0, 0]; G.history = []; G.stam = [1, 1]; G.habit = rollHabit(); newPass(); say('衝過去，把先鋒撞下馬！'); warm(); })); }
const SAY = { high: '斥候：他衝鋒時盾都舉到下巴', low: '斥候：他胸口有舊傷，盾總壓在腹前', none: '斥候：他嫌盾重，都掛在背後' }, clues0 = makeClues;
makeClues = () => { const c = clues0(); c[0][1] = SAY[G.habit.shield] + '。'; c[1][1] = HABITS.aim[G.habit.aim].say + '。'; for (const q of c) q[1] = String(q[1]).replace(/（\+\d）/g, ''); return c; };
finishPass = () => { War.charge(R.s, G.res); G.state = 'result'; G.stateT = G.rt; G.ff = false; G.resultPanel = { over: true }; G.hint = ''; SFX.drum(); say(R.s.ride.good ? '先鋒倒了！' : '先鋒衝過去了，步兵上橋！'); if (R.s.ride.good) warm(); };
// 這一波要用的圖：敵人的大圖，還有錘兵這一波穿什麼顏色的甲（同一套零件換色）
const crew = f => f.team || [f], sheetOf = f => `foot-${ARENA_OPPS[f.k].weapon}-${ARENA_OPPS[f.k].col}`, metal = f => { const h = crew(f).find(q => q.k === 'hammer'); return h && h.art; };
function warm() { const f = R.s && now(); if (!f) return; if (metal(f)) WarView.brew(metal(f)).catch(() => {}); Foot.load([Foot.back(), Foot.skin(0, arWeapon()), ...crew(f).filter(q => q.k !== 'hammer').map(sheetOf)]).catch(() => {}); }

// ---------- 下馬：一波接一波 ----------
const step0 = stepArena; stepArena = (A, dt) => { step0(A, dt); if (A.war) War.tick(A); };
function next() {
  const f = now(), L = crew(f), m = metal(f); G.mode = 'arena'; for (const q of L) Object.assign(ARENA_OPPS[q.k], { name: q.name, short: q.name }); G.ar.opp = L[0].k; G.opp = ARENA_OPPS[L[0].k]; const foes = L.map(sheetOf), need = [Foot.back(), Foot.skin(0, arWeapon()), ...foes.filter(k => !m || !/hammer/.test(k))];
  for (const k in Foot.IMG) if (/^foot-(sword|hammer)-(white|green|ochre|black)$/.test(k) && !foes.includes(k)) { delete Foot.IMG[k]; Foot.Mesh.drop(k); }      // 上一波的大圖用不到了，放掉
  fetchThen([...need.map(k => [() => Foot.IMG[k], () => Foot.load([k])]), ...(m ? [[() => WarView.wears(m), () => WarView.look(m)], [() => WarView.rig.done, WarView.rig]] : [])], () => teach([...ZN.coach(false), 'arena', ...(arWeapon() === 'hammer' ? ['hammer'] : []), ...(f.team ? ['feint'] : [])], newBout));
}
newBout = () => {
  const s = R.s, f = now(); G.mode = 'arena'; G.ar.opp = f.k; G.opp = ARENA_OPPS[f.k]; G.oppArmor = f.armor; G.mod = War.mod(s, arWeapon());
  G.A = War.enter(makeArena([G.playerArmor, G.oppArmor], [1, War.tell(s.ease)], [null, War.brain(f.k, s.ease)], [arWeapon(), G.opp.weapon], [G.mod]), s); G.A.ease = s.ease; G.A.ref.at = 1e9;
  G.V = { evN: 0, beatN: -1, pads: {}, f: [0, 1].map(Foot.make), slow: 0, tip: '', tipT: -9, key: null }; Foot.Mesh.warm([0, 1].filter(i => G.A.f[i].weapon !== 'sword').map(i => Foot.skin(i, G.A.f[i].weapon)));
  G.particles = []; G.floats = []; G.shake = G.flash = 0; G.hitStop = 0; G.cam.x = 0; G.V.cam = null; go('arena'); G.t = 0; R.pickT = 0; say(`${WN[s.i]}：${f.name}上橋了。他的${WEAPONS[G.opp.weapon].name}、${ARMORS[f.armor].name}。`); arenaCamera(1);
};
const event0 = arenaEvent; arenaEvent = e => {
  const A = G.A; if (!A.war) { event0(e); return; }
  if (e.k === 'intro' || e.k === 'caught' || e.k === 'unseen') return;
  if (e.k === 'fight') { event0(e); say('守住橋！'); return; }
  if (e.k === 'round') {
    over(`${G.opp.short}倒下了！`, `你被${G.opp.short}打倒了。`); return;
  }
  event0(e); if (e.k === 'wind' && e.foul && e.i === 0) tipMsg('刺臉：很痛，但收招慢、頭會露出來，兵器也會崩口');
};
// 一波打完（第二波由 group.js 叫）：記下帶著的傷，等一下出選擇頁；下一波的圖先抓
function over(yes, no) { const V = G.V, s = R.s; V.tipT = -9; V.slow = 0.35; V.thud = true; const won = War.after(G.A, s); SFX.cheer(won ? 1.1 : 0.2); say(won ? `${yes}${WN[s.i - 1]}守住了` : no); if (s.end === 'held') SFX.horn(); R.pickT = G.rt + 1.9; R.ok = false; if (won && !s.end) warm(); }
const pad0 = padDown; padDown = (id, x, y) => { if (G.A && G.A.war && G.A.phase === 'over') { initAudio(); return; } pad0(id, x, y); };
drawCount = () => { const A = G.A, el = A.t - A.phT; if (A.phase !== 'intro') return; const fs = clamp(LY.u * 0.085, 26, 44), y = Math.max((LY.topB || 0) + fs, toS(0, 2.5)[1]); ctx.globalAlpha = smooth(0, 0.25, el) * (1 - smooth(1.8, 2.1, el)); label(ctx, G.opp.short, W / 2, y, fs, '#ffdf8a', W - 20, 7); label(ctx, `${WN[R.s.i]}，準備！`, W / 2, y + fs, 17, '#fff3d2', W - 20, 5); ctx.globalAlpha = 1; };

// ---------- 守還是退：出現後先鎖一下，而且要停手才按得下去；只認「解鎖之後才按下」的那一次 ----------
const open = () => R.pickT && G.rt >= R.pickT, ready = () => open() && G.rt - R.pickT > LOCK && G.rt - R.tapT > QUIET;
window.addEventListener('pointerdown', () => { R.ok = ready(); R.tapT = G.rt; }, true); window.addEventListener('keydown', e => { if ((G.state === 'arena' || G.state === 'wpick') && open() && R.s && !R.s.end) { const k = e.key; if (k === '1' || k === '2') { if (ready()) { R.ok = true; (k === '1' ? DO.wgo : DO.wstay)(); } e.stopImmediatePropagation(); return; } if (!e.repeat) R.tapT = G.rt; } }, true);
const pickable = () => R.s && !R.s.end && R.ok && (G.state === 'wpick' || G.state === 'arena' && open());
DO.wstay = () => { if (!pickable()) return; R.ok = false; R.pickT = 0; SFX.click(); next(); };
DO.wgo = () => { if (!pickable()) return; R.ok = false; R.pickT = 0; SFX.click(); War.finish(R.s, 'left'); SFX.cheer(0.6); go('wend'); };
DO.wagain = () => { if (G.rt - G.stateT < 0.5) return; SFX.click(); goFight(); }; DO.whome = () => { if (G.rt - G.stateT < 0.5) return; SFX.click(); openTitle(); };
const action0 = onAction; onAction = () => {
  const s = G.state; if (s === 'wbrief') { if (G.rt - G.stateT > 0.4) { initAudio(); SFX.click(); ride(); } return; }
  if (s === 'wpick') return; if (s === 'wend') { DO.wagain(); return; } if (s === 'arena') return;
  if (s === 'result') { if (G.rt - G.stateT < 0.7) return; SFX.click(); if (R.s.ride.good) { R.pickT = G.rt - 0.3; R.ok = false; go('wpick'); } else next(); return; }
  action0();
}; DO.act = onAction;
Foot.load(['portraits']).catch(() => { /* 用到時會再抓 */ });      // 頭像要換色，等翻到那一頁才抓會先空一陣
const esc0 = onEscape; onEscape = () => { if (G.state === 'wbrief' || G.state === 'wend') { SFX.click(); openTitle(); return; } if (G.state === 'wpick' || G.state === 'arena') return; esc0(); }; DO.esc = onEscape;
const title0 = openTitle; openTitle = () => { G.ar.opp = 'sword'; title0('arena'); R.s = null; G.mode = 'arena'; };

// ---------- 每一頁 ----------
const EMB = '<svg class="emb" viewBox="-11 -11 22 22"><circle r="10" fill="#a8231f" stroke="#16100f" stroke-width="1.6"/><path d="M0 7V-6.6M0 2L-4.6-2.4V-5M0 2L4.6-2.4V-5" fill="none" stroke="#f0e2c0" stroke-width="2" stroke-linecap="round"/></svg>';
const pc = v => Math.max(1, Math.round(v * 100)), worn = (k, n, w) => `<span class="${w >= 1 ? 'x' : w > 0.5 ? 'w' : ''}">${n} ${w >= 1 ? '壞了' : w > 0.65 ? '快壞 ' + Math.round((1 - w) * 10) * 10 : Math.round((1 - w) * 10) * 10}</span>`, bar = (t, v, c, up) => `<label><span>${t}</span>${cells(Math.ceil(v * 10), 10, c)}<b>${pc(v)}</b><i>${up >= 1 ? '+' + up : ''}</i></label>`, tone = v => v < 0.45 ? 'bad' : v < 0.7 ? 'warn' : 'ok';
const money = p => `<i class="mt">${p.merit} 功勳</i><i class="coin"></i>${p.coin}`, faces = L => `<div class="trio">${L.map(q => port(q.art)).join('')}</div>`, foeCard = f => f.team ? `<div class="wf lead team">${faces(f.team)}<div><b>${EMB}三個小兵一起上</b><p>前排、長柄後排、一個候補</p><p class="d">同時最多兩個打得到你</p></div></div>` : `<div class="wf lead">${port(f.art)}<div><b>${EMB}${f.name}</b><p>${WEAPONS[ARENA_OPPS[f.k].weapon].name}・${ARMORS[f.armor].name}</p><p class="d">${BIO[f.k]}</p></div></div>`;
const me = s => `<div class="wme lead">${bar('站穩', s.poise, tone(s.poise), s.was && pc(s.poise) - pc(s.was.poise))}${bar('體力', s.top, tone(s.top), s.was && pc(s.top) - pc(s.was.top))}<div class="pt">${worn('head', '頭盔', s.wear.head)}${worn('chest', '身甲', s.wear.chest)}${worn('leg', '護腿', s.wear.leg)}</div>${s.hurt || s.dull < 1 ? `<p>${[s.hurt ? '帶著' + War.HURT[s.hurt] + (s.ride.fell ? '（落馬摔的）' : '') : '', s.dull < 1 ? `兵器崩口，力道剩 ${pc(s.dull)}` : ''].filter(Boolean).join('・')}</p>` : ''}</div>`;
const fellCost = () => `站穩少 ${pc(War.N.FALL.poise)}、體力少 ${pc(War.N.FALL.top)}`;      // 受傷這一趟代表什麼：只有落馬有影響，其他只做紀錄
function choice() {
  const s = R.s, n = s.down, a = War.sum(n, s.ease), b = War.sum(n + 1, s.ease), l = War.lose(n, s.ease), lost = { merit: a.merit - l.merit, coin: a.coin - l.coin }, on = ready() || R.lit === s.i && G.rt - R.pickT > LOCK; if (on) R.lit = s.i;
  return `<div class="res arena wpk lead${on ? '' : ' wait'}"><h2>守住 ${n} 波，還剩 ${War.left(s)} 波</h2><h3 class="me">你現在<small>站穩歸零就輸${s.was ? '，綠字是剛補回的' : ''}</small></h3>${me(s)}<h3 class="nx">下一波${now().team ? '，一對三' : '，只剩隊長'}</h3>${foeCard(now())}<p class="hw">${s.ride.fell ? `落馬的輕傷：下馬時${fellCost()}，上面已算進去。再受傷只做紀錄。` : '受傷在這個試玩版只做紀錄，不影響打鬥。'}</p><div class="two"><button class="gb lead blue" data-do="wgo" tabindex="-1">${TOUCH ? '' : '1 '}撤退<small>穩拿 ${money(a)}</small><small>不會再受傷</small><small>&nbsp;</small></button><button class="gb lead fire" data-do="wstay" tabindex="-1">${TOUCH ? '' : '2 '}${now().team ? '守下去' : '打隊長'}<small>守住共 ${money(b)}</small><small>輸了丟 ${money(lost)}</small><small>輸了多記一個傷</small></button></div></div>`;
}
Object.assign(UI.PAGES, {
  wbrief() { const s = R.s, N = War.sum; return page({ title: '守橋', back: '換裝備', wide: !portrait, cls: 'wbr', body: `<p class="lead1">紅枝軍分三波過橋。先騎馬衝一趟，再下馬守。每守住一波，可以撤退，也可以守下去。</p><div class="wrow">${s.foes.map((f, i) => `<div class="wv"><h4>${WN[i]}${['：一個人', '：一對三', '：隊長'][i]}</h4>${foeCard(f)}</div>`).join('')}</div><div class="tally">${[1, 2, 3].map(k => `<div><span>守住 ${k} 波${k < 3 ? '撤退' : ''}</span><span>${money(N(k, s.ease))}</span></div>`).join('')}<div><span>被打倒</span><span>功勳全沒，錢剩兩成，記一個傷</span></div></div><p class="note">護甲的損傷會帶到下一波；每守住一波，站穩和體力補回少掉的一半。衝陣撞落先鋒或重重打中，第一波不用打。站穩歸零就被打倒。${arWeapon() === 'hammer' ? '<b>戰錘專破盾：打拿盾的敵人，力道多一半。</b>' : ''}</p>`, foot: btn('act', '上馬衝陣', { cls: 'fire', sub: mine() + (s.ease ? '・見習' : '') }) }); },
  wpick: () => choice(),
  wend() { const s = R.s, n = s.down, p = s.pay, T = { held: ['橋守住了！', '三波都守住，紅枝軍退兵。'], left: ['你撤退了', `守住 ${n} 波，帶著戰果回營。`], lost: ['你倒在橋上', n ? '同伴把你拖回來，戰果丟了大半。' : '同伴把你拖回來，兩手空空。'] }[s.end], x = War.sum(n, s.ease), L = s.foes.map((f, i) => `<div><span>${WN[i]}・${f.name}</span><span class="${i < s.i ? 'b' : ''}">${i === 0 && s.ride.good ? '嚇跑了，算守住' : i < s.i ? '守住' : i === s.i && s.end === 'lost' ? f.team ? `倒了 ${s.kills} 個，沒守住` : '被他打倒' : '沒交手'}</span></div>`).join('');
    return page({ title: '守橋・結算', wide: !portrait, cls: 'wnd', body: `<h2>${T[0]}</h2><p class="note">${T[1]}</p><div class="wpay lead"><div><b>${p.merit}</b>功勳</div><div><b>${p.coin}</b>錢</div><div><b>${War.HURT[Math.min(2, s.hurt)]}</b>身上的傷</div></div><p class="note">${s.ride.fell ? `落馬的輕傷：下馬時${fellCost()}。` : ''}${s.ride.fell ? '別的只做紀錄' : '受傷只做紀錄，不影響打鬥'}。</p>${s.end === 'lost' && n ? `<p class="note">原本有 ${money(x)}</p>` : ''}<div class="tally"><div><span>衝陣</span><span>${s.ride.unh ? '撞落先鋒' : s.ride.good ? '重擊先鋒' : '沒撞倒'}${s.ride.fell ? '，自己落馬' : ''}</span></div>${L}</div><p class="note">試玩版：這些只顯示，不會存起來，下一趟從沒有傷開始。</p>`, foot: btn('whome', '換裝備', { cls: 'sub grey' }) + btn('wagain', '再守一次', { cls: 'fire' }) }); },
  arena() { if (!open()) return ''; if (!R.s.end) return choice(); go('wend'); return ''; },
});
const TXT = [['鐵衝之約', '守橋'], ['鐵欄之戰，對' + ARENA_OPPS.sword.short, WV ? '三波敵人，第二波一次三個' : '敵人最多三個'], ['鐵欄之戰', '守橋'], ['下馬擂台：劍盾或戰錘。', '先騎馬衝一趟，再下馬守橋。'], ['看兵器舉盾，格擋後反擊。', WV ? '每守住一波，可以撤退或守下去。' : '打倒一人後，可以守下去或撤退。'], ['贏一場得 20 錢幣，見習賽 10。', '試玩版，不動你的存檔。'], ['<b>鐵欄</b>', '<b>守橋</b>'], ['擂台操作', '步戰操作'], ['見習賽', '見習'], ['正式賽', '正式'], ['前往領主中庭', '前往石橋'], ['前往比武場', '前往石橋'], ['正在點亮擂台…', '下一個敵人上橋…'], ['已經在場上等你', '就在對岸'], ['比武規則', '規則']];
for (const k of ['title', 'loading', 'rules']) { const f = UI.PAGES[k]; UI.PAGES[k] = () => { let h = f(); for (const [a, b] of TXT) h = h.split(a).join(b); return k === 'title' ? h.split(Icons.art('judge-front')).join(Icons.art('eye-open')) : h; }; }

// ---------- 場上的字：沒有回合、分數、裁判 ----------
const $w = (id, f) => { const e = $(id); if (e && e.h !== undefined && (e.wh !== e.h || e.wk !== R.key)) { e.wh = e.h; e.wk = R.key; e.innerHTML = f(e.h); } };
function outcome() { const s = R.s, q = s.ride, P = G.res.p, O = G.res.o, hit = q.unh ? '你把先鋒撞下馬！' : q.good ? '重重一擊，先鋒撐不住了！' : P.miss ? '你刺空了' : P.foul ? '打得太低，白費了' : P.glance ? '只擦過去' : '打中了，但他還在馬上'; return `<h2>${hit}</h2><p class="sum">${q.good ? s.foes[0].name + '嚇跑了，第一波算守住，還剩兩波' : '先鋒衝過去不管了，步兵分三波上橋'}</p><p class="sum ${q.fell ? 'r' : ''}">${q.fell ? `你也落馬：站穩 −${War.N.FALL.poise * 100}、體力 −${War.N.FALL.top * 100}，帶著輕傷` : O.miss ? '他沒碰到你' : '你還坐得穩'}</p>`; }
const frame0 = UI.frame; UI.frame = () => {
  frame0(); const s = G.state; if (s === 'title') { const q = document.querySelector('[data-z=pad]'); if (q && q.firstChild && q.firstChild.data === '擂台操作') q.firstChild.data = '步戰操作'; } if (!R.s && s !== 'title') return; R.key = s + R.n + (R.s ? R.s.i : ''); WarView.sound(); if (Joust.J.floats) Joust.J.floats = Joust.J.floats.filter(f => !/^[+＋−-]?\d/.test(f.txt));
  if (s === 'ready' || s === 'charge' || s === 'result') { $w('mid', () => '衝陣<div>一趟定勝負</div>'); $w('pick', h => h.replace(/ (\d) 分/g, '')); if (s === 'result') { $w('res', outcome); const t = $('actT'); if (t.textContent !== (R.s.ride.good ? '下馬' : '下馬迎戰')) t.textContent = R.s.ride.good ? '下馬' : '下馬迎戰'; } }
  if (s === 'arena') { const me = G.A.f[0]; $w('amid', () => `${WN[R.s.i - (G.A.phase === 'over' && G.A.winner === 0 ? 1 : 0)]}<div>共三波</div>`); $w('foul', () => `<div><b>${TOUCH ? '' : 'F '}刺臉（面甲縫）</b><small>${me.fouled ? WV ? '這一波用過了' : '這個人用過了' : '很痛，但收招慢、兵器崩口'}</small></div>`); $w('akeys', h => h.replace('F 違規', 'F 刺臉')); }
};
const css = document.createElement('style'); css.textContent = `
#app.war #pb .n,#app.war #po .n,#app.war .dn,#app.war [data-do=opp],#app.war [data-do=mode][data-v=cup],#app.war [data-do=mode][data-v=joust],#app.war .got{display:none!important}
#app.war #mid div,#app.war #amid div{font-size:13px;font-weight:400;opacity:.85}
.wf{display:flex;gap:10px;align-items:center;padding:6px 10px;background:#241d26;text-align:left}.wf .niche{flex:none;width:52px;height:64px}.wf b{font-size:18px;color:var(--gold)}.wf p{margin:1px 0;font-size:15px;line-height:1.3}.wf .d{opacity:.85;font-size:14px}.emb{width:18px;height:18px;vertical-align:-3px;margin-right:5px}.wpk h3 small{font-size:13px;margin-left:8px;color:#a8e6a0}.wrow{display:grid;gap:7px;width:100%}.pg.wide .wrow{grid-template-columns:repeat(3,1fr)}
.trio{display:flex;gap:3px;flex:none}.wf .trio .niche{width:37px;height:50px}.wf.team{gap:8px}.wf.team p{font-size:14px}.wv h4{margin:0 0 2px;font-size:14px;font-weight:400;color:#d8cba8;text-align:left}.wbr .wrow{gap:5px}.wbr .wv .wf{padding:4px 9px}.wbr .tally div{padding-top:3px;padding-bottom:3px}.wbr .lead1{margin:0;font-size:16.5px;line-height:1.45}.mt{font-style:normal;margin-right:9px}.wme{padding:7px 10px;background:#1c2338}.wme label{display:flex;align-items:center;gap:8px;font-size:15px;margin:2px 0}.wme label span:first-child{width:34px;flex:none}.wme .cells{flex:1;height:13px}.wme label b{width:28px;text-align:right}.wme label>i{width:38px;font-style:normal;font-size:13px;color:#a8e6a0;white-space:nowrap}.wme .pt{display:flex;gap:6px;margin-top:5px}.wme .pt span{flex:1;text-align:center;font-size:14px;background:rgba(0,0,0,.4);border-radius:4px;padding:1px 0}.wme .pt .w{background:#8a5a12}.wme .pt .x{background:#a02318;font-weight:700}.wme p{margin:5px 0 0;font-size:14px;color:#ffb3a8}
.res.arena.wpk{margin:auto auto 0}.pg .wpk{margin:auto}#app.war.vsHammer #a1,#app.war.vsThorn #a1,#app.war.vsThorn #po{--flat:#8a2624;--tile:var(--glass-red);color:inherit}.res.arena.wpk h2{font-size:22px;margin:0 0 3px}.wpk .hw{margin:7px 0 0;font-size:14px;line-height:1.35;color:#d8cba8;text-align:center;text-wrap:balance;grid-column:1/-1}.wpk h3{margin:5px 0 3px;font-size:14px;font-weight:400;color:#d8cba8}.wpk .two{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:10px}.wpk .two .gb{min-height:92px;font-size:22px}.wpk .two small{font-size:13.5px;line-height:1.45;white-space:nowrap}.wpk.wait .two{opacity:.35;filter:grayscale(.7)}.wpk .two .coin{width:12px;height:12px}.wpk .mt{margin-right:5px}
.pg.wide .wbr .tally,.pg.wide .wnd .tally,.pg.wide .wpay{width:100%;max-width:560px;margin-left:auto;margin-right:auto}.pg.wide .wbr .lead1{text-align:center;width:100%}.wnd h2{text-align:center;width:100%;font-size:27px;margin:4px 0 0;color:var(--gold)}.wpay{display:grid;grid-template-columns:repeat(3,1fr);width:100%;max-width:440px;padding:10px 4px;background:#241d26;text-align:center;font-size:14px;box-sizing:border-box}.wpay b{display:block;font-size:26px;color:var(--gold);white-space:nowrap}@media (orientation:landscape) and (max-height:480px){.res.arena.wpk{width:min(700px,96vw);max-width:none;padding:8px 14px;display:grid;grid-template-columns:1fr 1fr;gap:3px 14px;box-sizing:border-box}.wpk h2,.wpk .two{grid-column:1/3}.wpk h3{margin:0}.wpk .wme{grid-area:3/1}.wpk h3.me{grid-area:2/1}.wpk h3.nx{grid-area:2/2}.wpk .wf{grid-area:3/2}.wpk .two{margin-top:5px}.wpk .two .gb{min-height:78px}}@media (orientation:landscape) and (max-height:480px){.wbr .wf.team{flex-direction:column;align-items:flex-start;gap:3px}}@media (orientation:landscape) and (max-width:620px){.wf .trio .niche{width:27px;height:37px}.trio{gap:2px}.wf.team b,.wbr .wf b{font-size:15.5px}.wf.team p,.wbr .wf p{font-size:13px}.res.arena.wpk h2{font-size:19px}.wpk .wme label{margin:0}}@media (max-width:345px){.wpk .two{gap:8px}.wpk .two small{font-size:12.5px}.wpk .two .gb{padding-left:4px;padding-right:4px}.wpk .mt{margin-right:3px}.wf .trio .niche{width:29px;height:40px}.trio{gap:2px}.wf.team b{font-size:16px}.wf.team p{font-size:13.5px}}`; css.textContent += `#app.war #a1 b:first-of-type::before,#app.war #po>b::before{content:'';display:inline-block;width:15px;height:15px;margin-right:4px;vertical-align:-2px;background:url("data:image/svg+xml,${encodeURIComponent(EMB.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'))}") center/contain no-repeat}`; if (WV) css.textContent += '#app.war #a1{--flat:#8a2624;--tile:var(--glass-red);color:inherit}'; document.head.appendChild(css); $('app').classList.add('war');
const WR = ['勝｜把對方打倒就算贏，一次就夠。沒有回合、時間和裁判；你倒下，這一仗就結束。', '陣｜先騎馬衝一趟。把先鋒撞落馬，或重重打中（打中頭盔、打斷槍），後面少一個敵人。自己落馬，站穩和體力先少一截。', '帶｜每打倒一人，站穩和體力補回少掉的三分之一；護甲的損傷會帶到下一個。', '選｜每打倒一人，可以守下去或撤退。撤退帶走全部；被打倒，功勳全沒、錢只剩兩成，記一個傷。'
  , '錘｜戰錘專破盾：打拿盾的敵人，每一下力道多一半。只有守橋這樣算。', '刺｜刺臉在戰場不算犯規。很痛，但多花三成體力、收招慢將近一倍、頭會露出來；刺完兵器崩口，之後每一下少一成多的力。一個敵人只能用一次。', '難｜三個敵人的本事整場固定，不會看誰領先偷偷改。見習的敵人起手慢，錢也減半。'];
for (const L of [ARENA_RULES, JOUST_RULES]) { const keep = L === ARENA_RULES ? L.filter(t => /^[②③④⑤⑥]/.test(t)) : L.filter(t => /^[③④⑤甲]/.test(t)).map(t => t.replace(/他記得你上回合.*$/, '')); if (WV) keep.forEach((t, i) => { keep[i] = t.replace('黑砧的錘', '錘兵的錘').replace('主畫面或每回合鼓聲時', '主畫面或開打前'); }); L.splice(0, L.length, ...WR, ...keep); }
Object.assign(window.KD, { onAction, onEscape, padDown, War: { R, War, WV, over, next, ride, ready, open, fetchThen, teach, say } });
})();
