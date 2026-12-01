// 擲錢：明示約定 正面=3、反面=2;三錢相加 6 老陰、7 少陽、8 少陰、9 老陽。
// 不接受問題、時間或任何其他輸入，避免操縱結果。
(() => {
  const GG = window.GG = window.GG || {};
  const HEADS = 3, TAILS = 2;
  function defaultRandom(n) {
    const a = new Uint8Array(n);
    crypto.getRandomValues(a);
    return a;
  }
  function tossLine(rand = defaultRandom) {
    const b = rand(3);
    return [0, 1, 2].map(i => (b[i] & 1) ? HEADS : TAILS);
  }
  function manualLine(faces) {
    if (!Array.isArray(faces) || faces.length !== 3) throw new Error('需要三枚錢');
    return faces.map(f => {
      if (f === 'heads') return HEADS;
      if (f === 'tails') return TAILS;
      throw new Error('錢面只能是 heads 或 tails');
    });
  }
  function lineValue(coins) {
    if (!Array.isArray(coins) || coins.length !== 3 || coins.some(c => c !== HEADS && c !== TAILS)) {
      throw new Error('每爻需三枚錢，值為 2 或 3');
    }
    return coins[0] + coins[1] + coins[2];
  }
  function linesFromCoins(coins6) {
    if (!Array.isArray(coins6) || coins6.length !== 6) throw new Error('需要六爻的錢面');
    return coins6.map(lineValue);
  }
  GG.cast = { HEADS, TAILS, tossLine, manualLine, lineValue, linesFromCoins };
})();
