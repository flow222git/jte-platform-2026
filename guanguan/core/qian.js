// 求籤：查籤、詩文快照、抽籤號與求籤流程物件。純函式，無 DOM。
// 流程：抽籤號 → 擲筊確認；不是聖筊就重抽，聖筊才揭曉。看到詩之前的重抽照實記錄（只增不減），揭曉後不可重來。
// 流程物件不提供任何取得詩句的方法；揭曉後由呼叫端以 revealed 的籤號查 GG.qian.find。
(() => {
  const GG = window.GG = window.GG || {};
  const COUNT = 60;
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
  // 存進紀錄的原文快照（深拷貝），日後資料檔更正不影響舊紀錄。異文 variants 不進快照。
  function snapshot(slip) {
    return JSON.parse(JSON.stringify({
      ganzhi: slip.ganzhi, lines: slip.lines, wuxingNote: slip.wuxingNote,
      allusions: slip.allusions, status: slip.status
    }));
  }
  // 1–60 均勻：crypto 拒絕取樣。rand(n) 回傳 n 個位元組（寫法比照 GG.jiaobei.toss）。
  function drawNumber(rand = defaultRandom) {
    for (;;) {
      const b = rand(1)[0];
      if (!Number.isInteger(b) || b < 0 || b > 255) throw new RangeError('qian: 亂數位元組無效');
      if (b < LIMIT) return (b % COUNT) + 1;
    }
  }
  // 驗證擲筊結果並拷貝；toss 來自 GG.jiaobei.toss 或 fromResult。
  function checkToss(t) {
    if (!t || typeof t !== 'object') throw new Error('缺少擲筊結果');
    GG.jiaobei.info(t.result);
    let pieces = null;
    if (t.pieces != null) {
      if (GG.jiaobei.resultOf(t.pieces) !== t.result) throw new Error('筊杯兩片的面與結果不符');
      pieces = t.pieces.slice();
    }
    return { result: t.result, pieces };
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
        const t = checkToss(toss);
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
  GG.qian = { COUNT, find, snapshot, drawNumber, process, checkToss };
})();
