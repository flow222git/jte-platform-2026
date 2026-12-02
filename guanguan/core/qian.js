// 求籤：籤系清單、查籤、詩文快照、抽籤號與求籤流程物件。純函式，無 DOM。
// 多籤系（3d）：籤系由資料檔 GG.QIAN.traditions 提供（qian-60jiazi.js、qian-guandi100.js），本檔不寫死首數。
// 流程：抽籤號 → 擲筊確認；不是聖筊就重抽，聖筊才揭曉。看到詩之前的重抽照實記錄（只增不減），揭曉後不可重來。
// 流程物件不提供任何取得詩句的方法；揭曉後由呼叫端以 revealed 的籤號查 GG.qian.find。
(() => {
  const GG = window.GG = window.GG || {};
  // 預設籤系（六十甲子籤）。TRADITION／VERSION／COUNT 只為相容 3c 的畫面、拍照比對與一問一席
  // （app.js、core/photo.js、core/session-store.js 仍直接讀）；新程式一律用 traditions() 依籤系取。
  const TRADITION = '60jiazi', VERSION = 'std-60', COUNT = 60;
  // 使用者自貼原文送 AI 的上限：最多 8 句、每句 40 字（畫面說明見 GG.QIAN_TEXT.userTextAiNote）。
  const LINES_MAX = 8, LINE_LEN = 40;
  // 快照欄位依籤系（存進紀錄的 textSnapshot）。沒列的籤系用六十甲子籤的欄位。
  const SNAPSHOT_FIELDS = {
    '60jiazi': ['ganzhi', 'lines', 'wuxingNote', 'allusions', 'status', 'checkedAgainst'],
    guandi100: ['palace', 'title', 'lines', 'grades', 'allusions', 'status', 'checkedAgainst']
  };
  function defaultRandom(n) {
    const a = new Uint8Array(n);
    crypto.getRandomValues(a);
    return a;
  }
  const traditionData = id => (GG.QIAN && GG.QIAN.traditions.find(x => x.id === id)) || null;
  // 籤系清單 [{ id, versionId, name, count }]，順序照資料檔載入順序（60jiazi、guandi100）。
  // 每個籤系目前只有一個版本，取第一個；count＝該版本的首數。
  // 清單在本檔載入時就從資料檔整理好並留著（資料檔須在本檔之前載入，index.html 與測試頁皆然）：
  // 抽籤號只用這份清單的首數，揭曉前不再讀 GG.QIAN（3b 起的約定：看到詩之前不碰籤詩資料）。
  // 本檔載入時還沒有資料檔（store 測試頁）就留空，第一次用到時再整理。
  let META = null;
  function meta() {
    if (META) return META;
    const ts = GG.QIAN && GG.QIAN.traditions;
    if (!Array.isArray(ts) || !ts.length) return [];
    META = ts.map(t => {
      const v = t.versions[0];
      return Object.freeze({ id: t.id, versionId: v.id, name: t.name, count: v.slips.length });
    });
    return META;
  }
  meta();
  const traditions = () => meta().map(t => Object.assign({}, t));
  // 依籤系 id 取清單裡的一項；不認得就丟錯（抽籤與建紀錄用）。
  function traditionOf(id) {
    const t = meta().find(x => x.id === id);
    if (!t) throw new Error('不認得的籤系：' + String(id));
    return t;
  }
  function find(traditionId, versionId, slipId) {
    const t = traditionData(traditionId);
    if (!t) return null;
    const v = t.versions.find(x => x.id === versionId);
    if (!v) return null;
    return v.slips.find(s => s.id === slipId) || null;
  }
  // 存進紀錄的原文快照（深拷貝），日後資料檔更正不影響舊紀錄。異文 variants 不進快照；
  // checkedAgainst（當時核對過的來源）一併存下，摘要的來源以快照為準。
  // 欄位依籤系：六十甲子籤 ganzhi、lines、wuxingNote、allusions、status、checkedAgainst；
  // 關帝一百籤 palace、title、lines、grades（各來源等第）、allusions、status、checkedAgainst。
  // 用法 snapshot(traditionId, versionId, slipId)，查不到回 null；
  // 舊用法 snapshot(slip)（傳資料檔的一首）保留相容，取六十甲子籤的欄位。
  function pick(slip, fields) {
    const o = {};
    fields.forEach(k => { o[k] = slip[k]; });
    return JSON.parse(JSON.stringify(o));
  }
  function snapshot(traditionId, versionId, slipId) {
    if (traditionId && typeof traditionId === 'object') return pick(traditionId, SNAPSHOT_FIELDS[TRADITION]);
    const s = find(traditionId, versionId, slipId);
    if (!s) return null;
    return pick(s, SNAPSHOT_FIELDS[traditionId] || SNAPSHOT_FIELDS[TRADITION]);
  }
  // 使用者自貼原文的清理與切句（建紀錄時判斷是否空白、AI 事實、摘要共用這一份）：
  // 依換行（\r\n、\r、\n、U+0085、U+2028、U+2029）切分；行內其餘控制字元（C0、DEL、C1）與 bidi 控制字元
  // （U+202A–202E、U+2066–2069，送 AI 的驗證會拒收）換成空白並壓縮，去空行。
  // 切出的行數不足 8 行時，再依句讀（，。；！？、及全形空白）切一次，句讀本身不留；最後才截成最多 8 行、每行 40 字。
  const NEWLINES = /\r\n|\r|\n|\u0085|\u2028|\u2029/;
  const PUNCT = /[，。；！？、\u3000]/;
  const cleanLine = x => x.replace(/[\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g, ' ').replace(/ {2,}/g, ' ').trim();
  function userLines(text) {
    let ls = String(text == null ? '' : text).split(NEWLINES).map(cleanLine).filter(Boolean);
    if (ls.length < LINES_MAX) ls = ls.reduce((a, l) => a.concat(l.split(PUNCT).map(x => x.trim()).filter(Boolean)), []);
    return ls.slice(0, LINES_MAX).map(x => Array.from(x).slice(0, LINE_LEN).join(''));
  }
  // 1–count 均勻（count＝該籤系首數）：crypto 拒絕取樣。rand(n) 回傳 n 個位元組（寫法比照 GG.jiaobei.toss）。
  // 一個位元組 0–255；只收 count 整數倍以內（60 首收 0–239、100 首收 0–199）避免偏差，其餘丟掉重取。
  // 舊用法 drawNumber(rand) 或 drawNumber()（第一個參數不是字串）為六十甲子籤。
  function drawNumber(traditionId, rand) {
    if (typeof traditionId === 'function' || traditionId === undefined) { rand = traditionId; traditionId = TRADITION; }
    const count = traditionOf(traditionId).count;
    const limit = Math.floor(256 / count) * count;
    const r = rand || defaultRandom;
    for (;;) {
      const b = r(1)[0];
      if (!Number.isInteger(b) || b < 0 || b > 255) throw new RangeError('qian: 亂數位元組無效');
      if (b < limit) return (b % count) + 1;
    }
  }
  const isoNow = now => now === undefined ? new Date().toISOString() : now;
  // process(traditionId)：不給為六十甲子籤；不認得的籤系建立時就丟錯。
  function process(traditionId) {
    const tid = traditionId === undefined ? TRADITION : traditionOf(traditionId).id;
    const draws = [];
    let revealed = null;
    const last = () => draws[draws.length - 1];
    const api = {
      draw(rand, now) {
        if (revealed !== null) throw new Error('已揭曉籤詩，不可重來');
        if (draws.length && last().confirm === null) throw new Error('上一支籤還沒擲筊確認');
        const number = drawNumber(tid, rand);
        draws.push({ at: isoNow(now), number, confirm: null });
        return { number };
      },
      confirm(toss, now) {
        if (revealed !== null) throw new Error('已揭曉籤詩，不可再確認');
        if (!draws.length || last().confirm !== null) throw new Error('請先抽籤再擲筊確認');
        const t = GG.jiaobei.check(toss);
        const d = last();
        d.confirm = { at: isoNow(now), result: t.result, pieces: t.pieces };
        if (t.result === 'sheng') revealed = d.number;
        return { result: t.result, revealed: revealed !== null };
      },
      get draws() { return JSON.parse(JSON.stringify(draws)); },
      get revealed() { return revealed; }
    };
    return Object.freeze(api);
  }
  GG.qian = { COUNT, TRADITION, VERSION, LINES_MAX, LINE_LEN, traditions, find, snapshot, userLines, drawNumber, process };
})();
