// 觀觀 六爻「你和這件事」（取用神，yongshen-v1）規則與文案（canonical，meta A）。
// 取用神程式（guanguan/core/yongshen.js）與畫面一律從這裡讀，頁內不另寫一份。
// 設計：docs/superpowers/specs/2026-12-05-guanguan-yongshen-2b-design.md（規則表 §4）。
// 研究依據：guanguan/docs/2026-12-05-yongshen-research.md。
//
// 誠實邊界（改這個檔前先讀）：
// - quotes[].text 必須逐字出現在研究報告裡（含簡體字與「﹐」等標點），不改字、不轉繁、不補字；
//   報告裡沒有可用的原句，就不放引文，只寫白話規則句 plain 與註記 note。
// - others[].text 是觀觀自己寫的一句話摘要；句中用「」括起來的片段同樣必須逐字出自研究報告。
// - 《黃金策》沒有讀到獨立文本，一律寫「《黃金策》（據《卜筮正宗》所收本）」；
//   《易林補遺》原書沒讀到，提到它的主張一律寫「據《卜筮正宗》所述」。
// - 現代名家的原文一位都沒有核實，產品檔案不寫他們的名字。現代教學站只放在 others，標「現代教學站」。
// - 引文都來自未校對的網路本，status 一律 'pending'；standing（學理狀態）與 status（對校狀態）是兩件事：
//   consensus 各書一致／disputed 有具名來源反對／extension 古籍沒寫、觀觀自己的對映（永遠不升 verified）。
//   standing 描述「看哪一爻」這個主要選擇；「一起標」的爻若另有爭議，寫在 standingNote。
// - text 底下是畫面文案。判讀頁白話區（#zone-plain）會用到的字串不得出現「用神」兩字；
//   專有名詞只出現在規則 plain、引文、others、note 與原文區標題。
(() => {
  const GG = window.GG = window.GG || {};

  function deepFreeze(o) {
    Object.getOwnPropertyNames(o).forEach(k => {
      const v = o[k];
      if (v && typeof v === 'object') deepFreeze(v);
    });
    return Object.freeze(o);
  }

  // ── 來源與書名寫法（同一本書全檔一種寫法） ──
  const ZS = 'wikisource-zengshan-buyi', HZ = 'wikisource-huozhulin', BZ = 'diancang-buzhi-zhengzong';
  const YM5 = 'ctext-yimao-5', YM2 = 'shidian-yimao-2', FATES = 'fates-yongshen', TJY = 'tianjiyao-wiki';
  const B_ZS = '《增刪卜易》', B_HZ = '《火珠林》', B_BZ = '《卜筮正宗》', B_YM = '《易冒》';
  const B_HJ = '《黃金策》（據《卜筮正宗》所收本）';
  // 《卜筮正宗》只讀到中華典藏網分頁的簡體排印本，章名不明的地方寫分頁名
  const BZ1 = '中華典藏網「卜筮正宗 一」頁', BZ3 = '中華典藏網「卜筮正宗 三」頁', BZ4 = '中華典藏網「卜筮正宗 四」頁';
  const q = (sourceId, book, chapter, speaker, text) => ({ sourceId, book, chapter, speaker, text });

  // ── 共用引文 ──
  const Q_SHIYING = [
    q(HZ, B_HZ, '', '', '世爻乃我家情由，应爻为彼之事理'),
    q(YM5, B_YM, '卷之五', '', '事須我成必以世……事因人得必以應'),
    q(BZ, B_BZ, '世應論用神第二', '', '世为自己，应作他人，世应相生相合是云宾主相投；世应相克相冲可见两情不睦'),
    q(ZS, B_ZS, '', '', '世爲己﹐應爲人﹐大宜生合')
  ];
  // 依「他和你的關係」取六親（不看對方身分高低）
  const Q_KIN = [
    q(BZ, B_BZ, BZ3, '', '仆占主人，以父母爻为用神；主人占仆，不以子孙爻为用神……一切驱使之类，以财爻为用神是也')
  ];
  // 代占仍先看世爻：支持「世爻照標」
  const Q_KIN_SHI = q(ZS, B_ZS, '', '野鶴', '常有帶出自身之凶者');
  const O_KIN_FATES = { text: '現代教學站唯客學院也教代占時先問自己：「我是以誰的立場起這個卦？」', sourceId: FATES };
  const O_KIN_YILIN = { text: '據《卜筮正宗》所述，《易林補遺》主張替別人問一律看應爻（「概曰我代他占皆以应为用神」），王洪緒批評這個說法；《易林補遺》原書觀觀沒有讀到。', sourceId: BZ };
  const NOTE_KIN_SRC = '「依關係取六親」的對照表主要出自《增刪卜易》用神章與《卜筮正宗》；《增刪卜易》維基文庫本的用神章措辭疑似被白話化，有錯字，還沒對過刻本。';

  // 感情：男問看妻財、女問看官鬼；應爻分量有爭議
  const Q_LOVE = [
    q(HZ, B_HZ, '占婚姻', '', '男家娶妻看财爻，代占同。女家嫁夫用鬼爻'),
    q(BZ, B_BZ, BZ3, '', '女人自卜嫁此郎为夫，当以官爻为夫，世为自己……男人自卜娶此女为妻，当以财为妇，世为自己'),
    q(ZS, B_ZS, '婚姻章、夫婦章', '野鶴', '黃金策曰﹕應爲白髮之妻﹐重應而又重財﹐謬也'),
    q(ZS, B_ZS, '婚姻章、夫婦章', '', '要知財官爲重﹐世應爲輕')
  ];
  const O_LOVE = [
    { text: '《增刪卜易》記下野鶴、覺子批評以應爻為妻的舊說（「應爲白髮之妻」），主張財官為重、應爻只是附和。', sourceId: ZS },
    { text: '據《卜筮正宗》所述，《易林補遺》以內外卦、世應分夫婦，王洪緒不同意。', sourceId: BZ },
    { text: '現代教學站天機爻的速查表寫「看对方心意重应爻，看感情实质重妻财」；交往、曖昧這類古籍沒寫的關係，現代人傾向加重應爻。', sourceId: TJY }
  ];
  // 同性或不想說：只靠世應通則，古籍沒有討論
  const O_LOVE_X = [
    { text: '野鶴在男人自占妻時，也曾「以應爻爲女身」；這是觀觀選應爻代表對方的旁證，不是古籍對同性關係的說法。', sourceId: ZS },
    { text: '現代教學站天機爻寫「看对方心意重应爻，看感情实质重妻财」。', sourceId: TJY }
  ];
  const NOTE_LOVE_X = '「男財女官」是妻、夫兩個婚姻角色的對映，套到同性伴侶等於替古人發明角色表；應爻「代表對方」是唯一不靠性別、又有多本書支持的規則。讀過的古籍與現代來源都沒有討論同性關係，證據很弱，所以標「觀觀延伸」。';

  const spouse = (id, base) => Object.assign({}, base, { id, secondary: [] });
  // 替伴侶問「他好不好」不另標應爻，所以只留財官的引文，不帶應爻分量的論戰
  const Q_SPOUSE = [Q_LOVE[0], Q_LOVE[1], Q_KIN_SHI];
  const SPOUSE_STANDING = '男問看妻財、女問看官鬼，各書一致。';

  const LOVE_M = {
    id: 'YS-LOVE-M',
    target: { kind: 'relative', relative: '妻財' },
    secondary: [{ kind: 'ying', relative: null, label: '對方（輔看）' }],
    subject: '你問的那個人',
    plain: '男方問女方，看「妻財」這一爻；「應爻」代表對方，一起標出來輔看。',
    quotes: Q_LOVE,
    others: O_LOVE,
    status: 'pending', standing: 'consensus',
    standingNote: '男問看妻財、女問看官鬼，各書一致；應爻要看多重，有爭議。',
    note: '交往、曖昧、前任比照婚姻辦理；應爻本來就一起標，現代「未婚重應」的讀法不會被藏起來。'
  };
  const LOVE_F = Object.assign({}, LOVE_M, {
    id: 'YS-LOVE-F',
    target: { kind: 'relative', relative: '官鬼' },
    plain: '女方問男方，看「官鬼」這一爻；「應爻」代表對方，一起標出來輔看。'
  });
  const LOVE_X = {
    id: 'YS-LOVE-X',
    target: { kind: 'ying', relative: null },
    secondary: [],
    subject: '你問的那個人',
    plain: '同性伴侶，或不想說性別時，以「應爻」代表對方。這是觀觀自己的對映，古籍沒有討論。',
    quotes: Q_SHIYING,
    others: O_LOVE_X,
    status: 'pending', standing: 'extension',
    standingNote: '古籍沒寫，是觀觀依「應爻代表對方」的通則延伸。',
    note: NOTE_LOVE_X
  };

  const RULES = [
    LOVE_M,
    LOVE_F,
    LOVE_X,
    {
      id: 'YS-JOB',
      target: { kind: 'relative', relative: '官鬼' },
      secondary: [{ kind: 'relative', relative: '父母', label: '合約、單位' }],
      subject: '你問的職位',
      plain: '問工作、求職、升遷而最在意職位，看「官鬼」這一爻；「父母」代表合約、單位，一起標出來。',
      quotes: [q(ZS, B_ZS, '', '', '占功名﹐以官爲官﹐最喜官星持世')],
      others: [
        { text: '現代教學站唯客學院說「官鬼代表管束我的力量，也就是職位」。', sourceId: FATES },
        { text: '《黃金策》（據《卜筮正宗》所收本）仕宦章把官、財、父三爻一起看。', sourceId: BZ }
      ],
      status: 'pending', standing: 'extension',
      standingNote: '古籍講的是科舉做官（功名）；把求職對映到官鬼是現代教學站的共同做法，不是古籍原文。',
      note: '有人主張工作是為了賺錢、應該看妻財，但只見轉述，沒看到誰正式主張。在意收入的話，選「最在意收入」會改看妻財（同財運）。'
    },
    {
      id: 'YS-MONEY',
      target: { kind: 'relative', relative: '妻財' },
      secondary: [{ kind: 'relative', relative: '子孫', label: '財的來源' }],
      subject: '你問的收入',
      plain: '問財運或收入，看「妻財」這一爻；「子孫」是財的來源，一起標出來。',
      quotes: [
        q(HZ, B_HZ, '', '', '私用取财'),
        q(ZS, B_ZS, '求財章', '', '上至國計﹐下至營謀﹐無不以財爲用'),
        q(BZ, B_HJ, '', '', '要问吉凶，但看财福')
      ],
      others: [],
      status: 'pending', standing: 'consensus',
      standingNote: '求財看妻財，各書沒有看到正面反對。',
      note: '子孫只當「一起標的爻」，這一版不做元神、忌神的推論。'
    },
    {
      id: 'YS-EXAM-SCORE',
      target: { kind: 'relative', relative: '父母' },
      secondary: [{ kind: 'relative', relative: '官鬼', label: '錄取' }],
      subject: '你問的考試成績',
      plain: '問考試而最在意成績過關，以「父母」（試卷、文書）為主；「官鬼」（錄取）一定一起標。',
      quotes: [
        q(BZ, B_HJ, '求名', '', '父旺官衰，可惜刘蒉之下第；父衰官旺，堪嗟张奭之登科'),
        q(ZS, B_ZS, '', '', '父爲用神')
      ],
      others: [
        { text: '《火珠林》〈占科舉〉說「此专用官为主」，古籍偏以官鬼為主。', sourceId: HZ },
        { text: '《增刪卜易》依考試階段細分：會試「官星爲用﹐父爻次之」，童試「父旺官興﹐堪期首選」兩者並重。', sourceId: ZS },
        { text: '現代教學站天機爻把考試、學業結果的主用神定為父母、官鬼輔助。', sourceId: TJY }
      ],
      status: 'pending', standing: 'disputed',
      standingNote: '父母、官鬼要一起看，各書一致；誰當主角有爭議（古籍偏官鬼，現代偏父母）。',
      note: '上面引的《增刪卜易》「父爲用神」是看榜（發案）一條的說法，放在這裡只是說明古籍在某些考試階段也以父母為主；把「最在意成績過關」對映到父母，主要是跟著「其他說法」裡的現代教學站。'
    },
    {
      id: 'YS-EXAM-RANK',
      target: { kind: 'relative', relative: '官鬼' },
      secondary: [{ kind: 'relative', relative: '父母', label: '試卷、成績' }],
      subject: '你問的錄取結果',
      plain: '問考試而最在意上榜錄取，以「官鬼」（錄取）為主；「父母」（試卷、成績）一定一起標。',
      quotes: [
        q(ZS, B_ZS, '', '', '官星爲用﹐父爻次之'),
        q(HZ, B_HZ, '占科舉', '', '此专用官为主')
      ],
      others: [
        { text: '《黃金策》（據《卜筮正宗》所收本）求名章父、官兩爻並看：「父旺官衰，可惜刘蒉之下第；父衰官旺，堪嗟张奭之登科」。', sourceId: BZ },
        { text: '現代教學站唯客學院說考試看父母，「錄取還要參考官鬼」。', sourceId: FATES }
      ],
      status: 'pending', standing: 'disputed',
      standingNote: '父母、官鬼要一起看，各書一致；誰當主角有爭議（古籍偏官鬼，現代偏父母）。',
      note: '《增刪卜易》的「官星爲用﹐父爻次之」是會試一條的說法。'
    },
    {
      id: 'YS-HEALTH',
      target: { kind: 'shi', relative: null },
      secondary: [{ kind: 'relative', relative: '官鬼', label: '病（多數古說）／憂（野鶴說）' }],
      subject: '你自己的身體',
      plain: '問自己的健康，看「世爻」（你自己）；「官鬼」一起標，多數古書當它是病，野鶴說是憂慮。',
      quotes: [
        q(ZS, B_ZS, '疾病章', '', '自占病﹐世爲用神'),
        q(BZ, B_HJ, '', '', '世持鬼爻，病纵轻而难愈'),
        q(ZS, B_ZS, '', '野鶴', '諸書無不以官爲鬼爲病……但此宜鬼者非鬼非病﹐乃憂神耳')
      ],
      others: [
        { text: '《火珠林》也說「以世为身」。', sourceId: HZ },
        { text: '現代教學站唯客學院說「官鬼代表病症本身，子孫代表醫藥」。', sourceId: FATES },
        { text: '野鶴主張問病和問醫藥要分開占；求醫、醫藥這一版不做。', sourceId: ZS }
      ],
      status: 'pending', standing: 'consensus',
      standingNote: '自占看世爻，各書一致；官鬼是病還是憂，有爭議。',
      note: '這裡只是讀卦，不能取代醫療。'
    },
    {
      id: 'YS-KIN-ELDER',
      target: { kind: 'relative', relative: '父母' },
      secondary: [],
      subject: '你問的那位長輩',
      plain: '問父母、長輩、師長好不好，看「父母」這一爻；你自己（世爻）照樣標出。',
      quotes: Q_KIN.concat([q(ZS, B_ZS, '用神章', '', '一切庇護我身者'), Q_KIN_SHI]),
      others: [O_KIN_FATES, O_KIN_YILIN],
      status: 'pending', standing: 'consensus',
      standingNote: '依關係取六親，各書一致；「一律看應爻」的說法只見轉述。',
      note: NOTE_KIN_SRC
    },
    {
      id: 'YS-KIN-PEER',
      target: { kind: 'relative', relative: '兄弟' },
      secondary: [],
      subject: '你問的那位手足或同輩',
      plain: '問兄弟姊妹、同輩親戚好不好，看「兄弟」這一爻；你自己（世爻）照樣標出。',
      quotes: Q_KIN.concat([Q_KIN_SHI]),
      others: [O_KIN_FATES, O_KIN_YILIN],
      status: 'pending', standing: 'consensus',
      standingNote: '依關係取六親，各書一致；「一律看應爻」的說法只見轉述。',
      note: NOTE_KIN_SRC + '研究報告裡沒有專講替兄弟姊妹問「他好不好」的原句（《卜筮正宗》替弟妹議婚取兄弟爻，那是問婚事），這一條靠「依關係取六親」的通則。'
    },
    {
      id: 'YS-KIN-FRIEND',
      target: { kind: 'relative', relative: '兄弟' },
      secondary: [],
      subject: '你問的那位朋友',
      plain: '問知心朋友好不好，看「兄弟」這一爻；你自己（世爻）照樣標出。',
      quotes: [Q_KIN_SHI],
      others: [
        { text: '《卜筮正宗》把「未曾深交之朋友」歸應爻；不熟的人請改選不熟的人、公眾人物那一項。', sourceId: BZ },
        { text: '《增刪卜易》沒有朋友專條。', sourceId: ZS }
      ],
      status: 'pending', standing: 'disputed',
      standingNote: '只有《卜筮正宗》明寫，單一來源。',
      note: '只有王洪緒（《卜筮正宗》）把「知交朋友」歸兄弟，觀觀沒有找到第二本書佐證。'
    },
    {
      id: 'YS-KIN-JUNIOR',
      target: { kind: 'relative', relative: '子孫' },
      secondary: [],
      subject: '你問的那個孩子或晚輩',
      plain: '問子女、晚輩、學生好不好，看「子孫」這一爻；你自己（世爻）照樣標出。',
      quotes: Q_KIN.concat([q(BZ, B_BZ, BZ3, '', '父占子病，吉凶以子孙爻为用神类是也'), Q_KIN_SHI]),
      others: [O_KIN_FATES, O_KIN_YILIN],
      status: 'pending', standing: 'consensus',
      standingNote: '依關係取六親，各書一致；「一律看應爻」的說法只見轉述。',
      note: NOTE_KIN_SRC
    },
    {
      id: 'YS-KIN-PET',
      target: { kind: 'relative', relative: '子孫' },
      secondary: [],
      subject: '你問的那隻寵物',
      plain: '問寵物好不好，看「子孫」這一爻；你自己（世爻）照樣標出。',
      quotes: [Q_KIN_SHI],
      others: [O_KIN_FATES],
      status: 'pending', standing: 'consensus',
      standingNote: '研究報告只明說《火珠林》把「六畜小兒」歸子孫；《增刪卜易》《卜筮正宗》是依報告的對照表列為依據。把六畜對映到現代寵物是觀觀的延伸。',
      note: '觀觀手上沒有可直接引用的原句，這裡只寫白話規則；「寵物＝六畜」是觀觀自己的延伸，古籍講的是家裡養的牲畜。'
    },
    spouse('YS-KIN-SPOUSE-M', Object.assign({}, LOVE_M, {
      subject: '你的伴侶',
      quotes: Q_SPOUSE,
      others: [O_KIN_FATES, O_KIN_YILIN],
      standingNote: SPOUSE_STANDING,
      plain: '問伴侶好不好、男方問女方，看「妻財」這一爻；你自己（世爻）照樣標出。',
      note: '比照自己問感情（男財女官）的規則；替伴侶問「他好不好」時不另標應爻。'
    })),
    spouse('YS-KIN-SPOUSE-F', Object.assign({}, LOVE_F, {
      subject: '你的伴侶',
      quotes: Q_SPOUSE,
      others: [O_KIN_FATES, O_KIN_YILIN],
      standingNote: SPOUSE_STANDING,
      plain: '問伴侶好不好、女方問男方，看「官鬼」這一爻；你自己（世爻）照樣標出。',
      note: '比照自己問感情（男財女官）的規則；替伴侶問「他好不好」時不另標應爻。'
    })),
    spouse('YS-KIN-SPOUSE-X', Object.assign({}, LOVE_X, {
      subject: '你的伴侶',
      plain: '問伴侶好不好，同性伴侶或不想說性別時，以「應爻」代表對方；你自己（世爻）照樣標出。這是觀觀自己的對映，古籍沒有討論。'
    })),
    {
      id: 'YS-OUTSIDER',
      target: { kind: 'ying', relative: null },
      secondary: [],
      subject: '你問的那個人',
      plain: '問不熟的人、公眾人物好不好，看「應爻」；你自己（世爻）照樣標出。',
      quotes: [
        q(ZS, B_ZS, '行人章', '', '占親人在用神章中求之﹐疏者以應爻爲用神'),
        q(BZ, B_BZ, BZ3, '', '凡占交疏之常人，当以应爻为他人……不可概曰我占他人以应爻为用神')
      ],
      others: [O_KIN_YILIN],
      status: 'pending', standing: 'consensus',
      standingNote: '交情疏遠的人看應爻，各書一致。',
      note: '親人、知心朋友依關係取六親，不走這一條。'
    },
    {
      id: 'YS-PARTY',
      target: { kind: 'ying', relative: null },
      secondary: [],
      subject: '對方',
      plain: '問你和某個外人、單位之間（合作、談判、對手、對方公司），看「應爻」代表對方，再看它和你（世爻）的生剋。',
      quotes: Q_SHIYING,
      others: [
        { text: '《易冒》的分工：自己要做成的事看世爻，要靠別人才成的事看應爻（「事須我成必以世……事因人得必以應」）。', sourceId: YM5 }
      ],
      status: 'pending', standing: 'consensus',
      standingNote: '世為我、應為彼，各書一致。',
      note: '上司、老闆的對映古今都不牢靠，問「和公司或老闆的關係」可以走這一條。'
    }
  ];

  const GENERAL = {
    absent: {
      id: 'YS-ABSENT',
      plain: '卦上六爻都沒有你要找的那一類時，先看動爻變出來的爻；還是沒有，到本宮首卦找伏神，只標它藏在哪一爻底下。伏神能不能出來幫忙，古籍要看旺衰和日月，這一版不判斷。',
      quotes: [q(BZ, B_BZ, BZ1, '', '正卦如无变又无，就将首卦六亲攻')],
      others: [
        { text: '《易冒》的順序是先伏後變：「互之为法，因飞伏变卦之内无用神而后求也」。', sourceId: YM2 },
        { text: '《增刪卜易》飛伏神章把「以日月爲用神」排在伏神前面。', sourceId: ZS },
        { text: '《火珠林》只取伏在世爻底下的：「本宫财官伏世下，方可取，不伏世下，则不取也」。', sourceId: HZ },
        { text: '野鶴主張這時不用伏神、重新起卦（「予於用神不現﹐卽有伏神亦不用之﹐再占兩卦用神必現」）。觀觀不提供重抽的按鈕。', sourceId: ZS },
        { text: '王洪緒批評李文輝「卜一卦官爻不临世，再卜」，反對反覆重卜。', sourceId: BZ }
      ],
      status: 'pending', standing: 'disputed',
      standingNote: '找伏神的大方向一致；先變後伏還是先伏後變、伏神能不能用，各家不同。',
      note: '先變後伏的順序依《卜筮正宗》；《增刪卜易》所引《黃金策》也說「飛爻變爻俱無用神者﹐始尋伏神」。'
    },
    multi: {
      id: 'YS-MULTI',
      plain: '同一類的爻出現兩次以上時：其中一爻持世，就取它；否則只有一爻是動爻，就取它；還是分不出來，全部標出，不用爻位默默挑一爻。古籍要再看旺衰、空亡、月破才能取捨，而且各派取法相反。',
      quotes: [
        q(ZS, B_ZS, '兩現章', '', '捨其休囚﹐用其旺相﹐捨其靜爻﹐而用動爻﹐捨其月破﹐而用不破﹐捨其旬空﹐用其不空'),
        q(ZS, B_ZS, '兩現章', '野鶴', '得其驗者﹐應乎旬空月破'),
        q(BZ, B_BZ, '第十七問', '', '舍其闲爻而用持世，舍其无权而用月日，舍其不破而用月破，舍用不空而用旬空，天机尽泄于有病之间')
      ],
      others: [
        { text: '王洪緒在另一處又說多現的爻「见一有一」，各自應驗。', sourceId: BZ },
        { text: '現代教學站唯客學院的順序是持世或臨應、動爻、旺。', sourceId: FATES }
      ],
      status: 'pending', standing: 'disputed',
      standingNote: '不算旺衰空破時，只剩「持世優先」「動爻優先於靜爻」兩條有交集。',
      note: '古法取旺取不空，野鶴與王洪緒的驗例反取空破；這一版不替你選。'
    }
  };

  GG.YONGSHEN = deepFreeze({
    version: 'yongshen-v1',
    options: {
      who: [
        { id: 'none', label: '不指定' },
        { id: 'self', label: '我自己的事' },
        { id: 'other', label: '某個人或寵物好不好' },
        { id: 'party', label: '我和某個外人、單位之間（合作、談判、對手、對方公司）' }
      ],
      self: [
        { id: 'love', label: '感情、婚姻', detail: 'pair' },
        { id: 'job', label: '工作、求職、升遷', detail: 'job' },
        { id: 'exam', label: '考試、錄取', detail: 'exam' },
        { id: 'money', label: '財運、收入' },
        { id: 'health', label: '自己的健康' }
      ],
      other: [
        { id: 'elder', label: '父母、長輩、師長' },
        { id: 'peer', label: '兄弟姊妹、同輩親戚' },
        { id: 'friend', label: '知心朋友' },
        { id: 'junior', label: '子女、晚輩、學生' },
        { id: 'pet', label: '寵物' },
        { id: 'spouse', label: '伴侶', detail: 'pair' },
        { id: 'outsider', label: '不熟的人、公眾人物' }
      ],
      detail: {
        pair: [
          { id: 'm', label: '我是男方，問女方' },
          { id: 'f', label: '我是女方，問男方' },
          { id: 'x', label: '同性伴侶，或不想說' }
        ],
        job: [
          { id: 'position', label: '最在意職位與錄取' },
          { id: 'income', label: '最在意收入' }
        ],
        exam: [
          { id: 'score', label: '最在意成績過關' },
          { id: 'rank', label: '最在意上榜錄取' }
        ]
      }
    },
    rules: RULES,
    general: GENERAL,
    text: {
      askTitle: '讓觀觀在卦上標出你和這件事（選填）',
      askHint: '選這一卦問的是誰、問哪一面，觀觀會在卦上標出你和這件事。不選也可以，照常起卦。',
      none: '不指定',
      // 三個下拉選單各自的題目
      q: { who: '這一卦問的是？', self: '問哪一面？', other: '他和你的關係？', pair: '你們是？', job: '最在意的是？', exam: '最在意的是？' },
      // subject 本身是完整的稱呼（如「你問的收入」「對方」），這裡照用、不再加「你問的」
      confirm: subject => '這一卦會標出：你，和' + subject + '。',
      incomplete: '還有一題沒選。不補選的話，這一卦照常起，只是不標出來。',
      selfAskNote: '如果是他自己要決定的事，由他本人來問比較準；古書說「我事必要親占」。',
      healthNote: '這裡只是讀卦，不能取代醫療；身體不舒服請找醫師。',
      blockTitle: '你和這件事',
      you: '你',
      itLabel: subject => subject,
      where: {
        changed: '卦面上沒有直接出現，是動爻變出來的',
        hidden: posName => '卦面上沒有直接出現，藏在' + posName + '底下',
        none: '這一卦裡找不到，觀觀不猜。'
      },
      relations: {
        yongShengShi: '這件事在幫你：力量朝你這邊來。',
        yongKeShi: '這件事在壓你：它對你有壓力，也可能是它主動找上你。',
        shiShengYong: '你在為這件事付出。',
        shiKeYong: '你壓得住這件事，但要花力氣。',
        biHe: '你和這件事同一邊、力量相當。',
        chiShi: '這件事就落在你身上。'
      },
      shengNote: '古籍多半認為這件事生你、合你是好的（《增刪卜易》求財章、婚姻章）。',
      halfNote: '這裡只看了生剋；古籍判吉凶還要看旺衰，這一版還沒有。',
      multiNote: '這幾爻都可能代表你問的事。古籍要再看旺衰、空亡、月破才能取捨，而且各派取法相反，這一版不替你選。',
      hiddenNote: '藏著的這一爻能不能出來幫忙，古籍要看旺衰和日月，這一版不判斷。',
      noChart: '這筆紀錄還沒有排盤，先補排盤，才能標出你和這件事。',
      addEntry: '想看這一卦裡的你和對方？',
      addHint: '起卦後可以補選一次，選了就不能改，畫面會註明「起卦後才標」。',
      addSave: '標出來',
      addedTag: '起卦後才標',
      // 下拉選單還沒選時的第一項；補標沒選完就按「標出來」時的提示；補標沒存下來的原因
      pick: '請選擇',
      addPick: '請先選這一卦問的是誰、問哪一面。',
      addErr: { exists: '這一卦已經標過了，不能再改。', invalid: '選項不完整，沒有存下來。', unresolved: '這一卦標不出來，沒有存下來。' },
      // 紀錄裡有選擇、也有排盤，卻算不出是哪一爻（選擇對不上目前的資料，或排盤有缺漏）
      cantMark: '這一卦存下的選擇對不上目前的資料，這次標不出來。',
      // 「一起標」的爻那一行的開頭；快照的規則已改版、找不到稱呼時用的稱呼
      alsoLabel: '一起看',
      subjectFallback: '你問的事',
      // 技術細節（原文區）：納甲表那一列的標記、規則集那一行的開頭
      chartMark: '用神',
      techLabel: '取用神',
      ruleTitle: '這次怎麼決定看哪一爻',
      othersTitle: '其他說法',
      ruleGone: '這條規則已改版，下面是當時存下的內容。',
      standing: { consensus: '各書一致', disputed: '有爭議', extension: '觀觀延伸' },
      aiNotYet: 'AI 解讀還沒有參考上面標出的爻。',
      diagram: {
        // 圖說上這一項取代原本的應爻那一項（同一個號碼），只有標題、沒有說明（分享圖卡的高度放不下第二行）。
        // 幾爻並列時共用一個號碼：你問的收入 二爻、五爻（妻財）。標出的爻是應爻時爻位寫成 yingPos：你問的收入 初爻・應爻（妻財）
        head: (subject, posName, relative) => subject + ' ' + posName + '（' + relative + '）',
        headMulti: (subject, posNames, relative) => subject + ' ' + posNames.join('、') + '（' + relative + '）',
        yingPos: posName => posName + '・應爻'
      }
    }
  });
})();
