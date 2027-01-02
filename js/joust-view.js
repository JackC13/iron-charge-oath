'use strict';
// 《鐵衝之約》長槍比武的畫面：彩繪玻璃素材＋一台透視相機。
// 只讀 G（遊戲狀態）來畫，不決定任何勝負；自己的狀態都在 J。對外只有最後 return 的那幾個函式。
const Joust = (() => {
const IMG = {}, FX = {}; const A = window.ATLAS, DD = A.D;
const NAMES = ['frame', 'ground', 'backdrop', 'gear-blue'];      // 一進遊戲就要的；馬、騎士、對手選到長槍才在背景抓（want）
// 玩家的騎士依裝備疊出來（skin.js），對手是整張；新圖抓不到就用舊圖與舊座標（PLAIN 記著）。A0＝原本的座標表，貼徽記與無盾姿勢的切線都量在它上面
const A0 = { ...A }, IMG_ = k => IMG[k], MY = /^rider-me-/, me = () => 'me-' + Skin.code(), OWN = {}, PLAIN = {}, wait = {};
for (const k of ['horse-', 'foot-', 'rider-', 'gear-']) A[k + 'white'] = A0[k + 'white'] = { ...A[k + 'blue'] };
const sheets = col => ['horse-blue', 'rider-' + me(), ...['horse-', 'rider-', 'gear-'].map(k => k + col)], has = col => sheets(col).every(IMG_);
const fetch1 = k => IMG[k] ? Promise.resolve() : wait[k] || (wait[k] = (async () => { try { await bring(k); warm(k); } finally { delete wait[k]; } })());
const want = col => Promise.all(sheets(col).map(fetch1));
// 騎士的零件圖（tools/joust-puppet.py、joust-armor.py）：玩家的頭、槍在輕甲那張，上身與手臂看身甲，坐著的腿看護腿；對手一人一張
const HEAVIER = { m: 'jouster-medium', h: 'jouster-heavy' }, kits = (c, mine) => mine ? ['jouster', ...new Set([HEAVIER[c[1]], HEAVIER[c[2]]].filter(Boolean))] : ['jouster-' + c];
async function bring(k) {
  const [n, c, code] = k.split('-'), mine = MY.test(k), foe = Skin.foe[k]; let im, at = A0[`${n}-${mine ? 'blue' : c}`], bad = false;
  if (n === 'horse' && Horse && !IMG['rig-' + c]) try { const g = await Skin.twice(() => Skin.pic('horse-rig-' + c)); shrink('rig-' + c, g); IMG['rig-' + c] = g; } catch (e) { /* 骨架零件抓不到：退回六格整張的馬 */ }
  if (!mine && !foe) { IMG[k] = await Skin.pic(k); shrink(k, IMG[k]); return; }
  try { im = await (mine ? Skin.sheet(n, code) : Skin.twice(() => Skin.pic('fight/foe-' + k))); at = mine ? Skin.cells(n) : foe; } catch (e) { im = await Skin.pic(`${n}-${mine ? 'blue' : c}`); bad = true; }
  if (mine) { for (const q in IMG) if (q.startsWith(n + '-me-')) { delete IMG[q]; delete A[q]; delete NONE[q.slice(6)]; delete MIP[q]; delete MIP['none-' + q.slice(6)]; } OWN[n] = c + '-' + code; }
  if (n === 'rider' && !bad && window.JOUSTER) try { await Promise.all(kits(mine ? code : c, mine).filter(q => !IMG[q] && (q === 'jouster' || (JOUSTER.kit || {})[q.slice(8)])).map(async q => { const g = await Skin.twice(() => Skin.pic('fight/' + (q === 'jouster' ? 'jouster-light' : q))); shrink(q, g); IMG[q] = g; })); } catch (e) { /* 零件圖抓不到：用原本的騎士圖，比賽照打 */ }
  PLAIN[k] = bad; A[k] = at === A0[k] ? at : { ...at }; IMG[k] = im; if (n === 'rider') { makeNone(mine ? OWN.rider : c); shrink('none-' + (mine ? OWN.rider : c), NONE[mine ? OWN.rider : c]); } shrink(k, im);
}
// 載到就先畫一次：解碼與上傳顯示卡都在選單或載入頁做完，不會卡在起跑或撞擊那一格
// 遠鏡時人馬縮到原圖的三成，直接縮會漏掉細線、每格閃一下：先備好一半與四分之一大的圖，畫的時候挑最接近的
const MIP = {};
// 原尺寸也先畫進畫布：直接用圖檔的話，鏡頭推近、第一次換到原尺寸那一格才解碼，會在撞擊前卡住
function shrink(k, im) { const o = document.createElement('canvas'), L = MIP[k] = [o]; o.width = im.width; o.height = im.height; o.getContext('2d').drawImage(im, 0, 0); for (let i = 0; i < 2; i++) { const p = L[i], c = document.createElement('canvas'), x = c.getContext('2d'); c.width = Math.ceil(p.width / 2); c.height = Math.ceil(p.height / 2); x.imageSmoothingQuality = 'high'; x.drawImage(p, 0, 0, p.width / 2, p.height / 2); L.push(c); } }
function warm(k) { if (!J.ready) return; ctx.drawImage(IMG[k], 0, 0); if (k.startsWith('rider-')) ctx.drawImage(NONE[k.slice(6)], 0, 0); }
const art = r => r.dir > 0 && OWN.rider ? OWN.rider : r.col;      // 騎士（人）用哪一份圖
const foeCol = () => has(G.opp.col) ? G.opp.col : 'red', staged = () => J.P && ['horse-' + J.P.col, 'horse-' + J.O.col, 'rider-' + art(J.P), 'rider-' + J.O.col, 'gear-' + J.O.col].every(IMG_);      // staged：場上兩人的圖都到了
const gc = $('g'), fc = $('f');
const idle = () => !['ready', 'charge', 'result', 'turn', 'matchEnd'].includes(G.state);      // 選單頁：場地只當背景
// J＝畫面自己的狀態。pt：撞擊後的時間（-1＝還沒撞）；wipe：換邊的花窗光（1＝沒有）；flip：花窗光左右換邊
const J = { P: null, O: null, resT: 0, resR: 0, shake: 0, flash: 0, burst: null, parts: [], floats: [], cam: { zm: 1, x: 0, up: 0, tilt: 0 },
  p: 0, cp: 0, S: 0, S0: 0, sep: 0, pt: -1, endT: 0, wipe: 1, flip: false, offQ: 0, prints: [], sweep: 3, scoutY: 0, lowQ: false, ready: false, stop: 0, focus: null, rush: 0, near: 0, flow: 0, kick: null, scar: null, hold: 0, later: [], lt: 0 };
const mk = (src, dir) => ({ src, dir, col: dir > 0 ? 'blue' : foeCol(), seed: src.seed, armor: src.armor, shield: src.shield, tellK: 0, couch: 0, ph: 0, ph0: dir > 0 ? 0 : 0.07, gait: 'stand', face: 1, push: 0,
  broken: false, hitT: -1, glT: -1, missT: -1, fall: null, pose: 'sit', old: 'sit', poseT: 1 });
const MQ = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null, calm = () => !!(MQ && MQ.matches);      // 系統開了「減少動態效果」：不震動、不閃光
let W0 = 0, groundY = 640, groundV = 0, arch = 270;

// ---------- 世界與相機 ----------
// 單位 u：一匹馬（含尾巴）約 1000u。x 沿跑道（藍方在負、紅方在正）、y 向上、z 往遠處。
// 所有東西（地面、隔欄、看台、影子、蹄印、塵土、騎士）都用 proj() 同一台透視相機投影，所以不會互相滑動。
// 手機寬度只放得下 6、7 個馬身，兩人各自只有兩步的距離；要看到真正的奔跑，地面必須另外往後流：
// 地面座標 X ＝ |x| × ex − S。S 是地面從跑道中央往兩側流過的距離，ex 是遠景時的展開倍率。
// 先決定步頻（每一輪步伐花多久），再由「步幅 × 步數」反推 S，所以地面往後的量永遠等於馬跨出去的量，不會滑步。
const ZB = -240, ZR = 250, ZBACK = 3400, BW = 11200, BH = BW * A.backdrop[1] / A.backdrop[0];
// 鏡頭：預設跟著玩家跑，場地是一整片固定的世界，不對折；?cam=both＝m6.4g 的做法（兩人一直同框、地面從中央往兩側流）
const BOTH = /[?&]cam=both/.test(location.search), side = x => BOTH && x < 0 ? -1 : 1;
const SEP1 = BOTH ? 1095 : 1010, EX = 2.2, LENS = 3.2, FIT = 0.934;      // SEP1＝槍尖接觸時兩人的距離；FIT＝畫面寬度扣掉花窗邊框後可用的比例
// 撞擊的份量：四級（1 擦過、2 扎實、3 斷槍、4 落馬）。?hit=max＝更強的比較版：停格更長、鏡頭推更大、碎片更多
// hold＝畫面停住的秒數（只停畫面；規則的停格另外算，見 update），push＝鏡頭往受力方向推多少 u，zoom＝推近多少，chip＝碎木、big＝大塊木片、near＝朝鏡頭飛來的
const MAX = /[?&]hit=max/.test(location.search), SHOCK = MAX
  ? { hold: [0, 0.07, 0.17, 0.29, 0.40], push: [0, 40, 95, 150, 185], zoom: [0, 0.03, 0.08, 0.16, 0.22], shake: [0, 5, 12, 19, 25], chip: [0, 0, 14, 44, 40], big: [0, 0, 0, 14, 14], near: [0, 0, 0, 6, 7] }
  : { hold: [0, 0.05, 0.11, 0.19, 0.28], push: [0, 25, 65, 115, 160], zoom: [0, 0.02, 0.05, 0.10, 0.15], shake: [0, 2.5, 5.5, 9, 12.5], chip: [0, 0, 9, 28, 26], big: [0, 0, 0, 8, 9], near: [0, 0, 0, 3, 4] };
const RAD = Math.PI / 180, QMAX = 2 * START_X - REACH;
// 一趟衝鋒的進度 u：0＝起跑、1＝接觸，照「真正過了多久」走（見 update），規則在出槍區把時間放慢，畫面不會跟著慢。
// 速度是一條只升不降的曲線。看起來多快＝馬速 × 鏡頭比例尺，所以先決定畫面上的快慢 LOOK，再除以比例尺得到馬速
const VMAX = Horse ? Horse.VTOP * 1.06 : 8360, FEEL = Horse ? 1.5 : 1, VTOP = VMAX * 1.24, RUNT = 7.3, LOOK = u => Math.pow(u, 1.18);      // VMAX＝平常步調撞上去的速度，VTOP＝催馬催得最好時的速度，RUNT＝一趟大約幾秒。
// 馬腳下的地面照真馬的速度退（撞擊時約每秒 16 公尺），腿才來得及自然擺動；速度感靠前景草、風線、塵土和遠景，它們再乘 FEEL
// 推近的快慢：越接近越快。推近只拿走一部分的接近感，兩人在畫面上的距離仍然一路縮小（見 planCharge）
const GO = u => Math.pow(u, 1.2);      // 跟拍時的馬速（u／秒）：起步走，約 1.3 秒小跑、2.7 秒慢跑、4.5 秒奔跑；鏡頭同時推近，畫面上仍是一路越來越快
const pushOf = u => Math.pow(clamp(u, 0, 1), 2.2);
const pitchOf = u => lerp(45, 4, smooth(-0.05, 1.02, u)) * RAD;
const strideOf = v => Horse ? Horse.strideOf(v) : lerp(700, 2400, clamp(v / VMAX, 0, 1));
// 以「剩餘距離」的進度 p 預先算好：兩人畫面間距 sep、步伐相位 ph（1＝一輪步伐）、地面流量 S、只算自己移動的相位 po（回起點用）
// 三個時刻的比例尺（每 u 幾 px）：k0 起跑、k1 撞擊、kE 跑到底。kF 是有人落馬時拉到最遠。起跑時兩匹都完整入鏡，中間留六成畫面寬的空地，
// 馬在畫面上小一點，才有地方可以一路往中間靠；撞擊時槍尖剛好碰到，不會提早穿過盾牌。地面、圍欄與旗桿另外往後流。尺寸改變時整組重算。
const TAIL = 550;      // 馬鞍到尾巴最外緣
let SEP0 = 2100, k0 = 0.11, k1 = 0.23, kE = 0.09, kF = 0.08, TAB = null, PASS = null;
function plan() {
  const short = H < 480;
  k1 = portrait ? W / 1880 : Math.min(W / 1560, (H - SA.b - 116) / 1130, (H - SA.b - 54 - arch) / 930);
  k0 = portrait ? W / 5800 : Math.min(W / (short ? 6200 : 6000), k1 * 0.6); kE = k1 * 0.7; kF = Math.min(k1 * 0.42, 0.467 * W / (W / 2 / k1 + 1320));
  SEP0 = W * FIT / k0 / 1.015 - 2 * TAIL; if (short) SEP0 = Math.min(SEP0, 4000);      // 矮橫式：右下有按鈕，起跑位置收進來一點
  if (!BOTH) planChase(short);
  TAB = BOTH ? planCharge() : TAB; PASS = (BOTH ? planPass : planAfter)(J.v1 || VMAX, J.felled);
}
// 以進度 u 預先算好：馬速 v、兩人間距 sep（u）、地面展開倍率 ex、鏡頭比例尺的對數 k
// 先排「畫面上」的間距：從 D0 縮到 D1，一路縮、越近越快，最後半秒最明顯（比馬速的曲線再集中一點，槍尖才不會早到），再除以比例尺得到 sep，所以鏡頭推近不會把接近的感覺抵消掉
function planCharge() {
  const N = 600, k = [], v = [], run = [0], px = [0], D0 = SEP0 * k0, D1 = SEP1 * k1;
  for (let i = 0; i <= N; i++) { const u = i / N, q = lerp(k0, k1, pushOf(u)); k.push(Math.log(q)); v.push(VMAX * LOOK(u) * k1 / q); if (i) { run.push(run[i - 1] + (v[i] + v[i - 1]) / 2); px.push(px[i - 1] + Math.pow(u - 0.5 / N, 1.7)); } }
  return { N, k, v, sep: px.map((q, i) => lerp(D0, D1, q / px[N]) / Math.exp(k[i])), ex: run.map(q => Math.exp(Math.log(EX) * (1 - q / run[N]))) };
}
// ---------- 跟拍鏡頭 ----------
// 場地是固定的：馬跨出去多少，世界座標就前進多少，鏡頭跟著你走，所以地面、欄杆、旗、帳篷、看台永遠往同一個方向退，蹄子不會滑。
// 比例尺照 u 走過四個點：起跑 k0（遠景，兩人都看得到）→ kA（對手剛被推出右邊畫面）→ kB（對手快進來）→ k1（撞擊，馬佔畫面寬約 68%）。
// XS＝你在畫面上的位置：開場在左側 → 中段偏左、前方留空 → 撞擊時讓出一半給對手。gap＝對手進畫面後和你的距離：從右緣外一路靠過來，越近越快；最後約 1.4 秒鏡頭也推得最快，看起來是撲過來的
let CH = null;
const BACK = 0.48, foeZ = () => lerp(ZR, 1500, J.deep || 0), foeS = () => lerp(1, 0.78, J.deep || 0);      // 對手回到畫面的時刻（u）；在遠處時的深度與大小
const AWAY = 0.1, foeGo = u => lerp(AWAY, 1, smooth(0.28, 0.4, u));      // 開場時對手起步慢一點，被推出畫面後才全速
function planChase(short) {
  k1 = portrait ? W / 1440 : Math.min(W / 1500, (H - SA.b - 116) / 1130, (H - SA.b - 54 - arch) / 930);
  k0 = portrait ? W / 5900 : Math.min(W / 5400, k1 * 0.4); kE = k1 * 0.6; kF = 0.467 * W / (W / 2 / k1 + 1150);
  SEP0 = W * FIT * (short ? 0.92 : 1) / k0 / 1.015 - 2 * TAIL;
  const sx = short ? 0.45 : 0.5, half = SEP1 * k1 / W / 2, xs0 = sx - SEP0 * k0 / W / 2, xs1 = sx - half, a = ((0.52 / 0.9 + 0.22) * W / (k1 * 0.55) + 450 - SEP1) / 4.4;
  CH = { sx, xs: u => lerp(lerp(xs0, 0.28, smooth(0.08, 0.42, u)), xs1, smooth(0.70, 1.0, u)), after: t => lerp(xs1, 0.46, smooth(0.1, 2.0, t)), gap: u => { const q = Math.min(6, (1 - u) * 10); return SEP1 + a * q * (1 - 0.078 * q); } };
  // kA 越小、推近越從容；取「起跑約 2 秒內能把對手推出右邊畫面」的最小值
  let kA = k1 * 0.46; for (; kA < k1 * 0.86; kA += k1 * 0.03) { TAB = chaseTab(kA); let out = false; for (let i = 60; i < 190 && !out; i++) { const k = Math.exp(TAB.k[i]); out = CH.xs(i / TAB.N) + (SEP0 - (1 + AWAY) * TAB.run[i]) * 0.9 * k / W > 1.02 + 480 * k / W; } if (out) break; }
  TAB = chaseTab(kA);
}
function chaseTab(kA) {
  const N = 600, a = Math.log(k0), b = Math.log(kA), d = Math.log(k1), c = Math.max(lerp(b, d, 0.06), d + Math.log(0.58)), X = [0.05, 0.28, 0.72, 1.0], Y = [a, b, c, d], h = [], g = [], m = [0];
  for (let i = 0; i < 3; i++) { h.push(X[i + 1] - X[i]); g.push((Y[i + 1] - Y[i]) / h[i]); } for (const i of [1, 2]) m.push(2 * g[i - 1] * g[i] / (g[i - 1] + g[i])); m.push(g[2]);      // 單調的三次曲線：只推近、不拉回，速度沒有折角
  const at = u => { if (u <= X[0]) return a; const i = u < X[1] ? 0 : u < X[2] ? 1 : 2, t = (u - X[i]) / h[i], t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * Y[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (3 * t2 - 2 * t3) * Y[i + 1] + (t3 - t2) * h[i] * m[i + 1]; };
  const k = [], v = [], run = [0]; for (let i = 0; i <= N; i++) { const u = i / N; k.push(at(u)); v.push(VMAX * GO(u)); if (i) run.push(run[i - 1] + (v[i] + v[i - 1]) / 2 * RUNT / N); }
  return { N, k, v, run, sep: k.map(() => SEP0), ex: k.map(() => 1) };
}
// 撞擊之後（跟拍）：都是「從撞擊那一刻起走了多遠」，同一個方向、同一片場地。沒人落馬：鏡頭繼續跟著你，衝刺約 1 秒後才收。
// 有人落馬：鏡頭順著同一個方向慢慢停在落馬的人旁邊，你往前衝出畫面；最後拉遠，兩匹馬已經停在兩側。q0＝撞擊時兩匹馬離鏡頭中心多遠
function planAfter(V1, fell, q0 = [-SEP1 / 2, SEP1 / 2]) {
  const T = 3.2, N = 768, h = T / N, kO = Math.log(k1), kZ = Math.log(fell ? kF : kE), lim = 0.467 * W / kF - 600, Z = [0], S = Z.concat(Array(N).fill(0));
  const vel = t => V1 * (1 - 0.03 * smooth(0, 0.9, t)) * (1 - smooth(fell ? 1.0 : 0.95, fell ? 2.1 : T, t)), kAt = t => lerp(kO, kZ, smooth(fell ? 1.3 : 1.0, 3.1, t));
  const k = [kO], qP = [0], qO = [0], pan = [0], cue = [V1], run = [0]; let tc = 9, offP = false, offO = false;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) * h, v = vel(t), dC = fell ? V1 * (1 - smooth(0.2, 1.4, t)) : v; let dP = v, dO = v * lerp(-0.93, 0.5, smooth(0, 0.8, t));
    if (fell) { const p = q0[0] + qP[i] - pan[i], o = q0[1] - qO[i] - pan[i]; if (p >= lim) offP = true; if (o <= -lim) offO = true; if (offP) dP = dC; if (offO) dO = -dC; } else if (qO[i] > 9000) dO = 0;
    k.push(kAt(t + h / 2)); run.push(run[i] + v * h); qP.push(qP[i] + dP * h); qO.push(qO[i] + dO * h); pan.push(pan[i] + dC * h); cue.push(fell ? Math.max(dC, offP ? 0 : v * 0.6) : v);
    if (tc > 8 && q0[0] + qP[i + 1] >= q0[1] - qO[i + 1]) tc = t;
  }
  return { T, N, S, run, k, tc, vel, qP, qO, pan, back: S, cue, th: t => lerp(4.5, fell ? 38 : 11, smooth(0.95, T, t)) * RAD };
}
// 遠景退得比近景慢：FAR＝看台、城堡跟著退多少。對手進畫面後再慢一點，看得出牠是迎面過來的
const farOf = () => J.pt >= 0 ? FEEL * lerp(0.1, 0.2, smooth(0.3, 1.1, J.pt)) : FEEL * lerp(0.17, 0.1, smooth(0.45, 0.95, J.p));
const layerX = f => lerp(C.bx, C.cx, f);      // 中景的鏡頭位置：退的速度是地面的 f 倍
// 對手還有多遠（1＝起跑、0＝接觸），照畫面上的間距算：數字也是越掉越快，和看到的一致
const gapLeft = () => { if (!BOTH) return clamp(1 - J.run / J.goal, 0, 1); const D1 = SEP1 * k1; return clamp((J.sep * Math.exp(tab(TAB.k, Math.min(J.p, 1))) - D1) / (SEP0 * k0 - D1), 0, 1); };
function tab(a, p) { const x = p * TAB.N, i = clamp(Math.floor(x), 0, TAB.N - 1); return a[i] + (a[i + 1] - a[i]) * (x - i); }
// 撞擊之後也預先算好，時間從停格放開起算。v＝馬相對地面的速度，先維持衝刺約 1 秒，再慢慢收。
// 錯身前（tc）兩人在畫面上各往中間走 w，其餘 v−w 由地面往外流（S）補足；錯身後：
//   沒人落馬：鏡頭跟著你平移，地面整片往後流，流的快慢和錯身前接得起來；對手往反方向離開畫面。之後場地都是固定的，動的是鏡頭（pan）
//   有人落馬：鏡頭留在原地看落馬的人，兩匹馬加速跑出畫面兩側；鏡頭慢慢拉遠時，馬已經在兩側停下
// qP、qO＝你、對手離中線多遠（往自己前進的方向為正）；cue＝風線、拖影這些速度線索看的速度
function planPass(V1, fell) {
  const T = 3.2, N = 768, h = T / N, W1 = 0.24, half = W / 2, kO = Math.log(k1), kZ = Math.log(fell ? kF : kE);
  const vel = t => V1 * (1 - 0.04 * smooth(0, 0.9, t)) * (1 - smooth(0.9, fell ? 2.0 : T, t)), kAt = t => lerp(kO, kZ, smooth(fell ? 0.9 : 1.0, 3.0, t));
  const k = [kO], S = [0], qP = [-SEP1 / 2], qO = [-SEP1 / 2], pan = [0], back = [0], cue = [V1], run = [0]; let tc = 9, off = 0, sO = 0, out = false;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) * h, v = vel(t), K = Math.exp(kAt(t)), e = smooth(0, 0.34, t - tc), w = v * W1; let dP = w, dO = w, dS = 0, dC = 0, dB = 0;      // 全部是每秒多少 u
    if (t < tc) { dS = v - w; dB = fell ? 0 : 0.4 * v * smooth(0, 0.2, t); }
    else if (!fell) {      // off＝你在畫面中央偏右多少（px）；sO＝對手離畫面中央多遠
      const o = (w * K * Math.exp(-(t - tc) * 5) + (0.06 * W - off) * 1.1 * smooth(0.6, 1.4, t)) * h; off += o; dP = v; dC = dB = (qP[i] + v * h - off / K - pan[i]) / h;
      if (sO < 4000) { sO += lerp(w, v + dC, e) * h; dO = (sO - pan[i] - dC * h - qO[i]) / h; } else dO = 0;
    } else if (!out && qP[i] <= half / K + 600) { dP = dO = lerp(w, v, e); dS = dP - v; }
    else { out = true; dP = dO = Math.max(0, Math.min(half / Math.exp(kAt(t + h)) + 620, 0.467 * W / Math.exp(kZ) - 600) - qP[i]) / h; }
    k.push(kAt(t + h / 2)); run.push(run[i] + v * h); S.push(S[i] + dS * h); qP.push(qP[i] + dP * h); qO.push(qO[i] + dO * h); pan.push(pan[i] + dC * h); back.push(back[i] + dB * h); cue.push(fell ? v * (1 - smooth(tc, tc + 0.5, t)) : v);
    if (tc > 8 && qP[i + 1] >= 0) tc = t;
  }
  return { T, N, S, run, k, tc, vel, qP, qO, pan, back, cue, th: t => lerp(4, fell ? 40 : 12, smooth(0.9, T, t)) * RAD };
}
const passAt = (a, t) => tab2(a, clamp(t / PASS.T, 0, 1) * PASS.N);
function tab2(a, x) { const i = clamp(Math.floor(x), 0, PASS.N - 1); return a[i] + (a[i + 1] - a[i]) * (x - i); }
const C = { p: 0, th: 45 * RAD, s: 0.7, c: 0.7, zb: ZBACK, D: 1, f: 1, yc: 400, ty: 0, tz: 0, cx: 0, bx: 0, ex: EX, sx: 0 };
const PER = 15000;                      // 地面貼圖與欄柱共同的週期
const gX = x => side(x) * x * C.ex - J.S, wX = p => p.sg * (p.X + J.S) / C.ex;      // 世界 x ⇄ 地面座標
function camera() {
  const p = J.cp, up = J.cam.up, short = !portrait && H < 480; let k = tab(TAB.k, Math.min(p, 1)), far = (Math.log(k1) - k) / Math.log(k1 / k0), th = BOTH ? pitchOf(p) : lerp(45, 4.5, smooth(0.05, 0.74, p)) * RAD; C.ex = tab(TAB.ex, Math.min(J.p, 1));
  if (J.pt >= 0) { const w = Math.exp(-J.pt * 6), a = passAt(PASS.k, J.pt); far = lerp((Math.log(k1) - a) / Math.log(k1 / k0), far, w); k = lerp(a, k, w); th = lerp(PASS.th(J.pt), th, w); C.ex = 1; }      // 撞擊後改照錯身的數表，頭幾格把落差淡掉
  const k_ = Math.exp(k) * (idle() ? 0.72 : 1), K = J.kick, q = K ? K.v : 0; k += K ? K.zoom * q : 0;      // 撞擊時往受力方向猛推一下，再彈回來
  C.p = p; C.far = far = clamp(far, 0, 1); C.th = th + J.cam.tilt; C.s = Math.sin(C.th); C.c = Math.cos(C.th);
  k = Math.exp(k) / J.cam.zm * (idle() ? 0.72 : 1); C.D = lerp(LENS, 2.3, J.near) * (portrait ? W : Math.min(W, H * 1.2)) / k; C.f = k * C.D;
  C.zb = lerp(ZBACK, portrait ? 2400 : 1500, far);      // 俯角大時看台挪近一點，才不會只剩草地
  C.cx = J.cam.x + (K ? K.dir * K.push * q : 0) + (J.pt >= 0 ? passAt(PASS.pan, J.pt) : 0); C.bx = J.cam.x + (J.pt >= 0 ? passAt(PASS.back, J.pt) : 0); C.ty = lerp(330, 0, far); C.tz = lerp(ZB, 0, far);
  if (!BOTH) { C.cx = (J.pt >= 0 && J.felled ? J.cam0 + passAt(PASS.pan, J.pt) : J.x + (CH.sx - (J.pt >= 0 ? CH.after(J.pt) : CH.xs(J.p))) * W / k_) + J.cam.x + (K ? K.dir * K.push * q : 0); C.bx = 0.2 * (C.cx - J.run) + J.far; }      // 推近時鏡頭往你那邊移，遠景只跟一點點，才不會往反方向滑
  C.yc = lerp(groundY - (portrait ? H * 0.05 : 0) - 330 * k * C.c, groundY - H * (portrait ? 0.055 : short ? 0.08 : 0.2), far) - up + J.shake * 0.7 * Math.sin(G.rt * 93); C.sx = W * (short ? 0.45 : 0.5) + J.shake * Math.sin(G.rt * 71);
}
function proj(x, y, z) { const dy = y - C.ty, dz = z - C.tz, k = C.f / (C.D + dz * C.c - dy * C.s); return { x: C.sx + (x - C.cx) * k, y: C.yc - (dz * C.s + dy * C.c) * k, k }; }

// ---------- 素材與預先畫好的效果 ----------
const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
function makeFx() {
  // 柔塵
  let c = FX.puff = cvs(96, 96), x = c.getContext('2d'), g = x.createRadialGradient(48, 48, 2, 48, 48, 47);
  g.addColorStop(0, 'rgba(226,178,104,.5)'); g.addColorStop(0.55, 'rgba(196,140,70,.21)'); g.addColorStop(1, 'rgba(170,110,50,0)'); x.fillStyle = g; x.fillRect(0, 0, 96, 96);
  // 前景草叢、被蹄子刨起來的土塊
  FX.tuft = [0, 1].map(v => { const c = cvs(220, 130), x = c.getContext('2d'); x.lineJoin = 'round'; for (const pass of [0, 1]) for (let i = 0; i < 11; i++) { const b = 26 + i * 16 + (i * 7 + v * 5) % 9, h = 50 + (i * 37 + v * 23) % 62, l = -14 - (i * 13 + v * 9) % 34; x.beginPath(); x.moveTo(b - 9, 130); x.quadraticCurveTo(b - 4 + l * 0.2, 130 - h * 0.6, b + l, 130 - h); x.quadraticCurveTo(b + 8 + l * 0.3, 130 - h * 0.5, b + 10, 130); x.closePath(); if (!pass) { x.lineWidth = 9; x.strokeStyle = '#0f1208'; x.stroke(); } else { x.fillStyle = ['#4d6a2b', '#6f8a35', '#3c5626', '#8a8f3c'][(i + v) % 4]; x.fill(); } } return c; });
  FX.clod = [0, 1, 2].map(v => { const c = cvs(64, 64), x = c.getContext('2d'); x.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283, r = 17 + (k * 11 + v * 7) % 11; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r * 0.8); } x.closePath(); x.fillStyle = ['#6b4520', '#835a2c', '#53381b'][v]; x.fill(); x.lineWidth = 6; x.strokeStyle = '#150d06'; x.stroke(); return c; });
  // 琥珀與彩色玻璃碎片：半透明玻璃＋黑鉛邊
  FX.shard = ['#f0b23c', '#d98a24', '#ffd980', '#3f7fd8', '#d33a36', '#f7ecd0'].map((col, i) => {
    const c = cvs(64, 64), x = c.getContext('2d'), n = 3 + i % 3; x.beginPath();
    for (let k = 0; k < n; k++) { const a = k / n * 6.283 + (i * 7 % 5) * 0.13, r = 18 + (k * 13 + i * 7) % 12; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
    x.closePath(); x.globalAlpha = 0.72; x.fillStyle = col; x.fill(); x.globalAlpha = 0.5; x.fillStyle = '#fff'; x.save(); x.clip(); x.fillRect(20, 10, 9, 50); x.restore();
    x.globalAlpha = 0.9; x.lineWidth = 3.5; x.lineJoin = 'round'; x.strokeStyle = '#120d0a'; x.stroke(); return c;
  });
  // 命中：放射狀玻璃裂光
  c = FX.burst = cvs(512, 512); x = c.getContext('2d'); x.translate(256, 256);
  const cols = ['255,244,205', '255,205,110', '255,250,235', '150,195,255', '255,150,110'];
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * 6.283, w = 0.07 + (i * 37 % 10) / 110, r = 130 + (i * 53 % 100) * 1.2, r0 = 18 + i * 29 % 30;
    const g = x.createRadialGradient(0, 0, 10, 0, 0, r); g.addColorStop(0, `rgba(${cols[i % 5]},.95)`); g.addColorStop(0.6, `rgba(${cols[i % 5]},.6)`); g.addColorStop(1, `rgba(${cols[i % 5]},.12)`);
    x.beginPath(); x.moveTo(Math.cos(a - w) * r0, Math.sin(a - w) * r0); x.lineTo(Math.cos(a) * r, Math.sin(a) * r); x.lineTo(Math.cos(a + w) * r0, Math.sin(a + w) * r0); x.closePath(); x.fillStyle = g; x.fill(); x.lineWidth = 2.5; x.strokeStyle = 'rgba(20,14,10,.55)'; x.stroke();
  }
  g = x.createRadialGradient(0, 0, 0, 0, 0, 110); g.addColorStop(0, 'rgba(255,255,245,1)'); g.addColorStop(0.35, 'rgba(255,240,190,.75)'); g.addColorStop(1, 'rgba(255,210,120,0)'); x.fillStyle = g; x.fillRect(-110, -110, 220, 220);
  c = FX.focus = cvs(256, 256); x = c.getContext('2d'); g = x.createRadialGradient(128, 128, 14, 128, 128, 84); g.addColorStop(0, 'rgba(8,6,16,0)'); g.addColorStop(0.35, 'rgba(8,6,16,.25)'); g.addColorStop(1, 'rgba(8,6,16,.86)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  // 掃過的光、背後透光、影子
  c = FX.sweep = cvs(256, 8); x = c.getContext('2d'); g = x.createLinearGradient(0, 0, 256, 0);
  for (const [p, a] of [[0, 0], [0.3, 0.10], [0.42, 0.30], [0.5, 0.42], [0.55, 0.16], [0.72, 0.20], [1, 0]]) g.addColorStop(p, `rgba(255,236,180,${a})`); x.fillStyle = g; x.fillRect(0, 0, 256, 8);
  c = FX.glow = cvs(256, 256); x = c.getContext('2d'); g = x.createRadialGradient(128, 128, 4, 128, 128, 128); g.addColorStop(0, 'rgba(255,214,130,.55)'); g.addColorStop(0.5, 'rgba(255,180,90,.2)'); g.addColorStop(1, 'rgba(255,160,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  c = FX.shadow = cvs(256, 48); x = c.getContext('2d'); x.scale(1, 48 / 256); g = x.createRadialGradient(128, 128, 10, 128, 128, 126); g.addColorStop(0, 'rgba(20,10,4,.72)'); g.addColorStop(0.6, 'rgba(20,10,4,.42)'); g.addColorStop(1, 'rgba(20,10,4,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  // 隔欄中央立柱：遮住左右兩段木欄的接縫，掛雙方紋章色
  makePost('red');
}
function makePost(col) {
  if (FX.postCol === col) return; FX.postCol = col; const c = FX.post = cvs(112, 330), x = c.getContext('2d'), r = A['gear-blue'].rail;
  const px = 330 * DD * 0.62, pw = 92 * DD * 0.62; x.drawImage(IMG['gear-blue'], r[0] + px, r[1], pw, r[3], 6, 22, 100, 308);
  x.lineJoin = 'round'; const sh = () => { x.beginPath(); x.moveTo(14, 30); x.lineTo(98, 30); x.lineTo(98, 86); x.quadraticCurveTo(94, 128, 56, 150); x.quadraticCurveTo(18, 128, 14, 86); x.closePath(); };
  if (Icons.has('shield-blue')) { Icons.draw(x, 'shield-blue', 33, 92, 66); Icons.draw(x, col === 'white' ? 'shield-white' : 'shield-red', 79, 92, 66); return; }      // 兩面紋章盾：你的與對手的
  sh(); x.save(); x.clip(); x.fillStyle = '#2459ab'; x.fillRect(0, 0, 56, 330); x.fillStyle = col === 'white' ? '#e6dcc2' : '#ab2b2a'; x.fillRect(56, 0, 56, 330); x.fillStyle = 'rgba(255,240,200,.22)'; x.fillRect(20, 30, 14, 100); x.fillRect(64, 30, 10, 100); x.fillStyle = '#e8b84a'; x.fillRect(14, 62, 84, 17); x.restore();
  x.strokeStyle = '#0d0a09'; x.lineWidth = 7; sh(); x.stroke(); x.lineWidth = 5; x.beginPath(); x.moveTo(56, 30); x.lineTo(56, 150); x.moveTo(14, 62); x.lineTo(98, 62); x.moveTo(14, 79); x.lineTo(98, 79); x.stroke();
}
function makeWipe() {      // 斜紋彩色玻璃光帶：中間不透明，左右兩邊淡出
  const w = 870, h = 640, c = FX.wipe = cvs(w, h), x = c.getContext('2d'), col = ['#1f56a6', '#e8b84a', '#8a5a12', '#a02a28', '#f3dc9a', '#2f6d8c', '#d98a24', '#173f86'];
  for (let i = -5, n = 0; i < 24; i++) for (let j = 0; j < 5; j++, n++) {
    const y0 = j * 128 + ((i * 37 + 200) % 40) - 20, y1 = y0 + 132, X = y => i * 46 + 150 - y * 0.28; x.beginPath(); x.moveTo(X(y0), y0); x.lineTo(X(y0) + 46, y0 + 8); x.lineTo(X(y1) + 46, y1 + 8); x.lineTo(X(y1), y1); x.closePath();
    const q = (i * 3 + j * 5 + 40) % 8; x.fillStyle = col[q]; x.fill(); if (Icons.IMG['glass-blue']) { x.save(); x.clip(); x.globalAlpha = [1, .55, 1, 1, .4, 1, .55, 1][q]; x.fillStyle = Icons.glass(x, ['blue', 'gold', 'gold', 'red', 'ivory', 'green', 'gold', 'violet'][q], 0.9, i * 97, j * 61); x.fill(); x.restore(); } x.lineWidth = 5; x.strokeStyle = '#120d0a'; x.stroke();
  }
  let g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0.2, 'rgba(255,240,200,0)'); g.addColorStop(0.5, 'rgba(255,240,200,.5)'); g.addColorStop(0.8, 'rgba(255,240,200,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.globalCompositeOperation = 'destination-in'; g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.24, '#000'); g.addColorStop(0.76, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
}
function makeSky() {      // 夜空玻璃：深藍到地平線的暖金，鉛條分片加星星（圖沒載到時的備用畫法）
  const c = FX.sky = cvs(512, 512), x = c.getContext('2d'); if (Icons.IMG.sky) { x.drawImage(Icons.IMG.sky, 0, 0, 512, 512); return; } const g = x.createLinearGradient(0, 0, 0, 512);
  for (const [p, q] of [[0, '#0b1746'], [0.35, '#173f7d'], [0.62, '#2f6d8c'], [0.82, '#7d9a86'], [1, '#e2b56a']]) g.addColorStop(p, q); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  const Y = [0, 95, 190, 270, 340, 400, 450, 512]; let sd = 7; const rn = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 7; i++) { let u = -40; while (u < 512) { const w = 70 + rn() * 130; x.fillStyle = ['rgba(120,190,255,.13)', 'rgba(10,10,50,.22)', 'rgba(255,220,150,.10)', 'rgba(60,140,190,.12)'][rn() * 4 | 0]; x.fillRect(u, Y[i], w, Y[i + 1] - Y[i]); x.strokeStyle = '#0d0c12'; x.lineWidth = 3.4; x.beginPath(); x.moveTo(u + w, Y[i]); x.quadraticCurveTo(u + w + 14 - rn() * 28, (Y[i] + Y[i + 1]) / 2, u + w + 10 - rn() * 20, Y[i + 1]); x.stroke(); u += w; } }
  for (let i = 1; i < 7; i++) { x.beginPath(); x.moveTo(0, Y[i]); x.bezierCurveTo(150, Y[i] - 16, 330, Y[i] + 18, 512, Y[i]); x.stroke(); }
  x.fillStyle = '#fff6d8'; for (let i = 0; i < 26; i++) { const a = rn() * 512, b = rn() * 270, r = 1 + rn() * 1.8; x.globalAlpha = 0.5 + rn() * 0.5; x.fillRect(a - r / 2, b - r * 2, r, r * 4); x.fillRect(a - r * 2, b - r / 2, r * 4, r); } x.globalAlpha = 1;
}

// ---------- 還沒有專屬圖的狀態：用現有的圖組合 ----------
// 無盾：拿前傾圖，挖掉盾與持盾的手，補上另一隻往前扶槍的手。
// 盾收在背後：順著上身前傾的角度斜背，側看只剩窄窄一片，大半被身體擋住，胸前有背帶。?stow=off＝背後不畫東西（比較用）
const STOW = !/[?&]stow=off/.test(location.search);
const NONE = {}, SHIELD_CUT = [250, 186, 300, 172, 349, 147, 363, 151, 377, 196, 387, 245, 385, 292, 373, 342, 360, 378, 346, 378, 300, 344, 270, 296, 254, 240];
const ERASE = [247, 176, 245, 206, 243, 232, 236, 252, 228, 272, 216, 298, 213, 306, 250, 330, 300, 382, 392, 382, 392, 130, 300, 140, 264, 164];
const FOREARM = [6, 262, 14, 244, 40, 236, 62, 258, 96, 266, 146, 268, 164, 284, 163, 303, 146, 314, 92, 307, 30, 303, 8, 284];
const STRAP = [250, 176, 218, 200, 158, 232];
const path = (x, p) => { x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.closePath(); };
function makeNone(col) {
  const im = IMG['rider-' + col], L = A['rider-' + col].lean, S = A['rider-' + col].sit, R = A0['rider-' + (col.startsWith('me-') ? 'blue' : col)], o = [L, S].map((q, i) => [4, 5].map(j => (q[j] - R[i ? 'sit' : 'lean'][j]) * A.scale)), w = L[2], h = L[3], c = cvs(w, h), x = c.getContext('2d'); x.translate(-o[0][0], -o[0][1]);      // o：換裝圖的格子比原本大一點，切線的座標要跟著移
  x.drawImage(im, L[0], L[1], w, h, ...o[0], w, h); x.globalCompositeOperation = 'destination-out'; path(x, ERASE); x.fill();
  x.globalCompositeOperation = 'source-atop'; x.lineJoin = x.lineCap = 'round'; const line = (p, w, c) => { x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.lineWidth = w; x.strokeStyle = c; x.stroke(); };
  line(ERASE.slice(0, 16), 11, '#0d0a09');      // 挖掉盾之後，胸口補回黑邊
  if (STOW) { x.lineCap = 'butt'; line(STRAP, 18, '#0d0a09'); line(STRAP, 9, '#6b3d1e'); line(STRAP, 2.5, '#a8703c'); }
  x.globalCompositeOperation = 'destination-over';      // 以下都墊在身體後面
  x.save(); x.translate(272, 268); x.rotate(0.12); x.scale(0.86, 0.86); x.translate(-150, -293); x.save(); path(x, FOREARM); x.clip(); x.drawImage(im, S[0], S[1], S[2], S[3], ...o[1], S[2], S[3]); x.restore(); line([...FOREARM, 6, 262], 8, '#0d0a09'); x.restore();      // 手往下，扶著馬韁
  if (STOW) { x.save(); x.translate(74, 214); x.rotate(0.44); x.scale(-0.46, 0.96); x.translate(-318, -262); path(x, SHIELD_CUT); x.clip(); x.drawImage(im, L[0], L[1], w, h, ...o[0], w, h); x.restore(); }
  NONE[col] = c; A['rider-' + col].none = [0, 0, w, h, L[4], L[5], L[6], L[7]];
}
const riderKey = (r, name) => (name === 'none' ? 'none-' : 'rider-') + art(r), riderImg = (r, name) => name === 'none' ? NONE[art(r)] : IMG['rider-' + art(r)], riderCell = (r, name) => A['rider-' + art(r)][name];
// 盔甲輕重：肩上的徽記（輕甲＝皮革羽毛、重甲＝鋼鐵星芒加金邊），重甲頭盔再多一道金冠。中甲就是原圖
const SHO = { sit: [92, 186], lean: [138, 168], none: [138, 168], high: [104, 152], hit: [96, 150], win: [124, 170] }, HEL = { sit: [158, 62, 0], lean: [250, 76, 0.1], none: [250, 76, 0.1], high: [145, 60, 0], hit: [152, 52, -0.06], win: [181, 76, 0] };
function armorMark(x, col, name, armor) {      // 只給對手，和退回舊圖的玩家
  if (armor === 'medium') return;
  const m = A0['rider-' + (col.startsWith('me-') ? 'blue' : col)][name === 'none' ? 'lean' : name], q = m[6] / m[2] / DD, [a, b] = SHO[name], h = PLAIN['rider-' + col] ? HEL[name] : hat(name, m, q), hv = armor === 'heavy';
  x.save(); x.translate(m[4] / DD, m[5] / DD); x.scale(q, q); x.lineJoin = 'round'; x.strokeStyle = '#0d0a09';
  if (Icons.has('mark-heavy')) { Icons.draw(x, hv ? 'mark-heavy' : 'mark-light', a, b, hv ? 68 : 82, hv ? 0 : -0.25); if (hv && !Icons.draw(x, 'crown', h[0], h[1], h[3] || 80, h[2])) Icons.draw(x, 'mark-heavy', h[0] - 24, h[1] - 2, 40, h[2]); x.restore(); return; }
  x.save(); x.translate(a, b); x.lineWidth = 6; x.fillStyle = hv ? '#e8b84a' : '#7b4a22'; x.beginPath(); x.arc(0, 0, hv ? 30 : 26, 0, 7); x.stroke(); x.fill();
  if (hv) { x.fillStyle = '#c9d4df'; x.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 11 : 24, t = i * Math.PI / 8; x.lineTo(Math.cos(t) * r, Math.sin(t) * r); } x.closePath(); x.lineWidth = 3; x.fill(); x.stroke(); x.fillStyle = '#ab2b2a'; x.beginPath(); x.arc(0, 0, 7, 0, 7); x.fill(); x.stroke(); }
  else { x.fillStyle = '#c98a45'; x.beginPath(); x.arc(0, 0, 19, 0, 7); x.fill(); x.fillStyle = '#f3e6c6'; x.lineWidth = 3; x.beginPath(); x.moveTo(-9, 15); x.quadraticCurveTo(-15, -8, 8, -17); x.quadraticCurveTo(13, 4, -9, 15); x.fill(); x.stroke(); x.beginPath(); x.moveTo(-9, 15); x.lineTo(6, -12); x.stroke(); }
  x.restore();
  if (hv) { x.translate(h[0], h[1]); x.rotate(h[2]); x.lineWidth = 4; x.fillStyle = '#e8b84a'; x.beginPath(); x.moveTo(-40, 26); x.lineTo(-38, 4); x.lineTo(-22, 12); x.lineTo(-8, -8); x.lineTo(8, 10); x.lineTo(26, 0); x.lineTo(30, 24); x.quadraticCurveTo(-4, 8, -40, 26); x.closePath(); x.fill(); x.stroke(); }
  x.restore();
}
// 新圖的頭縮小了：盔上的冠跟著往脖子靠
function hat(name, m, q) { const [x, y, r] = HEL[name], n = Skin.F.neck[name === 'none' ? 'lean' : name], z = Skin.F.small, f = (v, i) => (n[i] - m[4 + i] / DD) / q * (1 - z) + v * z; return [f(x, 0), f(y, 1), r, 60]; }
// 選單用的半身像（盔甲卡、賽程卡）：畫在頁面自己的小畫布上
function portraitOn(c, col, armor, pose = 'sit') {
  if (!IMG['rider-' + col]) { fetch1('rider-' + col).then(() => { if (c.isConnected) portraitOn(c, col, armor, pose); }, () => { /* 沒有圖就只看文字 */ }); return; }
  const w = c.clientWidth || 80, h = c.clientHeight || 100, d = Math.min(3, window.devicePixelRatio || 1); c.width = w * d; c.height = h * d;
  const x = c.getContext('2d'), m = A['rider-' + col][pose], [a, b] = SHO[pose], k = Math.max(w / 250, h / 330), q = m[6] / m[2] / DD; x.scale(d, d);
  Icons.sky(x, 0, 0, w, h);
  x.translate(w / 2, h * 0.52); x.scale(k, k); x.translate(-a - 50, -b + 0); x.drawImage(IMG['rider-' + col], m[0], m[1], m[2], m[3], 0, 0, m[2], m[3]); x.scale(1 / q, 1 / q); x.translate(-m[4] / DD, -m[5] / DD); armorMark(x, col, pose, armor);
}
// 對手近景：遠景時人太小，另開一扇尖拱小窗看他的盾位、前傾後仰與槍尖
// 頭盔固定在小窗同一個位置，盾在下方；槍在小窗裡縮短，槍尖略伸出窗框外，不管哪個盾位都看得到頭盔、盾與槍尖
function drawScout(O) {
  let a = BOTH ? 1 - smooth(0.80, 0.87, J.p) : (J.in ? smooth(0, 0.35, G.rt - J.inAt) : 0) * (1 - smooth(0.76, 0.82, J.p)); if (a <= 0.01) return;
  const h = clamp(H * (portrait ? 0.185 : 0.19), 116, 190), w = h * 0.96, x = portrait ? W - w - 17 : !BOTH && H < 480 ? W * 0.55 - w / 2 : H < 480 || !BOTH ? W - w - 14 - SA.r : 14 + SA.l, y = J.scoutY = portrait ? Math.max(J.scoutY, UI.topB() + 10, arch + 4) : H < 480 || !BOTH ? SA.t + 98 : H - h - 62 - SA.b, k = h / 660;
  if (portrait && BOTH) { a *= smooth(0, 16, O.sy - 930 * O.ky - 30 - y - h); if (a <= 0.01) return; }      // 小螢幕剛起跑時對手還在上面：等他讓開才開窗
  const keep = {}; for (const q of ['sx', 'sy', 'k', 'ky', 'fx', 'hand', 'pitch', 'ang', 'dy', 'slide']) keep[q] = O[q];
  ctx.save(); ctx.globalAlpha = a; const shape = () => { ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + h * 0.30); ctx.quadraticCurveTo(x + w * 0.10, y + h * 0.07, x + w / 2, y); ctx.quadraticCurveTo(x + w * 0.90, y + h * 0.07, x + w, y + h * 0.30); ctx.lineTo(x + w, y + h); ctx.closePath(); };
  shape(); ctx.save(); ctx.clip(); Icons.sky(ctx, x, y, w, h);
  O.k = O.ky = k; O.fx = -1; O.pitch = 0; O.dy = 0; O.slide = 0; const own = jb(O); if (!own) O.hand = loc(O, 'hand'); const e = loc(O, 'head'); O.sx = x + w * 0.62 + k * (e[0] - SX); O.sy = y + h * 0.33 - k * (e[1] - GY); if (!own) O.ang = lerp(-0.80, -0.02, smooth(0, 1, O.couch));
  drawFigure(O); ctx.restore(); ctx.globalAlpha = a;
  shape(); ctx.lineJoin = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = '#0b0a0c'; ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = '#c9a24e'; ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.rect(x - 60, y - 60, w + 60, h + 60); ctx.clip(); drawLance(O, 0.56); ctx.restore(); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(11,10,12,.82)'; ctx.fillRect(x + 4, y + h - 25, w - 8, 21); ctx.fillStyle = '#ffe9b0'; ctx.font = `700 13px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(`對手近景・${Math.max(0, Math.round(QMAX * gapLeft()))} 公尺`, x + w / 2, y + h - 10, w - 10);
  ctx.restore(); Object.assign(O, keep);
}

// ---------- 地面、背景、天空：WebGL 一次畫完；不支援時逐列貼圖（同一套投影公式） ----------
const TW = 7500, ZS = 2.6;                       // 地面貼圖一塊的寬（u，鏡像重複）
const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FS = `precision highp float;uniform vec4 A;uniform vec4 B;uniform vec4 E;uniform vec4 K;uniform float m,bl,bx,sh;uniform sampler2D tg,tb,ts;
vec3 T3(vec2 u,float d){if(bl<1.)return texture2D(tg,u).rgb;return texture2D(tg,u).rgb*.4+texture2D(tg,u+vec2(d,0.)).rgb*.35+texture2D(tg,u+vec2(d*2.,0.)).rgb*.25;}      // 跑得快時地面沿著流動方向糊開
float tri(float t){return 1.-abs(mod(t,2.)-1.);}
void main(){
 float x=gl_FragCoord.x/E.x,y=E.y-gl_FragCoord.y/E.x;            // 螢幕座標（CSS px）
 float D=A.x,f=A.y,s=A.z,c=A.w,ty=B.x,tz=B.y,cx=B.z,yc=B.w;
 float n=(yc-y)/f,den=max(s-n*c,1e-4),dz=(n*(D+ty*s)+ty*c)/den,z=dz+tz,dep=D+dz*c+ty*s;
 float wx=cx+(x-K.x)*dep/f;
 float X=sh<0.?abs(wx)*E.z-E.w:wx-(sh-1e4)*smoothstep(500.,2400.,z),sd=sh<0.?smoothstep(-260.,260.,wx):1.,zz=sh<0.?z:z+95.*sin(X*.0013+1.)+60.*sin(X*.0031);       // 地面從中線往兩側流；左右取貼圖不同段，中間慢慢混過去
 float v=565.-z/${ZS};
 float gy=clamp((v-12.)/1080.,.002,.998),Y=X+zz*.7,qy=.24*tri(zz/690.+.3),k0=1./${TW}.;
 float bd=bl*k0*.5;
 vec3 g=mix(T3(vec2(X*k0+.21,gy),bd),T3(vec2(X*k0+(sh<0.?.55:.5),gy),bd),sd);
 vec3 q=mix(T3(vec2(Y*k0+.37,qy),bd),T3(vec2(Y*k0+(sh<0.?.71:.65),qy),bd),sd);
 q*=.93+.13*sin(X*.0011+z*.0021)*sin(z*.0013-X*.0007);
 vec3 u=texture2D(tg,vec2((sh<0.?wx:X)/6000.+z*.0001+.4,qy)).rgb;q=mix(q,u,smoothstep(700.,2600.,z));      // 遠處草地跟背景一起不動
 g=mix(g,q,1.-smoothstep(40.,130.,v)+smoothstep(880.,1000.,v));
 g*=mix(vec3(1.),vec3(.62,.74,.80),smoothstep(900.,4700.,z)*.55);
 float kb=K.y,h=(K.z-y)/(kb*c*${BH.toFixed(1)});
 vec4 b=texture2D(tb,vec2((x-K.x+bx*kb)/(kb*${BW}.)*m+.5,1.-h));
 vec3 sky=texture2D(ts,vec2((x-K.x)/K.w*.8+.5,clamp(1.-(K.z-y)/(K.w*1.15),0.01,.99))).rgb;
 float w=step(K.z,y),t=step(h,1.)*(1.-w);
 vec3 o=mix(sky*(1.-b.a*t)+b.rgb*t,g,w);
 gl_FragColor=vec4(o,1.);}`;
let gl = null, U = {}, gdpr = 1, rowTile = null;
function initGL() {
  if (new URLSearchParams(location.search).get('gl') === '0') return;
  try {
    gl = gc.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!gl) return;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link'); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    [['tg', IMG.ground], ['tb', IMG.backdrop], ['ts', FX.sky]].forEach(([n, im], i) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); gl.uniform1i(gl.getUniformLocation(pr, n), i);
    });
    for (const n of ['A', 'B', 'E', 'K', 'm', 'bl', 'bx', 'sh']) U[n] = gl.getUniformLocation(pr, n);
  } catch (e) { gl = null; }
  gc.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; });
}
function drawWorld() {
  const b = proj(0, 0, C.zb);
  if (gl) {
    gl.viewport(0, 0, gc.width, gc.height);
    gl.uniform4f(U.A, C.D, C.f, C.s, C.c); gl.uniform4f(U.B, C.ty, C.tz, C.cx, C.yc); gl.uniform4f(U.E, gdpr, H, C.ex, J.S % PER); gl.uniform4f(U.K, C.sx, b.k, b.y, W); gl.uniform1f(U.m, J.flip ? -1 : 1); gl.uniform1f(U.bl, 105 * J.rush); gl.uniform1f(U.bx, C.bx); gl.uniform1f(U.sh, BOTH ? -1 : C.cx - C.bx + 1e4); gl.drawArrays(gl.TRIANGLES, 0, 3); return;
  }
  // 退路：每 3px 一列。列內深度相同，所以只要水平縮放
  if (!rowTile) { rowTile = cvs(2048, 512); const x = rowTile.getContext('2d'); x.drawImage(IMG.ground, 0, 0, 1024, 512); x.translate(2048, 0); x.scale(-1, 1); x.drawImage(IMG.ground, 0, 0, 1024, 512); }
  ctx.fillStyle = '#0b1746'; ctx.fillRect(0, 0, W, H); ctx.drawImage(FX.sky, 0, b.y - W * 1.15, W, W * 1.15);
  const bw = BW * b.k, bh = BH * b.k * C.c, x0 = C.sx - C.bx * b.k % (2 * bw) - bw / 2; ctx.save(); ctx.translate(x0 + bw / 2, 0); ctx.scale(J.flip ? -1 : 1, 1); for (let i = -4; i <= 4; i++) { ctx.save(); ctx.translate(i * bw, 0); ctx.scale(i % 2 ? -1 : 1, 1); ctx.drawImage(IMG.backdrop, -bw / 2, b.y - bh, bw + 1, bh); ctx.restore(); } ctx.restore();
  const tri = t => 1 - Math.abs(((t % 2) + 2) % 2 - 1);
  const cx0 = clamp(C.sx - C.cx * proj(0, 0, 0).k, 0, W);
  for (const sg of BOTH ? [-1, 1] : [1]) {
    ctx.save(); if (BOTH) { ctx.beginPath(); ctx.rect(sg < 0 ? 0 : cx0, 0, sg < 0 ? cx0 : W, H); ctx.clip(); ctx.translate(cx0, 0); ctx.scale(sg, 1); }
    for (let y = b.y; y < H; y += 3) {
      const n = (C.yc - y - 1.5) / C.f, dz = (n * (C.D + C.ty * C.s) + C.ty * C.c) / Math.max(C.s - n * C.c, 1e-4), z = dz + C.tz, k = C.f / (C.D + dz * C.c + C.ty * C.s), far = z > 1500, e = far ? 1.25 : C.ex;
      let v = 565 - z / ZS, o = 0.21; if (v < 90 || v > 940) { v = 12 + 259 * tri(z / 690 + 0.3); o = 0.37 + z * 0.7 / TW; }
      const w = 2 * TW / (BOTH ? e : 1) * k; let X = BOTH ? ((far ? 0 : J.S % PER) - o * TW) / e * k : C.sx - (C.cx - (C.cx - C.bx) * smooth(500, 2400, z) + o * TW) * k; X = ((X % w) + w) % w - w;
      for (; X < W * (BOTH ? 0.6 : 1); X += w) ctx.drawImage(rowTile, 0, clamp((v - 12) / 1080 * 512, 0, 510), 2048, 2, X, y, w + 1, 3.6);
    }
    ctx.restore();
  }
}

// ---------- 人馬：圖的座標用 2212 寬預覽圖單位（1 單位＝1u），原點是馬鞍正下方的地面 ----------
const SX = 560, GY = 785, SEAT = [520, 306], RK = 1.007, LK = 0.545, HEADX = 630;
const POSE = {                        // hip＝髖部、hand＝拳心、head／shield＝瞄準點、fist＝拳頭貼片
  sit:  { hip: [503, 552], hand: [512, 411], head: [560, 178], shield: [640, 352], fist: 'handSit' },
  lean: { hip: [1548, 556], hand: [1553, 411], head: [1682, 246], shield: [1772, 372], fist: 'handLean' },
  high: { hip: [1548, 552], hand: [1553, 406], head: [1622, 196], shield: [1740, 318], fist: 'handHigh' },
  hit:  { hip: [503, 552], hand: [461, 403], head: [436, 180], shield: [660, 290], fist: 'handHit' },
  none: { hip: [1548, 556], hand: [1553, 411], head: [1682, 246], shield: [1612, 372], fist: 'handLean' },      // 盾掛背後：由前傾圖合成（makeNone）
  win:  { hip: [1613, 1378], hand: [1426, 900] },
  fall: { hip: [1610, 1370] }, lie: { hip: [560, 1482] },
};
for (const k of ['sit', 'lean', 'hit', 'high', 'none']) POSE[k].head = POSE[k].head.map((v, i) => lerp(Skin.F.neck[k === 'none' ? 'lean' : k][i], v, Skin.F.small));      // 頭縮小了，瞄準點跟著往脖子靠
const RUNLIFT = [16, 0, 0, 9, 0, 0];                                // 騰空格離地（u）
// 側面騎姿（m6.4d 輕甲，m6.4m 中甲、重甲與兩個對手）：不換整張圖，同一套零件依骨架轉動，每件只平移和旋轉，長度永遠一樣。關節位置大家共用，所以裝備可以混搭
// 腿、馬鐙、衣擺固定在馬上；上身繞腰轉；槍穿過腋下，手離腋下固定一段距離，手肘由上臂、前臂的長度算出來
const JB = window.JOUSTER, JJ = JB && JB.joint, BODY = new Set(['torso', 'upper', 'fore', 'pad', 'fist', 'half', 'open', 'farU', 'shield', 'shieldB', 'rein', 'strap']), CELLS = { jouster: JB && JB.cell, ...Object.fromEntries(Object.entries(JB && JB.kit || {}).map(([k, v]) => ['jouster-' + k, v])) }, NEED = {};
const need = (c, mine) => NEED[c] || (NEED[c] = kits(mine ? c.slice(3) : c, mine)), jb = r => { const mine = r.dir > 0, c = mine ? OWN.rider : r.col; return !!(JB && c && need(c, mine).every(k => IMG[k] && CELLS[k])); }, jbFall = r => jb(r) && r.dir > 0 && OWN.rider === 'me-lll' && !!(JB.cell.fall && JB.cell.lie);
const kitOf = (r, n) => r.dir < 0 ? 'jouster-' + r.col : HEAVIER[n === 'seat' ? OWN.rider[5] : BODY.has(n) ? OWN.rider[4] : 'l'] || 'jouster', cellOf = (r, n) => CELLS[kitOf(r, n)][n];      // 這個人身上的這一件：哪張圖、哪一格
const SHIELD = (v => ['front', 'plain'].includes(v) ? v : 'back')(new URLSearchParams(location.search).get('shield'));      // 玩家的盾（m6.4n 選定盾背）：預設 back＝盾背有木紋、藍包邊、銅釘，紋章看馬衣；?shield=front＝盾轉到前胸，露出藍底金紋的正面；?shield=plain＝以前的素木板
const CREST = { low: [768, 138, 0.02], high: [772, 104, -0.10], hit: [766, 124, -0.14] };      // 正面的盾：[盾心 x, y, 角度]，跟著上身轉；左手藏在盾後面握著
const REST = new URLSearchParams(location.search).get('rest') !== 'arm';      // 放槍前：槍立在大腿上，再放下夾住（預設）；?rest=arm＝一直夾在腋下，只抬高 13 度
const UPR = { ang: -1.20, hand: [762, 116], lean: -0.17 }, GRIP = 372, HOLD = 150, BIT = [929, 304], TIP = (2055 - (JB ? JB.cut : 0) - GRIP) * LK;      // GRIP＝槍圖上握住的位置；HOLD＝腋下到手（u）；BIT＝馬銜
const FARM = { low: [1.30, 0.22], high: [0.25, -0.06], hit: [-0.10, -0.50], foeHit: [0.50, -0.02], none: [0.62, -0.18] };      // 遠側手臂：[上臂角度, 前臂連盾轉多少]
const spin = (p, c, a) => { const x = p[0] - c[0], y = p[1] - c[1], k = Math.cos(a), s = Math.sin(a); return [c[0] + x * k - y * s, c[1] + x * s + y * k]; }, onTorso = (r, p) => spin(p, JJ.waist, r.rot);
function puppet(r, rdt) {      // 每格一次：把姿勢變成各關節的角度
  const v = r.v || (r.v = {}), k = v.f ? 1 - Math.exp(-rdt * 11) : 1, hit = r.hitT >= 0 && r.hitT < 0.95, t = FARM[r.shield === 'none' ? 'none' : hit ? r.dir < 0 ? 'foeHit' : 'hit' : r.pose === 'high' ? 'high' : 'low'], kf = hit && r.hitT < 0.05 ? 1 - Math.exp(-rdt * 26) : k;
  const g = CREST[hit ? 'hit' : r.pose === 'high' ? 'high' : 'low']; v.c = g.map((q, i) => lerp(v.c ? v.c[i] : q, q, kf));
  v.f = [lerp(v.f ? v.f[0] : t[0], t[0], kf), lerp(v.f ? v.f[1] : t[1], t[1], kf)]; cheerStep(r, rdt); v.empty = r.noLance ? Math.min(1, (v.empty || 0) + rdt / 0.6) : 0; v.back = hit ? Math.exp(-r.hitT * 1.6) : 0;
}
// 慶祝：時間表在 js/cheer.js。這裡把它變成上臂、前臂、手腕、槍、上身、頭、肩膀的角度
const TEMPO = { light: 1, medium: 1.08, heavy: 1.16, l: 1, m: 1.08, h: 1.16 };      // 盔甲越重舉得越慢：整套時間表等比拉長
function cheer(r) { if (!r.cheer && !r.fall) r.cheer = { t: 0, slow: TEMPO[r.dir > 0 ? OWN.rider[4] : r.armor] || 1, nod: r.dir > 0 && OWN.rider[3] === 'l' ? 1 : 1.35, k: r.noLance ? Cheer.K.fist : Cheer.K[Cheer.kind], from: null }; }
function cheerStep(r, rdt) {
  const c = r.cheer, v = r.v; v.cT = v.cH = v.lift = v.hand = 0; if (!c) return; c.t += rdt / c.slow; if (c.t > 0.2) v.face = Math.min(1, (v.face || 0) + rdt / 0.05);
  if (c.t >= c.k.T) { r.cheer = null; return; }
  v.cT = Cheer.at(c.k.torso, c.t); v.cH = Cheer.at(c.k.head, c.t) * c.nod; v.lift = Cheer.at(c.k.lift, c.t); v.hand = c.k.hand && (c.toss || !r.noLance) ? Cheer.at(c.k.hand, c.t) : 0;      // 手上有槍才需要張手；整場贏了再舉一次時手是空的，一直握拳
}
const LAP = [714, 256], near = r => onTorso(r, [JJ.sho[0], JJ.sho[1] - r.v.lift]);      // LAP＝空手時拳頭擱在大腿上；near＝近側肩膀，舉手時肩胛往上提一點
function poseArm(r) {      // 每格一次：平常由握槍的位置反推手肘與手腕；慶祝時照時間表轉關節，手跟著骨頭走
  const s = near(r), c = r.cheer, l = r.noLance ? null : r.ang; let [a, t, w] = Cheer.arm(JJ, s, r.hand, l);
  if (c) {
    const now = [a - r.rot, t - r.rot, w, r.ang], k = c.k; c.from = c.from || now; const f = i => [c.t, c.from[i], now[i]];
    a = Cheer.at(k.upper, ...f(0)) + r.rot; t = Cheer.at(k.fore, ...f(1)) + r.rot; if (k.ang) r.ang = Cheer.at(k.ang, ...f(3)); w = k.wrist && r.noLance ? Cheer.at(k.wrist, ...f(2)) : Cheer.grip(r.ang - t);
    r.hand = bone(bone(bone(s, JJ.upper[0], a), JJ.wrist, t), JJ.hand, t + w);
    if (k.drop && c.t >= k.drop && !r.noLance) { toss(r); r.noLance = c.toss = true; c.from[2] = w; }
  }
  r.arm = { s, a, t, w };
}
const bone = (a, l, t) => [a[0] + l * Math.cos(t), a[1] + l * Math.sin(t)];
const crestOn = r => r.dir > 0 && r.shield !== 'none' && SHIELD === 'front';
function farArm(r) {
  if (crestOn(r)) {      // 盾貼著前胸：手肘彎在盾後面，左手從盾的前緣伸出來握韁
    const c = r.v.c, a = onTorso(r, JJ.far), m = onTorso(r, c), h = [m[0] + 70, m[1] + 36], l1 = JJ.farU[0], l2 = Math.hypot(...JJ.reinHand), dx = h[0] - a[0], dy = h[1] - a[1], d = Math.min(l1 + l2 - 1, Math.hypot(dx, dy)), t = Math.atan2(dy, dx) + Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), e = bone(a, l1, t), w = Math.atan2(h[1] - e[1], h[0] - e[0]);
    return { a, t, e, w: w - Math.atan2(JJ.reinHand[1], JJ.reinHand[0]), h: bone(e, l2, w), m };
  }
  const a = onTorso(r, JJ.far), t = r.v.f[0] + r.rot * 0.6, e = bone(a, JJ.farU[0], t), w = r.v.f[1] + r.rot * 0.6, q = r.shield === 'none' ? JJ.reinHand : JJ.shieldHand; return { a, t, e, w, h: spin([e[0] + q[0], e[1] + q[1]], e, w), m: spin([e[0] + JJ.shieldMid[0], e[1] + JJ.shieldMid[1]], e, w) }; }
const sprOf = (r, n, k, x) => { const m = cellOf(r, n); spr(kitOf(r, n), [m[0], m[1], m[2], m[3], m[4] * DD, m[5] * DD, m[6] * DD, m[7] * DD], k, x); };
function piece(x, r, n, at, a) { x.save(); x.translate(at[0], at[1]); if (a) x.rotate(a); sprOf(r, n, r.k, x); x.restore(); }
function reins(x, h, B) {      // 韁繩：從馬銜到拉韁的手，兩條，自然下垂
  x.lineCap = 'round'; for (const [d, c, w] of [[1, '#0d0a09', 11], [1, '#5e371a', 5], [0, '#0d0a09', 13], [0, '#a0652f', 7]]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(B[0] - d * 6, B[1] - d * 4); x.quadraticCurveTo(lerp(B[0], h[0], 0.55) - d * 6, Math.max(B[1], h[1]) + 34 - d * 34, h[0], h[1] + 8 - d * 8); x.stroke(); } x.lineCap = 'butt';
}
const onSaddle = (r, x, fn) => { x.save(); if (r.leg) { x.translate(SEAT[0], SEAT[1]); x.rotate(r.leg.body); x.translate(-SEAT[0], -SEAT[1]); } fn(); x.restore(); };      // 騎士的腿貼著馬鞍，馬身前後起伏時跟著轉
function puppetBody(r, x, mask) {      // mask＝正在馬頸那一層挖洞（drawHead）
  const f = farArm(r), none = r.shield === 'none', n = onTorso(r, JJ.neck), hd = r.rot * 0.45 - 0.12 * r.v.back + (r.lag || 0) - 0.16 * J.rush * +!G.res + r.v.cH, c = r.dir > 0 ? OWN.rider[3] : '', bit = r.leg ? Horse.onHead(r.leg, [935, 292]) : BIT;
  const back = r.dir > 0 && !none && SHIELD === 'back', crest = crestOn(r);
  const front = r.dir < 0 && !none;      // 對手的盾正面朝外（看得到紋章），畫在上身前面；玩家看到的是盾的背面，畫在上身後面
  const rein = () => { if (mask) x.globalCompositeOperation = 'source-atop'; reins(x, f.h, bit); if (mask) x.globalCompositeOperation = 'destination-out'; };      // 韁繩直接畫在馬頸上，不挖洞：挖洞的話，護手經過時洞裡露出來的是護手，韁繩就像斷掉（m6.4n）
  piece(x, r, 'farU', f.a, f.t - JJ.farU[1]); if (none) rein(); if (!front) piece(x, r, none || crest ? 'rein' : back ? 'shieldB' : 'shield', f.e, f.w); if (!none) rein();
  if (none && STOW) piece(x, r, 'stow', JJ.waist, r.rot); piece(x, r, 'torso', JJ.waist, r.rot); if (none && STOW) piece(x, r, 'strap', JJ.waist, r.rot); if (front) piece(x, r, 'shield', f.e, f.w); if (crest) { const c = r.v.c; piece(x, r, 'crest', onTorso(r, c), r.rot + c[2]); }
  const w = c === 'l' && r.v.face, win = JB.cell[Cheer.FACE[Cheer.face]] ? Cheer.FACE[Cheer.face] : 'head'; if (!(w >= 1)) piece(x, r, c === 'm' ? 'headM' : c === 'h' ? 'headH' : 'head', n, hd); if (w) { const o = x.globalAlpha; x.globalAlpha = o * w; piece(x, r, win, n, hd); x.globalAlpha = o; }      // 勝利的臉和平常的頭同一個角度、同一個大小，三格內淡過去
  if (r.dir < 0 && r.armor === 'heavy') badge(x, 'crown', 'mark-heavy', n, hd, CROWN);
  onSaddle(r, x, () => piece(x, r, 'seat', [200, -150], 0));
}
// 對手盔甲輕重的徽記：貼在肩甲與頭盔上，跟著零件轉（圖案和 armorMark 同一組）。[離轉軸的位置, 大小, 角度]
const CROWN = [6, -118, 66, 0.10], PAULDRON = { light: [6, 8, 80, -0.25], heavy: [6, 8, 66, 0] };
function badge(x, name, or, at, a, [dx, dy, size, tilt]) { x.save(); x.translate(at[0], at[1]); x.rotate(a); if (!Icons.draw(x, name, dx, dy, size, tilt) && or) Icons.draw(x, or, dx, dy, size * 0.6, tilt); x.restore(); }
function butt(r, x) {      // 加長的槍尾：夾住時從腋下後面露出來，立著時頂在大腿上
  const L = A['gear-' + r.col].lance; x.save(); x.translate(r.hand[0], r.hand[1]); x.rotate(r.ang); x.scale(LK, LK); x.translate(L[4] / DD - JB.butt - GRIP, L[5] / DD - 262); sprOf(r, 'butt', r.k * LK, x); x.restore();
  x.save(); x.translate(r.hand[0], r.hand[1]); x.rotate(r.ang); x.fillRect(-120, -19, 130, 38); x.restore();      // 槍尾到手之間那截槍桿也在馬頸前面，不然舉手時中間會被馬頸蓋掉、像斷成兩截
}
function wholeLance(r, x) {      // 盾轉到前胸時，馬頸前面少了盾擋著，護手和槍桿會被馬頸切出直角缺口：槍在近側，整支留在馬頸前面
  x.save(); x.translate(r.hand[0], r.hand[1]); x.rotate(r.ang); x.scale(LK, LK); x.translate(-GRIP, 0); sprOf(r, r.broken ? 'stump' : 'lance', r.k * LK, x); x.restore();
}
function puppetArm(r, x) {      // 近側手臂
  const { s, a, t, w } = r.arm, e = r.elbow = bone(s, JJ.upper[0], a);
  piece(x, r, 'upper', s, a - JJ.upper[1]); if (r.dir < 0 && PAULDRON[r.armor]) badge(x, 'mark-' + r.armor, '', s, a - JJ.upper[1], PAULDRON[r.armor]); piece(x, r, 'fore', e, t - JJ.fore[1]); piece(x, r, 'pad', e, t); const h = bone(e, JJ.wrist, t), o = x.globalAlpha, [a1, k1, a2, k2] = Cheer.fingers(r.v.hand || 0); for (const [n, q] of [[a1, k1], [a2, k2]]) if (q > 0) { x.globalAlpha = o * q; piece(x, r, n, h, t + w); } x.globalAlpha = o;      // 拳頭、半開、張開三張同一個手腕
}
function spr(key, m, k = 9, x = ctx) {      // k＝1u 畫成幾個 CSS px
  const L = MIP[key], i = !L ? 0 : level(k, m), q = 1 / 2 ** i; x.drawImage(L ? L[i] : IMG[key], m[0] * q, m[1] * q, m[2] * q, m[3] * q, m[4] / DD, m[5] / DD, m[6] / DD, m[7] / DD);
}
function setPose(r, p) { if (r.pose !== p) { r.old = r.pose; r.pose = p; r.poseT = 0; } }
// 贏了要舉拳：先把手上的槍往前擲出去（或斷掉的半截），從手上原本的位置、角度開始飛，落地後留在地上；馬還在跑，槍帶著馬的速度
function toss(r) {
  const own = jb(r) && kitOf(r, 'lance'), m = own ? cellOf(r, r.broken ? 'stump' : 'lance') : null, c = own ? [(m[4] + m[6] / 2 - GRIP) * LK, (m[5] + m[7] / 2) * LK] : [0, 0], h = r.hand, a = r.ang, x = h[0] + c[0] * Math.cos(a) - c[1] * Math.sin(a), y = h[1] + c[0] * Math.sin(a) + c[1] * Math.cos(a), sg = side(r.gx);
  push({ k: r.broken ? 'stump' : 'lance', s: r.col, own, by: own && r, X: gX(r.gx + r.dir * (x - SX)), sg, y: GY - y, z: r.gz - 20, vx: r.dir * sg * (own ? 1900 + (J.go || 0) : 760), vy: own ? 160 : 260, r: r.dir > 0 ? a : Math.PI - a, vr: r.dir * (own ? 1.5 : 3.5), t: 0, life: 3, g: own ? 5200 : 4200, land: 1 });
}
const wrap = x => ((x % 1) + 1) % 1;
const cyc = (a, ph) => { const x = wrap(ph) * 6 - 0.5, i = Math.floor(x), t = x - i, u = smooth(0.25, 0.75, t); return lerp(a[(i + 6) % 6], a[(i + 1) % 6], u); };
// 每格先算好姿勢：地面位置、貼地高度、騎士旋轉、手的位置
const bones = r => !!(Horse && IMG['rig-' + r.col]), newLeg = r => Horse.fresh(r.dir > 0 ? 0 : 0.25);      // 兩匹馬的步伐錯開四分之一輪，起步都從剛要抬腿開始
function rig(r, rdt) {
  const F = A['foot-' + r.col], run = r.gait === 'run', z = r.dir > 0 ? ZB : foeZ(), g = proj(r.gx = r.dir * ((r.q === undefined ? -J.sep / 2 : r.q) - r.push), 0, z);
  r.gz = z; r.sx = g.x; r.sy = g.y; r.k = g.k * (r.dir > 0 ? 1 : foeS()); r.ky = r.k * lerp(1, C.c, 0.4); r.fx = r.dir * (Math.abs(r.face) < 0.1 ? 0.1 : r.face);
  const H = bones(r); if (H) r.leg = r.leg || newLeg(r); else r.leg = null;
  r.frame = H ? 'run0' : run ? 'run' + Math.floor(wrap(r.ph) * 6) : r.gait;
  const want = H ? r.leg.dy + (r.gait === 'stand' ? 1.2 * Math.sin(G.rt * 2 + r.seed) : 0) : run ? cyc([0, 1, 2, 3, 4, 5].map(i => GY - F['run' + i] - RUNLIFT[i]), r.ph) : GY - F[r.gait] + (r.gait === 'stand' ? 1.2 * Math.sin(G.rt * 2 + r.seed) : 0);
  const e = J.rush, near_ = !G.res && G.state === 'charge' ? timeToContact() / 0.45 : 9, coil = smooth(0.17, 0.09, near_) * (near_ < 0.17 ? 1 : 0) * (1 - smooth(0.07, 0, near_));      // coil＝命中前一瞬間身體往後收，接觸時才整個撞出去
  r.dy = r.dy === undefined || H ? want : lerp(r.dy, want, 1 - Math.exp(-rdt * 40)); r.air = H ? r.leg.air || 0 : run ? cyc(RUNLIFT, r.ph) : 0;
  let rot = r.pose === 'lean' ? -0.02 : 0; const w = H ? (r.leg.ph - 0.865) * 6.283 : run ? wrap(r.ph) * 6.283 : 0, gal = smooth(0.12, 0.6, J.v / VMAX);      // gal＝奔跑的起伏有多大，走和小跑時幾乎不晃
  r.pitch = run && !H ? 0.018 * gal * Math.sin(w + 0.4) * (G.state === 'charge' && !G.res ? 1 - 0.7 * smooth(0.6, 1, J.p) : 1) : 0;
  if (r.shield === 'high' && r.pose === 'high') rot = -0.07 * r.tellK;
  if (H) rot -= 0.5 * r.leg.body;      // 馬身往前栽時騎士往後坐，上身才穩
  if (run) rot += 0.03 * gal * (1 - 0.6 * e) * Math.sin(w + 1.2) + (jb(r) ? 0 : 0.09 * e - 0.10 * coil) * (r.hitT >= 0 ? 0.3 : 1);
  if (jb(r)) { puppet(r, rdt); rot = (H ? -0.5 * r.leg.body : 0) + 0.02 * gal * (1 - 0.7 * e) * Math.sin(w + 1.2) * +run + 0.11 * e - 0.13 * coil + (REST ? lerp(UPR.lean, 0.02, smooth(0.1, 1, r.couch)) : lerp(-0.05, 0.02, r.couch)) * (1 - r.v.empty) - 0.06 * r.v.empty + r.v.cT; }      // 放槍時整個上身往前壓；腿不動
  else if (r.pose === 'none') rot -= 0.05;
  // 後仰幅度看吃了多重的一擊（r.lean）；馬也跟著頓一下
  if (r.hitT >= 0) {      // 接觸那兩格先折一半（停格時就看得出被打到），放開後整個甩出去、過頭一點再回來；頭先被留在原地，晚一點才甩過去
    const t = r.hitT, snap = t < 0.1 ? 0.55 * Math.min(1, (J.resR + 0.012) / 0.04) : 0, kick = Math.min(1, t * 17) * (1 + 0.22 * Math.sin(Math.min(t, 0.4) * 15.7) * Math.exp(-t * 5)), ease = Math.exp(-Math.max(0, t - 0.12) * 1.7); rot -= r.lean * Math.max(kick * ease, snap);
    r.lag = r.lean * (0.75 * Math.max(snap, smooth(0, 0.05, t)) * (1 - smooth(0.05, 0.13, t)) - 0.32 * smooth(0.09, 0.17, t) * Math.exp(-Math.max(0, t - 0.17) * 3.2));
  } else r.lag = 0;
  // 馬也吃到力：挨打的一方前身被頂起、往後挫一下，攻的一方低頭頂進去
  const j = r.jolt || 0, tj = G.res ? Math.max(0, J.resR - J.hold * 0.6) : 0; r.push = 0;
  if (j) { const b = Math.min(1, tj * 14) * Math.exp(-tj * 5.5), g = j >= 4 ? 1.5 : 1; r.pitch -= b * Math.cos(tj * 11) * (j < 1.3 ? -0.022 * j : 0.034 * j * g); r.dy += b * 7 * j; r.push = recoil(r); r.jx = J.resR < J.hold && !calm() ? 2.2 * j * Math.sin(J.resR * 190) : 0; } else r.jx = 0;
  if (r.glHit >= 0) rot += -r.lean * Math.exp(-r.glHit * 4);
  if (r.missT >= 0) rot += 0.13 * Math.exp(-r.missT * 2) * Math.min(1, r.missT * 6);
  r.rot = rot; if (jb(r)) { if (!r.hand) r.hand = onTorso(r, JJ.sho); } else r.hand = loc(r, 'hand');
}
function loc(r, key) {
  if (jb(r)) { if (key === 'hand') return r.hand; if (key === 'shield') return r.shield === 'none' ? onTorso(r, [JJ.pit[0] + 40, JJ.pit[1]]) : farArm(r).m; const n = onTorso(r, JJ.neck); return spin([n[0], n[1] - 92], n, r.rot * 0.45); }
  const p = POSE[r.pose], q = p[key] || p.hip, x = (q[0] - p.hip[0]) * RK, y = (q[1] - p.hip[1]) * RK, c = Math.cos(r.rot), s = Math.sin(r.rot); return [SEAT[0] + x * c - y * s, SEAT[1] + x * s + y * c]; }
const toPx = (r, p) => ({ x: r.sx + r.fx * r.k * (p[0] - SX), y: r.sy + r.ky * (p[1] - GY + r.dy) });
const toLoc = (r, q) => [(q.x - r.sx) / (r.fx * r.k) + SX, (q.y - r.sy) / r.ky + GY - r.dy];
function hitPoint(a, d, o) {        // 螢幕座標
  if (o && o.horse) return toPx(d, [900, 250]);
  const s = toPx(d, loc(d, 'shield')), h = toPx(d, loc(d, 'head')), k = clamp(((o && o.h != null ? o.h : TARGETS[a.src.target].aimH) - 0.38) / 0.5, -0.4, 1.15);
  return { x: lerp(s.x, h.x + d.fx * 18 * d.k, k), y: lerp(s.y, h.y, k) };
}
function aimLance(a, d, rdt) {
  const o = G.res ? (a === J.P ? G.res.p : G.res.o) : null; let t = o && !(a.missT < 0 && a.glT < 0 && !a.broken) && o.at;
  if (t) { const q = proj(t.gx, 0, t.gz); t = { x: q.x, y: q.y - t.gy * q.k * C.c }; } else t = hitPoint(a, d, o);
  if (G.res && a.aimC !== undefined) t = null;
  const me = jb(a), o0 = me ? onTorso(a, JJ.pit) : a.hand, l = t ? toLoc(a, t) : [o0[0] + 900, o0[1]], dx = l[0] - o0[0]; let dy = l[1] - o0[1];      // 側面騎姿：槍的支點是腋下
  if (!G.res) dy -= wob(a.src, G.t + (a === J.O ? 3 : 0)) * 200;
  let aim = Math.atan2(dy, Math.max(300, dx)); if (G.res) aim = a.aimC === undefined ? a.aimC = aim : a.aimC; else a.aimC = undefined; const c = smooth(0, 1, a.couch);
  if (a.missT >= 0) aim += -0.17 * smooth(0, 0.10, a.missT);
  if (a.glT >= 0) aim += -0.20 * smooth(0, 0.16, a.glT);
  if (me) {      // 手永遠握在護手後面；要伸出去碰到目標時，是手臂帶著槍一起往前送，不是槍在手裡滑
    const base = REST ? UPR.ang : -0.23, need = t && c > 0.9 && !a.broken ? clamp(Math.hypot(dx, dy) - TIP - HOLD, -45, 44) * smooth(0.9, 1, a.couch) : (a.slide || 0) * Math.exp(-rdt * 8); a.slide = need; a.ang = lerp(base, aim, c);
    const p = bone(o0, HOLD + need, a.ang), q = REST ? smooth(0, 0.85, c) : 1; a.hand = a.noLance ? LAP.slice() : [lerp(UPR.hand[0], p[0], q), lerp(UPR.hand[1], p[1], q)]; if (a.dir < 0 || OWN.rider !== 'me-lll') a.hand[1] += 62 * q * smooth(0.12, 0.5, -a.ang); poseArm(a);      // 戴大頭盔的：槍還斜著時手放低一點，護手才不會擋在面甲前；槍放平後回到原位，碰到目標的位置不變
    return;
  }
  a.base = lerp(a.base || -1.12, a.pose === 'lean' ? -0.74 : -1.12, 1 - Math.exp(-rdt * 8)); a.ang = lerp(a.base, aim, c);
  const need = Math.hypot(dx, dy) - (2055 - 350) * LK; a.slide = !t ? (a.slide || 0) * Math.exp(-rdt * 8) : c > 0.9 && !a.broken ? clamp(need, -56, 46) * smooth(0.9, 1, a.couch) : 0;
}
function enter(r) { ctx.translate(r.sx + (r.jx || 0) * r.k, r.sy); ctx.scale(r.fx * r.k, r.ky); if (r.pitch) ctx.rotate(r.pitch); ctx.translate(-SX, -GY + r.dy); }
function drawShadow(r) {      // 影子躺在地面上：高度跟著俯角變；馬騰空時變淡、變小
  const a = 1 - r.air / 40, w = 860 * r.k * (0.86 + 0.14 * a), h = (300 * C.s + 34) * r.k; ctx.globalAlpha = 0.55 + 0.4 * a; ctx.drawImage(FX.shadow, r.sx - w / 2 + r.fx * 20 * r.k, r.sy - h / 2, w, h); ctx.globalAlpha = 1;
}
function drawFigure(r) {      // 遠鏡、近鏡都是同一組圖：以前遠鏡另有一組俯視圖，馬衣顏色與花紋位置對不上，換圖時會閃
  ctx.save(); enter(r); if (r.leg) { const i = rigLevel(r.k); Horse.draw(ctx, MIP['rig-' + r.col][i], r.leg, 1 / 2 ** i); } else spr('horse-' + r.col, A['horse-' + r.col][r.frame], r.k);
  drawTails(r);
  if (jb(r)) { if (!r.fall) { puppetBody(r, ctx); if (r.noLance) puppetArm(r, ctx); } }
  else if (!r.fall) { const fade = r.pose === 'hit' ? 0.03 : 0.07; if (r.poseT < fade) { poseSpr(r, r.old, r.old); ctx.globalAlpha = r.poseT / fade; } poseSpr(r, r.pose, r.pose); }
  ctx.restore();
}
const HB = { y: 0, w: 470, h: 400, q: A.scale * DD };     // 疊層的範圍（u）與解析度（等於素材 1:1，不會變糊）
const rigLevel = k => { const z = k * DPR / 0.86; return z < 0.3 ? 2 : z < 0.62 ? 1 : 0; };      // 骨架圖 1u＝0.86px
const headC = {}; for (const c of ['blue', 'red', 'white']) headC[c] = cvs(HB.w * HB.q, HB.h * HB.q);
const level = (k, m) => { const z = k * DPR * m[6] / DD / m[2]; return z < 0.3 ? 2 : z < 0.62 ? 1 : 0; };      // 要用原圖、一半還是四分之一
function drawHead(r) {      // 同一格的馬頸與馬頭：疊回長槍上面，但騎士（盾、腿）蓋住的地方留空
  const c = headC[r.col], x = c.getContext('2d'), m = A['horse-' + r.col][r.frame], i = level(r.k, m), u = 1 / 2 ** i, q = HB.q * u, w = c.width * u, h = c.height * u;
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, c.width, c.height);
  if (r.leg) { const j = rigLevel(r.k); x.setTransform(q, 0, 0, q, -HEADX * q, -HB.y * q); Horse.head(x, MIP['rig-' + r.col][j], r.leg, 1 / 2 ** j); }
  else x.drawImage(MIP['horse-' + r.col][i], m[0] * u, m[1] * u, m[2] * u, m[3] * u, m[4] / DD * q - HEADX * q, m[5] / DD * q - HB.y * q, m[2] * u, m[3] * u);
  if (!r.fall) { x.globalCompositeOperation = 'destination-out'; x.setTransform(q, 0, 0, q, -HEADX * q, -HB.y * q); if (jb(r)) { puppetBody(r, x, true); if (!r.noLance) { butt(r, x); if (crestOn(r)) wholeLance(r, x); } puppetArm(r, x); } else poseSpr(r, r.pose, r.pose, x); }
  ctx.save(); enter(r); ctx.drawImage(c, 0, 0, w, h, HEADX, HB.y, w / q, h / q); ctx.restore();
}
// 對手的中槍圖本來是一整片，跟著轉會像木板：腰以下只轉一半，頭繞脖子慢一點才跟上。座標＝這格圖上的像素
const FOEHEAD = [0, 0, 176, 0, 180, 92, 168, 99, 104, 105, 86, 84, 62, 106, 40, 132, 0, 132], NAPE = [132, 104], BELT = 268;
function foeHit(r, x) {
  const m = riderCell(r, 'hit'), im = riderImg(r, 'hit'), q = m[6] / m[2] / DD, h = POSE.hit.hip, lay = (rot, cut, lag) => {
    x.save(); x.translate(SEAT[0], SEAT[1]); x.rotate(rot); x.scale(RK, RK); x.translate(m[4] / DD - h[0], m[5] / DD - h[1]); x.scale(q, q); if (lag !== undefined) { x.translate(NAPE[0], NAPE[1]); x.rotate(lag); x.translate(-NAPE[0], -NAPE[1]); }
    x.beginPath(); cut(); x.clip('evenodd'); x.drawImage(im, m[0], m[1], m[2], m[3], 0, 0, m[2], m[3]); x.restore(); };
  const head = () => { x.moveTo(0, -4); for (let i = 0; i < FOEHEAD.length; i += 2) x.lineTo(FOEHEAD[i], FOEHEAD[i + 1]); x.closePath(); };
  lay(r.rot * 0.5, () => x.rect(-4, BELT, m[2] + 8, m[3])); lay(r.rot, () => { x.rect(-4, -4, m[2] + 8, BELT + 26); head(); }); 
  if (SHO.hit) { x.save(); x.translate(SEAT[0], SEAT[1]); x.rotate(r.rot); x.scale(RK, RK); x.translate(-h[0], -h[1]); armorMark(x, art(r), 'hit', r.armor); x.restore(); }
  lay(r.rot, head, r.lag || 0);
}
function poseSpr(r, p, name, x = ctx) {
  if (r.dir < 0 && name === 'hit' && !PLAIN['rider-' + art(r)]) return foeHit(r, x);
  const h = POSE[p].hip; x.save(); x.translate(SEAT[0], SEAT[1]); x.rotate(r.rot); x.scale(RK, RK); x.translate(-h[0], -h[1]); spr(riderKey(r, name), riderCell(r, name), r.k, x); if (x === ctx && SHO[name] && (r.dir < 0 || PLAIN['rider-' + art(r)])) armorMark(ctx, art(r), name, r.armor); x.restore();
}
function drawLance(r, short = 1) {
  if (r.fall || r.noLance) return;
  ctx.save(); enter(r); ctx.save(); ctx.translate(r.hand[0], r.hand[1]); ctx.rotate(r.ang); ctx.scale(LK * short, LK);
  if (jb(r)) { ctx.translate(-GRIP, 0); sprOf(r, r.broken ? 'stump' : 'lance', r.k * LK, ctx); ctx.restore(); puppetArm(r, ctx); ctx.restore(); return; }
  ctx.translate(-350 + r.slide / LK, r.broken ? -645 : -262); spr('gear-' + r.col, A['gear-' + r.col][r.broken ? 'stump' : 'lance'], r.k * LK); ctx.restore();
  poseSpr(r, r.pose, POSE[r.pose].fist); ctx.restore();       // 拳頭蓋在握把上
}
function drawFall(r) {
  const f = r.fall; if (!f) return; const g = proj(f.x, 0, f.z), a = 1;
  ctx.globalAlpha = 0.85 * a; ctx.drawImage(FX.shadow, g.x - 400 * g.k, g.y - (120 * C.s + 40) * g.k, 800 * g.k, (240 * C.s + 64) * g.k);
  const fp = f.lie ? 'lie' : 'fall', h = POSE[fp].hip; ctx.save(); ctx.translate(g.x, g.y - f.y * g.k * C.c); ctx.scale(r.dir * g.k, g.k); ctx.rotate(f.lie ? 0 : f.r); ctx.scale(RK, RK); ctx.translate(-h[0], -h[1]); ctx.globalAlpha = a; if (jbFall(r)) { ctx.translate(h[0], h[1]); piece(ctx, { k: g.k, dir: 1 }, fp, [0, 0], 0); } else spr(riderKey(r, fp), riderCell(r, fp), g.k); ctx.restore(); ctx.globalAlpha = 1;
}
const POST = 750, RH = 205;      // 欄柱間距（地面座標）、欄高
// 沿跑道一排固定物：從中線往兩側（sg）每隔 sp 一個，只算看得到的。間距與流量都是地面座標，鏡頭平移時也對
function row(sp, flow, z, off, pad, fn) {
  if (!BOTH) { const g = proj(0, 0, z), cx = layerX(flow), lo = cx - C.sx / g.k - pad, hi = cx + (W - C.sx) / g.k + pad; for (let i = Math.ceil(lo / sp - off); (i + off) * sp <= hi; i++) fn((i + off) * sp - cx + C.cx, g, 1, i); return; }
  const S = J.S * flow, g = proj(0, 0, z), x0 = C.sx - C.cx * g.k, e = C.ex;
  for (const sg of [-1, 1]) { const lo = Math.max(0, (sg > 0 ? -x0 : x0 - W) / g.k - pad), hi = (sg > 0 ? W - x0 : x0) / g.k + pad, o = off + (sg > 0 ? 0 : 0.5); for (let i = Math.ceil((lo * e - S) / sp - o); ; i++) { const x = ((i + o) * sp + S) / e; if (x > hi) break; fn(sg * x, g, sg, i); } }
}
// 橫木：把看得到的寬度切成一段段貼滿，隨地面流動
function beam(g, x0, y, h, sy, sh) {
  const m = A['gear-blue'].rail, im = IMG['gear-blue'], q = m[2] / m[6] * DD, o = m[4] / DD, sp = Math.max(POST / C.ex * g.k, 24), S = BOTH ? J.S / C.ex * g.k : 0;
  if (!BOTH) { for (let i = Math.floor(-x0 / sp); i * sp + x0 < W; i++) ctx.drawImage(im, m[0] + (768 - o) * q, m[1] + m[3] * sy, 672 * q, m[3] * sh, x0 + i * sp - 0.5, y, sp + 1, h); return; }
  for (const sg of [-1, 1]) { const lo = Math.max(0, sg > 0 ? -x0 : x0 - W), hi = sg > 0 ? W - x0 : x0; for (let i = Math.floor((lo - S) / sp); i * sp + S < hi; i++) { const a = Math.max(0, i * sp + S), b = (i + 1) * sp + S, c = (a - i * sp - S) / sp; if (b > a) ctx.drawImage(im, m[0] + (768 - o + 672 * c) * q, m[1] + m[3] * sy, 672 * (1 - c) * q, m[3] * sh, sg > 0 ? x0 + a - 0.5 : x0 - b - 0.5, y, b - a + 1, h); } }
}
let field = null;      // 戰場（?war=bridge）：換掉比武場的隔欄、帳篷、看台，改畫它給的東西；平常是 null，什麼都不變
function drawRail() {
  if (field) return;
  const m = A['gear-blue'].rail, im = IMG['gear-blue'], q = m[2] / m[6] * DD, o = m[4] / DD, g = proj(0, 0, 0), k = g.k, ky = k * C.c, h = RH * ky, x0 = C.sx - C.cx * k, top = 34 * C.s * k, pw = 74 * k;
  ctx.globalAlpha = 0.5; ctx.fillStyle = '#140b05'; ctx.fillRect(0, g.y - 6 * k, W, (60 * C.s + 16) * k); ctx.globalAlpha = 1;
  beam(g, x0, g.y - h, h * 0.87, 0, 0.87);
  if (top > 0.6) { ctx.fillStyle = '#d9a561'; ctx.fillRect(0, g.y - h - top, W, top + 0.5); ctx.fillStyle = '#140b05'; ctx.fillRect(0, g.y - h - top - 0.8, W, 1); }
  row(POST, 1, 0, 0, 60, x => ctx.drawImage(im, m[0] + (664 - o) * q, m[1], 100 * q, m[3], x0 + x * k - pw / 2, g.y - h - top * 0.6, pw, h + top * 0.6));
  if (G.state !== 'title') ctx.drawImage(FX.post, x0 - 46 * k, g.y - (RH + 40) * ky - top, 92 * k, (RH + 56) * ky + top);
}

// ---------- 跑道旁的場景：近快遠慢 ----------
// 近處矮欄（z=-820）、跑道後的木欄與旗桿（z≈750）都釘在地面上，跟著地面全速往後流；帳篷（中景）流一半；看台、城堡是遠景，衝鋒時不動、錯身後跟著鏡頭平移。
// 旗桿和帳篷不淡入淡出：正中央立一座評審看台，所有東西都從它背後走出來；左右錯開半格，不會像照鏡子。
function sprite(n, x, y, h, flip) { const [sx, sy, sw, sh] = window.SCENE[n], w = h * sw / sh; if (x + w / 2 < 0 || x - w / 2 > W) return; ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1); ctx.drawImage(IMG.scene, sx, sy, sw, sh, -w / 2, -h, w, h); ctx.restore(); }
function fence(z, h) { if (field) return;      // 開放式木欄：上下兩根橫木加立柱，木料取自中央隔欄的圖
  if (h < 8) return; const m = A['gear-blue'].rail, im = IMG['gear-blue'], q = m[2] / m[6] * DD, o = m[4] / DD, g = proj(0, 0, z), k = g.k, hh = h * k * C.c, t = 46 * k * lerp(1, C.c, 0.5), x0 = C.sx - C.cx * k; if (g.y - hh * 1.2 > H) return;
  ctx.globalAlpha = 0.4; ctx.fillStyle = '#140b05'; ctx.fillRect(0, g.y - 4 * k, W, (40 * C.s + 10) * k); ctx.globalAlpha = 1;
  for (const f of [1, 0.55]) beam(g, x0, g.y - hh * f, t, 0, 0.19);
  row(POST * 2, 1, z, 0, 60, x => ctx.drawImage(im, m[0] + (664 - o) * q, m[1], 100 * q, m[3], x0 + x * k - 38 * k, g.y - hh * 1.12, 76 * k, hh * 1.12 + 5 * k));
}
// 旗桿：掛長旗（b＝red／blue）或三角旗（b 留空）
function flagPole(px, g, i, b) {
  const u = g.k * C.c, h = 860 * u, w = Math.max(2.2, 24 * g.k); ctx.globalAlpha = 0.4; ctx.drawImage(FX.shadow, px - 90 * g.k, g.y - 14 * g.k, 180 * g.k, 40 * g.k); ctx.globalAlpha = 1;
  ctx.fillStyle = '#120d0a'; ctx.fillRect(px - w / 2, g.y - h, w, h); ctx.fillStyle = '#a9773c'; ctx.fillRect(px - w * 0.22, g.y - h, w * 0.44, h);
  if (!b) { sprite('flag', px - 0.40 * 300 * u, g.y - h + 40 * u, 300 * u, true); return; }
  ctx.fillStyle = '#120d0a'; ctx.fillRect(px - 75 * g.k, g.y - h + 6 * u, 150 * g.k, w * 0.8); if (px < -200 || px > W + 200) return; const [sx, sy, sw, sh] = window.SCENE[b], bh = 430 * u, bw = bh * sw / sh;
  ctx.save(); ctx.translate(px, g.y - h + 12 * u); ctx.transform(1, 0, 0.07 * Math.sin(G.rt * 2.1 + i * 1.7) + 0.10 * J.rush, 1, 0, 0); ctx.drawImage(IMG.scene, sx, sy, sw, sh, -bw / 2, 0, bw, bh); ctx.restore();
}
// 跟拍時沿途的東西：觀眾棚、帳篷、旗，各有固定位置，一一從右邊進來、左邊出去。
// 兩人相會的那一段（對手進畫面以後）後面只留大看台，才看得清楚瞄準點：每個東西第一次快進畫面時決定那裡有沒有擺，之後不變
function chaseScene() {
  const keep = (n, i) => { const m = J.seen, q = n + i; if (m[q] === undefined) m[q] = J.pt < 0 ? J.p < (n === 'f' ? 0.80 : 0.64) : J.pt > 0.12; return m[q]; };
  row(3100, 0.55, C.zb * 0.62, 0.08, 900, (x, g, sg, i) => { if (keep('t', i)) sprite('tent', C.sx + (x - C.cx) * g.k, g.y, 1250 * g.k * C.c, i % 2); });
  row(3600, 0.88, 1150, 0.5, 900, (x, g, sg, i) => { if (keep('s', i)) sprite('stand', C.sx + (x - C.cx) * g.k, g.y, 1000 * g.k * C.c, i % 2); });
  row(1200, 0.92, 1050, 0.5, 420, (x, g, sg, i) => { if (keep('f', i)) flagPole(C.sx + (x - C.cx) * g.k, g, i, i % 2 ? '' : i % 4 && J.O.col !== 'white' ? 'red' : 'blue'); });
  fence(700, 190);
}
function drawScene() {
  if (field) { field({ row, C, proj, J, shadow: FX.shadow }); return; }
  if (!IMG.scene) return;
  if (!BOTH) { chaseScene(); return; }
  row(4200, 0.5, C.zb * 0.62, 0.35, 900, (x, g, sg) => sprite('tent', C.sx + (x - C.cx) * g.k, g.y, 1250 * g.k * C.c, sg < 0));
  row(1500, 1, 1100, 0.25, 420, (x, g, sg, i) => {      // 旗桿：左半掛你的藍旗、右半掛對手的紅旗，隔一根換成三角旗
    const px = C.sx + (x - C.cx) * g.k, u = g.k * C.c, h = 860 * u, w = Math.max(2.2, 24 * g.k); ctx.globalAlpha = 0.4; ctx.drawImage(FX.shadow, px - 90 * g.k, g.y - 14 * g.k, 180 * g.k, 40 * g.k); ctx.globalAlpha = 1;
    ctx.fillStyle = '#120d0a'; ctx.fillRect(px - w / 2, g.y - h, w, h); ctx.fillStyle = '#a9773c'; ctx.fillRect(px - w * 0.22, g.y - h, w * 0.44, h);
    if (i % 2 || (sg > 0 && J.O.col === 'white')) { sprite('flag', px + (sg < 0 ? -1 : 1) * 0.40 * 300 * u, g.y - h + 40 * u, 300 * u, sg < 0); return; }
    ctx.fillStyle = '#120d0a'; ctx.fillRect(px - 75 * g.k, g.y - h + 6 * u, 150 * g.k, w * 0.8); const b = sg < 0 ? 'blue' : 'red'; ctx.save(); ctx.translate(px, g.y - h + 12 * u); ctx.transform(1, 0, 0.07 * Math.sin(G.rt * 2.1 + i * 1.7) - 0.06 * sg, 1, 0, 0); if (px > -200 && px < W + 200) { const [sx, sy, sw, sh] = window.SCENE[b], bh = 430 * u, bw = bh * sw / sh; ctx.drawImage(IMG.scene, sx, sy, sw, sh, -bw / 2, 0, bw, bh); } ctx.restore();
  });
  if (G.state !== 'title') { const g = proj(0, 0, 1050); sprite('stand', C.sx - C.cx * g.k, g.y, 1050 * g.k * C.c, false); }
  fence(700, 190);
}

// 最後衝刺：背景壓暗一點，人馬後面有往外掠的風線，最前面的草叢貼著鏡頭飛過
function drawRush(front) {
  const f = J.rush * (calm() ? 0.4 : 1), fl = J.v / 60 * FEEL; if (f <= 0.01) return; const pan = !BOTH || (J.pt > PASS.tc && !J.felled);      // pan＝錯身後鏡頭跟著你：風線整片往左，不再往兩側
  if (!front) {
    const g = proj(0, 0, C.zb); ctx.globalAlpha = 0.34 * f * f; ctx.fillStyle = '#0a0818'; ctx.fillRect(0, 0, W, g.y); const L = 1900, k = proj(0, 0, 0).k, y0 = proj(0, 0, 0).y;
    for (let i = 0; i < 34; i++) { const sg = pan ? -1 : i % 2 ? 1 : -1, v = (0.8 + (i * 7 % 5) * 0.12) * FEEL, u = ((i * 613.7 + (pan ? C.cx : J.S) * v) % L + L) % L, a = smooth(120, 520, u) * (1 - smooth(L - 300, L, u)), len = fl * (2.2 + i % 3) * a, h = 110 + (i * 271) % 860, t = (6 + i % 4 * 3) * k; if (len < 20) continue;
      const x = (pan ? W : C.sx) + sg * u * k * (pan ? 1.2 : 1), y = y0 - h * k; ctx.globalAlpha = 0.5 * f * a; ctx.fillStyle = i % 3 ? '#ffe9bd' : '#cfe0ff'; ctx.beginPath(); ctx.moveTo(x, y - t / 2); ctx.lineTo(x + sg * len * k, y); ctx.lineTo(x, y + t / 2); ctx.closePath(); ctx.fill(); }
    ctx.globalAlpha = 1; return;
  }
  for (const [z, w, h, rate] of BOTH ? [[-1850, 330, 175, 1]] : [[-1420, 200, 84, 1.35], [-1850, 330, 175, 1.75]]) row(620, rate, z, 0.4, 300, (x, g, sg, i) => { const X = C.sx + (x - C.cx) * g.k, im = FX.tuft[Math.abs(i % 2)], s = 0.8 + (Math.abs(i) * 5 % 4) * 0.16, kw = w * g.k * s, kh = h * g.k * s, d = fl * g.k * (pan ? -1 : sg); for (const q of [0.7, 0.35, 0]) { ctx.globalAlpha = f * (q ? 0.28 : 0.95); ctx.save(); ctx.translate(X - d * q, g.y + 6); ctx.scale(sg, 1); ctx.drawImage(im, -kw / 2 * 1.25, -kh, kw * 1.25, kh); ctx.restore(); } }); ctx.globalAlpha = 1;
}
// 受力點：甲面被槍頂凹一塊（上緣背光、下緣反光），盾面再加幾道從凹處裂開的細縫；跟著挨打的人一起後仰
function drawScar(who) {
  const c = J.scar; if (!c || c.r !== who || c.r.fall) return; const r = c.r, h = loc(r, 'head'), p = c.on !== 'chest' ? loc(r, c.on) : jb(r) ? onTorso(r, [JJ.sho[0] + 62, JJ.sho[1] + 34]) : [lerp(SEAT[0], h[0], 0.62) - 10, lerp(SEAT[1], h[1], 0.52)], s = [0, 0, 20, 27, 32][c.n], q = 1 - smooth(1.0, 1.5, c.t);
  ctx.save(); enter(r); ctx.translate(p[0], p[1]); ctx.globalAlpha = q; ctx.lineCap = ctx.lineJoin = 'round';
  if (c.on === 'shield') for (const [w, col, o] of [[4, 'rgba(255,240,205,.55)', 3], [5.5, '#140d09', 0]]) for (let i = 0; i < 5; i++) {      // 每道裂縫長短、方向都不一樣，越往外越細
    let a = c.a + [0, 1.1, 2.5, 3.5, 5.2][i], x = Math.cos(a) * s * 0.6, y = Math.sin(a) * s * 0.6; const n = 3 + i % 2, L = s * [0.85, 0.5, 0.75, 0.42, 0.62][i];
    for (let k = 0; k < n; k++) { a += [0.55, -0.7, 0.45, -0.5][(k + i) % 4]; const nx = x + Math.cos(a) * L, ny = y + Math.sin(a) * L; ctx.beginPath(); ctx.moveTo(x + o, y + o); ctx.lineTo(nx + o, ny + o); ctx.lineWidth = w * (1 - k / n * 0.7); ctx.strokeStyle = col; ctx.stroke(); x = nx; y = ny; }
  }
  const g = ctx.createRadialGradient(0, -s * 0.15, s * 0.1, 0, 0, s); g.addColorStop(0, 'rgba(16,10,8,.85)'); g.addColorStop(0.55, 'rgba(16,10,8,.5)'); g.addColorStop(1, 'rgba(16,10,8,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.82, 0.3, 0, 6.3); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.8, s * 0.64, 0.3, 0.3, 2.3); ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(255,246,220,.8)'; ctx.stroke();
  ctx.restore();
}
// 圍巾（你）與盔後的布條（對手）：跑得越快越往後拉平；撞擊的一瞬間因為慣性往前甩
function tails(r, rdt) {
  const up = J.rush, run = r.gait === 'run' ? 1 : 0, q = lerp(1.25, 0.08, up * run), h = Math.min(rdt, 0.033); if (r.ta === undefined) { r.ta = q; r.tv = 0; }
  if (G.res && J.level && !r.whip && J.resR >= J.hold * 0.6) { r.whip = 1; r.tv += 7 + 5 * J.level * Math.min(1, r.jolt || 0); } r.tv += ((q - r.ta) * 90 - r.tv * 9) * h; r.ta = clamp(r.ta + r.tv * h, -0.6, 2.7);
}
function drawTails(r) {
  if (r.fall || r.ta === undefined) return; const me = r.dir > 0, up = J.rush; let a0; if (me && !(jb(r) && OWN.rider[4] === 'l')) return; if (jb(r)) a0 = onTorso(r, [JJ.neck[0] - 58, JJ.neck[1] + 6]); else { const e = loc(r, 'head'); a0 = [e[0] - 62, e[1] + 44]; }
  const cols = me ? ['#2b57a0', '#3f74c4'] : r.col === 'white' ? ['#cfc4a4', '#efe6cd'] : ['#8f2325', '#c23a34'];
  for (const n of [1, 0]) { const N = 7, L = (me ? 34 : 29) - n * 4, P = [[...a0]]; let [x, y] = a0; for (let i = 1; i <= N; i++) { const a = r.ta + n * 0.22 + (0.10 + 0.26 * (0.35 + 0.65 * up)) * Math.sin(G.rt * (9 + 13 * up) - i * 1.05 + n * 1.7 + r.seed) * i / N; x -= Math.cos(a) * L; y += Math.sin(a) * L; P.push([x, y]); }
    const edge = sg => P.map(([x, y], i) => { const b = P[Math.min(i + 1, N)], c = P[Math.max(0, i - 1)], dx = b[0] - c[0], dy = b[1] - c[1], l = Math.hypot(dx, dy) || 1, w = lerp(13, 19, Math.sin(i / N * 2.6)) * sg; return [x - dy / l * w, y + dx / l * w]; });
    const A = edge(1), B = edge(-1), e = P[N], m = P[N - 1]; ctx.beginPath(); ctx.moveTo(...A[0]); for (const p of A.slice(1)) ctx.lineTo(...p); ctx.lineTo(lerp(m[0], e[0], 0.1), lerp(m[1], e[1], 0.1)); for (const p of B.reverse()) ctx.lineTo(...p); ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = '#0d0a09'; ctx.stroke(); ctx.fillStyle = cols[1 - n]; ctx.fill(); }
}

// ---------- 粒子：地面上的東西記地面座標 X，鏡頭與地面怎麼動它都留在原地 ----------
const SOFT = { puff: 1, clod: 1 };
function push(p) { if (SOFT[p.k] && J.parts.length >= 110) { const i = J.parts.findIndex(q => SOFT[q.k]); if (i < 0) return; J.parts.splice(i, 1); } if (J.parts.length < 240) J.parts.push(p); }      // 塵土滿了就擠掉最舊的，碎木永遠有位置
const toWorld = q => { const g = proj(0, 0, -60); return { gx: C.cx + (q.x - C.sx) / g.k, gy: (g.y - q.y) / (g.k * C.c), gz: -60 }; };
const base = (p, o) => ({ X: gX(p.gx), sg: side(p.gx), y: p.gy, z: p.gz, r: rand(0, 6), t: 0, go: 1, ...o, vx: o.vx * side(p.gx) });
// 碎木順著槍的方向飛（大部分往前噴、少數彈回來）；火星是有方向的亮線；玻璃碎片是盾與甲上剝下來的顏色
// 槍桿碎裂：小片順著槍噴，大塊的重、翻得慢、落地會彈，另外幾塊朝鏡頭飛過來
function splinters(p, dir, n) {
  // 每一片一出現就已經散開：起點沿著槍桿往回排，再先走一小段，停格時才看得到一片片木頭而不是一團
  const add = (o, back, adv) => { const q = base(p, { k: 'chip', z: 40, ...o }); q.X -= dir * q.sg * rand(dir < 0 ? 90 : 0, back + (dir < 0 ? 90 : 0)); q.X += q.vx * adv; q.y += rand(-30, 30) + q.vy * adv; push(q); };
  for (let i = 0; i < SHOCK.chip[n]; i++) add({ i: i % 6, m: rand(0.7, 1.5), vx: dir * (i % 3 === 2 ? -rand(300, 1100) : rand(150, 1700)), vy: rand(-350, 1250), vr: rand(-16, 16), life: rand(0.7, 1.2), g: 1900 }, 150, rand(0.03, 0.12));
  for (let i = 0; i < SHOCK.big[n]; i++) add({ i: i % 6, m: rand(1.8, 2.8), vx: dir * (i % 2 ? -rand(200, 800) : rand(300, 1100)), vy: rand(450, 1350), vr: rand(-8, 8), life: rand(0.9, 1.3), g: 2300 }, 260, 0.10);
  for (let i = 0; i < SHOCK.near[n]; i++) add({ i: (i * 2 + 1) % 6, m: rand(1.5, 2.2), z: -500, vz: -rand(1500, 2600), vx: dir * (i % 2 ? -1 : 1) * rand(300, 900), vy: rand(250, 800), vr: rand(-9, 9), life: rand(0.7, 1), g: 1500 }, 200, 0.10);
}
function shards(p, dir, n) { for (let i = 0; i < n; i++) push(base({ ...p, gx: p.gx - (dir < 0 ? dir * 110 : 0) }, { k: 'shard', z: 40, i: i % 6, vx: dir * rand(-260, 720), vy: rand(-200, 720), vr: rand(-7, 7), life: rand(0.5, 1), g: 700, s: rand(48, 120) })); }
// 火星一出現就已經沿自己的方向飛出一段，長短粗細不一，停格時看得到往外噴的線，不會擠成一顆星
function sparks(p, dir, n, up = 0) { for (let i = 0; i < n; i++) { const a = rand(-0.95, 0.95) + up, v = rand(350, 1700), q = base(p, { k: 'spark', vx: dir * Math.cos(a) * v * (i % 4 ? 1 : -0.6), vy: Math.sin(a) * v + 120, vr: 0, life: rand(0.14, 0.42), g: 1100, s: rand(4, 10), l: rand(0.018, 0.06) }), d = rand(0.05, 0.17); q.X += q.vx * d; q.y += q.vy * d + rand(-14, 14); push(q); } }
function dustAt(x, z, vx, n, big) {
  const X = gX(x), sg = side(x); vx *= sg;
  for (let i = 0; i < n; i++) push({ k: 'puff', sg, X: X + rand(-60, 60), y: rand(8, 30), z: z - 12, vx: vx * rand(0.2, 0.8), vy: rand(20, 90) * (1 + 1.6 * J.rush), t: 0, life: rand(0.6, 1.2) * (1 - 0.35 * J.rush), s: rand(90, 170) * (1 + C.far) * big * (1 + 0.5 * J.rush), g: 0, r: 0, vr: 0 });
  if (C.far < 0.5 && Math.random() < 0.7) push({ k: 'shard', i: Math.random() * 3 | 0, sg, X, y: 12, z: z - 12, vx: vx + rand(-120, 120), vy: rand(120, 340), t: 0, life: rand(0.4, 0.8), s: rand(18, 38), g: 800, r: 0, vr: rand(-6, 6) });
}
function clods(x, r, e) { const n = Math.round(e * 3 + rand(0, 0.7)), sg = side(x); for (let i = 0; i < n; i++) push({ k: 'clod', i: i % 3, sg, X: gX(x), y: 14, z: r.gz - 20, vx: -r.dir * sg * rand(250, 900), vy: rand(260, 760), t: 0, life: rand(0.5, 0.9), s: rand(26, 62), g: 1900, r: rand(0, 6), vr: rand(-12, 12) }); }
const STEP = { 1: [-287, -42], 4: [63, 338], 5: [155] };        // 六格整張的馬：哪一格有蹄子落地、在馬鞍前後多遠
function footfall(r) { const f = Math.floor(wrap(r.ph) * 6); if (f === r.lastF) return; r.lastF = f; for (const d of STEP[f] || []) hoof(r, d); }
function hoof(r, d) {      // 一隻蹄子落地：留蹄印、揚塵、踢起土塊、出聲，多寡都看現在多快
  const X = r.gx + r.dir * Math.sign(r.face) * d, q = J.rush; if (BOTH || r.dir > 0 || G.res) J.prints.push({ X: gX(X), sg: side(X), z: r.gz + rand(-26, 26) });
  dustAt(X, r.gz, -r.dir * Math.sign(r.face) * (80 + 380 * q), 1 + (Math.random() < q * 1.3 ? 1 : 0), 0.7 + q); clods(X, r, 0.85 * q); if (r.dir > 0) SFX.step(q);
  if (J.prints.length > 110) J.prints.splice(0, J.prints.length - 110);
}
function drawPrints() {
  ctx.fillStyle = '#4a2a12';
  for (const p of J.prints) { if (BOTH && p.X + J.S < 0) continue; const g = proj(wX(p), 0, p.z); if (g.x < -20 || g.x > W + 20) continue; ctx.globalAlpha = 0.42; ctx.beginPath(); ctx.ellipse(g.x, g.y, 25 * g.k + 0.4, (22 * C.s + 3.5) * g.k + 0.2, 0, 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
}
function drawParts(back) {
  for (const p of J.parts) {
    if ((p.z > 0) !== back) continue; const g = proj(wX(p), 0, p.z), x = g.x, y = g.y - p.y * g.k * C.c, u = g.k, k = p.t / p.life, a = k < 0.6 ? 1 : (1 - k) / 0.4;
    if (p.k === 'puff') { const s = p.s * (0.5 + k) * u; ctx.globalAlpha = 0.72 * (1 - k); ctx.drawImage(FX.puff, x - s / 2, y - s * 0.6, s, s); continue; }
    if (p.k === 'spark') { const dx = -p.vx * p.sg * p.l * u, dy = p.vy * p.l * u * C.c, h = Math.hypot(dx, dy) || 1, w = p.s * u / 2, nx = -dy / h * w, ny = dx / h * w; ctx.globalAlpha = a; for (const [q, col] of [[1, '#ff9a2e'], [0.5, '#fff3c4']]) { ctx.beginPath(); ctx.moveTo(x + nx * q, y + ny * q); ctx.lineTo(x - dx / h * w * q, y - dy / h * w * q); ctx.lineTo(x - nx * q, y - ny * q); ctx.lineTo(x + dx * q, y + dy * q); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); } continue; }      // 頭粗尾尖的亮線
    ctx.globalAlpha = Math.max(0, a); ctx.save(); ctx.translate(x, y); ctx.rotate(p.r); ctx.scale(u, u);
    if (p.k === 'shard') ctx.drawImage(FX.shard[p.i], -p.s / 2, -p.s / 2, p.s, p.s);
    else if (p.k === 'clod') ctx.drawImage(FX.clod[p.i], -p.s / 2, -p.s / 2, p.s, p.s);
    else if (p.own) { const m = CELLS[p.own][p.k]; ctx.drawImage(IMG[p.own], m[0], m[1], m[2], m[3], -m[6] * LK / 2, -m[7] * LK / 2, m[6] * LK, m[7] * LK); }
    else { const own = p.s && p.k !== 'chip', im = own ? 'gear-' + p.s : 'gear-blue', m = A[im][p.k === 'chip' ? 'chip' + p.i : p.k], q = LK * (p.k === 'chip' ? 1.15 * (p.m || 1) : 1) / DD; ctx.drawImage(IMG[im], m[0], m[1], m[2], m[3], -m[6] * q / 2, -m[7] * q / 2, m[6] * q, m[7] * q); }
    ctx.restore(); if (p.by && p.t < 0.2 && p.by.arm && !p.by.fall) { ctx.save(); enter(p.by); puppetArm(p.by, ctx); ctx.restore(); }      // 剛脫手的槍還在手掌後面，手指蓋在槍桿上
  }
  ctx.globalAlpha = 1;
}

// 撞擊手感：四級力道（1 擦過、2 扎實、3 斷槍、4 落馬）。畫面上停多久、推多遠在 SHOCK；STOP 是規則時鐘的停格，維持原值，比賽進行的時間才不會變
const STOP = [0, 0.06, 0.12, 0.17, 0.20], LEAN = [0, 0.13, 0.42, 0.56, 0.84], FLASH = [0, 0.02, 0.06, 0.12, 0.16], BURST = [0, 330, 620, 980, 1200];
const levelOf = o => o.miss ? 0 : o.unh ? 4 : o.brk ? 3 : o.glance ? 1 : 2;
function hitFx(a, d, o) {
  const hp = hitPoint(a, d, o), at = toWorld(hp), da = d.armor, km = da === 'heavy' ? 1.3 : da === 'light' ? 0.75 : 1, n = levelOf(o), still = calm(); o.at = at;
  if (!n) { a.missT = 0; addFloat(d, '落空', '#d8d4cc'); return 0; }
  if (!o.horse) d.lean = Math.max(d.lean || 0, LEAN[n]);
  if (n === 1) { a.glT = 0; d.glHit = 0; SFX.clang(); sparks(at, a.dir, Math.round(13 * km), 0.7); }      // 擦過：火星沿著槍往上刮，人只晃一下
  else {
    SFX.impact(o.brk || o.unh); if (o.zone === 'shield' || o.zone === 'head' || da === 'heavy') SFX.clang(); if (o.unh) SFX.smash(); else if (da === 'light' && o.zone !== 'shield') SFX.thud();
    if (!o.foul) { d.hitT = 0; if (d.shield === 'none') setPose(d, 'none'); }       // 先保持原姿勢被頂得往後折，折到一半才換成中槍的圖（見 update）
    SFX.lance(n);
    sparks(at, a.dir, Math.round([0, 0, 12, 22, 30][n] * km)); if (!J.scar || n > J.scar.n) J.scar = { r: d, on: o.zone === 'shield' && d.shield !== 'none' ? 'shield' : o.zone === 'head' ? 'head' : 'chest', t: 0, n, a: rand(0, 6) };
    // 先讓完整的槍頂住兩格，再碎：看得出是「撞斷的」
    J.later.push({ t: o.brk ? 0.034 : 0, fn() { if (o.brk) { a.broken = true; SFX.crack(); } if (o.brk) splinters(at, a.dir, n); else sparks(at, a.dir, 10); shards(at, a.dir, [0, 0, 5, 9, 16][n]);
      if (o.brk) push(base(at, { k: 'tip', s: a.col, X: at.gx - a.dir * 190, vx: a.dir * rand(40, 190), vy: 900, r: a.dir > 0 ? 0 : Math.PI, vr: -a.dir * rand(6, 9), life: 2.4, g: 1500, ...(a.dir > 0 && jb(a) ? { z: 60 } : 0) })); } });
  }
  if (!still) { J.shake = Math.max(J.shake, SHOCK.shake[n] * km); J.flash = Math.max(J.flash, FLASH[n]); }
  const soft = still ? 0.25 : 1; if (!J.kick || n > J.kick.n) J.kick = { n, dir: a.dir, push: SHOCK.push[n] * soft, zoom: SHOCK.zoom[n] * soft, v: 0 };
  J.hold = Math.max(J.hold, SHOCK.hold[n]); J.level = Math.max(J.level, n); a.jolt = Math.max(a.jolt || 0, n * 0.3); d.jolt = Math.max(d.jolt || 0, n);
  if (!J.burst || BURST[n] > J.burst.s) J.burst = { ...at, t: 0, r: rand(0, 6), s: BURST[n] };
  if (n > 1 && (!J.focus || n > J.focus.n)) J.focus = { ...at, t: 0, n };
  for (const r of [a, d]) for (const x of [-250, 60, 320]) dustAt(r.gx + r.dir * x, r.gz, -r.dir * 420, n, 1.3 + n * 0.5);      // 兩匹馬腳下揚塵
  if (o.unh) d.falling = true;
  addFloat(d, o.horse ? '擊中馬匹 −3' : o.foul ? '違規 −3' : o.pts > 0 ? '+' + o.pts : '0', o.foul ? '#ff6a5a' : a === J.P ? '#ffe28a' : '#ffb3a8'); return STOP[n];
}
// 分數停在挨打那一方的頭盔上方（橫式上面是尖拱，改放在頭盔後方），固定在畫面上，不擋臉也不擋接觸點
function addFloat(d, txt, col) { const h = toPx(d, loc(d, 'head')); J.floats.push(portrait ? { px: h.x - d.fx * 10, py: h.y - 190 * d.ky, txt, col, t: 0, life: 1.9 } : { px: h.x - d.fx * (200 * d.k + 34), py: h.y - 40 * d.ky, out: -Math.sign(d.fx), txt, col, t: 0, life: 1.9 }); }
function label(t, x, y, fs, col, a) { ctx.globalAlpha = a; ctx.font = `700 ${fs}px ${FONT}`; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(4, fs / 6); ctx.strokeStyle = '#0d0a09'; ctx.strokeText(t, x, y); ctx.fillStyle = col; ctx.fillText(t, x, y); ctx.globalAlpha = 1; }
function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalAlpha = 1; if (gl) ctx.clearRect(0, 0, W, H);
  if (!J.P) return;
  drawWorld();
  const P = J.P, O = J.O, gy = (P.sy + O.sy) / 2, gw = W * lerp(0.98, 1.5, C.far);
  ctx.globalAlpha = 0.42 + 0.1 * Math.sin(G.rt * 0.9); ctx.drawImage(FX.glow, W / 2 - gw / 2, gy - gw * 0.72, gw, gw);      // 背後透入的光，只在人物後面
  if (J.sweep < 0) { const q = -J.sweep / 2.2; ctx.save(); ctx.globalAlpha = 0.7 * Math.sin(q * Math.PI); ctx.translate(lerp(-W * 0.8, W * 1.5, q), 0); ctx.transform(1, 0, -0.42, 1, 0, 0); ctx.drawImage(FX.sweep, 0, 0, W * 0.6, H); ctx.restore(); }
  ctx.globalAlpha = 1;
  // 由遠到近：落馬的紅方 → 紅方人馬 → 隔欄 → 藍方人馬。撞擊前紅槍伸過隔欄所以畫在上面；撞擊後兩人錯身，紅方整組退到隔欄後面
  if (G.state === 'title' || !staged()) { drawScene(); drawRail(); return; }      // 主畫面：場地只當背景，中間站的是 home.js 的騎士
  const past = !!G.res;
  drawScene(); drawRush(false); drawPrints(); drawFall(O); drawShadow(O); drawFigure(O); if (past) { drawLance(O); drawHead(O); drawScar(O); } drawParts(true);
  drawRail(); drawShadow(P); drawFigure(P);
  if (!past) drawLance(O); drawLance(P); if (!past) drawHead(O); drawHead(P); drawScar(P); drawFall(P); drawParts(false); drawRush(true); fence(-820, 210 * smooth(0.45, 0.75, G.res ? 0 : C.far));
  if (J.focus) { const b = J.focus, g = proj(b.gx, 0, b.gz), r = Math.hypot(W, H) * 0.8, q = b.t / 0.6; ctx.globalAlpha = (b.n > 2 ? 0.85 : 0.6) * (1 - q * q); const fy = g.y - b.gy * g.k * C.c; ctx.fillStyle = 'rgba(8,6,16,.86)'; ctx.fillRect(0, 0, W, Math.max(0, fy - r)); ctx.fillRect(0, fy + r, W, Math.max(0, H - fy - r)); if (g.x > r) ctx.fillRect(0, fy - r, g.x - r, 2 * r); if (g.x + r < W) ctx.fillRect(g.x + r, fy - r, W - g.x - r, 2 * r); ctx.drawImage(FX.focus, g.x - r, fy - r, 2 * r, 2 * r); ctx.globalAlpha = 1; }      // 四周壓暗，視線落在接觸點
  if (J.burst) { const b = J.burst, g = proj(b.gx, 0, b.gz), k = b.t / 0.5, r = b.s * (0.55 + 0.6 * Math.sqrt(k)) * g.k; ctx.save(); ctx.globalAlpha = (1 - k) * (1 - k); ctx.translate(g.x, g.y - b.gy * g.k * C.c); ctx.rotate(b.r); ctx.drawImage(FX.burst, -r / 2, -r / 2, r, r); ctx.restore();
    if (b.s > 400) { const q = Math.sqrt(k) * b.s * 0.95 * g.k; ctx.globalAlpha = (1 - k) * 0.9; for (const [w, col] of [[26, '#120d0a'], [15, '#ffd06a'], [6, '#fff8df']]) { ctx.lineWidth = w * (1 - k * 0.7) * g.k; ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(g.x, g.y - b.gy * g.k * C.c, q, 0, 7); ctx.stroke(); } ctx.globalAlpha = 1; } }
  if (G.state === 'charge' && !G.res) { drawAim(P, O); drawScout(O); }
  // 遠景時人小，頭上標「你／對手」
  const la = G.res ? smooth(0.55, 0.85, C.far) : 1 - smooth(0.30, 0.45, J.p);
  if (la > 0.01 && !idle()) for (const [r, t, col] of [[P, '你', '#a9cbff'], [O, '對手', '#ffb3a5']]) { const g = r.fall ? proj(r.fall.x, 0, r.fall.z) : null; g ? label(t, g.x, g.y - 330 * g.k - 6, 17, col, la) : label(t, r.sx, r.sy - (r.pose === 'win' ? 900 * r.ky : (r.leg ? 985 : 930) * r.ky) - 12, 17, col, la); }
  if (J.flash > 0.015) { ctx.globalAlpha = Math.min(0.36, J.flash); ctx.fillStyle = '#fff1c8'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  for (const f of J.floats) {
    const g = f.r ? { x: f.r.sx + f.r.fx * 60 * f.r.k, y: f.r.sy - 800 * f.r.ky - 30 - 22 * la } : { x: f.px, y: f.py }, fs = f.fs || (f.txt.length > 2 || f.txt === '落空' ? 30 : 46);
    label(f.txt, clamp(offPost(g.x, f.out), 46, W - 46), Math.max(g.y - (f.r ? 16 : 26) * smooth(0, 0.5, f.t), arch + (portrait ? 14 : 30)), fs, f.col, clamp((f.life - f.t) * 3, 0, 1));
  }
  if (J.wipe < 1) drawWipe();
}
function offPost(x, out) {      // 橫式中間有拱柱：分數字往旁邊讓開，不被柱頭擋住
  const n = portrait ? 1 : Math.max(1, Math.round(W / (H * 0.62))); if (n === 1) return x;
  const i = clamp(Math.round(x * n / W), 1, n - 1), px = i * W / n, d = x - px, m = 34 + H * 0.06; return Math.abs(d) >= m ? x : px + (out || (d === 0 ? (px < W / 2 ? -1 : 1) : Math.sign(d))) * m;
}
function drawWipe() {      // 換邊：一整片斜的花窗光掃過，中段完全蓋住畫面，場景在那一刻對調
  const w = W * 2.9, x = lerp(W * 1.05, -w - W * 0.05, J.wipe); ctx.globalAlpha = 1; ctx.drawImage(FX.wipe, x, 0, w, H);
}
function drawAim(P, O) {
  const t = hitPoint(P, O, null), ttc = timeToContact(), zone = ttc < ZONE_T, k = O.k, y = t.y - wob(P.src, G.t) * 200 * k, r = Math.max(46 * k, 8);
  const ring = (R, col, w) => { const x = t.x;      // 圈心永遠對著盾（瞄準點）
    ctx.strokeStyle = '#0d0a09'; ctx.lineWidth = w + 2.6; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); };
  ctx.globalAlpha = zone ? 1 : 0.8; ring(r, '#ffe08a', 2.6);
  if (zone && G.strikeT === null) ring(r + 330 * k * clamp(ttc / ZONE_T, 0, 1), G.armed ? '#ff6a48' : '#dedbd6', 3.6);
  ctx.globalAlpha = 1;
}


// ---------- 更新：把規則算好的狀態變成鏡頭與動作 ----------
const restPose = r => r.shield === 'none' ? 'none' : 'sit';
const guardPose = r => r.shield === 'none' ? 'none' : r.shield === 'high' ? 'high' : 'lean';
function reset() {      // 換了新的騎士物件＝新的一趟
  if (!TAB) plan(); J.P = mk(G.P, 1); J.O = mk(G.O, -1); J.P.tellK = 1; makePost(J.O.col);
  while (J.S > PER) J.S -= PER; J.S0 = J.S; J.prints = [];
  Object.assign(J, { resT: 0, resR: 0, endT: 0, parts: [], floats: [], burst: null, kick: null, scar: null, later: [], rush: 0, near: 0, flow: 0, v: 0, rate: 0, lastS: J.S, hold: 0, lt: 0, scoutY: 0, p: 0, cp: 0, pt: -1, sep: tab(TAB.sep, 0), x: -SEP0 / 2, ox: SEP0 / 2, run: 0, far: 0, seen: {}, in: false, deep: 0, goal: TAB.run ? TAB.run[TAB.N] : 1, cam0: 0 }); if (!BOTH) { J.S = J.lastS = 0; J.P.q = J.x; J.O.q = -J.ox; } Object.assign(J.cam, { zm: 1, x: 0, up: 0, tilt: 0 });
}
// 命中：規則已經判好，這裡只負責演出
function hit(p, o) {
  const P = J.P, O = J.O; J.resT = J.resR = J.lt = J.hold = J.level = J.deep = 0; J.pt = 0; J.burst = J.focus = J.kick = J.scar = null; J.later = []; J.offQ = -J.sep / 2 + SEP1 / 2; J.v1 = J.v || VMAX; J.felled = !!(p.unh || o.unh); if (BOTH) PASS = planPass(J.v1, J.felled); else { J.cam0 = J.x + (CH.sx - CH.xs(1)) * W / k1; J.x0 = J.x; J.ox0 = J.ox; J.run0 = J.run; PASS = planAfter(J.v1, J.felled, [J.x - J.cam0, J.ox - J.cam0]); }
  if (p.q !== 'late') P.couch = 1; if (o.q !== 'late') O.couch = 1;      // 接觸的瞬間槍一定已經放平
  for (const r of [P, O]) rig(r, 0);
  J.stop = Math.max(hitFx(P, O, p), hitFx(O, P, o)); if (J.level) buzz([0, 25, 60, [90, 25, 70], [160, 30, 110]][J.level]);
  return J.stop;      // 規則時鐘的停格秒數；這時出槍已經判完，不會吃掉玩家的輸入
}
const PT0 = 3.1, done = () => J.lt >= PT0 && J.endT > (G.ff ? 0.02 : 0.25), canSkip = () => J.lt > 0.8;      // 什麼時候算跑完，照原來的時鐘（lt）
function wipe(mid) { J.wipe = 0; J.mid = mid; }      // 花窗光掃過；蓋滿的那一刻換邊並執行 mid
// 衝鋒中的一格。u 以固定步調走到「還剩多少真實時間」的終點：催馬催得好，剩的時間變短，步調就跟著快一點（J.rate，1＝平均），
// 馬速、間距、鏡頭都只看 u 與步調，所以整趟是同一條平順的曲線，兩匹馬也永遠一致
const pace = r => Math.pow(clamp(r, 0.6, 1.5), 0.8);
// 跟拍：你照馬速往前跑。對手開場時也真的往前走；被推出畫面後不用畫，等時間到了再從右側遠處小小地回來（深度與大小由 J.deep 決定），最後一段接回 CH.gap，越近越快
function chaseRide(v, rdt, u) {
  const d = v * rdt, ox = J.ox; J.x += d; J.run += d; J.far += d * farOf(); J.ox -= d * foeGo(u); J.P.q = J.x;
  camera(); const g = proj(0, 0, ZR), px = C.sx + (J.ox - C.cx) * g.k; if (u > 0.1 && (px > W * 1.02 + 480 * g.k || u > 0.5) && !J.in) { J.in = true; J.inAt = G.rt; }      // 已經整匹出了右邊畫面
  if (J.in) {      // 從右側遠處回來：先小小的在右緣，深度、大小一路靠過來，最後一段接回兩人真正的間距
    J.deep = 1 - smooth(0.58, 0.93, u); const q = proj(0, 0, foeZ()), k = q.k * foeS(), X = lerp(lerp(1.03, 0.90, smooth(BACK, BACK + 0.13, u)), 0.86, smooth(0.66, 1, u)) + 480 * k / W * (1 - smooth(BACK - 0.02, BACK + 0.13, u));
    J.ox = lerp(C.cx + (X * W - C.sx) / q.k, J.x + CH.gap(u), smooth(0.80, 1, u));
  }
  J.O.q = -J.ox; J.sep = J.ox - J.x; J.dox = J.ox - ox; J.goal = J.run + (TAB.run[TAB.N] - tab(TAB.run, u));
}
function ride(rdt) {
  const ttc = timeToContact(), left = Math.max(0.02, ttc > ZONE_T ? ttc - ZONE_T + ZONE_T / 0.45 : ttc / 0.45), want = (1 - J.p) / left * RUNT;
  J.rate = J.rate ? lerp(J.rate, want, 1 - Math.exp(-rdt * (left < 0.6 ? 14 : 3))) : want;
  const u0 = J.p, u1 = J.p = Math.min(1, u0 + J.rate / RUNT * rdt), ex0 = tab(TAB.ex, u0), ex1 = tab(TAB.ex, u1), s0 = J.sep; if (BOTH) J.sep = tab(TAB.sep, u1);
  const v = J.v = Math.max(J.v, tab(TAB.v, (u0 + u1) / 2) * pace(J.rate)), dist = v * rdt, own = (s0 - J.sep) / 2 + (s0 + J.sep) / 4 * Math.log(ex0 / ex1); if (BOTH) J.S += Math.max(0, dist - own) * Math.sqrt(ex0 * ex1); else chaseRide(v, rdt, u1);      // 馬跨出去的量，扣掉牠在畫面裡自己前進的，剩下的由地面往後流
  for (const r of [J.P, J.O]) { const q = BOTH || r === J.P ? 1 : foeGo(u1); r.gait = 'run'; stride(r, dist * q, v * q, rdt); }
}
// 被撞得往後挫多少（u）。踩著的蹄子留在原地，所以這段位移也要告訴腿
const recoil = r => { const j = r.jolt || 0, t = G.res ? Math.max(0, J.resR - J.hold * 0.6) : 0; return j >= 1.3 ? 30 * j * Math.min(1, t * 14) * Math.exp(-t * 5.5) : 0; };
function stride(r, dist, v, dt) { const b = recoil(r); r.ph += dist / strideOf(v); dist -= b - (r.back0 || 0); r.back0 = b; if (bones(r)) { r.leg = r.leg || newLeg(r); for (const x of Horse.step(r.leg, dist, v, dt)) hoof(r, x - SX); } else if (r.gait === 'run') footfall(r); }
function update(rdt, dt) {
  if (!J.P || J.P.src !== G.P || J.O.src !== G.O || (J.O.col !== foeCol() && !G.res)) reset();
  const P = J.P, O = J.O, charging = G.state === 'charge'; let vis = dt;
  for (const r of [P, O]) { r.shield = r.src.shield; r.armor = r.src.armor; }
  if (!G.res) {
    if (G.state === 'ready') setPose(P, guardPose(P)); else if (!charging) setPose(P, restPose(P));
    if (charging) {
      const pr = chargeProg(); O.tellK = O.src.tellK; setPose(P, guardPose(P)); if (O.tellK > 0.5) setPose(O, guardPose(O));
      for (const r of [P, O]) { const t = Math.max(r.src.couchTarget, 0.3 * smooth(0.35, 0.8, pr)); r.couch = lerp(r.couch, t, 1 - Math.exp(-dt * (t === 1 ? 30 : 5))); }
      if (!(O.src.dt > 0.1)) O.couch = Math.max(O.couch, smooth(0.15, 0.03, timeToContact()));      // 對手的槍在最後約 0.3 秒看得到放平，不是命中那格忽然變低
      ride(rdt);
    }
  } else if (J.pt >= 0) {
    // 規則這邊的時鐘照舊走（什麼時候能快轉、什麼時候結算），畫面的停格長短不影響它
    { const slow = G.hitStop > 0 || !J.stop ? 1 : lerp(0.38, 1, smooth(0, 0.5, J.resR - J.stop)); J.lt = Math.min(PT0, J.lt + (G.hitStop > 0 ? rdt * 0.03 : rdt * slow)); if (J.lt >= PT0) J.endT += rdt; }
    // 畫面：前六成完全停住（槍頂著、鏡頭往前推），後四成開始鬆動，一放開就是全速，馬繼續往對面跑
    J.resR += rdt; const q = J.hold ? J.resR / J.hold : 2, go = q < 0.6 ? 0.02 : q < 1 ? lerp(0.05, 0.35, (q - 0.6) / 0.4) : 1; dt = vis = rdt * go;
    const t0 = J.pt, t1 = J.pt = Math.min(PASS.T, t0 + (q < 1 ? rdt * go * 0.3 : rdt)), dist = (passAt(PASS.run, t1) - passAt(PASS.run, t0)), v = PASS.vel(t1); J.v = passAt(PASS.cue, t1);
    J.later = J.later.filter(e => J.resR < e.t || (e.fn(), false));
    J.resT += dt; J.S += passAt(PASS.S, t1) - passAt(PASS.S, t0); C.ex = 1;
    if (BOTH) { P.q = passAt(PASS.qP, t1) + J.offQ * Math.exp(-t1 * 6); O.q = passAt(PASS.qO, t1) + J.offQ * Math.exp(-t1 * 6); }
    else { P.q = J.x = J.x0 + passAt(PASS.qP, t1); J.ox = J.ox0 - passAt(PASS.qO, t1); O.q = -J.ox; const w = J.run; J.run = J.run0 + passAt(J.felled ? PASS.pan : PASS.qP, t1); J.far += (J.run - w) * farOf(); const d = J.run - w; J.go = rdt > 0 ? d / rdt : 0; for (const b of [J.burst, J.focus]) if (b) b.gx += d * 0.85; for (const p of J.parts) if (p.go) p.X += d * 0.85 * Math.exp(-p.t * 3.2); }      // 碎木、火光帶著原來的衝勢，不會一出現就被場地帶到你身上
     J.sep = -P.q - O.q;
    for (const r of [P, O]) {
      r.gait = t1 >= PASS.T ? 'stand' : t1 > 1.5 && v < 1000 && !bones(r) ? 'brake' : 'run'; stride(r, dist, v, dt); r.gx = r.dir * r.q;
      const ct = J.resR > J.hold + 0.22 ? 0 : 1; r.couch = lerp(r.couch, ct, 1 - Math.exp(-dt * (ct ? 30 : 6)));
      for (const k of ['hitT', 'glT', 'glHit', 'missT']) if (r[k] >= 0) r[k] += dt;
      if (r.gait === 'brake') { r.skid = (r.skid || 0) - rdt; if (r.skid <= 0) { r.skid = 0.09; for (const d of [-60, 340]) dustAt(r.gx + r.dir * d, r.gz, r.dir * 200, 1, 1.1); } }
      const own = jb(r), won = (own ? t1 >= (J.felled ? Cheer.LATE + (r === O ? 0.25 : 0) : Cheer.FROM) && !(r.hitT >= 0 && r.hitT < 0.6) : t1 >= PASS.T) && !r.falling && (r === P ? G.res.p.pts > G.res.o.pts : G.res.o.pts > G.res.p.pts);
      if (r.falling && !r.fall && r.hitT > 0.16) { r.fall = { sg: r.gx < 0 ? -1 : 1, off: r.gx - r.dir * 60 - J.cam0 - passAt(PASS.pan, t1), x: r.gx - r.dir * 60, z: r.gz, y: 480, vx: r.dir * 620, vy: 640, r: -0.42, n: 0, lie: false }; r.broken = true; }
      else if (won && own) { setPose(r, r.shield === 'none' ? 'none' : 'sit'); if (!r.cheered) { r.cheered = true; cheer(r); } }
      else if (won) { if (!r.noLance) { r.noLance = true; setPose(r, 'win'); toss(r); } }
      else if (r.shield === 'none') setPose(r, 'none'); else if (r.falling || r.hitT >= 0) { if (J.resR > 0.065) setPose(r, r.falling || r.hitT < 0.95 ? 'hit' : 'sit'); } else if (J.resT > 0.35) setPose(r, 'sit');
      const f = r.fall; if (f && f.n < 3) {      // 往後摔到自己那一側的外面：落地、彈一下、滑一段，再躺平。位置記世界座標：鏡頭留在他這裡
        f.vy -= 2300 * dt; if (BOTH) f.x += f.vx * f.sg * dt; else { const both = P.falling && O.falling; f.off = lerp(f.off, r.dir < 0 ? (both ? 430 : 150) : both ? -430 : -190, 1 - Math.exp(-dt * 2.4)); f.x = J.cam0 + passAt(PASS.pan, t1) + f.off; } f.y += f.vy * dt; f.z = lerp(f.z, r.dir > 0 ? -540 : 640, 1 - Math.exp(-dt * 5)); f.vx *= Math.exp(-dt * (f.n ? 3.2 : 1.6));
        f.r = lerp(f.r, f.n ? -1.25 : -0.72, 1 - Math.exp(-dt * 4)); const fl = f.lie ? 0 : 118;
        if (f.y < fl && f.vy < 0) { f.y = fl; f.n++; const x = f.x; for (const d of [-200, 200]) dustAt(x + d, f.z, d, f.n === 1 ? 4 : 2, 1.5); if (f.n === 1) { f.vy = 230; if (!calm()) J.shake = Math.max(J.shake, 9); SFX.fall(); buzz(70); } else if (f.n === 2) { f.lie = true; f.y = 0; f.vy = 60; } }
      }
    }
  }
  if (G.state === 'matchEnd' && !P.encore && P.src === G.P && jb(P) && !P.cheer) { P.encore = true; if (G.scores[0] > G.scores[1]) cheer(P); else if (G.scores[1] > G.scores[0] && jb(O)) cheer(O); }      // 整場贏了，再舉一次
  if (J.wipe < 1) { J.wipe += rdt / 0.46; if (J.mid && J.wipe >= 0.5) { const m = J.mid; J.mid = null; J.flip = !J.flip; m(); return update(0, 0); } }
  J.cp = lerp(J.cp, J.p, 1 - Math.exp(-rdt * 9));      // 鏡頭慢 0.11 秒跟上，進慢動作與起停都不會頓
  for (const r of [P, O]) r.poseT += rdt;
  const dS = G.res ? 0 : BOTH ? Math.max(0, J.S - J.lastS) : charging ? J.v * rdt : 0;      // 塵與土塊先被馬蹄帶著跑一段再落後，不然地面流太快，一出現就離開畫面
  for (const p of J.parts) { p.t += vis; if (dS && (SOFT[p.k] || (!BOTH && p.z > 0))) { const e = 0.9 * Math.exp(-p.t * (p.k === 'puff' ? 1.1 : 0.7)); if (BOTH) p.X -= dS * e; else if (p.z < 0) p.X += dS * e; else p.X += J.dox + dS * (1 - e); } if (p.vz) p.z = Math.max(-2300, p.z + p.vz * vis); p.X += p.vx * vis * (p.k === 'puff' ? Math.exp(-p.t * 2) : 1); p.y += p.vy * vis; p.vy -= p.g * vis; p.r += p.vr * vis; if (p.land && p.y < 14 && p.vy < 0) { p.y = 14; p.vx = p.vy = p.vr = p.g = 0; p.r = Math.round(p.r / Math.PI) * Math.PI + 0.05; } else if (p.y < 6 && p.vy < 0 && !p.vz) { p.y = 6; p.vy *= -0.34; p.vx *= 0.6; p.vr *= 0.5; } }
  J.parts = J.parts.filter(p => p.t < p.life);
  for (const f of J.floats) f.t += rdt; J.floats = J.floats.filter(f => f.t < f.life);
  if (J.burst) { J.burst.t += J.resR < J.hold ? rdt * 0.3 : rdt; if (J.burst.t > 0.5) J.burst = null; }
  if (J.scar && (J.scar.t += vis) > 1.5) J.scar = null;
  if (J.focus) { J.focus.t += J.resR < J.hold ? rdt * 0.4 : BOTH ? rdt : rdt * 4; if (J.focus.t > 0.6) J.focus = null; }
  // 衝刺的程度、地面每格流多少、鏡頭的推與彈回
  // 其他速度線索（草、風線、塵土、圍巾、身體前壓、鏡頭）都看同一個 J.rush，它只由馬速決定，一路慢慢變強
  if (G.res && J.resR >= J.hold && J.pt < 0) J.v = 0; if (G.state !== 'charge') J.v *= Math.exp(-rdt * 6); J.rush = clamp((J.v / VTOP - 0.05) / 0.95, 0, 1); J.near = lerp(J.near, J.rush, 1 - Math.exp(-rdt * (G.res ? 2.2 : 8)));
  if (rdt > 0) { const f = BOTH ? clamp(Math.abs(J.S - J.lastS) / rdt / 60, 0, 220) : J.v / 60; J.flow = J.S < J.lastS ? J.flow : f; J.lastS = J.S; }
  if (J.kick) { const K = J.kick, on = J.resR < J.hold + 0.03; K.v = lerp(K.v, on ? 1 : 0, 1 - Math.exp(-rdt * (on ? 34 : 7.5))); }
  J.shake *= Math.exp(-rdt * (J.resR < J.hold ? 4 : 8)); J.flash *= Math.exp(-rdt * 5.5); J.sweep -= rdt; if (J.sweep < -2.2) J.sweep = rand(5, 9);
  // 地面線跟著按鈕區的高度走：選目標時按鈕多、地面高一點；衝鋒時降下來
  const gy = goalY(); { const w = 5; let h = Math.min(rdt, 0.05); groundV += (w * w * (gy - groundY) - 2 * w * groundV) * h; groundY += groundV * h; if (Math.abs(gy - groundY) < 0.3 && Math.abs(groundV) < 3) { groundY = gy; groundV = 0; } }      // 有慣性地移過去：起步、停下都是慢的
  // 鏡頭的附加動作：撞擊短推、結束略拉遠、面板出現時整體上移
  let zm = 1, x = 0, up = 0, tilt = 0; const ended = G.state === 'result' || G.state === 'matchEnd' || G.state === 'turn';
  if (G.res) {
    const h = O.hitT >= 0 ? O : P.hitT >= 0 ? P : null; if (J.resR < J.hold + 0.3 && h) x = P.hitT >= 0 && O.hitT >= 0 ? 0 : -h.dir * (h.falling ? 125 : 70);      // 挨打的人往外仰：鏡頭跟過去，頭盔才不會出框
    if (ended) up = Math.max(0, proj(0, 0, !portrait && H < 480 ? 180 : -620).y + J.cam.up - (UI.panelTop() - 10));      // 面板不蓋住跑道與落馬的人
  }
  const c = J.cam, hitting = G.res && J.resR < J.hold + 0.3 && (P.hitT >= 0 || O.hitT >= 0), st = G.state + !!G.res + !!hitting; if (c.st !== st) { c.st = st; c.q = 0; } c.q = lerp(c.q, 1, 1 - Math.exp(-rdt * 3));      // 換段落時軟起步
  const k = 1 - Math.exp(-rdt * (hitting ? 12 : 5 * c.q)); c.zm = lerp(c.zm, zm, k); c.x = lerp(c.x, x, k); c.up = lerp(c.up, up, k); c.tilt = lerp(c.tilt, tilt, k);
  camera(); for (const r of [P, O]) { if (r.gait === 'stand' && bones(r) && r.leg && (!G.res || J.resR > J.hold)) for (const x of Horse.step(r.leg, 0, 0, rdt)) hoof(r, x - SX); rig(r, rdt); } aimLance(P, O, rdt); aimLance(O, P, rdt); tails(P, rdt); tails(O, rdt);
}
// 催馬回饋：字浮在自己頭上
function spurFx(ok) { J.floats = J.floats.filter(f => !f.r); J.floats.push({ r: J.P, txt: ok ? '穩！' : '亂步', col: ok ? '#ffe28a' : '#ff8a78', fs: 20, t: 0, life: 0.55 }); }

// ---------- 版面與載入 ----------
let laidOut = false;
const goalY = () => G.state === 'title' && UI.panelTop() > 60 ? UI.panelTop() - (portrait ? 26 : 14) : idle() ? H * (portrait ? 0.80 : 0.82) : portrait ? (G.res && G.state !== 'charge' ? groundY : UI.panelTop() - clamp(H * 0.035, 14, 34)) : G.state === 'ready' ? UI.panelTop() - 6 : H - SA.b - 46;
function layout() {
  if (!J.ready) return; const d = window.devicePixelRatio || 1; gdpr = Math.min(d, J.lowQ ? 1 : 2);
  gc.width = Math.round(W * gdpr); gc.height = Math.round(H * gdpr);
  // 花窗框固定在畫面上：上段靠上、下段靠下、兩側細邊拉長；只在改變尺寸時畫一次。橫式用三扇拱並排
  const F = A.frame, n = portrait ? 1 : Math.max(1, Math.round(W / (H * 0.62))), w = W / n, k = w / F[0], cut = F[2] + 140, oy = Math.min(0, H * (portrait ? 0.315 : 0.30) - F[2] * k), y1 = cut * k + oy, by = portrait ? F[3] - 8 : F[1] - 150, y2 = H - (F[1] - by) * k, q = Math.min(d, 2.5);
  fc.width = Math.round(W * q); fc.height = Math.round(H * q); const x = fc.getContext('2d'); x.scale(fc.width / W, fc.height / H); x.imageSmoothingQuality = 'high';
  for (let i = 0; i < n; i++) {
    x.save(); x.translate(i * w, 0); x.drawImage(IMG.frame, 0, 0, F[0], cut, 0, oy, w, cut * k); x.drawImage(IMG.frame, 0, by, F[0], F[1] - by, 0, y2, w, H - y2);
    for (const sx of [0, F[0] - 44]) if (n === 1 || (sx ? i === n - 1 : i === 0)) x.drawImage(IMG.frame, sx, cut, 44, F[3] - 8 - cut, sx * k, y1, 44 * k, y2 - y1); x.restore();
  }
  const g = x.createLinearGradient(0, H * 0.72, 0, H); g.addColorStop(0, 'rgba(7,7,11,0)'); g.addColorStop(1, 'rgba(7,7,11,.7)'); x.fillStyle = g; x.fillRect(0, H * 0.72, W, H);
  arch = F[2] * k + oy; plan(); if (!laidOut || W0 !== W) { groundY = goalY(); groundV = 0; laidOut = true; W0 = W; }
}
async function load(tick) {      // 已經載好的不重抓；有一張失敗就丟出去，由載入畫面顯示重試
  await Promise.all(NAMES.map(async k => { if (IMG[k]) return; IMG[k] = await Skin.pic(k); tick(); }));
}
fetch1('scene').catch(() => { /* 場景小物沒載到：照樣能玩，只是少了旗桿與帳篷 */ });
function init() {
  makeFx(); makeWipe(); makeSky(); initGL(); J.ready = true;
  for (const c of [...FX.shard, ...FX.tuft, ...FX.clod, FX.puff, FX.burst, FX.focus, FX.sweep, FX.glow, FX.shadow, FX.post, FX.wipe]) ctx.drawImage(c, 0, 0);
  if (IMG.scene) ctx.drawImage(IMG.scene, 0, 0); ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(60, 60, 40, 0, 7); ctx.moveTo(5, 5); ctx.lineTo(30, 20); ctx.stroke(); ctx.lineCap = 'butt';      // 撞擊用的特效也先畫一次，才不會在接觸那一格卡住
  for (const k of NAMES) ctx.drawImage(IMG[k], 0, 0);      // 暖機：解碼與上傳都發生在載入畫面底下
}
return { set field(f) { field = f; }, NAMES, IMG, J, C, sheets, has, want, fetch: fetch1, load, init, layout, update, draw, hit, done, canSkip, wipe, spurFx, portraitOn, calm, shake(v) { J.shake = calm() ? 0 : v; } };
})();
