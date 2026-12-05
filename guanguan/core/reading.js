// 組裝一筆問事紀錄。原始判讀寫入後永不改寫；之後只能追加 followups。
(() => {
  const GG = window.GG = window.GG || {};
  function newId() {
    const b = new Uint8Array(6);
    crypto.getRandomValues(b);
    return 'gg-' + Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  }
  // 起卦當下排納甲盤並存成快照；之後不重算。超出曆法範圍或時區無效時不丟錯，改存 najiaError。
  function najiaSnapshot(lines, castAt, timezone, ziRule) {
    try {
      const p = GG.cal.pillars(Date.parse(castAt), timezone, ziRule);
      const c = GG.najia.chart(GG.hex.analyze(lines), p);
      c.hidden = c.hidden.map(h => Object.assign({}, h, {
        flyingStem: c.lines[h.position - 1].stem, flyingBranch: c.lines[h.position - 1].branch
      }));
      c.calendarVersion = p.calendarVersion;
      c.boundary = p.boundary;
      return { najia: c };
    } catch (e) {
      return { najia: null, najiaError: String((e && e.message) || e) };
    }
  }
  function create(input) {
    const question = String(input.question || '').trim();
    if (!question) throw new Error('請先寫下要問的事');
    if (input.castMethod !== 'crypto' && input.castMethod !== 'manual') throw new Error('castMethod 只能是 crypto 或 manual');
    const castTool = input.castTool === undefined ? 'coins' : input.castTool;
    if (castTool !== 'coins' && castTool !== 'yarrow') throw new Error('castTool 只能是 coins 或 yarrow');
    let coins = null, yarrow = null, lines;
    if (castTool === 'yarrow') {
      if (!Array.isArray(input.yarrow) || input.yarrow.length !== 6 || input.yarrow.some(y => !y || ![6, 7, 8, 9].includes(y.value))) {
        throw new Error('蓍草需要六爻，每爻值為 6、7、8 或 9');
      }
      yarrow = JSON.parse(JSON.stringify(input.yarrow));
      lines = yarrow.map(y => y.value);
    } else {
      coins = input.coins.map(c => c.slice());
      lines = GG.cast.linesFromCoins(coins);
    }
    const a = GG.hex.analyze(lines);
    const rule = GG.rules.zhuxiV1(a);
    const watch = {};
    if (input.watch && input.watch.until) watch.until = input.watch.until;
    if (input.watch && input.watch.criteria && input.watch.criteria.trim()) watch.criteria = input.watch.criteria.trim();
    const ziRule = input.ziRule || (GG.CONFIG && GG.CONFIG.ziRuleDefault) || '23';
    const nj = najiaSnapshot(lines, input.castAt, input.timezone, ziRule);
    const r = {
      id: input.id || newId(),
      schema: 1,
      question,
      askedAt: input.askedAt,
      castAt: input.castAt,
      timezone: input.timezone,
      timePrecision: input.timePrecision || 'exact',
      method: 'liuyao',
      castMethod: input.castMethod,
      castTool,
      coins,
      lines,
      primaryHex: a.primary,
      movingLines: a.moving,
      changedHex: a.changed,
      ruleSetVersion: rule.ruleSetId,
      dataVersion: GG.HEXAGRAMS.version,
      ruleTrace: rule,
      riskFlags: GG.risk.flags(question),
      watch,
      followups: [],
      slip: null, // 預留給籤詩（子專案三），見設計文件第 11 節
      createdAt: input.now || new Date().toISOString()
    };
    // 起心動念：只記錄，不參與排盤。
    if (input.intentAt) {
      r.intentAt = input.intentAt;
      r.intentPrecision = input.intentPrecision === 'exact' ? 'exact' : 'approx';
    }
    if (yarrow) r.yarrow = yarrow;
    if (input.sessionId) r.sessionId = input.sessionId;
    r.ziRule = ziRule;
    r.najia = nj.najia;
    if (nj.najiaError) r.najiaError = nj.najiaError;
    // 2b「你和這件事」：起卦前選了，就把選擇與取用神結果存成快照；之後規則改版不回頭改。
    // 選擇不合法、不完整或沒給都不加欄位（等同不指定）；沒有排盤時 result 為 null，選擇照存。
    const ysChoice = GG.yongshen ? GG.yongshen.normalize(input.yongshenChoice) : null;
    if (ysChoice) {
      r.yongshen = { at: r.createdAt, choice: ysChoice, result: r.najia ? GG.yongshen.resolve(r.najia, ysChoice) : null };
    }
    return r;
  }
  // 梅花易數紀錄。起卦以 castAt 為準；曆法算不出來就丟錯（沒有日期就沒有梅花）。
  function createMeihua(input) {
    const question = String(input.question || '').trim();
    if (!question) throw new Error('請先寫下要問的事');
    const mi = input.meihuaInput || {};
    const ziRule = input.ziRule || (GG.CONFIG && GG.CONFIG.ziRuleDefault) || '23';
    const utcMs = Date.parse(input.castAt);
    let chart;
    try {
      if (mi.method === 'time') {
        chart = GG.meihua.fromTime(utcMs, input.timezone, ziRule);
      } else if (mi.method === 'numbers') {
        if (!Array.isArray(mi.numbers) || mi.numbers.length !== 2) throw new Error('數字起卦需要兩個數字');
        const hb = GG.cal.lunarDate(utcMs, input.timezone, ziRule).hourBranch;
        chart = GG.meihua.fromNumbers(mi.numbers[0], mi.numbers[1], hb);
      } else {
        throw new Error('梅花起卦方式只能是 time 或 numbers');
      }
    } catch (e) {
      throw new Error('梅花起卦失敗：' + String((e && e.message) || e));
    }
    const watch = {};
    if (input.watch && input.watch.until) watch.until = input.watch.until;
    if (input.watch && input.watch.criteria && input.watch.criteria.trim()) watch.criteria = input.watch.criteria.trim();
    const r = {
      id: input.id || newId(),
      schema: 1,
      method: 'meihua',
      question,
      askedAt: input.askedAt,
      castAt: input.castAt,
      timezone: input.timezone,
      timePrecision: input.timePrecision || 'exact',
      ziRule,
      meihua: chart,
      primaryHex: chart.primaryHex,
      movingLines: [chart.moving],
      changedHex: chart.changedHex,
      riskFlags: GG.risk.flags(question),
      watch,
      followups: [],
      createdAt: input.now || new Date().toISOString()
    };
    // 起心動念：與六爻紀錄同寫法，只記錄，不參與排盤。
    if (input.intentAt) {
      r.intentAt = input.intentAt;
      r.intentPrecision = input.intentPrecision === 'exact' ? 'exact' : 'approx';
    }
    if (input.sessionId) r.sessionId = input.sessionId;
    return r;
  }
  // 擲筊紀錄。一問一筊，不重擲；沒有卦，所以不寫 primaryHex 等卦欄位（讀紀錄的程式依 GG.methods.methodOf 分流）。
  // toss 來自 GG.jiaobei.toss（線上，帶兩片的面）或 GG.jiaobei.fromResult（實體筊杯，pieces 為 null）。
  // 擲筊與求籤共用：castAt 必須是可解析的 ISO 時間字串，timezone 必須是非空字串。
  const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
  // 擲筊與求籤的時間精度只有 exact 與 approx，沒給就是 exact。
  function precisionOf(v) {
    if (v === undefined) return 'exact';
    if (v !== 'exact' && v !== 'approx') throw new Error('timePrecision 只能是 exact 或 approx');
    return v;
  }
  const isIsoTime = v => typeof v === 'string' && ISO_RE.test(v) && !Number.isNaN(Date.parse(v));
  function checkTime(castAt, timezone) {
    if (!isIsoTime(castAt)) throw new Error('castAt 必須是可解析的 ISO 時間字串');
    if (typeof timezone !== 'string' || !timezone.trim()) throw new Error('timezone 必須是非空字串');
  }
  function createJiaobei(input) {
    const question = String(input.question || '').trim();
    if (!question) throw new Error('請先寫下要問的事');
    if (input.castMethod !== 'crypto' && input.castMethod !== 'manual') throw new Error('castMethod 只能是 crypto 或 manual');
    checkTime(input.castAt, input.timezone);
    const t = GG.jiaobei.check(input.toss);
    const r = {
      id: input.id || newId(),
      schema: 1,
      method: 'jiaobei',
      question,
      askedAt: input.askedAt,
      castAt: input.castAt,
      timezone: input.timezone,
      timePrecision: precisionOf(input.timePrecision),
      castMethod: input.castMethod,
      jiaobei: { result: t.result, pieces: t.pieces },
      riskFlags: GG.risk.flags(question),
      watch: {},
      followups: [],
      createdAt: input.now || new Date().toISOString()
    };
    if (input.sessionId) r.sessionId = input.sessionId;
    return r;
  }
  // 求籤紀錄。欄位同擲筊紀錄（不含 jiaobei），另加 slip。籤系由 GG.qian.traditions() 提供（60jiazi、guandi100）。
  // 線上：qian = { mode:'online', tradition, draws }，tradition 為籤系 id（必填，不可為 null）；
  //   draws 來自 GG.qian.process(tradition).draws，最後一筆必為聖筊、之前每筆都不是聖筊，籤號在該籤系 1–首數。
  //   線上求籤沒有拍照辨識與籤紙（photo、paper 不可帶）。
  // 實體：qian = { mode:'temple', tradition:'60jiazi'|'guandi100'|null, slipId?, matches, userText?, temple?, photo?, paper? }。
  //   matches true 用資料檔快照（canonical）；matches false 或其他籤系（tradition null）存使用者自貼原文（user）。
  //   選填 photo = { recognizedAt, ocr, matchKind }：走過拍照辨識才有（3c），只在實體籤允許，存進 slip.photo。
  //   選填 paper = { grade, matters }：籤紙上印的吉凶等第與事項判語（3d），照使用者籤紙寫，見 paperOf。
  // 快照是深拷貝，欄位依籤系（GG.qian.snapshot），日後資料檔更正不改舊紀錄。
  const USER_TEXT_MAX = 400;
  function traditionOf(id) {
    const t = GG.qian.traditions().find(x => x.id === id);
    if (!t) throw new Error('籤系只能是 ' + GG.qian.traditions().map(x => x.id).join('、') + (id === null ? '' : ' 或 null'));
    return t;
  }
  function slipNumber(n, t) {
    if (!Number.isInteger(n) || n < 1 || n > t.count) throw new Error(t.name + '的籤號必須是 1–' + t.count + ' 的整數');
    return n;
  }
  function userTextOf(v) {
    const s = typeof v === 'string' ? v.trim() : '';
    const len = Array.from(s).length;
    // 空白以清理後的結果判斷（與 AI 事實的切句同一份 GG.qian.userLines），只有控制字元的原文不存。
    if (len < 1 || len > USER_TEXT_MAX || !GG.qian.userLines(s).length) throw new Error('請貼上籤詩原文（1–' + USER_TEXT_MAX + ' 字）');
    return s;
  }
  function canonicalSnapshot(t, slipId) {
    const s = GG.qian.snapshot(t.id, t.versionId, slipId);
    if (!s) throw new Error('資料檔查不到' + t.name + '第 ' + slipId + ' 籤');
    return s;
  }
  function onlineSlip(q) {
    if (q.tradition == null) throw new Error('線上求籤要選本工具收錄的籤系');
    const t = traditionOf(q.tradition);
    if (!Array.isArray(q.draws) || !q.draws.length) throw new Error('線上求籤缺少抽籤紀錄');
    const draws = q.draws.map((d, i) => {
      if (!d || typeof d !== 'object') throw new Error('抽籤紀錄格式錯誤');
      if (!d.confirm) throw new Error('第 ' + (i + 1) + ' 支籤還沒擲筊確認');
      const c = GG.jiaobei.check(d.confirm);
      const last = i === q.draws.length - 1;
      if (last && c.result !== 'sheng') throw new Error('最後一支籤必須是聖筊');
      if (!last && c.result === 'sheng') throw new Error('聖筊即揭曉，之後不可再抽');
      return { at: d.at, number: slipNumber(d.number, t), confirm: { at: d.confirm.at, result: c.result, pieces: c.pieces } };
    });
    const slipId = draws[draws.length - 1].number;
    return { tradition: t.id, version: t.versionId, slipId, textSource: 'canonical', textSnapshot: canonicalSnapshot(t, slipId), draws };
  }
  // 籤紙（3d）：{ grade: string(1–8)|null, matters: string[0..15] 每則 1–40 字 }，只收這兩個鍵，省略等同 null／空陣列。
  // 字串去頭尾空白後依碼點計字數；拒收控制字元（與送 AI 的驗證同一集合，含 bidi）。
  // grade 空白視同沒寫（null）；matters 每則都要有字。等第與判語皆空時回 null（不寫 slip.paper）。
  const PAPER_KEYS = ['grade', 'matters'], GRADE_MAX = 8, MATTERS_MAX = 15, MATTER_LEN = 40;
  const CTRL = /[\u0000-\u001F\u007F\u0085\u2028\u2029\u202A-\u202E\u2066-\u2069]/;
  function paperText(v, max, what) {
    if (typeof v !== 'string' || CTRL.test(v)) throw new Error(what + '格式不對');
    const s = v.trim();
    if (Array.from(s).length > max) throw new Error(what + '最多 ' + max + ' 字');
    return s;
  }
  function paperOf(p) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) throw new Error('籤紙內容格式不對');
    if (!Object.keys(p).every(k => PAPER_KEYS.indexOf(k) >= 0)) throw new Error('籤紙內容格式不對');
    let grade = p.grade == null ? null : paperText(p.grade, GRADE_MAX, '籤紙上的吉凶');
    if (grade === '') grade = null;
    const m = p.matters === undefined ? [] : p.matters;
    if (!Array.isArray(m) || m.length > MATTERS_MAX) throw new Error('事項判語最多 ' + MATTERS_MAX + ' 則');
    const matters = m.map(x => {
      const s = paperText(x, MATTER_LEN, '事項判語');
      if (!s) throw new Error('事項判語每則要有字');
      return s;
    });
    return grade === null && !matters.length ? null : { grade, matters };
  }
  // 辨識稿：鍵剛好三個；recognizedAt 與 castAt 同一套 ISO 檢查；ocr 過 GG.photo.checkOcr；matchKind 五選一。深拷貝後存。
  // ocr 兩種形狀都收：3d 起存 12 鍵（含 grade、matters、palace、slipTitle，checkOcr schema 2）；3c 舊紀錄為原 8 鍵。
  // 帶了任何一個 12 鍵才有的鍵就照 12 鍵驗（不可只帶一部分）。
  const MATCH_KINDS = ['consistent', 'conflict', 'poemMatch', 'other', 'unreadable'];
  const PHOTO_KEYS = ['recognizedAt', 'ocr', 'matchKind'];
  const OCR_V2_ONLY = ['grade', 'matters', 'palace', 'slipTitle'];
  function photoOf(p) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) throw new Error('辨識紀錄格式不對');
    const keys = Object.keys(p);
    if (keys.length !== PHOTO_KEYS.length || !PHOTO_KEYS.every(k => keys.indexOf(k) >= 0)) throw new Error('辨識紀錄格式不對');
    if (!isIsoTime(p.recognizedAt)) throw new Error('辨識時間必須是可解析的 ISO 時間字串');
    const v2 = !!p.ocr && typeof p.ocr === 'object' && OCR_V2_ONLY.some(k => Object.prototype.hasOwnProperty.call(p.ocr, k));
    const err = v2 ? GG.photo.checkOcr(p.ocr, 2) : GG.photo.checkOcr(p.ocr);
    if (err !== null) throw new Error(err);
    if (MATCH_KINDS.indexOf(p.matchKind) < 0) throw new Error('比對結果只能是 ' + MATCH_KINDS.join('、'));
    return { recognizedAt: p.recognizedAt, ocr: JSON.parse(JSON.stringify(p.ocr)), matchKind: p.matchKind };
  }
  function templeSlip(q) {
    let slip;
    if (q.tradition === null) {
      if (q.matches != null) throw new Error('其他籤系沒有可比對的版本');
      slip = { tradition: null, version: null, slipId: null, textSource: 'user', textSnapshot: null, userText: userTextOf(q.userText) };
    } else {
      const t = traditionOf(q.tradition);
      const slipId = slipNumber(q.slipId, t);
      if (q.matches === true) {
        slip = { tradition: t.id, version: t.versionId, slipId, textSource: 'canonical', textSnapshot: canonicalSnapshot(t, slipId) };
      } else if (q.matches === false) {
        slip = { tradition: t.id, version: t.versionId, slipId, textSource: 'user', textSnapshot: null, userText: userTextOf(q.userText) };
      } else {
        throw new Error('請說明廟裡的籤詩與本工具的版本是否一致');
      }
    }
    const temple = typeof q.temple === 'string' ? q.temple.trim() : '';
    if (temple) slip.temple = temple;
    if (q.photo != null) slip.photo = photoOf(q.photo);
    if (q.paper != null) {
      const paper = paperOf(q.paper);
      if (paper) slip.paper = paper;
    }
    return slip;
  }
  function createQian(input) {
    const question = String(input.question || '').trim();
    if (!question) throw new Error('請先寫下要問的事');
    checkTime(input.castAt, input.timezone);
    const q = input.qian;
    if (!q || typeof q !== 'object') throw new Error('缺少求籤內容');
    let castMethod, slip;
    if (q.mode === 'online') {
      if (q.photo != null) throw new Error('線上求籤沒有拍照辨識');
      if (q.paper != null) throw new Error('線上求籤沒有籤紙');
      castMethod = 'crypto'; slip = onlineSlip(q);
    }
    else if (q.mode === 'temple') { castMethod = 'manual'; slip = templeSlip(q); }
    else throw new Error('求籤方式只能是 online 或 temple');
    if (input.castMethod !== undefined && input.castMethod !== castMethod) {
      throw new Error((q.mode === 'online' ? '線上求籤' : '實體籤') + '的 castMethod 固定為 ' + castMethod);
    }
    const r = {
      id: input.id || newId(),
      schema: 1,
      method: 'qian',
      question,
      askedAt: input.askedAt,
      castAt: input.castAt,
      timezone: input.timezone,
      timePrecision: precisionOf(input.timePrecision),
      castMethod,
      slip,
      riskFlags: GG.risk.flags(question),
      watch: {},
      followups: [],
      createdAt: input.now || new Date().toISOString()
    };
    if (input.sessionId) r.sessionId = input.sessionId;
    return r;
  }
  function anchor(r) {
    // 沒有主讀時（例如三爻變不標主從）取第一讀。
    const p = r.ruleTrace.readings.find(x => x.primary) || r.ruleTrace.readings[0];
    const t = GG.hex.text(p.hex, p.kind, p.position);
    const P = GG.hex.byNumber(r.primaryHex);
    const C = r.changedHex ? GG.hex.byNumber(r.changedHex) : null;
    return {
      title: C ? P.fullName + ' 之 ' + C.fullName : P.fullName + '（六爻不變）',
      label: GG.hex.byNumber(p.hex).name + '・' + t.label,
      original: t.original,
      literal: t.literal
    };
  }
  // najiaSnapshot 也供畫面的「補排盤」使用（舊紀錄沒有 najia 時），算法與起卦當下同一份。
  // GRADE_MAX、MATTERS_MAX、MATTER_LEN、PAPER_CTRL 給畫面（實體籤表單）用，與 paperOf 同一份。
  GG.reading = { create, createMeihua, createJiaobei, createQian, checkTime, anchor, najiaSnapshot,
    GRADE_MAX, MATTERS_MAX, MATTER_LEN, PAPER_CTRL: CTRL };
})();
