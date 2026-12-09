// AI 解讀：依 2.2 契約組請求、呼叫 Worker。純邏輯，不碰 DOM；只在使用者按下按鈕時由 app.js 呼叫。
(() => {
  const GG = window.GG = window.GG || {};
  const LIMIT = { question: 300, ruleText: 200, original: 200, literal: 400, flags: 20, flag: 10 };
  const TIMEOUT_MS = 60000;
  const STATUS = ['verified', 'disputed', 'pending'];
  const MSG = {
    400: '資料格式不符',
    403: '來源不被允許',
    429: '今天的解讀次數已用完',
    other: '服務暫時無法回應',
    network: '連不上解讀服務',
    timeout: '等候逾時，服務暫時無法回應',
    empty: '服務沒有回傳解讀內容'
  };
  // send 在連線失敗時加上的標記（Symbol：不進 JSON、不改變既有回傳內容），呼叫端靠它判斷，不比對文案。
  const NETWORK = Symbol('network');

  // 依 UTF-16 長度截斷（與 Worker 的 .length 一致），超過時以「…」收尾，不切斷代理對。
  function clip(s, max) {
    s = String(s == null ? '' : s);
    if (s.length <= max) return s;
    let t = s.slice(0, max - 1);
    const c = t.charCodeAt(t.length - 1);
    if (c >= 0xd800 && c <= 0xdbff) t = t.slice(0, -1);
    return t + '…';
  }
  // 納甲排盤事實（設計文件 2a 第 6 節）：只從紀錄存下的快照照抄契約欄位，不重算、不判讀。
  // 有 najia 用 najia，否則用事後補排的 najiaBackfill.najia；四柱任一缺漏就整段不送。
  function najiaFacts(r) {
    const src = r.najia || (r.najiaBackfill && r.najiaBackfill.najia);
    if (!src || !src.pillars || !src.palace || !Array.isArray(src.lines) || src.lines.length !== 6) return null;
    const P = src.pillars;
    const pillars = { year: P.year, month: P.month, day: P.day, hour: P.hour };
    if (Object.keys(pillars).some(k => typeof pillars[k] !== 'string')) return null;
    const out = {
      pillars,
      monthBranch: P.monthBranch, dayStem: P.dayStem, dayBranch: P.dayBranch,
      voidBranches: (src.voidBranches || []).slice(0, 2),
      ziRule: P.ziRule || r.ziRule,
      timezone: P.timeZone || r.timezone,
      palace: { name: src.palace.name, element: src.palace.element, generation: src.palace.generation },
      lines: src.lines.map(x => {
        const o = { position: x.position, spirit: x.spirit, relative: x.relative, stem: x.stem, branch: x.branch,
          element: x.element, shi: !!x.shi, ying: !!x.ying, moving: !!x.moving };
        if (x.moving && x.changed) {
          o.changed = { stem: x.changed.stem, branch: x.changed.branch, element: x.changed.element, relative: x.changed.relative };
        }
        return o;
      })
    };
    if (Array.isArray(src.hidden) && src.hidden.length) {
      out.hidden = src.hidden.slice(0, 6).map(h => ({ position: h.position, relative: h.relative, stem: h.stem,
        branch: h.branch, element: h.element, flyingRelative: h.flyingRelative }));
    }
    return out;
  }
  const hexRef = n => { const h = GG.hex.byNumber(n); return { number: h.number, name: h.name, fullName: h.fullName }; };

  // 一則經文讀法：六爻與梅花共用，欄位與送給 Worker 的 readings 項目相同。
  function readingFact(hex, kind, position, role, isPrimary) {
    const t = GG.hex.text(hex, kind, position);
    const h = GG.hex.byNumber(hex);
    const st = h.provenance && h.provenance.original && h.provenance.original.status;
    return {
      hexName: h.name,
      label: t.label,
      role: role === '貞' || role === '悔' ? role : null,
      primary: !!isPrimary,
      original: clip(t.original, LIMIT.original),
      literal: clip(t.literal, LIMIT.literal),
      textStatus: STATUS.indexOf(st) >= 0 ? st : 'pending'
    };
  }

  // 六爻的 AI 事實（cast、readings、選配 najia）：buildRequest 與 GG.methods.aiFacts 共用。
  function liuyaoFacts(r) {
    const trace = r.ruleTrace;
    const meta = GG.rules.ZHUXI_V1_META.find(m => m.id === trace.ruleId);
    const moving = (r.movingLines || []).slice();
    let seen = false;
    const readings = trace.readings.slice(0, 2).map(x => {
      const primary = !!x.primary && !seen;
      if (primary) seen = true;
      return readingFact(x.hex, x.kind, x.position, x.role, primary);
    });
    const out = {
      cast: {
        primary: hexRef(r.primaryHex),
        changed: moving.length && r.changedHex ? hexRef(r.changedHex) : null,
        movingLines: moving,
        ruleId: trace.ruleId,
        ruleText: clip(meta ? meta.text : '', LIMIT.ruleText)
      },
      readings
    };
    // 排盤事實只在 CONFIG.aiSendNajia 開啟時送。舊版 Worker 會忽略不認得的頂層欄位（照常 200、只是沒有 <chart>），
    // 所以要先部署 Worker，開旗標才有效果；Worker 只在 najia 內部嚴格拒收不認得的欄位，
    // 因此日後 najia 新增欄位，一律先上 Worker 再上前端。
    if (GG.CONFIG && GG.CONFIG.aiSendNajia === true) {
      const nj = najiaFacts(r);
      if (nj) out.najia = nj;
    }
    return out;
  }

  // 「你和這件事」的事實（設計文件 2b §8）：只照抄 GG.yongshen.stateOf 的結果，不重算、不判讀；恰好七個鍵。
  // 沒載入、沒選、規則集不是現行版本（舊快照）、欄位型別不對或 stateOf 丟錯，一律回 null（不送）。
  // Worker 會依排盤自己重算比對，所以只在單卦請求、而且有 najia 時才附上（見 buildRequest）。
  function yongshenFacts(r) {
    try {
      if (!r || !GG.yongshen || !GG.YONGSHEN) return null;
      const res = GG.yongshen.stateOf(r).res;
      if (!res || typeof res !== 'object') return null;
      if (res.ruleSetVersion !== GG.YONGSHEN.version) return null;
      if (typeof res.ruleId !== 'string' || typeof res.found !== 'string') return null;
      if (res.pickedBy != null && typeof res.pickedBy !== 'string') return null;
      if (!Array.isArray(res.picked) || !res.picked.every(v => Number.isInteger(v))) return null;
      if (!Array.isArray(res.relations)
        || !res.relations.every(x => !!x && typeof x === 'object' && Number.isInteger(x.position) && typeof x.type === 'string')) return null;
      return {
        ruleSetVersion: res.ruleSetVersion,
        ruleId: res.ruleId,
        added: !r.yongshen && !!r.yongshenBackfill,
        found: res.found,
        pickedBy: res.pickedBy == null ? null : res.pickedBy,
        picked: res.picked.slice(),
        relations: res.relations.map(x => ({ position: x.position, type: x.type }))
      };
    } catch (e) {
      return null;
    }
  }

  function buildRequest(r) {
    const question = clip(String(r.question || '').trim(), LIMIT.question);
    const f = liuyaoFacts(r);
    const req = {
      question,
      cast: f.cast,
      readings: f.readings,
      // 依問題重算，不只信存檔裡的 riskFlags（舊紀錄字表較短）。
      riskFlags: GG.risk.flags(r.question).slice(0, LIMIT.flags).map(x => clip(x, LIMIT.flag))
    };
    if (f.najia) req.najia = f.najia;
    // 「你和這件事」只放在單卦請求，不放進 liuyaoFacts（合參與方法註冊表共用它，Worker 的合參不收這個鍵）。
    // 要有 najia 才送（Worker 依排盤重算比對）；CONFIG.aiSendYongshen 為 true 才送。
    if (GG.CONFIG && GG.CONFIG.aiSendYongshen === true && req.najia) {
      const ys = yongshenFacts(r);
      if (ys) req.yongshen = ys;
    }
    return req;
  }

  // → Promise<{ok:true, text, model, yongshen?, yongshenDropped?, chartDropped?} | {ok:false, error, status?, yongshenDropped?, chartDropped?}>；不丟錯。
  // yongshen: true 表示 Worker 回應說這則解讀有參考「你和這件事」標出的爻（回應的 yongshen === true、而且最後一次送出的請求確實帶了 yongshen 才帶）。
  // 被 Worker 以 400 擋下時分兩段重送，每段最多一次（以最後一次的結果為準）：
  //   1. 請求帶 yongshen：拿掉 yongshen 重送；之後的結果一律帶 yongshenDropped: true。
  //   2. 仍是 400 且請求帶 najia：拿掉 najia 重送，結果帶 chartDropped: true，畫面據此說明 AI 這次沒有讀到排盤。
  // 沒帶 yongshen 的請求只會走第 2 段，行為與回傳值和 2b-2 之前相同。
  async function interpret(r, fetchImpl, opts) {
    const f = fetchImpl || (typeof fetch === 'function' ? fetch.bind(window) : null);
    const o = Object.assign({ timeoutMs: TIMEOUT_MS, endpoint: GG.CONFIG.aiEndpoint }, opts);
    let req, body;
    try { req = buildRequest(r); body = JSON.stringify(req); }
    catch (e) { return { ok: false, error: MSG[400] }; }
    if (!f) return { ok: false, error: MSG.network };
    const marks = {};
    let res = await send(f, o, body);
    if (!res.ok && res.status === 400 && req.yongshen) {
      delete req.yongshen;
      marks.yongshenDropped = true;
      res = await send(f, o, JSON.stringify(req));
    }
    if (!res.ok && res.status === 400 && req.najia) {
      delete req.najia;
      marks.chartDropped = true;
      res = await send(f, o, JSON.stringify(req));
    }
    // 最後一次送出的請求沒帶 yongshen（一開始就沒帶，或被拿掉重送）時，不採信回應的 yongshen 記號
    if (res.yongshen && !req.yongshen) delete res.yongshen;
    return Object.assign(res, marks);
  }

  // ── 3a 新模式（Worker 契約見 guanguan/tests/ai.tests.js 的標準驗證版）──
  // suggest   請求 { mode:'suggest', question, methods:[{ id, name, goodFor:[string] }] }
  //           回應 { items:[{ id, reason }], model }
  // synthesis 請求 { mode:'synthesis', question, riskFlags:[string], methods:[{ id, castAt, facts }] }
  //           回應 { reading, model }（與單卦解讀相同）
  // qian      請求 { mode:'qian', question, facts, riskFlags:[string] }（3b，單支籤解讀；facts 即 GG.methods.aiFacts）
  //           回應 { reading, model }
  // 都由 CONFIG 旗標控制，Worker 部署前預設不送；單卦 interpret 請求不帶 mode。
  const REASON_MAX = 120;
  const NEW_MODE_MSG = { disabled: '這項 AI 功能尚未開放', question: '請先寫下要問的事', notDone: '這一席還沒占完，占完才能合參', mismatch: '紀錄與本席的計畫不符',
    notQian: '這筆紀錄不是求籤紀錄', notMeihua: '這筆紀錄不是梅花易數紀錄',
    meihuaIncomplete: '這筆梅花易數紀錄的資料不完整，無法送出。',
    qianIncomplete: '這筆籤紀錄的資料不完整，無法送出。' };

  // 可送 AI 的方法 id（依註冊表順序、只取 live）。Worker 支援擲筊與籤之前（CONFIG.aiNewMethods 不為 true），只送六爻與梅花易數。
  const AI_BASE_METHODS = ['liuyao', 'meihua'];
  function aiMethodIds() {
    const all = GG.CONFIG && GG.CONFIG.aiNewMethods === true;
    return GG.METHODS.filter(m => m.status === 'live' && (all || AI_BASE_METHODS.indexOf(m.id) >= 0)).map(m => m.id);
  }

  function buildSuggestRequest(question) {
    const ids = aiMethodIds();
    return {
      mode: 'suggest',
      question: clip(String(question || '').trim(), LIMIT.question),
      methods: GG.METHODS.filter(m => ids.indexOf(m.id) >= 0).map(m => ({
        id: m.id, name: m.name, goodFor: m.goodFor.slice(0, 3).map(s => clip(s, 200))
      }))
    };
  }

  // 席與紀錄依計畫順序一一對應；方法不符或席未完成就丟錯，由 synthesize 轉成 ok:false。
  // 失敗時丟出帶 code 的錯誤：'notDone'（席未占完）、'mismatch'（紀錄與計畫不符）。
  const planError = code => Object.assign(new Error(NEW_MODE_MSG[code]), { code });
  function buildSynthesisRequest(session, records) {
    const q = String(session && session.question || '').trim();
    const recs = Array.isArray(records) ? records : [];
    if (!session || session.status !== 'complete') throw planError('notDone');
    if (!q || recs.length < 1 || recs.length !== session.plannedMethods.length) throw planError('mismatch');
    return {
      mode: 'synthesis',
      question: clip(q, LIMIT.question),
      riskFlags: GG.risk.flags(q).slice(0, LIMIT.flags).map(x => clip(x, LIMIT.flag)),
      methods: recs.map((r, i) => {
        const id = GG.methods.methodOf(r);
        if (id !== session.plannedMethods[i].id) throw planError('mismatch');
        return { id, castAt: r.castAt, facts: GG.methods.aiFacts(r) };
      })
    };
  }

  function resolveFetch(fetchImpl) { return fetchImpl || (typeof fetch === 'function' ? fetch.bind(window) : null); }

  // → Promise<{ok:true, items:[{id, reason}], model} | {ok:false, error}>；不丟錯。清單外 id、重複 id 丟棄。
  async function suggest(question, fetchImpl, opts) {
    if (!GG.CONFIG || GG.CONFIG.aiSuggest !== true) return { ok: false, error: NEW_MODE_MSG.disabled };
    const req = buildSuggestRequest(question);
    if (!req.question) return { ok: false, error: NEW_MODE_MSG.question };
    const f = resolveFetch(fetchImpl);
    if (!f) return { ok: false, error: MSG.network };
    const o = Object.assign({ timeoutMs: TIMEOUT_MS, endpoint: GG.CONFIG.aiEndpoint }, opts);
    const known = aiMethodIds();
    return send(f, o, JSON.stringify(req), data => {
      const seen = [];
      const items = (data && Array.isArray(data.items) ? data.items : []).filter(x => {
        if (!x || typeof x.id !== 'string' || typeof x.reason !== 'string' || !x.reason.trim()) return false;
        if (known.indexOf(x.id) < 0 || seen.indexOf(x.id) >= 0) return false;
        seen.push(x.id);
        return true;
      }).map(x => ({ id: x.id, reason: clip(x.reason.trim(), REASON_MAX) }));
      return items.length ? { ok: true, items, model: data && typeof data.model === 'string' ? data.model : '' } : null;
    });
  }

  // 合參贈圖（設計文件 2026-12-09-guanguan-sansan-art-design.md §6.3、§6.4）：回應的 art 前端再驗一次。
  // 合格：是物件、id 是字串且在 GG.ART.items 裡、why 是字串且去頭尾空白後 8–60 個字（以 Array.from 計）、
  // 不含換行與 < > 【 】、控制字元與格式字元、網址、ART_WHY_BAN 字詞。合格回 { id, why }（why 已去頭尾空白），否則回 null。
  // 這套條件與 Worker（ven-i/worker.js）的 ggArtWhyOk 同一套（同樣的正則與字詞表），兩邊要一起改。
  // why 是 AI 寫的字，畫面只能當純文字輸出。
  const ART_WHY = { min: 8, max: 60 };
  const ART_WHY_BRACKETS = /[\r\n<>【】]/;
  const ART_WHY_CONTROL = /[\p{Cc}\p{Cf}\u2028\u2029]/u;
  const ART_WHY_URL = /https?:|:\/\/|www\./i;
  // 贈圖是陪伴不是占斷，理由不談吉凶與神意；命中任何一個字詞就當沒有贈圖（寧可少送一幅）。
  const ART_WHY_BAN = ['吉', '凶', '神明', '天意', '保佑', '註定', '注定', '指示'];
  function cleanArt(x) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
    const items = GG.ART && Array.isArray(GG.ART.items) ? GG.ART.items : [];
    if (typeof x.id !== 'string' || !items.some(it => it && it.id === x.id)) return null;
    if (typeof x.why !== 'string') return null;
    const why = x.why.trim();
    const n = Array.from(why).length;
    if (n < ART_WHY.min || n > ART_WHY.max || ART_WHY_BRACKETS.test(why) || ART_WHY_CONTROL.test(why)
      || ART_WHY_URL.test(why) || ART_WHY_BAN.some(w => why.includes(w))) return null;
    return { id: x.id, why };
  }
  const artOn = () => !!GG.CONFIG && GG.CONFIG.aiSynthesisArt === true;

  // → Promise<{ok:true, text, model, art?} | {ok:false, error}>；只在席 complete、紀錄與計畫相符時送出。
  // 席中有 Worker 還不支援的方法（CONFIG.aiNewMethods 不為 true 時的擲筊、籤）就不送，回 QIAN_TEXT.synthesisPending。
  // CONFIG.aiSynthesisArt 為 true 時，送出的請求多帶 art:1（只加在送出的副本上，buildSynthesisRequest 的回傳不變，
  // 對談底稿 talkBaseSession 也就不會帶 art）；回應的 art 經 cleanArt 合格才放進回傳。
  async function synthesize(session, records, fetchImpl, opts) {
    if (!GG.CONFIG || GG.CONFIG.aiSynthesis !== true) return { ok: false, error: NEW_MODE_MSG.disabled };
    const art = artOn();
    const bodyOf = r => JSON.stringify(art ? Object.assign({}, r, { art: 1 }) : r);
    let req, body;
    try { req = buildSynthesisRequest(session, records); body = bodyOf(req); }
    catch (e) { return { ok: false, error: e && NEW_MODE_MSG[e.code] ? NEW_MODE_MSG[e.code] : MSG[400] }; }
    const allowed = aiMethodIds();
    if (req.methods.some(m => allowed.indexOf(m.id) < 0)) {
      return { ok: false, error: (GG.QIAN_TEXT && GG.QIAN_TEXT.synthesisPending) || NEW_MODE_MSG.disabled };
    }
    const f = resolveFetch(fetchImpl);
    if (!f) return { ok: false, error: MSG.network };
    const o = Object.assign({ timeoutMs: TIMEOUT_MS, endpoint: GG.CONFIG.aiEndpoint }, opts);
    const pick = data => {
      const out = readingOf(data);
      if (!out || !art) return out;
      const a = cleanArt(data.art);
      if (a) out.art = a;
      return out;
    };
    const first = await send(f, o, body, pick);
    // 與單卦 interpret 相同：帶了 najia 被 400 擋下，就拿掉所有六爻的 najia 重送一次，結果標 chartDropped。
    const liuyao = req.methods.filter(m => m.id === 'liuyao' && m.facts && m.facts.najia);
    if (first.ok || first.status !== 400 || !liuyao.length) return first;
    liuyao.forEach(m => { delete m.facts.najia; });
    return Object.assign(await send(f, o, bodyOf(req), pick), { chartDropped: true });
  }

  // 單支籤的 AI 解讀請求；不是籤紀錄就丟錯。facts 不含紀錄 id、時間、廟名等個資，riskFlags 依問題重算。
  function buildQianRequest(r) {
    if (!r || GG.methods.methodOf(r) !== 'qian') throw new Error(NEW_MODE_MSG.notQian);
    const q = String(r.question || '').trim();
    return {
      mode: 'qian',
      question: clip(q, LIMIT.question),
      facts: GG.methods.aiFacts(r),
      riskFlags: GG.risk.flags(q).slice(0, LIMIT.flags).map(x => clip(x, LIMIT.flag))
    };
  }

  // → Promise<{ok:true, text, model} | {ok:false, error}>；不丟錯。需 CONFIG.aiQian 與 aiNewMethods 都為 true（Worker 支援 qian 之後）。
  async function interpretQian(r, fetchImpl, opts) {
    if (!GG.CONFIG || GG.CONFIG.aiQian !== true || GG.CONFIG.aiNewMethods !== true) return { ok: false, error: NEW_MODE_MSG.disabled };
    if (!r || GG.methods.methodOf(r) !== 'qian') return { ok: false, error: NEW_MODE_MSG.notQian };
    let body;
    try {
      const req = buildQianRequest(r);
      if (!req.question) return { ok: false, error: NEW_MODE_MSG.question };
      body = JSON.stringify(req);
    } catch (e) { return { ok: false, error: NEW_MODE_MSG.qianIncomplete }; }
    const f = resolveFetch(fetchImpl);
    if (!f) return { ok: false, error: MSG.network };
    const o = Object.assign({ timeoutMs: TIMEOUT_MS, endpoint: GG.CONFIG.aiEndpoint }, opts);
    return send(f, o, body);
  }

  // 梅花易數單卦的 AI 解讀請求（mode:'meihua'，Worker 契約見 ai.tests.js 標準版 ggValidateMeihua）；不是梅花紀錄就丟錯。
  // facts 與合參的梅花事實相同（GG.methods.aiFacts），不含紀錄 id、時間等個資；riskFlags 依問題重算。
  function buildMeihuaRequest(r) {
    if (!r || GG.methods.methodOf(r) !== 'meihua') throw new Error(NEW_MODE_MSG.notMeihua);
    const q = String(r.question || '').trim();
    return {
      mode: 'meihua',
      question: clip(q, LIMIT.question),
      facts: GG.methods.aiFacts(r),
      riskFlags: GG.risk.flags(q).slice(0, LIMIT.flags).map(x => clip(x, LIMIT.flag))
    };
  }

  // → Promise<{ok:true, text, model} | {ok:false, error}>；不丟錯。需 CONFIG.aiMeihua 為 true（Worker 支援 meihua 之後）。
  async function interpretMeihua(r, fetchImpl, opts) {
    if (!GG.CONFIG || GG.CONFIG.aiMeihua !== true) return { ok: false, error: NEW_MODE_MSG.disabled };
    if (!r || GG.methods.methodOf(r) !== 'meihua') return { ok: false, error: NEW_MODE_MSG.notMeihua };
    let body;
    try {
      const req = buildMeihuaRequest(r);
      if (!req.question) return { ok: false, error: NEW_MODE_MSG.question };
      body = JSON.stringify(req);
    } catch (e) { return { ok: false, error: NEW_MODE_MSG.meihuaIncomplete }; }
    const f = resolveFetch(fetchImpl);
    if (!f) return { ok: false, error: MSG.network };
    const o = Object.assign({ timeoutMs: TIMEOUT_MS, endpoint: GG.CONFIG.aiEndpoint }, opts);
    return send(f, o, body);
  }

  // ── 3c 拍照辨籤（mode:'slipPhoto'；Worker 契約見 ai.tests.js 標準版 ggValidateSlipPhoto／ggValidateOcr）──
  // 請求 { mode:'slipPhoto', image:{ mediaType:'image/jpeg', data:<base64> }, ocrSchema:2 }；回應 { ocr, model }。
  // 3d 起帶 ocrSchema:2，Worker 回 12 鍵辨識稿（原 8 鍵＋grade、matters、palace、slipTitle），前端照 12 鍵驗。
  // prepared 是 GG.photo.prepare 的成功結果（已縮圖、重新編碼、無 EXIF）。只送照片，不送問題、紀錄或廟名。
  function buildSlipPhotoRequest(prepared) {
    return { mode: 'slipPhoto', image: { mediaType: 'image/jpeg', data: prepared.data }, ocrSchema: 2 };
  }

  // 送出前再驗一次 data（不只信 prepare 的結果）：base64 格式、解碼後 1 到 MAX_BYTES、FF D8 開頭、沒有 EXIF。
  // 回 PHOTO_TEXT.errors 的鍵（'decode'／'tooLarge'）或 null。
  function checkSlipPhotoData(data) {
    const P = GG.photo;
    if (data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return 'decode';
    // base64 每 4 字對應 3 bytes；先用長度擋掉超過上限的，免得解碼大字串。
    const pad = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0;
    const n = data.length / 4 * 3 - pad;
    if (n < 1) return 'decode';
    if (n > P.MAX_BYTES) return 'tooLarge';
    let bytes;
    try { bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0)); } catch (e) { return 'decode'; }
    if (bytes.length < 1) return 'decode';
    if (bytes.length > P.MAX_BYTES) return 'tooLarge';
    if (bytes[0] !== 0xFF || bytes[1] !== 0xD8 || P.hasExif(bytes)) return 'decode';
    return null;
  }

  // → Promise<{ok:true, ocr, model} | {ok:false, error, status?}>；不丟錯。需 CONFIG.aiSlipPhoto 為 true。
  // 400／502（照片無法辨識）、413（太大）、429（今日次數用完）、網路錯誤與回應 ocr 不合格用 PHOTO_TEXT 的說明；403、逾時等沿用 MSG。
  async function recognizeSlip(prepared, fetchImpl, opts) {
    if (!GG.CONFIG || GG.CONFIG.aiSlipPhoto !== true) return { ok: false, error: NEW_MODE_MSG.disabled };
    const E = GG.PHOTO_TEXT.errors;
    if (!prepared || prepared.ok !== true || typeof prepared.data !== 'string' || !prepared.data) return { ok: false, error: E.decode };
    const bad = checkSlipPhotoData(prepared.data);
    if (bad) return { ok: false, error: E[bad] };
    const body = JSON.stringify(buildSlipPhotoRequest(prepared));
    const f = resolveFetch(fetchImpl);
    if (!f) return { ok: false, error: E.network };
    const o = Object.assign({ timeoutMs: TIMEOUT_MS, endpoint: GG.CONFIG.aiEndpoint }, opts);
    const res = await send(f, o, body, data => {
      const ocr = data && typeof data === 'object' ? data.ocr : undefined;
      if (GG.photo.checkOcr(ocr, 2) !== null) return { ok: false, status: 200, error: E.invalid };
      return { ok: true, ocr, model: typeof data.model === 'string' ? data.model : '' };
    });
    if (res.ok) return res;
    if (res.status === 400 || res.status === 502) return { ok: false, status: res.status, error: E.rejected };
    if (res.status === 413) return { ok: false, status: 413, error: E.tooLarge };
    if (res.status === 429) return { ok: false, status: 429, error: E.quota };
    if (res[NETWORK]) return { ok: false, error: E.network };
    return res;
  }

  // ── 解盤後對談（試玩版，mode:'talk'；Worker 契約見實作計畫 A1）──
  // 請求 { mode:'talk', base, turns:[{role, text}], reading? }；回應 { reply, model, promptVersion }。
  // base 是這筆紀錄「原本會送出的 AI 請求」（talkBase）；reading 只在使用者勾選帶入 AI 解讀文字時才有。
  const TALK_CLIP = { user: 1000, assistant: 6000, reading: 8000 };
  const TALK_MAX_SENT = 15; // 送出的 turns 最多 15 則（含回覆一段最多 16 則）

  // 開關：CONFIG.aiTalk 為 true；或 CONFIG.aiTalkTrial 為 true 且這台裝置 localStorage 的 aiTalkTrialKey 為 '1'。
  // aiTalkTrial 不是 true 時本機開關不生效（2026-12-09 先撤下阿析）。storage 可注入（測試用）；讀不到就當沒開。
  function talkEnabled(storage) {
    if (!GG.CONFIG) return false;
    if (GG.CONFIG.aiTalk === true) return true;
    if (GG.CONFIG.aiTalkTrial !== true) return false;
    try {
      const s = storage || window.localStorage;
      return !!s && s.getItem(GG.CONFIG.aiTalkTrialKey) === '1';
    } catch (e) { return false; }
  }
  // 網址查詢字串：?trial=off 一律移除本機開關（隨時能清掉）；?trial=talk 只有 CONFIG.aiTalkTrial 為 true 時才寫入，否則不動；
  // 其他值不動。localStorage 不能用時安靜略過。
  function applyTrialParam(search, storage) {
    try {
      const v = new URLSearchParams(search || '').get('trial');
      if (v !== 'talk' && v !== 'off') return;
      if (v === 'talk' && GG.CONFIG.aiTalkTrial !== true) return;
      const s = storage || window.localStorage;
      if (v === 'talk') s.setItem(GG.CONFIG.aiTalkTrialKey, '1');
      else s.removeItem(GG.CONFIG.aiTalkTrialKey);
    } catch (e) { /* 無法使用 localStorage：不處理 */ }
  }
  // 這筆紀錄原本會送的 AI 請求：六爻 buildRequest（沒有 mode）、梅花 buildMeihuaRequest、籤 buildQianRequest。
  // 擲筊、其他方法、該方法的 AI 旗標沒開、問題是空的、或組不出來（丟例外），一律回 null。
  function talkBase(r) {
    try {
      if (!r || !GG.CONFIG || !GG.methods) return null;
      const m = GG.methods.methodOf(r);
      let req = null;
      if (m === 'liuyao') req = buildRequest(r);
      else if (m === 'meihua') req = GG.CONFIG.aiMeihua === true ? buildMeihuaRequest(r) : null;
      else if (m === 'qian') req = GG.CONFIG.aiQian === true && GG.CONFIG.aiNewMethods === true ? buildQianRequest(r) : null;
      return req && req.question ? req : null;
    } catch (e) {
      return null;
    }
  }
  // 一席（多法合參）原本會送的 AI 請求：就是合參請求 buildSynthesisRequest 的回傳物件，原樣當 base。
  // aiSynthesis 沒開、席未完成、紀錄缺漏或與計畫不符（buildSynthesisRequest 丟錯）、席中有 aiMethodIds() 不支援的方法，一律回 null。
  function talkBaseSession(session, records) {
    try {
      if (!GG.CONFIG || GG.CONFIG.aiSynthesis !== true) return null;
      if (!session || session.status !== 'complete' || !Array.isArray(records) || !records.every(Boolean)) return null;
      const req = buildSynthesisRequest(session, records);
      const allowed = aiMethodIds();
      if (!req.question || req.methods.some(m => allowed.indexOf(m.id) < 0)) return null;
      return req;
    } catch (e) {
      return null;
    }
  }
  // turns 依角色截斷；readingText 為空或沒給時不帶 reading 鍵。base 是 null 就丟錯。
  function talkRequestOf(base, turns, readingText) {
    if (!base) throw new Error(NEW_MODE_MSG.disabled);
    const req = {
      mode: 'talk',
      base,
      turns: (Array.isArray(turns) ? turns : []).map(t => ({
        role: t.role,
        text: clip(t.text, t.role === 'assistant' ? TALK_CLIP.assistant : TALK_CLIP.user)
      }))
    };
    const rt = readingText == null ? '' : String(readingText);
    if (rt.trim()) req.reading = clip(rt, TALK_CLIP.reading);
    return req;
  }
  // 單筆紀錄的對談請求（base＝talkBase(r)）。組不出來就丟錯。
  function buildTalkRequest(r, turns, readingText) { return talkRequestOf(talkBase(r), turns, readingText); }
  // 一席的對談請求（base＝talkBaseSession(session, records)）。組不出來就丟錯。
  function buildTalkSessionRequest(session, records, turns, readingText) {
    return talkRequestOf(talkBaseSession(session, records), turns, readingText);
  }
  // turns 是否送得出去：1–15 則、從 user 開始嚴格交替、最後一則是 user、文字非空。
  function talkTurnsOk(turns) {
    if (!Array.isArray(turns) || turns.length < 1 || turns.length > TALK_MAX_SENT || turns.length % 2 !== 1) return false;
    return turns.every((t, i) => !!t && t.role === (i % 2 ? 'assistant' : 'user') && typeof t.text === 'string' && !!t.text.trim());
  }
  // → Promise<{ok:true, reply, model, promptVersion} | {ok:false, error}>；不丟錯。開關沒開、base 是 null、turns 不合格都不送。
  // 429 用對談自己的訊息（TALK_TEXT.errors.quota），其他狀態沿用 MSG；回應缺 reply 或不是字串視為失敗。
  function talk(r, turns, readingText, fetchImpl, opts) {
    return talkWith(() => buildTalkRequest(r, turns, readingText), turns, fetchImpl, opts);
  }
  // 同 talk，對象是一席（多法合參總結頁）：base 是合參請求本身。
  function talkSession(session, records, turns, readingText, fetchImpl, opts) {
    return talkWith(() => buildTalkSessionRequest(session, records, turns, readingText), turns, fetchImpl, opts);
  }
  // 共用：build() 組出整個 talk 請求（組不出來丟錯）。
  async function talkWith(build, turns, fetchImpl, opts) {
    const o0 = opts || {};
    if (!talkEnabled(o0.storage)) return { ok: false, error: NEW_MODE_MSG.disabled };
    const E = (GG.TALK_TEXT && GG.TALK_TEXT.errors) || {};
    if (!talkTurnsOk(turns)) return { ok: false, error: MSG[400] };
    let body;
    try { body = JSON.stringify(build()); }
    catch (e) { return { ok: false, error: NEW_MODE_MSG.disabled }; }
    const f = resolveFetch(fetchImpl);
    if (!f) return { ok: false, error: MSG.network };
    const o = Object.assign({ timeoutMs: TIMEOUT_MS, endpoint: GG.CONFIG.aiEndpoint }, o0);
    const res = await send(f, o, body, data => {
      const reply = data && typeof data.reply === 'string' ? data.reply.trim() : '';
      if (!reply) return { ok: false, status: 200, error: E.empty || MSG.empty };
      return { ok: true, reply, model: typeof data.model === 'string' ? data.model : '',
        promptVersion: typeof data.promptVersion === 'string' ? data.promptVersion : '' };
    });
    if (res.ok) return res;
    if (res.status === 429) return { ok: false, error: E.quota || MSG[429] };
    return { ok: false, error: res.error };
  }

  // 解讀類回應 {reading, model} 轉成成功結果 {ok, text, model}；沒有正文回 null。
  // 回應的 yongshen === true 時，成功結果多帶 yongshen: true；其他值一律不帶這個鍵。
  function readingOf(data) {
    const text = data && typeof data.reading === 'string' ? data.reading.trim() : '';
    if (!text) return null;
    const out = { ok: true, text, model: data && typeof data.model === 'string' ? data.model : '' };
    if (data.yongshen === true) out.yongshen = true;
    return out;
  }
  // pick(data)：把 200 的回應轉成成功結果，回 null 表示內容不可用；省略時為 readingOf（單卦解讀的 {reading, model}）。
  async function send(f, o, body, pick) {
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    let timedOut = false, timer;
    const timeout = new Promise(res => {
      timer = setTimeout(() => { timedOut = true; if (ctrl) ctrl.abort(); res(null); }, o.timeoutMs);
    });
    try {
      const res = await Promise.race([
        f(o.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal: ctrl ? ctrl.signal : undefined }),
        timeout
      ]);
      if (timedOut || !res) return { ok: false, error: MSG.timeout };
      if (res.status !== 200) return { ok: false, status: res.status, error: MSG[res.status] || MSG.other };
      let data = null;
      try { data = await res.json(); } catch (e) { data = null; }
      if (timedOut) return { ok: false, error: MSG.timeout };
      const picked = (pick || readingOf)(data);
      return picked || { ok: false, status: 200, error: MSG.empty };
    } catch (e) {
      return timedOut ? { ok: false, error: MSG.timeout } : { ok: false, error: MSG.network, [NETWORK]: true };
    } finally {
      clearTimeout(timer);
    }
  }
  GG.ai = { buildRequest, interpret, clip, LIMIT, MSG, liuyaoFacts, readingFact, yongshenFacts,
    aiMethodIds, buildSuggestRequest, buildSynthesisRequest, suggest, synthesize, cleanArt, buildQianRequest, interpretQian, buildMeihuaRequest, interpretMeihua,
    buildSlipPhotoRequest, recognizeSlip, talkEnabled, applyTrialParam, talkBase, buildTalkRequest, talk,
    talkBaseSession, buildTalkSessionRequest, talkSession };
})();
