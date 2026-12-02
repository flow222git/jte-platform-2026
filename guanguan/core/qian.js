// 求籤：查籤、詩文快照、抽籤號與求籤流程物件。純函式，無 DOM。
// 流程：抽籤號 → 擲筊確認；不是聖筊就重抽，聖筊才揭曉。看到詩之前的重抽照實記錄（只增不減），揭曉後不可重來。
// 流程物件不提供任何取得詩句的方法；揭曉後由呼叫端以 revealed 的籤號查 GG.qian.find。
(() => {
  const GG = window.GG = window.GG || {};
  const COUNT = 60;
  // 本工具唯一的籤系與版本 id（畫面與建紀錄共用這一份）。
  const TRADITION = '60jiazi', VERSION = 'std-60';
  // 使用者自貼原文送 AI 的上限：最多 8 句、每句 40 字（畫面說明見 GG.QIAN_TEXT.userTextAiNote）。
  const LINES_MAX = 8, LINE_LEN = 40;
  // 一個位元組 0–255；只收 0–239（60 的整數倍）避免偏差，其餘丟掉重取。
  const LIMIT = Math.floor(256 / COUNT) * COUNT;
  function defaultRandom(n) {
    const a = new Uint8Array(n);
    crypto.getRandomValues(a);
    return a;
  }
  function find(traditionId, versionId, slipId) {
    const t = GG.QIAN.traditions.find(x => x.id === traditionId);
    if (!t) return null;
    const v = t.versions.find(x => x.id === versionId);
    if (!v) return null;
    return v.slips.find(s => s.id === slipId) || null;
  }
  // 存進紀錄的原文快照（深拷貝），日後資料檔更正不影響舊紀錄。異文 variants 不進快照；
  // checkedAgainst（當時核對過的來源）一併存下，摘要的來源以快照為準。
  function snapshot(slip) {
    return JSON.parse(JSON.stringify({
      ganzhi: slip.ganzhi, lines: slip.lines, wuxingNote: slip.wuxingNote,
      allusions: slip.allusions, status: slip.status, checkedAgainst: slip.checkedAgainst
    }));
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
  // 1–60 均勻：crypto 拒絕取樣。rand(n) 回傳 n 個位元組（寫法比照 GG.jiaobei.toss）。
  function drawNumber(rand = defaultRandom) {
    for (;;) {
      const b = rand(1)[0];
      if (!Number.isInteger(b) || b < 0 || b > 255) throw new RangeError('qian: 亂數位元組無效');
      if (b < LIMIT) return (b % COUNT) + 1;
    }
  }
  const isoNow = now => now === undefined ? new Date().toISOString() : now;
  function process() {
    const draws = [];
    let revealed = null;
    const last = () => draws[draws.length - 1];
    const api = {
      draw(rand, now) {
        if (revealed !== null) throw new Error('已揭曉籤詩，不可重來');
        if (draws.length && last().confirm === null) throw new Error('上一支籤還沒擲筊確認');
        const number = drawNumber(rand);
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
  GG.qian = { COUNT, TRADITION, VERSION, LINES_MAX, LINE_LEN, find, snapshot, userLines, drawNumber, process };
})();
