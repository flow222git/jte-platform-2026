// 觀觀 六爻納甲排盤驗收占例（canonical）。供 Task 5 驗收測試用：依書上的月建、日辰直接輸入干支排盤，
// 再逐項比對書上列出的盤。全部取自維基文庫《增刪卜易》（sourceId: wikisource-zengshan-buyi），
// 取得日期 2026-12-01；不捏造，書上沒寫的欄位一律 null。
//
// 欄位說明（每筆一個占例）：
//   id            占例代號
//   dated         true＝書上寫明月建與日辰；false＝書上沒寫月建（可能只有日辰或全無日期），只比對有寫的項目
//   dateInherited true＝同一事再占，書上沒有重寫月日，月建日辰承接前一卦（見 note）
//   question      所占之事（書上原話節錄）
//   monthBranch   月建地支（如 '辰'）；書上寫「辰月」
//   dayStem, dayBranch  日辰干支（如 '乙'、'卯'）
//   voidStated    書上明說旬空的地支（只收書上講到的，不是我們推算的）；沒講則為 []
//   original      本卦 { number: 文王序, fullName, binary: 初爻到上爻（1 陽 0 陰，與 hexagrams.js 相同） }
//   changed       之卦（沒有動爻則 null），格式同 original
//   moving        動爻位置（1＝初爻）
//   book          書上列出的盤：
//     palace, generation  書上沒有明寫時為 null（宮與世代可由排盤推得，不列入「書上所寫」）
//     world, response     世、應所在爻位（依書上「世」「應」字標記）
//     lines         初爻到上爻六筆 { position, relative, branch, element }；書上的盤不寫天干，故不列天干
//     changedLines  動爻變出的爻 { position, relative, branch, element }（六親依本卦宮，書上即如此寫）
//     hidden        書上明說的伏神 { position, relative, branch, element, flyingBranch }（伏在第幾爻、飛神地支）。
//                   書上只講用神的伏神；排盤依「缺哪一種六親就列伏神」可能列出更多，多出的不算不符，
//                   但書上列的每一筆都必須出現在排盤結果中。
//     spirits       書上列出的六神（初爻到上爻），沒列則 null
//   stemsGiven    書上的盤是否寫天干（本檔各例皆 false）
//   skipChecks    驗收時要跳過的項目（機器可讀），格式 '<欄位>.<爻位>'，如 'spirits.3' 表示不比第三爻六神。
//                 只用在書本身前後不一、或轉錄可疑的格子；原因寫在 anomalies。
//   hiddenMode    'subset'：book.hidden 每一筆都必須出現在排盤結果中（位置、六親、地支、飛神都相同），
//                 排盤多列出的伏神不算不符。本檔各例皆為 'subset'。
//   voidMode      'subset'：voidStated 每一個地支都必須屬於排盤算出的日旬空；書上沒講到的旬空不比。
//
// 月建只有地支：書上只寫「辰月」之類，不寫月干，所以本檔刻意不提供月干（也沒有年柱、時柱）。
// 驗收時以 monthBranch 與日辰干支直接輸入排盤；月干、年柱、時柱不比對。
//   anomalies     轉錄或書上與規則不合之處（逐字記錄，驗收時要排除或另外判斷）
//   source        { sourceId, locator, url, excerpt }  excerpt 為短摘錄
//   note          其他說明
(() => {
  const GG = window.GG = window.GG || {};
  const SRC = 'wikisource-zengshan-buyi';

  function deepFreeze(o) {
    Object.getOwnPropertyNames(o).forEach(k => {
      const v = o[k];
      if (v && typeof v === 'object') deepFreeze(v);
    });
    return Object.freeze(o);
  }
  const L = (position, relative, branch, element) => ({ position, relative, branch, element });

  GG.NAJIA_ACCEPTANCE = deepFreeze([
    {
      id: 'zsby-xunkong-jiaren-bi',
      dated: true, dateInherited: false,
      question: '占求財',
      monthBranch: '辰', dayStem: '乙', dayBranch: '卯',
      voidStated: ['丑'],
      original: { number: 37, fullName: '風火家人', binary: '101011' },
      changed: { number: 22, fullName: '山火賁', binary: '101001' },
      moving: [5],
      book: {
        palace: null, generation: null,
        world: 2, response: 5,
        lines: [
          L(1, '兄弟', '卯', '木'), L(2, '妻財', '丑', '土'), L(3, '父母', '亥', '水'),
          L(4, '妻財', '未', '土'), L(5, '子孫', '巳', '火'), L(6, '兄弟', '卯', '木')
        ],
        changedLines: [L(5, '父母', '子', '水')],
        hidden: [],
        spirits: null
      },
      stemsGiven: false,
      skipChecks: [],
      hiddenMode: 'subset', voidMode: 'subset',
      anomalies: [],
      source: {
        sourceId: SRC,
        locator: '卷之一・旬空章第二十六（維基文庫子頁 增刪卜易/26，revid 2100460）',
        url: 'https://zh.wikisource.org/wiki/增刪卜易/26',
        excerpt: '如辰月乙卯日占求財得家人之賁。……丑財持世遇旬空'
      },
      note: '書上之卦欄列出整個賁卦（兄弟寅木、父母子水、妻財戌土、父母亥水、妻財丑土、兄弟卯木），六親依本卦巽宮木論；動爻只有五爻。'
    },
    {
      id: 'zsby-xunkong-kui-sun',
      dated: true, dateInherited: true,
      question: '占求財（同一事再占）',
      monthBranch: '辰', dayStem: '乙', dayBranch: '卯',
      voidStated: ['子'],
      original: { number: 38, fullName: '火澤睽', binary: '110101' },
      changed: { number: 41, fullName: '山澤損', binary: '110001' },
      moving: [4],
      book: {
        palace: null, generation: null,
        world: 4, response: 1,
        lines: [
          L(1, '父母', '巳', '火'), L(2, '官鬼', '卯', '木'), L(3, '兄弟', '丑', '土'),
          L(4, '子孫', '酉', '金'), L(5, '兄弟', '未', '土'), L(6, '父母', '巳', '火')
        ],
        changedLines: [L(4, '兄弟', '戌', '土')],
        hidden: [{ position: 5, relative: '妻財', branch: '子', element: '水', flyingBranch: '未' }],
        spirits: null
      },
      stemsGiven: false,
      skipChecks: [],
      hiddenMode: 'subset', voidMode: 'subset',
      anomalies: [],
      source: {
        sourceId: SRC,
        locator: '卷之一・旬空章第二十六，緊接家人之賁例（增刪卜易/26）',
        url: 'https://zh.wikisource.org/wiki/增刪卜易/26',
        excerpt: '又得暌之損……後卦子水財空伏於五爻未土之下'
      },
      note: '書上寫「命之再占」「又得暌之損」，沒有重寫月日，月建日辰承接前卦（辰月乙卯日）。書上之卦欄列出整個損卦，六親依本卦艮宮土論。伏神子水取自艮為山五爻。'
    },
    {
      id: 'zsby-liushen-zhun-zhen',
      dated: true, dateInherited: false,
      question: '占兄病',
      monthBranch: '申', dayStem: '甲', dayBranch: '辰',
      voidStated: [],
      original: { number: 3, fullName: '水雷屯', binary: '100010' },
      changed: { number: 51, fullName: '震為雷', binary: '100100' },
      moving: [4, 5],
      book: {
        palace: null, generation: null,
        world: 2, response: 5,
        lines: [
          L(1, '兄弟', '子', '水'), L(2, '子孫', '寅', '木'), L(3, '官鬼', '辰', '土'),
          L(4, '父母', '申', '金'), L(5, '官鬼', '戌', '土'), L(6, '兄弟', '子', '水')
        ],
        changedLines: [L(4, '妻財', '午', '火'), L(5, '父母', '申', '金')],
        hidden: [],
        spirits: ['青龍', '朱雀', '螣蛇', '勾陳', '白虎', '玄武']
      },
      stemsGiven: false,
      skipChecks: ['spirits.3', 'spirits.4'],
      hiddenMode: 'subset', voidMode: 'subset',
      anomalies: [
        '六神：本例三爻作「媵蛇」、四爻作「勾陳」，與同章六神表（甲乙日三爻勾陳、四爻滕蛇）相反；同頁剝之觀例也是勾陳、螣蛇對調。書本身前後不一。使用者 2026-12-01 定案六神順序依表格（勾陳在螣蛇前，與天干戊己順序一致），占例的對調視為該傳本的錯誤，見 najia-verification.md「使用者決定」。spirits 欄照轉錄本原樣記錄；najia-v1 依表格排，驗收以 skipChecks 跳過三、四爻六神。',
        '轉錄本作「元武」「靑龍」「媵蛇」，此處統一寫玄武、青龍、螣蛇。'
      ],
      source: {
        sourceId: SRC,
        locator: '卷之一・六神章第十八（增刪卜易/18，revid 2101727）',
        url: 'https://zh.wikisource.org/wiki/增刪卜易/18',
        excerpt: '又如申月甲辰日占兄病得屯之震'
      },
      note: '書上之卦欄列出整個震為雷（官鬼戌土、父母申金、妻財午火、官鬼辰土、子孫寅木、兄弟子水），六親依本卦坎宮水論。'
    },
    {
      id: 'zsby-feifu-bi-static',
      dated: true, dateInherited: false,
      question: '占候文書何日得領',
      monthBranch: '卯', dayStem: '壬', dayBranch: '辰',
      voidStated: ['午'],
      original: { number: 22, fullName: '山火賁', binary: '101001' },
      changed: null,
      moving: [],
      book: {
        palace: null, generation: null,
        world: 1, response: 4,
        lines: [
          L(1, '官鬼', '卯', '木'), L(2, '兄弟', '丑', '土'), L(3, '妻財', '亥', '水'),
          L(4, '兄弟', '戌', '土'), L(5, '妻財', '子', '水'), L(6, '官鬼', '寅', '木')
        ],
        changedLines: [],
        hidden: [{ position: 2, relative: '父母', branch: '午', element: '火', flyingBranch: '丑' }],
        spirits: null
      },
      stemsGiven: false,
      skipChecks: [],
      hiddenMode: 'subset', voidMode: 'subset',
      anomalies: [],
      source: {
        sourceId: SRC,
        locator: '卷之二・飛伏神章第二十八（維基文庫 增刪卜易 主頁卷之二段，revid 2572918）',
        url: 'https://zh.wikisource.org/wiki/增刪卜易',
        excerpt: '如卯月壬辰日占候文書何日得領，得山火賁卦……午火父母爲用神，空而伏於二爻丑土之下'
      },
      note: '賁卦另缺子孫（金），書上只講用神父母的伏神；排盤若依「缺哪一種六親就列伏神」，還會多出三爻的申金子孫伏神（取艮為山三爻），這不算與書不符。'
    },
    {
      id: 'zsby-feifu-sheng-static',
      dated: true, dateInherited: false,
      question: '占子病',
      monthBranch: '酉', dayStem: '丙', dayBranch: '辰',
      voidStated: ['丑'],
      original: { number: 46, fullName: '地風升', binary: '011000' },
      changed: null,
      moving: [],
      book: {
        palace: null, generation: null,
        world: 4, response: 1,
        lines: [
          L(1, '妻財', '丑', '土'), L(2, '父母', '亥', '水'), L(3, '官鬼', '酉', '金'),
          L(4, '妻財', '丑', '土'), L(5, '父母', '亥', '水'), L(6, '官鬼', '酉', '金')
        ],
        changedLines: [],
        hidden: [{ position: 4, relative: '子孫', branch: '午', element: '火', flyingBranch: '丑' }],
        spirits: null
      },
      stemsGiven: false,
      skipChecks: [],
      hiddenMode: 'subset', voidMode: 'subset',
      anomalies: [],
      source: {
        sourceId: SRC,
        locator: '卷之二・飛伏神章第二十八（增刪卜易 主頁卷之二段）',
        url: 'https://zh.wikisource.org/wiki/增刪卜易',
        excerpt: '又酉月丙辰日占子病。得地風升……此卦午火子孫伏於丑土之下，丑土旬空'
      },
      note: '書上沒寫伏在第幾爻，只說「伏於丑土之下」；震為雷的午火在四爻，升卦四爻正是丑土（世爻），故 position 記 4。升卦另缺兄弟（木），排盤還會列出二爻寅木兄弟伏神。'
    },
    {
      id: 'zsby-feifu-fu-static',
      dated: true, dateInherited: false,
      question: '占父病',
      monthBranch: '卯', dayStem: '丙', dayBranch: '辰',
      voidStated: [],
      original: { number: 24, fullName: '地雷復', binary: '100000' },
      changed: null,
      moving: [],
      book: {
        palace: null, generation: null,
        world: 1, response: 4,
        lines: [
          L(1, '妻財', '子', '水'), L(2, '官鬼', '寅', '木'), L(3, '兄弟', '辰', '土'),
          L(4, '兄弟', '丑', '土'), L(5, '妻財', '亥', '水'), L(6, '子孫', '酉', '金')
        ],
        changedLines: [],
        hidden: [{ position: 2, relative: '父母', branch: '巳', element: '火', flyingBranch: '寅' }],
        spirits: null
      },
      stemsGiven: false,
      skipChecks: [],
      hiddenMode: 'subset', voidMode: 'subset',
      anomalies: [],
      source: {
        sourceId: SRC,
        locator: '卷之二・飛伏神章第二十八（增刪卜易 主頁卷之二段）',
        url: 'https://zh.wikisource.org/wiki/增刪卜易',
        excerpt: '卯月丙辰日占父病得地雷復卦……明知巳火父母伏於二爻寅木之下'
      },
      note: '野鶴自述此例「不取伏神」而再占，但書上明寫伏神位置，可用於驗收伏神排法。'
    },
    {
      id: 'zsby-feifu-kun-dui',
      dated: true, dateInherited: false,
      question: '占官',
      monthBranch: '子', dayStem: '戊', dayBranch: '寅',
      voidStated: [],
      original: { number: 47, fullName: '澤水困', binary: '010110' },
      changed: { number: 58, fullName: '兌為澤', binary: '110110' },
      moving: [1],
      book: {
        palace: null, generation: null,
        world: 1, response: 4,
        lines: [
          L(1, '妻財', '寅', '木'), L(2, '父母', '辰', '土'), L(3, '官鬼', '午', '火'),
          L(4, '子孫', '亥', '水'), L(5, '兄弟', '酉', '金'), L(6, '父母', '未', '土')
        ],
        changedLines: [L(1, '官鬼', '巳', '火')],
        hidden: [],
        spirits: null
      },
      stemsGiven: false,
      skipChecks: [],
      hiddenMode: 'subset', voidMode: 'subset',
      anomalies: [
        '書中他人斷語提到「巳官伏神長生於寅」（兌為澤初爻巳火伏於困初爻寅木下），但困卦三爻已有官鬼午火，並不缺官鬼；野鶴引黃金策「飛爻變爻俱無用神者，始尋伏神」駁之。依 2a 規則（缺六親才列伏神）此卦不列官鬼伏神，hidden 記為空。'
      ],
      source: {
        sourceId: SRC,
        locator: '卷之二・飛伏神章第二十八（增刪卜易 主頁卷之二段）',
        url: 'https://zh.wikisource.org/wiki/增刪卜易',
        excerpt: '有子月戊寅日占官得困之兌卦'
      },
      note: '書上之卦欄列出整個兌為澤（父母未土、兄弟酉金、子孫亥水、父母丑土、妻財卯木、官鬼巳火），六親依本卦兌宮金論，與兌為澤本身六親相同。全圖中困卦初爻誤作「卯木」，此例與渾天甲子章都作寅木。'
    },
    {
      id: 'zsby-liushen-bo-guan',
      dated: false, dateInherited: false,
      question: '占生產',
      monthBranch: null, dayStem: '戊', dayBranch: '子',
      voidStated: [],
      original: { number: 23, fullName: '山地剝', binary: '000001' },
      changed: { number: 20, fullName: '風地觀', binary: '000011' },
      moving: [5],
      book: {
        palace: null, generation: null,
        world: 5, response: 2,
        lines: [
          L(1, '父母', '未', '土'), L(2, '官鬼', '巳', '火'), L(3, '妻財', '卯', '木'),
          L(4, '父母', '戌', '土'), L(5, '子孫', '子', '水'), L(6, '妻財', '寅', '木')
        ],
        changedLines: [L(5, '官鬼', '巳', '火')],
        hidden: [],
        spirits: ['螣蛇', '勾陳', '白虎', '玄武', '青龍', '朱雀']
      },
      stemsGiven: false,
      skipChecks: ['spirits.1', 'spirits.2'],
      hiddenMode: 'subset', voidMode: 'subset',
      anomalies: [
        '六神：本例初爻作「滕蛇」、二爻作「勾陳」，與同章六神表（戊日初爻勾陳、二爻滕蛇）相反；與同頁屯之震例同樣是勾陳、螣蛇對調。書本身前後不一；使用者 2026-12-01 定案依表格（戊日須起勾陳），占例的對調視為該傳本的錯誤，見 najia-verification.md「使用者決定」。spirits 欄照轉錄本原樣記錄；驗收以 skipChecks 跳過初、二爻六神。',
        '轉錄本作「元武」「靑龍」「滕蛇」，此處統一寫玄武、青龍、螣蛇。'
      ],
      source: {
        sourceId: SRC,
        locator: '卷之一・六神章第十八（增刪卜易/18，revid 2101727）',
        url: 'https://zh.wikisource.org/wiki/增刪卜易/18',
        excerpt: '如戊子日占生產，得山地剝變風地觀卦'
      },
      note: '書上有日辰（戊子）但沒有月建，故 dated 為 false；可驗收世應、地支、六親、變爻與三至上爻六神。書上之卦欄列出整個觀卦（妻財卯木、官鬼巳火、父母未土、妻財卯木、官鬼巳火、父母未土），六親依本卦乾宮金論。'
    },
    {
      id: 'zsby-dongbian-xu-song',
      dated: false, dateInherited: false,
      question: null,
      monthBranch: null, dayStem: null, dayBranch: null,
      voidStated: [],
      original: { number: 5, fullName: '水天需', binary: '111010' },
      changed: { number: 6, fullName: '天水訟', binary: '010111' },
      moving: [1, 3, 4, 6],
      book: {
        palace: null, generation: null,
        world: 4, response: 1,
        lines: [
          L(1, '妻財', '子', '水'), L(2, '官鬼', '寅', '木'), L(3, '兄弟', '辰', '土'),
          L(4, '子孫', '申', '金'), L(5, '兄弟', '戌', '土'), L(6, '妻財', '子', '水')
        ],
        changedLines: [L(1, '官鬼', '寅', '木'), L(3, '父母', '午', '火'), L(4, '父母', '午', '火'), L(6, '兄弟', '戌', '土')],
        hidden: [],
        spirits: null
      },
      stemsGiven: false,
      skipChecks: [],
      hiddenMode: 'subset', voidMode: 'subset',
      anomalies: ['書上說明文字末有「申爻不動則不變」一句，可讀作一般條件句（若申爻不動就不變）；盤中四爻申金標為動爻（ㄨ）並變出午火，驗收以盤為準。'],
      source: {
        sourceId: SRC,
        locator: '卷之一・動變章第七（增刪卜易/7，revid 2100290）',
        url: 'https://zh.wikisource.org/wiki/增刪卜易/7',
        excerpt: '變出之爻安六親者仍照正卦而推'
      },
      note: '無日期，只用來驗收「變爻六親依本卦宮」：訟卦屬離宮火，但變出各爻六親照需卦坤宮土論（如午火寫父母）。'
    },
    {
      id: 'zsby-bagong-guai-gou',
      dated: false, dateInherited: false,
      question: null,
      monthBranch: null, dayStem: null, dayBranch: null,
      voidStated: [],
      original: { number: 43, fullName: '澤天夬', binary: '111110' },
      changed: { number: 44, fullName: '天風姤', binary: '011111' },
      moving: [1, 6],
      book: {
        palace: null, generation: null,
        world: 5, response: 2,
        lines: [
          L(1, '妻財', '子', '水'), L(2, '官鬼', '寅', '木'), L(3, '兄弟', '辰', '土'),
          L(4, '妻財', '亥', '水'), L(5, '子孫', '酉', '金'), L(6, '兄弟', '未', '土')
        ],
        changedLines: [L(1, '兄弟', '丑', '土'), L(6, '兄弟', '戌', '土')],
        hidden: [],
        spirits: null
      },
      stemsGiven: false,
      skipChecks: [],
      hiddenMode: 'subset', voidMode: 'subset',
      anomalies: [],
      source: {
        sourceId: SRC,
        locator: '卷之一・八宮圖第三（增刪卜易/3，revid 2100295）',
        url: 'https://zh.wikisource.org/wiki/增刪卜易/3',
        excerpt: '姤卦之丑土、戌土原是父母，今俱寫兄弟何也？六親須照前卦'
      },
      note: '無日期，只用來驗收「變爻六親依本卦宮」。書上之卦欄列出整個姤卦（兄弟戌土、子孫申金、父母午火、子孫酉金、妻財亥水、兄弟丑土），六親依夬卦坤宮土論。'
    }
  ]);
})();
