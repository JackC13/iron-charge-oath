'use strict';
// 試玩版的結果碼：把「玩到哪、輸幾次、玩多久、有沒有再玩、兩題答案」擠成 18 個字，朋友複製回傳就好。沒有名字、帳號、信箱，遊戲也不送出任何資料。
// 遊戲（js/trial/play.js）和解碼工具（tools/trial/decode.js）都讀這一份。欄位或意思改了要把 VER 加一，舊碼還是要解得開。
// 第 1 版：守橋前有衝陣，「玩到」第 5 格是衝陣，撞得夠重會跳過第一波。第 2 版（m7.9-t3）：沒有衝陣，第 5 格是守橋前那一頁；欄位和長度都一樣。第 3 版（m7.9-t4）：守橋第二波放鬆，欄位沒變。第 4 版（m7.9-t5）：多記「用過變弱的黑砧」「重打隊長幾次」，位元從長槍、鐵柵的輸場和從頭再玩各省一個；版次就是難度，不同版的輸贏不能放在一起比
const TCode = (() => {
const VER = 4, ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', SUM = 9, UNIT = 10;      // ABC：沒有 I、L、O、U，抄寫時不會看錯；UNIT：時間以幾秒為一格
// [欄位, 幾個位元]：總共 81 個，加上檢查碼 9 個，剛好 18 個字。OLD：第 1～3 版的排法。數字滿了就停在最大，解碼時寫「以上」
const OLD = [['ver', 3], ['at', 4], ['held', 2], ['end', 2], ['l0', 4], ['l1', 4], ['l2', 4], ['fall', 3], ['plays', 3], ['dragon', 3], ['slain', 1], ['again', 3], ['skip', 1], ['quit', 1], ['t0', 7], ['t1', 7], ['t2', 7], ['t3', 7], ['all', 8], ['q1', 2], ['q2', 3], ['touch', 1], ['nosave', 1]];
const F = OLD.map(([k, b]) => [k, b - (['l0', 'l2', 'again'].includes(k) ? 1 : 0)]).concat([['soft', 1], ['recap', 2]]), form = v => v < 4 ? OLD : F;
const AT = ['還沒開打', '長槍', '第二場（黑砧）', '決賽（鐵柵）', '奪冠', '守橋・還沒開打', '守橋・第一波', '守橋・第二波', '守橋・第三波', '看到結尾'], END = ['還沒打完', '三波都守住', '讓出橋', '倒在橋上'];
const Q1 = ['沒回答', '想', '不一定', '不想'], Q2 = ['沒回答', '長槍', '擂台', '守橋', '操作', '看不懂在幹嘛', '沒有卡住'];
const LEVEL = ['', 'm7.9-t1／t2：有衝陣，第二波沒放鬆', 'm7.9-t3：沒有衝陣，第二波沒放鬆', 'm7.9-t4：沒有衝陣，第二波放鬆', 'm7.9-t5：同 t4；黑砧連輸兩場後變弱，隊長可以重打'];
const at = o => o.ver === 1 && o.at === 5 ? '守橋・衝陣' : AT[o.at] || '？';
const sum = n => { let h = 7n; for (let i = 0n; i < 81n; i += 9n) h = (h * 131n + ((n >> i) & 511n)) % 509n; return h; };
function pack(o) {
  let n = 0n; const v = { ...o, ver: VER }; for (const k of ['t0', 't1', 't2', 't3', 'all']) v[k] = Math.round((v[k] || 0) / UNIT);
  for (const [k, b] of F) n = n << BigInt(b) | BigInt(Math.max(0, Math.min(2 ** b - 1, Math.round(+v[k] || 0))));
  n = n << BigInt(SUM) | sum(n); let s = ''; for (let i = 0; i < 18; i++) { s = ABC[Number(n & 31n)] + s; n >>= 5n; } return s.replace(/(.{6})(?=.)/g, '$1-');
}
function read(t) {      // 抄錯、少字都會說；大小寫和橫線不管
  const s = String(t).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1'); if (s.length !== 18) throw new Error(`應該是 18 個字，這裡有 ${s.length} 個`);
  let n = 0n; for (const c of s) { const i = ABC.indexOf(c); if (i < 0) throw new Error('有不認得的字：' + c); n = n << 5n | BigInt(i); }
  const q = n & 511n; n >>= 9n; if (sum(n) !== q) throw new Error('檢查碼不對，可能抄錯了'); const o = {}; for (const [k, b] of form(Number(n >> 78n)).slice().reverse()) { o[k] = Number(n & (1n << BigInt(b)) - 1n); n >>= BigInt(b); }
  if (o.ver < 1 || o.ver > VER) throw new Error(`這是第 ${o.ver} 版的碼，這支工具只讀到第 ${VER} 版`); for (const k of ['t0', 't1', 't2', 't3', 'all']) o[k] *= UNIT; return o;
}
const ms = s => s ? `${Math.floor(s / 60)} 分 ${String(s % 60).padStart(2, '0')} 秒` : '—';
const top = (o, k) => o[k] + (o[k] === 2 ** form(o.ver).find(q => q[0] === k)[1] - 1 ? ' 次以上' : '');
const tell = o => [['難度', LEVEL[o.ver]], ['玩到', at(o)], ['輸幾次', `長槍 ${top(o, 'l0')}、黑砧 ${top(o, 'l1')}、鐵柵 ${top(o, 'l2')}、守橋倒下 ${top(o, 'fall')}`], ...(o.ver < 4 ? [] : [['放鬆與重打', `${o.soft ? '用過' : '沒用到'}變弱的黑砧、${o.recap ? `重打隊長 ${top(o, 'recap')}${o.recap < 3 ? ' 次' : ''}` : '沒有重打隊長'}`]]), ['守橋', o.plays ? `打了 ${o.plays} 趟，最多守住 ${o.held} 波，最後一次：${END[o.end]}` : '沒打到'], ['各段時間', `長槍 ${ms(o.t0)}、黑砧 ${ms(o.t1)}、鐵柵 ${ms(o.t2)}、守橋 ${ms(o.t3)}`], ['全部時間', ms(o.all)],
  ['有沒有再玩', [o.plays > 1 && `再守橋 ${o.plays - 1} 趟`, o.dragon && `打龍 ${o.dragon} 次${o.slain ? '（打倒過）' : ''}`, o.again && `從頭再玩 ${o.again} 次`].filter(Boolean).join('、') || '沒有'], ['想再玩一次嗎', Q1[o.q1]], ['哪裡最卡', Q2[o.q2] || '？'], ['其他', [o.touch ? '手機或平板' : '電腦', o.skip && '略過教學', o.quit && '中途離開過', o.nosave && '這台存不了進度'].filter(Boolean).join('、')]];
return { F, VER, LEVEL, AT, END, Q1, Q2, pack, read, tell, ms };
})();
if (typeof module !== 'undefined') module.exports = TCode;
