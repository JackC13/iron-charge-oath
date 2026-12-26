// 馬的骨架（m6.4k）。零件由 tools/joust-rig.py 產生（assets/horse-rig-*.webp、horse-rig.js），每件只平移和轉動，骨頭長度固定。
// 動作的依據是 Muybridge《Animal Locomotion》（1887，公有領域）：走＝圖版 589、小跑＝591、慢跑＝617、奔跑＝626，逐格讀出每條腿的關節。
// 慢跑和奔跑的四條腿各有自己的曲線：先導腿（近側）伸得遠、踩得久，後隨腿（遠側）收得早。換步態只在一輪步伐之內完成，不會長時間停在兩種步態中間。
// 每條腿的時間 g：0→1 踩在地上，1→2 在空中。踩地時蹄尖鎖在地上、馬往前多少它就退多少；
// 腿搆不到時：先多提腳跟，還不夠就提早離地，在空中就把蹄子收近，骨頭不拉長、零件不分開（tools/joust-check.js 逐格檢查）。
// 尺寸：肩到臀約 565u＝1.6 公尺；真馬奔跑每秒約 15 公尺＝5300u，一輪約 6.5 公尺。馬速要照這個走，腿才擺得自然。
const Horse = (() => {
const D = window.HORSE_RIG;
if (!D || D.v !== 2) return null;
const N = 24, TAU = Math.PI * 2, VTOP = 5300;
// 角度單位 0.01 弧度，0＝朝前、1.57＝朝下。前腿 f：前臂、管骨、球節到蹄尖、肘前後擺（u）。後腿 h：飛節在髖關節的哪裡（x、y，u）、管骨、球節到蹄尖。T＝後隨、L＝先導
const GAITS = { GALLOP: { fT: [[112,121,133,145,157,166,176,190,196,207,217,226,225,216,194,171,144,104,64,45,41,47,55,79], [96,112,126,138,150,161,173,183,196,206,213,223,252,292,328,328,307,267,221,179,141,103,82,85], [67,57,50,50,50,69,80,78,108,125,151,185,242,300,344,372,379,351,290,215,149,103,70,57], [68,53,43,32,22,12,3,-8,-15,-24,-29,-34,-39,-49,-68,-67,-52,-38,-23,5,35,44,42,53]], fL: [[103,125,141,152,165,176,185,197,203,212,215,218,208,193,171,138,99,68,53,44,39,42,58,80], [99,115,130,144,158,173,188,203,216,230,242,251,277,310,333,317,277,232,197,172,139,105,85,83], [53,42,37,38,37,48,69,79,118,152,190,218,270,339,386,410,391,328,247,176,139,102,60,49], [66,46,25,2,-19,-38,-53,-75,-81,-95,-93,-84,-78,-82,-80,-62,-33,0,39,66,86,95,89,80]], hT: [[82,51,21,-8,-34,-56,-78,-103,-116,-136,-154,-167,-172,-173,-171,-163,-150,-132,-104,-68,-18,42,85,96], [242,244,247,242,242,233,228,222,216,211,210,206,193,175,151,126,115,120,136,159,184,207,216,223], [90,98,106,115,125,135,146,156,168,180,192,204,216,231,244,236,194,138,98,72,56,51,56,71], [51,47,42,41,37,44,50,48,80,91,111,148,221,292,317,316,297,254,204,161,127,99,80,65]], hL: [[104,70,38,10,-17,-41,-68,-93,-107,-130,-144,-160,-165,-164,-151,-144,-134,-118,-95,-54,-4,49,96,115], [234,234,231,229,225,220,218,214,210,209,204,202,190,170,131,106,107,125,144,166,187,200,212,223], [71,80,89,100,111,124,136,148,163,177,192,208,225,237,231,206,164,118,83,61,43,32,32,50], [56,47,37,34,35,51,45,53,86,100,135,167,231,311,349,318,278,234,186,150,122,98,71,55]] },
  CANTER: { fT: [[116,127,135,144,153,162,170,179,189,188,195,195,185,178,164,151,137,122,111,103,95,95,100,106], [114,123,132,141,150,158,167,175,184,193,202,211,217,226,230,226,224,213,192,172,152,132,112,106], [68,77,77,77,77,76,87,92,99,138,162,198,232,276,298,299,299,291,272,243,205,150,91,63], [30,29,20,11,4,-4,-8,-14,-19,-23,-28,-32,-30,-34,-26,-11,6,22,27,31,33,34,34,32]], fL: [[101,112,124,135,146,153,160,166,162,167,165,161,156,146,120,99,84,75,71,69,70,77,81,90], [103,103,114,124,135,146,156,167,174,185,193,198,203,210,218,218,203,185,173,157,138,123,106,101], [70,63,62,62,62,69,75,86,117,133,163,200,233,254,263,268,263,254,238,214,175,135,96,78], [37,38,28,19,9,-1,-12,-21,-24,-34,-38,-37,-33,-31,-33,-29,-14,7,19,28,32,32,35,37]], hT: [[-1,-2,-14,-30,-56,-80,-103,-122,-139,-150,-165,-180,-173,-176,-167,-155,-143,-129,-117,-96,-76,-53,-25,-8], [204,206,206,205,208,206,200,191,185,181,176,172,169,168,160,150,138,141,138,147,155,165,182,196], [107,110,116,123,130,137,145,154,161,165,171,176,176,179,176,168,159,144,129,119,109,102,102,105], [87,88,87,84,78,79,85,91,101,122,136,154,192,229,257,263,266,246,235,203,172,137,104,91]], hL: [[47,29,16,-3,-21,-40,-54,-68,-83,-88,-96,-99,-89,-84,-72,-62,-45,-19,4,28,42,53,62,62], [204,202,203,200,196,192,191,189,187,186,185,182,176,169,162,161,163,168,174,181,185,191,198,202], [95,104,114,122,130,137,146,154,163,163,166,165,159,157,151,136,122,108,92,77,66,67,75,85], [69,67,62,63,66,67,79,92,104,132,156,181,185,201,200,191,177,160,140,120,100,85,78,74]] },
  TROT: { f: [[93,109,125,138,149,158,168,180,193,203,209,211,203,180,147,114,78,47,26,21,30,48,65,80], [97,108,118,128,139,152,164,176,187,198,210,224,246,277,297,289,258,216,180,148,117,91,80,84], [48,44,37,33,30,31,35,44,60,88,126,173,233,298,328,337,334,316,272,211,138,63,38,41], [41,38,25,13,-2,-16,-26,-32,-36,-38,-41,-41,-33,-23,-10,6,21,28,28,32,34,33,26,30]], h: [[23,4,-23,-49,-74,-95,-117,-135,-154,-163,-173,-175,-176,-185,-183,-170,-152,-140,-126,-101,-71,-38,-4,20], [239,243,240,232,225,219,212,209,205,204,204,202,196,183,170,154,137,125,135,157,168,177,195,221], [77,92,106,119,133,144,156,165,174,185,198,209,218,212,200,185,163,130,101,79,69,66,67,68], [60,47,35,31,26,33,39,56,72,110,147,191,234,277,306,299,256,214,184,161,140,112,81,65]] },
  WALK: { f: [[101,112,123,134,145,153,161,169,178,186,193,192,188,165,149,128,107,94,80,76,71,76,81,91], [123,127,132,140,148,156,164,172,179,184,189,196,201,200,199,202,206,198,191,175,159,149,139,131], [103,96,89,83,78,79,82,91,103,110,118,146,178,209,245,249,266,250,238,217,196,166,135,119], [22,23,22,17,10,4,-1,-3,-3,2,10,14,14,-5,-23,-17,-18,-15,-11,-5,1,6,11,17]], h: [[-26,-37,-56,-77,-97,-115,-130,-142,-150,-157,-152,-145,-147,-148,-149,-152,-138,-128,-111,-96,-75,-55,-39,-26], [207,215,217,214,209,204,200,197,193,188,182,178,176,173,166,160,157,152,157,161,170,181,190,199], [116,123,129,135,141,147,152,156,157,156,158,160,152,144,133,122,112,101,95,88,87,89,97,107], [78,72,71,72,73,75,81,96,121,160,172,178,220,249,238,241,205,173,154,132,119,107,96,86]] } };
// 速度 → 每秒幾輪步伐、一隻腳踩著時馬前進多少。步幅＝速度÷步頻
const line = (P, v) => { for (let i = 1; i < P.length; i++) if (v <= P[i][0] || i === P.length - 1) { const a = P[i - 1], b = P[i]; return a[1] + (b[1] - a[1]) * Math.min(1.2, (v - a[0]) / (b[0] - a[0])); } };
const FREQ = [[0, 0.42], [200, 0.62], [500, 0.92], [900, 1.3], [1600, 1.55], [2100, 1.75], [3000, 1.95], [5300, 2.32], [7200, 2.6]];
// 四隻腳（近後、近前、遠後、遠前）各自踩著時馬前進多少，照圖版量：奔跑的先導前腿踩得最久
const SWEEP = [[300, 290, 300, 290], [350, 350, 350, 350], [460, 480, 460, 440], [525, 565, 505, 465]];
const freq = v => line(FREQ, v), strideOf = v => Math.max(v, 1) / freq(v);
const GROUND = 784, LIFT = 46, SINK = 40, SLIDE = 0.75, SEAT = [520, 306];      // LIFT＝新的腿比較長，整匹馬抬高多少
// 四隻腳：近後、近前、遠後、遠前。root＝髖／肘在馬身上的位置，stand＝站著時蹄尖的位置
const LEG = [
  { k: 'h', near: 1, root: [322, 386], stand: 300 }, { k: 'f', near: 1, root: [716, 512], stand: 736 },
  { k: 'h', near: 0, root: [334, 393], stand: 392 }, { k: 'f', near: 0, root: [730, 508], stand: 806 }];
const [L1, L2, LP, LT] = D.f.seg, [M1, M2, M3, MP, MT] = D.h.seg, BONE = { f: { p: LP, t: LT }, h: { p: MP, t: MT } };
// 落地的先後（一輪＝1）：走四拍；小跑對角兩拍；慢跑三拍（遠後→近後＋遠前→近前→騰空）；奔跑四拍（遠後→近後→遠前→近前→騰空）
const BEAT = [[0, 0.25, 0.5, 0.75], [0, 0.5, 0.5, 1], [0.08, 0.25, 0.75, 1.01], [0, 0.345, 0.865, 1.135]], ROLE = ['L', 'L', 'T', 'T'];
const UP = [700, 1650, 2900], DOWN = [560, 1350, 2500];      // 走→小跑→慢跑→奔跑在哪個馬速換；減速時晚一點才換回來，才不會在邊界來回跳
const wrap = x => x - Math.floor(x), mixOf = w => ({ w, walk: w[0], trot: w[1], can: w[2], run: w[3] + 0.5 * w[2], gal: w[3] });
const sum4 = (w, f) => { let s = 0; for (let k = 0; k < 4; k++) if (w[k]) s += w[k] * f(k); return s; };
const beats = m => ROLE.map((_, i) => sum4(m.w, k => BEAT[k][i]));
// 換步態：看馬速決定該用哪一種，然後在一輪步伐之內換完（換的時候不再改主意）
function shift(h, v, dph) {
  let k = h.to; if (h.s >= 1) { while (k < 3 && v > UP[k]) k++; while (k > 0 && v < DOWN[k - 1]) k--; if (k !== h.to) { h.from = h.to; h.to = k; h.s = 0; } }
  h.s = Math.min(1, h.s + dph); const e = smooth(0, 1, h.s), w = [0, 0, 0, 0]; w[h.from] += 1 - e; w[h.to] += e; return h.m = mixOf(w);
}
const TAB = GAITS.GALLOP && [GAITS.WALK, GAITS.TROT, GAITS.CANTER, GAITS.GALLOP].map(g => LEGK().map(([k, r]) => g[k + r] || g[k]));
function LEGK() { return [['h', 'L'], ['f', 'L'], ['h', 'T'], ['f', 'T']]; }
const at = (T, g) => { const x = wrap(g / 2) * N, i = Math.floor(x), t = x - i, p = T[(i + N - 1) % N], a = T[i % N], b = T[(i + 1) % N], c = T[(i + 2) % N]; return a + t * ((b - p) / 2 + t * (p - 2.5 * a + 2 * b - c / 2 + t * ((c - p) / 2 + 1.5 * (a - b)))); };
const curve = (m, i, c, g) => sum4(m.w, k => at(TAB[k][i][c], g));
const spin = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)], about = (p, c, a) => { const q = spin(p[0] - c[0], p[1] - c[1], a); return [c[0] + q[0], c[1] + q[1]]; };
const fresh = (off = 0) => ({ ph: 0.44 + off, v: 0, dy: -LIFT, body: 0, hip: 0, neck: 0, flow: 0, t: 0, still: 1, slide: 0.35, air: 0, from: 0, to: 0, s: 1, m: mixOf([1, 0, 0, 0]), root: LEG.map(l => l.root), feet: LEG.map(l => ({ x: l.stand, y: 0, down: true, g: 0.45, q: 0, x0: 0, e0: [0, 0], y0: 0, front: l.stand, res: [0, 0, 0, 0, 0] })) });
// 球節以下：h＝球節到蹄尖的方向。回傳 [從球節到蹄尖的向量, 繫的轉角, 蹄的轉角]。踩著時蹄底平貼，腳跟離地後才繞蹄尖轉
const REST = 0.93, BLADE = 205;      // BLADE＝肘離肩胛上緣轉軸多遠：前腿整條從肩膀擺，不是從布底下滑出來
function lower(k, h, g) {
  const B = BONE[k], down = g <= 1, a = (h - REST) * 0.92; let t = h - REST; if (t < 0) t = down ? 0 : t * 0.6 * (1 - smooth(1.7, 2, g)); if (down) t *= smooth(0.45, 0.62, g);
  const al = B.p[1] + Math.max(a, -0.62), c = [B.p[0] * Math.cos(al), B.p[0] * Math.sin(al)], e = B.t[1] + t; return [[c[0] + B.t[0] * Math.cos(e), c[1] + B.t[0] * Math.sin(e)], al - B.p[1], t];
}
// 一條腿在時間 g 的樣子（還沒對到地面）
function pose(h, i, g) {
  const l = LEG[i], m = h.m, r = h.root[i], still = h.still * (g <= 1 ? 1 : 1 - Math.sin(Math.PI * (g - 1)));
  if (l.k === 'f') { const a = curve(m, i, 0, g) / 100, c = lerp(curve(m, i, 1, g) / 100, 1.62, still), w = lower('f', lerp(curve(m, i, 2, g) / 100, REST, still), g), q = curve(m, i, 3, g) * h.slide / BLADE, e = [r[0] + BLADE * Math.sin(q), r[1] - BLADE * (1 - Math.cos(q))]; return { e, c, w, toe: [e[0] + L1[0] * Math.cos(a) + L2[0] * Math.cos(c) + w[0][0], e[1] + L1[0] * Math.sin(a) + L2[0] * Math.sin(c) + w[0][1]] }; }
  const c = lerp(curve(m, i, 2, g) / 100, 1.57, still), w = lower('h', lerp(curve(m, i, 3, g) / 100, REST, still), g), x = curve(m, i, 0, g), y = curve(m, i, 1, g); return { c, w, toe: [r[0] + x + M3[0] * Math.cos(c) + w[0][0], r[1] + y + M3[0] * Math.sin(c) + w[0][1]] };
}
const straight = (e, f, y) => { const L = (L1[0] + L2[0]) * 0.998, x = f[0] - e[0]; return clamp(f[1] - Math.sqrt(Math.max(0, L * L - x * x)), y - 62, y + 34); };      // 踩著時前腿是直的：肘的高低由腿長決定，胸腔掛在兩片肩胛之間上下
// 走一格：dist＝馬相對地面前進多少，v＝速度，dt＝真實秒數。回傳這一格著地的蹄子（馬身座標 x）
function step(h, dist, v, dt) {
  const st = strideOf(v), land = [], idle = v < 25; h.v = v; h.t += dt; h.still = 1 - smooth(20, 320, v); h.slide = lerp(0.35, SLIDE, smooth(200, 1200, v));
  const busy = h.feet.some((f, i) => !f.down || Math.abs(f.x - LEG[i].stand) > 14), dph = idle ? (busy ? dt * 1.1 : 0) : Math.max(dist / st, 0); h.ph += dph; const m = shift(h, v, dph), off = beats(m); frame(h, off, m, v, dt); const fade = Math.exp(-dt * 13);
  h.feet.forEach((f, i) => {
    const l = LEG[i], SL = sum4(m.w, k => SWEEP[k][i]), duty = clamp(SL / st, 0.12, 0.64), p = wrap(h.ph - off[i]), A = pose(h, i, 2), Z = pose(h, i, 1), mid = (A.toe[0] + Z.toe[0]) / 2, gy = GROUND - h.dy, front = Math.min(lerp(l.stand, mid + Math.min(SL, st * duty) / 2, smooth(0, 240, v)), ahead(h, i, A) - 10);
    const was = f.down, pre = joints(h, i).map((v, j) => v + f.res[j]), keep = () => { f.res = joints(h, i).map((v, j) => pre[j] - v); };
    const lift = () => { f.down = false; f.lp = p; f.x0 = f.x; f.p0 = p >= 0.93 ? duty : p; f.q = 0; f.e0 = [f.x - Z.toe[0], gy - f.y - Z.toe[1]]; f.y0 = f.ey || 0; };
    if (f.down) {
      f.x -= dist; f.g = clamp(p > 0.97 ? 0 : p / duty, 0, 1); const far = f.x < mid - SL / 2 - 10;      // 換步態時節拍往後挪，腿也不能拖過正常離地的地方
      if ((p >= duty && p < 0.93 && (!idle || Math.abs(f.x - l.stand) > 14)) || (far && dph > 0)) lift();
    }
    if (!f.down) {
      const q = p < f.lp - 0.5 ? 1 : clamp((p - f.p0) / (1 - f.p0), f.q, 1); f.q = q;
      if (q >= 1 && p < 0.5) { f.down = true; f.g = clamp(p / duty, 0, 1); f.x = front - (idle ? 0 : p * st); f.y = 0; if (dph > 0) land.push(f.x); }
      else {
        const go = smooth(10, 240, v), P = pose(h, i, 1 + q), a = 1 - smooth(0, 0.36, q), b = smooth(0.62, 1, q), z = [P.toe[0] + f.e0[0] * a + (front - A.toe[0]) * b, P.toe[1] + f.e0[1] * a + (gy - A.toe[1]) * b], up = Math.min(1, Math.sin(Math.PI * q) * 3) * 5; f.g = 1 + q; f.front = front; f.x = Math.min(lerp(lerp(f.x0, front, smooth(0, 1, q)), z[0], go), Math.max(f.x0, front) + lerp(8, 120, smooth(300, 1300, v))); f.y = Math.max((gy - z[1]) * lerp(0.55, 1, go), up);      // 剛起步、快停下時只挪一小步
      }
    }
    if (was !== f.down) { keep(); if (f.down && l.k === 'f') f.res[1] = 0; } else f.res = f.res.map((v, j) => v * (j === 1 && f.down ? fade ** 9 : fade));      // 一踩實前腿就要撐直，肘的高低回得快
    f.lp = p; let R = reach(h, i);
    if (f.down && R.far && !was) { f.x += R.dx; R = reach(h, i); if (R.far) f.x += R.dx * 1.5; R = reach(h, i); }      // 剛要落地：落點收近一點
    if (f.down && R.far) { lift(); f.g = 1; keep(); R = reach(h, i); }      // 踩著但搆不到了：提早離地
    for (let n = 0; n < 3 && !f.down && R.far; n++) { f.x += R.dx; f.y -= R.dy; R = reach(h, i); }      // 在空中：整隻蹄子往身體收
  });
  h.air = h.feet.every(f => !f.down) ? 14 * m.run + 8 * m.trot : 0; return land;
}
// 身體：幅度和先後也照圖版量。奔跑時騰空那刻臀最高、頭抬起，前腳落地時頭往下往前伸；小跑一輪上下兩次；走路時頭點兩下
function frame(h, off, m, v, dt) {
  const f = h.ph - off[2], W = c => Math.cos(TAU * (f - c)), r = m.run, go = smooth(60, 500, v), k = 1 - Math.exp(-dt * 30);
  const q = m.can, P = m.gal + 0.25 * q;      // P：奔跑的份量；q：慢跑，前後像搖椅
  const dy = -20 * P * W(0.78) - 13 * q * W(0.74) - 17 * m.trot * (1 - q) * Math.cos(TAU * 2 * (f + 0.07)) - 5 * m.walk * go * Math.cos(TAU * 2 * (f + 0.12)), th = 0.078 * P * W(0.78) + 0.064 * q * W(0.80) + 0.012 * m.walk * go * Math.sin(TAU * 2 * f);
  const hip = -0.185 * P * W(0.93) - 0.11 * q * W(0.95) + 0.028 * m.trot * (1 - q) * Math.cos(TAU * 2 * (f + 0.05)), neck = 0.17 * r - 0.235 * P * W(0.80) - 0.17 * q * W(0.82) - 0.5 * th + 0.085 * m.walk * go * Math.cos(TAU * 2 * (f + 0.2)) + 0.03 * m.trot * (1 - q) * Math.cos(TAU * 2 * f);
  h.dy = lerp(h.dy, dy - LIFT + SINK * r + 14 * m.trot + 6 * m.walk * go, k); h.body = lerp(h.body, th, k); h.hip = lerp(h.hip, hip, k); h.neck = lerp(h.neck, neck, k); h.flow = lerp(h.flow, clamp(v / VTOP, 0, 1.2), 1 - Math.exp(-dt * 4)); h.root = roots(h);
}
// 大腿只畫在馬衣邊線以內（布會蓋住它）；遠側的還要藏在肚子後面
const FLANK = [[226, 470], [244, 452], [262, 400], [275, 330], [320, 250], [1000, 250], [1000, 1100], [226, 1100]], FLANK_FAR = [[226, 470], [244, 452], [262, 400], [275, 330], [320, 250], [1000, 250], [1000, 484], [226, 500]];
const LOIN = [430, 300], WITHER = [716, 290];      // 臀繞腰轉、頭頸繞鬐甲前面轉
const roots = h => LEG.map(l => about(l.k === 'h' ? about(l.root, LOIN, h.hip) : l.root, SEAT, h.body));
const tri = (a, b, l1, l2, side) => { let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; const D_ = clamp(d, Math.abs(l1 - l2) + 6, l1 + l2 - 0.1), t = Math.atan2(dy, dx) + side * Math.acos(clamp((l1 * l1 + D_ * D_ - l2 * l2) / (2 * l1 * D_), -1, 1)); return [a[0] + l1 * Math.cos(t), a[1] + l1 * Math.sin(t)]; };
// 腿搆不搆得到：骨頭全部伸直也只有這麼長（後腿留一點，飛節才不會打直）。球節離髖／肘太遠時，先繞蹄尖多提一點腳跟；提到底還不夠，far＝1，dx、dy＝蹄子要往身體收多少
const REACH = { f: (L1[0] + L2[0]) * 0.998 + 0.05, h: M1[0] + M2[0] + M3[0] - 7 }, HEEL = 1.1, GIVE = 24;
function reach(h, i) {
  const l = LEG[i], f = h.feet[i], B = BONE[l.k], [ex0, ey0, c3, al, t] = joints(h, i).map((v, j) => v + f.res[j]), toe = [f.x, GROUND - h.dy - f.y], a = B.p[1] + al, b = B.t[1] + t, max = REACH[l.k]; let ex = ex0, ey = ey0;
  const ux = -B.t[0] * Math.cos(b) - B.p[0] * Math.cos(a), uy = -B.t[0] * Math.sin(b) - B.p[0] * Math.sin(a);
  if (l.k === 'f') { const x = toe[0] + ux - ex, y = toe[1] + uy - ey, d = Math.hypot(x, y), s = clamp(d - max, 0, GIVE) / (d || 1); ex += x * s; ey += y * s; }      // 前腿：肩胛先跟過去一點（肘藏在馬衣底下）
  const rx = ex - toe[0], ry = ey - toe[1]; let d = Math.hypot(rx - ux, ry - uy), tip = 0;
  if (d > max) {
    const u = Math.hypot(ux, uy), r = Math.hypot(rx, ry), gap = Math.atan2(ux * ry - uy * rx, ux * rx + uy * ry), need = Math.acos(clamp((u * u + r * r - max * max) / (2 * u * r), -1, 1));
    if (gap > 0) tip = clamp(gap - need, 0, Math.max(0, HEEL - t));
  }
  const [vx, vy] = spin(ux, uy, tip), fx = toe[0] + vx - ex, fy = toe[1] + vy - ey; d = Math.hypot(fx, fy); const min = l.k === 'f' ? Math.abs(L1[0] - L2[0]) + 7 : 0, far = d > max + 0.01 || d < min, s = far ? ((d < min ? min : max) - d) / (d || 1) : 0;      // 太近（折到底）也算搆不到
  return { e: [ex, ey], c3, al: al + tip, t: t + tip, toe, far, dx: fx * s, dy: fy * s, tip };
}
// 落地時蹄尖最遠能放到哪裡
function ahead(h, i, A) { const k = LEG[i].k, r = h.root[i], x = k === 'f' ? A.e[0] : r[0], y = r[1] + (k === 'f' ? 34 : 0), v = A.w ? A.w[0] : [0, 0], dy = GROUND - h.dy - v[1] - y; return x + v[0] + Math.sqrt(Math.max(0, REACH[k] ** 2 - dy * dy)); }
// 由蹄尖往上算回每個關節。前腿回傳 [肘, 腕, 球節, 蹄冠]，後腿 [髖, 膝, 飛節, 球節, 蹄冠]，最後是繫、蹄的轉角
function solve(h, i) {
  const l = LEG[i], B = BONE[l.k], { e, c3, al, t, toe, far, dx, dy } = reach(h, i), a = B.p[1] + al, b = B.t[1] + t;
  if (far) { toe[0] += dx; toe[1] += dy; }
  const cor = [toe[0] - B.t[0] * Math.cos(b), toe[1] - B.t[0] * Math.sin(b)], fet = [cor[0] - B.p[0] * Math.cos(a), cor[1] - B.p[0] * Math.sin(a)];
  if (l.k === 'f') return [e, tri(e, fet, L1[0], L2[0], -1), fet, cor, al, t];
  const max = M1[0] + M2[0] - 1; let k = [fet[0] - M3[0] * Math.cos(c3), fet[1] - M3[0] * Math.sin(c3)]; const q = Math.hypot(k[0] - e[0], k[1] - e[1]), min = Math.abs(M1[0] - M2[0]) + 7; if (q > max || q < min) k = tri(e, fet, q > max ? max : min, M3[0], 1);
  return [e, tri(e, k, M1[0], M2[0], -1), k, fet, cor, al, t];
}
// 一條腿現在的 [肘或髖 x, y, 後腿管骨角度, 繫的轉角, 蹄的轉角]。踩地和騰空各有算法，切換那一格的差值存進 f.res，再很快淡掉，關節才不會跳
function joints(h, i) {
  const f = h.feet[i], r = h.root[i], P = pose(h, i, f.g), w = P.w; if (LEG[i].k === 'h') return [r[0], r[1], P.c, w[1], w[2]];
  const y = r[1], F = (x, w_) => [x - w_[0][0], GROUND - h.dy - w_[0][1]];
  // 踩著時：連同還沒淡掉的繫部差值一起算，腿才真的撐直（差一點點，膝就會明顯彎出去）
  if (f.down) { const a = LP[1] + w[1] + f.res[3], b = LT[1] + w[2] + f.res[4]; w[0] = [LP[0] * Math.cos(a) + LT[0] * Math.cos(b), LP[0] * Math.sin(a) + LT[0] * Math.sin(b)]; }
  if (f.down) return [P.e[0], f.ey = straight([P.e[0] + f.res[0], 0], F(f.x, w), y), 0, w[1], w[2]];
  const z = pose(h, i, 2), lift = lerp(f.y0 || y, straight(z.e, F(f.front, z.w), y), smooth(0, 0.8, f.q)) - 20 * Math.sin(Math.PI * Math.min(1, f.q / 0.85));
  return [P.e[0], lerp(lift, straight(P.e, [f.x - w[0][0], GROUND - h.dy - f.y - w[0][1]], y), smooth(0.72, 0.94, f.q)), 0, w[1], w[2]];      // 落地前一刻腿先伸直
}
function draw(x, im, h, q) {      // im＝這匹馬的零件圖，q＝縮小版的倍率
  const C = D.cell, put = k => { const m = C[k]; x.drawImage(im, m[0] * q, m[1] * q, m[2] * q, m[3] * q, m[4], m[5], m[6], m[7]); }, w = h.ph * TAU, fl = Math.min(1, h.flow);
  const seg = (k, p, a) => { x.save(); x.translate(p[0], p[1]); x.rotate(a); put(k); x.restore(); }, ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), turn = (c, a) => { x.translate(c[0], c[1]); x.rotate(a); x.translate(-c[0], -c[1]); }, hem = (k, y0, s) => { x.save(); x.transform(1, 0, s, 1, -s * y0, 0); put(k); x.restore(); };
  const body = f => { x.save(); turn(SEAT, h.body); f(); x.restore(); }, rump = f => body(() => { turn(LOIN, h.hip); f(); }), wave = 0.085 * Math.min(1, fl * 3);
  const caps = (P, R, j0) => { x.fillStyle = '#0c0c0e'; for (let j = j0; j < P.length; j++) { x.beginPath(); x.arc(P[j][0], P[j][1], R[j], 0, 7); x.fill(); } };
  const leg = i => {
    const l = LEG[i], P = solve(h, i), n = s => l.near ? l.k + s : (l.k + s).toUpperCase(), S = D[l.k].seg;
    if (l.k === 'f') { caps(P.slice(0, 3), D.f.R, 1); seg(n('d'), P[3], P[5]); seg(n('c'), P[2], P[4]); seg(n('b'), P[1], ang(P[1], P[2]) - S[1][1]); seg(n('a'), P[0], ang(P[0], P[1]) - S[0][1]); }
    else { caps(P.slice(0, 4), D.h.R, 2); seg(n('d'), P[4], P[6]); seg(n('c'), P[3], P[5]); x.save(); rump(() => { x.beginPath(); (l.near ? FLANK : FLANK_FAR).forEach(p => x.lineTo(p[0], p[1])); x.closePath(); }); x.clip(); seg(n('t'), P[0], ang(P[0], P[1]) - S[0][1]); x.restore(); seg(n('g'), P[1], ang(P[1], P[2]) - S[1][1]); seg(n('b'), P[2], ang(P[2], P[3]) - S[2][1]); }
  };
  rump(() => { x.translate(290, 290); x.rotate(0.85 * smooth(0, 0.5, fl) + 0.17 * fl * Math.sin(w - 1.4) + 0.10 * (h.m.trot + h.m.walk) * smooth(60, 500, h.v) * Math.sin(w - 0.8) + 0.03 * Math.sin(h.t * 1.7)); put('tail'); });
  // 腹側的皮：從膝蓋接到肚子，後腿往後蹬時膝蓋才不會單獨凸出來
  const web = (i, over) => {
    const K = solve(h, i)[1], b = about([500, 506], SEAT, h.body), t0 = about([430, 470], SEAT, h.body), c = about([400, 380], SEAT, h.body), a = ang(K, b), R = over ? 46 : 40, A = over ? 1 - smooth(-92, -76, K[0] - b[0]) : 1; if (K[0] > b[0] - 30 || A <= 0) return; const p = [K[0] - R * Math.sin(a), K[1] + R * Math.cos(a)];
    x.save(); x.globalAlpha *= A; x.beginPath(); x.moveTo(p[0], p[1]); x.quadraticCurveTo(t0[0], t0[1], b[0], b[1]); x.strokeStyle = '#0c0c0e'; x.lineWidth = 7; x.stroke(); x.lineTo(c[0], c[1]); x.lineTo(K[0] - 20, K[1] - 60); x.lineTo(K[0], K[1]); x.closePath();
    if (!LEG[i].near) { x.fillStyle = '#4a4038'; x.fill(); } else { x.clip(); const t = C.trunk; x.drawImage(im, (t[0] + (440 - t[4]) * t[2] / t[6]) * q, (t[1] + (420 - t[5]) * t[3] / t[7]) * q, 60 * t[2] / t[6] * q, 50 * t[3] / t[7] * q, K[0] - 90, Math.min(K[1], c[1]) - 80, 330, 300); x.fillStyle = 'rgba(48,36,30,.38)'; x.fillRect(K[0] - 200, c[1] - 200, 600, 600); }
    x.restore();
  };
  // 後腿往前踏時，大腿前緣和肚子之間補一片漸淡的皮，才不像一根柱子插在肚子旁邊
  const thigh = i => {
    const K = solve(h, i)[1], b = about([470, 506], SEAT, h.body), A = smooth(-85, -40, K[0] - b[0]); if (A <= 0) return; const c = about([400, 330], SEAT, h.body), g = x.createRadialGradient(K[0] - 6, K[1] - 18, 12, K[0] - 6, K[1] - 18, 92);
    for (const [o, a] of [[0, 1], [0.45, 0.85], [1, 0]]) g.addColorStop(o, `rgba(140,125,115,${a * A})`);
    x.save(); x.beginPath(); x.moveTo(c[0] - 120, c[1]); x.lineTo(c[0] + 140, c[1]); x.lineTo(b[0] + 40, b[1] - 6); x.lineTo(b[0] - 22, b[1] - 24); x.lineTo(K[0] + 18, K[1] + 74); x.lineTo(K[0] - 110, K[1] + 74); x.closePath(); x.clip(); x.fillStyle = g; x.fillRect(K[0] - 130, K[1] - 130, 260, 260); x.restore();
  };
  web(2); leg(2); web(2, 1); leg(3); body(() => put('trunk')); web(0); leg(0); web(0, 1); thigh(0); leg(1);
  rump(() => { put('croup'); hem('clothH', 434, -0.16 * fl + wave * Math.sin(w + 1.3)); }); body(() => { put('fore'); hem('clothF', 456, -0.10 * fl + wave * Math.sin(w)); }); head(x, im, h, q);
}
function head(x, im, h, q) { const m = D.cell.neck; x.save(); for (const [c, a] of [[SEAT, h.body], [WITHER, h.neck]]) { x.translate(c[0], c[1]); x.rotate(a); x.translate(-c[0], -c[1]); } x.drawImage(im, m[0] * q, m[1] * q, m[2] * q, m[3] * q, m[4], m[5], m[6], m[7]); x.restore(); }
const onHead = (h, p) => about(about(p, WITHER, h.neck), SEAT, h.body);      // 頭上的一點（馬銜）現在在哪裡
return { D, VTOP, LIFT, freq, strideOf, fresh, step, solve, reach, draw, head, onHead, LEG };
})();
