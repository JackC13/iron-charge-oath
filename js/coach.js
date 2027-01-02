'use strict';
// 操作提示：每頁一張會動的示意圖＋一兩句話；看過就不再出現，隨時可跳過
const COACH = {
  joust: [
    { t: '看線索，選目標與盾位', d: '先看「線索」猜他的盾位：猜高盾就打「盾／胸」，猜低盾或無盾就打「頭盔」。再選自己的盾位，擋他會打的地方。線索不保證。', k: '↑／↓ 選目標，Q 切換盾位，空白鍵衝鋒', f: 'pick' },
    { t: '跟著蹄聲催馬', d: '按鈕亮起時點一下，馬就加速。同時看「對手近景」：他前傾（低盾）就早一點出槍，後仰（高盾）就稍等。', k: '跟著蹄聲按空白鍵', f: 'spur' },
    { t: '先停手，變紅再出槍', d: '慢動作一到就別點。按鈕由灰變紅後，等圓環收緊，點一下出槍。', k: '停手，變紅後按一下空白鍵', f: 'lance' },
  ],
  arena: [
    { t: '看兵器，舉對盾', d: '劍高舉過頭＝打頭，按住左板上半格；劍收在腰旁、劍尖指著你＝刺身，按住下半格。戰錘打身是收到腰後。', k: '按住 W 護頭、S 護身', f: 'guard' },
    { t: '變黃就放開＝格擋', d: '圓環收緊變黃時放開盾，對手會露出破綻，馬上再點一下反擊。', k: '放開 W／S 格擋，再按 J 反擊', f: 'parry' },
    { t: '攻擊點右板', d: '點一下＝快攻（上半格打頭、下半格打身）。按住到圈滿再放開＝重擊。先打倒他兩次就贏。', k: 'J 打身、K 打頭，按住再放＝重擊', f: 'strike' },
  ],
  hammer: [
    { t: '戰錘：一拍一拍點', d: '第一下打到後別亂點。橘環縮進金色圈帶、聽到「叮」再點，連四拍，最後一拍最重。', k: '跟著圓環按 J 或 K', f: 'beat' },
  ],
  feint: [
    { t: '紫色虛線＝虛晃', d: '白棘爵士愛騙盾：兵器亂晃、腳和腰不動，圓環是紫色虛線，就一定會換邊。先別急著舉盾，等圓環變回實線，再照新的高低擋。', k: '等圓環變實線，再按 W 或 S', f: 'feint' },
  ],
};
// 劍的兩種起手（assets/coach-sword.webp：每格 196×344，一公尺 105 點，腳底中心在 99, 339，所以打頭那張從腳到劍尖高 3.23 公尺，框矮時要縮小才不會切掉劍；鐵柵、白棘各一對），和場上同一副骨架。看到這一頁才抓；抓不到就用原本的姿勢圖
let swordArt = null;
function swordTell(x, col, body, X, Y, sc, o) {
  if (!swordArt) { swordArt = new Image(); swordArt.src = 'assets/coach-sword.webp?v=' + BUILD; } if (swordArt.failed || !swordArt.complete || !swordArt.naturalWidth) { swordArt.onerror = () => { swordArt.failed = 1; }; return !swordArt.failed; }
  const i = (col === 'white' ? 2 : 0) + (body ? 1 : 0), k = sc / 105; x.fillStyle = 'rgba(8,6,10,.45)'; x.beginPath(); x.ellipse(X, Y, sc * 0.62, sc * 0.06, 0, 0, 7); x.fill();
  x.save(); x.translate(X, Y); x.transform(-1, 0, o.k || 0, 1 + (o.ey || 0) * 0.3, 0, 0); x.drawImage(swordArt, i * 196, 0, 196, 344, -99 * k, -339 * k, 196 * k, 344 * k); x.restore(); return true;
}
const GLOVE_TIP = [0.03, 0.05];      // 指尖在手套圖上的位置（寬、高的比例）
function coachArt(c, f, t) {
  let w = c.clientWidth, h = c.clientHeight; const d = Math.min(2.5, window.devicePixelRatio || 1); if (!w || !h) return;
  if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
  const x = c.getContext('2d'), big0 = Math.max(1, Math.min(w / 350, h / 235)); w /= big0; h /= big0; x.setTransform(d * big0, 0, 0, d * big0, 0, 0); x.lineJoin = x.lineCap = 'round'; const cx = w / 2, cy = h / 2;
  Icons.sky(x, 0, 0, w, h); x.fillStyle = 'rgba(7,7,14,.30)'; x.fillRect(0, 0, w, h);
  // 圖元：玻璃板、玻璃圓、圓環、字、手指
  const txt = (s, X, Y, z, col = '#fff3d2', al = 'center') => { x.font = `700 ${z}px ${FONT}`; x.textAlign = al; x.textBaseline = 'middle'; x.lineWidth = 5; x.strokeStyle = '#0b0a0c'; x.strokeText(s, X, Y); x.fillStyle = col; x.fillText(s, X, Y); };
  const pane = (X, Y, A, B, col, on) => { x.beginPath(); x.rect(X, Y, A, B); x.fillStyle = Icons.glass(x, on || col !== 'grey' ? col : 'grey', 0.5, X + A / 2 - 190, Y + B / 2 - 84); x.fill(); if (on) { x.fillStyle = 'rgba(255,235,180,.10)'; x.fill(); } x.lineWidth = 6; x.strokeStyle = '#0b0a0c'; x.strokeRect(X, Y, A, B); x.lineWidth = on ? 3 : 1.4; x.strokeStyle = on ? '#ffdf8a' : '#a98442'; x.strokeRect(X, Y, A, B); };
  const pad = (X, Y, A, B, a, b, on, col, c) => (c ? [a, b, c] : [a, b]).forEach((s, i, L) => { const z = B / L.length; pane(X, Y + i * (z + 3), A, z - 3, on === i ? col : 'grey', on === i); txt(s, X + A / 2, Y + i * (z + 3) + z / 2 - 1, 17); });
  const ring = (X, Y, r, col, l) => { x.beginPath(); x.arc(X, Y, r, 0, 7); x.lineWidth = l + 3; x.strokeStyle = '#0b0a0c'; x.stroke(); x.lineWidth = l; x.strokeStyle = col; x.stroke(); };
  const disc = (X, Y, r, s, col, lit) => { x.fillStyle = Icons.glass(x, col, 0.5, X - 190, Y - 84); x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); if (lit) { x.fillStyle = 'rgba(255,225,140,.22)'; x.fill(); } ring(X, Y, r, '#c9a24e', 2.5); txt(s, X, Y, r * 0.48); };
  // 手指：伸出食指的鐵手套，指尖就是 (X, Y)；圖沒載到時退回線條
  const finger = (X, Y, down) => { const o = down ? 0 : 9; if (down) { x.fillStyle = 'rgba(255,240,180,.38)'; x.beginPath(); x.arc(X, Y, 26, 0, 7); x.fill(); } x.globalAlpha = down ? 1 : 0.82; x.save(); x.translate(X + o * 0.6, Y + o); const ok = Icons.draw(x, 'glove', (0.5 - GLOVE_TIP[0]) * 50, (0.5 - GLOVE_TIP[1]) * 50, 50); x.restore(); if (!ok) { x.fillStyle = '#f8dfb8'; x.strokeStyle = '#0b0a0c'; x.lineWidth = 3; x.beginPath(); x.arc(X + o * 0.4, Y + o, 11, Math.PI, 0); x.lineTo(X + 11 + o * 0.4, Y + 34 + o); x.lineTo(X - 11 + o * 0.4, Y + 34 + o); x.closePath(); x.fill(); x.stroke(); } x.globalAlpha = 1; };
  const pw = Math.min(w * 0.38, 160), ph = Math.min(h - 26, 190), py = cy - ph / 2, big = Math.min(h * 0.27, 66), rx = (cx + pw / 2 + w) / 2, rw = (w - pw) / 2;
  if (f === 'pick') { const i = Math.floor(t / 1.3) % 2, s = Math.floor(t / 1.7) % 3; pad(cx - pw - 12, py, pw, ph, '頭盔 3 分', '盾／胸 2 分', i, 'gold'); finger(cx - pw * 0.22, py + ph * (i ? 0.84 : 0.34), t % 1.3 < 0.5); ['高盾', '低盾', '無盾'].forEach((n, j) => { const b = ph / 3; pane(cx + 12, py + j * b, pw, b - 7, s === j ? 'blue' : 'grey', s === j); const q = Icons.draw(x, SHIELD_ORDER[j], cx + 30, py + j * b + b / 2 - 3.5, 26); txt(n, cx + 12 + pw / 2 + (q ? 12 : 0), py + j * b + b / 2 - 3, 16); }); }
  else if (f === 'spur') { const q = (t / 0.8) % 1, hit = q > 0.92 || q < 0.15; disc(cx, cy, big, '催馬', 'blue', hit); ring(cx, cy, big * (1.06 + (1 - q) * 0.5), hit ? '#ffdf8a' : '#d9c8a2', 4); finger(cx + big * 0.3, cy + big * 0.35, hit); if (hit) txt('穩！', cx + big * 2, cy - big * 0.4, 24, '#ffdf8a'); }
  else if (f === 'lance') { const q = t % 3.2, red = q > 1.3, hit = q > 2.3 && q < 2.8, k = clamp((2.3 - q) / 2.3, 0, 1); disc(cx, cy + 6, big, red ? '出槍' : '停手', red ? 'fire' : 'grey'); if (q < 2.8) ring(cx, cy + 6, big * (1.06 + k * 0.6), red ? '#ff8a60' : '#dedbd6', 5); if (red) finger(cx + big * 0.3, cy + big * 0.35, hit); txt(hit ? '就是現在！' : red ? '等圓環收緊' : '手先離開', w * 0.17 + 6, cy, 16, hit ? '#ffdf8a' : '#fff3d2'); }
  else if (f === 'guard') {
    const i = Math.floor(t / 1.6) % 2, wp = G.opp.weapon, fx = cx + Math.min(w * 0.25, 105), g = Math.min((h - 42) / 2.15, w / 3.6), gs = Math.min(g, (h - 18) / 3.23); pad(cx - pw - 12, py, pw, ph, '護頭', '護身', i, 'blue'); finger(cx - pw * 0.22, py + ph * (i ? 0.84 : 0.34), true);
    const o = { ex: 0.012 * Math.sin(t * 5), k: 0.015 * Math.sin(t * 5) }; if (wp === 'hammer' || !swordTell(x, wp ? G.opp.col : 'green', i, fx, h - 12, gs, o)) Foot.figure(x, `foot-${wp || 'sword'}-${wp ? G.opp.col : 'green'}`, i ? wp === 'hammer' ? 'back' : 'ready' : 'raise', fx, h - 12, g, -1, o); txt(i ? '▼ 打身' : '▲ 打頭', fx, 16, 18, i ? '#a9cbff' : '#ffdf8a');
  }
  else if (f === 'parry') { const q = t % 3, near = q > 1.1 && q < 1.5, open = q >= 1.5 && q < 2.6, hold = q < 1.5 || (q > 2 && q < 2.25); pad(cx - pw / 2, py, pw, ph, open ? '反擊！' : '護頭', '護身', hold ? 0 : -1, open ? 'gold' : 'blue', ZN && '護腿'); if (q < 1.5) { const g = clamp(1.3 - q, 0, 1.3) * 16 + 4; x.lineWidth = near ? 7 : 3; x.strokeStyle = near ? '#ffdf8a' : 'rgba(255,255,255,.7)'; x.strokeRect(cx - pw / 2 - g, py - g * 0.3, pw + g * 2, ph + g * 0.6); } finger(cx + pw * 0.3, py + ph * (ZN ? 0.22 : 0.34), hold); txt(near ? '放開！' : open ? (q < 2 ? '格擋！' : '反擊！') : '按住', rx, cy, 19, near || open ? '#ffdf8a' : '#fff3d2'); }
  else if (f === 'strike') { const q = t % 4, tap = q < 1.4, k = clamp((q - 1.8) / 1.1, 0, 1), dn = tap ? q > 0.5 && q < 0.75 : q > 1.7 && q < 3.2; pad(cx - pw / 2, py, pw, ph, '打頭', '打身', dn ? 1 : -1, 'red'); if (!tap && dn) { x.beginPath(); x.arc(cx, cy, ph * 0.38, -1.57, -1.57 + 6.283 * k); x.lineWidth = 12; x.strokeStyle = '#0b0a0c'; x.stroke(); x.lineWidth = 8; x.strokeStyle = k >= 1 ? '#ffdf8a' : '#ff8a4a'; x.stroke(); } finger(cx + pw * 0.3, py + ph * 0.80, dn); txt(tap ? '點＝快攻' : k >= 1 ? '放＝重擊！' : '按住…', rx, cy, Math.min(17, rw / 5.2), '#ffdf8a'); }
  else if (f === 'beat') { const q = t % 1.3, dd = 0.75 - q, r = Math.min(h * 0.22, 40), ok = Math.abs(dd) < 0.12; ring(cx, cy, r, ok ? '#fff3b0' : '#e8b84a', 9); if (dd > -0.2) ring(cx, cy, r * (1 + Math.max(dd, -0.1) * 1.7), '#ff8a4a', 5); finger(cx + 28, cy + 22, ok); txt(`第${'一二三四'[Math.floor(t / 1.3) % 4]}拍`, w * 0.17 + 6, cy, 18); if (ok) txt('叮！', cx + r * 2.2, cy - r, 20, '#ffdf8a'); }
  else if (f === 'feint') {
    // 和場上同一張騎士圖：虛晃時只有肩和手在晃，腰腳不動；變回實線後才是真的
    const q = t % 3.4, fk = q < 1.5, sh = fk ? Math.sin(t * 27) : 0, g = Math.min((h - 34) / 2.15, w / 3.4), fx = cx + w * 0.20, tx = cx - w * 0.27, ty = fk ? h * 0.32 : h * 0.62;
    const o = { ex: sh * 0.035, ey: fk ? Math.sin(t * 19) * 0.018 : 0, k: sh * 0.05 }; if (!swordTell(x, 'white', !fk, fx, h - 12, Math.min(g, (h - 18) / 3.23), o)) Foot.figure(x, 'foot-sword-white', fk ? 'raise' : 'back', fx, h - 12, g, -1, o);
    if (fk) x.setLineDash([9, 8]); ring(tx, ty, 15 + clamp((fk ? 3 : 3.1) - q, 0, 3) * 11, fk ? '#d9a6ff' : '#fff0e0', 4); x.setLineDash([]); ring(tx, ty, 13, fk ? '#d9a6ff' : '#fff0e0', 2);
    txt(fk ? '▲ 打頭？' : ZN ? '◆ 刺身' : '▼ 打身', tx, h - 38, 17, fk ? '#f0d8ff' : '#a9cbff'); txt(fk ? '虛晃！先別舉盾' : '實線了，現在舉盾', tx + 4, h - 16, Math.min(16, w / 24), fk ? '#f0d8ff' : '#ffdf8a');
  }
}
