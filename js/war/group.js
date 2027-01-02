'use strict';
// 「前後排」的流程和畫面（?war=bridge 才載入，排在 play.js 後面）。group=2、3 是單獨的小樣本：直接下馬，前排一個、後排一個。
// 不加 group 就是守橋的第二波（WV）：開場、選擇頁、結算都用 play.js 的，這裡只管一對三怎麼打、怎麼畫。
// group=3 另外先載 trio.js：T3 就是它；group=2 沒有 T3，下面寫著 T3 的都不會跑。
// 後排在規則裡一直站在「單挑的位置」，碰不碰得到、擋不擋得住都和平常一樣算；只有畫的時候才把人擺到前排的右後方、長柄接長，再把錘頭（柄尾）對回原本該碰到的那一點。
// 長柄的總長固定：手往柄尾滑，錘頭就伸得遠；手往錘頭滑，就是站著等的樣子。
(() => {
const X = KD.War, R = X.R, WV = X.WV, { btn, page, port, cells } = UI.kit, M = 235.6, P = Group.N;
const LONG = 1.20 * M, SC = 0.88, LIFT = 0.36, BACK_X = 2.05, STEP = 1.80, ASIDE = 0.28, NAME = ['前排', '後排', '候補'], T3 = typeof Trio === 'undefined' ? null : Trio, grp = () => !!(G.A && G.A.grp && G.state === 'arena'), D = Math.PI / 180;
const FOE = WV ? ['front', 'back', 'spare'].map(w => Waves.WHO[w]) : Group.PAIR.map(k => War.FOES.find(f => f.k === k)); if (T3 && !WV) { FOE[2] = { ...FOE[2], name: '紅衣劍兵' }; Object.assign(ARENA_OPPS[FOE[2].k], { name: '紅衣劍兵', short: '紅衣劍兵' }); }

// ---------- 換成後排那一組：規則的對手、畫面的人偶、擋住和彈反的演出、對手的名字 ----------
const NEAR = { s: 1.04, y: -0.16 };      // 後排出手時站的地方：往畫面下方跨半步，站到前排前面那一側（多大、多低）
let inB = 0;
function pair(fn) {
  const A = G.A, V = G.V, B = V.B; if (!B || inB || !A.back) return fn(); const s = [V.f[1], V.gd, V.wd, G.opp, G.oppArmor]; inB = 1;
  V.f[1] = B.v; V.gd = B.gd; V.wd = B.wd; G.opp = B.opp; G.oppArmor = B.armor; try { return Group.pair(A, fn); } finally { inB = 0; B.gd = V.gd; B.wd = V.wd; [V.f[1], V.gd, V.wd, G.opp, G.oppArmor] = s; }
}
// 玩家現在面對誰：後排正在打、或剛打到盾上，就看後排；玩家自己出手一定是打前排
function face() {
  const A = G.A, V = G.V, B = V.B; if (!B || !A.back || A.phase !== 'fight') return 0; if (Group.backBusy(A)) return attacking(A.f[0]) && !(A.back.st === 'swing') ? 0 : 1;
  const g = B.gd || B.wd; if (!g || !g.foe || g.u > 0.9 || A.f[0].st !== 'idle' || incoming(A.f[1])) return 0; return 1;
}

// ---------- 流程 ----------
const go = st => { G.state = st; G.stateT = G.rt; };
if (!WV) goFight = () => { G.playerArmor = fightArmor(); R.s = War.fresh(); Object.assign(R.s, { grp: 1, ease: G.ar.ease, foes: FOE.map(f => ({ ...f, armor: R.s.foes.find(q => q.k === f.k).armor })) }); R.n++; G.opp = ARENA_OPPS[FOE[0].k]; go('wbrief'); };
function start() {
  G.mode = 'arena'; G.opp = ARENA_OPPS[FOE[0].k]; const need = [Foot.back(), Foot.skin(0, arWeapon()), ...FOE.map(f => `foot-${ARENA_OPPS[f.k].weapon}-${ARENA_OPPS[f.k].col}`)];
  X.fetchThen(need.map(k => [() => Foot.IMG[k], () => Foot.load([k])]), () => X.teach([...ZN.coach(false), 'arena', ...(arWeapon() === 'hammer' ? ['hammer'] : []), 'feint'], newBout));
}
const solo = newBout; newBout = () => {
  const s = R.s, L = WV ? Waves.team(s) : s.foes; if (!L) { solo(); return; } const [a, b] = L; G.mode = 'arena'; G.ar.opp = a.k; G.opp = ARENA_OPPS[a.k]; G.oppArmor = a.armor; G.mod = MOD0;
  G.A = WV ? Waves.make(s, { armor: G.playerArmor, weapon: arWeapon() }) : Group.make({ armor: G.playerArmor, weapon: arWeapon() }, L, s.ease); if (WV) G.mod = G.A.f[0].mod; G.A.ease = s.ease; const o = ARENA_OPPS[b.k];
  G.V = { evN: 0, beatN: -1, pads: {}, f: [0, 1].map(Foot.make), slow: 0, tip: '', tipT: -9, key: null, B: { v: Foot.make(1), gd: null, wd: null, opp: o, armor: b.armor, w: 0, x: BACK_X, e: 0.5, lit: 0, up: 0, feet: null }, lab: [] }; if (T3) G.V.C = T3.fresh();
  if (arWeapon() === 'hammer') Foot.Mesh.warm([Foot.skin(0, 'hammer')]); pair(() => Foot.Mesh.warm([Foot.skin(1, 'hammer')])); G.particles = []; G.floats = []; G.shake = G.flash = 0; G.hitStop = 0; G.cam.x = 0; go('arena'); G.t = 0; R.pickT = 0; X.say(''); G.heraldT = -99; arenaCamera(1); if (WV) G.V.M = 1;
};
if (!WV) { const act0 = onAction; onAction = () => { if (G.state === 'wbrief') { if (G.rt - G.stateT > 0.4) { initAudio(); SFX.click(); start(); } return; } act0(); }; DO.act = onAction; KD.onAction = onAction; }
const swapT = () => { const A = G.A; return A.phase === 'swap' ? A.t - A.phT : -1; }, walkT = () => T3 && G.A.third ? -1 : swapT();      // walkT：後排自己走上來（第三人還在的時候，倒一個是他上來，後排不動）

// ---------- 事件 ----------
// 還沒讓人看夠就被下一招的牌子蓋掉的短句和提示（不等你了、早有防備）：下一個空檔接著寫，累積看到 1.5 秒才算數，最多記 9 秒
const owe = (t, col, tip) => { word(0, t, col); tipMsg(tip); G.V.owe = { q: G.V.lab[G.V.lab.length - 1], tip, left: 1.5, born: G.rt, last: G.rt }; };
const repay = () => { const o = G.V && G.V.owe; if (!o) return; const dt = G.rt - o.last; o.last = G.rt; if (G.rt - o.born > 9 || G.A.phase !== 'fight' || o.left <= 0) { G.V.owe = null; return; } if (LY.intent) { o.q.at += dt; return; } o.left -= dt; if (!G.V.lab.includes(o.q)) G.V.lab.push(o.q); o.q.at = Math.max(o.q.at, G.rt - 1.3 + Math.min(o.left, 1)); if (G.V.tip !== o.tip || G.rt - G.V.tipT > 2.8) { G.V.tip = o.tip; } G.V.tipT = Math.max(G.V.tipT, G.rt - 2.6); };
const word = (who, t, col) => { G.V.lab = G.V.lab.filter(q => q.who !== who); G.V.lab.push({ who, t, col, at: G.rt }); };
const event0 = arenaEvent; arenaEvent = e => {
  const A = G.A, V = G.V; if (!A.grp) { event0(e); return; }
  if (e.b && A.back && e.k !== 'round') { if (e.k === 'bump') { bump(); return; } pair(() => event0(e)); if (e.k === 'parry' && e.i === 0) { tipMsg('長柄盪開了！後排要隔一陣子才能再插手'); word(1, '長柄被盪開！', '#ffe28a'); } return; }
  if (e.k === 'wary') { owe('早有防備！', '#ffd0b8', `他們早有防備：你的反擊只剩 ${pct(P.WARY)} 的力。主動出手一次就恢復`); return; }
  if (e.k === 'still' && P.PUSH) { owe('不等你了！', '#ffd0b8', '你一直等：他們出手變快，站穩也不再恢復。主動出手一次就恢復'); return; }
  if (e.k === 'still') { word(0, '站穩不再恢復', '#ffd0b8'); tipMsg('一直等他先打：兩邊的站穩都不再自己恢復，你主動出手就好'); return; }
  if (e.k === 'swap' && T3) { const c = A.third; V.slow = 0.3; V.thud = true; SFX.cheer(1); V.clash = null; X.say(c ? `前排倒了！候補的${FOE[2].name}跑上來，還剩兩個` : '又倒一個！後排走上來，只剩他了'); word(c ? 2 : 1, c ? '候補：換我！' : '換我！', '#ffd0b8'); V.tipT = -9; return; }
  if (e.k === 'relief') { const q = WV ? Waves.team(R.s)[2] : R.s.foes[2]; V.f[1] = Foot.make(1); V.gd = V.wd = null; V.C = null; V.face = 0; V.load = A.load; G.opp = ARENA_OPPS[q.k]; G.oppArmor = q.armor; G.ar.opp = q.k; V.tag = null; X.say('候補站定，繼續打！你回了一口氣'); return; }
  if (e.k === 'swap') { X.say(''); V.slow = 0.3; V.thud = true; SFX.cheer(1); word(1, '換我！', '#ffd0b8'); tipMsg('前排倒了！後排走上來'); V.tipT = G.rt + 0.6; return; }
  if (e.k === 'front') { const B = V.B; V.f[1] = B.v; V.gd = V.wd = null; V.old = B; V.B = null; G.opp = B.opp; G.oppArmor = B.armor; G.ar.opp = FOE[1].k; X.say(T3 ? '最後一個，打倒就贏！' : '剩他一個，打倒就贏！'); return; }
  if (e.k === 'fight') { SFX.horn(); tipMsg(arWeapon() === 'hammer' ? '你打得到的是前排。後排舉起長柄時，一樣看部位舉柄' : '你打得到的是前排。後排舉起長柄時，一樣看部位舉盾'); return; }
  if (e.k === 'round' && WV) { X.over('三個都倒下了！', `你被打倒了。倒了 ${A.dn} 個小兵`); return; }
  if (e.k === 'round') { const s = R.s, won = A.winner === 0; s.down = T3 ? won ? 3 : A.dn : won ? 2 : A.back ? 0 : 1; s.i = s.down; s.end = won ? 'held' : 'lost'; s.secs = A.t - 2.1; V.tipT = -9; V.slow = 0.35; V.thud = true; SFX.cheer(won ? 1.2 : 0.2); if (won) SFX.horn(); X.say(won ? T3 ? '三個都倒下了！' : '兩個都倒下了！' : '你被打倒了。'); R.pickT = G.rt + 1.9; R.ok = false; return; }
  event0(e); if (e.k === 'parry' && e.i === 0 && A.back && A.f[1].again) tipMsg(TOUCH ? '他撞到後排了！兩個都停住，趁現在打' : '他撞到後排了！兩個都停住，趁現在打');
};
function bump() {      // 彈反前排：他往後撞到後排
  const A = G.A, V = G.V, f = V.f[1], b = V.B.v; f.push = 0.34; b.push = 0.4; V.B.knock = A.t; b.jolt = { t: 0, a: 1.5 }; b.hurt = null; b.lean = 1.2; V.B.hit = G.rt; V.hold = Math.max(V.hold || 0, 0.16); if (!calmA()) { G.shake = Math.max(G.shake, 8); } SFX.clang(); SFX.thud();
  const p = { x: 1.42, y: 1.34 }; V.clash = { ...p, t: G.rt }; sparks(p, 16, 1, 0.8, 0.9); dustAt(1.3, 10, 1); dustAt(1.6, 6, 1); word(1, '撞成一團！', '#ffe28a');
}

// ---------- 每格：前排、後排、玩家各更新一次 ----------
const upd0 = Foot.update; Foot.update = (A, V, i, ...a) => {
  if (!A.grp || V !== G.V || inB) { upd0(A, V, i, ...a); return; }
  if (i === 0) { const n = face(); if (V.face && !n && V.B) V.B.gd = V.B.wd = null; if (!V.face && n) V.gd = V.wd = null; V.face = n; if (n) pair(() => upd0(A, V, 0, ...a)); else upd0(A, V, 0, ...a); return; }
  upd0(A, V, 1, ...a); if (V.B && A.back) pair(() => upd0(A, V, 1, ...a)); stand(a[0]); if (T3) T3.sound();
};
// 長柄：手在柄上的位置（e：錘頭那一側多伸多少，0～1，其餘留在柄尾）、後排往前踏多少
const jabbing = (v, f) => f.target === 'chest' && f.n === 1 && (busy(f) || ['rec', 'beat', 'parried'].includes(f.st) && !!v.kind && !!v.kind.jab);
function stand(dt) {
  const A = G.A, V = G.V, B = V.B || V.old; if (!B || !B.v.rg) return; const back = !!V.B, f = back ? A.back : A.f[1], v = B.v, act = busy(f), jab = jabbing(v, f), k = (w, to, t) => to + (w - to) * Math.exp(-dt / t);
  B.e = k(B.e, back ? act ? jab ? 0.05 : f.target === 'head' ? 0.30 : 0.04 : 0.36 : jab ? 1 : 0, 0.10);
  B.tall = k(B.tall ?? 1, back && f.st === 'idle' ? 1 : 0, f.st === 'idle' ? 0.16 : 0.07);      // 站著等的時候把長柄立起來，錘頭露在前排肩膀上面
  B.show = k(B.show || 0, back && (f.st === 'wind' || f.st === 'charge' || T3 && f.st === 'swing' && f.target === 'chest' && !jab) ? 1 : 0, f.st === 'swing' ? f.target === 'chest' ? 0.045 : 0.025 : 0.13);
  const t = walkT(), u = t < 0 ? back ? 0 : 1 : smooth(0.9, 2.5, t); B.up = u; B.lit = k(B.lit, back && (act || (f.st === 'rec' || f.st === 'beat') && f.t < 0.4 || f.st === 'parried') ? 1 : u > 0 ? 1 : 0, 0.08);
  const on = f.st === 'swing' ? smooth(0.02, 0.092, f.t) : 0, end = back && f.st === 'idle' && A.phase !== 'fight' && B.aim, held = end ? (B.was === 'swing' ? B.endT = A.t : B.endT ?? -9) > A.t - 0.25 : (f.st === 'rec' || f.st === 'beat' || f.st === 'parried') && back && B.aim && f.t < 0.10;      // end：打倒你的那一下，規則馬上讓他站回去，畫面還是停一下
  if (back && (f.st === 'swing' || held && B.was === 'swing')) { const h = v.rg.p.H; if (!end) B.aim = [v.x - (h[0] - Rig.OX) / M, (Rig.OY - h[1]) / M]; if (held) B.hit = true; } B.was = f.st;      // 規則裡錘頭碰到的那一點：每一步都跟著單挑的姿勢算（不能等到畫的時候才算，畫得慢就會對到舊的點），打到的那一步再算最後一次
  B.w = on ? Math.max(B.w, on) : held ? 1 : k(B.w, 0, 0.12); if (!on && !held && B.w < 0.02) B.aim = null; B.over = back && B.aim && (on > 0.3 || held || end && B.over && A.t - B.endT < 0.5 || B.over && f.st !== 'idle' && f.st !== 'swing' && f.t < 0.34); B.top = f.st === 'swing' || held ? 1 : 1 - smooth(0.18, 0.34, f.t);
  const room = back && A.phase === 'fight' && !attacking(A.f[0]) && (f.st === 'swing' || held || f.st !== 'idle' && f.st !== 'wind' && f.st !== 'charge' && f.t < 0.35 || (f.st === 'wind' || f.st === 'charge') && f.dur - f.t < 0.42) ? A.f[0].guard !== null || A.t - A.f[0].parryT < 0.6 ? ASIDE : 0.06 : 0; B.aside = k(B.aside || 0, room, 0.075);      // 後排打過來時，前排往旁邊讓半步；你一出手他就站回來
  B.side = k(B.side || 0, back && A.phase === 'fight' && (f.st === 'wind' || f.st === 'charge' || f.st === 'swing' || held || f.st !== 'idle' && f.t < 0.35) || held ? 1 : 0, 0.13);      // 出手時往畫面下方跨半步，站到前排旁邊，打完再退回去
  const wind = back && (f.st === 'wind' || f.st === 'charge') ? smooth(0.55, 0.10, f.dur - f.t) : 0, far = act && f.target === 'chest' ? BACK_X - (T3 && !jab ? 0.50 : 0.3) : f.target === 'leg' ? BACK_X - 0.2 : BACK_X, goal = lerp(far, B.step || STEP, f.st === 'swing' || held || B.w > 0.5 ? 1 : wind); B.x = k(B.x, goal + (v.bk || 0) * (A.t - (B.knock ?? -9) < 1 ? 0.7 : 0.25) * (held ? 0 : 1), f.st === 'swing' ? 0.03 : 0.10);
}
const busy = Group.busy;
// 守橋第二波開場：錘兵從右邊大步走上來。身體照時間往前，兩腳輪流踩在橋面上，踩著就不動；搆不到就蹲低，腿不拉長
const marching = () => { const t = WV ? T3.marchT() : -1; return t >= 0 && G.V.M.x0 && t < G.V.M.end ? t : -1; }, goX = t => lerp(G.V.M.x0, BACK_X, T3.dash(t / G.V.M.end));
function gait(p, S, t) {
  const V = G.V, E = V.M, n = E.n = E.n || Math.max(4, Math.round((E.x0 - BACK_X) / 0.62)), T = E.end / n, out = []; ['aL', 'aR'].forEach((a, j) => { const rest = -S.s * (p[a][0] - Rig.OX) / M, L = [E.x0 + rest]; let q = null; for (let i = 0; i < n; i++) { const from = L[L.length - 1]; if (i % 2 !== j) continue; const t0 = i * T, t1 = t0 + T * 0.92, last = i >= n - 2, to = last ? BACK_X + rest : goX(Math.min(E.end, t1 + T * 0.5)) + rest * 0.35; L.push(to); if (t >= t0 && t < t1) q = { from, to, u: (t - t0) / (t1 - t0) }; else if (t >= t1) q = { from: to, to, u: 1, i }; else if (!q) q = { from, to: from, u: 1, i: -1 }; } out.push({ a, x: lerp(q.from, q.to, smooth(0, 1, q.u)), up: q.u < 1 ? 26 * Math.sin(Math.PI * q.u) : 0, on: q.u >= 1, i: q.i }); });
  return out;
}
function spot() { const mt = marching(); if (mt >= 0) return { s: SC, y: LIFT, x: goX(mt) }; const B = G.V.B || G.V.old, u = B.up, s = lerp(SC, 1, u); const q = clamp((BACK_X - B.x) / (BACK_X - STEP), 0, 1); const sd = (B.side || 0) * (1 - u); return { s: lerp(s, NEAR.s, sd), y: lerp((LIFT - 0.12 * q) * (1 - u), NEAR.y, sd), x: lerp(B.x, B.v.x, u) }; }
// 這一刻真正要畫的骨架：柄接長、手滑到位；出手時把錘頭（柄尾）對準規則裡碰到的那一點
function bones() {
  const V = G.V, B = V.B || V.old, v = B.v, r = v.rg, back = !!V.B, f = back ? G.A.back : G.A.f[1], p = { ...r.p }, sh = th => { const y = (p.yaw || 0) * D, c = Math.cos(y), t = th * D; return [Math.cos(t) * c, -Math.sin(t) * c + 0.38 * Math.abs(Math.sin(y))]; }, S = spot();
  for (const k of ['H', 'kR', 'aR', 'kL', 'aL', 'W', 'hr', 'hl']) p[k] = [...p[k]]; const u0 = sh(p.th), g = [p.H[0] - u0[0] * p.dR, p.H[1] - u0[1] * p.dR], jab = jabbing(v, f);
  const L0 = p.bl + LONG, near = (a, b) => { while (a - b > 180) a -= 360; while (a - b < -180) a += 360; return a; }; const fl = Math.cos((p.yaw || 0) * D) < 0 ? 180 : 0; let th = p.th, x = S.x, ex = LONG * B.e;      // fl：姿勢表裡錘在身後有兩種寫法（見 anvil.js 的 behind），轉了半圈的那種角度差 180
  if (B.tall > 0.01) th = lerp(th, near(66 + fl, th), B.tall);      // 站著等：長柄立著
  if (back && B.show > 0.01 && f.target !== 'leg') th = lerp(th, near((jab ? 202 : f.target === 'head' ? 38 : T3 ? 138 : 126) + fl, th), B.show);      // 舉起來給你看：打頭舉得高高的往你這邊倒、打身斜扛在肩後、打腿垂到地上，三種一眼不同
  { const c = sh(th), y = g[1] + c[1] * (p.dR + ex - L0) - Rig.OY - 0.2 * M; if (c[1] < -0.3 && y > 0) ex = Math.min(LONG, ex - y / c[1]); }      // 柄尾撐在腳前面的地上，不會插進地裡：手往柄尾滑
  if (back && B.w > 0.01 && B.aim) {
    const q = { th, ex, x: S.x }, sg = jab ? -1 : 1, yw = (p.yaw || 0) * D, c = Math.cos(yw), k = 0.38 * Math.abs(Math.sin(yw));
    for (let n = 0; n < 16; n++) {      // 站在 x、柄要轉幾度、伸多長，錘頭才會剛好到那一點；伸到底還不夠（或太長）就多踏一步（或退一點）。人轉了身（yaw）柄的方向會偏一點，要一起解，不然會差到 8 公分
      const tx = (Rig.OX + (q.x - B.aim[0]) * M / S.s - g[0]) * sg, ty = (Rig.OY - (B.aim[1] - S.y) / S.s * M - g[1]) * sg, a = tx * tx / c / c + ty * ty, need = a / (k * ty + Math.sqrt(k * k * ty * ty + a * (1 - k * k))); q.th = near(Math.atan2(k - ty / need, tx / need / c) / D, th);
      const e = jab ? L0 - p.dR - need : need - p.dR; q.ex = clamp(e, 0, LONG); q.x += (jab ? q.ex - e : e - q.ex) * tx / need * sg / M * -S.s;
    }
    th = lerp(th, q.th, B.w); ex = lerp(ex, q.ex, B.w); if (f.st === 'swing') B.step = clamp(q.x, 1.15, 2.0); x = lerp(S.x, q.x, B.w); if (B.w > 0.98) B.e = ex / LONG;
  }
  const bl = L0, dR = p.dR + ex, dL = p.dL + ex;
  p.th = th; p.bl = bl; p.dR = dR; p.dL = dL; const u = sh(th); p.H = [g[0] + u[0] * dR, g[1] + u[1] * dR]; S.x = x; const mt = marching(), W2 = mt >= 0 && gait(p, S, mt); if (W2) { const need = Math.max(0, ...W2.map(q => { const [k, h] = q.a === 'aL' ? ['kL', 'hl'] : ['kR', 'hr'], o = r.p, H = [p.W[0] + p[h][0], p.W[1] + p[h][1]], l = Math.hypot(o[k][0] - o.W[0] - o[h][0], o[k][1] - o.W[1] - o[h][1]) + Math.hypot(o[q.a][0] - o[k][0], o[q.a][1] - o[k][1]) - 0.6, dx = Rig.OX - (q.x - S.x) * M / S.s - H[0]; q.px = dx + H[0]; return q.on ? p[q.a][1] - Math.sqrt(Math.max(0, l * l - dx * dx)) - H[1] : 0; })); B.dip = B.dip === undefined ? need : Math.max(need, B.dip * 0.85); for (const k of ['W', 'C', 'sR', 'sL', 'hd', 'H', 'wL']) if (p[k]) p[k] = [p[k][0], p[k][1] + B.dip]; }
  const J = arms(p, r.art, B.w > 0.4); if (W2) { const F = B.feet = [{ k: ['aL', 'kL', 'hl'] }, { k: ['aR', 'kR', 'hr'] }]; B.ft = G.A.t; W2.forEach((q, i) => { F[i].x = q.x; F[i].y = S.y + S.s * (Rig.OY - p[q.a][1]) / M; F[i].u = 1; ik(p, r, F[i].k, q.px, p[q.a][1] - q.up); q.at = S.x - S.s * (p[q.a][0] - Rig.OX) / M; }); B.gait = W2; } else if (back || S.y > 0.001) foot(B, p, r, S); if (!B.aim) B.hit = false; if (B.hit) { B.hit = false; B.miss = Math.hypot(S.x - S.s * (p.H[0] - Rig.OX) / M - B.aim[0], S.y + S.s * (Rig.OY - p.H[1]) / M - B.aim[1]); B.hits = (B.hits || 0) + 1; } return { p, S, J };
}
// 手臂長度固定：柄轉了角度以後左手搆不到，就沿著柄往右手滑；還是搆不到，碰到的那一刻整個人跟過去（上身長短不變），其他時候整支柄靠過來。肩膀最多自己動 2.5 公分（和 anvil.js 的 near2 一樣）
function arms(p, art, hold) {
  for (const k of ['C', 'sR', 'sL', 'hd', 'wL']) p[k] = [...p[k]]; const d0 = p.dL, d1 = p.dR + (p.dL < p.dR ? -42 : 42); const T0 = Math.hypot(p.C[0] - p.W[0], p.C[1] - p.W[1]); let J = Rig.solve(p, art);
  if (p.on > 0.3 && J.slipL > 6) { let a = 0, b = 1; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; p.dL = lerp(d0, d1, m); if (Rig.solve(p, art).slipL > 6) a = m; else b = m; } p.dL = lerp(d0, d1, b); J = Rig.solve(p, art); }
  for (let n = 0; n < 8; n++) { let any = false; for (const s of 'RL') { const l = J['slip' + s]; if (l < 6.5) continue; any = true; const q = p['s' + s], k = 1 - 6 / l, dx = (J['s' + s][0] - q[0]) * k, dy = (J['s' + s][1] - q[1]) * k; if (hold) { p.aR[0] += dx; p.aL[0] += dx; for (const c of ['W', 'C', 'sR', 'sL', 'hd']) { p[c][0] += dx; p[c][1] += c === 'W' ? Math.max(0, dy) : dy; } const t = Math.hypot(p.C[0] - p.W[0], p.C[1] - p.W[1]), e = (T0 - t) / t; for (const c of ['C', 'sR', 'sL', 'hd']) { if (c !== 'C') { p[c][0] += (p.C[0] - p.W[0]) * e; p[c][1] += (p.C[1] - p.W[1]) * e; } } p.C = [p.W[0] + (p.C[0] - p.W[0]) * (1 + e), p.W[1] + (p.C[1] - p.W[1]) * (1 + e)]; } else { p.H[0] -= dx; p.H[1] -= dy; } J = Rig.solve(p, art); } if (!any) break; }
  return J;
}
// 後排前踏、後退時腳踩在原地，差太多才抬起來跨過去（骨長不變）
function foot(B, p, r, S) {
  const F = B.feet || (B.feet = [{ k: ['aL', 'kL', 'hl'] }, { k: ['aR', 'kR', 'hr'] }]), now = G.A.t, dt = clamp(now - (B.ft ?? now), 0, 0.1); B.ft = now;
  const far = (o, n, m) => { const [a, k, h] = o.k, q = r.p, H = [p.W[0] + p[h][0], p.W[1] + p[h][1]], L = Math.hypot(q[k][0] - q.W[0] - q[h][0], q[k][1] - q.W[1] - q[h][1]) + Math.hypot(q[a][0] - q[k][0], q[a][1] - q[k][1]) - 0.6; return Math.hypot(p[a][0] - (o.x - n) * M / S.s - H[0], p[a][1] - (o.y - m) * M / S.s - H[1]) > L; };      // 腿伸直也搆不到原來踩的地方：這隻腳就抬起來跨，不在地上拖
  F.forEach((o, i) => { const [a] = o.k, n = S.x - S.s * (p[a][0] - Rig.OX) / M, m = S.y + S.s * (Rig.OY - p[a][1]) / M; if (o.x === undefined || Math.hypot(o.x - n, o.y - m) > 0.7) { o.x = n; o.y = m; o.u = 1; } const e = Math.hypot(o.x - n, o.y - m);
    if (o.u >= 1 && (e > 0.09 && F[1 - i].u >= 1 || far(o, n, m))) { o.u = 0; o.f = o.x; o.g = o.y; } if (o.u < 1) { o.u = Math.min(1, o.u + dt / 0.13); o.x = lerp(o.f, n, smooth(0, 1, o.u)); o.y = lerp(o.g, m, smooth(0, 1, o.u)); }
    ik(p, r, o.k, p[a][0] - (o.x - n) * M / S.s, p[a][1] - (o.y - m) * M / S.s - (o.u < 1 ? 14 * Math.sin(Math.PI * o.u) : 0)); });
}
function ik(p, r, [a, k, h], x, y) {      // 腳踝放到 (x, y)，膝蓋照原本彎的方向，骨頭長短不變
    const H = [p.W[0] + p[h][0], p.W[1] + p[h][1]], K = p[k], Q = p[a], o0 = r.p, l1 = Math.hypot(o0[k][0] - o0.W[0] - o0[h][0], o0[k][1] - o0.W[1] - o0[h][1]), l2 = Math.hypot(o0[a][0] - o0[k][0], o0[a][1] - o0[k][1]), L = l1 + l2 - 0.5, z = Math.min(1, L / Math.max(1, Math.hypot(x - H[0], y - H[1]))); x = H[0] + (x - H[0]) * z; y = H[1] + (y - H[1]) * z; const dy = y - H[1];
    const d = Math.max(1, Math.hypot(x - H[0], dy)), c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sd = Math.sign((Q[0] - H[0]) * (K[1] - H[1]) - (Q[1] - H[1]) * (K[0] - H[0])) || -1, w = Math.atan2(dy, x - H[0]) + sd * Math.acos(c); p[k] = [H[0] + Math.cos(w) * l1, H[1] + Math.sin(w) * l1]; p[a] = [x, y];
}

// ---------- 畫 ----------
let buf = null, bx = null;
const draw0 = Foot.draw;
function long(x, A, v, toXY) {      // 用長柄的骨架畫他
  const r = v.rg, q = bones(), k = clamp(G.cam.s * DPR, 120, 340) / M, o = Rig.draw(q.p, r.art, AnvilPoses.OD[r.od], k, q.J); if (!o) { draw0(x, A, v, toXY); return q; } o.k = k; const s = [r.p, r.J, r.im]; r.p = q.p; r.J = q.J; r.im = o; try { draw0(x, A, v, toXY(q.S)); } finally { [r.p, r.J, r.im] = s; r.im = null; } return q;
}
let dark = 0; const view = v => S => (x, y) => toS(S.x + (x - v.x) * S.s, S.y + y * S.s).map((n, i) => i === 2 ? n * S.s : n);
Foot.draw = (x, A, v, toXY) => { if (WV && !inB && A && A.grp && v === G.V.f[1] && T3.drawRun('front')) return; if (T3 && A && A.grp && v === G.V.f[1] && !inB && !dark) { const B = G.V.B, a = B && B.over ? 0.40 * B.top : 0; if (a > 0.02) { dark = 1; try { T3.shade(x, a, c => Foot.draw(c, A, v, toXY)); } finally { dark = 0; } return; } } if (A && A.grp && v === G.V.f[1] && !inB) { if (A.phase === 'swap') { fallen(x, A, v, toXY); return; } if (G.V.old && v.rg && Rig.ok) { long(x, A, v, view(v)); return; } const a = (G.V.B && G.V.B.aside || 0); if (a > 0.004) { const h = 0.035 * Math.sin(Math.PI * clamp(a / ASIDE, 0, 1)); draw0(x, A, v, (X, Y) => toXY(X + a, Y + h)); return; } } draw0(x, A, v, toXY); };
function fallen(x, A, v, toXY) { const t = swapT(), a = 1 - smooth(1.25, 1.75, t); if (t > 1.2 && !v.gone) { v.gone = 1; for (const d of [-0.1, -0.6, -1.0]) dustAt(0.9 - d, 7, 0); } if (a < 0.02) return; x.save(); x.globalAlpha *= a; draw0(x, A, v, toXY); x.restore(); }
function drawBack() {
  const V = G.V, B = V.B; if (!grp() || !B || !G.A.back || !B.v.p) return; const c = ctx.canvas; if (!buf) { buf = document.createElement('canvas'); bx = buf.getContext('2d'); } if (buf.width !== c.width || buf.height !== c.height) { buf.width = c.width; buf.height = c.height; }
  bx.setTransform(1, 0, 0, 1, 0, 0); bx.globalCompositeOperation = 'source-over'; bx.clearRect(0, 0, c.width, c.height); bx.setTransform(DPR, 0, 0, DPR, 0, 0);
  pair(() => { const v = B.v; if (v.rg && Rig.ok) B.q = long(bx, G.A, v, view(v)); else { B.q = { S: spot() }; draw0(bx, G.A, v, view(v)(B.q.S)); } });
  const dim = 0.36 * (1 - B.lit); if (dim > 0.01) { bx.setTransform(1, 0, 0, 1, 0, 0); bx.globalCompositeOperation = 'source-atop'; bx.fillStyle = `rgba(38,30,46,${dim})`; bx.fillRect(0, 0, c.width, c.height); }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(buf, 0, 0); ctx.restore();
}
// 打過來的時候長柄從前排的身側伸過去，是在他前面：從錘頭到後面那隻手，連同他的兩隻手和前臂，再疊一次在最上面，看得到是誰的手、錘頭碰到哪裡
const nearer = () => { const B = grp() && G.V.B; return !!(B && B.side > 0.45 && G.A.back); };      // 他已經站到前排前面：整個人疊在最上面
const parts0 = drawParticles; drawParticles = () => {
  if (nearer()) { drawBack(); parts0(); return; }
  const B = grp() && G.V.B; if (B && B.over && B.q && B.q.p) {
    const { p, S, J } = B.q, at = ([x, y]) => toS(S.x - S.s * (x - Rig.OX) / M, S.y + S.s * (Rig.OY - y) / M), h = at(p.H), b = at(J.butt), k = h[2] * S.s, g = (p.on > 0.5 ? Math.max(p.dR, p.dL) : p.dR) / p.bl;
    const bar = (a, c, w) => { const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, x = -(c[1] - a[1]) / l * w * k, y = (c[0] - a[0]) / l * w * k; ctx.moveTo(a[0] - x, a[1] - y); ctx.lineTo(c[0] - x, c[1] - y); ctx.lineTo(c[0] + x, c[1] + y); ctx.lineTo(a[0] + x, a[1] + y); ctx.closePath(); }, dot = (a, r) => { ctx.moveTo(a[0] + r * k, a[1]); ctx.arc(a[0], a[1], r * k, 0, 7); };
    ctx.save(); ctx.beginPath(); bar(h, [lerp(h[0], b[0], g), lerp(h[1], b[1], g)], 0.05); dot(h, 0.3); for (const q of p.on > 0.5 ? 'RL' : 'R') { const w = at(J['w' + q]), e = at(J['e' + q]); dot(at(J['g' + q]), 0.1); dot(w, 0.08); bar(e, w, 0.08); } ctx.clip('nonzero'); ctx.globalAlpha *= B.top; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(buf, 0, 0); ctx.restore();
  }
  parts0();
};
const judge0 = drawJudge; drawJudge = () => { judge0(); if (T3 && T3.on()) { const near = T3.where().y < LIFT; if (!near) T3.draw(); if (!nearer()) drawBack(); if (near) T3.draw(); } else if (!nearer()) drawBack(); };      // 跑上來的人：還比後排遠就畫在他後面，越過他之後畫在前面
const gdraw0 = Guard.draw; Guard.draw = (x, A, V, front, toXY) => { if (A.grp && (A.phase === 'swap' || WV && T3.dashing('front'))) { Foot.draw(x, A, V.f[1], toXY); draw0(x, A, V.f[0], toXY); return true; } if (A.grp && V.face && A.back) { Foot.draw(x, A, V.f[1], toXY); pair(() => draw0(x, A, V.f[0], toXY)); return true; } return gdraw0(x, A, V, front, toXY); };
// 鏡頭：兩個敵人都在時，左邊看得到你整個人、右邊看得到後排舉起來的錘頭；後排出手時再退一點。背景跟著準備大一點，退得再遠也鋪得滿
const FAR = 0.60, court0 = drawCourt; drawCourt = () => { const f = CAM.FAR; if (grp()) CAM.FAR = FAR; court0(); CAM.FAR = f; };
const goal0 = camGoal; camGoal = () => {
  if (!grp()) return goal0(); const V = G.V, A = G.A, B = V.B, rest = camRest(), t = walkT(); if (!B && !(V.old && A.t - A.phT < 1.2)) return goal0(); if (!portrait) return [rest * 0.90, 0.35, rest];
  const act = B && A.back && (Group.backBusy(A) || ['rec', 'beat', 'parried'].includes(A.back.st) && A.back.t < 0.5), L = Math.min(-1.07, V.f[0].p ? Foot.pt(V.f[0], 'hip')[0] : 0) - (act ? 0.72 : 0.56), R = act ? 3.14 : 2.66, u = t < 0 ? 0 : smooth(1.2, 2.5, t);
  return [lerp(clamp(LY.scene.w / (R - L), rest * (FAR + 0.01), rest * 0.80), rest * 0.80, u), lerp((L + R) / 2, 0.1, u), rest];
};

// ---------- 誰要出手、打哪裡 ----------
const headOf = n => { const V = G.V; if (n === 2) { const q = T3.where(); return [q.x - 0.03 * q.s - (G.A.phase === 'swap' ? 0.50 : 0), q.y + 2.0 * q.s]; } if (!n) { const q = WV && T3.runAt('front'); if (q) return [q.x - 0.15, q.y + 1.95]; const [x, y] = Foot.pt(V.f[1], 'head'); return [x + (V.B && V.B.aside || 0), y]; } const B = V.B, S = B.q ? B.q.S : spot(), [x, y] = pair(() => Foot.pt(B.v, 'head')); return [S.x + (x - B.v.x) * S.s, S.y + y * S.s]; };
// 這個高度上，左右寫到哪裡才不會被切：橫式時操作板和刺臉按鈕蓋著橋面的兩邊
const btns = () => ['foul', 'zsw'].map(k => $(k).getBoundingClientRect()).filter(r => r.width).map(r => ({ x: r.left, y: r.top, w: r.width, h: r.height }));      // 蓋在橋面上的按鈕：右下刺臉、左下「操作 滑動／格子」（沒顯示的不算）
const edges = (y0, y1) => { const S = LY.scene; let L = S.x, R = S.x + S.w; if (!portrait) for (const r of [LY.padG, LY.padA, ...btns()]) if (r && y1 > r.y && y0 < r.y + r.h) { if (r.x + r.w / 2 < S.x + S.w / 2) L = Math.max(L, r.x + r.w); else R = Math.min(R, r.x); } return [L, R]; };
const place0 = placeIntent; placeIntent = () => {
  if (!grp()) { place0(); return; } const A = G.A; LY.intent = null; if (A.phase !== 'fight') return; const n = A.back && Group.backBusy(A) ? 1 : 0, o = n ? A.back : A.f[1]; if (!incoming(o)) { const L = G.V.card, B = G.V.B; if (T3 && L && B && B.over) { const [x, y] = toS(...headOf(1)); ctx.font = `700 ${L.fs}px ${FONT}`; const w = ctx.measureText('後排').width + 20; LY.intent = { ...L, x: clamp(L.x + L.w / 2 - w / 2, edges(L.y, L.y + L.h)[0] + 5, edges(L.y, L.y + L.h)[1] - w - 5), w, s: '後排', to: [x, y - 0.20 * G.cam.s] }; } else G.V.card = null; return; }      // 碰到你之後名牌再留一下，看得出是誰打的
  const fk = o.st === 'wind' && o.b && o.b.feint > 0, S = LY.scene, fs = clamp(0.19 * G.cam.s, 17, 23), s = (A.back ? NAME[n] + ' ' : '') + (fk ? '虛晃！等他換' : n ? pair(() => ZN.NAME[o.target]).replace('刺身', '打身') : ZN.NAME[o.target]); ctx.font = `700 ${fs}px ${FONT}`;
  const w = ctx.measureText(s).width + 20, h = fs * 1.65, [hx, hy] = headOf(n), a = toS(hx, hy), top = Math.max((G.V.barB || LY.topB || 0) + 6, S.y + 2), q = G.V.tag = G.V.tag || {}; if (q.n !== n || G.rt - q.t > 0.3) { q.n = n; q.x = a[0]; q.y = Math.max(top, toS(0, n ? 2.95 : 2.50)[1] - h); } q.t = G.rt; q.x = clamp(q.x, a[0] - w / 2 + 16, a[0] + w / 2 - 16);      // 卡片不跟著晃；人走出卡片底下才跟過去，尖角不會拉成一長條
  const [L, R] = edges(q.y, q.y + h); LY.intent = { x: clamp(q.x - w / 2, L + 5, R - w - 5), y: q.y, w, h, s, fs, bg: fk ? '#54287a' : n ? '#962814' : '#173f86', col: '#fff3d2', to: [a[0] + (n && o.target === 'head' ? 0.14 * G.cam.s : 0), a[1] - 0.20 * G.cam.s], n }; if (T3) G.V.card = n ? LY.intent : null;
};
const V2 = () => portrait && !!G.V.B;
const intent0 = drawIntent; drawIntent = () => {
  const b = LY.intent; if (!grp() || !b || !b.to) { intent0(); words(); return; }
  const x = clamp(b.to[0], b.x + 14, b.x + b.w - 14), y = b.y + b.h, t = Math.max(y + 8, b.to[1] - 4); ctx.beginPath(); ctx.moveTo(x - 9, y - 1); ctx.lineTo(b.to[0], t); ctx.lineTo(x + 9, y - 1); ctx.closePath(); ctx.lineJoin = 'round'; ctx.strokeStyle = LEADC; ctx.lineWidth = 5; ctx.stroke(); ctx.fillStyle = '#ffdf8a'; ctx.fill(); intent0(); words();      // 尖角指著要出手的那個人
};
function clash() {      // 撞到的那一刻：兩人中間一個大的碎玻璃爆開
  const c = G.V.clash, q = c ? (G.rt - c.t) / 0.5 : 2; if (q > 1 || q < 0) return; const [x, y, sc] = toS(c.x, c.y), n = 10; ctx.save(); ctx.globalAlpha = 1 - q * q; ctx.lineJoin = 'round'; ctx.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n + 0.2, r = (i % 2 ? 0.13 : 0.34) * (0.6 + 0.7 * Math.min(1, q * 3)) * sc; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); ctx.fillStyle = '#ffdf8a'; ctx.strokeStyle = LEADC; ctx.lineWidth = 3; ctx.fill(); ctx.stroke(); ctx.restore();
}
const fresh = () => (G.V.lab || []).some(q => q.who && G.rt - q.at < 1.3);
// 刺臉和「操作」按鈕蓋住橋面的兩角：寫在腳邊的字（你的、敵人的）往上讓到按鈕上面，也不超出左右邊（橫式往中間讓）。腳慢＝字和倒數條一起搬；傷勢（中胸甲…）＝排好之後還壓到才搬
function footY(fn) { const B = btns(), t0 = toS; toS = (x, y) => { const p = t0(x, y); if (y === 0) { const [L, R] = edges(p[1] - 6, p[1] + 18); p[0] = clamp(p[0], L + 58, R - 58); if (portrait) for (const r of B) if (p[1] < r.y + r.h && p[1] + 24 > r.y && p[0] + 60 > r.x && p[0] - 60 < r.x + r.w) p[1] = r.y - 24; } return p; }; try { fn(); } finally { toS = t0; } }
function lift(fn) { const B = btns(), l0 = label, put = [], all = G.V.flo = []; label = (c, s, x, y, fs, ...z) => { const w = ctx.measureText(s).width / 2 + 9, h = fs * 0.62 + 7; if (!portrait) { const [L, R] = edges(y - h, y + h); x = clamp(x, L + w + 14, R - w - 14); y = clamp(y, h + 12, H - h - 12); } else for (const r of B) if (x + w > r.x && x - w < r.x + r.w && y + h > r.y && y - h < r.y + r.h) { y = r.y - h; for (const q of put) if (Math.abs(q[0] - x) < q[2] + w && Math.abs(q[1] - y) < fs * 1.2) y = q[1] - fs * 1.3; put.push([x, y, w]); } if (ctx.globalAlpha > 0.25) all.push([x, y, w - 4]); l0(c, s, x, y, fs, ...z); }; try { fn(); } finally { label = l0; } }
const floats1 = drawArenaFloats, floats0 = () => { if (!grp() && !WV) { floats1(); return; } const S = LY.scene; LY.scene = { ...S, x: S.x + 22, w: S.w - 44 }; try { lift(floats1); } finally { LY.scene = S; } };      // 畫面震動時會放大一點：字離邊遠一些，那一格才不會被切
drawArenaFloats = () => { if (!grp() || !(LY.intent || fresh())) { floats0(); return; } const F = G.floats; if (LY.intent) for (const f of F) if (f.i) f.t = 9; G.floats = F.filter(f => !f.i); floats0(); G.floats = F; };      // 有人要出手、或剛撞在一起時，敵人腳邊的「中頭盔」先不畫
const drawn = () => G.floats.filter(f => f.t < 1.2 && !(f.i && (LY.intent || fresh()))), floats2 = drawArenaFloats; drawArenaFloats = () => { G.V.old1 = new Set(drawn()); floats2(); };
// 頭上的字：整個字都留在畫面裡，不被左右邊切掉，也不疊到剛排好的另一個名字（疊到就往上挪一行，上面沒位置就往旁邊讓）；橫式的刺臉按鈕也算邊
function spotName(s, x, y, fs, put = []) { ctx.font = `700 ${fs}px ${FONT}`; const w = ctx.measureText(s).width / 2 + 5, top = (G.V.barB || LY.topB || 0) + fs * 0.7; y = Math.max(y, top); let [L, R] = edges(y - fs * 0.6, y + fs * 0.6); L += w + 3; R -= w + 3; x = clamp(x, L, R);
  for (const q of put) if (Math.abs(q.x - x) < q.w + w && Math.abs(q.y - y) < fs * 1.15) { if (q.y - fs * 1.2 >= top) y = q.y - fs * 1.2; else { const a = q.x - q.w - w, b = q.x + q.w + w; x = b > R || x < q.x && a >= L ? a : b; } } const r = { s, x, y, w, fs }; put.push(r); return r; }
const showName = (r, col) => label(ctx, r.s, r.x, r.y, r.fs, col, undefined, 5);
function words() { if (!grp()) return; clash(); if (T3 && T3.on() && G.A.phase === 'fight' && !(LY.intent && LY.intent.n) && !(G.V.lab || []).some(q => G.rt - q.at < 1.3 && G.rt >= q.at) && Math.abs(headOf(0)[0] - headOf(2)[0]) > 0.42) { const [x, y] = headOf(2), p = toS(x - 0.06, y + 0.20), r = spotName('候補', p[0], p[1], clamp(0.15 * G.cam.s, 13, 17)), b = LY.intent; if (!b || r.x + r.w < b.x || r.x - r.w > b.x + b.w || r.y + r.fs * 0.6 < b.y || r.y - r.fs * 0.6 > b.y + b.h) showName(r, '#e6d9bd'); }      // 遠處等的人一直標著，看得出是候補；前排被打退、站到他前面時先不標，才不會像在說前排
  if (G.V.old1 && drawn().some(f => !G.V.old1.has(f))) return;      // 傷勢的字這一格才出現、還沒排好位置：短句晚一格再寫
  const put = (G.V.flo || []).slice(); for (const q of G.V.lab || []) { const t = G.rt - q.at; if (t > 1.3 || t < 0) continue; const V = G.V; if (q.who === 2 ? !T3.on() : q.who && !V.B) continue; const [hx, hy] = headOf(q.who), fs = clamp(0.19 * G.cam.s, 16, 22), p = toS(hx, Math.max(hy, 1.75) + (q.who === 2 ? 0.34 : 0.62)), w = (ctx.font = `700 ${fs}px ${FONT}`, ctx.measureText(q.t).width / 2 + 6); if (LY.intent) continue; ctx.globalAlpha = clamp((1.3 - t) * 4, 0, 1); const top = (G.V.barB || 0) + fs * 0.7; let y = Math.max(top, p[1] - Math.min(t, 0.3) * 30); const [L, R] = edges(y - fs * 0.7, y + fs * 0.7), x = clamp(p[0], L + w, R - w); const y1 = y, busy = y => put.some(o => Math.abs(o[0] - x) < o[2] + w && Math.abs(o[1] - y) < fs * 1.2 + G.shake * 1.5); for (const n of [q.n || 0, 0, -1.25, 1.25, -2.5, 2.5, 3.75]) { y = y1 + n * fs; q.n = n; if (y >= top && !busy(y)) break; } put.push([x, y, w]); label(ctx, q.t, x, y, fs, q.col, undefined, 5); ctx.globalAlpha = 1; } }
const threat0 = drawThreat; drawThreat = () => { if (!grp() && !WV) { threat0(); return; } const busy = grp() && G.A.back && Group.backBusy(G.A); footY(() => { if (busy) pair(threat0); else threat0(); }); };
const pads0 = drawPads; drawPads = () => { if (grp() && G.A.back && Group.backBusy(G.A)) pair(pads0); else pads0(); };
const count0 = drawCount; drawCount = () => {
  if (!grp()) { count0(); return; } const A = G.A, el = A.t - A.phT; if (A.phase !== 'intro') return; const fs = clamp(LY.u * 0.07, 22, 38), y = Math.max((LY.topB || 0) + (V2() ? 30 : 0) + fs * 0.9, toS(0, 2.85)[1]), out = 1 - smooth(1.8, 2.1, el);
  const put = []; for (const n of T3 ? [0, 1, 2] : [0, 1]) { const [hx, hy] = headOf(n), p = toS(hx + (T3 ? [-0.05, 0.30, -0.08][n] : 0), hy + (n === 2 ? 0.26 : T3 && n ? 0.38 : 0.36)); spotName(NAME[n], p[0], p[1], 18, put); }
  const V = G.V; if (WV ? el < 1.3 : !V.tight) V.tight = put.some(r => r.y - 12 < y + fs * 0.6);      // 矮的螢幕放不下大字加名字：先寫大字，收掉之後再寫名字
  const part = V.tight, big = part ? 1 - smooth(1.05, 1.25, el) : 1; ctx.globalAlpha = smooth(0, 0.25, el) * out * big;
  label(ctx, WV ? '第二波：三個一起上！' : T3 ? '小兵三個：倒一個，補一個' : '小兵兩個，一前一後', W / 2, y, fs, '#ffdf8a', W - 20, 7); if (WV && el < 1.3) label(ctx, TOUCH ? '點一下畫面略過' : '點畫面或按空白鍵略過', W / 2, y + fs * 0.95, 14, '#fff3d2', W - 20, 4);
  ctx.globalAlpha = out * (WV || part ? smooth(1.3, 1.4, el) : smooth(0, 0.25, el)); for (const r of put) showName(r, '#fff3d2'); ctx.globalAlpha = 1;
};

// ---------- 狀態列：小兵、插手條 ----------
const bar = document.createElement('div'); bar.id = 'gback'; bar.hidden = true; document.getElementById('ahud').appendChild(bar);
const frame0 = UI.frame; UI.frame = () => {
  const on = grp(), top = document.getElementById('atop'); if (on) repay(); frame0(); top.style.opacity = grp() && G.A.phase === 'fight' && (incoming(G.A.back && Group.backBusy(G.A) ? G.A.back : G.A.f[1]) || T3 && G.V.B && G.V.B.over) ? 0 : ''; if (top.style.opacity === '0') G.V.tipT = -9; document.getElementById('asay').style.visibility = grp() && fresh() ? 'hidden' : '';      // 有人要出手時只留「誰要打哪裡」的牌子，提示先收起來，才不會把牌子擠下去蓋住他的頭
  if (!on && !grp()) { bar.hidden = true; document.getElementById('atop').style.marginTop = ''; return; } const A = G.A, V = G.V, $ = k => document.getElementById(k), html = (e, t) => { if (e && e.gt !== t) { e.gt = t; e.innerHTML = t; } };
  const am = T3 ? `${WV ? '第二波' : '小兵三個'}<div>倒了 ${A.phase === 'over' && A.winner === 0 ? 3 : A.dn} 個</div>` : A.back ? '小兵<div>兩個</div>' : '小兵<div>剩一個</div>'; if ($('amid').innerHTML !== am) $('amid').innerHTML = am;
  const nm = document.querySelector('#a1 .nm em'), t = ARMORS[A.f[1].armor].name; if (nm && nm.textContent !== t) nm.textContent = t; const b1 = document.querySelector('#a1 .nm b'), t1 = T3 ? A.phase === 'swap' ? '倒下了' : W < 360 ? A.back ? '前排' : WV ? '長柄' : '最後' : A.back ? FOE[A.dn ? 2 : 0].name.slice(0, 2) + '前排' : WV ? '長柄錘兵' : '最後一個' : (A.back ? '前排' : '剩下') + (W < 360 ? '' : '小兵'); if (b1 && b1.textContent !== t1) b1.textContent = t1;
  bar.hidden = !A.back || A.phase === 'swap' && !(T3 && A.third); document.getElementById('atop').style.marginTop = bar.hidden || !portrait ? '' : '26px'; const r = $('a1').getBoundingClientRect(); V.barB = r.bottom + (bar.hidden ? 0 : portrait || H >= 480 ? 29 : 2); if (bar.hidden) return; bar.style.cssText = !portrait && H < 480 ? `left:${r.left - 176}px;top:${r.bottom - 27}px;width:168px` : `left:${r.left}px;top:${r.bottom + 5}px;width:${r.width}px`;
  const act = Group.backBusy(A), v = act ? 1 : clamp(A.load, 0, 1), hot = act || v > 0.85, off = !act && (A.load < 0 || A.back.st === 'parried'), n = act ? 8 : Math.floor(v * 8 + 0.05); html(bar, `<b>${W < 360 ? '後排' : '後排小兵'}</b>${cells(n, 8, hot ? 'bad' : 'warn')}<span>${T3 && A.phase === 'swap' ? '先停手' : act ? '出手！' : off ? '被盪開' : hot ? '要插手' : '等機會'}</span>`); const press = V.load !== undefined && A.load - V.load > 0.05; if (press) V.pushT = G.rt; V.load = A.load; bar.className = act ? 'act' : V.pushT && G.rt - V.pushT < 0.3 ? 'up' : '';
};

// ---------- 每一頁 ----------
const pct = v => Math.round(v * 100) + '%', EACH = T3 && `前排 ${pct(P.EACH[0])}、候補 ${pct(P.EACH[2])}、錘兵 ${pct(P.EACH[1])}`, HURT = T3 && `劍兵 ${pct(P.HURT[0])}、錘兵 ${pct(P.HURT[1])}`, T3IN = T3 && `三個小兵，倒一個補一個；同一時間只有一個人出手。和決鬥對手比，站穩：${EACH}；體力 ${pct(P.TOP)}；力道：${HURT}。整場固定。`, WPN = k => WEAPONS[ARENA_OPPS[k].weapon].name, mine = () => WEAPONS[G.gear.weapon].name + '、' + ARMORS[fightArmor()].name, hm = () => arWeapon() === 'hammer';
const cardOf = (f, i) => i === 2 ? `<div class="wf lead">${port(ARENA_OPPS[f.k].col)}<div><b>${NAME[i]}：${f.name}</b><p>小兵・${WPN(f.k)}・${ARMORS[f.armor].name}</p><p class="d">先在遠處等，不出手也打不到；前排倒了才跑上來補</p></div></div>` : `<div class="wf lead">${port(ARENA_OPPS[f.k].col)}<div><b>${NAME[i]}：${f.name}</b><p>小兵・${i ? '長柄錘' : WPN(f.k)}・${ARMORS[f.armor].name}</p><p class="d">${i ? `越過前排打你：錘頭高舉＝打頭、${T3 ? '往後平放' : '舉在肩旁'}＝打身、垂到地上＝打腿` : '愛虛晃；被逼急了就縮在盾後'}</p></div></div>`;
if (!WV) Object.assign(UI.PAGES, {
  wbrief() { const s = R.s; return page({ title: T3 ? '守橋・一打三' : '守橋・前後排', back: '換裝備', wide: !portrait, cls: 'wbr', body: `<p class="lead1">${T3 ? T3IN : `兩個小兵一前一後，同一時間只有一個人出手。小兵比決鬥對手弱：站穩 ${pct(P.POISE)}、體力 ${pct(P.TOP)}、力道 ${pct(P.DMG)}，整場固定。`}</p><div class="wrow ${T3 ? 'tri' : 'two'}">${s.foes.map(cardOf).join('')}</div><div class="tally g"><div><span>打得到誰</span><span>只有前排</span></div>${T3 ? '<div><span>前排倒了</span><span>候補上來，站定前沒人出手</span></div><div><span>每換一次人</span><span>站穩、體力各補回少掉的四成</span></div>' : ''}<div><span>一直追打前排</span><span>後排更快插手</span></div><div><span>彈反前排</span><span>他撞到後排，兩個都停住</span></div><div><span>彈反後排</span><span>長柄盪開，隔一陣子才再來</span></div><div><span>一直等他先打</span><span>站穩不再恢復，越擋越險</span></div></div>${hm() ? `<p class="note"><b>戰錘專破盾：打拿盾的前排，力道多${T3 ? ` ${pct(P.SMASH - 1)}` : '一半'}。</b></p>` : ''}`, foot: btn('act', '上橋', { cls: 'fire', sub: mine() + (s.ease ? '・見習' : '') }) }); },
  wend() { const s = R.s, won = s.end === 'held', g = G.A ? G.A.gs : {}; return page({ title: T3 ? '一打三・結算' : '前後排・結算', wide: !portrait, cls: 'wnd', body: `<h2>${won ? T3 ? '三個都打倒了！' : '兩個都打倒了！' : '你倒在橋上'}</h2><p class="note">${won ? '橋頭守住了。' : T3 && s.down ? `打倒了 ${s.down} 個，還剩 ${3 - s.down} 個。` : s.down ? '前排倒了，卻被後排的長柄打倒。' : '前排還站著。'}</p><div class="tally"><div><span>時間</span><span>${Math.round(s.secs)} 秒</span></div>${T3 ? [0, 2, 1].map((n, i) => `<div><span>${s.foes[n].name}</span><span class="${s.down > i ? 'b' : ''}">${s.down > i ? '打倒' : '沒打倒'}</span></div>`).join('') : `<div><span>${s.foes[0].name}</span><span class="${s.down > 0 ? 'b' : ''}">${s.down > 0 ? '打倒' : '沒打倒'}</span></div><div><span>${s.foes[1].name}</span><span class="${s.down > 1 ? 'b' : ''}">${s.down > 1 ? '打倒' : '沒打倒'}</span></div>`}<div><span>後排插手</span><span>${g.back} 次，打中你 ${g.backHit} 次</span></div><div><span>撞到後排</span><span>${g.bump} 次</span></div></div><p class="note">試玩樣本：沒有獎勵，也不會存起來。</p>`, foot: btn('whome', '換裝備', { cls: 'sub grey' }) + btn('wagain', '再打一次', { cls: 'fire' }) }); },
});
const TXT = [['敵人最多三個', T3 ? '一打三：倒一個補一個' : '前後排：一次兩個'], ['先騎馬衝一趟，再下馬守橋。', T3 ? '直接下馬，前排、後排，遠處還有一個。' : '直接下馬，前排一個、後排一個。'], ['打倒一人後，可以守下去或撤退。', '只打得到前排；彈反他，會撞到後排。']]; if (!WV) for (const k of ['title']) { const f = UI.PAGES[k]; UI.PAGES[k] = () => { let h = f(); for (const [a, b] of TXT) h = h.split(a).join(b); return h; }; }
const WR = ['勝｜前排、後排兩個小兵都打倒就贏。你倒下就結束。', '輪｜同一時間只有一個人出手，兩次攻擊中間一定留空檔。頭上的牌子寫著誰要打、打哪裡。', `後｜血條下面的「後排」條滿了，後排就插手。它自己會慢慢滿；你每打前排一下多一格。`, '撞｜彈反前排：他往後撞到後排，兩個都停住，你多一次機會。彈反後排：長柄盪開，那條要從零以下重新集。', '縮｜連續兩次只擋不打，前排就縮在盾後，換後排來打，那條也滿得比較快；你主動打前排、或後排打完兩次，他才再出手。', '僵｜連續五次都等他先打（擋住、彈反再反擊都算），兩邊的站穩都不再自己恢復，誰先撐不住誰就被打開。你主動出手一次就恢復正常。', `兵｜小兵的站穩 ${pct(P.POISE)}、體力 ${pct(P.TOP)}、力道 ${pct(P.DMG)}（和決鬥對手比），整場固定。`];
if (T3) { WR[0] = '勝｜三個小兵都打倒就贏。你倒下就結束。'; WR.splice(1, 0, `補｜前排倒了，遠處等的候補跑上來當前排；再倒一個，後排自己走上來，最後單挑。補上來的人站定之前沒有人出手，你的站穩和體力各補回少掉的 ${pct(P.REST)}。`); WR[WR.length - 1] = `兵｜和決鬥對手比，站穩：${EACH}；體力 ${pct(P.TOP)}；力道：${HURT}。整場固定，不看你打得好不好。戰錘打拿盾的前排，力道多 ${pct(P.SMASH - 1)}。`; }
if (WV) { const n = pct(War.N.REST); WR.splice(0, 2, '勝｜紅枝軍分三波過橋：一個人、一對三、隊長。守住三波就贏；你倒下就結束。沒有回合、時間和裁判。', '陣｜先騎馬衝一趟。把先鋒撞落馬，或重重打中（打中頭盔、打斷槍），第一波不用打，直接算守住。自己落馬，站穩和體力先少一截。',
  `帶｜每守住一波，站穩和體力補回少掉的 ${n}；護甲的損傷會帶到下一波。`, `傷｜受傷在這個試玩版只做紀錄：不影響打鬥，也不存起來，下一趟從沒有傷開始。只有自己落馬有影響：下馬時站穩少 ${pct(War.N.FALL.poise)}、體力少 ${pct(War.N.FALL.top)}，之後照平常補回。`, '選｜每守住一波，可以撤退或守下去。撤退帶走全部；被打倒，功勳全沒、錢只剩兩成，記一個傷。第二波倒了幾個小兵會寫在結算，沒有另外的獎勵。', '三｜第二波三個小兵一起上：前排、長柄後排，遠處一個候補。最多兩個打得到你，同一時間只有一個人出手。頭上的牌子寫著誰要打、打哪裡。', `補｜前排倒了，候補跑上來當前排；再倒一個，後排自己走上來。補上來的人站定之前沒有人出手，你的站穩和體力各補回少掉的 ${pct(P.REST)}。`);
  WR.splice(WR.findIndex(t => t.startsWith('輪')), 1); const i = WR.findIndex(t => t.startsWith('僵')); WR[i] = `僵｜第二波裡連續 ${P.STALE} 次都等他先打（擋住、彈反再反擊都算）：兩邊的站穩不再自己恢復，他們出手也快一倍。連續 ${P.WARY_AT} 次：他們有防備，你的反擊只剩 ${pct(P.WARY)} 的力。你主動出手一次，全部恢復正常。`;
  WR[WR.length - 1] = `兵｜第二波的小兵和決鬥對手比，站穩：${EACH}；體力 ${pct(P.TOP)}；力道：${HURT}；打壞你護甲的速度 ${pct(Waves.N.WEAR)}。第一波和隊長是完整的對手。`; WR.push(`錘｜戰錘專破盾：打拿盾的敵人，每一下力道多 ${pct(War.N.SMASH - 1)}，三波都一樣。只有守橋這樣算。`, '刺｜刺臉在戰場不算犯規。很痛，但多花三成體力、收招慢將近一倍、頭會露出來；刺完兵器崩口，之後每一下少一成多的力。一波只能用一次。', '難｜每個敵人的本事整場固定，不會看你打得好不好偷偷改。見習的敵人起手慢，錢也減半。'); }
for (const L of [ARENA_RULES, JOUST_RULES]) { const keep = L.filter(t => (WV ? /^[②③④⑤⑥]/ : /^[②③④⑤⑥錘刺]/).test(t)); L.splice(0, L.length, ...WR, ...keep); }
const css = document.createElement('style'); css.textContent = `#gback{position:absolute;display:flex;align-items:center;gap:5px;box-sizing:border-box;padding:3px 7px;font-size:13px;color:#f3e6c6;background:#2a2230;border-radius:6px;box-shadow:0 0 0 2px #0b0a0c,0 0 0 3px #a98442;white-space:nowrap}#gback[hidden]{display:none}#gback b{color:#fff3d2}#gback .cells{flex:1;height:10px;min-width:30px}#gback .cells i{min-width:0}#gback span{min-width:39px;text-align:right}#gback{gap:4px;font-size:12.5px;letter-spacing:-.3px}#gback.up{background:#7a4d10;transform:scale(1.04)}#gback.act{background:#962814}.pg.wide .wrow.two{grid-template-columns:repeat(2,1fr)}.pg.wide .wrow.tri{grid-template-columns:repeat(3,1fr)}.tally.g span:last-child{text-align:right}`; document.head.appendChild(css);
Object.assign(KD.War, { start, pair, bones, spot }); window.KD.Grp = { pair, spot };
})();
