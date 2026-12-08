// 觀觀 方法註冊表（canonical）：各方法的名稱、起卦方式與「適合看什麼角度」。頁面一律從這裡取文案，不在頁內另寫。
// 寫法守「寧可少說」：只講這方法看事情的角度，不講靈驗，也不替任何方法背書。
(() => {
  const GG = window.GG = window.GG || {};
  GG.METHODS = [
    {
      id: 'liuyao', name: '六爻', family: '周易', icon: 'yarrow',
      goodFor: [
        '看一件事的來龍去脈：本卦是現況，之卦是走向，動爻標出變動的位置。',
        '起卦後可依納甲排出六親、世應與空亡，把一件事拆成幾個角色來看。'
      ],
      castOptions: [{ id: 'coins', name: '銅錢' }, { id: 'yarrow', name: '蓍草（大衍筮法）' }],
      status: 'live'
    },
    {
      id: 'meihua', name: '梅花易數', family: '周易', icon: 'plum',
      goodFor: [
        '看「我」與「事」的相對位置：體卦為我、用卦為事，只看五行是生是克。',
        '不必擲錢，以起卦當下的時間或兩個數字取卦，一次起出本卦、互卦與變卦。'
      ],
      castOptions: [{ id: 'time', name: '時間起卦' }, { id: 'numbers', name: '數字起卦' }],
      status: 'live'
    },
    {
      id: 'jiaobei', name: '擲筊', family: '民間信仰', icon: 'jiaobei',
      goodFor: [
        '只回答可或不可：一問一筊，聖筊為允、陰筊為否、笑筊為不明。',
        '適合已經想清楚、能寫成是非題的問題。'
      ],
      castOptions: [{ id: 'online', name: '線上擲筊' }, { id: 'physical', name: '實體筊杯' }],
      status: 'live'
    },
    {
      id: 'qian', name: '求籤', family: '籤詩', icon: 'qianSlip',
      goodFor: [
        '以一首四句籤詩看一件事的處境，可選六十甲子籤或關帝一百籤兩套籤系；線上抽到後擲得一個聖筊才揭曉。',
        '詩文照錄並標出對校狀態；吉凶看籤紙所印與 AI 解籤。'
      ],
      castOptions: [{ id: 'online', name: '線上求籤' }, { id: 'temple', name: '實體籤（手動輸入）' }],
      status: 'live'
    }
  ];

  GG.METHODS_NOTE = '目前有六爻、梅花易數、擲筊與求籤（六十甲子籤或關帝一百籤）四種方法，同一件事換一種方法來看，只是多一個角度，不代表哪個比較準；這個建議偏示範性質，往後會依研究再調整。';

  // 求籤與實體籤畫面的文案。前三段為參考值原文（constraints.md），versionNote 與 GG.QIAN 版本說明相同（測試核對）。
  // status 是籤詩查證狀態的說法，只講對校結果，不講吉凶。
  GG.QIAN_TEXT = {
    confirmNote: '各地做法不同，有的廟要連續三個聖筊；本工具採一個聖筊。看到詩之前的重抽是傳統確認程序，看到之後就不再重來。',
    skipAskNote: '有些廟會先擲筊請示可否求籤，本工具省略這一步。',
    versionNote: '本工具採六十甲子籤 60 首標準版；部分廟宇使用 64 首版本，各廟詩文也可能略有差異。',
    matchQuestion: '與你手上的籤詩一致嗎？',
    unconfirmed: '未確認',
    beforeSession: '求籤時間早於開席',
    userTitle: '使用者提供的籤詩',
    // 其他籤系（slip.tradition 為 null）摘要的方法名稱，不掛「六十甲子籤」。
    otherTraditionName: '籤詩（其他籤系）',
    userCore: '未確認：使用者自貼的籤詩原文，未與本工具的版本比對。',
    // disputed 涵蓋兩種情況：詩句不同，或詩句相同、只有五行方位不同（如第 7、54 籤）；判讀頁另逐條列出異文。
    status: {
      verified: '詩文已與對校來源逐字一致',
      disputed: '詩句或五行方位有異文，各本寫法不同',
      pending: '詩文只見底本，尚未對校'
    },
    // 判讀頁逐條列出資料檔目前的異文（variants）；來源名稱取 GG.SOURCES 的 title。
    variantLine: (line, source, text) => '第 ' + line + ' 句，' + source + '作：' + text,
    variantWuxing: (source, text) => '五行方位，' + source + '作：' + text,
    // 典故區說明：多數典故標題只見底本一處（pending），逐條另掛「待查證」。
    allusionsNote: '典故標題多數只見底本一處，尚未對校；只見一處的標「待查證」。',
    slipNo: n => '第 ' + n + ' 籤',
    // 標題括號依籤系：六十甲子籤放干支、關帝一百籤放宮位（mark）；沒有就不加括號。
    slipTitle: (name, n, mark) => name + ' 第 ' + n + ' 籤' + (mark ? '（' + mark + '）' : ''),
    // 實體籤對照本工具版本：關帝一百籤另附籤題（title）。
    templeVersion: (n, mark, title) => '本工具版本：第 ' + n + ' 籤' + (mark ? '（' + mark + '）' : '') + (title ? '・' + title : ''),
    // 方法與起卦方式之後補上籤系名稱（紀錄列、判讀頁時間列、開席頁計畫）：例「求籤・線上求籤・關帝一百籤」。
    withTradition: (label, name) => label + '・' + name,
    drawCount: n => (n === 1 ? '抽 1 次即得聖筊' : '抽了 ' + n + ' 次才得聖筊'),
    // 席中含擲筊或籤、但 AI 服務尚未支援（CONFIG.aiNewMethods 不為 true）時，AI 合參的說明。
    synthesisPending: '這一席含擲筊或籤詩，AI 合參待服務更新後開放。',
    // ---- 以下為畫面一（單一卜卦）的求籤與實體籤畫面文案 ----
    optLegend: '求籤方式',
    timeRow: '求籤',
    calmOnline: '按「求籤」抽出一支籤，先只看到籤號與干支；再擲筊確認，聖筊才揭曉籤詩，不是聖筊就重抽。看到詩之前的重抽會照實記下。',
    drawLabel: '求籤',
    confirmLabel: '擲筊確認',
    redrawLabel: '重抽',
    drawnTitle: '抽到一支籤',
    drawnHint: '先只看籤號與干支。擲一次筊確認：聖筊才揭曉籤詩。',
    notShengTitle: name => name + '，這支籤不揭曉',
    notShengHint: '照傳統重抽一支。這次抽到的籤號與擲筊結果都會照實記下。',
    confirmPrompt: '按下方按鈕擲筊確認',
    drawsTitle: '抽籤經過',
    // 判讀頁 frame：兩套籤系同一句（關帝一百籤不另覆寫）。自貼原文（textSource 為 user）改用 userFrame，不提資料檔欄位。
    frame: '以下照錄籤詩原文與對校狀態。',
    userFrame: '以下照錄你貼上的原文。',
    labels: { wuxing: '五行方位', status: '對校', draws: '抽籤', allusions: '典故人物', variants: '異文', palace: '宮位', title: '籤題', grades: '各來源等第' },
    // 關帝一百籤的各來源等第：一站一則「來源：等第」，以「；」相連，照原樣並列、不擇一、不換算。
    // 來源簡稱只在這裡；沒列的來源退回 GG.SOURCES 的 title。
    gradeSource: { 'temple01-guandi100': '台灣好廟網', 'goodfate-guandi100': '流年知否', 'k366-guandi100': 'k366' },
    gradeItem: (source, text) => source + '：' + text,
    gradeSep: '；',
    gradesNote: '各來源印的等第寫法不同，照原樣並列，不擇一、不換算。',
    // 籤紙所印（slip.paper，只在實體籤）：使用者照手上籤紙抄的吉凶與事項判語，畫面一律標「籤紙所印」。
    paperTag: '籤紙所印',
    paperGradeLabel: '籤紙上的吉凶',
    paperMattersLabel: '事項判語',
    paperHint: '照你手上的籤紙寫，沒有就留空。',
    paperGradeField: '籤紙上的吉凶（選填，8 字內，例如：上上、中吉）',
    paperMattersField: '事項判語（選填，一行一則，最多 15 則、每則 40 字內）',
    // 上限與 GG.reading.GRADE_MAX、MATTERS_MAX、MATTER_LEN 一致（測試核對）。
    paperGradeInvalid: '籤紙上的吉凶最多 8 字。',
    paperMattersInvalid: '事項判語最多 15 則，每則 40 字內。',
    // tab 會先換成空白；其餘看不見的控制字元（或文字方向控制字元）存不下時的專屬訊息。
    paperGradeBadChar: '籤紙上的吉凶裡有看不見的特殊字元，請刪掉後重打。',
    paperMattersBadChar: '事項判語裡有看不見的特殊字元，請刪掉後重打。',
    paperNote: '這是你照籤紙抄錄的內容，本工具沒有比對，照原樣記下。',
    templeTitle: '記下你抽到的籤',
    templeHint: '選籤系、輸入籤號，再對照本工具的版本；求籤時間可以補錄。',
    traditionLegend: '籤系',
    // 籤系選單的顯示順序與新問事的預選（第一個）；不影響 GG.qian.traditions() 的順序，舊席計畫沒有籤系仍讀作六十甲子籤。
    traditionOrder: ['guandi100', '60jiazi'],
    // 問事頁籤系單選下方的說明：籤系一律由提問者自己選
    traditionChoose: '請自行選擇要用哪一套籤。',
    // 有「請 AI 建議」按鈕時接在後面：AI 只挑方法
    traditionChooseAi: '「請 AI 建議」只挑方法，不會替你選籤。',
    otherTradition: '其他或不確定',
    // 籤號範圍隨籤系首數（六十甲子籤 60、關帝一百籤 100）。
    numberLabel: n => '籤號（1–' + n + '）',
    numberInvalid: n => '籤號要是 1 到 ' + n + ' 的整數。',
    matchYes: '一致',
    matchNo: '不一致',
    matchNone: '請選擇與你手上的籤詩是否一致。',
    userTextLabel: '貼上你手上的籤詩原文（必填，400 字內）',
    userTextMissing: '請貼上籤詩原文（1 到 400 字）。',
    // 與 GG.qian.LINES_MAX、LINE_LEN 一致（測試核對）。
    userTextAiNote: '送 AI 解籤時，原文最多取 8 句、每句 40 字；整段貼上會先依標點切句。',
    templeLabel: '廟名（選填）',
    templeShown: '廟名：',
    timeLabel: '求籤時間',
    precisionLabel: '這個時間',
    timeInvalid: '請填寫有效的求籤時間。',
    timeFuture: '求籤時間不能晚於現在。',
    saveLabel: '記下這支籤',
    userNote: '這段原文由你提供，本工具沒有比對，所以標為「未確認」；日後也不會被資料檔更正改寫。',
    // 判讀頁白話版（2026-12-02 使用者定案）：一般人看重點就好，專有名詞與完整資料收進下方「技術細節」（見 GG.ZONE_TEXT），要看再展開。
    plain: {
      gradeKey: texts => '吉凶：' + texts.join('、'),
      // AI 解籤五段：前兩段直接顯示，其餘收進「看完整解籤」；小標換成白話。
      aiHeads: { '一句定錨': '重點', '詩句白話': '籤詩在說什麼', '與這個問題的對照': '對你問的事', '可觀察的訊號': '可以留意的事', '限制': '提醒' },
      aiOpen: ['一句定錨', '與這個問題的對照'],
      aiMore: '看完整解籤'
    },
    aiTitle: 'AI 解籤',
    aiButton: '請 AI 解籤',
    aiRedo: '再解一次',
    slipEyebrow: '籤詩',
    drawNth: n => '第 ' + n + ' 次抽籤',
    // ganzhi 為空字串（關帝一百籤揭曉前不顯示宮位）時不加括號。
    drawItem: (i, number, ganzhi, result) => '第 ' + i + ' 次：第 ' + number + ' 籤' + (ganzhi ? '（' + ganzhi + '）' : '') + '・' + result,
    precision: { exact: '精確', approx: '大約' },
    // 揭曉前只用 typeof 確認籤詩資料檔在不在（不讀內容）；實體籤查版本時資料缺漏也要說清楚。
    dataMissing: '籤詩資料沒有載入，現在不能求籤；請重新整理頁面後再試。',
    dataMissingTemple: '籤詩資料沒有載入，無法顯示本工具的版本；請重新整理頁面後再試。',
    // ---- 以下為畫面二（多法合參）的求籤文案 ----
    seatDrawNote: '在多法合參裡，每次求籤抽到的籤號都會記進這一席；中途離開再回來，離開前抽過的次數也會計入總結。',
    seatDrawsBefore: n => '這一種之前已抽過 ' + n + ' 次籤後中途離開；這次接著求籤，次數會一併計入總結。',
    seatDrawTotal: (total, before) => '這一席共抽籤 ' + total + ' 次' + (before ? '（含中途離開前的 ' + before + ' 次）' : '') + '。',
    cardUnconfirmed: '使用者提供原文・未確認',
    seatLeaveMsg: '這一占不會保存；已抽過的籤號會記進這一席。確定要離開嗎？',
    templeLeaveMsg: '已填寫的籤號、原文與籤紙內容不會保存。確定要離開嗎？',
    // ---- 以下為依籤系不同的文案（3d）：byTradition 只列與上面不同的鍵，畫面用 GG.QIAN_TEXT.of(籤系 id, 鍵) 取 ----
    // 關帝一百籤揭曉前只看籤號（宮位要讀籤詩資料，揭曉前不讀）；disputed 只有詩句異文（沒有五行方位）。
    // versionNote 與 GG.QIAN 該籤系版本說明相同（測試核對）。
    byTradition: {
      guandi100: {
        calmOnline: '按「求籤」抽出一支籤，先只看到籤號；再擲筊確認，聖筊才揭曉籤詩，不是聖筊就重抽。看到詩之前的重抽會照實記下。',
        drawnHint: '先只看籤號。擲一次筊確認：聖筊才揭曉籤詩。',
        versionNote: '本工具採關帝一百籤（雷雨師一百籤）通行本；各廟籤詩、籤題與等第寫法可能略有差異，等第照各來源原樣列出。',
        status: {
          verified: '詩文已與對校來源逐字一致',
          disputed: '詩句有異文，各本寫法不同',
          pending: '詩文只見底本，尚未對校'
        }
      }
    },
    of: (tradition, key) => {
      const o = GG.QIAN_TEXT.byTradition[tradition];
      return o && Object.prototype.hasOwnProperty.call(o, key) ? o[key] : GG.QIAN_TEXT[key];
    }
  };

  // 擲筊畫面（畫面一）的文案。結果名稱、筊面、意義與機率說明在 GG.JIAOBEI（data/jiaobei.js）。
  GG.JIAOBEI_TEXT = {
    optLegend: '擲筊方式',
    timeRow: '擲筊',
    startLabel: '靜好了，開始擲筊',
    calmOnline: '按一次就擲出兩片筊杯。一問一筊，擲出的結果不重擲。',
    calmPhysical: '準備好一對筊杯，擲一次，再照實選出看到的結果。一問一筊，擲出的結果不重擲。',
    castTitle: '一問一筊',
    castHintOnline: '心裡想著問題，按下方按鈕擲出兩片筊杯。',
    castHintPhysical: '擲實體筊杯後，選出你看到的結果，再按確定。',
    tossLabel: '擲筊',
    confirmLabel: '確定這一筊',
    pickLegend: '你擲出的結果',
    faceName: { flat: '平面', round: '凸面', blank: '未擲' },
    frame: '以下照錄傳統對這個結果的說法。',
    noRetoss: '一問一筊，結果照實記下，不重擲。',
    resultEyebrow: '結果'
  };

  // 擲筊與求籤共用的畫面文案（靜心頁、存檔失敗），兩邊各掛一份同值的鍵，畫面照各自的物件取。
  const JQ_SHARED = {
    calmEyebrow: '靜心',
    calmTitle: '先靜下來，想著你的問題',
    calmHint: '把心定下，將想問的事在心裡想清楚。占問貴在誠，問題越具體，越能對照。',
    saveFail: '這次沒有存下來：'
  };
  Object.assign(GG.QIAN_TEXT, JQ_SHARED);
  Object.assign(GG.JIAOBEI_TEXT, JQ_SHARED);

  GG.CAST_ODDS_NOTE = '銅錢與蓍草的機率不同：銅錢法老陰、老陽各 1/8，少陽、少陰各 3/8；大衍筮法傳統的機率則是老陰 1/16、少陽 5/16、少陰 7/16、老陽 3/16。' +
    '兩者出現動爻的總比例同為 1/4，但銅錢的陰陽對稱，蓍草的老陽多於老陰、少陰多於少陽，所以同一個問題換工具，各爻的分布本來就不同。這是起卦工具的差異，不是哪一種比較靈。';

  GG.YARROW_ODDS_LINE = '蓍草的機率與銅錢不同：老陰 1/16、少陽 5/16、少陰 7/16、老陽 3/16（銅錢為 1/8、3/8、3/8、1/8）。';

  // 大衍筮法起卦頁的說明（畫面一）。分堆方式的建模假設見 core/yarrow.js，這裡照實寫出。
  GG.YARROW_NOTE = '每一爻按一次「分二」：四十九策隨機分成左右兩堆，從右堆取一策掛起，兩堆各以四策一數，餘下的歸到一旁，這是一變；' +
    '三變之後剩下的策數除以四，得 6、7、8 或 9。分堆點由亂數決定，採用傳統機率推導時的假設（左堆除以四的餘數各占四分之一），不聲稱模擬實際用手分堆。';

  // 梅花易數畫面的說明（畫面一）。只排盤與照錄原典，不做吉凶斷語。
  GG.MEIHUA_NOTES = {
    time: '以起卦時間的農曆年、月、日與時辰起卦：起卦時間固定取你按下起卦的那一刻，不能自行修改，所以同一個問題不能靠重試時間挑卦。',
    numbers: '寫下心裡浮現的兩個數字（1 到 9999 的整數）：第一個數取上卦，第二個數取下卦，兩數相加再加上起卦時辰的數取動爻。',
    numbersInvalid: '兩個數字都要是 1 到 9999 的整數。',
    frame: '以下依傳統易學框架解讀；變卦是趨向，體用生克是古人斷事的依據。',
    relation: '體卦代表問事的人，用卦代表所問的事。下面照錄原典對這種體用關係的說法，不另作發揮。',
    scope: '這裡只排出本卦、互卦、變卦與體用生克；應期、外應、萬物類象與卦氣旺衰都不在範圍內。',
    // 判讀頁白話版（2026-12-02 使用者定案）：上面只放卦名、現況與走向、體用的傳統看法；原典引文與經文在「警語與原文」，體用、互卦、動爻收進「技術細節」（見 GG.ZONE_TEXT）。
    // 體用的白話依傳統讀法（與 Worker GG_MEIHUA_SYSTEM 一致），標「傳統看法」。
    plain: {
      now: '現在的狀況', toward: '事情的走向',
      relations: {
        'yong-sheng-ti': '傳統看法：事情或對方會幫到你，偏好。',
        'bi-he': '傳統看法：你和這件事彼此相合，偏順。',
        'ti-ke-yong': '傳統看法：你能掌握這件事，多半可成，但要花力氣。',
        'ti-sheng-yong': '傳統看法：你付出比較多，比較耗心力。',
        'yong-ke-ti': '傳統看法：事情對你有壓力，偏不利，宜謹慎。'
      }
    },
    // 梅花易數單卦 AI 解讀（2026-12-02）：比照解籤白話版，小標換白話，只顯示重點與對你問的事，其餘收進「看完整解讀」。
    ai: {
      title: 'AI 解讀', button: '請 AI 解讀這一卦', redo: '再解讀一次',
      plain: {
        aiHeads: { '一句定錨': '重點', '卦象白話': '卦象在說什麼', '與這個問題的對照': '對你問的事', '可觀察的訊號': '可以留意的事', '限制': '提醒' },
        aiOpen: ['一句定錨', '與這個問題的對照'],
        aiMore: '看完整解讀'
      }
    }
  };

  // 判讀頁兩區（2026-12-02 使用者定案）：上面「白話解讀」放重點與 AI 白話；下面「警語與原文」放提醒、經文或籤詩原文與出處，
  // 排盤、規則與資料版本再收進「技術細節」。六爻與合參 AI 的小標換白話，比照解籤與梅花。
  GG.ZONE_TEXT = {
    plain: '白話解讀',
    orig: '警語與原文',
    origHint: '提醒、原文與出處都在這裡，想深入再看。',
    tech: '技術細節（排盤、規則與資料版本）',
    now: '現在的狀況', toward: '事情的走向', noChange: '沒有動爻，事情大致維持現狀',
    keyLiteral: '這次的重點',
    poem: '籤詩原文',
    liuyaoAi: {
      aiHeads: { '一句定錨': '重點', '當下處境': '現在的處境', '經文怎麼說': '經文在說什麼', '可能的走向': '可能的走向', '可以做的事與觀察訊號': '可以做的事', '這次解讀的限制': '提醒' },
      aiOpen: ['一句定錨', '可能的走向', '可以做的事與觀察訊號'],
      aiMore: '看完整解讀'
    },
    synthesisAi: {
      aiHeads: { '一句定錨': '重點', '各體系觀點': '各方法怎麼看', '共同之處': '說法一致的地方', '歧異之處': '說法不同的地方', '可觀察的訊號': '可以留意的事', '結論與建議': '結論建議', '限制': '提醒' },
      // 舊紀錄沒有【結論與建議】（六段），照樣顯示；直接顯示的段落依原文順序排，不依這裡的順序。
      aiOpen: ['一句定錨', '結論與建議', '共同之處', '歧異之處'],
      aiMore: '看完整合參'
    }
  };

  // 拍照辨籤（3c）的畫面文案。籤號只由前端確定性比對判定（core/photo.js），AI 只照抄籤紙文字；
  // 辨識結果一律只預填，使用者確認才建立紀錄。notes 與 conflictFields 由 GG.photo.match 組成說明句。
  GG.PHOTO_TEXT = {
    buttons: { photo: '拍照辨識', rotate: '轉 90 度', send: '送出辨識', retake: '重拍', cancel: '取消',
      agree: '我了解，選擇照片', again: '再拍一張' },
    status: { processing: '處理照片中', recognizing: '辨識中，請稍候' },
    // 畫面（ui-photo.js 與實體籤表單）的其餘文字。
    fileLabel: '拍攝或選擇籤紙照片',
    previewAlt: '籤紙照片預覽',
    previewNote: '照片還沒送出。方向不對可以先轉正，確認後再按「送出辨識」。',
    doneNote: '辨識完成，照片沒有保存。請看下方說明，對照籤紙確認後再按原本的按鈕建立紀錄。',
    retakeTips: '重拍時讓籤紙填滿畫面、對準焦距，避開反光與陰影。',
    // 辨識稿讀到的欄位摘要（籤號、干支、宮位、籤題、籤系、廟名、神明），沒讀到的不列。舊的 8 鍵辨識稿沒有宮位與籤題。
    read: o => {
      const x = o || {};
      const parts = [].concat(x.slipNumber ? ['第 ' + x.slipNumber + ' 籤'] : [], x.ganzhi ? [x.ganzhi] : [],
        x.palace ? ['宮位' + x.palace] : [], x.slipTitle ? [x.slipTitle] : [],
        x.traditionLabel ? [x.traditionLabel] : [], x.temple ? [x.temple] : [], x.deity ? [x.deity] : []);
      return '籤紙上讀到：' + (parts.length ? parts.join('、') : '沒有讀到籤號、干支、宮位或籤系');
    },
    // 籤紙上的吉凶與事項判語：辨識稿照抄的內容預填進表單兩欄（#qt-grade、#qt-matters），本工具沒有比對。
    paperFilled: '籤紙上的吉凶與事項判語已照辨識稿預填在下方兩欄，本工具沒有比對，請對照籤紙修改。',
    unclear: '看不清的地方：',
    // 並排與採用按鈕都寫出籤系名稱（兩套籤系可能同號）。
    sideTitle: (name, n) => '辨識稿與本工具' + name + '第 ' + n + ' 籤並排',
    sideOcr: '辨識稿',
    sideCanon: '本工具版本',
    noLines: '沒有讀到詩句',
    diffNote: '底色標出與本工具版本不同的字，只供核對，不會自動改字。',
    score: s => '詩句相似度 ' + Math.round(s * 100) + '%',
    reference: '僅供參考',
    pick: (name, n) => '採用' + name + '第 ' + n + ' 籤',
    picked: (name, n) => '已採用' + name + '第 ' + n + ' 籤，請對照籤紙確認是否一致。',
    // 五種比對結果的說明（畫面標題下的一段話）。
    results: {
      // 不列舉欄位：實際核對了哪些，由 notes 依情況說明。
      consistent: '讀到的內容與本工具版本對得上，已預填籤系與籤號；核對了哪些地方見下方說明。請對照籤紙確認後再建立紀錄。',
      conflict: '這次讀到的內容無法確定是哪一首，籤號欄先留空，請對照籤紙自己填。原因見下方說明。',
      poemMatch: '沒有讀到籤號，以下是由詩句比對找到的候選，點選與籤紙相符的一首才會採用。',
      other: '這張籤看起來不是本工具收錄的籤系（六十甲子籤 60 首、關帝一百籤 100 首），會以「其他籤系」記錄，詩句標為未確認。',
      unreadable: '這張照片讀不出籤號或詩句。可以重拍一張，或直接手動填寫。'
    },
    fromPoem: '由詩句比對推得',
    unconfirmed: '未確認',
    errors: {
      decode: '這張照片無法開啟，請換一張或重拍。',
      tooLarge: '照片縮小後仍然太大，請重拍一張畫面單純一點的。',
      network: '連不上辨識服務，請稍後再試，或直接手動填寫。',
      rotation: '旋轉角度只能是 0、90、180 或 270 度。',
      // Worker 回 400（請求不合格）或 502（模型輸出無法解析）時。
      rejected: '這張照片沒辦法辨識，請補拍或手動填寫。',
      // Worker 回 200，但辨識稿沒通過前端的 GG.photo.checkOcr。
      invalid: '辨識服務回傳的內容不完整，請重拍或手動填寫。',
      // Worker 回 429（今日辨識次數用完）時。
      quota: '今天的辨識次數已用完，請明天再試，或先手動填寫。',
      // 檔頭顯示是大圖、但解碼失敗（多半是記憶體不夠）時。
      decodeLarge: '這張照片無法開啟，可能是照片太大，請換一張或先截圖縮小。'
    },
    // GG.photo.match 的 notes：每種結果的說明句。籤系名稱（六十甲子籤、關帝一百籤）由 match 傳入（取 GG.qian.traditions()）。
    // 「籤號欄先留空」只放在 results.conflict，notes 不重複，免得畫面出現兩次。
    notes: {
      // seen：{mark, poem, label} 實際核對到的線索（標記相符、詩句 ≥ 0.8、籤系名稱字串或空字串）。
      // name 為比對到的籤系名稱；markName 為該籤系的標記（六十甲子籤「干支」、關帝一百籤「宮位」）。
      // 只講核對到的欄位，沒讀到的照實說沒讀到。
      consistent: (n, seen, name, markName) => {
        const s = seen || {}, mark = markName || '干支';
        const agreed = ['籤號'].concat(s.mark ? [mark] : [], s.poem ? ['詩句'] : []);
        const missing = [].concat(s.mark ? [] : [mark], s.poem ? [] : ['詩句']);
        let t = '籤紙印第 ' + n + ' 籤';
        if (s.label) t += s.label === name ? '，標示為' + name : '，籤系名稱「' + s.label + '」屬' + name;
        if (agreed.length > 1) t += '，對照本工具的' + name + '版本：' + agreed.slice(0, -1).join('、') + '與' + agreed[agreed.length - 1] + '一致';
        if (missing.length) t += '；沒有讀到' + missing.join('與');
        return t + '。';
      },
      // names：籤號落在其內的籤系名稱（1–60 兩套都有、61–100 只有關帝一百籤）。
      onlyNumber: names => '只讀到籤號，無法確認是' + names.join('或') + '，請對照籤紙填寫。',
      onlyNumberRef: (name, n) => '下方列出本工具' + name + '第 ' + n + ' 籤，僅供參考。',
      ganzhiOnly: (ganzhi, name, n) => '沒有讀到籤號與詩句；干支' + ganzhi + '對應' + name + '第 ' + n + ' 籤，僅供參考。',
      palaceOnly: (palace, name, n) => '沒有讀到籤號與詩句；宮位' + palace + '對應' + name + '第 ' + n + ' 籤，僅供參考。',
      poemMatch: (name, n) => '沒有讀到籤號；詩句與' + name + '第 ' + n + ' 籤相符，' + GG.PHOTO_TEXT.fromPoem + '，點選後才採用。',
      otherLabel: (label, names) => '籤紙寫的是「' + label + '」，不是本工具收錄的' + names.join('或') + '。',
      // list：[{ name, count }]，籤號超出的籤系。
      otherNumber: (n, list) => '籤紙印第 ' + n + ' 籤，超出' + list.map(t => t.name + '的 ' + t.count + ' 首').join('與') + '。',
      otherPoem: names => '詩句與本工具收錄的' + names.join('、') + '都不相符。',
      otherFillUser: '辨識出的詩句會填入自貼原文，標未確認。',
      unreadable: '讀不出籤號或詩句，請重拍或手動填寫。'
    },
    // 列出矛盾點用的模板函式（conflict 時逐條列出）。name 為籤系名稱。
    conflictFields: {
      markName: { ganzhi: '干支', palace: '宮位' },
      ganzhi: (n, ganzhi, m) => '籤紙印第 ' + n + ' 籤，但干支' + ganzhi + '對應的是第 ' + m + ' 籤',
      ganzhiInvalid: (n, ganzhi) => '籤紙印第 ' + n + ' 籤，但讀到的干支「' + ganzhi + '」不是合法的干支',
      palace: (n, palace, name, m) => '籤紙印第 ' + n + ' 籤，但宮位' + palace + '對應的是' + name + '第 ' + m + ' 籤',
      palaceInvalid: (n, palace) => '籤紙印第 ' + n + ' 籤，但讀到的宮位「' + palace + '」對不上關帝一百籤任何一首',
      // 讀到別套籤系的標記（例如標示關帝卻讀到干支）。
      foreignMark: (markName, value, name) => '讀到' + markName + value + '，但' + name + '沒有' + markName,
      bothMarks: (ganzhi, palace) => '同時讀到干支' + ganzhi + '與宮位' + palace + '，無法確認是哪一套籤系',
      // markAgrees：true＝標記與籤號一致；false＝標記也不合；null＝沒讀到標記。markName 預設「干支」；name 省略時不寫籤系名稱。
      poem: (n, markAgrees, markName, name) => {
        const mark = markName || '干支', slip = (name || '') + '第 ' + n + ' 籤';
        return markAgrees === true ? '籤號與' + mark + '一致，但詩句與' + slip + '差異很大'
          : markAgrees === false ? '詩句也與' + slip + '差異很大'
            : '籤紙印第 ' + n + ' 籤，但詩句與' + slip + '差異很大';
      },
      // 沒有籤系線索時，詩句與籤號所在各籤系的那一首都對不上。
      poemNoTrad: (n, names) => '籤紙印第 ' + n + ' 籤，但詩句與' + names.join('、') + '的第 ' + n + ' 籤' + (names.length > 1 ? '都' : '') + '差異很大',
      poemCloser: (name, m) => '詩句較接近' + name + '第 ' + m + ' 籤',
      // 沒有籤號時，詩句與干支、宮位或籤系名稱交叉檢查不合。
      ganzhiPoem: (ganzhi, name, m, k) => '沒有讀到籤號；詩句與' + name + '第 ' + m + ' 籤相符，但干支' + ganzhi + '對應的是六十甲子籤第 ' + k + ' 籤',
      ganzhiPoemInvalid: (ganzhi, name, m) => '沒有讀到籤號；詩句與' + name + '第 ' + m + ' 籤相符，但讀到的干支「' + ganzhi + '」不是合法的干支',
      palacePoem: (palace, name, m, k) => '沒有讀到籤號；詩句與' + name + '第 ' + m + ' 籤相符，但宮位' + palace + '對應的是關帝一百籤第 ' + k + ' 籤',
      palacePoemInvalid: (palace, name, m) => '沒有讀到籤號；詩句與' + name + '第 ' + m + ' 籤相符，但讀到的宮位「' + palace + '」對不上關帝一百籤任何一首',
      labelPoem: (label, labelName, name, m) => '沒有讀到籤號；籤紙寫的是「' + label + '」（' + labelName + '），但詩句與' + name + '第 ' + m + ' 籤相符',
      nearest: (name, m) => '沒有讀到籤號；詩句與' + name + '第 ' + m + ' 籤最接近，但差異不小，不能確定是哪一首'
    }
  };

  // 首頁唯一入口與問事頁（2026-12-02 合併單一卜卦與多法合參）。只勾一種方法時，問事頁不出現「席」「合參」字樣；
  // 勾兩種以上才說明開席。
  // 分享圖卡（2026-12-02 使用者定案）：在手機上畫 1080×1350 圖卡，不上傳、不產生連結；問題預設不印。
  // 圖上只放結果、白話重點、AI【一句定錨】與觀觀標語網址，不放原文。設計見 docs/superpowers/specs/2026-12-02-guanguan-share-card-design.md。
  GG.SHARE_TEXT = {
    button: '分享圖卡',
    title: '分享圖卡',
    showQuestion: '圖上顯示我的問題',
    hint: '圖片在這支手機上產生，不會上傳。問題預設不印在圖上。',
    hiddenQuestion: '問了一件心事',
    questionPrefix: '問：',
    share: '分享',
    download: '下載圖片',
    close: '收起',
    aiLabel: 'AI 解讀',
    // 合參圖卡（2026-12-02 使用者定案）：AI 區分「綜合結論、每種方法一段、結論建議」。
    aiSummary: '綜合結論', aiAdvice: '結論建議',
    // 合參分成多張（2026-12-02 使用者定案）：第一張總覽，之後每種方法一張，放合參 AI 對該方法的段落。
    aiSynMethod: 'AI 合參：這個方法怎麼看',
    previewAltN: (i, n) => '分享圖卡預覽，第 ' + i + ' 張，共 ' + n + ' 張',
    countNote: n => '共 ' + n + ' 張：第一張是總覽，之後每種方法一張。分享會一次帶出全部，下載會逐張存。',
    now: '現在的狀況', toward: '事情的走向', noChange: '沒有動爻，事情大致維持現狀',
    literal: '白話',
    relation: '體用',
    grade: '吉凶',
    matters: '事項判語',
    sessionMethod: '多法合參',
    url: 'flow222git.github.io/jte-platform-2026/guanguan/',
    filePrefix: 'guanguan',
    previewAlt: '分享圖卡預覽',
    shareFailed: '這次沒有叫出分享選單，可以改用「下載圖片」。',
    drawFailed: '這次沒有畫出圖卡，請再試一次。'
  };

  // 分享圖卡的圖說（2026-12-03）：卦畫上標①②③④，旁邊逐條說明。內容由 GG.share.diagramOf 從紀錄已算好的欄位組出，不經 AI。
  // 爻位名與 app.js 的 POS_NAME 相同（app.js 那份不動，這裡另放一份給規則引擎用）。
  // 變卦／之卦的說明沿用 GG.SHARE_TEXT.toward，不另寫。
  GG.DIAGRAM_TEXT = {
    posName: ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'],
    ti: '體卦', yong: '用卦', moving: '動爻', changed: '變卦',
    tiText: '代表你自己', yongText: '代表所問的事', movingText: '變化發生的地方',
    // 梅花圖例標題：體卦 震（雷，屬木）
    trigramHead: (role, name, image, element) => role + ' ' + name + '（' + image + '，屬' + element + '）',
    arrow: { sheng: '生', ke: '克', biHe: '比和' },
    shi: '世爻', ying: '應爻', zhi: '之卦',
    shiText: '代表你自己', yingText: '代表對方，或所問的事',
    // 六爻圖例標題：世爻 三爻（兄弟）；動爻 初爻、五爻
    lineHead: (role, pos, relative) => role + ' ' + pos + '（' + relative + '）',
    movingHead: (role, poss) => role + ' ' + poss.join('、'),
    // 判讀頁的圖說區塊（2026-12-03）：標題與卦畫 SVG 的 aria-label。
    // figLabel(caps, nums)：caps 為卦畫下方的小字（本卦・歸妹…），nums 為圖例號碼。
    title: '圖說',
    figLabel: (caps, nums) => {
      const c = caps.join('，') + '的卦畫';
      if (!nums.length) return c;
      const lo = Math.min.apply(null, nums), hi = Math.max.apply(null, nums);
      return c + '，標有號碼 ' + (lo === hi ? lo : lo + ' 到 ' + hi) + '，說明見下方';
    }
  };

  GG.ENTRY_TEXT = {
    // 首頁開場（2026-12-02 使用者定案）：每段一個陣列、一行一個字串，畫面逐行換行。
    motto: '關關難過，觀觀陪我一起過',
    intro: [
      ['心裡有一關過不去的時候，', '先停下來，靜心擲一卦，', '借古人的框架看看自己站在哪裡。'],
      ['來體驗看看科學的盡頭，', '再決定你要怎麼走。']
    ],
    title: '開始問事',
    sub: '寫下想問的事，選一種或幾種方法',
    // 線上解籤（2026-12-02 使用者定案）：在廟裡抽了籤的人，拍籤紙、寫下問題，存成實體籤紀錄後請 AI 解籤。
    // 走實體籤同一套表單與 createQian；只是把問題欄放進表單、不經問事頁與方法選擇。
    jieqian: {
      title: '線上解籤',
      sub: '在廟裡抽了籤？拍下籤紙，請觀觀陪你解',
      desc: '拍照或輸入籤號，寫下你問的事；存下後可以請 AI 解籤。支援六十甲子籤、關帝一百籤，其他籤系可貼上籤詩原文。',
      eyebrow: '線上解籤',
      formTitle: '拍下籤紙，寫下你問的事',
      formHint: '可以先拍照讓觀觀讀籤紙，也可以自己選籤系、輸入籤號；求籤時間可以補錄。',
      questionLabel: '你求籤時問了什麼事',
      questionPlaceholder: '例如：今年換工作順不順利？',
      questionMissing: '請先寫下你求籤時問的事。'
    },
    desc: '可用的方法：六爻（銅錢或蓍草）、梅花易數、擲筊、求籤（六十甲子籤或關帝一百籤）。',
    ask: {
      eyebrow: '問事',
      title: '想問什麼事？',
      // 問法提示（2026-12-05）：一件事、加期限；二選一拆開問。例句不用「該不該」。
      hint: '一次問一件事，最好加上期限（例如「年底前」），之後比較好對照。',
      split: '「要不要」或「A 還是 B」的問題，請拆成一次問一個選項，例如「年底前接下這個合作，會順利嗎？」',
      placeholder: '例如：年底前接下這個合作，會順利嗎？',
      pickLegend: '用哪些方法看（可選一種或幾種）',
      modeNone: '勾一種方法就起卦；勾幾種，就用不同角度各看一次。',
      modeOne: '只選一種：下一步靜心，然後起卦。',
      modeMany: n => '選了 ' + n + ' 種：下一步確認開席，依清單由上而下各占一次，最後並列合參。',
      notReady: '頁面檔案版本不一致，請重新整理後再起卦。',
      notReadyMany: '頁面檔案版本不一致，現在不能開席；請重新整理後再試。'
    }
  };

  // 多法合參（一問一席）畫面的說明文案。只講流程與邊界，不替任何方法背書。
  GG.HESHEN_TEXT = {
    pickNone: '至少勾選一種方法。',
    orderNote: '依清單由上而下的順序起卦，可以用「往上移」調整。',
    suggestFail: '這次沒有取得建議：',
    suggestFallback: '可以直接自己勾選。',
    suggestBy: 'AI 建議的理由：',
    confirmTitle: '確認開席',
    confirmRules: [
      '開席後不能追加方法：想換角度，請另開一席，兩席都會留在紀錄裡。',
      '每種方法在這一席只占一次，已占的不能重占。',
      '中途離開沒關係，已占的結果會保留，回來可以繼續占還沒占的方法；但起卦到一半離開的那一次不會保存。',
      '六爻起卦看到第一爻之後才離開、再重新起卦，這個「中途離開後重新起卦」會被記下來，並顯示在這一席的總結裡，不能抹掉。'
    ],
    restartTurn: n => '這一種之前已中途離開 ' + n + ' 次；這次是重新起卦，會記在總結裡。',
    restartCard: n => '這一種曾中途離開 ' + n + ' 次後重新起卦。',
    synthesisRedo: '重新產生合參',
    turnHint: '依開席時排好的順序，現在輪到這一種方法。每種方法記錄自己的起卦時間。',
    resumeTitle: '未完成的席',
    resumeNote: '已占的結果都保留著，回來可以繼續占還沒占的方法。',
    summaryFrame: '以下各方法的結果照規則並列，不換算成分數、不做跨體系對照，也不以多數決定哪個比較準；彼此不一致的地方照實保留。',
    summaryIncomplete: '這一席還沒占完，全部占完才能做合參總結。',
    missingReading: '這一占的紀錄已不在這台裝置上（可能已被刪除），無法顯示。',
    synthesisTitle: 'AI 合參',
    synthesisTag: 'AI 詮釋',
    synthesisNote: 'AI 合參只在你按下按鈕時送出，結果只會往後追加，不會改寫上面的規則結果。',
    deleteSession: '確定刪除這一席？刪除後無法復原。',
    deleteSessionReadings: n => '這一席裡有 ' + n + ' 筆問事紀錄。要一併刪除嗎？\n按「確定」一併刪除；按「取消」只刪除席，保留各占的問事紀錄。',
    deleteReadingInSession: '這筆屬於一個多法合參的席。刪除後，那一席的總結會缺這一占，而且不能重占。確定刪除這筆紀錄？刪除後無法復原。',
    sameQuestion: n => '同一個問題，共 ' + n + ' 席'
  };
})();
