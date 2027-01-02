'use strict';
// 《鐵衝之約》規則：數值、對手、判定、擂台核心。只算規則，不碰畫面；tools/*-sim.js 直接讀這個檔案來跑平衡。

// ---------- 資料 ----------
const BELT = 1.65;          // 腰帶高度（公尺，自地面）
const REACH = 3.6;          // 槍尖接觸時兩騎的水平距離
const START_X = 44;         // 起跑位置（±）：拉長衝鋒，約 6 秒
const ZONE_T = 0.65;        // 進入「出槍區」的剩餘時間（遊戲秒）
// 防誤觸：催馬與出槍共用一顆鈕，進入出槍區後要「停手」才上膛，連點催馬多出來的那幾下不算出槍。
// 都是真實秒數。出槍區在慢動作（0.45 倍）下約 1.44 秒，最早的有效出槍（低盾、時機窗最外緣）在進區後約 0.98 秒，
// 所以鎖定只擋掉本來就必定落空的時段，不吃掉時機窗；0.6 秒也蓋得住照蹄聲節拍（最慢約 0.53 秒一拍）多點的一下。
const ARM_LOCK = 0.60;      // 進入出槍區後至少鎖定多久
const ARM_QUIET = 0.28;     // 且距離上一次點擊至少多久（每秒 4 下以上的連點都不會上膛）
// 衝鋒前二選一鎖定的目標（衝鋒中不能改）
const TARGETS = {
  head: { name: '頭盔', short: '頭盔', pts: 3, aimH: 0.88, desc: '目標小、只怕高盾' },
  body: { name: '盾／胸', short: '盾胸', pts: 2, aimH: 0.38, desc: '目標大、怕低盾' },
};
// 盾位（雙方同一套規則）：徵兆、身體前傾量、接觸時機偏移（正＝提早接觸，要早點出槍）、
// force＝自己出槍力量、steady＝自己槍尖晃動倍率（>1 較晃）、unh＝被扎實命中時落馬倍率（後仰重心不穩）、
// bite＝槍尖咬住（不偏滑）倍率（不拿盾，兩手穩槍）、aiSigma＝對手 AI 在此盾位下的出槍時機誤差倍率（玩家則由 steady 反映在槍尖晃動）
const POSTURES = {
  high: { name: '高盾', tell: '盾舉到下巴、身體後仰', lean: -0.14, shift: -0.03, force: 0.9, steady: 1.2, unh: 1.5, aiSigma: 1.2,
          trade: '護頭盔；後仰易落馬、槍較晃' },
  low:  { name: '低盾', tell: '盾放低到腹前、身體前傾', lean: 0.20, shift: 0.035, force: 1.0, steady: 1.0, unh: 0.9, aiSigma: 1.0,
          trade: '護盾胸、坐得穩；頭盔露出' },
  none: { name: '無盾', tell: '盾掛背後、槍尖提早下壓', lean: 0.08, shift: 0.02, force: 1.2, steady: 0.8, bite: 1.25, unh: 1.0, aiSigma: 0.9,
          trade: '不擋，挨打最痛；槍最穩最準' },
};
const SHIELD_RANGE = { high: [0.22, 0.92], low: [0.0, 0.50], none: null, slung: [0.30, 0.80] };
const SHIELD_ORDER = ['high', 'low', 'none'];
const ZI = {                // 命中部位：分數、扎實命中後的斷槍與落馬基礎機率
  head:     { name: '頭盔', pts: 3, brk: 0.45, unh: 0.30 },
  chest:    { name: '胸甲', pts: 2, brk: 0.30, unh: 0.22 },
  shoulder: { name: '肩甲', pts: 1, brk: 0.10, unh: 0.03 },
  shield:   { name: '盾',   pts: 2, brk: 0.40, unh: 0.05 },
};
// 扎實命中（不偏滑）的機率：依部位與時機品質
const SOLID = {
  head:        { perfect: 0.80, good: 0.50, edge: 0 },
  shield_rim:  { perfect: 0.10, good: 0.02, edge: 0 },     // 高盾上緣：斜擋頭盔前方，最滑
  shield_high: { perfect: 0.90, good: 0.62, edge: 0.10 },  // 高盾盾面正中：舉高後盾面朝前，可被扎實打穿
  shield_low:  { perfect: 0.42, good: 0.20, edge: 0.03 },  // 低盾斜抵腹前：多半擦過，要打他就打露出的頭盔
  chest:       { perfect: 0.88, good: 0.62, edge: 0.15 },  // 胸甲弧面也會讓槍尖偏開
};
const SHIELD_RIM = 0.70;     // 高盾上緣（高於此＝頭盔前方那一段，斜擋最滑）
const TIMING = { perfect: 0.04, good: 0.10, edge: 0.16, miss: 0.22 };
// 盔甲配重（A+.7-4；第 3 天接上長槍）。比武前雙方各選一套，整場不換。
// 進攻：speed＝馬速倍率（也算進撞擊速度）、spur＝催馬加速倍率、mass＝自身重量帶來的撞擊力道倍率
// 防守：unhRecv＝被扎實命中時落馬倍率、solidRecv＝被槍尖咬住（不偏滑）倍率、brkRecv＝槍在你身上折斷的倍率（硬板甲易使槍斷）
// 手感：aim＝槍尖晃動與出槍誤差倍率（輕甲手臂靈活較穩、重甲肩甲卡手較晃）
// 體力：drain＝每回合衝鋒消耗（體力低時槍尖更晃、催馬更吃力；回合間回復 STAMINA_REGEN）
// parts＝部位護甲（擂台模式的部位損傷用；比武先不使用，資料先留）
const ARMORS = {
  light:  { name: '輕甲', full: '輕甲（皮革與鎖子甲）', speed: 1.08, spur: 1.25, mass: 0.90, aim: 0.85,
            unhRecv: 1.40, solidRecv: 1.05, brkRecv: 0.75, drain: 0.10,
            bars: { 馬速: 5, 撞擊: 2, 穩坐: 1, 耐力: 5 },
            pros: '馬快好催、手臂靈活槍尖穩，三回合都不喘', cons: '撞擊較輕；被扎實打中容易落馬',
            parts: { head: 1, shoulder: 1, chest: 1, leg: 1 },
            arena: { spd: 0.90, drain: 0.78, regen: 1.10, bars: { 出手: 5, 站穩: 1, 耐力: 5, 甲厚: 1 },
              pros: '出手快、收招快、不太會喘，適合格擋後反擊', cons: '挨一下就站不穩，頭盔與胸甲很快打壞' } },
  medium: { name: '中甲', full: '中甲（鎖子甲加部分板甲）', speed: 1.00, spur: 1.00, mass: 1.00, aim: 1.00,
            unhRecv: 1.00, solidRecv: 1.00, brkRecv: 1.00, drain: 0.20,
            bars: { 馬速: 3, 撞擊: 3, 穩坐: 3, 耐力: 3 },
            pros: '各項均衡，沒有明顯弱點', cons: '也沒有特別強的地方',
            parts: { head: 2, shoulder: 2, chest: 2, leg: 1 },
            arena: { spd: 1.00, drain: 1.00, regen: 1.00, bars: { 出手: 3, 站穩: 3, 耐力: 3, 甲厚: 3 },
              pros: '攻守均衡，沒有明顯弱點', cons: '也沒有特別強的地方' } },
  heavy:  { name: '重甲', full: '重甲（全套板甲）', speed: 0.92, spur: 0.80, mass: 1.12, aim: 1.08,
            unhRecv: 0.62, solidRecv: 0.85, brkRecv: 1.35, drain: 0.38,
            bars: { 馬速: 1, 撞擊: 4, 穩坐: 5, 耐力: 1 },
            pros: '撞擊最重、很難被挑落馬，槍尖常被板甲滑開', cons: '馬慢難催、槍尖較晃；槍易在板甲上折斷（對手 +2）；第三回合會喘',
            parts: { head: 3, shoulder: 3, chest: 3, leg: 2 },
            arena: { spd: 1.04, drain: 1.10, regen: 0.95, bars: { 出手: 1, 站穩: 5, 耐力: 1, 甲厚: 5 },
              pros: '很難打倒，部位甲厚', cons: '出手慢；揮劍、擋劍都更耗體力，拖久會喘到彎腰' } },
};
const ARMOR_ORDER = ['light', 'medium', 'heavy'];
const STAMINA_REGEN = 0.08;   // 回合間休息回復的體力
const FATIGUE_AT = 0.75;      // 體力低於此值開始「喘」
function fatigueOf(st) { return clamp((FATIGUE_AT - st) / FATIGUE_AT, 0, 1); }
// 賽制：禮儀槍可玩；戰槍先留介面
const RULES = {
  courtly: { name: '禮儀槍', breakMult: 1.0, unhorseMult: 1.0, unhorseEndsMatch: false, locked: false },
  war:     { name: '戰槍',   breakMult: 1.3, unhorseMult: 1.6, unhorseEndsMatch: true,  locked: true },
};
// style：盾位與目標的習慣（見 STYLES）；col：用哪一套圖；key：賽程與存檔用的代號
const OPPONENTS = [
  { key: 'oak', style: 'oak', col: 'red', rumor: '挨打哪裡，就護哪裡', name: '赤橡爵士 葛羅德', short: '赤橡爵士', sp: 0.82, sigma: 0.088, armor: 'medium',
    armorW: { light: 0.3, medium: 0.35, heavy: 0.35 },
    main: '#a8322f', accent: '#eadfc4', horse: '#3b2e28', plume: '#eadfc4' },
  { key: 'thorn', style: 'thorn', col: 'white', rumor: '你打哪裡，他護哪裡', name: '白棘爵士 席洛恩', short: '白棘爵士', sp: 0.82, sigma: 0.088, armor: 'medium',
    armorW: { light: 0.25, medium: 0.55, heavy: 0.20 },
    main: '#d8ccb0', accent: '#1b1a1e', horse: '#8d8578', plume: '#1b1a1e' },
];
const PLAYER = { name: '藍隼騎士（你）', short: '藍隼騎士', armor: 'medium',
  main: '#2f5fa8', accent: '#e8c96a', horse: '#6e4b31', plume: '#e8c96a' };

// ---------- 擂台資料（鐵欄之戰） ----------
// 高盾護頭、低盾護身（沿用長槍的盾位概念）；劍從哪個高度來，盾就要在哪個高度。
const HIT_H = { head: 'high', chest: 'low' };
const PART_NAME = { head: '頭盔', chest: '胸甲' };
let ZN = null;      // 三個部位（頭、身、腿）的規則：js/zones.js 載入時填進來。null＝?zones=2 的舊兩部位，下面每個 ZN 分支都不會走到
const WEAPONS = {
  // wind＝起手、rec＝收招、cost＝體力、poise＝打掉的站穩值、part＝部位損傷（除以盔甲 parts 的 partExp 次方；指數越小越不怕厚甲）
  // vs＝對各盔甲的站穩傷害倍率；brittle＝該部位甲損滿時再多打多少；shield＝打在盾上時對方多耗的體力倍率、chip＝震掉的站穩值
  // open＝被格開時破綻長短的倍率（戰錘沉，格開後拉不開那麼久）；clash＝錘柄架戰錘時改用這組（比盾牌更吃得住）
  // guard：leak＝架擋時漏進來的傷害、cost＝架擋體力倍率、parry＝格擋窗倍率
  sword:  { name: '劍＋盾', open: 1, commit: 0.5, partExp: 0.98, brittle: 0, shield: 1, chip: 0, vs: { light: 1.08, medium: 1.02, heavy: 1.0 }, guard: { leak: 0, cost: 1, parry: 1 },
    light: { wind: 0.34, rec: 0.36, cost: 0.10, poise: 0.145, part: 0.26 },
    heavy: { charge: 0.62, rec: 0.62, cost: 0.18, poise: 0.29, part: 0.60 },
    pros: '木盾擋得住、格擋窗長，出手快；打輕甲、中甲順手', cons: '對重甲吃力；盾怕戰錘砸' },
  // 戰錘：第一下慢；打中（或砸在盾上）後跟著拍子點，最多連四拍，第四拍是收尾重錘。沒跟上拍子就斷
  hammer: { name: '戰錘', open: 0.84, commit: 0.3, partExp: 0.25, brittle: 0.27, shield: 1.62, chip: 0.015, vs: { light: 0.95, medium: 0.87, heavy: 1.28 }, guard: { leak: 0.14, cost: 1.1, parry: 0.94 }, clash: { leak: 0.03, cost: 0.82 },
    light: { wind: 0.46, rec: 0.50, cost: 0.10, poise: 0.088, part: 0.24 },
    heavy: { charge: 0.74, rec: 0.78, cost: 0.22, poise: 0.31, part: 0.60 },
    beat: { gap: 0.60, wind: 0.16, tell: 1.35, off: 0.62, out: 0.16, pow: [1.25, 1, 1, 1.75] },
    pros: '連打四拍、砸凹重甲、震開盾牌', cons: '第一下慢，會被快劍搶先；錘柄架擋會漏傷，輕甲閃得掉' },
};
const WEAPON_ORDER = ['sword', 'hammer'];
const AR = {
  ROUNDS: 3, DOWNS: 2, ROUND_T: 60,           // 先讓對手倒地兩次者勝，最多三回合
  BEAT: 0.7,                                  // 鼓聲間隔；倒地後有三拍的時間爬起來
  SWING: 0.10,                                // 揮出到命中
  RAISE: 0.12,                                // 舉盾（或換高低）到生效
  PARRY: 0.32, PARRY_CD: 0.7, HOLD_MIN: 0.15, // 放開盾後的格擋窗、冷卻、至少要先舉多久（連點盾不會變成連續格擋）
  OPEN: 1.45, OPEN_HEAVY: 1.65, OPEN_CUT: 0.36, // 被格開的破綻時間；對手同一回合一直被格開會學乖，每次少 0.36 秒（最多少三次）
  HEAD_WIND: 1.15, HEAD_POISE: 1.18,          // 砍頭較慢但較重
  COUNTER: 1.2,                               // 格擋成功後的反擊倍率
  CHAIN: 0.35, CHAIN_GAP: 0.30, CHAIN_WEAK: 0.20,               // 連砍不停手：每多一刀起手慢 35%（停 0.3 秒就恢復）
  BEAT_WIN: 0.22, BEAT_GOOD: 0.08, BEAT_QUIET: 0.36,            // 戰錘跟拍：容許誤差、「準拍」誤差（準拍多 12% 傷害、甲損 ×1.5）、兩次點擊至少隔多久才算跟拍
  STEP: 0.42, STEP_SAFE: 0.30, STEP_CD: 1.1, STEP_COST: 0.16,   // 後撤步（只有輕甲）：全長、閃得掉的時間、冷卻、體力
  FOUL_WIND: 0.45, FOUL_POISE: 0.48, FOUL_PART: 0.6, FOUL_SEEN: [0.85, 0.10],   // 違規刺面甲縫：被裁判官抓到的機率［看著, 轉頭］
  REST: 0.35,                                 // 回合間回復的體力
  TIRED: 0.55,                                // 體力低於此開始喘
  TELL: 2.1,                                  // 對手起手時間倍率（看得出來的徵兆）
};
// brain：heat＝最多會被激得多認真（被你格開、打中就更認真，打中你就鬆懈，範圍 -1～heat；認真＝多舉盾、多格擋、起手變快、會變招）、hotTell＝認真時起手最多縮短幾成；beatP＝戰錘願意接下一拍的機率、beatSig＝跟拍誤差、stepP＝穿輕甲時用後撤步閃的機率、snatch＝趁對手戰錘兩拍之間搶快劍；scorn＝看你穿哪種甲就輕敵多少（正值＝鬆懈，拉近吃虧的盔甲）
const ARENA_OPPS = {
  sword: { col: 'green', name: '鐵柵爵士 歐文德', short: '鐵柵爵士', weapon: 'sword', armor: 'heavy', armorW: { light: 0.15, medium: 0.35, heavy: 0.50 },
    rumor: '傳聞他常穿重甲，躲在盾後等你累', main: '#3f6b45', accent: '#e9dfc2', horse: '#3b2e28', plume: '#d8b24a',
    brain: { react: 0.17, guardP: 0.7, acc: 0.90, parryP: 0.32, parrySig: 0.05, read: 0.80, vsHeavy: 0.45, heavyP: 0.20, gap: [0.44, 1.14], combo: 0.35, beatP: 0.8, beatSig: 0.05, stepP: 0.25, scorn: { light: 0.40, medium: 0.06, heavy: -0.12 }, snatch: 0.45, heat: 1.18, hotTell: 0.39 } },
  hammer: { col: 'black', name: '黑砧爵士 布蘭登', short: '黑砧爵士', weapon: 'hammer', armor: 'light', armorW: { light: 0.45, medium: 0.40, heavy: 0.15 },
    rumor: '傳聞他嫌甲重，常穿輕甲；掄錘動作大，一連就是三四下', main: '#54406b', accent: '#e0cfa6', horse: '#3b2e28', plume: '#c9793a',
    brain: { react: 0.17, guardP: 0.57, acc: 0.90, parryP: 0.1, parrySig: 0.05, read: 0.80, vsHeavy: 0.40, heavyP: 0.16, gap: [0.94, 1.59], combo: 0.35, beatP: 0.84, beatSig: 0.05, stepP: 0.25, scorn: { light: -0.24, medium: 0.18, heavy: 0.93 }, snatch: 0, heat: 1.25, hotTell: 0.5, champ: { gap: 0.62, guardP: 0.24, parryP: 0.16 } } },
  // 白棘：feintP＝不必被激怒就常虛晃；lure＝先擺出你正護著的那一邊，引你把盾留在那裡；twice＝虛晃後再換回來的機率（紫色圓環沒消失＝還會再換）
  thorn: { col: 'white', name: '白棘爵士 席洛恩', short: '白棘爵士', weapon: 'sword', armor: 'medium', armorW: { light: 0.20, medium: 0.60, heavy: 0.20 },
    rumor: '傳聞他愛虛晃，引你先舉盾再換邊打；晃的時候腳不動', main: '#d8ccb0', accent: '#1b1a1e', horse: '#8d8578', plume: '#1b1a1e',
    brain: { react: 0.17, guardP: 0.70, acc: 0.90, parryP: 0.28, parrySig: 0.05, read: 0.80, vsHeavy: 0.42, heavyP: 0.12, gap: [0.36, 0.95], combo: 0.35, beatP: 0.8, beatSig: 0.05, stepP: 0.25, scorn: { light: 0.22, medium: 0.05, heavy: 0.05 }, snatch: 0.35, heat: 1.15, hotTell: 0.36, feintP: 0.50, lure: true, twice: 0.35 } },
};
// 見習賽：對手起手更慢、少格擋、少追打（給第一次上場的人）
const EASE = { tell: 1.2, guardP: 0.75, parryP: 0.3, heavyP: 0.6, gap: 1.35, beatP: 0.75, heat: 0.5 };
// 冠軍賽：同一位對手，看得更準、反應更快、會讀你的習慣（study）。血量、傷害、起手長短都和正式賽一樣
const CHAMP = { react: 0.72, acc: 0.05, guardP: 0.12, parryP: 0.10, gap: 0.86, heat: 1.1, sigma: 0.66, read: 0.58, aim: 0.62, studyN: 4, studyP: 0.75 };
function arenaBrain(key, ease, champ = false) {
  const c = ARENA_OPPS[key].brain, CH = Object.assign({}, CHAMP, c.champ);
  if (champ) return Object.assign({}, c, { react: c.react * CH.react, acc: c.acc + CH.acc, guardP: c.guardP + CH.guardP, parryP: c.parryP + CH.parryP, gap: c.gap.map(g => g * CH.gap), heat: c.heat * CH.heat, study: true });
  if (!ease) return c;
  return Object.assign({}, c, c.feintP ? { feintP: c.feintP * 0.6, twice: 0 } : null, { guardP: c.guardP * EASE.guardP, parryP: c.parryP * EASE.parryP, heavyP: c.heavyP * EASE.heavyP, beatP: c.beatP * EASE.beatP, heat: c.heat * EASE.heat, gap: c.gap.map(g => g * EASE.gap) });
}

// ---------- 裝備改造 ----------
// 小賽程每贏一場（決賽除外）二選一，只在這一屆、只對玩家有效。每個數字都是倍率，沒寫的＝1（完全不影響）。
// 擂台：spd 出手與收招時間、drain 體力消耗、regen 回氣、parry 格擋窗、block 擋下時的體力、dmg 站穩傷害、big 重擊與收尾傷害、recv 自己掉的站穩、wearHead／wearChest 自己的甲損
// 長槍：jspeed 馬速、jspur 催馬、jdrain 體力、wob 槍尖晃動、jbrk 斷槍、jsolid 咬住、junh 自己落馬
const MOD0 = { spd: 1, drain: 1, regen: 1, parry: 1, block: 1, dmg: 1, big: 1, recv: 1, wearHead: 1, wearChest: 1, jspeed: 1, jspur: 1, jdrain: 1, wob: 1, jbrk: 1, jsolid: 1, junh: 1,
  // 騎士生涯的能力與傷勢（js/career）用的接口，預設值完全不影響：cap 體力上限（1.08＝多 8%）、top 體力最多回到幾成（受傷時小於 1）、foot 站穩回復的速度、jmass 長槍撞擊力道、jtime 出槍時機寬度、jfat 一上馬就有幾分喘
  cap: 1, top: 1, foot: 1, jmass: 1, jtime: 1, jfat: 0 };
const MODS = {
  saddle: { mode: 'joust', name: '高背馬鞍', pro: '被打中較不容易落馬', con: '鞍重，馬跑得慢一點', m: { junh: 0.62, jspeed: 0.95, jspur: 0.88 } },
  ash:    { mode: 'joust', name: '脆木槍', pro: '打中時更容易斷槍（+2）', con: '槍桿軟，槍尖較晃', m: { jbrk: 1.25, wob: 1.30 } },
  spurs:  { mode: 'joust', name: '長馬刺', pro: '催馬加速更快', con: '馬更累，後面回合會喘', m: { jspur: 1.30, jdrain: 1.45 } },
  hilt:   { mode: 'arena', name: '短握柄', pro: '出手和收招都快一點', con: '每一下都打得比較輕', m: { spd: 0.95, dmg: 0.97 } },
  pommel: { mode: 'arena', name: '加重配重', pro: '重擊和收尾重錘更痛', con: '每次出手更費體力', m: { big: 1.16, drain: 1.05 } },
  visor:  { mode: 'arena', name: '寬縫面甲', pro: '看得清楚，格擋時機放寬', con: '頭盔更快被打壞', m: { parry: 1.18, wearHead: 1.4 } },
  strap:  { mode: 'arena', name: '皮襯臂環', pro: '擋下攻擊時省體力', con: '手臂卡，格擋時機變窄', m: { block: 0.70, parry: 0.94 } },
  padding:{ mode: 'arena', name: '厚棉內襯', pro: '挨打時比較站得穩', con: '悶熱，體力回得慢', m: { recv: 0.975, regen: 0.93 } },
};
const MOD_KEYS = Object.keys(MODS);
function modOf(keys) { const o = Object.assign({}, MOD0); for (const k of keys || []) for (const q in MODS[k].m) o[q] *= MODS[k].m[q]; return o; }

// ---------- 小賽程資料：每屆三場（長槍一場、擂台兩場），對手與順序輪替 ----------
const CUP_LINE0 = ['j-oak', 'a-sword', 'a-hammer'];      // 第一次玩固定這個順序
const CUP_FOES = {
  'j-oak':    { mode: 'joust', key: 'oak', opp: OPPONENTS[0], tip: '起跑前先看「線索」：他哪裡挨打就護哪裡。猜他舉高盾就打盾／胸，猜別的就打頭盔；自己的盾位也別每回合都一樣。' },
  'j-thorn':  { mode: 'joust', key: 'thorn', opp: OPPONENTS[1], tip: '他和赤橡相反：你上回合打哪裡，他就護哪裡，所以要換目標；他也算準你會換盾位，那就別換。' },
  'a-sword':  { mode: 'arena', key: 'sword', opp: ARENA_OPPS.sword, tip: '他常穿重甲，戰錘比劍好打；劍盾就多等格擋反擊。' },
  'a-hammer': { mode: 'arena', key: 'hammer', opp: ARENA_OPPS.hammer, tip: '他常穿輕甲，劍盾比較好打；格擋一次就能打斷他的連打。' },
  'a-thorn':  { mode: 'arena', key: 'thorn', opp: ARENA_OPPS.thorn, tip: '紫色圓環就是虛晃，一定會換邊：等圓環變回實線，再照新的高低舉盾。' },
};
const CUP_LINES = (() => {      // 全部可能的賽程：同一屆三位對手都不同人
  const L = Object.keys(CUP_FOES), out = [], who = k => CUP_FOES[k].opp.short, j = k => CUP_FOES[k].mode === 'joust' ? 1 : 0;
  for (const a of L) for (const b of L) for (const c of L) if (new Set([a, b, c].map(who)).size === 3 && j(a) + j(b) + j(c) === 1) out.push([a, b, c]);
  return out;
})();
const lineSet = l => l.slice().sort().join();
function rollLine(prev) { const q = CUP_LINES.filter(l => lineSet(l) !== lineSet(prev)); return q[Math.floor(Math.random() * q.length)].slice(); }
function cupStages(line) { return line.map((k, i) => Object.assign({ id: k, title: ['第一場', '第二場', '決賽'][i] + '・' + (CUP_FOES[k].mode === 'joust' ? '長槍比武' : '鐵欄之戰'), place: CUP_FOES[k].mode === 'joust' ? '石冠城外比武場' : '領主中庭' }, CUP_FOES[k])); }
// 贏了第 stage 場之後給的兩件：只給後面還用得到的；長槍與擂台都還沒打完就各給一件
function rollOffer(line, stage, own) {
  const left = line.slice(stage).map(k => CUP_FOES[k].mode), pool = m => MOD_KEYS.filter(k => MODS[k].mode === m && !own.includes(k)), pick = a => a.splice(Math.floor(Math.random() * a.length), 1)[0];
  const J = left.includes('joust') ? pool('joust') : [], R = left.includes('arena') ? pool('arena') : [];
  return J.length && R.length ? [pick(J), pick(R)] : (q => [pick(q), pick(q)])(J.length ? J : R);
}

const ROUND_NAMES = ['第一回合', '第二回合', '第三回合', '加賽一', '加賽二'];

// ---------- 工具 ----------
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
function gauss(rnd = Math.random) { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function pickW(ws) { let s = ws.reduce((a, b) => a + b, 0), r = Math.random() * s; for (let i = 0; i < ws.length; i++) { r -= ws[i]; if (r <= 0) return i; } return ws.length - 1; }

// ---------- 音效以外的規則到此為止，以下是判定純函式 ----------
// ---------- 判定 ----------
// <judge>（純函式；平衡模擬會直接抽出這一段來跑）
function hitTest(h, shield) {
  if (h < 0) return 'foul';
  if (h > 1.06) return 'over';
  const s = SHIELD_RANGE[shield];
  if (s && h >= s[0] && h <= s[1]) return 'shield';
  if (h < 0.55) return 'chest';
  if (h < 0.70) return 'shoulder';
  return 'head';
}

// a = { target, shield, dtE（相對實際接觸時刻的出槍誤差，null＝沒出槍）, sp（含盔甲馬速）, mass（攻方盔甲重量）, wobV,
//       unhRecv／solidRecv／brkRecv（守方盔甲）, breakMult, unhorseMult, defUnh（守方盾位）, defLabel }
function judgeStrike(a, rnd = Math.random) {
  const o = { lines: [], pts: 0, zone: null, q: null, brk: false, unh: false, foul: false, horse: false, glance: false, miss: false, h: null, dt: a.dtE };
  const dt = a.dtE;
  if (dt === null) { o.miss = true; o.q = 'late'; o.lines.push('沒有出槍，落空'); return o; }
  if (dt < -TIMING.edge) {
    o.q = 'early';
    // 太早放槍：槍尖還在下壓，先碰到的是對手的馬頭與馬頸
    if (dt >= -TIMING.miss && rnd() < (a.target === 'body' ? 0.5 : 0.25)) {
      o.foul = o.horse = true; o.pts = -3; o.zone = 'horse'; o.h = -0.6;
      o.lines.push('放槍過早，槍尖壓到對手馬頸（違規）'); o.lines.push('裁判官判罰 −3'); return o;
    }
    o.miss = true; o.lines.push('放槍過早，槍尖下垂落空'); return o;
  }
  if (dt > TIMING.edge) { o.miss = true; o.q = 'late'; o.lines.push('出槍太遲，對手已擦身而過'); return o; }
  const ad = Math.abs(dt);
  o.q = ad <= TIMING.perfect ? 'perfect' : ad <= TIMING.good ? 'good' : 'edge';
  // 擊中高度：目標高度＋馬背晃動＋時機偏差（早＝槍尖偏低、晚＝偏高）＋少許雜訊
  const h = TARGETS[a.target].aimH + a.wobV + (dt < 0 ? dt * 2.0 : dt * 0.6) + gauss(rnd) * 0.03;
  o.h = h;
  const z = hitTest(h, a.shield);
  if (z === 'over') { o.miss = true; o.lines.push('槍尖越過盔頂，落空'); return o; }
  o.zone = z;
  if (z === 'foul') {
    o.foul = true; o.pts = -3;
    if (h < -0.35) { o.horse = true; o.zone = 'horse'; o.lines.push('槍尖壓得太低，擊中對手馬匹（違規）'); }
    else o.lines.push('槍尖低於腰帶，擊中馬鞍與腿（違規）');
    o.lines.push('裁判官判罰 −3'); return o;
  }
  const qTxt = o.q === 'perfect' ? '完美時機！' : o.q === 'edge' ? '時機偏差，' : '';
  if (z === 'shoulder') {
    o.pts = 1; o.glance = true; o.lines.push(`${qTxt}擦過肩甲 +1`);
    return o;
  }
  // 高盾：上緣（頭盔前方）斜擋、槍尖往上滑開；盾面正中則可能被扎實打穿
  const key = z === 'shield' ? (a.shield === 'high' && h > SHIELD_RIM ? 'shield_rim' : 'shield_' + a.shield) : z;
  if (rnd() >= clamp(SOLID[key][o.q] * (a.solidRecv ?? 1), 0, 0.95)) {
    o.glance = true;
    if (key === 'head') o.lines.push(`${qTxt}槍尖${a.shield === 'high' ? '越過盾緣，' : ''}在頭盔圓頂上偏滑（0）`);
    else if (key === 'shield_rim') o.lines.push(`${qTxt}撞上高盾上緣、往上滑開（0）`);
    else if (key === 'shield_high') { o.pts = 1; o.lines.push(`${qTxt}被斜舉的高盾擋偏，擦過 +1`); }
    else if (key === 'shield_low') { o.pts = 1; o.lines.push(`${qTxt}擦過盾緣 +1`); }
    else { o.pts = 1; o.lines.push(`${qTxt}擦過胸甲 +1`); }
    return o;
  }
  const info = ZI[z];
  const force = (0.55 + 0.6 * a.sp) * (a.mass ?? 1) * (o.q === 'perfect' ? 1 : 0.75);
  o.pts = info.pts;
  o.lines.push(`${o.q === 'perfect' ? '完美時機！' : ''}${z === 'head' && a.shield === 'high' ? '槍尖越過盾緣，打中' : '扎實命中'}${info.name} +${info.pts}`);      // 舉高盾仍被打中頭盔：說清楚是打得太高，不是盾位猜錯
  const pB = clamp(info.brk * force * a.breakMult * (a.brkRecv ?? 1), 0, 0.9);
  if (rnd() < pB) { o.brk = true; o.pts += 2; o.lines.push('長槍折斷 +2'); }
  const pU = clamp(info.unh * force * force * 0.75 * (a.unhRecv ?? 1) * a.unhorseMult * (a.defUnh ?? 1) * (o.brk ? 0.6 : 1.2), 0, 0.85);
  o.pB = pB; o.pU = pU;
  if (rnd() < pU) { o.unh = true; o.pts += 5; o.lines.push(`${a.defLabel || '對手'}落馬 +5`); }
  return o;
}
// 對手的規律（賽前可以判讀，但不保證）
// 第一回合看「今天的習慣」（傳聞會說）；之後看上一回合：被扎實打中哪裡就護哪裡；沒被打中又有得分就照舊；沒被打中也沒得分就丟開盾搶攻。
// 他和你一樣在起跑前就鎖定目標，看不到你這回合的盾位，只記得你上回合的：高盾→打盾／胸、低盾→打頭盔、無盾→打盾／胸（第一回合看習慣）。
const HABITS = {
  shield: {
    high: { w: 1, say: '今早練習，他幾乎都把盾舉到下巴' },
    low:  { w: 1, say: '他昨天胸口挨了一記，今早一直把盾壓在腹前' },
    none: { w: 0.7, say: '他嫌盾重，今早好幾趟都把盾掛在背後' },
  },
  aim: {
    head: { say: '槍尖老是往人頭盔上招呼' },
    body: { say: '槍尖總是對準盾面和胸口' },
  },
};
const READ_P = 0.72, AIM_P = 0.75;      // 他照規律走的機率；其餘時候隨興
function rollHabit() { const k = ['high', 'low', 'none']; return { shield: k[pickW(k.map(q => HABITS.shield[q].w))], aim: Math.random() < 0.5 ? 'head' : 'body' }; }
// 白棘的規律和赤橡相反：你上回合打哪裡（不管有沒有打中），他就先護哪裡；他算準你會換盾位，專打你上回合護住的地方。
// 冠軍賽（opp.study）：連兩回合做一樣的事就會被記住——同一個目標會被護住、同一個盾位會被打露出來的地方。
const same2 = (H, k) => H.length > 1 && H[H.length - 1][k] === H[H.length - 2][k];
// 依規律推出他這回合最可能的盾位與理由
function readShield(H, habit, opp = OPPONENTS[0]) {
  const l = H[H.length - 1]; if (!l) return { s: habit.shield, why: 'habit' };
  if (opp.study && same2(H, 'pTarget')) return { s: l.pTarget === 'head' ? 'high' : 'low', why: 'study' };
  if (opp.style === 'thorn') return { s: l.pTarget === 'head' ? 'high' : 'low', why: 'mirror' };
  if (l.pZone === 'head') return { s: 'high', why: 'head' };
  if (l.pZone === 'chest' || l.pZone === 'shield') return { s: 'low', why: 'body' };
  return l.o > 0 ? { s: l.oShield, why: 'keep' } : { s: 'none', why: 'rash' };
}
function readAim(H, habit, opp = OPPONENTS[0]) {
  const l = H[H.length - 1]; if (!l) return habit.aim;
  const bare = l.pShield === 'low' ? 'head' : 'body';
  return opp.style === 'thorn' && !(opp.study && same2(H, 'pShield')) ? (bare === 'head' ? 'body' : 'head') : bare;
}
function shieldOdds(H, habit, opp) { const p = opp && opp.study ? CHAMP.read : READ_P, g = readShield(H, habit, opp).s, o = {}; for (const k of ['high', 'low', 'none']) o[k] = k === g ? p : (1 - p) / 2; return o; }
function aiTargetP(H, habit, opp) { const p = opp && opp.study ? CHAMP.aim : AIM_P; return readAim(H, habit, opp) === 'head' ? p : 1 - p; }      // 打頭盔的機率
const champOpp = o => Object.assign({}, o, { study: true, sigma: o.sigma * CHAMP.sigma });      // 冠軍賽的長槍對手：出槍更準、會記習慣、線索沒那麼準；馬速與力道不變
// 槍尖晃動幅度：馬越快越晃；高盾後仰（steady）與疲勞也會更晃
function wobAmpOf(sp, shield, fat, armor = 'medium') { return (0.04 + 0.16 * clamp((sp - 0.45) / 0.55, 0, 1)) * POSTURES[shield].steady * ARMORS[armor].aim * (1 + 1.0 * fat); }
// 組出一次出槍的判定輸入（遊戲與平衡模擬共用）
// att = { target, shield, armor, sp（馬速 0～1）, dtE, wobV }；def = { shield, armor }
function strikeInput(att, def, rules, defLabel) {
  const aA = ARMORS[att.armor], dA = ARMORS[def.armor], aM = att.mod || MOD0, dM = def.mod || MOD0;
  return { target: att.target, shield: def.shield, dtE: att.dtE === null ? null : att.dtE / aM.jtime,
    sp: clamp(att.sp * POSTURES[att.shield].force * aA.speed * aM.jspeed, 0, 1.25), mass: aA.mass * aM.jmass, wobV: att.wobV,
    unhRecv: dA.unhRecv * dM.junh, solidRecv: dA.solidRecv * (POSTURES[att.shield].bite || 1) * aM.jsolid, brkRecv: dA.brkRecv * aM.jbrk,
    breakMult: rules.breakMult, unhorseMult: rules.unhorseMult, defUnh: POSTURES[def.shield].unh, defLabel };
}
// 體力：盔甲越重、馬催得越快，每回合消耗越多；回合間休息回復一些
function stamAfter(st, armor, sp, mod = MOD0) { return clamp(st - ARMORS[armor].drain * mod.jdrain / mod.cap * (0.6 + 0.4 * sp) + STAMINA_REGEN / mod.cap, 0, mod.top); }
// 對手 AI 的最高馬速：輕甲較快、重甲較慢；疲勞時更慢
function aiTopSp(opp, armor, fat) { return opp.sp * (1 + (ARMORS[armor].spur - 1) * 0.4) * (1 - 0.15 * fat); }
// </judge>

// ---------- 擂台核心（鐵欄之戰） ----------
// <arena>（只算規則、不碰畫面；平衡模擬會直接抽出這一段來跑。畫面與音效讀 A.ev 事件）
// st：idle（可舉盾）｜wind（起手）｜charge（按住蓄力）｜swing（揮出）｜rec（收招）｜stun（被打中）｜parried（被格開，大破綻）｜gasp（喘到彎腰）｜beat（戰錘等下一拍）｜step（後撤步）｜down
function makeFighter(armor, tell, brain, weapon = 'sword', mod = MOD0) {
  return { armor, weapon, mod, W: WEAPONS[weapon], n: 0, q: 0, ideal: 0, foul: false, fouled: false, opened: 0, stepT: -9, tell, tell0: tell, st: 'idle', t: 0, dur: 0, target: 'chest', hold: false, k: 0, heavy: false, atkId: 0, counter: false, buf: null,
    guard: null, guardT: -9, heldT: -9, parryT: -9, parryH: null, chain: 0, endT: -9, tapT: -9, quiet: 9,
    stam: mod.top, poise: 1, spentT: -9, hurtT: -9, wear: { head: 0, chest: 0 },
    stats: { hits: 0, heavy: 0, parry: 0, block: 0, dodge: 0, beats: 0, best: 0, foul: 0 },
    b: brain ? { c: brain, seen: 0, def: null, next: 1, heavy: false, rest: false, bt: null, snatch: false, heat: 0, bias: 0, feint: 0, feinted: false, again: false, raw: 0, mem: [], habit: null, open: { head: 0, chest: 0 } } : null };
}
// armors：[玩家, 對手]；tells：起手時間倍率；brains：AI 參數（null＝由真人或外部操作）；weapons：武器
function makeArena(armors, tells, brains, weapons = ['sword', 'sword'], mods = []) {
  const f = [0, 1].map(i => makeFighter(armors[i], tells[i], brains[i], weapons[i], mods[i]));
  if (ZN) f.forEach(ZN.init);
  for (const i of [0, 1]) if (f[i].b && brains[i].scorn) f[i].b.bias = -brains[i].scorn[armors[1 - i]];   // 看你的甲好對付就輕敵
  return { t: 0, phase: 'intro', phT: 0, round: 0, left: AR.ROUND_T, downs: [0, 0], log: [], fallen: -1, winner: null, byJudge: false, judged: false,
    ref: { away: false, at: rand(5, 8) },       // 裁判官的視線：多半盯著場內，偶爾轉頭
    f, ev: [] };
}
const tiredOf = f => clamp((AR.TIRED - f.stam) / AR.TIRED, 0, 1);
const attacking = f => f.st === 'wind' || f.st === 'charge' || f.st === 'swing';
const incoming = f => attacking(f) || (f.st === 'beat' && (!f.b || f.b.bt !== null));      // 戰錘兩拍之間也算「下一下要來了」
const wornOut = (f, part) => f.wear[part] >= 1;
function toState(f, st, dur) { f.st = st; f.t = 0; f.dur = dur; if (st !== 'wind' && st !== 'charge') { f.k = 0; f.hold = false; } }
function toIdle(A, f) { toState(f, 'idle', 0); f.guardT = A.t; f.heavy = f.counter = f.foul = false; f.n = 0; }   // 收招後要重新把盾舉起來
function spend(A, f, v) { f.stam = Math.max(0, f.stam - v * ARMORS[f.armor].arena.drain * f.mod.drain / f.mod.cap); f.spentT = A.t; }
const spdOf = f => ARMORS[f.armor].arena.spd * (1 + 0.25 * tiredOf(f)) * f.mod.spd * (f.slow || 1);      // slow：打腿打中時由 js/zones.js 設
const windOf = t => t === 'head' ? AR.HEAD_WIND : ZN && t === 'leg' ? ZN.WIND : 1;

// 按下攻擊。一律先起手快劍；按住超過起手才進入蓄力，連點永遠只會是快劍
function pressAttack(A, i, target) {
  const f = A.f[i], foe = A.f[1 - i];
  if (A.phase !== 'fight') return false;
  f.quiet = A.t - f.tapT; f.tapT = A.t;        // 距離上一次點擊多久（戰錘跟拍要停手才算）
  if (f.st === 'beat') return pressBeat(A, i, target);
  if (f.st === 'rec' && f.dur - f.t < 0.12) { f.buf = target; f.hold = true; return true; }
  if (f.st !== 'idle') return false;
  f.counter = foe.st === 'parried';
  f.chain = !f.counter && A.t - f.endT < AR.CHAIN_GAP ? Math.min(3, f.chain + 1) : 0;   // 收招後立刻再砍：越砍越慢、越費力（反擊不算）
  f.target = target; f.atkId++; f.hold = true; f.buf = null; f.n = 0; f.q = 0; f.foul = false;
  toState(f, 'wind', f.W.light.wind * f.tell * spdOf(f) * windOf(target) * (f.counter ? 0.6 : 1) * (1 + AR.CHAIN * f.chain));
  f.hold = true;
  A.ev.push({ k: 'wind', i, target });
  return true;
}
// 戰錘跟拍：在圓環收緊的那一拍點下去才接得上；太早點＝亂拍，連打中斷（狂點不可能打出收尾重錘）
function startBeat(A, i) {
  const f = A.f[i], b = f.W.beat, win = AR.BEAT_WIN * (1 - 0.3 * tiredOf(f));
  f.ideal = b.gap * spdOf(f) * (f.tell > 1 ? b.tell : 1);
  toState(f, 'beat', f.ideal + win); f.win = win; f.cued = false; f.atkId++; f.heavy = f.counter = false;
  if (f.b) planBeat(A, i);
  A.ev.push({ k: 'beat', i, n: f.n });
}
function pressBeat(A, i, target) {
  const f = A.f[i], d = f.t - f.ideal;
  if (f.t < 0.10) return false;                 // 手指彈起時多碰的一下不罰
  // 沒停手的連點不算跟拍，矇不到連打
  if (d < -f.win || f.quiet < AR.BEAT_QUIET) { toState(f, 'rec', f.W.beat.off * spdOf(f)); f.n = 0; A.ev.push({ k: 'offbeat', i }); return false; }
  f.q = Math.abs(d) <= AR.BEAT_GOOD ? 1 : 0; f.n++; f.stats.beats++; f.stats.best = Math.max(f.stats.best, f.n + 1);
  if (target !== f.target) { f.target = target; f.atkId++; }
  toState(f, 'wind', f.W.beat.wind * spdOf(f) * (f.tell > 1 ? 1.4 : 1));
  A.ev.push({ k: 'onbeat', i, target, n: f.n, q: f.q });
  return true;
}
// 後撤步：只有輕甲退得開；不用看高低，但費體力、有冷卻，也不會打開對手的破綻
const canStep = (A, f) => f.armor === 'light' && f.st === 'idle' && A.phase === 'fight' && A.t - f.stepT >= AR.STEP_CD && f.stam > 0.08 && !(f.slow > 1);
function stepBack(A, i) {
  const f = A.f[i]; if (!canStep(A, f)) return false;
  f.guard = null; f.stepT = A.t; spend(A, f, AR.STEP_COST); toState(f, 'step', AR.STEP); A.ev.push({ k: 'step', i }); return true;
}
// 違規：刺面甲縫。傷害很大，但被裁判官看到就判你倒地一次；每回合只能賭一次
const foulRisk = A => AR.FOUL_SEEN[A.ref.away ? 1 : 0];
function pressFoul(A, i) {
  const f = A.f[i]; if (A.phase !== 'fight' || f.st !== 'idle' || f.fouled) return false;
  f.fouled = true; f.chain = 0; f.target = 'head'; f.atkId++; f.buf = null; f.n = f.q = 0; f.counter = false;
  toState(f, 'wind', AR.FOUL_WIND * f.tell * spdOf(f)); f.foul = true; A.ev.push({ k: 'wind', i, target: 'head', foul: true }); return true;
}
function aimAttack(A, i, target) { const f = A.f[i]; if (f.foul) return; if ((f.st === 'wind' && f.t < f.dur * 0.7) || f.st === 'charge') { if (f.target !== target) { if (ZN && f.st === 'wind' && !f.n) f.dur *= windOf(target) / windOf(f.target); f.target = target; f.atkId++; f.turned = f.atkId; } } else if (f.buf) f.buf = target; }
function releaseAttack(A, i) { A.f[i].hold = false; }
// 舉盾：h＝high／low／null（放開）。放開的瞬間就是「格擋」
function setGuard(A, i, h) {
  const f = A.f[i];
  if (h === f.guard) return;
  if (h === null) {
    if (f.st === 'idle' && A.t - f.heldT >= AR.HOLD_MIN && A.t - f.guardT >= AR.RAISE * 0.5 && A.t - f.parryT >= AR.PARRY_CD && A.phase === 'fight') { f.parryT = A.t; f.parryH = f.guard; }
  } else { if (f.guard === null) f.heldT = A.t; f.guardT = A.t; }
  f.guard = h;
}
const guardUp = (A, f) => f.st === 'idle' && f.guard !== null && A.t - f.guardT >= AR.RAISE;
const parryWin = f => AR.PARRY * f.W.guard.parry * (1 - 0.4 * tiredOf(f)) * f.mod.parry;
// 距離命中還有幾秒（畫面圓環與 AI 用）；蓄力中不知道何時放手＝Infinity
function etaOf(f) {
  if (f.st === 'swing') return f.dur - f.t;
  if (f.st === 'beat') return f.b && f.b.bt !== null ? Math.max(0, f.b.bt - f.t) + f.W.beat.wind * spdOf(f) * 1.4 + AR.SWING : Infinity;
  const ch = f.W.heavy.charge * spdOf(f);
  if (f.st === 'wind' && f.b && f.b.feint) return Math.max(f.dur, f.dur * f.b.feint + HEAT.feintT) - f.t + AR.SWING;     // 變招前的圓環就照「變完之後」的時間畫，不騙人
  if (f.st === 'wind') return f.dur - f.t + AR.SWING + (f.b && f.b.heavy && !f.n ? ch : 0);
  if (f.st === 'charge' && f.b) return (1 - f.k) * ch + AR.SWING;
  return Infinity;
}
// 對手的認真程度：你打得越好他越認真，他佔上風就鬆懈（玩家看得到提示；玩家自己不受影響）
const heatOf = b => clamp(b.heat + b.bias, -1.3, b.c.heat || 0);
const HEAT = { guard: 0.56, parry: 0.55, tell: 0.23, gap: 0.95, combo: 0.25, beat: 0.30, feint: 0.45, feintMax: 0.30, feintAt: 0.25, feintT: 0.62, feintGap: 0.46, feintLate: 0.85, read: 1.2, raw: 5, up: 0.18, down: 0.27, beatGuard: 0.30 };   // feint＝認真度超過 feintAt 後會「變招」（機率最高 feintMax）：起手就晃動兵器當預兆，過一半改打另一個高度，之後至少再留 feintT 秒
function addHeat(A, f, v) {
  const b = f.b; if (!b || !b.c.heat || b.c.even) return;      // even：認真程度整場固定，不看誰佔上風（騎士生涯用，只隨週數變）
  const h0 = b.heat; b.heat = clamp(b.heat + v, -1, b.c.heat);
  if (h0 < 0.6 && b.heat >= 0.6 && b.c.heat >= 0.6) A.ev.push({ k: 'heat', i: A.f.indexOf(f) });
}
function strike(A, i) {
  const a = A.f[i], d = A.f[1 - i], h = HIT_H[a.target], W = a.W, charged = a.heavy, fin = !!W.beat && a.n === 3, w = charged ? W.heavy : W.light, big = charged || fin;
  const rec = w.rec * spdOf(a) * (ZN ? ZN.rec(A, a, d) : 1), part = a.target, foul = a.foul, go = W.beat && !charged && !foul && a.n < 3;   // go＝戰錘可以接下一拍
  if (d.st === 'step' && d.t <= AR.STEP_SAFE) { d.stats.dodge++; toState(a, 'rec', rec * 1.6); A.ev.push({ k: 'dodge', i: 1 - i, target: part }); return; }
  if (d.st === 'idle' && A.t - d.parryT <= parryWin(d) && d.parryH === h) {
    a.poise = Math.max(0.05, a.poise - 0.05); d.stam = Math.min(d.mod.top, d.stam + 0.06 / d.mod.cap); d.stats.parry++; addHeat(A, a, 0.22);
    toState(a, 'parried', (big ? AR.OPEN_HEAVY : AR.OPEN) * W.open - (a.b ? AR.OPEN_CUT * Math.min(3, a.opened++) : 0)); A.ev.push({ k: 'parry', i: 1 - i, target: part }); return;
  }
  const counter = a.counter && d.st === 'parried';
  let dmg = foul ? AR.FOUL_POISE : w.poise * (charged ? 1 : W.beat ? W.beat.pow[a.n] * (a.q ? 1.12 : 1) : 1) * (part === 'head' ? AR.HEAD_POISE : ZN ? ZN.POISE[part] : 1);
  dmg *= W.vs[d.armor] * (1 + W.brittle * d.wear[part]);
  if (!counter) dmg *= 1 - AR.CHAIN_WEAK * a.chain;          // 不停手連砍：越砍越沒力，也打不斷對手
  dmg *= counter ? AR.COUNTER : d.st === 'gasp' ? 1.35 : 1;
  dmg *= 1 + (wornOut(d, 'chest') ? 0.25 : 0) + (part === 'head' && wornOut(d, 'head') ? 0.3 : 0) + (ZN && wornOut(d, 'leg') ? ZN.WOBBLE : 0);   // 甲壞了更容易被打倒
  dmg *= a.mod.dmg * (big ? a.mod.big : 1) * d.mod.recv; const bare = !!ZN && part === 'head' && ZN.bare(A, d); if (bare) dmg *= ZN.BARE; if (ZN) dmg *= ZN.brace(d, part);      // bare：對方正在打腿，頭露出來
  if (a.b && a.b.c.study && !foul) a.b.open[part] = clamp(a.b.open[part] + (guardUp(A, d) && d.guard === h ? -1 : 1), -3, 3);      // 冠軍賽：記得你哪一邊常漏掉
  if (guardUp(A, d) && d.guard === h) {
    const gd = W.beat && d.W.clash || d.W.guard;
    spend(A, d, (big ? 0.20 : 0.07) * W.shield * gd.cost * d.mod.block); d.stats.block++;
    d.poise = Math.max(0.05, d.poise - (big ? 0.08 : 0) - W.chip - dmg * gd.leak);
    if (d.stam <= 0 || (charged && W.beat)) { toState(d, 'stun', 0.85); A.ev.push({ k: 'break', i: 1 - i, target: part }); }   // 體力見底、或被蓄滿的戰錘砸中：盾被打開
    else A.ev.push({ k: 'block', i: 1 - i, target: part, heavy: big, n: a.n, W: a.weapon });
    spend(A, a, 0.03);
    if (go) startBeat(A, i); else toState(a, 'rec', rec * 1.3);      // 砍在盾上：震手、收招變慢；戰錘照樣接下一拍
    return;
  }
  const was = wornOut(d, part);
  d.wear[part] = Math.min(1, d.wear[part] + (foul ? AR.FOUL_PART : w.part * (charged ? 1 : W.beat ? W.beat.pow[a.n] * (a.q ? 1.5 : 1) : 1) / Math.pow(ARMORS[d.armor].parts[part], W.partExp)) * (part === 'head' ? d.mod.wearHead : d.mod.wearChest));
  d.poise -= dmg; d.hurtT = A.t; a.stats.hits++; if (big) a.stats.heavy++;
  A.ev.push({ k: 'hit', i: 1 - i, target: part, heavy: big, counter, foul, n: a.n, q: a.q, W: a.weapon, broke: !was && wornOut(d, part) });
  addHeat(A, d, HEAT.up); addHeat(A, a, -HEAT.down); if (ZN) ZN.hit(A, a, d, part, big, bare);
  if (foul) {
    a.stats.foul++;
    if (Math.random() < foulRisk(A)) { A.ev.push({ k: 'caught', i }); endRound(A, i, true); return; }
    A.ev.push({ k: 'unseen', i });
  }
  if (go) startBeat(A, i); else toState(a, 'rec', rec);
  if (d.poise <= 0) { d.poise = 0; endRound(A, 1 - i); return; }
  // 白棘虛晃過的那一劍腰腳沒跟上：到最後一刻前都打得斷（看到紫色就搶快劍）
  // 起手過了 commit 就不會被快劍打斷（互砍）；重擊一定打斷，戰錘連蓄力也打得斷
  const committed = !bare && ((d.st === 'wind' && d.t > d.dur * (d.b && d.b.feinted && d.b.c.lure ? HEAT.feintLate : d.W.commit)) || (d.st === 'charge' && !W.beat) || d.st === 'swing');
  if (d.st === 'parried') { d.dur = Math.min(d.dur, d.t + 0.45); return; }
  if (big || foul || (!committed && a.chain < 2)) toState(d, 'stun', big || foul ? 0.55 : 0.34);
}
function endRound(A, fallen, foul = false) {      // foul＝沒有真的倒地，是違規被判的
  A.fallen = fallen; A.judged = foul; A.log.push({ fallen, foul, t: AR.ROUND_T - A.left });
  if (fallen >= 0) { A.downs[fallen]++; if (foul) toIdle(A, A.f[fallen]); else toState(A.f[fallen], 'down', 9); }
  const o = A.f[fallen === 1 ? 0 : 1]; if (o.st !== 'rec') toIdle(A, o);
  if (fallen < 0) toIdle(A, A.f[0]);
  A.round++;
  if (fallen >= 0) { addHeat(A, A.f[fallen], 0.35); addHeat(A, A.f[1 - fallen], -0.35); }
  A.ev.push({ k: 'round', fallen, foul });
  if (A.downs[0] >= AR.DOWNS || A.downs[1] >= AR.DOWNS || A.round >= AR.ROUNDS) {
    // 三回合打完沒有人倒兩次：倒地少者勝；一樣多就由裁判官看盔甲損傷
    const w = [0, 1].map(j => A.f[j].wear.head + A.f[j].wear.chest + (A.f[j].wear.leg || 0));
    if (A.downs[0] !== A.downs[1]) A.winner = A.downs[0] < A.downs[1] ? 0 : 1;
    else { A.byJudge = true; A.winner = Math.abs(w[0] - w[1]) < 0.1 ? -1 : w[0] < w[1] ? 0 : 1; }
    A.phase = 'over';
  } else A.phase = 'down';
  A.phT = A.t;
}
function startRound(A) {
  for (const f of A.f) { if (ZN) ZN.rest(f); toIdle(A, f); f.stam = Math.min(f.mod.top, f.stam + AR.REST / f.mod.cap); f.poise = 1; f.parryT = -9; f.buf = null; f.fouled = false; f.opened = 0; if (f.b) { f.b.def = null; f.b.raw = 0; f.b.next = A.t + AR.BEAT * 3 + rand(0.5, 1.1); f.b.rest = false; } }
  A.left = AR.ROUND_T; A.fallen = -1; A.judged = false; A.ref = { away: false, at: A.t + rand(5, 8) }; A.phase = 'intro'; A.phT = A.t; A.ev.push({ k: 'intro' });
}
function stepFighter(A, i, dt) {
  const f = A.f[i], ar = ARMORS[f.armor].arena;
  f.t += dt; if (ZN) ZN.tick(f, dt);
  if (f.st === 'wind' && f.t >= f.dur) {
    if (f.foul) { spend(A, f, f.W.light.cost); toState(f, 'swing', AR.SWING); f.foul = true; A.ev.push({ k: 'swing', i }); }
    else if (f.hold && !f.n) { const over = f.t - f.dur; toState(f, 'charge', f.W.heavy.charge * spdOf(f)); f.t = over; f.hold = true; A.ev.push({ k: 'charge', i }); }
    else { f.heavy = false; spend(A, f, f.W.light.cost * (1 + 0.3 * f.chain)); toState(f, 'swing', AR.SWING); A.ev.push({ k: 'swing', i }); }
  } else if (f.st === 'charge') {
    const k0 = f.k; f.k = clamp(f.t / f.dur, 0, 1);
    if (k0 < 1 && f.k >= 1) A.ev.push({ k: 'charged', i });
    if (!f.hold || f.t > f.dur + 1.2) {           // 放手才揮；沒蓄滿就只是快劍
      f.heavy = f.k >= 1; spend(A, f, f.heavy ? f.W.heavy.cost : f.W.light.cost);
      const hv = f.heavy; toState(f, 'swing', AR.SWING); f.heavy = hv; A.ev.push({ k: 'swing', i, heavy: hv });
    }
  } else if (f.st === 'beat') {
    if (!f.b && !f.cued && f.t >= f.ideal - f.win) { f.cued = true; A.ev.push({ k: 'beatCue', i }); }      // 可以點了：出聲提示
    if (f.t >= f.dur) { toState(f, 'rec', f.W.beat.out * spdOf(f)); A.ev.push({ k: 'beatEnd', i }); }      // 沒接下一拍：正常收招
  } else if (f.st === 'swing' && f.t >= f.dur) strike(A, i);
  else if ((f.st === 'rec' || f.st === 'stun' || f.st === 'parried' || f.st === 'gasp' || f.st === 'step') && f.t >= f.dur) {
    if (f.st === 'rec') f.endT = A.t;
    const buf = f.st === 'rec' ? f.buf : null, held = f.hold; f.buf = null; toIdle(A, f);
    if (f.stam <= 0.02) { toState(f, 'gasp', 1.5); A.ev.push({ k: 'gasp', i }); }
    else if (buf) { pressAttack(A, i, buf); f.hold = held; }
  }
  // 體力：舉盾會慢慢消耗、放下休息才回；站穩值過一陣子沒挨打才回
  if (f.st === 'gasp') f.stam = Math.min(f.mod.top, f.stam + 0.24 * ar.regen * f.mod.regen / f.mod.cap * dt);
  else if (f.st === 'idle' && f.guard) f.stam = Math.max(0, f.stam - 0.035 * ar.drain / f.mod.cap * dt);
  else if (f.st !== 'charge' && f.st !== 'swing' && f.st !== 'beat' && A.t - f.spentT > 0.45) f.stam = Math.min(f.mod.top, f.stam + 0.13 * ar.regen * f.mod.regen / f.mod.cap * dt);
  if (f.st === 'charge') f.stam = Math.max(0, f.stam - 0.05 * ar.drain / f.mod.cap * dt);
  if (f.st === 'idle' && f.stam <= 0) { toState(f, 'gasp', 1.5); A.ev.push({ k: 'gasp', i }); }
  if (A.t - f.hurtT > 1.6) f.poise = Math.min(1, f.poise + 0.045 * f.mod.foot * dt);
}
// 簡單 AI：看到你起手才舉盾（會猜錯高度）；你舉盾就砍另一個高度；喘的時候會退開休息
// 看穿：四秒內連砍三下以上，或一直只攻不守（連出 HEAT.raw 次手都沒舉過盾、沒閃過）
const read = (b, now) => b.c.read > 0 && (b.raw >= HEAT.raw || !!b.tempo && b.tempo.length >= 3 && now - b.tempo[b.tempo.length - 3] < 4);
function planBeat(A, i) {       // 剛打完一拍：決定要不要接、打哪裡、多準（目標先擺出來，讓人看得見）
  const f = A.f[i], b = f.b, c = b.c, foe = A.f[1 - i];
  b.bt = Math.random() < c.beatP + HEAT.beat * Math.min(0, read(b, A.t) ? 0 : heatOf(b)) && f.stam > 0.12 ? clamp(f.ideal + gauss() * c.beatSig, 0.11, 9) : null;
  if (b.bt === null) return;
  b.bTarget = ZN ? ZN.aim(A, f, foe) : foe.guard && Math.random() < 0.6 ? (foe.guard === 'high' ? 'chest' : 'head') : Math.random() < 0.45 ? 'head' : 'chest';
  f.target = b.bTarget;
}
// 冠軍賽讀習慣：最近六次出手有四分之三以上打同一邊，就先防那一邊
function studyFoe(A, i, target) {
  const b = A.f[i].b, m = b.mem, was = b.habit;
  if (m.length >= CHAMP.studyN) { const h = m.filter(t => t === 'head').length / m.length; b.habit = h >= CHAMP.studyP ? 'head' : h <= 1 - CHAMP.studyP ? 'chest' : null; }
  m.push(target); if (m.length > 6) m.shift();
  if (b.habit && b.habit !== was) A.ev.push({ k: 'study', i, target: b.habit });
}
const missH = h => ZN ? ZN.miss(h) : h === 'high' ? 'low' : 'high';      // 舉錯盾
function brainStep(A, i) {
  const me = A.f[i], foe = A.f[1 - i], b = me.b, c = b.c, now = A.t, tired = tiredOf(me), h0 = heatOf(b), ht = read(b, now) ? Math.max(HEAT.read, h0) : h0, hot = Math.max(0, ht), guardP = c.guardP + HEAT.guard * ht, parryP = c.parryP + HEAT.parry * hot;
  if (foe.guard || foe.st === 'step') b.raw = 0;
  if (me.tell0 > 1) me.tell = me.tell0 * (1 - (ht > 0 ? c.hotTell : HEAT.tell) * ht);
  if ((me.st === 'wind' || me.st === 'charge') && (!b.heavy || me.k >= 1)) me.hold = false;
  if (b.feint && me.st === 'wind' && me.t >= me.dur * b.feint) {      // 變招：起手時就有「虛晃」預兆，換高低後再留足反應時間
    b.feint = 0; me.target = ZN ? b.to : me.target === 'head' ? 'chest' : 'head'; me.atkId++; me.dur = Math.max(me.dur, me.t + HEAT.feintT);
    if (c.twice && !b.again && Math.random() < c.twice) { b.again = true; if (ZN) b.to = ZN.swap(me, b.to); me.dur = me.t + HEAT.feintGap + HEAT.feintT; b.feint = (me.t + HEAT.feintGap) / me.dur; A.ev.push({ k: 'feintTell', i, again: true }); }      // 白棘：還會再換回來。圓環一直是紫色，換完同樣留足反應時間
    A.ev.push({ k: 'feint', i, target: me.target });
  }
  if (me.st === 'beat' && b.bt !== null && me.t >= b.bt) { b.heavy = false; const tg = b.bTarget; b.bt = null; pressBeat(A, i, tg); return; }
  if ((foe.st === 'wind' || (foe.st === 'beat' && incoming(foe))) && foe.atkId !== b.seen) {
    b.seen = foe.atkId; b.def = null; b.sawCharge = false; b.snatch = false;
    b.tempo = (b.tempo || []).filter(t => now - t < 4); if (!foe.n && foe.st === 'wind' && foe.t < 0.06 && !(ZN && foe.turned === foe.atkId)) { b.tempo.push(now); if (++b.raw === HEAT.raw && c.read) A.ev.push({ k: 'raw', i }); if (ZN) ZN.study(A, i, foe.target); else if (c.study) studyFoe(A, i, foe.target); } else if (ZN && foe.st === 'wind') ZN.restudy(A, i, foe.target);
    const rd = read(b, now) ? c.read : 0;
    if (foe.st === 'beat' && Math.random() < (c.snatch || 0)) { b.snatch = true; b.next = now + c.react * rand(0.5, 1); }
    else if (Math.random() < (guardP + rd * 0.6 + (foe.st === 'beat' ? HEAT.beatGuard : 0) + (ZN ? ZN.know(b, foe) : 0)) * (1 - 0.35 * tired)) {
      const kn = b.habit ? (b.habit === foe.target ? 1 : -1) : 0, right = Math.random() < (kn > 0 ? 0.99 : kn < 0 ? c.acc * 0.55 : c.acc), h = HIT_H[foe.target];      // 冠軍賽：料中你的習慣就幾乎不會擋錯；你臨時換邊他反而容易上當
      b.def = { at: now + c.react * rand(0.8, 1.25) * (wornOut(me, 'head') ? 1.35 : 1) * (kn > 0 ? 0.6 : 1), h: right ? h : missH(h), parry: Math.random() < parryP + rd + (ZN ? ZN.know(b, foe) : 0), step: me.armor === 'light' && Math.random() < c.stepP, off: 0.12 + gauss() * c.parrySig, rel: false };
    }
  }
  // 看到蓄力：時間充裕，多半會舉對盾，也更敢等到最後一刻格擋
  if (foe.st === 'charge' && (!b.sawCharge || foe.atkId !== b.seen)) {
    b.sawCharge = true; b.seen = foe.atkId;
    if (Math.random() < guardP + 0.25) { const right = Math.random() < c.acc + 0.08, h = HIT_H[foe.target]; b.def = { at: now + c.react * rand(0.8, 1.25), h: right ? h : missH(h), parry: Math.random() < parryP + c.vsHeavy, step: me.armor === 'light' && Math.random() < c.stepP, off: 0.08 + gauss() * c.parrySig * 0.6, rel: false }; }
  }
  if (b.def) {
    if (incoming(foe)) {
      const D = b.def;
      if (now >= D.at && read(b, now) && (me.st === 'wind' || me.st === 'charge') && me.t < 0.45) { toIdle(A, me); me.guardT -= AR.RAISE * 0.5; }   // 看穿連砍：收回剛起手的劍，先擋
      if (D.step) { if (now >= D.at && etaOf(foe) <= 0.2 + D.off * 0.3) { b.def = null; if (stepBack(A, i)) b.next = Math.min(b.next, now + AR.STEP + 0.05); } }
      else {
        if (now >= D.at && !D.rel && me.st === 'idle') setGuard(A, i, D.h);
        if (D.parry && !D.rel && me.guard && etaOf(foe) <= D.off) { D.rel = true; setGuard(A, i, null); }
      }
    } else { me.guard = null; b.def = null; b.next = Math.min(b.next, now + rand(0.12, 0.4)); }
  } else if (me.guard && !incoming(foe)) me.guard = null;
  if (me.st !== 'idle' || b.def) return;
  const open = foe.st === 'parried' || foe.st === 'gasp';
  if (ZN) ZN.punish(A, me, foe);
  if (me.stam < 0.22) b.rest = true; else if (me.stam > 0.5) b.rest = false;
  if (open) { if (!b.sawOpen) { b.sawOpen = true; b.next = Math.min(b.next, now + c.react * rand(0.8, 1.4)); } } else b.sawOpen = false;
  const snatch = b.snatch && foe.st === 'beat';
  if (now < b.next || (b.rest && !open) || (incoming(foe) && !snatch)) return;
  // 對手一直連砍：不跟著互砍，等他收招或停手才回擊
  const tp = b.tempo || [];
  if (!open && !snatch && read(b, now) && now - tp[tp.length - 1] < 1.3 && foe.st !== 'rec') return;
  b.snatch = false;
  const other = foe.guard ? (foe.guard === 'high' ? 'chest' : 'head') : null;
  const target = snatch ? 'chest' : ZN ? ZN.aim(A, me, foe) : other && Math.random() < 0.75 ? other : Math.random() < 0.45 ? 'head' : 'chest';
  const weak = ZN ? ZN.weak(me, foe, snatch) : c.study && !other && !snatch && b.open.head !== b.open.chest && Math.random() < 0.5 ? (b.open.head > b.open.chest ? 'head' : 'chest') : null;
  b.heavy = !snatch && (!me.b.sawOpen && Math.random() < c.heavyP && me.stam > 0.35 && !read(b, now) || foe.st === 'gasp' && foe.dur - foe.t > 1.2);
  pressAttack(A, i, weak || target); if (!b.heavy) me.hold = false;
  b.feint = !b.heavy && !open && !snatch && !b.feinted && Math.random() < Math.max(c.feintP || 0, Math.min(HEAT.feintMax, HEAT.feint * Math.max(0, ht - HEAT.feintAt))) ? rand(0.45, 0.55) : 0;
  b.again = false; if (b.feint && c.lure) { const g = foe.guard ? (ZN ? ZN.at(foe.guard) : foe.guard === 'high' ? 'head' : 'chest') : null; if (g && g !== me.target) { me.target = g; me.atkId++; } }      // 白棘：先對著你正護住的那一邊晃
  if (ZN && b.feint) b.to = ZN.swap(me, me.target);
  b.feinted = b.feint > 0; if (b.feinted) A.ev.push({ k: 'feintTell', i });      // 不會連續兩次變招
  b.next = now + (Math.random() < c.combo + HEAT.combo * hot ? 0.3 : rand(c.gap[0], c.gap[1]) * (1 + tired) * (1 - HEAT.gap * ht) * (!c.even && A.downs[1 - i] > A.downs[i] ? 2 : 1) + 0.9);   // 領先時不急著追打，給落後的人喘息
}
function stepArena(A, dt) {
  A.t += dt;
  const el = A.t - A.phT;
  if (A.phase === 'intro') { if (el >= AR.BEAT * 3) { A.phase = 'fight'; A.phT = A.t; A.ev.push({ k: 'fight' }); } return; }
  if (A.phase === 'down') { if (el >= AR.BEAT * 4) startRound(A); }
  if (A.phase !== 'fight') { for (const f of A.f) if (f.st !== 'down') { f.t += dt; if (f.st !== 'idle' && f.t > f.dur) toIdle(A, f); } return; }
  A.left -= dt;
  if (A.t >= A.ref.at) { A.ref.away = !A.ref.away; A.ref.at = A.t + (A.ref.away ? rand(2.0, 3.0) : rand(5, 9)); A.ev.push({ k: 'ref', away: A.ref.away }); }
  const order = Math.random() < 0.5 ? [0, 1] : [1, 0];
  for (const i of order) if (A.f[i].b) brainStep(A, i);
  const first = Math.random() < 0.5 ? 0 : 1;      // 同一格同時命中時不偏袒任何一方
  for (const i of [first, 1 - first]) if (A.phase === 'fight') stepFighter(A, i, dt);
  if (A.phase === 'fight' && A.left <= 0) { A.left = 0; endRound(A, -1); }
}
// </arena>
