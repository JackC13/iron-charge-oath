'use strict';
// 騎士生涯的流程：?career=1 才載入。主畫面多一個入口；進來時把裝備、錢、對手換成生涯自己的，離開時原封不動換回去。
// 生涯只寫 kd-career 和 kd-career-seen 兩個存檔，絕不寫玩家原本的 kd-gear、kd-purse、kd-cup、kd-arena、kd-seen、kd-mode。
(() => {
const C = Career, KEY = 'kd-career', KEEP = ['gear', 'coin', 'own', 'ar', 'sel', 'tab', 'slot', 'info', 'seen', 'inCup']; let keep = null, HB = null;      // HB：龍那一份程式給生涯的接口（Beast.HOST），載過才有
const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
function save() { CR.noSave = !put(KEY, JSON.stringify(CR.s)); }
function load() { const raw = get(KEY); if (raw === null) return; CR.s = C.read(raw); if (!CR.s) { CR.bad = true; put(KEY + '-bad', raw); } }
// ---------- 進出 ----------
function wearCareer() { G.gear = { ...CR.s.gear }; G.coin = CR.s.coin; G.own = Object.fromEntries(CR.s.own.map(k => [k, 1])); }
function enter() {
  if (CR.on || G.state !== 'title') return; keep = {}; for (const k of KEEP) keep[k] = G[k]; keep.ar = { ...G.ar }; keep.gear = { ...G.gear }; keep.own = { ...G.own };
  CR.on = true; G.backLbl = '回週曆'; let seen = {}; try { seen = JSON.parse(get('kd-career-seen') || '{}') || {}; } catch (e) { /* 壞掉就當沒看過 */ } G.seen = { ...keep.seen, ...seen }; SFX.click();
  if (CR.s) { wearCareer(); settle(); toWeek(); } else show('new');
}
function leave() { CR.on = false; G.backLbl = ''; Object.assign(G, keep); keep = null; SFX.click(); openTitle(); }
function show(v) { CR.view = v; CR.t = G.rt; G.state = 'career'; G.stateT = G.rt; G.kb = null; G.kbOn = false; UI.refresh(); }
// 上次關掉時正在打：先結清那一回合，立刻存檔，再重開也是一樣
function settle() { const L = CR.s.live; if (!L) return; const foul = L.foul, r = C.settle(L); if (r) { if (L.mode === 'beast') C.finishHunt(CR.s, false, 0, '中途離開，算輸'); else C.finish(CR.s, r.won, r.txt + '（中途離開）', foul); } save(); }
// 回到週曆：依進度決定停在哪一頁
function toWeek() {
  const s = CR.s; if (HB && HB.on) HB.dress(false); idleRiders(); Object.assign(G, { inCup: false, mod: MOD0, fits: [], cupMsg: null, A: null, pay: null, particles: [], floats: [], scores: [0, 0], history: [], round: 0, shake: 0, flash: 0, hitStop: 0, warnT: -9 }); CR.pick = CR.ab = CR.fit = CR.mk = ''; CR.opt = -1;
  wearCareer(); if (!s.end) { const F = CUP_FOES[C.keyNow(s)]; G.sel = F.mode; G.ar = { opp: F.mode === 'arena' ? F.key : 'sword', foe: F.mode === 'joust' ? F.key : 'oak', ease: s.ease, won: true }; if (F.mode === 'arena') G.mode = 'arena'; warmHome(); }
  show(s.end ? 'end' : s.cup && s.cup.offer ? 'fit' : 'week');
}
function openGearPage() { const s = CR.s; if (!s || s.live || s.end) return; SFX.click(); G.state = 'title'; G.stateT = G.rt; G.tab = 'gear'; G.info = 'body'; G.slot = 'body'; G.warnT = -9; G.kb = null; UI.refresh(); }
// ---------- 每一頁的主按鈕 ----------
function press() {
  const s = CR.s, wait = G.rt - CR.t; if (wait < 0.3) return; const no = () => SFX.spurBad();
  switch (CR.view) {
    case 'new': SFX.horn(); CR.s = C.fresh({ ease: CR.ease }); CR.bad = false; save(); toWeek(); return;
    case 'week': { if (s.live) { if (s.live.mode === 'beast') hunt(); else fight(); return; } const p = CR.pick || (s.cup ? 'cup' : ''); if (!p) { no(); return; }
      if (p === 'bout' || p === 'cup') fight(); else if (p === 'rest') { SFX.click(); C.rest(s); save(); toWeek(); } else { SFX.click(); if (p === 'train' && !CR.ab) CR.ab = ''; show(p); } return; }
    case 'train': if (!CR.ab || !C.train(s, CR.ab)) { no(); return; } SFX.armed(); save(); toWeek(); return;
    case 'hunt': hunt(); return;
    case 'craft': { const k = CR.mk; if (!k || !(s.parts.includes(k) ? C.wearPart(s, s.part === k ? '' : k) : C.craft(s, k))) { no(); return; } SFX.armed(); save(); UI.refresh(); CR.t = G.rt; return; }
    case 'errand': { if (CR.opt < 0) { no(); return; } const n = C.errand(s, CR.opt); if (!n) { no(); return; } CR.said = n; save(); SFX.click(); show('said'); return; }
    case 'said': SFX.click(); toWeek(); return;
    case 'fit': if (!CR.fit || !C.takeFit(s, CR.fit)) { no(); return; } SFX.armed(); save(); toWeek(); return;
    case 'help': SFX.click(); toWeek(); return;
    case 'end': { SFX.click(); const g = C.carryGear(s), a = C.carryAb(s); CR.g = g.sort((x, y) => PRICE[y] - PRICE[x])[0] || ''; CR.a = a.sort((x, y) => s.ab[y] - s.ab[x])[0] || ''; CR.ease = s.ease; show('again'); return; }
    case 'again': SFX.horn(); CR.s = C.again(s, CR.g, CR.a, CR.ease); save(); toWeek(); return;
  }
}
function back() { SFX.click(); if (G.state === 'title') { toWeek(); return; } if (['train', 'errand', 'help', 'hunt', 'craft'].includes(CR.view)) toWeek(); else if (CR.view === 'again') show('end'); else if (CR.view === 'said') toWeek(); else leave(); }
// ---------- 比武 ----------
function fight() {
  const s = CR.s; if (!C.canFight(s)) { SFX.spurBad(); return; }
  if (!dressed()) { G.state = 'title'; G.stateT = G.rt; UI.refresh(); return; }      // 沒穿齊：帶去換裝頁，傳令官提醒
  SFX.click(); soloOn(CUP_FOES[C.keyNow(s)].mode); goFight();
}
// ---------- 遠征：打 js/beast 的那隻龍 ----------
// 程式和圖第一次要去才載：一份一份照順序，載過的不重來；失敗可以重試或返回，還沒站到龍面前就不收錢
const PACK = ['assets/beast/dragon.js', 'js/beast/rules.js', 'assets/beast/body.js', 'js/beast/rig.js', 'js/beast/room.js', 'js/beast/skin.js', 'js/beast/moves.js', 'js/beast/fx.js', 'js/beast/play.js']; let got = 0;
const script = f => new Promise((ok, no) => { const e = document.createElement('script'); e.src = f + '?v=' + BUILD; e.onload = () => ok(); e.onerror = () => { e.remove(); no(new Error(f)); }; document.head.appendChild(e); });
async function pack(q) { while (got < PACK.length) { const f = PACK[got]; await script(f); if (f === PACK[got]) got++; } if (!HB) { HB = Beast.HOST; HB.end = slain; HB.result = spoilsPage; HB.done = toWeek; const E = arenaEvent; arenaEvent = e => { const L = CR.on && CR.s.live; if (L && L.mode === 'beast' && e.k === 'fight') { L.in = true; save(); } E(e); }; } q.n++; }
let packing = null; const packOnce = q => packing || (packing = pack(q).finally(() => { packing = null; }));
function hunt() {
  const s = CR.s; if (!s.live && !C.can.hunt(s)) { SFX.spurBad(); return; } if (!dressed()) { G.state = 'title'; G.stateT = G.rt; UI.refresh(); return; }
  SFX.click(); soloOn('arena'); const q = G.loadArt = { hunt: true, n: 0, of: 4, t: G.rt, fail: false, opp: 'green' }, live = () => CR.on && G.state === 'loading' && G.loadArt === q; G.state = 'loading'; G.stateT = G.rt;
  packOnce(q).then(() => { if (!live()) return null; HB.dress(true); q.n = 1; const L = HB.fetch(); q.n = 4 - L.length; return Promise.all(L.map(p => p().then(() => { q.n++; }))); }).then(() => {
    if (!live()) return; if (G.seen.beast) { meet(); return; } G.coach = { keys: ['beast'], pages: COACH.beast.map(p => ({ ...p })), i: 0, start: meet }; G.state = 'coach'; G.stateT = G.rt;
  }, () => { if (live()) q.fail = true; });
}
function meet() {      // 站到龍面前：付準備費，套上能力、傷勢、部件；龍的強度只看第幾年第幾週
  const s = CR.s, L = C.startHunt(s); if (!L) { toWeek(); return; } const D = C.dragon(s); G.coin = s.coin; G.mod = C.huntMod(s); HB.tag = D.age.replace('的', ''); HB.open({ ...D, wind: D.wind * G.mod.look, open: G.mod.open }); save(); if (s.hurt) setHerald(`鐵喉龍守在峽谷口。你帶${C.HURT[s.hurt]}：${C.woundTell(s.hurt, 'beast')}。`);
}
function slain(A) { const s = CR.s, a = [s.coin, s.fame, s.mat]; if (!CR.on || !s.live) return; const n = C.finishHunt(s, A.winner === 0, Object.values(A.f[1].wear).filter(v => v >= 1).length); CR.haul = { coin: C.N.HUNT.WIN[0], fame: s.fame - a[1], mat: s.mat - a[2], hurt: n.lines.find(t => /傷/.test(t)) || '' }; save(); }
const spoilsPage = (A, bk) => CareerView.spoils(A, bk);
const num2 = a => a.map(v => Math.max(0, Math.min(1, v)));
// 開打：套上能力、傷勢、改造和對手的強度；接續的比武把打過的回合放回去
const woundCry = s => `傳令官：「對${G.opp.short}（${ARMORS[G.oppArmor].name}），就位！」你帶${C.HURT[s.hurt]}：${C.woundTell(s.hurt, G.mode)}。`;      // 開打前再說一次傷的影響
const B0 = newBout; newBout = () => {
  if (!CR.on) return B0(); const s = CR.s, f = C.foe(s), L = C.start(s); G.mod = C.mod(s, C.fits(s)); B0(); const A = G.A, [me, op] = A.f, b = op.b;
  op.mod = C.foeMod(f); op.tell = op.tell0 *= G.mod.look; b.c = { ...b.c, even: true, heat: 1.3 }; b.heat = f.heat;      // even：認真程度整場固定，不看誰佔上風
  if (L.round) { A.round = L.round; A.downs = L.downs.slice(); A.log = L.log.map(l => ({ ...l })); if (L.wear) A.f.forEach((q, i) => { q.wear = { ...L.wear[i] }; }); if (L.stam) A.f.forEach((q, i) => { q.stam = Math.min(q.mod.top, L.stam[i] + AR.REST / q.mod.cap); }); }
  save(); setHerald(s.hurt ? woundCry(s) : L.round ? `傳令官：「接著打！${ROUND_NAMES[L.round]}，就位！」` : `傳令官：「${PLAYER.short}（${ARMORS[G.playerArmor].name}）對 ${G.opp.short}（${ARMORS[G.oppArmor].name}）！」`);
};
const M0 = newMatch; newMatch = () => {
  if (!CR.on) return M0(); const s = CR.s, f = C.foe(s), L = C.start(s); G.mod = C.mod(s, C.fits(s)); M0(); G.opp = { ...G.opp, sigma: G.opp.sigma * f.sig, sp: G.opp.sp * f.sp };
  if (L.habit) G.habit = { ...L.habit }; else L.habit = { shield: G.habit.shield, aim: G.habit.aim };
  if (L.round) { G.round = L.round; G.scores = L.scores.slice(); G.history = L.hist.map(h => ({ ...h, fell: h.fell.slice() })); } if (L.stam) G.stam = L.stam.slice();
  newPass(); save(); if (s.hurt) setHerald(woundCry(s));
};
const P0 = pickOppArmor; pickOppArmor = () => CR.on ? C.armorNow(CR.s) : P0();
const E1 = arenaEvent; arenaEvent = e => {
  const L = CR.on && CR.s.live, A = G.A;
  if (L && L.mode === 'arena') {
    if (e.k === 'fight') { L.in = true; save(); }      // 從這一刻起關掉就算這回合倒地
    else if (e.k === 'round') { Object.assign(L, { in: false, round: A.phase === 'over' ? A.log.length : A.round, downs: A.downs.slice(), log: A.log.map(l => ({ fallen: l.fallen, foul: !!l.foul, t: l.t })), wear: A.f.map(q => ({ head: num2([q.wear.head])[0], chest: num2([q.wear.chest])[0], leg: num2([q.wear.leg || 0])[0] })), stam: num2(A.f.map(q => q.stam)) }); if (e.foul && e.fallen === 0) L.foul++; save(); }
  }
  E1(e);
};
const S0 = startCharge; startCharge = () => { S0(); const L = CR.on && CR.s.live; if (L) { L.in = true; save(); } };
// 撞上的那一刻就記分（動畫還沒跑完就關掉也算數）；分出勝負時 cupRecord 已經先結算
const R0 = resolve; resolve = t => {
  R0(t); const L = CR.on && CR.s.live; if (!L || L.mode !== 'joust') return; const r = G.res;
  L.in = false; L.round = G.round + 1; L.scores = [G.scores[0] + r.p.pts, G.scores[1] + r.o.pts]; L.stam = num2([stamAfter(G.stam[0], G.playerArmor, r.spP, G.mod), stamAfter(G.stam[1], G.oppArmor, r.spO)]);
  L.hist.push({ p: r.p.pts, o: r.o.pts, pTarget: G.P.target, pShield: G.P.shield, oTarget: G.O.target, oShield: G.O.shield, fell: [!!r.o.unh, !!r.p.unh], pZone: r.p.glance || r.p.miss ? null : r.p.zone }); save();
};
// 一場打完：錢、名聲、傷當下入帳；結果頁的收入那一行也用這個
const Y0 = payout; payout = w => { if (!CR.on) Y0(w); };
const Q0 = cupRecord; cupRecord = (won, txt) => {
  if (!CR.on) return Q0(won, txt); const s = CR.s, L = s.live; if (!L) return; const a = [s.coin, s.fame, s.hurt, s.week], n = C.finish(s, won, txt, L.foul), t = n.lines.join('　'), m = (k, d) => { const q = t.match(k); return q ? +q[1].replace('−', '-') : d; };
  G.pay = { coin: `${m(/錢 ([+−]\d+)/, 0)}　名聲 ${(v => (v >= 0 ? '+' : '−') + Math.abs(v))(s.fame - a[1])}${s.hurt > a[2] ? `　受了${C.HURT[s.hurt]}` : ''}`, item: '', swap: '' }; save();
};
// ---------- 接到原本的流程（只在 CR.on 時生效） ----------
const T0 = openTitle; openTitle = v => CR.on ? toWeek() : T0(v);
const A0 = onAction; onAction = () => { if (!CR.on || G.state !== 'career' && G.state !== 'title') return A0(); initAudio(); if (G.state === 'career') press(); else if (G.rt - G.stateT > 0.25) { SFX.click(); toWeek(); } };
const E0 = onEscape; onEscape = () => CR.on && (G.state === 'career' || G.state === 'title') ? back() : E0();
const A1 = onAction; onAction = () => { if (CR.on && G.state === 'loading' && G.loadArt.hunt) { if (G.loadArt.fail) hunt(); return; } A1(); };
const load0 = UI.PAGES.loading; UI.PAGES.loading = () => G.loadArt.hunt ? CareerView.road() : load0();
const own = (f0, f) => (...a) => CR.on ? f(...a) : f0(...a);
saveGear = own(saveGear, () => { CR.s.gear = { ...G.gear }; save(); });
savePurse = own(savePurse, () => { CR.s.coin = G.coin; CR.s.own = Object.keys(G.own); save(); });
saveCup = own(saveCup, () => {}); saveAr = own(saveAr, () => {});
markSeen = own(markSeen, ks => { for (const k of ks) G.seen[k] = 1; put('kd-career-seen', JSON.stringify(G.seen)); });
Object.assign(DO, {
  act: () => onAction(), esc: () => onEscape(), career: enter,
  cpick(v) { if (CR.pick !== v) { CR.pick = v; SFX.click(); } }, cab(v) { if (CR.ab !== v) { CR.ab = v; SFX.click(); } }, copt(v) { if (CR.opt !== +v) { CR.opt = +v; SFX.click(); } }, cfit(v) { if (CR.fit !== v) { CR.fit = v; SFX.click(); } },
  cmk(v) { if (CR.mk !== v) { CR.mk = v; SFX.click(); } }, cshop() { const s = CR.s; if (s.live) return; SFX.click(); CR.mk = C.PARTK.find(k => C.canCraft(s, k)) || ''; show('craft'); },
  cgear: openGearPage, chelp() { SFX.click(); show('help'); }, cease(v) { CR.ease = v === '1'; SFX.click(); }, cg(v) { CR.g = CR.g === v ? '' : v; SFX.click(); }, ca(v) { CR.a = CR.a === v ? '' : v; SFX.click(); },
  creset() { if (G.rt - CR.ask > 3) { CR.ask = G.rt; SFX.spurBad(); return; } CR.ask = -9; CR.s = null; try { localStorage.removeItem(KEY); } catch (e) { /* 存不了就算了 */ } SFX.drum(); show('new'); },
});
UI.PAGES.career = () => CareerView.VIEW[CR.view]();
const title0 = UI.PAGES.title; UI.PAGES.title = () => CR.on ? CareerView.gear() : title0().replace('<div class="slot">', `<button class="cgo lead" data-do="career" data-v="" tabindex="-1">${CareerView.pic('book')}<b>騎士生涯</b><small>${CR.s ? CR.s.end ? '年終' : `${CareerView.yearName(CR.s.year)}第 ${CR.s.week} 週` : '從頭開始'}</small></button><div class="slot">`);
// ---------- 鍵盤：1～5 選卡片、方向鍵移動、Enter 確定、G 換裝、M 部件、H 說明 ----------
window.addEventListener('keydown', e => {
  if (!CR.on || G.state !== 'career' && G.state !== 'title' || e.metaKey || e.ctrlKey) return; const k = e.key, l = k.toLowerCase(); e.stopImmediatePropagation(); if (e.repeat) return;
  if (k === 'Escape') { e.preventDefault(); onEscape(); }
  else if (k === 'Tab' || /^Arrow/.test(k)) { e.preventDefault(); G.kbOn = true; UI.move(k === 'Tab' ? e.shiftKey ? 'Prev' : 'Next' : k.slice(5)); }
  else if (k === ' ' || k === 'Enter') { e.preventDefault(); const b = G.kbOn && UI.focused(); if (b) doBtn(b); else onAction(); }
  else if (G.state === 'title') { initAudio(); if (k >= '1' && k <= '4') wearSet(ARMOR_PICK[+k - 1]); else if (k === '5' || k === '6') setWeapon(WEAPON_ORDER[+k - 5]); else if (l === 'g') onEscape(); }
  else if (l === 'g' && CR.view === 'week') openGearPage(); else if (l === 'm' && CR.view === 'week' && (CR.s.mat || CR.s.parts.length)) DO.cshop(); else if (l === 'h' && CR.view === 'week') DO.chelp();
  else if (k >= '1' && k <= '5') { const b = [...$('page').querySelectorAll('.bd .card,.bd .opt')][+k - 1]; if (b && b.dataset.do) doBtn(b); }
}, true);
load();
// 三個小圖：載到之後才換上，載不到就用現成的圖示
const art = new Image(); art.src = new URL(`assets/career/icons.webp?v=${BUILD}`, location.href).href; art.decode().then(() => { document.documentElement.style.setProperty('--cic', `url("${art.src}")`); ['train', 'errand', 'rest'].forEach((k, i) => { CareerArt[k] = `${i * 50}% 0`; }); CR.icons = true; UI.refresh(); }, () => {});
const beastArt = new Image(); beastArt.src = new URL(`assets/career/hunt.webp?v=${BUILD}`, location.href).href; beastArt.decode().then(() => { document.documentElement.style.setProperty('--hic', `url("${beastArt.src}")`); ['hunt', 'horn', 'hide'].forEach((k, i) => { CareerArt[k] = `${i * 50}% 0`; }); UI.refresh(); }, () => {});      // 剪自龍的圖（tools/career-hunt-icons.py）
window.KDC = { get HB() { return HB; }, CR, C, save, load, toWeek, settle, enter, leave };      // 自動測試用
})();
