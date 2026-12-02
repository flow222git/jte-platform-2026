// 大衍筮法三變模擬：49 策，分二、掛一、揲四、歸奇。亂數可注入以便測試。
(() => {
  const GG = window.GG = window.GG || {};
  // 預設亂數：crypto + 拒絕取樣，回傳 [lo, hi] 內均勻整數。
  function defaultRand(lo, hi) {
    const range = hi - lo + 1;
    if (!Number.isInteger(range) || range < 1 || range > 0x100000000) throw new RangeError('yarrow: 亂數範圍無效');
    const limit = Math.floor(0x100000000 / range) * range;
    const buf = new Uint32Array(1);
    for (;;) {
      crypto.getRandomValues(buf);
      if (buf[0] < limit) return lo + (buf[0] % range);
    }
  }
  // 一變：左堆至少 1、右堆至少 2（掛一後右堆仍至少 1）；餘數整除時取 4。
  // 分堆點取 [1, 4×floor((n−2)/4)]，使左堆除以 4 的四種餘數等機率。
  // 這是傳統機率（老陰 1/16、少陽 5/16、少陰 7/16、老陽 3/16）推導時隱含的假設，
  // 程式採用這個假設，不聲稱模擬實際用手分堆的分布。
  // 左堆較大的尾端（n=49 時為 45–47）因此不會出現。
  // 若改成在 [1, n−2] 均勻取點，實測老陰約 5.1%。
  function change(n, rand = defaultRand) {
    if (!Number.isInteger(n) || n < 8) throw new RangeError('yarrow: 策數無效：' + n);
    const left = rand(1, 4 * Math.floor((n - 2) / 4)), right = n - left;
    const rest = right - 1;
    const l = left % 4 || 4, r = rest % 4 || 4;
    const removed = 1 + l + r;
    return { split: [left, right], hung: 1, remainders: [l, r], removed, after: n - removed };
  }
  // 三變得一爻：剩餘策數 ÷ 4 = 6|7|8|9。
  function line(rand = defaultRand) {
    const changes = [];
    let n = 49;
    for (let i = 0; i < 3; i++) { const c = change(n, rand); changes.push(c); n = c.after; }
    return { value: n / 4, changes };
  }
  GG.yarrow = { change, line, defaultRand };
})();
