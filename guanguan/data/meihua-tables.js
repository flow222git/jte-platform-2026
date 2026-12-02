// 觀觀 梅花易數起卦與體用表（canonical，meihua-v1）。梅花核心程式一律從這裡查表，不在程式裡另寫一份。
// 修改任何表或規則都要同步更新 guanguan/docs/meihua-verification.md 與下方 provenance。
// 查證：3a Task 3（2026-12-02）。古籍以維基文庫《梅花易數》卷一至卷三為主，另對中國哲學書電子化計劃的同書轉錄本
// （兩本有相同的簡轉繁錯字，判為同一數位來源，不算兩個獨立見證）。
// 現代對照：葉勁君《現代圖解梅花易數》節錄 PDF、大紀元〈梅花易數與鐵板神數〉（蓬萊子，2010）。來源 id 見 guanguan/data/sources.js。
// status：verified＝古籍原文與一個現代來源一致；pending＝古籍有（或只能推得）但現代來源未取得，或古籍沒寫；
// disputed＝來源之間（含與參考值）有分歧，由使用者決定。規則集 meihua-v1 整體仍為 pending，等使用者審過。
(() => {
  const GG = window.GG = window.GG || {};

  function deepFreeze(o) {
    Object.getOwnPropertyNames(o).forEach(k => {
      const v = o[k];
      if (v && typeof v === 'object') deepFreeze(v);
    });
    return Object.freeze(o);
  }

  const WS = 'wikisource-meihua';

  GG.MEIHUA = deepFreeze({
    version: 'meihua-tables-0.1.0',
    ruleSetId: 'meihua-v1',

    // 先天八卦數（卷一「周易卦數」）
    xiantian: { '乾': 1, '兌': 2, '離': 3, '震': 4, '巽': 5, '坎': 6, '艮': 7, '坤': 8 },

    // 地支數（年支、時支共用；卷一「年月日時起例」）
    branchNumber: {
      '子': 1, '丑': 2, '寅': 3, '卯': 4, '辰': 5, '巳': 6,
      '午': 7, '未': 8, '申': 9, '酉': 10, '戌': 11, '亥': 12
    },

    // 八卦五行（卷一「八宮所屬五行」）與五行生克（卷一「五行生克」）
    trigramElement: {
      '乾': '金', '兌': '金', '離': '火', '震': '木', '巽': '木', '坎': '水', '艮': '土', '坤': '土'
    },
    elementGenerates: { '金': '水', '水': '木', '木': '火', '火': '土', '土': '金' },
    elementOvercomes: { '金': '木', '木': '土', '土': '水', '水': '火', '火': '金' },

    // 規則。text 是我們的白話摘要（不是引文）；原文逐字見 quote 與 meihua-verification.md。
    rules: [
      {
        id: 'xiantian-number',
        text: '起卦用先天八卦數：乾一、兌二、離三、震四、巽五、坎六、艮七、坤八。',
        sourceId: WS, status: 'verified',
        quote: { original: '乾，一；兌，二；離，三；震，四；巽，五；坎，六；艮，七；坤，八。', location: '卷一・象數易理篇之一・周易卦數' },
        note: '卷二〈先天後天論〉另說今人多用洛書數（坎一坤二……離九），並主張起卦合用先天數。現代：大紀元文列同一組數。'
      },
      {
        id: 'branch-number',
        text: '年支、時支都以子一、丑二……亥十二計數。',
        sourceId: WS, status: 'verified',
        quote: { original: '如子年一數，丑年二數，直至亥年十二數。', location: '卷一・象數易理篇之一・年月日時起例' },
        note: '同段時支：「如子時一數直至亥時十二數」。現代：大紀元文以辰年 5、申時 9、酉時 10 計，一致。'
      },
      {
        id: 'divide-by-8',
        text: '卦數過八就以八遞除取餘數；整除（餘 0）取坤（8）。',
        sourceId: WS, status: 'pending',
        quote: { original: '過八數即以八數遞除。一八除不盡，再除二八，三八，直至除盡，以餘數作卦。如得八數整，即坤卦，更不必除也。', location: '卷一・象數易理篇之一・卦以八除' },
        note: '古籍明文「得八數整，即坤卦」。現代來源只寫「除盡 8 之餘數」，沒有講到整除的情形，故列 pending。'
      },
      {
        id: 'divide-by-6',
        text: '動爻以六遞除取餘數；不滿六就用原數；整除（餘 0）取上爻（6）。',
        sourceId: WS, status: 'pending',
        quote: { original: '如不滿六，止用此數為動爻，不必再除。如過六數，則除之一六，不盡再除二六、三六，直至除盡，以餘數作動爻。', location: '卷一・象數易理篇之一・爻以六除' },
        note: '整除取 6 是推得的：原文只說「不滿六」用原數、「過六」才除，恰為六的數照字面不除，即第六爻；但沒有像卦數那樣明寫「得六數整」。現代來源也沒講到。'
      },
      {
        id: 'time-cast',
        text: '時間起卦：年支數＋月數＋日數除八取上卦；再加時支數除八取下卦；年月日時總數除六取動爻。動爻不另加時。',
        sourceId: WS, status: 'verified',
        quote: { original: '年月日為上卦。年月日加時總數為下卦。又以年月日時總數取爻。', location: '卷一・象數易理篇之一・年月日時起例' },
        note: '觀梅占、牡丹占兩例數字與此一致。現代：大紀元文逐步演算觀梅占，同。'
      },
      {
        id: 'lunar-month-day',
        text: '月數、日數用農曆：正月一數至十二月十二數，初一一數至三十日三十數。',
        sourceId: WS, status: 'verified',
        quote: { original: '月如正月一數，直至十二月，亦作十二數。日數如初一一數，直至三十日，為三十數。', location: '卷一・象數易理篇之一・年月日時起例' },
        note: '「正月」「初一」「三十日」都是農曆用語。閏月怎麼計數，原文沒有寫（見 year-lunar 的 note）。現代：大紀元文用「十二月十七日」，同。'
      },
      {
        id: 'year-lunar',
        text: '年支依農曆年（正月初一換年），不依立春。',
        sourceId: WS, status: 'pending',
        quote: null,
        note: '原典沒有說年支在正月初一或立春換。卷一只寫「子年一數……亥年十二數」，占例只寫「辰年」「巳年」「寅年」，不寫西元年，無法反推。現代來源也沒找到明文。閏月怎麼計、子時跨日怎麼算，原文同樣沒寫。這條是計畫的假設，等使用者決定。'
      },
      {
        id: 'numbers-cast',
        text: '兩數起卦：第一數除八取上卦，第二數除八取下卦，兩數和除六取動爻。',
        sourceId: WS, status: 'disputed',
        quote: { original: '以一聲屬乾為上卦，以五聲屬巽為下卦，又以一乾五巽共六數，加酉時數共得十六數，以六除之', location: '卷一・象數易理篇之二・鄰夜扣門借物占' },
        note: '與參考值不同：參考值動爻＝兩數和÷6，不加時。原典凡以數（聲數、物數）起卦，動爻都加時數：卷一〈爻以六除〉「取爻當以時加之」、〈物數占例〉「即以卦數並時數總除六取動爻」、卷二〈先天後天論〉「故後天起卦定爻必加時而後可」，鄰夜扣門例與老人有憂色例也都加時。現代：大紀元文「總和加時數除 6 求動爻」。字占兩例（今日動靜、西林寺）則不加時。由使用者決定兩數起卦的動爻要不要加時。'
      },
      {
        id: 'single-number-cast',
        text: '單一數起卦：所見之數作上卦，時數作下卦（物數）或所聞之數加時數作下卦（聲音），動爻加時。',
        sourceId: WS, status: 'pending',
        quote: { original: '凡見有可數之物，即以此數起作上卦，以時數配作下卦。即以卦數並時數總除六取動爻。', location: '卷一・象數易理篇之一・物數占例' },
        note: '聲音占例的下卦寫法不同：「凡聞聲音，數得幾數，起作上卦，加時數配作下卦。」兩段下卦取法不一致，照錄。只有古籍，沒有現代來源，計畫也沒有要做這一法。'
      },
      {
        id: 'text-cast',
        text: '字數起卦：字數平均分上下；不勻則少的一半作上卦、多的一半作下卦。一字取筆畫；二、三字取字數；四至十字取平仄（平一、上二、去三、入四）；十一字以上只用字數。動爻取上下總數除六。',
        sourceId: WS, status: 'pending',
        quote: { original: '凡見字數如停勻，即平分一半為上卦，一半為下卦。如字數不勻，即少一字為上卦，取天輕清之義，以多一字為下卦，取地重濁之義。', location: '卷一・象數易理篇之一・字占' },
        note: '細則見〈一字占至十一字占〉。原文：二字「以一字為上卦，一字為下卦」、四字以上「只以平仄聲音調之。平聲為一數，上聲為二數，去聲為三數，入聲為四數」、十一字以上「止用字數……又合二卦總數取爻」。二字、三字取每字的數還是字數本身，原文沒說清楚（西林寺例取每字筆畫）。字占兩例動爻都不加時。只取得古籍，現代來源未取得；四至十字需要四聲資料，觀觀目前沒有。'
      },
      {
        id: 'mutual',
        text: '互卦：去掉本卦初爻與上爻，二、三、四爻為互卦下卦，三、四、五爻為互卦上卦。',
        sourceId: WS, status: 'verified',
        quote: { original: '互卦以重卦去了初爻及第六爻，以中間四爻分作兩卦，看得何卦。', location: '卷一・象數易理篇之一・互卦起例' },
        note: '原文沒有明說哪三爻為上、哪三爻為下；參考值的取法與觀梅、牡丹、今日動靜、西林寺四例書上所列互卦一致。現代：大紀元文同句轉述，並寫「此例互卦乾巽」。'
      },
      {
        id: 'mutual-qian-kun',
        text: '乾、坤兩卦沒有互卦（互出來仍是自己），改取變卦的互卦。',
        sourceId: WS, status: 'pending',
        quote: { original: '又云：乾坤無互，互其變卦。', location: '卷一・象數易理篇之一・互卦起例' },
        note: '參考值沒有這一條。「乾坤」指乾為天、坤為地兩個純卦（照字面推讀，原文沒有再解釋）。是否採用由使用者決定；沒有現代來源。'
      },
      {
        id: 'ti-yong',
        text: '動爻所在的經卦為用卦，另一個經卦為體卦。',
        sourceId: WS, status: 'verified',
        quote: { original: '夫體卦為靜，互卦為靜，用卦變卦則動也，此內卦之動靜也。', location: '卷三・斷占總訣篇之一・體用動靜之訣' },
        note: '卷二〈體用總訣〉亦說「借體用二字以寓動靜之卦」。觀梅（兌體、離用，初爻動）、牡丹（巽體，五爻動在乾）、老人有憂色（巽體，四爻動在乾）三例都合。現代：大紀元文「上卦兌金不變動為「體」，下卦離火變動的即是「用」」；葉勁君書收錄同一段體用動靜之訣。'
      },
      {
        id: 'relation-from-ti',
        text: '以體卦為我，看用卦五行對體卦的關係：用生體、體克用、比和、體生用、用克體，五種擇一。',
        sourceId: WS, status: 'verified',
        quote: { original: '體克用，諸事吉；用克體，諸事凶。體生用，有耗失之患；用生體，有進益之喜。體用比和，則百事順遂。', location: '卷二・體用生克篇之一・體用總訣' },
        note: '卷二〈人事占第二〉有相同五分法。觀觀只取這五個關係名稱，不採原文的吉凶論斷做分數。現代：葉勁君書收錄「生體則吉，剋體則凶，比和則吉」，大紀元文「用剋體為凶」。'
      }
    ],

    // 五種體用關係。quote 只放原典原文；name 是我們的名稱。
    relations: [
      {
        id: 'yong-sheng-ti', name: '用生體',
        quote: { original: '用生體，有進益之喜', sourceId: WS, location: '卷二・體用生克篇之一・體用總訣' },
        status: 'verified'
      },
      {
        id: 'ti-ke-yong', name: '體克用',
        quote: { original: '體克用，諸事吉', sourceId: WS, location: '卷二・體用生克篇之一・體用總訣' },
        status: 'pending'
      },
      {
        id: 'bi-he', name: '比和',
        quote: { original: '體用比和，則百事順遂', sourceId: WS, location: '卷二・體用生克篇之一・體用總訣' },
        status: 'verified'
      },
      {
        id: 'ti-sheng-yong', name: '體生用',
        quote: { original: '體生用，有耗失之患', sourceId: WS, location: '卷二・體用生克篇之一・體用總訣' },
        status: 'pending'
      },
      {
        id: 'yong-ke-ti', name: '用克體',
        quote: { original: '用克體，諸事凶', sourceId: WS, location: '卷二・體用生克篇之一・體用總訣' },
        status: 'verified'
      }
    ],

    // provenance：第一層是表格（key 與上方表名相同）。規則的出處寫在各 rule 內。
    provenance: {
      xiantian: {
        sourceIds: [WS, 'ctext-meihua', 'epochtimes-meihua-2010'],
        status: 'verified',
        note: '卷一「周易卦數」；卷二〈先天後天論〉「數自成乾一、兌二、離三、震四、巽五、坎六、艮七、坤八」。與參考值一致。'
      },
      branchNumber: {
        sourceIds: [WS, 'ctext-meihua', 'epochtimes-meihua-2010'],
        status: 'verified',
        note: '卷一「年月日時起例」子年一數至亥年十二數、子時一數至亥時十二數。與參考值一致。'
      },
      trigramElement: {
        sourceIds: [WS, 'wikipedia-zh-bagua'],
        status: 'verified',
        note: '卷一「八宮所屬五行」：「乾、兌，金；坤、艮，土；震、巽，木；坎，水；離，火。」與參考值、2a 的 palaceElement 一致。'
      },
      elementGenerates: {
        sourceIds: [WS],
        status: 'pending',
        note: '卷一「五行生克」：「金生水，水生木，木生火，火生土，土生金」。與 2a najia-tables 的同名表一致。本次沒有另取現代來源（2a 該表也沒有列出處），故列 pending。'
      },
      elementOvercomes: {
        sourceIds: [WS],
        status: 'pending',
        note: '卷一「五行生克」：「金克木，木克土，土克水，水克火，火克金。」與 2a najia-tables 的同名表一致。本次沒有另取現代來源，故列 pending。'
      },
      textEdition: '維基文庫《梅花易數》（卷一 revid 13881655、卷二 revid 1441921、卷三 revid 1441927），取得日期 2026-12-02。原文用「克」不用「剋」，引文照錄。',
      verifiedAt: '2026-12-02'
    }
  });
})();
