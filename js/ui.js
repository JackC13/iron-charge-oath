'use strict';
// 所有選單、按鈕與比武中的資訊。畫面＝狀態的函式：每頁一個函式回傳 HTML，內容有變才重建。
// 只用 css/ui.css 那幾種共用元件；按鈕一律用 data-do 指到 game.js 的 DO。
const UI = (() => {
// ---------- 共用元件 ----------
const K = (n, s) => TOUCH ? s : `${n} ${s}`;      // 有鍵盤才標快捷鍵
const btn = (go, label, { v = '', cls = '', sub = '', now = false } = {}) => `<button class="gb lead ${cls}${now ? ' now' : ''}" data-do="${go}" data-v="${v}" tabindex="-1">${label}${sub ? `<small>${sub}</small>` : ''}</button>`;
const cells = (n, max, cls = '') => `<span class="cells ${cls}">${Array.from({ length: max }, (_, i) => `<i${i < n ? ' class="f"' : ''}></i>`).join('')}</span>`;
const page = ({ title, back, right = '<span></span>', body, foot = '', fix = '', wide = false, cls = '' }) => `<div class="pg lead${wide ? ' wide' : ''}"><header>${back ? btn('esc', '‹ ' + back, { cls: 'mini grey' }) : '<span></span>'}<h1>${title}</h1>${right}</header><div class="arcade"></div><div class="bd ${cls}">${body}</div>${fix ? `<div class="fix">${fix}</div>` : ''}${foot ? `<footer>${foot}</footer>` : ''}</div>`;
const ruleBtn = () => btn('rules', K('H', '規則'), { cls: 'mini blue' });
const card = ({ go, v, cls = '', art = '', title, lines = [], on = false, tag = 'button' }) => `<${tag} class="card lead ${cls}${on ? ' on' : ''}"${go ? ` data-do="${go}" data-v="${v}" tabindex="-1"` : ''}>${art}<div><b>${title}</b>${lines.map(l => l[0] === '<' ? l : `<p>${l}</p>`).join('')}</div></${tag}>`;
const ARCH = 'M2 71V30Q5 13 29 2 53 13 55 30V71z';
const FRAME = `<svg viewBox="0 0 58 72" preserveAspectRatio="none"><path d="${ARCH}" fill="none" stroke="#0b0a0c" stroke-width="4.5"/><path d="${ARCH}" fill="none" stroke="#c9a24e" stroke-width="1.6"/></svg>`;
const niche = (name, cls = '') => `<span class="niche ${cls}">${Icons.art(name)}${FRAME}</span>`;      // 尖拱窗裡放一個圖示；名稱見 ui-icons.js
const bust = (col, armor) => `<span class="niche"><canvas data-bust="${col}" data-armor="${armor}"></canvas>${FRAME}</span>`;
const port = (name, cls = 'niche') => cls === 'niche' ? bust('', '').replace('data-bust="" data-armor=""', `data-port="${name}"`) : `<canvas class="${cls}" data-port="${name}"></canvas>`;      // 步戰騎士：對手半身像、奪冠站姿
const oppArt = o => o.col === 'red' ? bust('red', 'medium') : port(o.col), tone = { red: 'red', green: 'green', black: 'violet', white: 'ivory' };      // 對手半身像與卡片底色
const CUPMINI = (gold = true) => `<span class="mc">${Icons.art(gold ? 'trophy-gold' : 'trophy-silver')}</span>`;
const coin = n => `<i class="coin"></i>${n}`, won = C => (C.crowns ? `<i>${CUPMINI(false)}奪冠 ${C.crowns}</i>` : '') + (C.gold ? `<i>${CUPMINI()}金獎盃 ${C.gold}</i>` : '');      // 收藏：銀盃＝奪冠次數、金盃＝冠軍賽全勝
const weaponArt = k => niche(k);
const fitArt = k => niche(k), fitTag = k => MODS[k].mode === 'joust' ? '長槍' : '擂台';
const fitChips = ks => ks.map(k => `<div class="fit lead"><b>${MODS[k].name}</b><small>＋${MODS[k].pro}<br><u>－${MODS[k].con}</u></small></div>`).join('');
const nextLbl = () => G.cup.stage > 2 ? '領獎' : owePick() ? '選改造、下一場' : '看賽程、下一場';
const endLbl = w => w > 0 ? nextLbl() : !G.cup.champ ? '回賽程，可以重試' : w < 0 ? '看挑戰結果' : '回賽程，重新比過';      // 賽程一場打完的按鈕；w：1 勝、0 平、-1 敗
const modeArt = k => niche(k);
const shIcon = k => niche(k, 'tiny');
// 比武中的改造圖示（icons）與「第一次發生作用」的提示（pop）：提示出現時暫時換掉圖示，幾秒後收回
const POP_T = 2.8, popping = () => G.fitPop && G.rt - G.fitPop.t < POP_T && G.state !== 'result' && fitsNow().includes(G.fitPop.k);
const fitIcons = () => fitsNow().map(k => fitArt(k)).join(''), fitPopH = () => { const { k, good } = G.fitPop, m = MODS[k]; return `<div class="fitpop lead">${fitArt(k)}<div><b>${m.name}</b><small class="${good ? '' : 'bad'}">${good ? '＋' + m.pro : '－' + m.con}</small></div></div>`; };
const wear = (st, max = 12) => cells(Math.ceil(clamp(st, 0, 1) * max), max, st >= FATIGUE_AT ? 'ok' : st > 0.4 ? 'warn' : 'bad');

// ---------- 換裝元件：主畫面與賽程板共用 ----------
const opt = (go, v, label, { on = false, sub = '', cls = '' } = {}) => `<button class="opt lead ${cls}${on ? ' on' : ''}" data-do="${go}" data-v="${v}" aria-pressed="${on}" tabindex="-1">${on ? '<em class="ck">✓</em>' : ''}${label}${sub ? `<small>${sub}</small>` : ''}</button>`;
const statOf = (k, mode) => mode === 'joust' ? ARMORS[k] : ARMORS[k].arena, brief = t => t.split(/[、，；]/)[0];
// 紙娃娃：左邊是身上的部位，右邊是打開那一格的裝備。pic＝那一件的小圖（home.js 的圖層，沒載到就只有字）
const pic = n => `<span class="pic" data-pic="${n}"></span>`;
const tabs = mode => TABS.map(k => { const v = k === 'set' ? '' : G.gear[k], cl = gearClass(); return `<button class="opt tab lead${G.slot === k ? ' on' : ''}${k !== 'set' && v === 'none' ? ' empty' : ''}" data-do="slot" data-v="${k}" aria-pressed="${G.slot === k}" tabindex="-1">${G.slot === k ? '<em class="ck">▸</em>' : ''}${SLOT_NAME[k]}<small>${k === 'set' ? cl === 'none' ? '快穿' : sameSet() ? ARMORS[cl].name : '混搭' : k === 'weapon' ? WEAPONS[v].name : v === 'none' ? '沒穿' : ARMORS[v].name}</small></button>`; }).join('');
// 還沒有的：變暗、標價錢，點了先試穿
const item = (go, v, on, art, label, sub, k = v) => { const c = cost(k), w = c && G.info === 'buy' && G.want === k; if (c) sub = coin(c); return `<button class="opt item lead${on ? ' on' : ''}${c ? ' lock' : ''}${w ? ' want' : ''}" data-do="${go}" data-v="${v}" data-drag="${go}:${v}" aria-pressed="${on}" tabindex="-1">${on ? '<em class="ck">✓</em>' : ''}${art}<span class="nm">${label}${sub ? `<small>${sub}</small>` : ''}</span></button>`; };
const tray = mode => G.slot === 'weapon' ? WEAPON_ORDER.map(k => item('weapon', k, G.gear.weapon === k, pic(k), WEAPONS[k].name, '')).join('')
  : G.slot === 'set' ? ARMOR_ORDER.map(k => item('set', k, sameSet() === k, pic('body-' + k), ARMORS[k].name, '', 'set-' + k)).join('') + opt('set', 'none', '全部脫掉', { cls: 'strip' })
  : ARMOR_ORDER.map(k => item('wear', G.slot + '-' + k, G.gear[G.slot] === k, pic(G.slot + '-' + k), PIECE[G.slot][k], '')).join('');
const setOpt = (go, k) => { const q = go === 'weapon' ? k : 'set-' + k; return opt(go, k, go === 'weapon' ? WEAPONS[k].name : k === 'none' ? '無' : ARMORS[k].name, { on: go === 'weapon' ? G.gear.weapon === k : sameSet() === k, ...(c => c ? { sub: coin(c), cls: 'lock' + (G.info === 'buy' && G.want === q ? ' want' : '') } : {})(k === 'none' ? 0 : cost(q)) }); };      // 賽程板：整套換，混搭回主畫面配
const easePick = (ez, tiny) => [[true, '見習', '對手較慢，有提示'], [false, '正式', '對手全力出手']].map(([v, a, b]) => opt('ease', v ? 1 : 0, tiny ? a : a + '賽', { on: ez === v, sub: tiny ? '' : b, cls: tiny ? 'half' : '' })).join('');
const champPick = () => [[false, '小賽程', '一般的對手'], [true, '冠軍賽', '輸一場就從頭再來']].map(([v, a, b]) => opt('champ', v ? 1 : 0, a, { on: G.cup.champ === v, sub: b })).join('');
// 說明列：剛點的那一項的優缺點，文字沿用 rules.js
function tell(mode, foe, bars = true) {
  const a = gearClass(), g = G.gear, w = WEAPONS[g.weapon], pc = (n, q) => `<b>${n}</b><p>＋${q.pros}</p><p class="minus">－${q.cons}</p>`;
  if (G.info === 'hello') return '<b>歡迎來到石冠城</b><p>選部位，把裝備拖到騎士身上，或點一下穿上。</p><p>輕甲和長劍是您的，其他的用錢幣買或贏賽程拿。</p>';
  if (G.info === 'buy') {
    const k = G.want, c = cost(k), miss = need(k), from = ['cup', 'champ'].flatMap(m => PRIZE[m].map((q, i) => q === k ? `${m === 'cup' ? '小賽程' : '冠軍賽'}第 ${i + 1} 場` : '')).find(Boolean), on = G.state === 'title', set = miss.length > 1;
    return `<div class="shop"><div><b>${gearName(k)}<i>${on ? '試穿中' : `您有 ${G.coin} 錢幣`}</i></b><p>${WEAPONS[k] ? '＋' + WEAPONS[k].pros : set || /^set/.test(k) ? '還少' + miss.map(q => SLOT_NAME[q.split('-')[0]]).join('、') : ARMORS[k.split('-')[1]].name + '的' + SLOT_NAME[k.split('-')[0]]}</p><p>${from ? '贏' + from + '也會拿到' : '可以分件買'}</p></div>${btn('buy', G.coin < c ? `還差 ${c - G.coin}` : `買下 ${c}`, { cls: 'mini ' + (G.coin < c ? 'grey' : 'green') })}</div>`;
  }
  if (G.info === 'weapon') return pc(w.name + (mode === 'joust' ? '<i>擂台才用得到</i>' : ''), w);
  if (G.info === 'mode') return { cup: G.cup.champ ? '<b>冠軍賽</b><p>連贏三場得金獎盃，輸一場就從頭再來。</p><p>每場送一件重甲，但對手會讀你的習慣。</p>' : '<b>小賽程</b><p>連贏三場就奪冠，輸了可以重試。</p><p>每贏一場拿錢幣、裝備，再選一項改造。</p>', joust: '<b>長槍比武</b><p>馬上衝鋒，三回合計分。</p><p>猜盾位、催馬、最後一瞬出槍。</p><p>贏一場得 20 錢幣。</p>', arena: '<b>鐵欄之戰</b><p>下馬擂台：劍盾或戰錘。</p><p>看兵器舉盾，格擋後反擊。</p><p>贏一場得 20 錢幣，見習賽 10。</p>' }[G.sel];
  if ((G.info === 'opp' || G.info === 'foe') && foe) return `<b>${foe.name}</b><p>${foe.weapon ? WEAPONS[foe.weapon].name + '。' : ''}${foe.rumor}${foe.weapon ? '' : '。'}</p><p>他也會暗中選甲，進場才揭曉。</p>`;
  if (a === 'none') { const miss = SLOTS.filter(k => g[k] === 'none'); return miss.length === 3 ? '<b>只剩短褲</b><p>涼快，但是不能上場。</p><p>頭盔、身甲、護腿都穿上才能出戰。</p>' : `<b>還沒穿好</b><p>還差${miss.map(k => SLOT_NAME[k]).join('、')}，穿齊才能出戰。</p><p>輕重可以混搭，依重量算成輕、中或重甲。</p>`; }
  const q = statOf(a, mode); return pc(`${sameSet() ? '' : '混搭，'}算${ARMORS[a].name}<i>${sameSet() ? ARMORS[a].full.replace(/^.*（|）$/g, '') : SLOTS.map(k => SLOT_NAME[k][0] + ARMORS[g[k]].name[0]).join('、')}</i>`, q) + (bars ? `<div class="bars">${Object.entries(q.bars).map(([n, v]) => `<span>${n}${cells(v, 5)}</span>`).join('')}</div>` : '');
}
// ---------- 每一頁 ----------
const stShort = st => st.title.slice(0, st.title.indexOf('・'));
const PAGES = {
  title() {
    const C = G.cup, cup = G.sel === 'cup', mode = cup ? cupNow().mode : G.sel, bare = gearClass() === 'none', warn = G.rt - G.warnT < 5, L = cupList(), st = L[Math.min(C.stage, 2)], fresh = !cupStarted(), foe = cup ? st.opp : G.sel === 'arena' ? ARENA_OPPS[G.ar.opp] : OPPONENTS.find(o => o.key === G.ar.foe);
    const gear = G.tab === 'gear', left = C.out ? '止步' : C.stage > 2 ? '已奪冠' : `第 ${C.stage + 1}／3 場`;
    const sub = cup ? fresh && C.crowns && !C.out ? champPick() : `<div class="prog lead"><span class="pips">${L.map((q, i) => `<i class="${i < C.stage ? 'w' : i === C.stage && !C.out ? 'n' : ''}">${i < C.stage ? '✓' : i + 1}</i>`).join('')}</span><span>${C.out ? `冠軍賽止步第 ${C.out.i + 1} 場` : C.stage > 2 ? '三戰全勝，去領獎！' : `${C.champ ? '冠軍賽' : '這一場'}：${mode === 'joust' ? '長槍' : '擂台'}，對${st.opp.short}`}</span></div>`
      : G.sel === 'joust' ? OPPONENTS.map(o => opt('foe', o.key, `對${o.short}`, { on: G.ar.foe === o.key })).join('')
      : Object.keys(ARENA_OPPS).map(k => opt('opp', k, !portrait ? ARENA_OPPS[k].short.slice(0, 2) : ARENA_OPPS[k].short, { on: G.ar.opp === k })).join('') + easePick(G.ar.ease, true);
    const go = cup ? C.out || C.stage > 2 ? '看賽程結果' : owePick() ? '先選一件改造' : `先看賽程，對${st.opp.short}` : `對${foe.short}`;
    // 底部選單：開著的那一格浮起來；選好的模式一直有勾，開著換裝時也看得到
    const dock = (go, v, art, label, sub, open, on) => `<button class="dk lead${open ? ' open' : ''}${on ? ' on' : ''}" data-do="${go}" data-v="${v}" aria-pressed="${open || on}" tabindex="-1">${on ? '<em class="ck">✓</em>' : ''}${niche(art)}<b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</button>`;
    const docks = dock('gear', '', 'visor', '換裝', TOUCH ? '' : '0', gear, false) + [['cup', '小賽程'], ['joust', '長槍'], ['arena', '鐵欄']].map(([k, a], i) => dock('mode', k, k, a, TOUCH ? '' : i + 7, !gear && G.sel === k, G.sel === k)).join('') + dock('rules', '', 'judge-front', '規則', TOUCH ? '' : 'H', false, false);
    const name = { cup: C.champ ? '冠軍賽' : '小賽程', joust: '長槍比武', arena: '鐵欄之戰' }[G.sel];
    return `<div class="home ${gear ? 'gearing' : 'moding'}${bare ? ' bare' : ''}"><div class="hd"><h1>鐵衝之約</h1></div><span class="got"><i class="cn" aria-label="錢幣 ${G.coin}">${coin(G.coin)}</i>${won(C)}</span><span class="ver">${BUILD}</span><div class="slot">${SLOTS.map(k => `<i class="hit ${k}" data-hit="${k}"></i>`).join('')}</div>`
      + (gear ? `<div class="side wep${warn ? ' ask' : ''}" role="group" aria-label="裝備">${tray(mode)}</div>` : '') + (warn ? `<div class="cry lead" role="alert">${G.warn}</div>` : `<div class="tell lead">${tell(mode, foe)}</div>`)
      + `<div class="sub" role="group" aria-label="${gear ? '部位' : '對手與賽程'}">${gear ? tabs(mode) : sub}</div>${btn('act', '出戰', { cls: 'fire go' + (bare ? ' wait' : ''), sub: bare ? '先把盔甲穿齊' : cup ? `${name}・${left}` : `${name}，${go}` })}<nav class="dock" aria-label="主選單">${docks}</nav></div>`;
  },
  cup() {
    const C = G.cup; if (C.stage > 2) return champion(); if (C.out) return ended(); const L = cupList(), st = L[C.stage], m = G.cupMsg, ask = G.rt - G.askReset <= 3, fresh = !cupStarted();
    const cards = L.map((q, i) => {
      const done = i < C.stage, now = i === C.stage, s = done ? `✓ 勝　${C.log[i].txt}${C.log[i].ease ? '（見習）' : ''}` : now ? (C.tries[i] ? C.champ ? '還沒分出勝負' : `試了 ${C.tries[i]} 次，還沒拿下` : '現在輪到這一場') : '還沒開始', pz = prizeOf(i);
      return card({ tag: 'div', cls: 'stage ' + (done ? 'blue' : now ? 'red' : 'off'), art: oppArt(q.opp), title: q.title, lines: [`${q.opp.name}<span class="pl"><br>${q.place}</span>${now ? `<span class="ru"><br>${q.opp.weapon ? WEAPONS[q.opp.weapon].name + '。' : ''}${q.opp.rumor}</span>` : ''}`, `<div class="st">${s}${done ? '' : `<span class="pz">獎品：${gearName(pz)}${owns(pz) ? `（已有，換 ${EARN.swap} 錢幣）` : ''}</span>`}</div>`] });
    }).join('<div class="chain"></div>');
    const kind = fresh && C.crowns ? `<div class="row kind">${champPick()}</div>` : '', warn = G.rt - G.warnT < 5, ez = st.mode === 'arena' && !C.champ;
    const note = C.champ ? '<b>輸一場就從頭再來，改造也會清空。</b>連贏三場得金獎盃。對手更會讀你的習慣、反應更快，血量和傷害不變；擂台一律正式賽。' : `連贏三場就奪冠。輸了可以重試，不會淘汰。`;
    return page({ title: C.champ ? '冠軍賽' : '小賽程', back: '主畫面', right: ruleBtn(), wide: !portrait, cls: 'cupbd', body: kind
      + (m ? `<div class="msg lead ${m.win ? 'win' : m.lose || m.bad ? 'lose' : ''}"><b>${m.head}</b>${m.txt}</div>` : `<p class="note">${note}${G.noSave ? '<br>（這裡存不了進度，關掉就會重來）' : fresh ? '' : '進度會自動記住。'}</p>`.replace(/^.*$/s, q => C.mods.length && !G.noSave ? '' : q)) + (C.mods.length ? `<div class="fits">${fitChips(C.mods)}</div>` : '') + `<div class="stages">${cards}</div>`
      + (C.mods.length ? '' : '<p class="note thin">每贏一場，可以選一件裝備改造（決賽除外），只在這一屆有效。</p>'),
      fix: `<div class="gear${warn ? ' ask' : ''}">${ARMOR_PICK.map(k => setOpt('set', k)).join('')}<span></span>${WEAPON_ORDER.map(k => setOpt('weapon', k)).join('')}</div>${warn ? `<div class="cry lead" role="alert">${G.warn}</div>` : `<div class="tell thin">${tell(st.mode, null, false)}</div>`}${ez && portrait ? `<div class="row ez">${easePick(C.ease)}</div>` : ''}`,
      foot: (cupStarted() ? btn('reset', ask ? '再按一次' : K('R', '重新開始'), { cls: 'sub ' + (ask ? 'red' : 'grey'), sub: ask ? '確定清掉進度' : '從第一場打起' }) : '') + (ez && !portrait ? easePick(C.ease) : '') + btn('act', (C.tries[C.stage] ? '再戰' : '前往') + stShort(st), { cls: 'fire', sub: `對${st.opp.short}` }) });
  },
  refit() {      // 贏一場：兩件改造選一件
    const C = G.cup, m = G.cupMsg, k = G.fitSel;
    return page({ title: '裝備改造', back: '主畫面', wide: !portrait, cls: 'refit', body: `${m ? `<div class="msg lead ${m.win ? 'win' : ''}"><b>${m.head}</b>${m.txt}</div>` : ''}<h2 class="sec">選一件，只在這一屆有效</h2><div class="${portrait ? 'list' : 'row'}">`
      + C.offer.map((q, i) => card({ go: 'fit', v: q, cls: MODS[q].mode === 'joust' ? 'blue' : 'green', on: k === q, art: fitArt(q), title: `${TOUCH ? '' : i + 1 + '. '}${MODS[q].name}<i>${fitTag(q)}</i>`, lines: ['＋' + MODS[q].pro, `<p class="minus">－${MODS[q].con}</p>`] })).join('') + `</div><p class="note next">接下來：${cupList().slice(C.stage).map(q => `${stShort(q)}${q.mode === 'joust' ? '長槍' : '擂台'}，對${q.opp.short}`).join('<br>　　　　')}</p>`
      + (C.mods.length ? `<h2 class="sec">已經裝上</h2><div class="fits">${fitChips(C.mods)}</div>` : ''), foot: btn('act', k ? `裝上${MODS[k].name}` : '先點一件', { cls: k ? '' : 'grey' }) });
  },
  coach() {
    const c = G.coach, q = c.pages[c.i];
    return page({ title: `操作 ${c.i + 1}／${c.pages.length}`, back: '返回', right: btn('skip', K('S', '跳過'), { cls: 'mini grey' }), wide: !portrait, cls: 'coach', body: `<canvas class="lead" data-coach="${q.f}"></canvas><h2>${q.t}</h2><p>${q.d}</p>${TOUCH ? '' : `<p class="key">鍵盤：${q.k}</p>`}`, foot: btn('act', c.i < c.pages.length - 1 ? '下一頁' : '知道了，出陣！') });
  },
  rules() {
    const ar = G.mode === 'arena', ls = ar ? ARENA_RULES : JOUST_RULES;
    return page({ title: ar ? '鐵欄之戰・規則' : '長槍比武・規則', back: '返回', cls: 'rules', body: ls.map(l => { const [, k, t] = l.match(/^(.)｜(.*)$/); return `<p><b>${k}</b>${t}</p>`; }).join('')
      + (TOUCH ? '' : `<p><b>鍵</b>${ar && ZN ? ZN.keyRule : ar ? '按住 W／↑ 護頭、S／↓ 護身；J／空白鍵 打身、K 打頭（按住＝重擊）；A 後撤步；F 違規' : '空白鍵＝衝鋒、催馬、出槍；↑ 頭盔、↓ 盾／胸；Q 切換盾位；Enter 返回'}</p>`),
      foot: btn('coach', K('H', '操作示意'), { cls: 'blue' }) + btn('act', '知道了') });
  },
  loading() {      // 擂台的大圖第一次進場才載；慢或失敗都有出路
    const q = G.loadArt, n = 6, f = Math.min(n, Math.round(q.n / q.of * (n - 1)) + 1);
    return page({ title: G.mode === 'arena' ? '前往領主中庭' : '前往比武場', back: '返回', cls: 'loadpg', body: `${G.mode === 'arena' ? port(q.opp) : bust(q.opp, 'medium')}<h2>${q.fail ? '有些圖沒載完' : G.mode === 'arena' ? '正在點亮擂台…' : '正在備馬…'}</h2>${cells(q.fail ? 0 : f, n)}<p class="note">${q.fail ? '請檢查網路後再試一次，進度都還在。' : G.rt - q.t > 8 ? '網路有點慢，還在載入…' : `${G.opp.name}已經在場上等你`}</p>`, foot: q.fail ? btn('act', '重試') : '' });
  },
  arena() {      // 擂台打完的結果（打鬥中不出現）
    const A = G.A; if (!A || A.phase !== 'over' || A.t - A.phT < 1.6) return ''; const me = A.f[0].stats, win = A.winner === 0;
    return `<div class="res arena lead"><h2>${A.winner < 0 ? '平手，榮譽均分' : win ? '勝利！你還站在場上' : `敗北：${G.opp.short}勝`}</h2><p class="note">${A.byJudge ? '倒地次數相同，裁判官看盔甲損傷判定' : `對手倒地 ${A.downs[1]} 次　你倒地 ${A.downs[0]} 次`}</p><div class="tally">`
      + A.log.map((l, i) => `<div><span>${ROUND_NAMES[i]}</span><span class="${l.fallen === 1 ? 'b' : l.fallen === 0 ? 'r' : ''}">${l.fallen < 0 ? '時間到，無人倒地' : (l.fallen === 0 ? '你' : G.opp.short) + (l.foul ? '違規，判倒地' : '倒地')}（${l.t.toFixed(0)} 秒）</span></div>`).join('')
      + `</div><p class="note">命中 ${me.hits}（重擊 ${me.heavy}）・擋下 ${me.block}・格擋 ${me.parry}${me.dodge ? `・閃 ${me.dodge}` : ''}${me.best > 1 ? `・最長 ${me.best} 連打` : ''}</p>${payH()}${G.V.promoted ? '<p class="note b">見習過關！下一場改正式賽。</p>' : ''}`
      + btn('act', G.inCup ? endLbl(A.winner < 0 ? 0 : win ? 1 : -1) : G.backLbl || '回主畫面') + '</div>';
  },
};
const payH = () => { const p = G.pay; return p ? `<p class="pay"><span>${coin('+' + p.coin)}</span>${p.item ? `<b>獲得${gearName(p.item)}！</b>` : p.swap ? `<small>${gearName(p.swap)}已經有了，換成錢幣</small>` : ''}</p>` : ''; };      // 這一場的收入：擂台與長槍的結果頁共用
const ROSE = '<div class="rose"></div>';
function champion() {
  const C = G.cup, t = C.tries.reduce((a, b) => a + b, 0), g = C.champ;
  return page({ title: g ? '冠軍中的冠軍' : '石冠城冠軍', back: '主畫面', cls: 'champ', wide: !portrait, body: `<div class="trophy${g ? ' gold' : ''}">${ROSE}${port('win-' + C.weapon, 'winner')}${g ? `<span class="cupbig">${CUPMINI()}</span>` : ''}</div><h2>${g ? '金獎盃到手！' : '三戰全勝！'}</h2><p class="note">傳令官：「勝者——${PLAYER.short}！」</p><div class="tally">${cupList().map((q, i) => `<div><span>${q.opp.short}</span><span class="b">${C.log[i].txt}${C.log[i].ease ? '（見習）' : ''}　第 ${Math.max(1, C.tries[i])} 次</span></div>`).join('')}</div><p class="note shelf">${won(C)}<br>這一屆出場 ${t} 次<br>${t <= 3 ? '一次都沒輸，全場起立！' : g ? '下一屆換一組對手，再來一座？' : '冠軍賽已開放：對手會讀你的習慣'}</p>`,
    foot: btn('act', '再來一屆', { sub: '換一組對手' }) + btn('gold', K('C', g ? '再打冠軍賽' : '挑戰冠軍賽'), { cls: 'fire', sub: '輸一場就從頭再來' }) });
}
function ended() {      // 冠軍賽輸了：這次挑戰到此為止，只能從第一場重來
  const C = G.cup, o = C.out, L = cupList(), q = L[o.i];
  return page({ title: '冠軍賽', wide: !portrait, cls: 'cupbd out', body: `<div class="msg lead lose"><b>止步第 ${o.i + 1} 場：敗給${q.opp.short}</b>這次挑戰結束，裝備改造已清空。可以從第一場再挑戰，資格和獎盃都還在。</div><div class="stages">`
    + L.map((s, i) => card({ tag: 'div', cls: 'stage ' + (i < o.i ? 'blue' : i === o.i ? 'red' : 'off'), art: oppArt(s.opp), title: s.title, lines: [`${s.opp.name}<span class="pl"><br>${s.place}</span>`, `<div class="st">${i < o.i ? '✓ 勝　' + o.won[i] : i === o.i ? '✕ 敗　' + o.txt : '沒有打到'}</div>`] })).join('<div class="chain"></div>')
    + `</div><p class="note">下次對${q.opp.short}：${q.tip}</p><p class="note shelf">${won(C)}</p>`,
    foot: btn('esc', K('Esc', '回主選單'), { cls: 'sub grey' }) + btn('act', '從頭挑戰冠軍賽', { sub: `第一場對${L[0].opp.short}` }) });
}

// ---------- 比武中的資訊與按鈕 ----------
const JOUSTING = ['ready', 'charge', 'result', 'turn', 'matchEnd'];
const set = (id, h) => { const e = $(id); if (e.h !== h) { e.h = h; e.innerHTML = h; dirty = true; } }, show = (id, v) => { const e = $(id); if (e.hidden === v) { e.hidden = !v; dirty = true; } };
let dirty = true, boxTop = 0, topB = 0, last = '', lastState = '', glow = -1, actKey = '';
function plate(i) { const s = G.stam[i], a = ARMORS[i ? G.oppArmor : G.playerArmor].name; return `<b>${i ? G.opp.short : PLAYER.short}</b><div class="n"><i>${G.scores[i]}</i><span>${a}</span></div>${wear(s)}`; }
function act(cls, t, s) { const k = cls + t + s; if (k === actKey) return; actKey = k; const [c, ...n] = cls.split(' '); $('act').className = 'gb lead now ' + c; $('actT').innerHTML = t + (s ? `<small>${s}</small>` : ''); }
function result() {
  const r = G.res, w = (who, c, o) => `<div><h3 class="${c}">${who} ${o.pts >= 0 ? '+' : ''}${o.pts}</h3><ul>${o.lines.map(l => `<li>${l}</li>`).join('')}</ul></div>`, rn = ROUND_NAMES[G.round - 1] || '加賽', d = r.p.pts - r.o.pts;
  return `<h2>${rn}：${d > 0 ? '你佔上風' : d < 0 ? '對手佔上風' : '平分秋色'}</h2><div class="ver2">${w('你', 'b', r.p)}${w(G.opp.short, 'r', r.o)}</div><p class="sum">總分 ${G.scores[0]}：${G.scores[1]}</p>`;
}
function matchEnd() {
  const [a, b] = G.scores, f = v => (v >= 0 ? '+' : '') + v;
  return `<h2>${a > b ? '勝利！石冠城為你歡呼' : b > a ? `敗北：${G.opp.short}勝` : '平手，榮譽均分'}</h2><p class="sum">總分 ${a}：${b}</p><div class="tally" style="margin:0 auto">${G.history.map((h, i) => `<div><span>${ROUND_NAMES[i] || '加賽'}</span><span><span class="b">你 ${f(h.p)}</span>　<span class="r">對手 ${f(h.o)}</span></span></div>`).join('')}</div>${payH()}`;
}
function joust() {
  const s = G.state, P = G.P, near = s === 'charge' && !G.res;
  set('pb', plate(0)); set('po', plate(1)); const pp = popping(); show('jfit', pp); if (pp) set('jfit', fitPopH());
  const n = Math.max(3, G.history.length + (s === 'ready' || s === 'charge' ? 1 : 0)), rn = s === 'matchEnd' ? '終局' : ROUND_NAMES[s === 'result' || s === 'turn' ? G.round - 1 : G.round] || '加賽';
  set('mid', `${rn}<div id="pips">${Array.from({ length: n }, (_, i) => { const h = G.history[i]; return `<i class="${h ? h.p > h.o ? 'p' : h.p < h.o ? 'o' : 'd' : i === G.round && s !== 'result' ? 'now' : ''}"></i>`; }).join('')}</div>`);
  set('say', G.herald); const so = near && G.rt - G.heraldT > 2.4 ? 0 : 1; if ($('say').o !== so) { $('say').o = so; $('say').style.opacity = so; }
  const hint = near && chargeProg() < 0.6; show('info', s === 'ready' || hint);
  if (s === 'ready') { set('info', G.clues.map(([k, t], i) => `<p class="${k === '槍' ? 'r' : k === '甲' ? 'y' : ''}"><b>${k}</b>${t}${i === G.clues.length - 1 ? '<em>線索不保證</em>' : ''}</p>`).join('')); $('info').className = 'lead'; } else if (hint) { set('info', G.hint); $('info').className = 'lead hint'; }
  show('pick', s === 'ready'); show('met', near || s === 'ready'); show('res', s === 'result' || s === 'matchEnd' || s === 'turn');
  if (s === 'ready') set('pick', `<div class="row">${['head', 'body'].map(k => `<button class="opt lead now${G.playerTarget === k ? ' on' : ''}" data-do="target" data-v="${k}" tabindex="-1">打${TARGETS[k].name} ${TARGETS[k].pts} 分<small>${TARGETS[k].desc}</small></button>`).join('')}</div>`
    + `<div class="row">${SHIELD_ORDER.map(k => `<button class="opt sh lead now${G.playerShield === k ? ' on' : ''}" data-do="shield" data-v="${k}" tabindex="-1">${shIcon(k)}${POSTURES[k].name}</button>`).join('')}</div><p id="trade">${POSTURES[G.playerShield].name}：${POSTURES[G.playerShield].trade}</p>`);
  if (s === 'result') set('res', result()); else if (s === 'matchEnd') set('res', matchEnd());
  if (near || s === 'ready') { const v = Math.round(P.sp * 12); set('met', `${fitsNow().length ? `<div class="fi">${fitIcons()}</div>` : ''}<label><span>馬速</span>${cells(v, 12, P.sp > 0.85 ? 'hot' : '')}</label><label><span>${P.fat > 0.05 ? '喘' : '體力'}</span>${wear(G.stam[0])}</label>`); }
  let g = 0;
  if (s === 'ready') act('red', '放馬衝鋒', `鎖定${TARGETS[G.playerTarget].name}，衝鋒中不能改`);
  else if (s === 'result') act('', G.resultPanel && G.resultPanel.over ? '聽宣判' : '下一回合', '');
  else if (s === 'turn') act('grey', '換邊', '');
  else if (s === 'matchEnd') act('', G.inCup ? endLbl(Math.sign(G.scores[0] - G.scores[1])) : G.backLbl || '回主畫面', '');
  else if (G.res) act('grey', '交鋒！', Joust.canSkip() ? '點一下快轉' : '');
  else if (G.zoneT === null) { const f = G.beat % 1; g = f <= 0.3 || f >= 0.8 ? 0.7 : 0; act('blue', '催馬', G.spurMsg && G.rt - G.spurMsgT < 0.6 ? G.spurMsg : '跟著蹄聲，亮起時點'); }
  else if (G.strikeT !== null) act('grey', '已出槍', '');
  else if (!G.armed) act('grey', '停手', G.rt - G.blockT < 0.4 ? '先停手！' : '手離開，等按鈕變紅');
  else { act('fire', '出槍', '圓環合攏時點'); g = 0.25; }
  if (g !== glow) { glow = g; $('glow').style.opacity = g; }
  set('keys', portrait || TOUCH ? '' : s === 'ready' ? '↑ 頭盔　↓ 盾／胸　Q 切換盾位　空白鍵 衝鋒' : near ? '空白鍵：催馬；慢動作時先停手，按鈕變紅再按一下出槍' : 'Enter／Esc／點擊：繼續');
}

// ---------- 擂台：狀態列、按鈕板、字幕 ----------
const AW = 10;
function aplate(i) {
  const A = G.A, f = A.f[i], d = i ? G.opp : PLAYER, low = f.poise < 0.3, dn = Array.from({ length: AR.DOWNS }, (_, k) => `<i class="dn${k < A.downs[i] ? ' f' : ''}"></i>`).join('');
  const st = v => Math.ceil(clamp(v, 0, 1) * AW), part = k => { const w = f.wear[k]; return `<span class="${w >= 1 ? 'x' : w > 0.5 ? 'w' : ''}">${PART_NAME[k]} ${w >= 1 ? '壞了' : Math.round((1 - w) * 10) * 10 + '%'}</span>`; };
  return `<div class="nm"><b>${d.short}</b><em>${ARMORS[f.armor].name}</em>${dn}</div><label>站穩${cells(st(f.poise), AW, low ? 'bad blink' : '')}</label><label>體力${cells(st(f.stam), AW, f.st === 'gasp' || f.stam <= 0.22 ? 'bad' : f.stam < AR.TIRED ? 'warn' : 'ok')}</label><div class="pt">${ZN ? ZN.parts(f) : part('head') + part('chest')}</div>`;
}
const place = (id, r) => { const k = [r.x, r.y, r.w, r.h].map(q => Math.round(q)).join(), e = $(id); if (e.k !== k) { e.k = k; const [x, y, w, h] = k.split(','); e.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`; dirty = true; } };
const half = (on, t, s, hint) => `<div class="hf${on ? ' on' : ''}${hint ? ' hint' : ''}"><b>${t}</b><small>${s}</small></div>`;
function arena() {
  const A = G.A, V = G.V, me = A.f[0], op = A.f[1], on = A.phase === 'fight', over = A.phase === 'over', hm = me.weapon === 'hammer';
  set('a0', aplate(0)); set('a1', aplate(1));
  set('amid', `${over ? '終局' : ROUND_NAMES[Math.min(A.phase === 'down' ? A.round - 1 : A.round, 2)]}<b class="${on && A.left < 10 ? 'hot' : ''}">${Math.ceil(A.left)}</b><small>倒兩次敗</small>`);
  const age = G.rt - G.heraldT, say = !!G.herald && (!on || age < 3); set('asay', G.herald); if ($('asay').o !== say) { $('asay').o = say; $('asay').style.opacity = say ? 1 : 0; dirty = true; }
  if ($('atop').low !== on) { $('atop').low = on; $('atop').classList.toggle('low', on); dirty = true; }      // 小螢幕對打時字幕放到腳下，不蓋裁判
  const tip = G.rt - V.tipT < 2.8 && !over; show('atip', tip); if (tip) set('atip', V.tip);
  place('padG', LY.padG); place('padA', LY.padA); place('foul', LY.foulBtn);
  const fk0 = fitsNow().length > 0 && !over; show('afit', fk0); if (fk0) { place('afit', { ...LY.foulBtn, x: LY.padG.x, w: portrait ? Math.min(LY.padG.w, 176) : LY.padG.w }); set('afit', popping() ? fitPopH() : fitIcons()); }
  // 見習賽：盾板直接亮出該舉哪一格（虛晃時亮換完之後的那一格）
  const fk = op.st === 'wind' && op.b.feint > 0, up = (op.target === 'head') !== fk, hint_ = ZN && on && A.ease && incoming(op) && me.st === 'idle' && ZN.need(op), hint = on && A.ease && incoming(op) && me.st === 'idle' && me.guard !== (up ? 'high' : 'low'), ctr = on && op.st === 'parried' && me.st === 'idle';
  if (ZN) ZN.pads(set, A, hint_, ctr); else {
  set('padG', ctr && TOUCH ? '<div class="big">點這裡<br>也能反擊</div>' : half(me.guard === 'high', hm ? '高架' : '高盾', '護頭', hint && up) + half(me.guard === 'low', hm ? '低架' : '低盾', '護身', hint && !up));
  const at = attacking(me), hd = me.target === 'head';
  set('padA', ctr ? '<div class="big">反擊！</div>' : on && (me.st === 'beat' || me.st === 'charge') ? `<div class="bar${hd ? ' on' : ''}">▲ ${hm ? '錘頭' : '砍頭'}・重</div>${me.st === 'beat' ? `<div class="dots">${[0, 1, 2, 3].map(k => `<i class="${k <= me.n ? 'f' : ''}"></i>`).join('')}</div>` : ''}<div class="bar${hd ? '' : ' on'}">▼ ${hm ? '錘身' : '刺身'}・快</div>` : half(at && hd, hm ? '錘頭' : '砍頭', '慢・重') + half(at && !hd, hm ? '錘身' : '刺身', '快'));
  }
  $('padA').classList.toggle('beat', on && (me.st === 'beat' || me.st === 'charge') && !ctr); $('ahud').classList.toggle('off', !on);
  const aw = A.ref.away && !me.fouled; $('foul').className = 'lead' + (aw ? ' go' : '') + (me.fouled || !on ? ' no' : '') + (LY.foulBtn.w < 190 ? ' tight' : '');
  set('foul', `<span class="eye">${Icons.art(aw ? 'eye-shut' : 'eye-open')}</span><div><b>${TOUCH ? '' : 'F '}違規・刺臉（面甲縫）</b><small>${me.fouled ? '這回合用過了' : aw ? `裁判沒在看！被抓 ${Math.round(foulRisk(A) * 100)}%` : `被抓 ${Math.round(foulRisk(A) * 100)}%＝判倒地`}</small></div>`);
  set('akeys', TOUCH ? '' : ZN ? ZN.keys(me, hm) : '按住 W／↑ 護頭、S／↓ 護身（擊中前放開＝格擋）　J／空白鍵 打身、K 打頭' + (hm ? '（跟著圓環點＝連打）' : '（按住再放＝重擊）') + (me.armor === 'light' ? '　A／← 後撤步' : '') + '　F 違規');
}

// ---------- 每格更新 ----------
function frame() {
  const s = G.state, j = JOUSTING.includes(s); if (s !== lastState) { lastState = s; dirty = true; $('app').classList.toggle('arena', s === 'arena'); $('app').classList.toggle('vsHammer', s === 'arena' && G.opp.weapon === 'hammer'); $('app').classList.toggle('vsThorn', G.opp.col === 'white' && (j || s === 'arena')); $('hud').hidden = !j; $('ahud').hidden = $('r').hidden = s !== 'arena'; $('page').hidden = j; $('page').className = j || s === 'title' || s === 'arena' ? '' : 'dim'; $('page').style.pointerEvents = s === 'arena' ? 'none' : ''; }
  if (s === 'arena' && G.A) arena();
  if (j) joust();
  else {
    const h = PAGES[s](); if (h !== last) {
      const b = $('page').querySelector('.bd'), y = b && b.dataset.s === s ? b.scrollTop : 0; last = h; $('page').innerHTML = h; dirty = true;
      const n = $('page').querySelector('.bd'); if (n) { n.dataset.s = s; n.scrollTop = y; const on = !y && n.querySelector('.card.on,.stage.red'); if (on && n.scrollHeight > n.clientHeight + 4 && on.offsetTop + on.offsetHeight > n.clientHeight + n.offsetTop) n.scrollTop = on.offsetTop - n.offsetTop - 40; }
      Hero.pics($('page'));
      for (const c of $('page').querySelectorAll('[data-bust]')) Joust.portraitOn(c, c.dataset.bust, c.dataset.armor);
      for (const c of $('page').querySelectorAll('[data-port]')) Foot.portraitOn(c, c.dataset.port);
    }
    mark();
    if (s === 'coach') { const c = $('page').querySelector('[data-coach]'); if (c) coachArt(c, c.dataset.coach, G.rt - G.stateT); }
  }
  if (dirty) { dirty = false; if (s === 'arena') { const tb = $('atip').hidden ? null : $('atip').getBoundingClientRect(); LY.topB = $('asay').o && $('asay').getBoundingClientRect().top < H * 0.4 ? $('asay').getBoundingClientRect().bottom : (tb && tb.top < H * 0.4 ? tb : $('a0').getBoundingClientRect()).bottom; LY.blocks = ['a0', 'a1', 'amid', 'atip', 'asay', 'afit', 'akeys'].filter(k => !$(k).hidden && (k !== 'asay' || $(k).o)).map(k => $(k).getBoundingClientRect()).filter(q => q.width).map(q => ({ x: q.left, y: q.top, w: q.width, h: q.height })); } if (s === 'title') { const r = $('page').querySelector('.slot').getBoundingClientRect(); boxTop = r.bottom + (portrait ? 8 : 0); Hero.place(r, $('page').querySelectorAll('[data-hit]')); } if (j) { boxTop = Math.min($('ctl').getBoundingClientRect().top, H); topB = $('top').getBoundingClientRect().bottom; if (!portrait) boxTop = !$('pick').hidden ? $('pick').getBoundingClientRect().top : $('res').hidden ? H : $('res').getBoundingClientRect().top; } }
}
// ---------- 鍵盤焦點（主畫面與賽程板） ----------
// 記的是「哪一顆」（data-do:data-v），頁面重建後照樣找得回來。方向鍵走到那個方向最近的一顆，Tab 依序走
const keyOf = b => b.dataset.do + ':' + b.dataset.v, spots = () => [...$('page').querySelectorAll('[data-do]')], focused = () => spots().find(b => keyOf(b) === G.kb);
function mark() { const f = G.kbOn ? focused() : null, o = $('page').querySelector('.foc'); if (o !== f) { if (o) o.classList.remove('foc'); if (f) { f.classList.add('foc'); f.scrollIntoView({ block: 'nearest' }); } } }
function move(d) {
  const L = spots(), cur = focused() || L.find(b => b.dataset.do === 'act'); if (!cur) return; let to = null;
  if (d === 'Next' || d === 'Prev') to = L[(L.indexOf(cur) + (d === 'Next' ? 1 : L.length - 1)) % L.length];
  else {
    const c = q => { const r = q.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [x, y] = c(cur), v = d === 'Up' || d === 'Down', g = d === 'Up' || d === 'Left' ? -1 : 1; let best = 1e9;
    for (const b of L) { if (b === cur) continue; const [bx, by] = c(b), a = g * (v ? by - y : bx - x), o = Math.abs(v ? bx - x : by - y); if (a > 6 && a + o * 2 < best) { best = a + o * 2; to = b; } }
  }
  if (!focused() && !to) to = cur; if (to) { G.kb = keyOf(to); mark(); }
}
function refresh() { dirty = true; last = null; for (const k of ['padG', 'padA', 'foul', 'afit']) $(k).k = ''; }      // null：下一格一定重畫。用空字串的話，剛好在進擂台那一刻改變視窗大小，載入畫面會被當成已經清掉、一直蓋著
return { frame, refresh, move, focused, panelTop: () => boxTop, topB: () => topB, PAGES, kit: { K, btn, cells, page, card, niche, opt, tabs, tray, tell, coin, oppArt, fitArt, fitChips, port } };      // PAGES、kit：給 ?career=1 加頁面用的（js/career/play.js）
})();

const JOUST_RULES = [
  '賽｜石冠城外比武場。禮儀槍（鈍頭）三回合計分，平手就加賽；戰槍賽制尚未開放。',
  '①｜衝鋒前鎖定目標：頭盔 3 分，只怕對手高盾；盾／胸 2 分，目標大，但對手低盾時多半只擦過。起跑後不能改。',
  '②｜看「線索」猜他的盾位：第一回合靠傳聞；之後他哪裡被扎實打中就護哪裡，沒挨打又得分就照舊，沒挨打也沒得分就丟開盾硬拚。這是習慣，不是保證。',
  '③｜自己的盾位：高盾護頭盔，但後仰易落馬、槍較晃；低盾護盾胸，但露出頭盔；無盾不擋、挨打最痛，但出槍最穩最準。高盾護頭但不是萬無一失，槍尖抬得夠高會越過盾緣。他記得你上回合的盾位，專找露出來的地方打。',
  '④｜衝鋒中跟著蹄聲點「催馬」：越快越有力，但槍尖越晃。看「對手近景」：前傾要早一點出槍，後仰稍等。',
  '⑤｜慢動作一到先停手，按鈕變紅後，等圓環收緊再點一下。太早槍尖下壓，可能打到馬匹。',
  '甲｜輕甲馬快手穩，但易落馬；重甲難落馬、撞得重，但馬慢、槍易在板甲上折斷，打久會喘；中甲均衡。',
  '白｜白棘爵士和赤橡相反：你上回合打哪裡，他就先護哪裡；他算準你會換盾位，專打你上回合護住的地方。',
  '造｜小賽程每贏一場選一件改造（決賽除外），有好處也有代價，只在那一屆有效。',
  '錢｜打完一場就有錢幣，贏得多、輸了也有一點；錢幣可以買裝備。賽程每贏一場另外送一件，賽程板上會先寫。改造只在那一屆有效，裝備買了就一直是您的。',
  '冠｜奪冠一次後開放冠軍賽，輸一場就從頭再來：對手出槍更準，連兩回合做一樣的事會被記住，線索也沒那麼準。',
  '分｜頭盔 3／胸甲或盾 2／擦過 1、斷槍 +2、落馬 +5（下一回合重新上馬）；打到腰帶以下或馬匹 −3。',
];
