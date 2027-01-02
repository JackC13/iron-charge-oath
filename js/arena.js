'use strict';
// 鐵欄之戰的流程與輸入：把手指與鍵盤變成規則核心的動作、把核心事件變成聲音與演出。規則在 rules.js，畫面在 arena-view.js。
// ============================================================
// 鐵欄之戰：流程、輸入與畫面（規則都在 <arena> 核心）
// ============================================================
const ARENA_RULES = [
  '場｜領主中庭，木欄與鐵鏈圍起的沙地。下馬步戰，武器都是鈍的，目標是把對手打倒。',
  '①｜先讓對手倒地兩次者勝，最多三回合。「站穩」條被打光就倒地。',
  '②｜左板按住＝舉盾：上半格護頭、下半格護身，可上下滑。對手高舉過頭＝打頭；劍收在腰旁、劍尖指著你＝刺身；戰錘收到腰後＝打身。',
  '③｜圓環收緊變黃時「放開」盾＝格擋！對手露出破綻，馬上反擊：點右板，或拇指不用移，直接點左板。',
  '④｜右板點一下＝快攻：上半格打頭（慢、重）、下半格打身（快）。按住約一秒、圈滿放開＝重擊。連點越打越慢、越沒力。',
  '⑤｜戰錘：第一下打到後，右板的橘環縮進金色圈帶就點，最多四拍，第四拍是收尾重錘；太早點就亂拍中斷。',
  '虛｜對手認真起來會「虛晃」：紫色虛線圓環＝等一下會換高低，看準再舉盾。',
  '白｜白棘爵士最愛虛晃，還會連換兩次：圓環沒變回實線就還會再換。晃的時候只有肩和手在動，腰腳不動。',
  '⑥｜輕甲可以閃：快點一下左板＝後撤步。中甲、重甲退不開。',
  '⑦｜違規刺臉：劍尖刺面甲的縫，傷害很大，但裁判官看到就判你倒地一次。刺胸腹（胸側）是合法的。他偶爾會轉頭……',
  '力｜攻擊、擋、舉著盾都會累，太累會出手變慢、喘到彎腰。頭盔、胸甲打壞整場不會修復。',
  '造｜小賽程每贏一場選一件改造（決賽除外），有好處也有代價，只在那一屆有效。',
  '冠｜冠軍賽輸一場就從頭再來。對手反應更快，會記住你老是打哪一邊、哪一邊常漏掉。血量和傷害不變；臨時換邊最能騙到他。',
];

function newBout() {
  G.opp = ARENA_OPPS[arOpp()]; G.oppArmor = pickOppArmor();
  const ez = arEase(), ch = champOn();
  G.A = makeArena([G.playerArmor, G.oppArmor], [1, AR.TELL * (ez ? EASE.tell : 1)], [null, arenaBrain(arOpp(), ez, ch)], [arWeapon(), G.opp.weapon], [G.mod]); G.A.ease = ez;
  G.V = { evN: 0, beatN: -1, pads: {}, f: [0, 1].map(Foot.make), slow: 0, tip: '', tipT: -9, key: null };
  Foot.Mesh.warm([0, 1].filter(i => G.A.f[i].weapon !== 'sword').map(i => Foot.skin(i, G.A.f[i].weapon)));      // 劍盾不拉彎，用不到顯示卡那一份，省下的記憶體給砍頭的新圖
  G.particles = []; G.floats = []; G.shake = G.flash = 0; G.hitStop = 0; G.cam.x = 0; G.V.cam = null;
  G.state = 'arena'; G.stateT = G.rt; G.t = 0;
  setHerald(`傳令官：「${ez ? '見習賽' : ch ? '冠軍賽' : '鐵欄之戰'}！${PLAYER.short}（${ARMORS[G.playerArmor].name}）對 ${G.opp.short}（${ARMORS[G.oppArmor].name}）！」` + (G.A.f[1].b.bias <= -0.35 ? `${G.opp.short}看你一身${ARMORS[G.playerArmor].name}，似乎有些輕敵。` : ''));
  arenaCamera(1);
}

// ---------- 擂台輸入：左＝盾、右＝劍，上半格＝頭、下半格＝身 ----------
const padHalf = (p, y, cur) => { const m = p.y + p.h / 2, dead = cur ? 10 : 0; return cur === 'up' ? (y > m + dead ? 'dn' : 'up') : cur === 'dn' ? (y < m - dead ? 'up' : 'dn') : (y < m ? 'up' : 'dn'); };
const zoneAt = (p, y) => { const r = p.k === 'g' ? LY.padG : LY.padA; return ZN ? ZN.touch(r, y, p) : padHalf(r, y, p.half || null); };      // 這一指按在哪一格
const UP_G = { up: 'high', dn: 'low' }, UP_A = { up: 'head', dn: 'chest' };
function padDown(id, x, y) {
  initAudio();
  const A = G.A; if (!A) return;
  if (A.phase === 'over') { onAction(); return; }
  let k = null;
  if (portrait) { if (y >= LY.ctrl.y - 6) k = x < W / 2 ? 'g' : 'a'; }
  else k = inRect(x, y, LY.padG) ? 'g' : inRect(x, y, LY.padA) ? 'a' : null;
  if (!k && inRect(x, y, LY.foulBtn)) { doFoul(); return; }
  if (!k) return;
  for (const o in G.V.pads) if (G.V.pads[o].k === k) return;      // 同一塊板只認先按的那一指
  const p = { k }, half = p.half = zoneAt(p, y);
  // 單手反擊窗：剛格擋成功時，拇指不用移到右板，左板點一下就是反擊（只會是快攻）
  if (k === 'g' && A.f[1].st === 'parried' && A.f[1].dur - A.f[1].t > 0.15 && A.f[0].st === 'idle') { pressAttack(A, 0, UP_A[half]); releaseAttack(A, 0); p.used = true; G.V.pads[id] = p; return; }
  G.V.pads[id] = p;
  if (k === 'g') setGuard(A, 0, UP_G[half]); else pressAttack(A, 0, UP_A[half]);
}
function padMove(id, x, y) {
  const p = G.state === 'arena' && G.V && G.V.pads[id]; if (!p) return;
  if (p.used && !ZN) return; const half = zoneAt(p, y);
  if (half === p.half) return; p.half = half;
  if (p.k === 'g' && !p.used) setGuard(G.A, 0, UP_G[half]); else aimAttack(G.A, 0, UP_A[half]);
}
function padUp(id, cancelled) {
  const p = G.V && G.V.pads[id]; if (!p) return; delete G.V.pads[id];
  if (p.used) return;
  if (p.k === 'g') dropGuard(cancelled); else releaseAttack(G.A, 0);
}
function dropGuard(cancelled) { const f = G.A.f[0], t = f.parryT, had = f.guard, quick = had && G.A.t - f.heldT < AR.HOLD_MIN; setGuard(G.A, 0, null); if (cancelled) f.parryT = t; else if (quick) stepBack(G.A, 0); }
function doFoul() { initAudio(); const f = G.A.f[0]; if (pressFoul(G.A, 0)) { f.guard = null; buzz(30); } }   // 系統中斷的觸控不算格擋
function releaseAll() { if (!G.V || !G.A) return; for (const id in G.V.pads) padUp(id, true); dropGuard(true); releaseAttack(G.A, 0); }
function arenaKey(k, down) {
  const l = k.length === 1 ? k.toLowerCase() : k, A = G.A;
  const g = ZN ? ZN.KG[l] || null : l === 'w' || l === 'ArrowUp' ? 'high' : l === 's' || l === 'ArrowDown' ? 'low' : null;
  const a = ZN ? ZN.KA[l] || null : l === 'j' || l === ' ' ? 'chest' : l === 'k' ? 'head' : null;
  if (l === 'f') { if (down && A.phase === 'fight') doFoul(); return true; }
  if (l === 'a' || l === 'ArrowLeft') { if (down) stepBack(A, 0); return true; }
  if (!g && !a) return false;
  if (A.phase === 'over') { if (l === ' ') return false; return true; }
  const V = G.V; V.keys = V.keys || [];
  if (g) {       // 兩個盾鍵同時按：以最後按的為準
    V.keys = V.keys.filter(q => q !== g); if (down) V.keys.push(g);
    if (V.keys.length) setGuard(A, 0, V.keys[V.keys.length - 1]); else dropGuard(false);
  } else if (down) { initAudio(); V.key = l; pressAttack(A, 0, a); }
  else if (V.key === l) { V.key = null; releaseAttack(A, 0); }
  return true;
}

// ---------- 打擊分級（只影響畫面與聲音；規則的停格 G.hitStop、慢動作 V.slow 維持 m5.4 的長度） ----------
// stop 人物停格（秒，計時照走）、lean 後仰、push 被打退（公尺）、shake 震動（點）、punch 鏡頭往前頂、sp 火花、dust 揚塵
const GRADE = {
  block:   { stop: 0.035, lean: 0.35, push: 0.06, shake: 2.0, punch: 0,   sp: 7,  dust: 0 },
  blockhv: { stop: 0.080, lean: 0.80, push: 0.16, shake: 6.0, punch: 0.5, sp: 12, dust: 8 },
  parry:   { stop: 0.150, lean: 0.20, push: 0.04, shake: 5.0, punch: 0.8, sp: 34, dust: 4 },
  light:   { stop: 0.055, lean: 0.80, push: 0.07, shake: 3.5, punch: 0.2, sp: 9,  dust: 0 },
  hammer:  { stop: 0.080, lean: 1.05, push: 0.11, shake: 6.0, punch: 0.4, sp: 10, dust: 4 },
  counter: { stop: 0.110, lean: 1.20, push: 0.13, shake: 7.0, punch: 0.6, sp: 20, dust: 4 },
  heavy:   { stop: 0.135, lean: 1.55, push: 0.17, shake: 9.5, punch: 1.0, sp: 24, dust: 12 },
  smash:   { stop: 0.170, lean: 1.80, push: 0.20, shake: 12,  punch: 1.3, sp: 26, dust: 16 },
  broke:   { stop: 0.190, lean: 1.80, push: 0.17, shake: 12,  punch: 1.3, sp: 22, dust: 10 },
  ko:      { stop: 0.230, lean: 1.60, push: 0.20, shake: 14,  punch: 1.6, sp: 30, dust: 14 },
};
const MQA = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null, calmA = () => !!(MQA && MQA.matches);      // 減少動態效果：不震動、不閃光、鏡頭不頂
function impact(i, name, o = {}) {      // i＝挨打的人
  const g = GRADE[name], V = G.V, v = V.f[i], w = V.f[1 - i], calm = calmA(); V.hold = Math.max(V.hold || 0, g.stop);
  v.push = Math.max(v.push, o.push ?? g.push); v.jolt = { t: 0, a: g.lean, head: o.head }; v.lean = g.lean;
  if (!calm) { G.shake = Math.max(G.shake, g.shake); V.punch = Math.max(V.punch || 0, g.punch); }
  if (g.dust) { dustAt(v.fb.x, g.dust, -v.d); if (g.dust > 7) dustAt(w.ff.x, 5, w.d); }
  return g;
}

// ---------- 擂台更新 ----------
const tipMsg = s => { G.V.tip = s; G.V.tipT = G.rt; };
function updateArena(rdt) {
  const A = G.A, V = G.V;
  let ts = 1;
  if (G.hitStop > 0) { G.hitStop -= rdt; ts = 0.04; }
  else if (V.slow > 0) { V.slow -= rdt; ts = 0.4; }
  G.ts = ts;
  // 固定步長：慢手機掉格時規則也一樣
  V.acc = (V.acc || 0) + rdt * ts; let n = 0;
  while (V.acc >= 1 / 120 && n++ < 12) { stepArena(A, 1 / 120); V.acc -= 1 / 120; }
  if (n >= 12) V.acc = 0;
  const dt = rdt * ts; G.t += dt;
  while (V.evN < A.ev.length) arenaEvent(A.ev[V.evN++]);
  if (V.thud && A.t - A.phT - V.f[A.fallen].lag > 0.4) { V.thud = false; SFX.fall(); if (!calmA()) G.shake = Math.max(G.shake, 11); dustAt(V.f[A.fallen].x - V.f[A.fallen].d * 0.55, 14, -V.f[A.fallen].d); dustAt(V.f[A.fallen].x + V.f[A.fallen].d * 0.2, 9, V.f[A.fallen].d); }      // 背部著地的那一刻
  // 鼓手：進場三拍、倒地三拍；打鬥中慢鼓，最後十秒加快
  const el = A.t - A.phT, bt = A.phase === 'fight' ? (A.left < 10 ? AR.BEAT : AR.BEAT * 2) : AR.BEAT;
  const bn = Math.floor(el / bt) + (A.phase === 'fight' ? 1000 : A.phase === 'down' ? 2000 : 0) + A.round * 10000;
  if (bn !== V.beatN) { V.beatN = bn; if (A.phase === 'fight') { if (el > bt) { SFX.drumSoft(); G.beatFlash = 0.6; } } else if (A.phase !== 'over' && el < AR.BEAT * 3.5) { SFX.drum(); G.beatFlash = 1; } }
  const hold = V.hold > 0; if (hold) V.hold -= rdt;      // 人物停格：只停演出，stepArena 照走（圓環、體力、倒數都不受影響）
  for (const i of [0, 1]) Foot.update(A, V, i, dt, rdt, hold);
  if (V.punch) V.punch = V.punch < 0.02 ? 0 : V.punch * Math.exp(-rdt * (hold ? 1 : 7));
  arenaCamera(0, rdt);
  stepParticles(hold ? Math.max(dt * 0.35, rdt * 0.3) : dt, rdt);
}
// 自己的回饋：小字、貼在各自身體旁；對手那邊放在胸口以下，頭上留給意圖標籤。同一人的新字把舊字擠掉
function floatAt(i, part, s, col) { G.floats = G.floats.filter(f => f.i !== i || f.t < 0.12); G.floats.push({ i, txt: s, col, t: 0 }); }
function drawArenaFloats() {
  const S = LY.scene, used = [LY.intent, LY.eye].filter(Boolean), hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (const f of G.floats) {
    if (f.t > 1.2) continue;
    const v = G.V.f[f.i], [px, py, sc] = toS(v.x + (f.i ? 0.15 : -0.3), (f.i ? 0.42 : 2.02) + Math.min(f.t, 0.4) * 0.3), fs = clamp(0.2 * sc, 16, 22), a = clamp((1.2 - f.t) * 3, 0, 1);
    ctx.font = `700 ${fs}px ${FONT}`; const w = ctx.measureText(f.txt).width + 10, h = fs * 1.3, b = { x: clamp(px - w / 2, S.x + 4, S.x + S.w - w - 4), y: Math.max(py - h / 2, (LY.topB || 0) + 4), w, h };
    for (let n = 0; n < 8; n++) { const o = used.find(q => hit(b, q)); if (!o) break; b.y = o.y + o.h + 2; }
    used.push(b); ctx.globalAlpha = a; label(ctx, f.txt, b.x + w / 2, b.y + h / 2, fs, f.col, undefined, 5); ctx.globalAlpha = 1;
  }
}
// 改造什麼時候算「真的發生作用」：格擋要是靠放寬的那一段才擋到的，重擊要真的打中
function arenaFit(e) {
  const A = G.A, me = A.f[0]; if (!fitsNow().length) return;
  if (e.k === 'swing' && e.i === 0) fitUse('hilt'); else if (e.k === 'block' && e.i === 0) fitUse('strap');
  else if (e.k === 'parry' && e.i === 0) { if (A.t - me.parryT > parryWin(me) / MODS.visor.m.parry) fitUse('visor'); }
  else if (e.k === 'hit' && !e.foul) { if (e.i === 1) { if (e.heavy) fitUse('pommel'); } else { fitUse('padding'); if (e.target === 'head') fitUse('visor', false); } }
}
function arenaEvent(e) {
  const A = G.A, V = G.V, me = e.i === 0, v = V.f[e.i], hit = ['hit', 'block', 'parry', 'break'].includes(e.k), p = hit ? Foot.touch(A, V, 1 - e.i, e.k !== 'hit', e.target) : null, dir = v ? -v.d : 0; arenaFit(e);
  switch (e.k) {
    case 'wind': if (e.foul) SFX.brace(); else if (!me) SFX.tell(e.target === 'head', e.target); break;
    case 'raw': if (!me) tipMsg('只攻不守，被他看穿了！舉一下盾再打'); break;
    case 'study': if (!me) tipMsg(e.never ? `他看出你從不打${e.target === 'head' ? '頭' : e.target === 'leg' ? '腿' : '身'}，只防另外兩處` : `他記住你老是${A.f[0].weapon === 'hammer' ? '錘' : e.target === 'chest' ? '刺' : '砍'}${e.target === 'head' ? '頭' : e.target === 'leg' ? '腿' : '身'}了，${ZN ? '換個地方' : '換一邊'}打！`); break;
    case 'feintTell': if (!me) { SFX.feint(); if (e.again && !V.sawAgain) { V.sawAgain = V.sawFeint = true; tipMsg('圓環還是紫色＝他會再換一次，等變回實線'); } if (!V.sawFeint) { V.sawFeint = true; tipMsg(ZN ? '他在虛晃！紫色圓環＝等一下會換部位，看準再舉盾' : '他在虛晃！紫色圓環＝等一下會換高低，看準再舉盾'); } } break;
    case 'feint': if (!me) { SFX.tell(e.target === 'head', e.target); buzz(12); } break;
    case 'beatCue': if (me) { SFX.beatCue(); buzz(8); } break;
    case 'beatEnd': if (me && A.f[0].n < 3) floatAt(0, 'head', '收招', '#d8c8a0'); break;
    case 'heat': if (!me) { tipMsg('對手被你激怒，開始認真了：出手變快，還會虛晃變招'); SFX.drum(); } break;
    case 'beat': if (!me && A.f[1].b.bt !== null) SFX.tell(A.f[1].target === 'head', A.f[1].target); break;
    case 'onbeat': if (me) { SFX.beatOk(e.q); buzz(e.q ? 18 : 10); floatAt(0, 'head', e.q ? `準！第${'一二三四'[e.n]}拍` : `第${'一二三四'[e.n]}拍`, e.q ? '#ffe28a' : '#f3e6c6'); } break;
    case 'offbeat': if (me) { SFX.spurBad(); floatAt(0, 'head', '太早！亂拍', '#ff9a8a'); tipMsg('戰錘：等橘環縮進金色圈帶、聽到「叮」再點'); } break;
    case 'step': SFX.whoosh(); v.push = 0.44; dustAt(v.x, 7, v.d); break;
    case 'dodge': floatAt(e.i, 'head', '閃開！', me ? '#a8ffc0' : '#ffb3a8'); if (me) { V.slow = 0.18; buzz(20); } break;
    case 'caught': SFX.gavel(); SFX.boo(); if (!calmA()) G.flash = Math.max(G.flash, 0.2); break;
    case 'unseen': SFX.cheer(0.4); setHerald('傳令官：「……裁判官似乎沒看見？」'); break;
    case 'charge': if (!me) { SFX.brace(); } break;
    case 'charged': if (me) { SFX.armed(); buzz(25); } break;
    case 'swing': SFX.whoosh(); break;
    case 'block': { const big = e.heavy || (e.W === 'hammer' && e.n === 1), g = impact(e.i, big ? 'blockhv' : 'block', { push: e.W === 'hammer' && !big ? 0.10 : undefined }); if (e.W === 'hammer' || big) SFX.blockHard(); else SFX.block(); sparks(p, g.sp, dir, 0.6); chips(p, big ? 7 : 3, dir); v.blockFx = V.f[1 - e.i].stopFx = G.rt; if (me) buzz(big ? 35 : 15);
      floatAt(e.i, e.target, '擋下', me ? '#cfe3ff' : '#ffb3a8'); break; }
    case 'parry': SFX.parry(); impact(e.i, 'parry'); sparks(p, me ? 38 : 24, -dir, 1.25, 0.9); v.parryFx = G.rt; V.ring = { x: p.x, y: p.y, t: G.rt, me }; G.hitStop = me ? 0.14 : 0.09; V.slow = me ? 0.45 : 0.12; if (!calmA()) G.flash = Math.max(G.flash, me ? 0.2 : 0.1); V.f[1 - e.i].push = 0.18; V.f[1 - e.i].jolt = { t: 0, a: 0.9 }; V.f[1 - e.i].hurt = null; buzz(me ? [20, 30, 40] : 60);
      floatAt(e.i, e.target, '格擋！', me ? '#ffe28a' : '#ff9a8a');
      tipMsg(me ? (TOUCH ? '格擋成功！點左板或右板，馬上反擊！' : '格擋成功！對手露出破綻，快反擊！') : '你的攻擊被格開了——小心反擊！'); if (me) SFX.cheer(0.5); break;
    case 'break': SFX.blockHard(); SFX.clang(); impact(e.i, 'heavy', { push: 0.22 }); sparks(p, 16, dir, 1); chips(p, 12, dir); v.hurt = 'break'; floatAt(e.i, e.target, A.f[e.i].weapon === 'hammer' ? '架擋被打開！' : '盾被打開！', me ? '#ff8a7a' : '#ffe28a'); break;
    case 'gasp': tipMsg(me ? '你喘到彎腰了！體力見底前先放下盾、停手休息' : '對手喘到彎腰，趁現在！'); break;
    case 'hit': {
      const ar = A.f[e.i].armor, km = ar === 'heavy' ? 1.2 : ar === 'light' ? 0.8 : 1;
      const ko = A.fallen === e.i && !A.judged, name = ko ? 'ko' : e.broke ? 'broke' : e.heavy ? e.W === 'hammer' ? 'smash' : 'heavy' : e.counter || e.foul ? 'counter' : e.W === 'hammer' ? 'hammer' : 'light';
      const g = impact(e.i, name, { head: e.target === 'head', push: ko ? undefined : e.W === 'hammer' && !e.heavy ? 0.11 + 0.05 * e.n : undefined }), up = e.target === 'head' ? 0.9 : 0.35;
      if (Chop.stab(1 - e.i) && e.target === 'chest') {      // 刺身：停得久一點、人打退得遠一點；多的火花走自己的亂數，不動 Math.random，固定種子的比賽結果才會相同
        const hv = e.heavy || ko; V.hold = Math.max(V.hold, hv ? 0.20 : 0.115); v.push = Math.max(v.push, hv ? 0.27 : 0.15); v.lean = Math.max(v.lean, hv ? 1.7 : 1.1);
        if (!calmA()) { G.shake = Math.max(G.shake, hv ? 11 : 5.5); V.punch = Math.max(V.punch || 0, hv ? 2.2 : 1.1); }
        for (let i = 0, n = hv ? 16 : 9; i < n; i++) { const a = (i * 0.618 % 1 - 0.42) * 1.5, q = 3 + (i * 0.382 % 1) * (hv ? 8 : 6); G.particles.push({ k: 'spark', c: i % 3, x: p.x, y: p.y, vx: -dir * Math.cos(a) * q * (i % 3 ? 1 : -0.7), vy: Math.sin(a) * q + 0.8, life: 0.16 + (i * 0.27 % 1) * 0.2, t: 0, size: 0.9 + (i * 0.7 % 1) }); }
      }
      if (e.W === 'hammer') SFX.hammerHit(e.heavy ? 1.25 : 0.85); else SFX.swordHit(e.heavy ? 1.25 : e.counter ? 1.05 : 0.75); if (ar === 'light' && e.target !== 'head') SFX.thud(); if (e.broke) SFX.crack();
      sparks(p, Math.round(g.sp * km), dir, up, e.heavy || ko ? 1.25 : 1); G.hitStop = e.heavy || e.counter ? 0.1 : 0.05;
      if (me && !calmA()) G.flash = Math.max(G.flash, e.heavy ? 0.12 : 0.06);
      v.flash = calmA() ? 0 : e.heavy || e.broke || ko ? 0.8 : 0.5; v.hurt = e.target; v.hurtHv = e.heavy; buzz(me ? (e.heavy ? [70, 30, 50] : 45) : e.heavy ? 40 : 20);
      floatAt(e.i, e.target, e.foul ? '違規刺臉！' : e.counter ? '反擊！' : e.n === 3 ? '收尾重錘！' : e.bare ? '打中露出的頭！' : e.heavy ? '重擊！' : e.target === 'head' ? '中頭盔' : e.target === 'leg' ? '中護腿，腳慢了' : '中胸甲', me ? '#ffb3a8' : '#ffe28a');
      if (e.broke) { plates(p, 11, dir, up); SFX.cheer(0.5); setHerald(`裁判官：「${me ? '你' : G.opp.short}的${PART_NAME[e.target]}打壞了！」`); if (me) tipMsg(e.target === 'head' ? '頭盔壞了：視線變暗，再被砍頭很危險' : e.target === 'leg' ? '護腿壞了：之後起手、收招都慢一點，也不能後撤' : ZN ? '胸甲壞了：更容易被打倒，舉中盾護身' : '胸甲壞了：更容易被打倒，舉低盾護身'); }
      break;
    }
    case 'intro': setHerald(`傳令官：「${ROUND_NAMES[A.round]}，就位！」`); break;
    case 'fight': SFX.horn(); setHerald('裁判官：「開始！」'); if (A.round === 0) tipMsg(arWeapon() === 'hammer' ? '戰錘：打到後跟著右板圓環，一拍一拍點' : ZN ? ZN.tip() : G.opp.weapon === 'hammer' ? '看對手的戰錘：高舉＝打頭、收到腰後＝打身' : '看對手的劍：高舉過頭＝打頭、收在腰旁指著你＝刺身'); break;
    case 'round': {
      V.tipT = -9;
      if (A.phase === 'over' && A.winner === 0 && !G.inCup && !G.ar.won) { G.ar.won = true; if (A.ease) { G.ar.ease = false; V.promoted = true; } saveAr(); }   // 單獨模式第一次贏：之後預設改成正式賽。賽程的勝負不影響單獨模式
      if (A.phase === 'over') { const w = A.winner === 0 ? 1 : A.winner < 0 ? 0 : -1; payout(w); cupRecord(w, `倒地 ${A.downs[1]} 比 ${A.downs[0]}`); }
      if (e.foul) { V.slow = 0.3; setHerald(`裁判官：「停手！${e.fallen === 0 ? '你' : G.opp.short}${G.A.f[e.fallen].weapon === 'hammer' ? '戳臉' : '劍尖刺臉'}，違規！判倒地一次！」`); }
      else      if (e.fallen >= 0) {
        SFX.cheer(1.2); V.slow = 0.35; V.thud = true;
        const who = e.fallen === 0 ? '你' : G.opp.short;
        setHerald(`裁判官：「停手！${who}背部著地，倒地${A.downs[e.fallen] === 2 ? '第二' : '一'}次！」`);
      } else { SFX.boo(); setHerald('裁判官：「時間到，停手！這回合沒有人倒地。」'); }
      if (A.phase === 'over') setTimeout(() => { if (G.A !== A || G.state !== 'arena') return; if (A.winner === 0) { SFX.horn(); SFX.cheer(1.3); } else SFX.drum(); setHerald(A.winner < 0 ? '傳令官：「平手，榮譽均分！」' : `傳令官：「${A.byJudge ? '裁判官判定，' : ''}勝者——${A.winner === 0 ? PLAYER.short : G.opp.short}！」`); }, 1500);
      break;
    }
  }
}

// ---------- 粒子（擂台用；長槍的粒子在 joust-view.js） ----------
// 火花、甲片、木屑都順著兵器打過去的方向飛：dir＝往左或往右、up＝往上的比例
function sparks(p, n, dir, up = 0.6, v = 1) {
  for (let i = 0; i < n; i++) { const a = Math.atan2(up, 1) + rand(-0.75, 0.75), q = rand(1.2, 6.2) * v; G.particles.push({ k: 'spark', c: i % 3, x: p.x, y: p.y, vx: dir * Math.cos(a) * q, vy: Math.sin(a) * q + 0.6, life: rand(0.18, 0.46), t: 0, size: rand(0.7, 1.3) * (0.8 + 0.3 * v) }); }
}
function bits(k, p, n, dir, up, sz) { for (let i = 0; i < n; i++) G.particles.push({ k, c: i % 3, x: p.x, y: p.y, vx: dir * rand(0.6, 3.6), vy: rand(0.8, 3.4) * (0.6 + up), life: rand(0.7, 1.15), t: 0, a: rand(0, 6), va: rand(-13, 13), size: rand(0.6, 1) * sz }); }
const plates = (p, n, dir, up) => bits('plate', p, n, dir, up, 0.065), chips = (p, n, dir) => bits('chip', p, n, dir, 0.4, 0.055);
function dustAt(x, n, d = 0) { for (let i = 0; i < n; i++) G.particles.push({ k: 'dust', x: x + rand(-0.28, 0.28), y: 0.04, vx: rand(-0.7, 0.7) + d * rand(0.2, 1.5), vy: rand(0.1, 0.8), life: rand(0.35, 0.85), t: 0, size: rand(0.06, 0.17) }); }

function stepParticles(dt, rdt) {
  // 粒子
  for (const p of G.particles) {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.k === 'spark') { p.vy -= 9 * dt; }
    else if (p.k === 'dust') { p.vx *= 0.97; }
    else { p.vy -= 9 * dt; p.a += p.va * dt; if (p.y < 0.03 && p.vy < 0) { p.y = 0.03; p.vy *= -0.32; p.vx *= 0.55; p.va *= 0.4; } }
  }
  G.particles = G.particles.filter(p => p.t < p.life);
  for (const f of G.floats) f.t += rdt;
  G.floats = G.floats.filter(f => f.t < 2.2);
  G.shake *= Math.exp(-rdt * 9); G.flash *= Math.exp(-rdt * 6);
  G.beatFlash *= Math.exp(-rdt * 8);
}

