// 觀觀 梅花易數驗收占例（canonical，只供測試）。全部取自維基文庫《梅花易數》卷一〈象數易理篇之二〉
// （sourceId: wikisource-meihua，卷一 revid 13881655），取得日期 2026-12-02。書上沒寫的欄位一律 null，不自己補。
//
// 欄位說明（每筆一個占例）：
//   id        占例代號
//   sourceId  來源 id（見 guanguan/data/sources.js）
//   location  卷次與篇名
//   excerpt   原文短摘錄（逐字）
//   input     起卦輸入，依書上所寫：
//     method 'time'：yearBranch 年支、lunarMonth 農曆月、lunarDay 農曆日、hourBranch 時支
//            書上只有干支年名與農曆月日，沒有西元日期，所以驗收時直接用這些數，不經曆法換算。
//     method 'numbers'：numbers [上卦數, 下卦數]；hourBranch 書上動爻有加時就填時支，否則 null
//            注意：參考值的兩數起卦「動爻不加時」，書上兩例都加時（見 meihua-verification.md 與 rules 的 numbers-cast）。
//     method 'text'：text 原字；counts [上卦數, 下卦數] 為書上算出的數；countBy 'tones'（平仄）或 'strokes'（筆畫）
//   expected  書上寫出的結果：
//     upper, lower   本卦上下經卦
//     moving         動爻（1＝初爻）
//     primary        本卦全名（寫法同 guanguan/data/hexagrams.js；書上只寫卦名時依卦名對應）
//     mutual         書上「互見……」列出的兩個經卦，照書上順序（書上未標上下；本檔各例書上順序剛好都是先上後下，
//                    但比對時建議當作不分順序的兩個經卦）
//     changed        變卦全名（寫法同 hexagrams.js）
//     ti, yong       書上明寫的體卦、用卦；沒寫則 null
//     relation       書上明寫的體用關係（relation id，見 GG.MEIHUA.relations）；沒寫則 null
//   bookText  書上對本卦、變卦、互卦的原寫法，供人工核對
//   note      其他說明
(() => {
  const GG = window.GG = window.GG || {};
  const SRC = 'wikisource-meihua';

  function deepFreeze(o) {
    Object.getOwnPropertyNames(o).forEach(k => {
      const v = o[k];
      if (v && typeof v === 'object') deepFreeze(v);
    });
    return Object.freeze(o);
  }

  GG.MEIHUA_ACCEPTANCE = deepFreeze([
    {
      id: 'guanmei',
      sourceId: SRC,
      location: '卷一・象數易理篇之二・觀梅占',
      excerpt: '辰年五數，十二月十二數，十七日十七數，共三十四數，除四八三十二，餘二，屬兌，為上卦，加申時九數，總得四十三數，五八除四十，餘得三數，為離，作下卦。',
      input: { method: 'time', yearBranch: '辰', lunarMonth: 12, lunarDay: 17, hourBranch: '申' },
      expected: {
        upper: '兌', lower: '離', moving: 1,
        primary: '澤火革', mutual: ['乾', '巽'], changed: '澤山咸',
        ti: '兌', yong: '離', relation: 'yong-ke-ti'
      },
      bookText: { primary: '澤火革', changed: '咸（「初爻變咸」）', mutual: '互見乾巽' },
      note: '體用見斷語「右兌金為體，離火克之」。與參考值逐項一致。'
    },
    {
      id: 'mudan',
      sourceId: SRC,
      location: '卷一・象數易理篇之二・牡丹占',
      excerpt: '以巳年六數，三月三數，十六日十六數，總得二十五數，除三八二十四數，餘一數為乾，為上卦。卯時四數，共得二十九數，又除三八二十四數，餘五為巽卦，作下卦，得天風姤。',
      input: { method: 'time', yearBranch: '巳', lunarMonth: 3, lunarDay: 16, hourBranch: '卯' },
      expected: {
        upper: '乾', lower: '巽', moving: 5,
        primary: '天風姤', mutual: ['乾', '乾'], changed: '火風鼎',
        ti: '巽', yong: '乾', relation: 'yong-ke-ti'
      },
      bookText: { primary: '天風姤', changed: '鼎（「得五爻動，變鼎卦」）', mutual: '互見重乾' },
      note: '體用見斷語「巽木為體，乾金克之」。'
    },
    {
      id: 'koumen',
      sourceId: SRC,
      location: '卷一・象數易理篇之二・鄰夜扣門借物占',
      excerpt: '以一聲屬乾為上卦，以五聲屬巽為下卦，又以一乾五巽共六數，加酉時數共得十六數，以六除之，二六一十二，得天風姤。第四爻變巽卦，互見重乾。',
      input: { method: 'numbers', numbers: [1, 5], hourBranch: '酉' },
      expected: {
        upper: '乾', lower: '巽', moving: 4,
        primary: '天風姤', mutual: ['乾', '乾'], changed: '巽為風',
        ti: null, yong: null, relation: null
      },
      bookText: { primary: '天風姤', changed: '巽卦（「第四爻變巽卦」）', mutual: '互見重乾' },
      note: '聞聲起卦（兩次叩門聲數）。動爻加酉時十數：1＋5＋10＝16，16÷6 餘 4。若照參考值不加時，6÷6 餘 0 取 6，動爻會是上爻，與書不合。書上沒寫體用。'
    },
    {
      id: 'laoren',
      sourceId: SRC,
      location: '卷一・象數易理篇之二・老人有憂色占',
      excerpt: '以老人屬乾為上卦，巽方為下卦，是天風姤；又以乾一巽五之數，加卯時四數，總十數，除六得四為動爻，是為天風姤之九四。',
      input: { method: 'numbers', numbers: [1, 5], hourBranch: '卯' },
      expected: {
        upper: '乾', lower: '巽', moving: 4,
        primary: '天風姤', mutual: ['乾', '乾'], changed: null,
        ti: '巽', yong: '乾', relation: 'yong-ke-ti'
      },
      bookText: { primary: '天風姤', changed: null, mutual: '互卦又見重乾' },
      note: '原法是「端法」（以人物取上卦、方位取下卦），這裡把書上的卦數當兩數輸入。書上沒寫變卦名，changed 為 null。體用見「巽木為體，乾金克之」。動爻同樣加時。'
    },
    {
      id: 'jinri-dongjing',
      sourceId: SRC,
      location: '卷一・象數易理篇之二・今日動靜如何',
      excerpt: '「今」平聲，一數；「日」入聲，四數；「動」去聲，三數，共八數，得坤為上卦。以「靜如何」為下卦，「靜」去聲，三數；「如」平聲，一數；「何」平聲，一數，共五數，得巽，為下卦。',
      input: { method: 'text', text: '今日動靜如何', countBy: 'tones', counts: [8, 5] },
      expected: {
        upper: '坤', lower: '巽', moving: 1,
        primary: '地風升', mutual: ['震', '兌'], changed: '地天泰',
        ti: null, yong: null, relation: 'yong-ke-ti'
      },
      bookText: { primary: '地風升', changed: '泰卦（「初爻動，變泰卦」）', mutual: '互見震、兌' },
      note: '動爻「八五總為十三數，除二六一十二，餘得一數」，不加時。relation 見卷二〈卦斷遺論〉「得地風升，初爻動，用克體卦」；本例原文沒有寫出哪個是體卦，ti、yong 為 null。轉錄本「以乎分」應為「以平分」。'
    },
    {
      id: 'xilin-si',
      sourceId: SRC,
      location: '卷一・象數易理篇之二・西林寺牌額占',
      excerpt: '以西字七畫為艮，作上卦；以林八畫為坤，作下卦。以上七畫下八畫總十五畫，除二六一十二，餘數得三，是山地剝卦。第三爻動，變艮，互見重坤。',
      input: { method: 'text', text: '西林', countBy: 'strokes', counts: [7, 8] },
      expected: {
        upper: '艮', lower: '坤', moving: 3,
        primary: '山地剝', mutual: ['坤', '坤'], changed: '艮為山',
        ti: null, yong: null, relation: 'bi-he'
      },
      bookText: { primary: '山地剝', changed: '艮（「第三爻動，變艮」）', mutual: '互見重坤' },
      note: '「林」字無兩勾作八畫，是書中情節，不是一般筆畫數；驗收時直接用書上的 counts。動爻不加時。relation 見卷二〈卦斷遺論〉「如起例中西林寺額得山地剝，體用互變，俱比和」。'
    }
  ]);
})();
