// 曆法核心:起卦時刻(UTC 毫秒 + IANA 時區)→ 四柱、日旬空、邊界提醒。
// 規則(設計文件 §2):
// - 年柱以立春交節瞬間換年;月柱以 12「節」交節瞬間換月(立春寅…大雪子、小寒丑)。交節比較一律用絕對 UTC 時刻。
// - 日柱依當地日期;ziRule '23'(預設)時當地 23:00 起算隔天,'00' 時午夜換日。
// - 時柱兩小時一辰,子時從 23:00 起。月干五虎遁,時干五鼠遁。
//   ziRule '00'(夜子時):23:00–23:59 日柱仍是當日,但時柱為子時、時干依「隔日」日干五鼠遁起
//   (時辰循環在 23:00 重新開始;例:癸酉日 23:30 → 甲子時)。這是門派慣例,列入 najia-v1 查證清單(Task 3)。
// - 旬空依日柱。邊界提醒:當地 22:30(含)–00:30(不含),或交節前後 2 小時內(含)。
//   交節只看 12「節」(會換月建的那 12 個),不看中氣:中氣不改變任何一柱,提醒文案講的是月建或日辰。
// 支援範圍:GG.JIEQI 1900 年小寒交節瞬間(含)起,到 2101-01-01T00:00Z(不含)。
//   1900 年小寒前的月柱需要 1899 年大雪,表內沒有,寧可丟錯不猜;2101 年小寒時刻表內也沒有,故截在 2100 年底。
(() => {
  const GG = window.GG = window.GG || {};
  const STEMS = '甲乙丙丁戊己庚辛壬癸'.split('');
  const BRANCHES = '子丑寅卯辰巳午未申酉戌亥'.split('');
  const DAY = 86400000, HOUR = 3600000;
  const mod = (a, n) => ((a % n) + n) % n;
  const fmtCache = {};

  function localParts(utcMs, timeZone) {
    if (typeof utcMs !== 'number' || !isFinite(utcMs)) throw new RangeError('calendar: 時刻不是有效數字');
    let f = fmtCache[timeZone];
    if (!f) {
      f = fmtCache[timeZone] = new Intl.DateTimeFormat('en-US', {
        timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
        hour: 'numeric', minute: 'numeric'
      });
    }
    const o = {};
    f.formatToParts(new Date(utcMs)).forEach(p => { if (p.type !== 'literal') o[p.type] = parseInt(p.value, 10); });
    return { y: o.year, m: o.month, d: o.day, hh: o.hour % 24, mm: o.minute };
  }

  const pillar = idx => ({ stem: STEMS[idx % 10], branch: BRANCHES[idx % 12] });

  // 1970-01-01 = 辛巳(序 17);由 1949-10-01 甲子、2000-01-01 戊午兩基準日驗證。
  function dayPillar(y, m, d) {
    const days = Math.floor(Date.UTC(y, m - 1, d) / DAY);
    if (!isFinite(days)) throw new RangeError('calendar: 日期無效');
    const index = mod(days + 17, 60);
    return Object.assign(pillar(index), { index });
  }

  function voidBranches(dayIndex) {
    const head = dayIndex - (dayIndex % 10); // 旬首(甲X)序
    return [BRANCHES[mod(head + 10, 12)], BRANCHES[mod(head + 11, 12)]];
  }

  function supportedRange() {
    const J = GG.JIEQI;
    return [J.terms[J.range[0]][0], Date.UTC(J.range[1] + 1, 0, 1)];
  }

  // 找 t 之前(含)最近的一個「節」;回傳 {year(節所屬西曆年), idx(names 序,偶數)}
  function lastJie(t) {
    const J = GG.JIEQI;
    let y = new Date(t).getUTCFullYear();
    for (; y >= J.range[0]; y--) {
      const ts = J.terms[y];
      for (let i = 22; i >= 0; i -= 2) if (ts[i] <= t) return { year: y, idx: i };
    }
    throw new RangeError('calendar: 早於節氣表範圍');
  }

  function nearJie(t) {
    const J = GG.JIEQI;
    const y0 = new Date(t).getUTCFullYear();
    for (let y = y0 - 1; y <= y0 + 1; y++) {
      const ts = J.terms[y];
      if (!ts) continue;
      for (let i = 0; i < 24; i += 2) if (Math.abs(ts[i] - t) <= 2 * HOUR) return J.names[i];
    }
    return null;
  }

  // 子時換日:ziRule '23' 時當地 23:00 起算隔天(日柱與農曆日共用),回傳換日後的當地日期。
  function rolledDay(lp, ziRule) {
    if (ziRule === '23' && lp.hh >= 23) {
      const n = new Date(Date.UTC(lp.y, lp.m - 1, lp.d + 1));
      return { y: n.getUTCFullYear(), m: n.getUTCMonth() + 1, d: n.getUTCDate() };
    }
    return { y: lp.y, m: lp.m, d: lp.d };
  }
  const hourBranchIdx = hh => Math.floor((hh + 1) / 2) % 12;

  function pillars(utcMs, timeZone, ziRule) {
    const J = GG.JIEQI;
    if (ziRule === undefined) ziRule = '23';
    if (ziRule !== '23' && ziRule !== '00') throw new RangeError("calendar: ziRule 只能是 '23' 或 '00'");
    if (typeof utcMs !== 'number' || !isFinite(utcMs)) throw new RangeError('calendar: 時刻不是有效數字');
    const [lo, hi] = supportedRange();
    if (utcMs < lo || utcMs >= hi) {
      throw new RangeError('calendar: 超出支援範圍(' + J.range[0] + ' 年小寒交節起至 ' + J.range[1] + ' 年底 UTC)');
    }

    // 年柱:立春換年
    const uy = new Date(utcMs).getUTCFullYear();
    const gy = utcMs >= J.terms[uy][2] ? uy : uy - 1;
    const yearIdx = mod(gy - 4, 60);
    const yStem = yearIdx % 10;

    // 月柱:最近的節 → 月支;五虎遁起寅月干
    const jie = lastJie(utcMs);
    const mBranch = mod(jie.idx / 2 + 1, 12);          // 小寒(0)→丑、立春(2)→寅 … 大雪(22)→子
    const fromYin = mod(mBranch - 2, 12);                // 寅月=0
    const mStem = mod((yStem % 5) * 2 + 2 + fromYin, 10); // 甲己丙寅、乙庚戊寅…
    const month = { stem: STEMS[mStem], branch: BRANCHES[mBranch] };

    // 日柱:當地日期,ziRule '23' 時 23:00 起算隔天
    const lp = localParts(utcMs, timeZone);
    const ld = rolledDay(lp, ziRule);
    let dIdx = dayPillar(ld.y, ld.m, ld.d).index;
    const day = pillar(dIdx);

    // 時柱:子時 23:00 起;五鼠遁依日干。23 點的子時一律屬於隔日的時辰循環:
    // ziRule '23' 時 dIdx 已是隔日;ziRule '00'(夜子時)時日柱不換,但時干仍用隔日日干起。
    const hBranch = hourBranchIdx(lp.hh);
    const hDayIdx = (ziRule === '00' && lp.hh >= 23) ? mod(dIdx + 1, 60) : dIdx;
    const hStem = mod((hDayIdx % 10 % 5) * 2 + hBranch, 10);
    const hour = { stem: STEMS[hStem], branch: BRANCHES[hBranch] };

    const mins = lp.hh * 60 + lp.mm;
    const jn = nearJie(utcMs);
    const boundary = { nearJieqi: !!jn, nearZi: mins >= 22 * 60 + 30 || mins < 30 };
    if (jn) boundary.jieqiName = jn;

    return {
      year: pillar(yearIdx), month, day, hour,
      monthBranch: month.branch, dayStem: day.stem, dayBranch: day.branch,
      dayIndex: dIdx,
      voidBranches: voidBranches(dIdx),
      boundary,
      ziRule, timeZone,
      calendarVersion: 'gg-cal-1.0.0+' + J.version
    };
  }

  // 農曆日期(梅花易數時間起卦用)。依當地日期(子時換日後)查 GG.LUNAR.months 的初一日期。
  // 注意:表內 start 以 UTC+8 日曆日為準;其他時區仍以「當地日曆日」直接比對,不另做換算。
  // yearBranch 取農曆年支(正月初一換年),與 pillars().year(立春換年)不同。
  // 超出表範圍(1900-01-31 起至 2100 臘月最後一日)丟 RangeError。
  function lunarDate(utcMs, timeZone, ziRule) {
    if (ziRule === undefined) ziRule = '23';
    if (ziRule !== '23' && ziRule !== '00') throw new RangeError("calendar: ziRule 只能是 '23' 或 '00'");
    const lp = localParts(utcMs, timeZone);
    const ld = rolledDay(lp, ziRule);
    const pad = n => (n < 10 ? '0' : '') + n;
    const key = ld.y + '-' + pad(ld.m) + '-' + pad(ld.d);
    const M = GG.LUNAR.months;
    let lo = 0, hi = M.length - 1, i = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (M[mid].start <= key) { i = mid; lo = mid + 1; } else hi = mid - 1;
    }
    if (i < 0) throw new RangeError('calendar: 早於農曆表範圍(' + M[0].start + ' 起)');
    const mo = M[i];
    const day = Math.round((Date.UTC(ld.y, ld.m - 1, ld.d) - Date.parse(mo.start + 'T00:00:00Z')) / DAY) + 1;
    if (day > mo.days) throw new RangeError('calendar: 晚於農曆表範圍');
    return {
      year: mo.year, yearBranch: BRANCHES[mod(mo.year - 4, 12)], month: mo.month, leap: mo.leap,
      day, hourBranch: BRANCHES[hourBranchIdx(lp.hh)]
    };
  }

  GG.cal = Object.freeze({
    STEMS: Object.freeze(STEMS.slice()), BRANCHES: Object.freeze(BRANCHES.slice()),
    localParts, dayPillar, voidBranches, pillars, supportedRange, lunarDate
  });
})();
