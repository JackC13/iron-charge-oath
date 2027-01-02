'use strict';
// ---------- 劍盾砍頭（m6.5b 起鐵柵、白棘也用，見下面「對手」），一個姿勢一張完整的圖（m6.3 輕甲、m6.5 中甲與重甲；圖與關節在 assets/chop-atlas.js，由 tools/chop-pack.py、chop-pack-kits.py 產生） ----------
// 只換「畫哪一張」。時間全部從規則的 t 算，命中仍在揮出後 0.10 秒；不改 rules.js。foot.js 只留三個掛勾（ALT.wind、ALT.kind、ALT.swing），沒有這個檔就是 m6.2 的砍頭。
// 三套用同一副骨架、同一組姿勢，所以頭、身、腿可以各取一套：以身甲那套為底，擦掉不要的頭或腿，換上另一套的。圖抓不到就維持 m6.2。網址加 ?chop=old 關掉，除錯對照用。
const Chop = (() => {
const T = window.CHOP || {}, T1 = T, OK = !!T.hit && !/[?&]chop=old/.test(location.search), KIND = { l: 'light', m: 'medium', h: 'heavy' }, PX = 235.6;
const REAR = Object.fromEntries('w1 w15 w2 lift w4 raise p0 push h1 h2 t1 t2 s2 hurtA xh1 xh2 xt1 xt2 xs2'.split(' ').map(n => [n, 0.80]));      // 這幾張的劍在身後多遠（鏡頭要退多少，公尺）：一開始舉就先退，才來得及
const DOWN = { low: 1, high: 1, step: 1 };
let set = null, tok = 0, fall = null, slash = null, leg = null, ask = null;      // slash：打身那一組（名字是 m6.5d 留下來的）；set：現在這套可用的圖 { code, im, at }；at＝換過頭盔時每個姿勢的新位置與外框
const T2 = window.FALL || {}, K2 = window.FALLK || {}, NEW = !!T2.fa && !/[?&]fall=old/.test(location.search);      // m6.5a：被招架、挨打、倒地、起身的中間姿勢（assets/fall-atlas.js）。進了擂台才在背後抓，沒抓到就是 m6.5 的動作；?fall=old 關掉，對照用
const T3 = window.STAB || {}, K3 = window.STABK || {}, BODY = NEW && !!T3.jh && !/[?&]body=old/.test(location.search);      // m6.8：刺身、違規刺臉、被刺後仰（assets/stab-atlas.js），倒地那一組抓完後再抓；?body=old 關掉，對照用。l＝這一張整個人往前踏多少（公尺），後腳才會釘在原地
for (const n in T3) if (T3[n].l) REAR[n] = Math.max(0.70, Math.min(0.80, -T3[n].box[0] - T3[n].l + 0.03));
const T4 = window.LEGS || {}, K4 = window.LEGSK || {}, X4 = window.LEGSX || {}, LEG = BODY && !!T4.ku1;      // 打腿（assets/leg-atlas.js；播放在 js/zones.js）。?zones=2 不載這個檔，LEG 是 false，下面跟它有關的都不會走到
if (LEG) for (const n in T4) REAR[n] = { ku1: 1.0, ku2: 1.05, ku3: 1.05, kuk: 1.05, kuc: 1.08, kug: 1.05, kv1: 1.05, kv2: 1.0, kv3: 0.80 }[n];
const KK = window.CHOPK || {}, K1 = KK, fits = c => OK && (c[1] === 'l' && c[2] === 'l' || !!(KK[c[1]] && KK[c[2]]));

// ---------- 圖：和三層裝備圖一起抓，抓不到就當沒有 ----------
const nextFrame = () => new Promise(r => { requestAnimationFrame(r); setTimeout(r, 40); });      // 等畫面走一格再畫下一張：全部擠在同一格送出去會卡住
// 比賽中才抓的圖：在背景解好再拿來用。<img> 畫進畫布時主執行緒會整張重解一次，每張停 0.1～0.2 秒；不支援或抓不到（例如直接開檔案）就用原本的做法
const calm = n => typeof createImageBitmap === 'function' && location.protocol !== 'file:' ? fetch(`assets/fight/${n}.webp?v=${BUILD}`).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(q => createImageBitmap(q)).catch(() => Skin.pic('fight/' + n)) : Skin.pic('fight/' + n);
const free = (...L) => { for (const q of L) if (q && q.close) q.close(); };      // 拼好就放掉，不占記憶體
// 解好的大圖一次整張送進顯示卡會停一下，圖越大停越久：切成橫條，一格送一條，玩家和對手的圖排同一條隊；之後都從這張畫布拿
let line = Promise.resolve();
const BAND = 400, pour = q => line = line.catch(() => {}).then(async () => {
  const e = document.createElement('canvas'), g = e.getContext('2d'), w = e.width = q.width, H = e.height = q.height;
  for (let y = 0; y < H; y += BAND) { const h = Math.min(BAND, H - y), b = q.close ? await createImageBitmap(q, 0, y, w, h) : null; if (b) { g.drawImage(b, 0, y); b.close(); } else g.drawImage(q, 0, y, w, h, 0, y, w, h); await nextFrame(); }
  free(q); e.close = () => { e.width = e.height = 0; }; return e;
});
async function build(c, late) {      // late：1＝m6.5a 那一組、2＝m6.8 刺身、3＝打腿，比賽中才拼，一次拼一張、讓出時間，畫面不會停
  const T = [T1, T2, T3, T4][late | 0], KK = [K1, K2, K3, K4][late | 0], f = ['chop-', 'fall-', 'stab-', 'leg-'][late | 0], [h, b, l] = c, get = n => Skin.twice(() => late ? calm(n) : Skin.pic('fight/' + n)), no = Promise.resolve(null), me = late || b !== 'l' ? KK[b] : T, rest = () => late ? nextFrame() : null;      // me：身甲那套的圖
  const hole = late && h !== b && l !== b ? get(f + 'cut-' + KIND[b]) : null;      // 頭和腿都換時用的是同一張，抓一次就好
  let [im, cut, gone, hat, leg] = await Promise.all([get(f + KIND[b]), h === b ? no : hole || get(b === 'l' && !late ? 'chop-mix' : f + 'cut-' + KIND[b]), l === b ? no : hole || get(f + 'cut-' + KIND[b]), h === b ? no : get('sword-head-' + KIND[h]), l === b ? no : get(f + 'legs-' + KIND[l])]);
  if (late) { const P = new Map(); for (const q of new Set([im, cut, gone, hat, leg])) P.set(q, q && await pour(q)); [im, cut, gone, hat, leg] = [im, cut, gone, hat, leg].map(q => P.get(q)); if (!hat && !leg) return { code: c, im, at: b === 'l' ? null : me }; }
  const e = document.createElement('canvas'), g = e.getContext('2d');
  if (!hat && !leg) { e.width = im.width; e.height = im.height; g.drawImage(im, 0, 0); return { code: c, im: e, at: b === 'l' ? null : me }; }      // 先解開畫好，第一次出手才不會卡一下
  // 頭盔用 raise 那一格的，依脖子的位置與傾角貼上。輕甲身：0.137、0.043 公尺是兩邊的頭量出來的差距；中、重甲身：脖子在那一格的 (203, 186)，再照身甲挪（同 skin.js 的混搭）
  const S = Skin.F.sword, P = S.pose.raise, N = T1.raise.hd, k = S.scale, hp = S.part[`head-${KIND[h]}`], D = P.neck ? [0, 1].map(i => (P.neck[KIND[b]][i] - P.neck[KIND[h]][i]) * k) : [0, 0]; if (b === 'm' && h === 'h') { D[0] -= 2; D[1] += 11; }      // 中甲的領口比較低，重頭盔往下坐
  const place = q => b === 'l' ? [P.box[0] + q[4] * k / PX + 0.03 - 0.137 - N[0], P.box[1] - q[5] * k / PX - 0.043 - N[1], q[2] / PX, q[3] / PX] : [(q[4] * k + D[0] - 203) / PX, (186 - q[5] * k - D[1]) / PX, q[2] / PX, q[3] / PX];
  const v = hp.raise, bk = b === 'l' && hp['raise~'], hats = hat ? [v, bk].filter(Boolean).map(q => [q, place(q)]) : [];
  const at = {}; let x = 0, y = 0, row = 0, w = 0; const cell = {}, foot = n => { const q = KK[l][n].leg; return [q[4], q[5], q[2] / PX, q[3] / PX]; };
  for (const n in T) {      // 新的外框：原圖加上頭盔（羽飾比較高）與換上的腿
    const [bx, by, bw, bh] = me[n].box, [hx, hy, ha] = T[n].hd; let l0 = bx, t = by, r = bx + bw, d = by - bh;
    for (const [, [px, py, pw, ph]] of hats) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const X = px + pw * i, Y = py - ph * j, C = Math.cos(ha), Z = Math.sin(ha); l0 = Math.min(l0, hx + X * C + Y * Z); r = Math.max(r, hx + X * C + Y * Z); t = Math.max(t, hy - X * Z + Y * C); d = Math.min(d, hy - X * Z + Y * C); }
    if (leg) { const [fx, fy, fw, fh] = foot(n); l0 = Math.min(l0, fx); r = Math.max(r, fx + fw); t = Math.max(t, fy); d = Math.min(d, fy - fh); }
    l0 -= 0.01; t += 0.01; cell[n] = [l0, t, Math.ceil((r - l0) * PX) + 2, Math.ceil((t - d) * PX) + 2];
  }
  for (const n of Object.keys(cell).sort((a, b) => cell[b][3] - cell[a][3])) { const [, , cw, ch] = cell[n]; if (x && x + cw > 1700) { x = 0; y += row + 2; row = 0; } at[n] = { src: [x, y, cw, ch], box: [cell[n][0], cell[n][1], cw / PX, ch / PX] }; x += cw + 2; row = Math.max(row, ch); w = Math.max(w, x); }
  e.width = w; e.height = y + row; g.imageSmoothingQuality = 'high';
  for (const n in T) {
    if (late) await rest(); const q = me[n], [sx, sy, sw, sh] = q.src, o = at[n], X = o.src[0] + Math.round((q.box[0] - o.box[0]) * PX), Y = o.src[1] + Math.round((o.box[1] - q.box[1]) * PX), put = (m, k) => m && g.drawImage(k, m[0], m[1], m[2], m[3], X + m[4], Y + m[5], m[2], m[3]), hd = T[n].hd, mode = m => { g.globalCompositeOperation = m; };
    g.save(); g.beginPath(); g.rect(...o.src); g.clip(); g.drawImage(im, sx, sy, sw, sh, X, Y, sw, sh);
    mode('destination-out'); if (leg) put(KK[b][n].gone, gone); if (hat) put(q.cut, cut);
    if (leg) { const f = KK[l][n].leg; mode('destination-over'); g.drawImage(leg, f[0], f[1], f[2], f[3], o.src[0] + (f[4] - o.box[0]) * PX, o.src[1] + (o.box[1] - f[5]) * PX, f[2], f[3]); }
    for (const [m, [px, py]] of hats) { g.save(); mode(m === bk ? 'destination-over' : 'source-over'); g.translate(o.src[0] + (hd[0] - o.box[0]) * PX, o.src[1] + (o.box[1] - hd[1]) * PX); g.rotate(hd[2] + 0.031); g.drawImage(hat, m[0], m[1], m[2], m[3], px * PX, -py * PX, m[2], m[3]); g.restore(); }
    mode('source-over'); if (hat) put(q.front, cut); g.restore();
  }
  free(im, cut, gone, hat, leg); return { code: c, im: e, at };
}
if (OK) {
  const sheet0 = Skin.sheet, table0 = Skin.table;
  Skin.sheet = async (n, c) => { const me = ++tok; set = fall = slash = leg = ask = null; const [e, s] = await Promise.all([sheet0(n, c), n === 'sword' && fits(c) ? build(c).catch(() => null) : null]); if (me === tok) set = s; return e; };
  // 關節表多掛這幾個姿勢（名字前面加 +）；圖、位置、外框依現在穿的那套
  const more = (o, T, now) => { for (const n in T) { const q = T[n], my = () => now() && now().at && now().at[n] || q; o['+' + n] = { ...q, whole: 1, rear: REAR[n], crown: () => [q.head[0] - q.hip[0] - (n === 'w15' ? -0.05 : 0.09), q.head[1] - q.hip[1] + 0.24], get img() { return now() && now().im; }, get src() { return my().src; }, get box() { return my().box; } }; } };
  Skin.table = w => { const o = table0(w); if (w === 'sword') { more(o, T1, () => set); if (NEW) more(o, T2, () => fall); if (BODY) more(o, T3, () => slash); if (LEG) more(o, T4, () => leg); } return o; };
}
// 進了擂台、第一格畫出來之後才抓；抓不到隔 20 秒再試一次，期間照 m6.5 的動作
function late() {
  if (!NEW || !set || ask) return; const me = tok, c = set.code; if (!K2[c[0]] || !K2[c[1]] || !K2[c[2]]) return;
  ask = (fall ? Promise.resolve() : build(c, 1).then(q => { if (me === tok) fall = q; })).then(() => slash || (BODY && me === tok ? build(c, 2) : null)).then(q => { if (me === tok) slash = q; return LEG && me === tok ? build(c, 3) : null; }).then(q => { if (me === tok) leg = q; }).catch(() => { if (me === tok) setTimeout(() => { if (me === tok && !(fall && slash && (leg || !LEG))) ask = null; }, 20000); });
}
// ---------- m6.5b：對手（鐵柵、白棘）也用同一組姿勢 ----------
// 圖和玩家中甲同一副外形，一人兩張（assets/foe-atlas.js，tools/chop-pack-foe.py）。進了擂台才在背後抓，抓好後等他站著沒事才換上，不會打到一半換；抓不到就是原本的動作。?foe=old 關掉，對照用
const FX = window.FOEX || {}, FOE = OK && NEW && !!FX.chop && !/[?&]foe=old/.test(location.search); let foeCol = null, foeOk = null, foeOn = null, foeCut = 0, foeLeg = 0;      // foeCol：抓過（或正在抓）誰的、foeOk：抓好了、foeOn：正在用、foeCut：打身那一組 1＝抓好了、2＝正在用
async function foePics(c) {
  const im = {}, o = Skin.foe['sword-' + c].pose;
  for (const f of ['chop', 'fall', 'stab']) { if (f === 'stab') { if (foeCol !== c) return; join(['chop', T1], ['fall', T2]); foeOk = c; if (!BODY || !FX.stab) return; } im[f] = await pour(await Skin.twice(() => calm(`foe-${f}-${c}`))); }
  if (foeCol === c) { join(['stab', T3]); foeCut = 1; }
  if (LEG && X4.ku1 && foeCol === c) { const q = await pour(await Skin.twice(() => calm(`foe-leg-${c}`))); if (foeCol === c) { im.leg = q; FX.leg = X4; join(['leg', T4]); foeLeg = 1; } }
  if (window.PUSHX && foeLeg && foeCol === c) { const q = await pour(await Skin.twice(() => calm(`foe-push-${c}`))); if (foeCol === c) { im.push = q; FX.push = window.PUSHX; join(['push', window.PUSH]); } }      // m7.4-c27：被戰錘推開的八張（assets/push-atlas.js），最後才抓；沒抓到 js/guard.js 就照舊
  function join(...L) { for (const [f, T] of L) for (const n in FX[f]) { const { hd, cut, front, ...q } = T[n]; o['+' + n] = { ...q, whole: 1, rear: REAR[n], img: im[f], ...FX[f][n] }; } }
}
function foeLate(f) {
  if (!FOE || f.weapon !== 'sword') return; const c = Foot.skin(1, 'sword').split('-')[2]; if (!Skin.foe['sword-' + c]) return;
  if (foeCol !== c) { if (foeCol) { const o = Skin.foe['sword-' + foeCol].pose; for (const n in o) if (n[0] === '+') delete o[n]; } foeCol = c; foeOk = foeOn = null; foeCut = foeLeg = 0; foePics(c).catch(() => { setTimeout(() => { if (foeCol === c && !foeOk) foeCol = null; }, 20000); }); }      // 換了對手就丟掉上一位的
  if (foeOk === c && !foeOn && f.st === 'idle' && G.A.phase === 'fight' && Foot.table(Foot.skin(1, 'sword'))['+w1']) foeOn = c;
  if (foeOn && foeCut === 1 && f.st === 'idle' && G.A.phase === 'fight' && Foot.table(Foot.skin(1, 'sword'))['+jh']) foeCut = 2;
}
const mine = v => v.i ? !!foeOn : !!set, soon = v => v.i ? !!foeOn : !!fall, cuts = v => v.i ? foeCut === 2 : !!slash;      // 這個人有沒有砍頭的圖、有沒有倒地那一組
const on = (v, f) => mine(v) && f.weapon === 'sword' && f.target === 'head' && !f.foul && !f.counter && (!!v.i || set.code === Skin.code());
const low = (v, f) => mine(v) && plan(f).ok(v) && f.weapon === 'sword' && (f.foul ? !v.i : f.target !== 'head') && (!!v.i || set.code === Skin.code());      // 打身，而且那一組圖到了

// ---------- 時間表 ----------
// 起手：舉劍 → 停住蓄力 → 蹬地。前後兩段的格數固定，起手比較久就停久一點；太短就整段一起縮
const UP = [['w1', 2], ['w15', 2], ['w2', 2], ['lift', 2], ['w4', 2]], GO = [['p0', 2], ['push', 2], ['h1', 1]], sum = L => L.reduce((a, q) => a + q[1], 0), F = 1 / 60;
const at = (L, k) => { for (const [n, d] of L) { if (k < d) return n; k -= d; } return null; };
// 刺身（m6.8，低位上刺）：劍收到腰旁、劍尖略朝上指著對手，後腿一蹬、髖先走、肩送出去，劍尖走直線刺進腋下到胸側，再原路收回。順序全在這張表；給打腿用的低位揮砍在 js/low-cut.js（同一格式）
// 每段 [姿勢, 格數]；out、back 是 [姿勢, 最少幾格, 時間有多時分到幾份]。drawF：對手的快一點，早點看得出來；sink：虛晃從舉高改成收到腰旁；up：反過來；go：最後幾格後腳先蹬，手和劍還留著；cut2：蓄力放開
// home：途中挨打時先走哪幾張回身前，[哪些張算這一段, 路, 打頭與倒地改接哪一條]；struck：被招架，劍被打回來的路；behind：算「起手」；late：出手幾秒後才開始畫劍光
// 選用：hv 重擊另一組；hitG cutG 對手舉著盾時的命中與出手；hitM cutM 對手已經閃開，手只送到一半；min minM 前後可挪的下限（minM：對手已經閃開）；past pastG 兵器尖越過接觸點多少（pastG：盾）；tipFx 火花在兵器尖的高度
const J = 'ja jb jc jd je jf jh kc kd ke kf kh'.split(' '), BODYCUT = {
  hit: 'jh', hitG: 'jc', hitM: 'je', way: null, late: 0.03, min: 0.12, minM: 0.33, past: 0.56, pastG: 0.10, tipFx: true, draw: [['j1', 2], ['j2', 2], ['j3', 2]], drawF: [['j1', 2], ['j2', 1], ['j3', 2]], sink: [['lift', 1], ['w1', 1], ['j2', 1]], up: [['j1', 1], ['w15', 1], ['w2', 1], ['lift', 1], ['w4', 2]], go: [['jp', 3]], hold: ['jk', 'jq'],
  cut: ['ja', 'jb', 'jc', 'jd', 'je', 'jf'], cut2: ['jp', 'jb', 'jc', 'jd', 'je', 'jf'], cutG: ['jp', 'ja', 'ja', 'jb', 'jb', 'jc'], cut2G: ['jp', 'ja', 'ja', 'jb', 'jb', 'jc'], cutM: ['ja', 'ja', 'jb', 'jc', 'jd', 'je'],
  out: [['jh', 2, 1], ['jf', 1, 0.4], ['je', 1, 0.4], ['jd', 1, 0.5], ['jc', 1, 0.6], ['jb', 1, 0.8], ['jr', 1, 1.3], ['f6', 1, 1.2], ['rs', 1, 0.8]], back: [['jc', 1, 1], ['jb', 1, 1.2], ['jr', 1, 1.3], ['f6', 1, 1.2], ['rs', 1, 0.8]],
  hv: { hit: 'kh', hitG: 'kc', hitM: 'ke', minM: 0.38, cut: ['jp', 'jb', 'kc', 'kd', 'ke', 'kf'], cut2: ['jp', 'jb', 'kc', 'kd', 'ke', 'kf'], cutG: ['jp', 'ja', 'ja', 'jb', 'jb', 'kc'], cut2G: ['jp', 'ja', 'ja', 'jb', 'jb', 'kc'], cutM: ['jp', 'ja', 'jb', 'kc', 'kd', 'ke'], out: [['kh', 2, 1.4], ['kf', 1, 0.6], ['ke', 1, 0.6], ['kd', 1, 0.7], ['kc', 1, 0.8], ['jb', 1, 0.9], ['jr', 1, 1.4], ['f6', 1, 1.2], ['rs', 1, 0.8]], back: [['kc', 1, 1], ['jb', 1, 1.2], ['jr', 1, 1.3], ['f6', 1, 1.2], ['rs', 1, 0.8]] },
  behind: ['j1', 'j2', 'j3', 'jk', 'jq', 'jp'], home: [[['j1'], [], 'stand'], [['j2', 'j3', 'jr'], ['j1'], 'stand'], [['jk', 'jq', 'jp', 'ja', 'jb'], ['j3', 'j1']], [['jc', 'jd', 'kc', 'kd'], ['jb', 'jr']], [['je', 'jf', 'jh', 'ke', 'kf', 'kh'], ['jd', 'jb', 'jr']]],
  rest: ['f6'], struck: [['jc', 0.024], ['jb', 0.045], ['jr', 0.062], ['w15', 0.080], ['w2', 0.098], ['pb', 0.124], ['pc', 0.156]], ok: v => cuts(v),
};
// 違規刺臉：手舉過頭盔、劍尖對著面甲往前送。只有玩家的劍有；拿戰錘時照原本的錘尾
const FOULCUT = {
  hit: 'yh', way: null, late: 0.03, min: 0.05, minM: 0.05, past: 0.10, pastG: 0.05, draw: [['j1', 2], ['y1', 3]], drawF: [], sink: [['lift', 1], ['y1', 2]], go: [], hold: ['yk', 'yk'], cut: ['ya', 'ya', 'yb', 'yb', 'yh', 'yh'], cut2: ['ya', 'ya', 'yb', 'yb', 'yh', 'yh'], out: [['yh', 2, 1.2], ['yb', 1, 0.8], ['y1', 1, 1.2], ['f6', 1, 1], ['rs', 1, 0.8]], back: [['yh', 1, 1], ['yb', 1, 0.8], ['y1', 1, 1.2], ['f6', 1, 1], ['rs', 1, 0.8]],
  behind: ['y1', 'yk'], home: [[['y1'], [], 'stand'], [['yk', 'ya', 'yb', 'yh'], ['y1']]], rest: ['f6'], struck: [['yh', 0.014], ['yb', 0.040], ['w2', 0.080], ['pb', 0.115], ['pc', 0.156]], ok: v => cuts(v),
};
const CUTS = {}, ALL = [], LOWB = { back: 1 }, STRUCK = {}, HOME = {}, OWN = {}, plus = L => L.map(([n, ...r]) => ['+' + n, ...r]);
function addCut(target, C, pre = '', ok = C.ok) {      // 掛上一種打身／打腿的砍法；pre：這組圖的名字前面多加什麼（只加在 C.own 列的那幾張），和別組才不會撞名
  const own = new Set(C.own || []), nm = n => own.has(n) ? pre + n : n, deep = q => typeof q === 'string' ? nm(q) : Array.isArray(q) ? q.map(deep) : q, make = C => ({ ...Object.fromEntries(Object.entries(C).map(([k, q]) => [k, k === 'way' || k === 'late' || k === 'tipFx' ? q : deep(q)])), ok }), D = make(C); if (C.hv) D.hv = make({ ...C, ...C.hv, hv: null }); CUTS[target] = D; ALL.push(D);
  D.struck = plus(D.struck); for (const n of own) OWN[nm(n)] = 1; for (const n of D.behind) LOWB['+' + n] = 1;
  for (const [set, path, alt] of D.home) for (const n of set) { HOME['+' + n] = [path.slice(path.indexOf(n) + 1).map(q => '+' + q), alt]; STRUCK['+' + n] = D.struck; }
}
const plan = (f, target = f.foul ? 'foul' : f.target) => { const C = CUTS[target] || CUTS.chest; return C.hv && f.heavy && (f.st === 'swing' || f.st === 'rec') ? C.hv : C; };
function windLow(s, v, f, t0) {
  if (t0 < 0.02 || v.bs !== f.st || v.bt !== f.atkId) { v.b0 = t0 < 0.02 ? 0 : t0; v.bp = f.st === 'wind' && t0 < 0.02 && (DOWN[v.p] || v.p === 'ready') ? 0.034 : 0; const C = plan(f); v.bl = HIGH[v.p] ? C.sink : v.i ? C.drawF : C.draw; v.bs = f.st; v.bt = f.atkId; }
  s.hx = s.ex = s.ey = 0; s.hy *= 0.5; if (!v.i) { s.l = 0.15; s.vr = 11; }
  if (f.st === 'charge') { s.p = '+' + plan(f).hold[t0 < 0.07 ? 0 : 1]; v.bl0 = s.l; return true; }
  const t1 = t0 - v.b0 - v.bp; if (t1 < 0) { s.p = 'ready'; return true; }
  const { go, hold } = plan(f), fk = f.b && f.b.feint > 0, b = f.hold && !f.foul || fk || f.b && f.b.heavy ? 0 : sum(go), D = (f.dur - v.b0 - v.bp) / F, z = Math.min(1, D / (sum(v.bl) + b + 1)), k = t1 / F + 0.02;
  s.p = '+' + (at(v.bl, k / z) || (b && k >= D - b * z ? at(go, (k - D + b * z) / z) || go[go.length - 1][0] : hold[0])); v.bl0 = s.l; return true;
}
function wind(s, v, f, t0, q) {
  if (low(v, f)) return windLow(s, v, f, t0); if (!on(v, f)) return false;
  const pre = v.p === 'ready' || v.c1 === f.atkId || DOWN[v.p] ? 0.034 : 0; if (f.st === 'wind' && t0 < 0.02) v.c1 = pre ? f.atkId : 0;      // 盾架著（劍尖朝下）出手：先墊一張劍放平的
  s.hx = s.ex = s.ey = 0; s.hy *= 0.5; s.l = -0.03; s.vr = 9;
  if (f.st === 'charge') { s.p = '+' + (t0 < 0.07 ? 'raise' : 'p0'); return true; }
  if (pre && t0 < pre) { s.p = 'ready'; return true; }
  const a = sum(UP), b = f.hold ? 0 : sum(GO), D = (f.dur - pre) / F, z = Math.min(1, D / (a + b + 1)), k = (t0 - pre) / F + 0.02;      // 還按著＝多半要蓄力，先不蹬地
  s.p = '+' + (at(UP, k / z) || (b && k >= D - b * z ? at(GO, (k - D + b * z) / z) || 'h1' : 'raise')); return true;
}
// 揮擊六格，一格一張；第七格就是命中。蓄力放開時身體還在後面，少一張蹬地、多一張側身
// 對手的起手：只換圖，身體的起伏、發抖、虛晃時腳不動都照原本的算（foot.js）。玩家靠這個判斷打頭還是打身，所以舉得比玩家快：第 3 格劍已經直立過頭，不比舊圖晚
const UPF = [['w1', 1], ['w15', 1], ['w2', 2], ['lift', 1], ['w4', 2]], UPB = [['w2', 2], ['lift', 1], ['w4', 2]], DROP = [['lift', 1], ['w2', 1]];      // 打身那一組圖還沒到時才用。UPB：虛晃後從腰後改成舉高；DROP：從舉高改成收到腰旁
function tell(s, v, f, t0) {
  if (!v.i || !foeOn || f.weapon !== 'sword' || f.foul) return; const head = f.target === 'head', wd = f.st === 'wind';
  if (wd && t0 < 0.02 || v.tw !== f.target || v.tst !== f.st) { v.tl = !wd ? null : head ? v.p === 'back' || v.p === 'ready' && f.st === 'wind' && t0 >= 0.02 ? UPB : LOWB[v.p] ? plan(f, 'chest').up : UPF : HIGH[v.p] ? DROP : null; v.t1 = t0 < 0.02 ? 0 : t0; v.tp = head && DOWN[v.p] && wd ? 0.034 : 0; v.tw = f.target; v.tst = f.st; }      // 從開始起手、或變招的那一刻算起
  if (!head && low(v, f)) { windLow(s, v, f, t0); return; }
  if (!head) { const n = v.tl && at(v.tl, (t0 - v.t1) / F + 0.02); if (n) s.p = '+' + n; return; }
  if (f.counter) return; if (!wd) { s.p = '+' + (t0 < 0.07 ? 'raise' : 'p0'); return; }
  const fk = f.b && f.b.feint > 0, k = (t0 - v.t1 - v.tp) / F + 0.02; if (k < 0) { s.p = 'ready'; return; }
  const L = v.tl || UPF, b = fk || f.b && f.b.heavy ? 0 : sum(GO), D = (f.dur - v.t1 - v.tp) / F, z = Math.min(1, D / (sum(L) + b + 1)); s.p = '+' + (at(L, k / z) || (b && k >= D - b * z ? at(GO, (k - D + b * z) / z) || 'h1' : 'raise'));
}
const CUT = ['h2', 't1', 't2', 's2', 'fling', 's3'], CUT2 = ['push', 'h1', 't1', 's2', 'fling', 's3'];
// 收招：[姿勢, 最少幾格, 時間有多時分到幾份]。停格花掉的時間從這裡扣，但每張都至少出現一格
const OUT = [['c1', 1, 0], ['cut', 1, 1], ['low', 1, 4], ['r1', 1, 1], ['back', 1, 1.5], ['r2', 1, 0.5], ['g1', 1, 1], ['g2', 1, 0.5], ['r3', 1, 1], ['recover', 1, 0.5]], BACK = [['c1', 1, 1], ['cut', 1, 1], ['r1', 1, 1], ['back', 1, 1.5], ['r2', 1, 0.5], ['g1', 1, 1], ['g2', 1, 0.5], ['r3', 1, 1], ['recover', 1, 0.5]];
const settle = L => [...L.slice(0, -1), ['f6', 1, 0.5], ['rs', 1, 0.5]], OUT2 = settle(OUT), BACK2 = settle(BACK);
// OUT2、BACK2：砍頭收招最後改接打身那一組的 f6、rs（盾和上身慢慢升回站姿的高度），不再一格彈高
function kind(v, f) { v.cq = on(v, f); v.bq = !v.cq && low(v, f) && LOWB[v.p]; if (v.bq) { const C = v.bq = plan(f); v.kind.hit = '+' + C.hit; v.kind.way = C.way; v.kind.end = null; v.kind.late = C.late; v.kind.jab = 0; v.kind.hitG = C.hitG && '+' + C.hitG; for (const k of ['min', 'minM', 'past', 'pastG', 'tipFx']) v.kind[k] = C[k]; v.bc = C.hold.includes(v.p.slice(1)); v.c0 = 0; v.bw = v.bl0 || 0; } if (v.cq && v.kind.way === 'over') { v.kind.hit = '+hit'; v.cs = v.p === '+p0' || v.p === '+raise'; v.c0 = 0; } }
function swing(s, v, f, u, t, dur, aim, blocked, held) {
  const B_ = v.bq && v.kind.hit === '+' + v.bq.hit && v.bq; if (!B_ && (!v.cq || v.kind.hit !== '+hit') || !mine(v)) return false;
  const G_ = B_ && B_.hitG && (u < AR.SWING - 1e-6 ? aim.g : blocked || v.hg), far = B_ && B_.min !== undefined ? aim.l : Math.max(0, aim.l - 0.02), go = smooth(0, 0.09, u); s.hx = s.ex = s.ey = s.hy = 0; s.l = B_ ? lerp(v.bw, far, go) : -0.03 + far * go; s.vr = 26; s.r = 30; if (B_ && B_.hitG) { if (u < AR.SWING - 1e-6) v.hg = false; else blocked = v.hg = v.hg || blocked; }      // 被擋只亮半秒，重擊收招比它長：記住這一下是被擋的，收招不中途換一組
  if (u < AR.SWING - 1e-6) {
    const L = B_ ? aim.miss && B_.cutM ? B_.cutM : G_ ? v.bc ? B_.cut2G : B_.cutG : v.bc ? B_.cut2 : B_.cut : v.cs ? CUT2 : CUT; let i = Math.min(5, Math.floor(u / F + 0.02)); const was = L.indexOf(bare(v.p || '').slice(1));
    if (v.age0 > 0.02 && AR.SWING - u <= v.age0 + 0.002) i = B_ || was === 4 ? 5 : 4;      // 手機漏格：命中前的最後一張一定是「甩出」，劍已經過頭、刀光接得上，不會從舉高直接跳到砍中
    s.p = '+' + L[i]; if (B_) stride(s, v, B_, G_, aim); return true;
  }
  // 命中：停格時（held）停在頭盔上；停格放開後，把剩下的時間分給收招的每一張
  const real = f.st === 'rec' ? f.t : t; if (held || t < (blocked ? 0.10 : 0.058)) { v.c0 = real; v.rk = 0; s.p = G_ ? v.kind.hitG : B_ && aim.miss && B_.hitM ? '+' + B_.hitM : v.kind.hit; if (B_) stride(s, v, B_, G_, aim); if (blocked) { const B = Math.exp(-t * 14) * Math.min(1, t / 0.03); s.l -= 0.12 * B; } return true; }
  const L = B_ ? blocked ? B_.back : aim.miss && B_.hitM ? B_.out.slice(B_.out.findIndex(q => q[0] === B_.hitM)) : B_.out : cuts(v) ? blocked ? BACK2 : OUT2 : blocked ? BACK : OUT, N = (dur - v.c0) / F, m = L.length, ex = L.reduce((a, q) => a + q[2], 0), more = Math.max(0, N - m), z = Math.min(1, N / m); let k = (real - v.c0) / F - 0.02;
  if (B_) k = N * (v.rk = Math.max(v.rk || 0, k / N));      // 打倒對手後算時間的方式會換：收招只往前走，不倒退
  s.vr = 8; s.l = lerp(s.l, 0, smooth(0.35, 1, k / N)); const n = k >= N ? 'mid' : at(L.map(q => [q[0], z * q[1] + more * q[2] / ex]), Math.max(0, k)) || L[m - 1][0]; s.p = T[n] || T3[n] || OWN[n] ? '+' + n : n; if (B_) stride(s, v, B_, G_, aim); return true;      // recover 是原本就有的收劍，接回站姿
}
// 有 l 的姿勢：人往前踏多少照那一張的，出手那幾張再照這一下要刺多遠伸縮，腳才不會滑
const lof = (v, p) => { const q = Foot.table(Foot.skin(v.i, 'sword'))[p]; return q && q.l; };
function stride(s, v, C, G_, aim) { const l = lof(v, s.p), a = lof(v, '+' + C.hold[0]), b = lof(v, '+' + (aim.miss && C.hitM ? C.hitM : G_ ? C.hitG : C.hit)); if (l === undefined || !b) return; s.l = l <= a ? l : a + (l - a) * (aim.l - a) / (b - a); v.fl = s.l; s.vr = 400; s.own = 1; }
// 被打斷：劍還舉在身後，下一張卻在身前。中間墊一兩張現成的，每張只一格
const HIGH = { '+w2': 1, '+lift': 1, '+w4': 1, '+raise': 1, '+p0': 1, '+push': 1, '+h1': 1, '+h2': 1, '+t1': 1, '+t2': 1, '+s2': 1 };
// 舉著劍時挨打、被打倒：劍從頭上一路落到身前，人先往後仰（打頭、打倒）或往前彎（打身），再接原本的挨打圖。el＝挨打後多久（停格時不走，所以停格停在第一張）
const FALLS = { head: [['hurtA', 0.060], ['hurtB', 0.085], ['hurtC', 0.105], ['jolt', 0.125]], chest: [['hurtD', 0.060], ['hurtE', 0.088], ['fold', 0.108]], down: [['hurtA', 0.060], ['hurtB', 0.080], ['hurtC', 0.100]], parry: [['hit', 0.012], ['s3', 0.028], ['fling', 0.045], ['s2', 0.062], ['raise', 0.079], ['lift', 0.096]] }, FROM = { '+w15': 1, '+w1': 2 };
function hurt(s, v, f, el, now) {
  if (f.st !== 'stun' && f.st !== 'down' && f.st !== 'parried' || !set || v.hurt === 'break') { v.ch = null; return false; }
  if (f.st !== v.cst) v.ch = f.st === 'parried' ? now[0] === '+' && !HIGH[now] ? { L: FALLS.parry, i: 0 } : null : T.hurtA && (HIGH[bare(now)] || FROM[now]) ? { L: FALLS[f.st === 'down' ? 'down' : v.hurt === 'head' ? 'head' : 'chest'], i: FROM[now] || 0 } : null;
  if (!v.ch) return false;
  const { L, i } = v.ch, j = Math.min(i, L.length - 1), off = j ? L[j - 1][1] - 0.025 : 0, k = L.findIndex((e, n) => n >= j && el + off < e[1]); if (k < 0) { v.ch = null; return false; }
  const n = L[k][0], w = Math.exp(-el * 12); if (f.st === 'parried') { s.p = '+' + n; s.hx = s.hy = s.ey = 0; s.ex = -0.14 * smooth(0.01, 0.07, el); s.r = 60; return true; }      // 被招架：劍從前面被彈過頭頂，再落到身後
  s.p = T[n] ? '+' + n : n; s.rot = 0; s.hy = s.ey = 0; s.hx = 0; s.ex = (v.ch.L === FALLS.chest ? 0.05 : -0.09) * w; s.r = 60; return true;
}
// ---------- m6.5a：被招架、挨打、倒地、起身 ----------
// 只決定那一刻畫哪一張，時刻仍看規則的 t：硬直多長、幾秒著地（0.40 秒，和落地聲同時）、幾秒站直都和 m6.5 相同。
// 每一段先看「剛才是哪一張」挑進場的幾張（IN），後面接同一條路；el＝這個狀態開始多久，停格時不走。
const FRONT = { '+fling': 1, '+s3': 1, '+hit': 1, '+c1': 1, '+cut': 1, sweep: 1, strike: 1, chop2: 1, cut: 1, heavy: 1, thrust: 1, under: 1 }, BEHIND = { knock: 1, '+pa': 1, '+pb': 1, '+pc': 1, '+qa': 1, back: 1 }, SOLE = { '+low': 1, '+r1': 1, '+back': 1, '+r2': 1, '+g1': 1, '+g2': 1, '+r3': 1, recover: 1, '+w1': 1 };
const OPEN = { '+low': 1, '+r1': 1, '+back': 1, '+r2': 1, '+g1': 1 };      // 收招時盾還是背面：先轉回正面
const from = p => HIGH[p] ? 'high' : p === '+w15' ? 'mid' : FRONT[p] ? 'front' : BEHIND[p] ? 'behind' : OPEN[p] ? 'open' : SOLE[p] ? 'sole' : 'stand';
const IN = {
  head: { high: [['+hurtA', 0.060], ['+hurtB', 0.085], ['+hurtC', 0.105], ['+hc', 0.125], ['jolt', 0.143], ['+ha', 0.165]], mid: [['+hurtB', 0.035], ['+hurtC', 0.055], ['+hc', 0.075], ['jolt', 0.092], ['+ha', 0.115]], front: [['+hf', 0.030], ['+g2', 0.046], ['+r3', 0.062], ['+hc', 0.077], ['jolt', 0.092], ['+ha', 0.110]], behind: [['+qb', 0.030], ['+ha', 0.060]], open: [['+g1', 0.020], ['+g2', 0.037], ['+r3', 0.054], ['jolt', 0.070], ['+ha', 0.092]], sole: [['+hc', 0.030], ['jolt', 0.047], ['+ha', 0.070]], stand: [['jolt', 0.024], ['+ha', 0.052]] },
  chest: { high: [['+hurtD', 0.060], ['+hurtE', 0.085], ['+he', 0.105], ['fold', 0.122], ['+hb', 0.145]], mid: [['+hurtE', 0.035], ['+he', 0.055], ['fold', 0.072], ['+hb', 0.095]], front: [['+hf', 0.030], ['+g2', 0.046], ['+r3', 0.062], ['+he', 0.077], ['+hb', 0.095]], behind: [['+qb', 0.030], ['ready', 0.047], ['fold', 0.064], ['+hb', 0.085]], open: [['+g1', 0.020], ['+g2', 0.037], ['+r3', 0.052], ['+he', 0.068], ['+hb', 0.082]], sole: [['fold', 0.030], ['+hb', 0.055]], stand: [['fold', 0.024], ['+hb', 0.052]] },
  down: { high: [['+hurtA', 0.062], ['+hurtB', 0.080], ['+hurtC', 0.097], ['+hc', 0.122]], mid: [['+hurtB', 0.062], ['+hurtC', 0.080], ['+hc', 0.105]], front: [['+hf', 0.062], ['+g2', 0.078], ['+r3', 0.093], ['+hc', 0.108]], behind: [['+qb', 0.062]], open: [['+g1', 0.030], ['+g2', 0.048], ['+r3', 0.066], ['+hc', 0.084]], sole: [['+hc', 0.062]], stand: [['jolt', 0.020], ['+ha', 0.080]] },
  parried: [['+hit', 0.012], ['+s3', 0.028], ['+fling', 0.045], ['+s2', 0.058], ['+t2', 0.072], ['+t1', 0.088], ['+pa', 0.108], ['+pb', 0.130], ['+pc', 0.162]], low: [['recover', 0.040], ['low', 0.058], ['+qb', 0.085], ['+qa', 0.115]], break: [['+qb', 0.040], ['+qa', 0.074]],
};
// 倒地：膝先軟、髖往下往後、快坐到地、坐著地、撐著手肘、躺平。起身：坐起、單膝跪、拄劍、撐著劍站（不再經過前腳懸空的 kneel），最後用收劍那幾張站直
const TIP = [['+f0', 0.118], ['+fa', 0.170], ['+fb', 0.278], ['+fc', 0.385], ['+fs', 0.460], ['+fp', 0.520], ['+fd', 0.580]], STAND = [['flat', 0.08], ['+fd', 0.13], ['+fp', 0.20], ['+fs', 0.26], ['+gd', 0.305], ['+ge', 0.35], ['+ga', 0.39], ['+gk', 0.48], ['+gb', 0.58], ['+gc', 0.67], ['+gr', 0.75], ['+gs', 0.80], ['+hc', 0.85], ['recover', 0.90]];      // m6.5c：從倒下到站起來盾都是正面，不翻面
// 打身途中挨打：先走 home 那幾張把劍帶回身前（從現在這張的下一張開始，一張一格多），再接挨打的姿勢；不會一格收回來
function home(kind, now) {
  const h = HOME[now]; if (!h) return IN[kind][from(now)]; if (h[1] && kind !== 'chest') return IN[kind][h[1]];
  let t = kind === 'down' ? 0.050 : 0.022; const L = h[0].map((n, i) => [n, t + i * 0.018]); t = L.length ? L[L.length - 1][1] : t - 0.018;
  return [...L, ...(kind === 'head' ? [['+hc', t + 0.018], ['+ha', t + 0.042]] : kind === 'chest' ? [['+he', t + 0.018], ['+hb', t + 0.042]] : [['+hc', t + 0.024]])];
}
addCut('chest', BODYCUT); addCut('foul', FOULCUT);
const stabbed = v => { const a = G.A.f[1 - v.i], u = G.V.f[1 - v.i]; return a.weapon === 'sword' && !!u.bq && !!u.bq.tipFx && (a.st === 'rec' || a.st === 'swing'); };      // 這一下是被劍刺中身體
const HIGHB = [['+hurtA', 0.052], ['+hurtB', 0.072], ['+hurtC', 0.092], ['+hi', 0.110], ['+hc', 0.128], ['jolt', 0.145], ['+ha', 0.165]];      // 舉劍時被打頭：手從頭上到腰旁多一張
const DEEP = { '+hh': 1, hithead: 1, hitbody: 1, '+hd': 1, '+ha': 1, '+hb': 1, reel: 1 }, pickAt = (L, k) => { const e = L.find(q => k < q[1]); return e && e[0]; };
function put(s, n, ex = 0) { s.p = n; s.hx = s.hy = s.ey = s.k = s.rot = s.bend = 0; s.ex = ex; s.r = 60; s.to = null; }
function soft(s, v, f, el, now) {
  const st = f.st; if (!soon(v) || f.weapon !== 'sword' || st !== 'stun' && st !== 'parried' && st !== 'down') { v.in = null; v.el = 0; return false; }
  const brk = st === 'parried' || v.hurt === 'break', head = v.hurt === 'head', new_ = st !== v.cst || el < v.el - 0.02 || v.in === undefined; v.el = el;
  if (new_) {
    v.em = 0; if (st === 'parried') v.in = STRUCK[now] ? STRUCK[now] : now[0] === '+' && FRONT[now] ? IN.parried : now === 'knock' ? [] : IN.low;
    else if (st === 'stun' && brk) v.in = BEHIND[now] ? [] : IN.break;
    else if (st === 'stun') v.in = DEEP[now] ? head === (now === 'hithead' || now === '+hh' || now === '+ha' || now === 'reel') ? [] : head ? [['+hb', 0.020], ['fold', 0.037], ['jolt', 0.054], ['+ha', 0.075]] : [['+ha', 0.020], ['jolt', 0.037], ['fold', 0.054], ['+hb', 0.075]] : head && cuts(v) && from(now) === 'high' ? HIGHB : home(head ? 'head' : 'chest', now);
    if (st === 'stun' && !brk && !head && cuts(v) && stabbed(v)) {      // 被刺中：先收回正在做的動作，再整個人往後掀；重刺掀得深、回來得慢
      const pre = DEEP[now] || now === '+ho' || now === '+hp' ? [] : home('chest', now).filter(q => !['fold', '+he', '+hb', '+hc', '+ha'].includes(q[0])).slice(0, 3), t = pre.length ? pre[pre.length - 1][1] : 0, D = f.dur;
      v.in = [...pre, ...(v.hurtHv ? [['+ho', t + 0.030], ['+hp', 0.50 * D], ['+ho', 0.68 * D], ['+ha', 0.84 * D], ['+rs', 9]] : [['+ho', Math.max(t + 0.06, 0.56 * D)], ['+ha', 0.80 * D], ['+rs', 9]])];
    } else if (st === 'down' && cuts(v) && stabbed(v)) v.in = [...home('down', now).filter(q => HOME[now] && q[0] !== '+hc').map(q => [q[0], q[1] - 0.03]), ['+ho', 0.055], ['+hp', 0.122]];
    else if (st === 'down') v.in = DEEP[now] ? [[now === 'hithead' || now === '+hh' || now === 'reel' ? '+ha' : now === 'hitbody' || now === '+hd' ? '+hb' : now, 0.062]] : home('down', now);
    if (st !== 'parried' && !brk && cuts(v) && stabbed(v) && (st === 'down' || !head)) v.in = Object.assign([...v.in], { stab: true });
  }
  if (!v.in) return false; const w = Math.exp(-el * 12), n = pickAt(v.in, v.em = v.in.stab ? Math.max(v.em, el) : el);      // stab：停格追趕時 el 會來回跳，只往前走
  if (n) { put(s, n, st === 'parried' ? -0.14 * smooth(0.01, 0.07, el) : brk ? -0.10 * w : v.in === IN.chest.high || n === 'fold' || n === '+hb' ? 0.05 * w : n === '+rs' ? 0 : -0.09 * w); return true; }
  if (st === 'down') {
    const up = G.A.phase === 'down' ? el - AR.BEAT * 2 : -1, k = pickAt(up < 0 ? TIP : STAND, up < 0 ? el : up); if (!k) return up < 0.90;
    if (up >= 0 && k === s.p) return true;
    const was = s.still; put(s, k); s.still = up < 0.75 ? true : was; s.plant = 0; s.r = 22;
    if (k === 'flat') s.hx = -0.12; return true;
  }
  // 回到架式：硬直快結束時走同樣的路回來。最後回到站姿的時刻不變
  if (brk) { const left = 0.86 * f.dur - el; if (s.p === 'knock' && left < 0.095) { put(s, left < 0.045 ? '+qb' : '+qa', 0.02); } return true; }
  if (v.i) {      // 對手：深淺與多久照 foot.js 的 hurt63，進出最深那張時各墊兩格
    const half = s.p === 'jolt' ? '+ha' : s.p === 'fold' ? '+hb' : 0, deep = now === 'hithead' || now === 'reel' || now === '+hd';
    if (s.p === 'reel' && now === '+ha' || s.p === 'reel' && now === 'hithead' && v.age < 0.030) s.p = 'hithead'; else if (half && (deep || now === half && v.age < 0.030)) s.p = half; else if (s.p === 'hitbody') s.p = '+hd';
    return true;
  }
  if ((s.p === 'hithead' || s.p === 'hitbody') && el > 0.56 * f.dur) { const h = s.p === 'hithead'; s.p = h ? '+ha' : '+hb'; s.ex = h ? -0.03 : 0.03; s.hx = s.hy = s.ey = 0; }
  else if ((s.p === 'jolt' || s.p === 'fold') && el < 0.5 * f.dur) s.p = s.p === 'jolt' ? 'hithead' : 'hitbody';      // 進場的幾張已經走完，不再回頭
  if (s.p === 'hitbody') s.p = '+hd';      // m6.5b：彎到最深也用兩腳不挪的那張
  return true;
}
// ---------- m6.5c：盾翻面 ----------
// 砍頭出手、收招、被招架時盾會從正面轉到背面（或轉回來）：那幾張換成盾轉到一半的（+x 開頭，和倒地那一組同一張圖，盾有厚度）。其餘時候盾一直是正面，挨打最深的兩張也換成盾正面的 +hh、+hd。
const TURN = {}, bare = p => p && p[0] === '+' && p[1] === 'x' ? '+' + p.slice(2) : p; for (const n in T2) if (n[0] === 'x') TURN['+' + n.slice(1)] = '+' + n;
const OPENB = { sweep: 1, strike: 1, cut: 1, heavy: 1, thrust: 1, hitbody: 1, chop2: 1, '+fling': 1, '+s3': 1, '+hit': 1, '+c1': 1, '+cut': 1, '+low': 1, '+r1': 1, '+back': 1, '+r2': 1 }, MIDWAY = { '+g1': 1, '+g2': 1, '+hf': 1, '+h2': 1, '+t1': 1, '+t2': 1, '+s2': 1, '+pa': 1 }, WHOLE = { hithead: '+hh', reel: '+hh', stagger: '+ha', hitbody: '+hd' }, BUSY = { wind: 1, charge: 1, swing: 1, beat: 1 };
function after(s, v, f, el) {
  after1(s, v, f, el);
  if (v.weapon !== 'sword' || !cuts(v)) return; const a = G.A.f[1 - v.i], u = G.V.f[1 - v.i];
  if (f.st === 'idle' && a.st === 'swing' && a.t > 0.055 && u.bq && u.bq.tipFx && u.aim && !u.aim.g && !u.aim.miss && (s.p === 'mid' || s.p === 'recover' || s.p === 'ready' || s.p === '+rs' || s.p === '+f6')) { s.p = '+bo'; s.rot = 0; }      // 被刺中前一刻：對手的劍先把他的劍撞到下面
  const l = lof(v, s.p); if (l !== undefined && !s.own) { s.l = l; s.vr = 400; }
}
function after1(s, v, f, el) {
  const now = bare(v.p || ''); after0(s, v, f, el, now); if (!T2.xt1 || f.weapon !== 'sword' || !soon(v)) { v.tn = null; return; }
  if ((f.st === 'stun' || f.st === 'gasp') && WHOLE[s.p]) s.p = WHOLE[s.p];
  if (BUSY[f.st]) v.tn = null;
  else if (!v.tn && OPENB[now] && !OPENB[s.p] && !MIDWAY[s.p]) v.tn = ['+g1', '+g2', '+r3'];      // 原本會一格翻回正面的（砍身收招、直刺收手）：補兩格側面
  else if (!v.tn && (f.st === 'stun' || f.st === 'down') && (now === '+t1' || now === '+t2' || now === '+s2') && s.p.startsWith('+hurt')) v.tn = ['+h2'];      // 出手到一半挨打：盾先轉回一半
  if (v.tn && f.st === 'parried' && el < 0.012) { s.p = v.p; return; }      // 兵器相碰的停格：還是碰上的那一張
  if (v.tn && now === v.tn[0] && v.age > 0.012) { v.tn.shift(); if (!v.tn.length) v.tn = null; }
  if (v.tn) { s.p = v.tn[0]; s.rot = 0; }
  if (TURN[s.p]) s.p = TURN[s.p];
}
function after0(s, v, f, el, now) {
  if (v.i) foeLate(f); else late(); s.own = s.own || 0; if (soft(s, v, f, el, now)) { v.ch = v.cx = null; v.cst = f.st; return; } if (!v.i && hurt(s, v, f, el, now)) { v.cx = null; v.cst = f.st; return; }
  if (f.st === 'idle' && f.st !== v.cst && LOWB[now] && now !== 'back') { const C = ALL.find(q => q.behind.includes(now.slice(1))), L = C.draw.map(q => q[0]).reverse(); v.cx = [...L.slice(L.indexOf(now.slice(1)) + 1), ...(C.rest || [])].map(n => '+' + n); v.cst = f.st; }      // 打身的起手收回：原路帶回身前
  if (now[0] === '+' && mine(v) && f.st !== v.cst) {
    v.cx = !HIGH[now] ? null : f.st === 'idle' ? now === '+w2' ? ['+w1', 'ready'] : ['+w2', '+w1', 'ready'] : null;
    if (v.cx && f.st === 'idle' && s.p === 'mid') v.cx.pop();
  }
  if (f.st === 'idle' && !v.cx && HOME[now] && s.p[0] !== '+') v.cx = [...HOME[now][0], '+f6'];      // 手還伸著就停下來（違規被抓、動作被截短）：原路收回
  if (f.st !== v.cst) { if (now[0] !== '+') v.cx = null; v.cst = f.st; }
  if (v.cx && mine(v)) { s.p = v.cx.shift(); if (!v.cx.length) v.cx = null; }
}
const turn = fn => line = line.catch(() => {}).then(fn);      // 別的大圖也要送顯示卡時排同一條隊（黑砧的零件，js/anvil-rig.js），不和這裡擠在同一格
// 對手換了一批圖（試玩版從比武接到守橋）：丟掉已經掛上去的那幾組，下一位上場再重抓
function forget() { for (const k in Skin.foe) { const o = Skin.foe[k].pose; for (const n in o) if (n[0] === '+') delete o[n]; } foeCol = foeOk = foeOn = null; foeCut = foeLeg = 0; }
return { forget, addCut, turn, CUTS, UP, GO, HIGH, get leg() { return leg; }, get foeLeg() { return foeLeg; }, stab: i => { const v = G.V.f[i]; return v.weapon === 'sword' && !!v.bq && !!v.bq.tipFx; }, get bodyTell() { const C = CUTS.chest; return ['+' + C.hold[0], '+' + C.go[0][0]]; }, wind, tell, kind, swing, after, fits, T, T2, get set() { return set; }, get fall() { return fall; }, get foe() { return foeOn; }, get slash() { return slash; }, get foeReady() { return foeOk; }, get foeCut() { return foeCut; } };
})();
