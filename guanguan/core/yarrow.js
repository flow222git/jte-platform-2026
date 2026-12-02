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
  // 左堆取自長度為 4 的倍數的區間 [1, 4*floor((n-2)/4)]，使左堆 mod 4 四種餘數等機率，
  // 才合傳統機率（若取 [1, n-2] 會因餘數 0 少一個而偏離約 1%）。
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
