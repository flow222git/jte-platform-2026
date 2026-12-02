// 擲筊：兩片筊杯，每片 flat（平面）或 round（凸面）。
// 線上擲筊每片取一個隨機位元組的最低位元：奇數＝flat、偶數＝round，兩片獨立（寫法比照 core/cast.js 的 tossLine）。
// 一平一凸＝聖筊 sheng、兩平＝笑筊 xiao、兩凸＝陰筊 yin。不接受問題、時間或任何其他輸入，避免操縱結果。
(() => {
  const GG = window.GG = window.GG || {};
  const FACES = ['flat', 'round'];
  function defaultRandom(n) {
    const a = new Uint8Array(n);
    crypto.getRandomValues(a);
    return a;
  }
  function resultOf(pieces) {
    if (!Array.isArray(pieces) || pieces.length !== 2 || pieces.some(p => FACES.indexOf(p) < 0)) {
      throw new Error('筊杯需要兩片，每片為 flat 或 round');
    }
    if (pieces[0] !== pieces[1]) return 'sheng';
    return pieces[0] === 'flat' ? 'xiao' : 'yin';
  }
  function toss(rand = defaultRandom) {
    const b = rand(2);
    const pieces = [0, 1].map(i => (b[i] & 1) ? 'flat' : 'round');
    return { pieces, result: resultOf(pieces) };
  }
  // 實體筊杯：使用者只輸入結果，不記兩片的面。
  function fromResult(result) {
    info(result);
    return { pieces: null, result };
  }
  // 結果的名稱與意義一律從 GG.JIAOBEI 取；未知值丟錯。
  function info(result) {
    const x = GG.JIAOBEI.results.find(r => r.id === result);
    if (!x) throw new Error('擲筊結果只能是 sheng、xiao 或 yin');
    return x;
  }
  // 驗證擲筊結果並拷貝；toss 來自 toss 或 fromResult。有兩片時，面與結果必須一致。
  function check(t) {
    if (!t || typeof t !== 'object') throw new Error('缺少擲筊結果');
    info(t.result);
    let pieces = null;
    if (t.pieces != null) {
      if (resultOf(t.pieces) !== t.result) throw new Error('筊杯兩片的面與結果不符');
      pieces = t.pieces.slice();
    }
    return { result: t.result, pieces };
  }
  GG.jiaobei = { FACES, toss, fromResult, info, resultOf, check };
})();
