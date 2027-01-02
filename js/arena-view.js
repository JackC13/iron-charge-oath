'use strict';
// 鐵欄之戰（擂台）的畫面：背景、鏡頭、裁判官、圓環、意圖標示、操作板上的動態圖。人物在 foot.js，狀態列與按鈕外觀在 ui.js。
// 只讀 G.A（規則核心）與 G.V（演出狀態）。對外：arenaLayout()、arenaCamera()、bodyPt()、drawArena()，以及輸入要用的 LY.padG／padA／foulBtn。

// ---------- 版面 ----------
const LY = {};
function arenaLayout() {
  LY.u = Math.min(W, H);
  if (portrait) {
    const hudH = clamp(H * 0.12, 84, 120), ctrlH = clamp(H * 0.33, 236, 320);
    LY.hud = { x: 0, y: 0, w: W, h: hudH };
    LY.scene = { x: 0, y: hudH, w: W, h: H - hudH - ctrlH - SA.b };
    LY.ctrl = { x: 0, y: H - ctrlH - SA.b, w: W, h: ctrlH + SA.b };
    const py = LY.ctrl.y + 34, ph = ctrlH - 34 - 12, pw = Math.min(W / 2 - 14, 260);
    LY.padG = { x: 9, y: py, w: pw, h: ph }; LY.padA = { x: W - 9 - pw, y: py, w: pw, h: ph };
    const fw = W < 390 ? Math.max(pw, 155) : 190; LY.foulBtn = { x: W - 9 - fw, y: LY.ctrl.y - 54, w: fw, h: 46 };      // 寬度要裝得下兩行字（窄的時候字也小一號，見 ui.js）
  } else {
    LY.hud = { x: 0, y: 0, w: W, h: clamp(H * 0.13, 64, 96) };
    LY.scene = { x: 0, y: 0, w: W, h: H };
    LY.ctrl = null;
    const pw = clamp(H * 0.36, 140, 230), ph = clamp(H * 0.42, 150, 250);
    LY.padG = { x: 14 + SA.l, y: H - ph - 14 - SA.b, w: pw, h: ph }; LY.padA = { x: W - pw - 14 - SA.r, y: H - ph - 14 - SA.b, w: pw, h: ph };
    const fw = Math.max(pw, TOUCH ? 160 : 172); LY.foulBtn = { x: LY.padA.x + pw - fw, y: LY.padA.y - 60, w: fw, h: 46 };
  }
}

// ---------- 鏡頭與座標 ----------
const BG = { tall: { feet: 0.865, seat: [0.5, 0.436], h: 0.046, fence: 0.545 }, wide: { feet: 0.925, seat: [0.5, 0.585], h: 0.052, fence: 0.66 } };
const FOOTGAP = () => LY.scene.h < 330 ? 64 : 72;      // 直式：腳底離操作台多高（違規鈕在下面，腳不能踩到它）
const groundY = () => LY.scene.y + (portrait ? LY.scene.h - FOOTGAP() : LY.scene.h * (LY.scene.h < 480 ? 0.95 : 0.945));
// 鏡頭：依「兩個人的身體」決定大小（不含兵器），兩人都站定時最大；被打退、倒地時退一點，靠回來再近一點。
// 每一級距離都用同一把尺（s＝一公尺幾點），地上的石板跟著同樣比例縮放，所以碰不碰得到不會看錯。
const CAM = { TALL: 2.36, W: 7.0, FAR: 0.76 };      // TALL：直立連盔飾留多高；W：平順的快慢；FAR：背景要能撐住的最遠鏡頭
const ROOT_X = 0.80, REAR = 0.62;
function camRest() { const S = LY.scene; return portrait ? Math.min(S.w / (2 * (ROOT_X + REAR) + 0.02), (S.h - FOOTGAP() - 12) / CAM.TALL) : Math.min((S.w - 2 * (LY.padG.x + LY.padG.w) - 12) / 2.86, S.h * 0.64 / CAM.TALL); }
// 一個人的身體往後、往前佔到哪裡（公尺）。躺下的人整個都要看得到
function camSpan(i) {
  const A = G.A, v = G.V.f[i], f = A.f[i], d = v.d, r = d * -ROOT_X + v.sway * 0.5, lying = f.st === 'down', el = A.t - A.phT;
  const back = v.q && v.q.rear && (f.st === 'wind' || f.st === 'charge' || f.st === 'swing' || f.st === 'rec' && v.q.l || ZN && v.rg && f.st === 'beat') ? v.q.rear + (v.q.l ? 0.06 : 0) : 0;      // 輕甲砍頭：劍舉到身後，鏡頭退一點才看得到
  const rear = lying ? (el < 0.55 && v.weapon === 'hammer' ? 1.3 : el < AR.BEAT * 2.3 || A.phase === 'over' ? 1.04 : 0.72) : f.st === 'stun' ? REAR + 0.07 + 0.09 * v.lean : f.st === 'parried' ? REAR + 0.15 : f.st === 'step' ? REAR + 0.34 : ['swing', 'rec', 'beat'].includes(f.st) ? REAR + 0.11 : REAR;
  return d * r - v.back - Math.max(rear, back);      // 自己那一側最遠到哪裡（負值，面向為正）
}
// 直式：你的兵器收到身後最遠伸到哪（公尺，量自畫面）。戰錘第三格就到底，鏡頭追不上，所以平常就先站在看得到的距離；連續出招時鏡頭也不必來回
const ARM_REACH = { sword: 1.0, hammer: 1.30, old: 1.45 };      // old：打腿的圖還沒到時用的舊姿勢
function armReach() { const v = G.V.f[0], f = G.A.f[0]; return f.st === 'down' ? 0 : -(-ROOT_X + v.sway * 0.5 - v.back - (v.weapon === 'hammer' ? ARM_REACH.hammer : Chop.leg ? ARM_REACH.sword : ARM_REACH.old)); }
// 鏡頭這一刻要去的地方（倍率、中心）；真正的鏡頭用彈簧慢慢跟過去
function camGoal() {
  const A = G.A, S = LY.scene, rest = camRest();
  let L = camSpan(0), R = -camSpan(1);      // 兩側各要看到哪裡（負＝左）
  if (A.phase === 'fight' && incoming(A.f[1])) { R += 0.06; } if (A.f[0].st === 'charge' || A.f[0].st === 'swing') R += 0.06;      // 他出手時往他那邊讓一點，兵器看得到；虛晃與真打都一樣
  const base = 2 * (ROOT_X + REAR), fit = (span, low) => Math.max(portrait ? Math.min(rest, S.w / (span + 0.02)) : rest * Math.pow(Math.min(1, base / span), 0.7), rest * low);
  let s = fit(R - L, CAM.FAR + 0.02), x = (L + R) / 2;
  if (portrait && ZN) {      // 你的兵器也要看得到：右邊至少留到原本看得到的地方（E），再往左多看一點
    const f = A.f[0], gd = G.V.gd, low = gd && gd.k === 'parry' && !gd.left && gd.foe && gd.u < 1.6 || f.st === 'wind' || f.st === 'charge' || f.st === 'swing' ? 0.746 : CAM.FAR + 0.02, E = Math.max(R, x + S.w / s / 2 - 0.01), far = Math.max(-armReach(), E + 0.02 - S.w / (rest * low));      // 兩邊同時起手：再退一點（0.738 是背景撐得住的極限）；還是裝不下就先顧對手的兵器，看得到他要打哪裡
    if (far < L) { s = fit(E - far, low); x = Math.min(x, far - 0.01 + S.w / s / 2); }
    if ((A.f[1].st === 'parried' || gd && gd.k === 'block' && gd.u < 1 && f.st !== 'idle') && ['idle', 'wind', 'charge'].includes(f.st) && typeof Guard !== 'undefined' && Guard.use()) x = gd && gd.fr && gd.foe && gd.k === 'parry' && f.st === 'idle' && gd.n1 < 32 ? Math.max(x, 0.24) : Math.min(x, 1.80 - 2.11 + Math.max(0, S.w / s / 2 - 1.80));      // 彈反後、擋完馬上反擊：錘頭會舉到身後 2 公尺，鏡頭先偏左等它；對手剛被掀開的那一段先跟著他，不然頭和劍會在畫面外
  }
  const wd = G.V.wd; if (portrait && wd && wd.foe && wd.k !== 'break' && wd.X !== undefined && wd.u < 1.6) {      // 劍盾擋住、彈反（js/ward.js）：對手被推開時頭和劍不能跑出畫面
    const r = Math.max(R, Foot.pt(G.V.f[1], 'hip')[0] + 0.30, wd.k === 'parry' && wd.u < 0.75 ? wd.X + 1.18 : -9), l = Math.min(L, Foot.pt(G.V.f[0], 'hip')[0] - 0.42); s = Math.min(s, fit(r - l, 0.746)); return [s, clamp(Math.max((l + r) / 2, r - S.w / s / 2), -0.4, 0.66), rest];
  }
  if (portrait && G.V.f[1].wX !== undefined && G.V.f[0].sr) { const r = Math.max(G.V.f[1].wX, G.V.f[1].x) + 0.52; x = Math.max(x, Math.min(r - S.w / s / 2, x + 0.3)); }      // 劍盾舉著等他砍：他站得遠一點，鏡頭跟著讓
  return [s, clamp(x, -0.4, 0.4), rest];
}
function arenaCamera(k, rdt = 0) {
  const V = G.V, [s, x, rest] = camGoal(), c = V.cam = V.cam || { s: rest, x: 0, vs: 0, vx: 0, k: '' }, key = [W, H, portrait].join(), snap = k >= 1 || c.k !== key; c.k = key;
  const w0 = CAM.W * (V.gd && V.gd.k === 'parry' && V.gd.u < 0.8 ? 1.7 : V.wd && V.wd.k === 'parry' && V.wd.u < 0.8 && portrait ? 2.2 : s < c.s && G.A.f.some((f, i) => f.st === 'wind' && f.target !== 'head' && V.f[i].q && V.f[i].q.rear) ? ZN && V.f[1].rg && portrait && G.A.f[1].target === 'chest' ? 1.25 : 1.7 : 1);      // 打身起手：人往後坐，鏡頭早一點退開（黑砧退得多，慢一點才不會覺得在衝）
  if (snap) { c.s = s; c.x = x; c.vs = c.vx = 0; } else if (rdt > 0) for (const [q, w, to] of [['s', 'vs', s], ['x', 'vx', x]]) { const u = c[q] - to, j = c[w] + w0 * u, e = Math.exp(-w0 * rdt); c[q] = to + (u + j * rdt) * e; c[w] = (c[w] - w0 * j * rdt) * e; }      // 沒有過衝的彈簧
  G.cam.s = c.s; G.cam.x = c.x; V.pz = snap ? 0 : lerp(V.pz || 0, V.punch || 0, 1 - Math.exp(-rdt * 22)); V.zoom = 1 + V.pz * 0.014;
}
function toS(x, y) { const s = G.cam.s * (G.V.zoom || 1); return [LY.scene.x + LY.scene.w / 2 + (x - G.cam.x) * s, groundY() - y * s, s]; }
const bodyPt = (i, part) => { const [x, y] = Foot.pt(G.V.f[i], part); return { x, y }; };

// ---------- 小工具 ----------
const LEADC = '#0b0a0c';
function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function label(c, s, x, y, size, col, maxW, lw = 4) { c.font = `700 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = lw; c.strokeStyle = LEADC; c.strokeText(s, x, y, maxW); c.fillStyle = col; c.fillText(s, x, y, maxW); }

// ---------- 背景 ----------
function drawCourt() {
  const S = LY.scene, q = BG[portrait ? 'tall' : 'wide'], im = Foot.IMG[Foot.back()], z = G.V.zoom || 1, gy = groundY();
  if (!im) { Foot.load([Foot.back()]).catch(() => { /* 轉向後的另一張背景，下一次再試 */ }); ctx.fillStyle = '#8d7347'; ctx.fillRect(0, 0, W, H); LY.bg = null; return; }
  // 背景和人用同一個縮放：腳踩的石板才不會滑。站定時的大小先留好退鏡頭的餘裕
  const rs = camRest(), r = G.cam.s * z / rs, S0 = portrait ? S.y + S.h : H, cover = S0 - gy + 10, far = CAM.FAR, fr = q.feet;
  const kr = Math.max(W * 1.03 / im.width / far, (gy + 4) / (im.height * (fr - 0.02)) / (portrait ? 1 : far), portrait ? 0 : cover / (im.height * (1 - fr)));
  const hr = im.height * kr, want = Math.min(gy - 2.12 * rs, gy - 1), feet = clamp(q.seat[1] + (gy - Math.max(want, S.y + (portrait ? 66 : 0))) / hr, portrait ? 0.72 : fr - 0.03, 1 - cover / (hr * (portrait ? far : 0.9)));      // 裁判的椅子盡量放在兩人頭頂之間，又不被狀態列擋住
  const w = im.width * kr * r, h = hr * r, room = Math.max(0, (w - W) / 2 - 3), x = W / 2 - w / 2 - clamp(G.cam.x * G.cam.s * z, -room, room), y = gy - h * feet;
  ctx.drawImage(im, x, y, w, h); LY.bg = { x, y, w, h, q };
}
// 操作台的紫玻璃底：每格重鋪花紋很吃效能，所以只在尺寸改變或圖剛載到時畫一次，平常直接貼
let deckC = null, deckK = '';
function deckGlass(y) {
  const h = H - y, k = [W, H, y, DPR, !!Icons.IMG['glass-violet']].join(); if (h <= 0) return;
  if (k !== deckK) { deckK = k; deckC = document.createElement('canvas'); deckC.width = Math.ceil(W * DPR); deckC.height = Math.ceil(h * DPR); const c = deckC.getContext('2d'); c.scale(DPR, DPR); c.fillStyle = Icons.glass(c, 'violet', 0.6, W / 2 - 228, 0); c.fillRect(0, 0, W, h); c.fillStyle = 'rgba(8,6,12,.45)'; c.fillRect(0, 0, W, h); }
  ctx.drawImage(deckC, 0, y, W, h);
}
// 操作板底下：深色玻璃，鉛條隔開
function drawDeck() {
  const C = LY.ctrl; if (!C) return; deckGlass(C.y);
  ctx.fillStyle = LEADC; ctx.fillRect(0, C.y - 4, W, 8); ctx.fillStyle = '#a98442'; ctx.fillRect(0, C.y - 0.75, W, 1.5);
}
// 裁判官：坐在後方看台的椅子上。看著場內＝臉朝外；轉頭＝背過臉去，頭上的眼睛閉起來
function drawJudge() {
  const b = LY.bg; if (!b) return; const A = G.A, V = G.V, k = b.h * b.q.h, x = b.x + b.w * b.q.seat[0], y = b.y + b.h * b.q.seat[1], up = A.phase === 'fight' ? 0 : A.phase === 'intro' ? 0.6 : 1, aw = A.ref.away && A.phase === 'fight';
  LY.judge = { x: x - k * 0.5, y: y - k * 1.3, w: k, h: k * 1.35 }; V.staffA = lerp(V.staffA || 0, up, 0.12); V.look = lerp(V.look || 0, aw ? 1 : 0, 0.2);
  if (Icons.has('judge-front')) { ctx.save(); ctx.translate(x, y - k * 0.54); ctx.scale(Math.max(0.12, Math.abs(1 - 2 * V.look)), 1); Icons.draw(ctx, V.look < 0.5 || !Icons.has('judge-away') ? 'judge-front' : 'judge-away', 0, 0, k * 1.36); ctx.restore(); } else {      // 轉身：先收窄再展開，換成背影
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.lineJoin = ctx.lineCap = 'round'; ctx.strokeStyle = LEADC; ctx.lineWidth = 0.055;
  const f = (col, p) => { ctx.fillStyle = col; ctx.beginPath(); p.forEach(([a, c], i) => i ? ctx.lineTo(a, c) : ctx.moveTo(a, c)); ctx.closePath(); ctx.fill(); ctx.stroke(); };
  ctx.save(); ctx.translate(0.42, -0.25); ctx.rotate(-V.staffA * 0.9); ctx.lineWidth = 0.13; ctx.beginPath(); ctx.moveTo(0, 0.35); ctx.lineTo(0, -0.95); ctx.stroke(); ctx.strokeStyle = '#fbf7ea'; ctx.lineWidth = 0.065; ctx.stroke(); ctx.restore();
  f('#8a1f22', [[-0.34, 0.12], [-0.40, -0.30], [-0.20, -0.52], [0.20, -0.52], [0.40, -0.30], [0.34, 0.12]]); f('#efe6cf', [[-0.13, 0.12], [-0.12, -0.50], [0.12, -0.50], [0.13, 0.12]]);
  const t = V.look, hx = 0.05 * t; ctx.fillStyle = '#e2b48c'; ctx.beginPath(); ctx.ellipse(hx, -0.68, 0.165, 0.185, 0, 0, 7); ctx.fill(); ctx.stroke();
  if (t < 0.5) { ctx.fillStyle = LEADC; for (const q of [-1, 1]) { ctx.beginPath(); ctx.arc(q * 0.06, -0.69, 0.024, 0, 7); ctx.fill(); } f('#cfc6b6', [[-0.11, -0.60], [0, -0.63], [0.11, -0.60], [0.05, -0.42], [-0.05, -0.42]]); } else { ctx.fillStyle = '#6b4a2b'; ctx.beginPath(); ctx.ellipse(hx - 0.03, -0.69, 0.15, 0.17, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#3a2038'; ctx.beginPath(); ctx.ellipse(hx * 0.6, -0.86, 0.29, 0.115, -0.08, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#e8b84a'; ctx.beginPath(); ctx.arc(-0.16 + hx, -0.87, 0.045, 0, 7); ctx.fill(); ctx.stroke();      // 絨帽與金扣
  ctx.restore(); }
  const r = clamp(k * 0.30, 9, 17), ex = x, ey = y - k * 1.27 - r * 0.7;
  LY.eye = A.phase === 'fight' ? { x: ex - r, y: ey - r, w: r * 2, h: r * 2 } : null; if (LY.eye) drawEye(ctx, ex, ey, r, !aw);
}
function drawEye(c, x, y, r, open) {
  if (Icons.draw(c, open ? 'eye-open' : 'eye-shut', x, y, r * 2.4)) return;
  const lid = u => { c.beginPath(); c.moveTo(x - r, y); c.quadraticCurveTo(x, y - r * 1.15 * u, x + r, y); c.quadraticCurveTo(x, y + r * 1.15, x - r, y); }; c.lineCap = c.lineJoin = 'round';
  c.fillStyle = open ? '#3a2410' : '#1e4a2c'; lid(open ? 1 : -0.4); c.fill(); c.strokeStyle = LEADC; c.lineWidth = r * 0.42; c.stroke(); c.strokeStyle = open ? '#ffdf8a' : '#a8ffc0'; c.lineWidth = r * 0.18; c.stroke();
  if (open) { c.fillStyle = '#ffdf8a'; c.beginPath(); c.arc(x, y, r * 0.32, 0, 7); c.fill(); }
}

// ---------- 粒子、浮字 ----------
function drawParticles() {
  for (const p of G.particles) {
    if (p.t < 0) continue; const [x, y, sc] = toS(p.x, p.y), a = 1 - p.t / p.life;
    if (p.k === 'spark') { const c = ['255,223,138', '255,150,60', '255,255,240'][p.c || 0], l = 0.05 * sc * (0.5 + a) * (p.size || 1); ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(-p.vy, p.vx)); ctx.fillStyle = `rgba(${c},${a})`; ctx.beginPath(); ctx.moveTo(-l * 1.5, 0); ctx.lineTo(0, -l * 0.34); ctx.lineTo(l, 0); ctx.lineTo(0, l * 0.34); ctx.fill(); ctx.restore(); }      // 碎玻璃片，順著飛的方向拉長
    else if (p.k === 'plate' || p.k === 'chip') { const l = p.size * sc, w = p.k === 'chip' ? 0.28 : 0.72; ctx.save(); ctx.globalAlpha = Math.min(1, a * 3); ctx.translate(x, y); ctx.rotate(p.a); ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(p.a * 1.7))); ctx.beginPath(); ctx.moveTo(-l, -l * w * 0.7); ctx.lineTo(l * 0.5, -l * w); ctx.lineTo(l, l * w * 0.2); ctx.lineTo(-l * 0.3, l * w); ctx.closePath(); ctx.fillStyle = p.k === 'chip' ? ['#a8713a', '#7d4f26', '#caa06a'][p.c] : ['#b9c6d2', '#8794a1', '#e2eaf0'][p.c]; ctx.fill(); ctx.strokeStyle = LEADC; ctx.lineWidth = 1.6; ctx.stroke(); ctx.restore(); }      // 甲片、盾上的木屑
    else { ctx.fillStyle = `rgba(214,190,146,${a * 0.5})`; ctx.beginPath(); ctx.arc(x, y, p.size * sc * (0.6 + p.t), 0, 7); ctx.fill(); }
  }
  drawArenaFloats();
}

// ---------- 圓環與意圖 ----------
// 對手的兵器要打哪裡：小圓環圈在你自己的頭或身上，收到內圈變黃就放盾
function drawThreat() {
  const A = G.A, o = A.f[1], R0 = G.V.ring;
  if (R0 && G.rt - R0.t < 0.45) {       // 格擋成功：八片玻璃光芒
    const q = (G.rt - R0.t) / 0.45, [x, y, sc] = toS(R0.x, R0.y); ctx.lineJoin = 'round';
    for (let k = 0; k < 8; k++) { const a = k * 0.785 + 0.3, r0 = (0.14 + q * 0.42) * sc, r1 = (0.34 + q * 0.62) * sc, w = 0.13 * (1 - q); ctx.globalAlpha = 1 - q * q; ctx.fillStyle = k % 2 ? '#ffdf8a' : '#fff8df'; ctx.strokeStyle = LEADC; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a - w) * r1 * 0.8, y + Math.sin(a - w) * r1 * 0.8); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); ctx.lineTo(x + Math.cos(a + w) * r1 * 0.8, y + Math.sin(a + w) * r1 * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  if (A.phase !== 'fight' || !incoming(o)) return;
  const eta = etaOf(o), p = bodyPt(0, o.target), [x, y, sc] = toS(p.x, p.y), r = 0.21 * sc, fk = o.st === 'wind' && o.b && o.b.feint > 0, hv = o.st === 'charge' || o.heavy || o.n === 3 || (o.st === 'beat' && o.n === 2);
  const R = r + clamp(eta / 1.5, 0, 1) * 0.62 * sc, near = !fk && eta <= parryWin(A.f[0]), col = near ? '#ffe27a' : fk ? '#d9a6ff' : hv || (o.b && o.b.heavy) ? '#ff7a3c' : '#fff0e0';
  const ring = (q, w) => { ctx.beginPath(); ctx.arc(x, y, q, 0, 7); ctx.strokeStyle = LEADC; ctx.lineWidth = w + 3; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); };
  ring(r, 1.8); if (fk) ctx.setLineDash([9, 8]); ring(R, near ? 5.5 : 3.2); ctx.setLineDash([]);
}
// 對手的意圖：預設在他頭盔與高舉的兵器上方；被面板、字幕、裁判的眼睛擋到，就找最近的空位。位置先算好，浮字才知道要讓開
// 找字卡的位置（中心 x、上緣 y）。不能碰：面板、字幕、按鈕、裁判的眼睛、雙方兵器現在與接下來會掃過的地方；盡量不蓋到人
function tagSpot(w, h, v, cur) {
  const low = G.A.f[1].target !== 'head', S = LY.scene, box = (LY.blocks || []).concat(LY.eye || [], LY.foulBtn, LY.padG, LY.padA), pts = [], body = [];
  for (const u of G.V.f) {
    const r = u.weapon === 'hammer' ? 0.17 : 0.07, line = (a, b, up) => { for (let i = 0; i <= 6; i++) { const [x, y, k] = toS(lerp(a[0], b[0], i / 6), lerp(a[1], b[1], i / 6)); pts.push([x, y, r * k, up]); } };
    line(Foot.pt(u, 'grip'), Foot.pt(u, 'tip')); if (u === v) for (const n of ['raise', 'back', '+w15', '+w2', '+w4', '+raise', '+h1', ...(low ? Chop.bodyTell : ['+fling', '+s3', '+hit'])]) { const P0 = Foot.table(Foot.skin(u.i, u.weapon))[n]; if (!P0) continue; const o = k => [u.x + u.d * P0[k][0], P0[k][1]]; line(o('grip'), o('tip'), n !== 'back' && low); }
    const [hx, hy, k] = toS(...Foot.pt(u, 'head')), [cx, cy] = toS(...Foot.pt(u, 'chest')), [px, py] = toS(u.x, 1.98); body.push({ x: hx - 0.19 * k, y: hy - 0.19 * k, w: 0.38 * k, h: 0.4 * k, c: 3000 }, { x: cx - 0.36 * k, y: cy - 0.3 * k, w: 0.72 * k, h: 0.72 * k, c: 2500 }, { x: px - 0.45 * k, y: py, w: 0.9 * k, h: 1.9 * k, c: u === v ? 160 : 700 });      // 頭盔、胸口與兩手不能蓋；盔飾和腿實在沒位子時可以
  }
  if (LY.judge) body.push({ ...LY.judge, c: 1500 });
  const hit = (x, y, b, g) => x - w / 2 - g < b.x + b.w && x + w / 2 + g > b.x && y - g < b.y + b.h && y + h + g > b.y, near = (x, y, own) => pts.some(([a, b, r, up]) => !(own && up) && Math.hypot(a - clamp(a, x - w / 2, x + w / 2), b - clamp(b, y, y + h)) < r + (low && !own ? 9 : 1));
  const [hx, hy] = toS(v.x, 2.24), mid = toS((G.V.f[0].x + G.V.f[1].x) / 2, 0)[0], x0 = S.x + w / 2 + 7, x1 = S.x + S.w - w / 2 - 7, y0 = S.y + 4, y1 = S.y + S.h - h - 6, cost = (x, y, g = 0, own = false) => (box.some(b => !(own && b === LY.eye) && hit(x, y, b, low && !own && b === LY.eye ? 44 : 4)) ? 4000 : 0) + (near(x, y, own) ? 2000 : 0) + body.reduce((c, b) => c + (hit(x, y, b, low && !own && b.c === 1500 ? 40 : g) ? own && b.c === 1500 ? 300 : b.c : 0), 0) + (x < mid ? 900 : 0);      // 過了兩人中線會像是在說你自己，盡量別去
  // 打身（low）起手時鏡頭會後退，人、裁判和他的眼睛在畫面上都會移動：一開始就離遠一點；擺好之後（own）不必再躲「舉劍打頭」那幾張會掃到的地方，擦到裁判也不搬
  const keep = cur && cur.gx >= x0 - 4 && cur.gx <= x1 + 4 ? cost(cur.gx, cur.gy, -h * 0.55, low) : 1e9; if (keep < 400 || ((low || keep < 4000) && keep < 1e9 && G.A.f[1].st === 'swing')) return [cur.gx, cur.gy];      // 已經擺好的：人稍微動一下、邊緣擦到一點不搬家，免得字卡在他起手時跳來跳去
  let best = null, bc = 1e9; const tx = clamp(hx, x0, x1), ty = clamp(hy - h, y0, y1);
  const nx = 12, ny = Math.ceil((y1 - y0) / 9); for (let j = 0; j <= ny; j++) for (let i = -1; i <= nx; i++) { const x = i < 0 ? tx : lerp(x0, x1, i / nx), y = lerp(y0, y1, j / ny), d = Math.abs(x - tx) * 0.8 + Math.abs(y - ty) * 1.3; if (d >= bc) continue; const c = d + cost(x, y); if (c < bc) { bc = c; best = [x, y]; } }
  return keep < 1e9 && keep < cost(best[0], best[1]) + 400 ? [cur.gx, cur.gy] : best;      // 沒有全空的位子時，新位子要明顯比較好才搬
}
function placeIntent() {
  const A = G.A, o = A.f[1]; LY.intent = null;
  if (A.phase !== 'fight' || !incoming(o)) return;
  const fk = o.st === 'wind' && o.b && o.b.feint > 0, sw = !fk && !o.n && o.b && o.b.feinted, hv = o.st === 'charge' || o.heavy || o.n === 3 || (o.st === 'beat' && o.n === 2), head = o.target === 'head', S = LY.scene;
  const nth = o.weapon === 'hammer' ? (o.st === 'beat' ? o.n + 2 : o.n + 1) : 0, s = fk ? (o.b.again ? '還在晃！會再換一次' : ZN ? '虛晃！等他換部位' : '虛晃！等他換高低') : (sw ? '變招 ' : '') + (ZN ? ZN.NAME[o.target] : head ? '▲ 打頭' : '▼ 打身') + (nth > 1 && nth < 5 ? `・第${'一二三四'[nth - 1]}下` : ''), fs = clamp(0.185 * G.cam.s, 16, 22);
  ctx.font = `700 ${fs}px ${FONT}`; const w = Math.min(ctx.measureText(s).width + 20, S.w - 12), h = fs * 1.6, v = G.V.f[1], q = G.V.tag = G.V.tag || {}, on = q.x !== undefined && G.rt - q.t < 0.3;
  const cam = [G.cam.s, G.cam.x]; if (!head) [G.cam.s, G.cam.x] = camGoal();      // 打身起手時鏡頭會後退：用退完的樣子找位置，字卡才不必跟著搬
  const p = tagSpot(w, h, v, on ? q : null); [G.cam.s, G.cam.x] = cam; const e = on && Math.hypot(p[0] - q.gx, p[1] - q.gy) < 1 ? 0.22 : 1;      // 同一輪出手盡量留在原位；被擋到就直接換位，不從面板或兵器上滑過去
  q.gx = p[0]; q.gy = p[1]; q.x = lerp(q.x ?? p[0], p[0], e); q.y = lerp(q.y ?? p[1], p[1], e); q.t = G.rt;
  LY.intent = { x: q.x - w / 2, y: q.y, w, h, s, fs, bg: fk || sw ? '#54287a' : hv ? '#962814' : head ? '#7a4d10' : ZN && o.target === 'leg' ? '#1f5a35' : '#173f86', col: fk ? '#f0d8ff' : head ? '#ffe9a8' : '#dcebff' };
}
function drawIntent() {
  const b = LY.intent; if (!b) return; rrect(b.x, b.y, b.w, b.h, 7); ctx.strokeStyle = LEADC; ctx.lineWidth = 7; ctx.stroke(); ctx.fillStyle = b.bg; ctx.fill(); ctx.strokeStyle = '#c9a24e'; ctx.lineWidth = 1.5; ctx.stroke(); label(ctx, b.s, b.x + b.w / 2, b.y + b.h / 2 + 1, b.fs, b.col, b.w - 8, 3);
}

// ---------- 操作板上的動態圖（畫在 #r，蓋在 ui.js 的按鈕上面） ----------
const BEAT_SPAN = 1.15;      // 橘環一開始比目標圈大多少
let rx = null, rDirty = false;
function lring(cx, cy, r, w, col) { rx.beginPath(); rx.arc(cx, cy, r, 0, 7); rx.strokeStyle = LEADC; rx.lineWidth = w + 4; rx.stroke(); rx.strokeStyle = col; rx.lineWidth = w; rx.stroke(); }
function lbox(P, g, w, col) { const x = P.x - g, y = P.y - g, W0 = P.w + g * 2, H0 = P.h + g * 2, r = 12; rx.beginPath(); rx.moveTo(x + r, y); rx.arcTo(x + W0, y, x + W0, y + H0, r); rx.arcTo(x + W0, y + H0, x, y + H0, r); rx.arcTo(x, y + H0, x, y, r); rx.arcTo(x, y, x + W0, y, r); rx.closePath(); rx.strokeStyle = LEADC; rx.lineWidth = w + 3; rx.stroke(); rx.strokeStyle = col; rx.lineWidth = w; rx.stroke(); }
// 戰錘跟拍：金色圈帶就是點得進去的範圍，橘環縮進圈帶（變亮、出聲）時點
function beatRing(cx, cy, r, d, ideal, win, wait) {
  const rad = q => Math.max(4, r * (1 + clamp(q / ideal, -0.45, 1) * BEAT_SPAN)), ok = Math.abs(d) <= win, o = rad(win), i = rad(-win);
  rx.strokeStyle = ok ? 'rgba(255,214,90,.7)' : 'rgba(255,214,90,.36)'; rx.lineWidth = o - i; rx.beginPath(); rx.arc(cx, cy, (o + i) / 2, 0, 7); rx.stroke();
  lring(cx, cy, r, 2, '#fff1b8'); lring(cx, cy, rad(d), ok ? 7 : 5, ok ? '#ffffff' : '#ff9a4a');
  label(rx, ok ? '點！' : wait, cx, cy, ok ? clamp(r * 0.75, 18, 28) : clamp(r * 0.5, 13, 20), ok ? '#ffe27a' : '#f3e0b0', undefined, 5);
}
function drawPads() {
  const A = G.A, me = A.f[0], op = A.f[1], G0 = LY.padG, A0 = LY.padA, on = A.phase === 'fight', c = $('r'), w = Math.round(W * DPR), h = Math.round(H * DPR), top = Math.min(G0.y, A0.y) - 26;
  if (!rx) rx = c.getContext('2d'); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  if (rDirty) { rx.setTransform(1, 0, 0, 1, 0, 0); rx.clearRect(0, Math.floor(top * DPR), w, h); rDirty = false; }
  if (!on) return; rx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const pulse = (k, a = 0.6) => a + (1 - a) * (0.5 + 0.5 * Math.sin(G.rt * k));
  // 格擋時機：舉對盾時，盾板外圈跟著收緊，變黃就放開
  if (incoming(op) && !(op.st === 'wind' && op.b.feint > 0) && me.guard === HIT_H[op.target] && me.st === 'idle') { const e = etaOf(op), near = e <= parryWin(me) * 0.95; rDirty = true; lbox(G0, near ? 3 : 3 + clamp(e / 1.3, 0, 1) * 15, near ? 6 : 2.5, near ? '#ffe27a' : '#e8edf5'); if (near) label(rx, '放開！', G0.x + G0.w / 2, G0.y + G0.h * (ZN ? ZN.cut() : 0.5), 27, '#ffe27a', undefined, 6); }
  const RB = LY.ring || A0;      // 圓環畫在哪：三個部位的名稱在左邊一排，圓環讓到右邊
  if (me.st === 'beat') { const cy = RB.y + RB.h / 2, R = Math.min(RB.h / 2 - 48, RB.w / 2 - 10) - 3; rDirty = true; beatRing(RB.x + RB.w / 2, cy, R / (1 + BEAT_SPAN), me.ideal - me.t, me.ideal, me.win, me.n === 2 ? '收尾' : `第${'一二三四'[me.n + 1]}拍`); }
  if (me.st === 'charge') {      // 蓄力圈：一片一片玻璃點亮
    const cx = RB.x + RB.w / 2, cy = RB.y + RB.h / 2, r = Math.min(RB.h / 2 - 56, RB.w / 2 - 22), n = 16, w = 8; rDirty = true;
    for (let j = 0; j < n; j++) { const a = -Math.PI / 2 + j / n * 6.283 + 0.04, b = a + 6.283 / n - 0.08; rx.beginPath(); rx.arc(cx, cy, r + w, a, b); rx.arc(cx, cy, r - w, b, a, true); rx.closePath(); rx.fillStyle = me.k >= 1 ? '#ffe27a' : j < me.k * n ? '#ff8a3c' : '#4a3230'; rx.fill(); rx.strokeStyle = LEADC; rx.lineWidth = 2.5; rx.stroke(); }
    label(rx, me.k >= 1 ? '放開！' : '蓄力', cx, cy, me.k >= 1 ? 24 : 17, me.k >= 1 ? '#ffe27a' : '#f3e0b0', undefined, 6);
  }
  if (op.st === 'parried' && me.st === 'idle') { const q = clamp(1 - op.t / op.dur, 0, 1), n = 12; rDirty = true; for (const P of TOUCH ? [A0, G0] : [A0]) { lbox(P, 2, 6, `rgba(255,226,122,${pulse(20)})`); const x = P.x + 12, y = P.y + P.h * 0.70, W1 = P.w - 24; rx.fillStyle = LEADC; rx.fillRect(x - 3, y - 3, W1 + 6, 16); for (let j = 0; j < n; j++) { rx.fillStyle = j < q * n ? '#ffe27a' : '#4a3a20'; rx.fillRect(x + j * W1 / n + 1, y, W1 / n - 2, 10); } } }
}

// 三拍的數字：有人躺著就放在他上方的空處；兩人都站著時放中間，字在數字上面，不壓到臉
function drawCount() {
  const A = G.A, el = A.t - A.phT, n = Math.floor(el / AR.BEAT); if (!(A.phase === 'intro' || (A.phase === 'down' && A.fallen >= 0)) || n > 2) return;
  const S = LY.scene, lie = A.phase === 'down' && !A.judged, fs = clamp(LY.u * 0.15, 46, 88) * (S.h < 330 ? 0.8 : 1), ts = clamp(LY.u * 0.04, 14, 18), top = (LY.topB || 0), s = A.phase === 'intro' ? '三聲鼓後開打' : A.judged ? '違規判倒地，三拍後再戰' : '三拍鼓聲內爬起來';
  if (!lie) { const y = Math.max(top + ts * 0.9, toS(0, 2.45)[1]); label(ctx, s, W / 2, y, ts, '#fff3d2', W - 20, 5); label(ctx, String(n + 1), W / 2, y + ts * 0.7 + fs * 0.55, fs * (1 + G.beatFlash * 0.2), '#ffdf8a', undefined, 9); return; }
  const v = G.V.f[A.fallen], up = smooth(AR.BEAT * 1.9, AR.BEAT * 2.4, el), x = clamp(toS(v.x, 0)[0], S.x + ts * 4.6, S.x + S.w - ts * 4.6), y = Math.max(top + fs * 0.55, toS(0, lerp(1.45, 2.3, up))[1]); ctx.globalAlpha = smooth(0.5, 0.65, el);
  label(ctx, String(n + 1), x, y, fs * (1 + G.beatFlash * 0.2), '#ffdf8a', undefined, 9); if (!up) label(ctx, s, x, y + fs * 0.72, ts, '#fff3d2', S.w - 20, 5); ctx.globalAlpha = 1;
}

// ---------- 一格 ----------
function drawArena() {
  const S = LY.scene, A = G.A, V = G.V; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalAlpha = 1;
  if (!V.f[0].p || !Foot.ready()) { ctx.fillStyle = LEADC; ctx.fillRect(0, 0, W, H); if (!V.f[0].p) return; }
  ctx.save();
  if (G.shake > 0.3) { const z = 1 + 2.2 * G.shake / Math.min(S.w, S.h), mx = S.x + S.w / 2, my = groundY(); ctx.translate(mx + Math.cos(G.rt * 83) * G.shake * 0.75, my + Math.sin(G.rt * 67) * G.shake * 0.4); ctx.scale(z, z); ctx.translate(-mx, -my); }      // 震動時順便放大一點，邊緣才不會露出空白
  if (wornOut(A.f[0], 'head')) ctx.translate(Math.sin(G.rt * 1.7) * 2.5, Math.cos(G.rt * 1.3) * 1.5);
  drawCourt(); drawJudge();
  const lead = [0, 1].findIndex(i => ['swing', 'rec'].includes(A.f[i].st)), front = A.f[0].st === 'down' ? 1 : A.f[1].st === 'down' ? 0 : lead < 0 ? 0 : lead;      // 出手的人在前
  for (const v of V.f) Foot.trail(ctx, v, toS, false);
  if (!(typeof Guard !== 'undefined' && Guard.draw(ctx, A, V, front, toS))) { Foot.draw(ctx, A, V.f[1 - front], toS); Foot.draw(ctx, A, V.f[front], toS); }
  for (const v of V.f) Foot.trail(ctx, v, toS, true);
  placeIntent(); drawParticles(); drawThreat();
  ctx.restore();
  if (wornOut(A.f[0], 'head')) { const v = ctx.createRadialGradient(S.x + S.w / 2, S.y + S.h * 0.62, S.w * 0.30, S.x + S.w / 2, S.y + S.h * 0.62, S.w * 0.78); v.addColorStop(0, 'rgba(10,4,0,0)'); v.addColorStop(1, 'rgba(10,4,0,.7)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H); }      // 頭盔壞了：視線變暗
  if (G.flash > 0.02) { ctx.fillStyle = `rgba(255,250,235,${G.flash})`; ctx.fillRect(S.x, 0, S.w, H); }
  drawCount();
  drawIntent(); drawDeck(); drawPads();
}
