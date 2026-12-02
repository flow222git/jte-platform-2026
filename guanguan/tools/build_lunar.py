#!/usr/bin/env python3
# 產生 guanguan/data/lunar.js:1900 正月到 2100 臘月的農曆月表(每月初一的 UTC+8 日期、月序、閏月、月長)。
# 演算法:
#   - 朔(新月)時刻:Meeus《Astronomical Algorithms》2nd ed. 第 49 章(平朔 + 25 項週期修正 + A1–A14 行星修正),
#     得力學時 JDE,減 ΔT(沿用 build_jieqi.delta_t)換成 UT,再加 8 小時取日期。
#   - 中氣時刻:直接沿用 build_jieqi.term_ms(與 jieqi.js 同一套計算、同樣捨入到分鐘),不另算。
#   - 置閏:冬至所在月為十一月;前後兩個十一月之間有 13 個朔望月時,其中第一個不含中氣的月為閏月(無中氣置閏)。
#     「含中氣」以 UTC+8 日期判斷:初一 ≤ 中氣日期 < 下月初一。
#   - 覆寫:guanguan/data/lunar-overrides.json 逐月以香港天文台為準(1929 年前少數月份),
#     覆寫後重算相鄰月長,並把每筆覆寫寫進 GG.LUNAR.overrides,出處隨資料走。
# 只用 Python 標準函式庫。用法:python build_lunar.py [--check]
import datetime
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from build_jieqi import JD_UNIX, delta_t, term_ms  # noqa: E402  中氣與 ΔT 沿用節氣產生器

OUT = os.path.normpath(os.path.join(HERE, '..', 'data', 'lunar.js'))
OVERRIDES = os.path.normpath(os.path.join(HERE, '..', 'data', 'lunar-overrides.json'))
VERSION = 'gg-lunar-1.0.0'
ALGORITHM = ('Meeus AA ch.49 new moons (ΔT Espenak-Meeus/IERS as jieqi), '
             'zhongqi from build_jieqi, UTC+8 dates, winter-solstice month = 11, no-zhongqi leap rule, '
             'HKO per-month overrides (lunar-overrides.json)')
Y0, Y1 = 1900, 2100
TZ_HOURS = 8

# 第 49 章新月週期修正:(係數, E 的次方, M 倍數, M' 倍數, F 倍數, Ω 倍數)
NEW_MOON_TERMS = [
    (-0.40720, 0, 0, 1, 0, 0), (0.17241, 1, 1, 0, 0, 0), (0.01608, 0, 0, 2, 0, 0),
    (0.01039, 0, 0, 0, 2, 0), (0.00739, 1, -1, 1, 0, 0), (-0.00514, 1, 1, 1, 0, 0),
    (0.00208, 2, 2, 0, 0, 0), (-0.00111, 0, 0, 1, -2, 0), (-0.00057, 0, 0, 1, 2, 0),
    (0.00056, 1, 1, 2, 0, 0), (-0.00042, 0, 0, 3, 0, 0), (0.00042, 1, 1, 0, 2, 0),
    (0.00038, 1, 1, 0, -2, 0), (-0.00024, 1, -1, 2, 0, 0), (-0.00017, 0, 0, 0, 0, 1),
    (-0.00007, 0, 2, 1, 0, 0), (0.00004, 0, 0, 2, -2, 0), (0.00004, 0, 3, 0, 0, 0),
    (0.00003, 0, 1, 1, -2, 0), (0.00003, 0, 0, 2, 2, 0), (-0.00003, 0, 1, 1, 2, 0),
    (0.00003, 0, -1, 1, 2, 0), (-0.00002, 0, -1, 1, -2, 0), (-0.00002, 0, 1, 3, 0, 0),
    (0.00002, 0, 0, 4, 0, 0)]
# A1–A14:(係數, 常數, k 係數);A1 另有 −0.009173 T²
PLANET_TERMS = [
    (0.000325, 299.77, 0.107408), (0.000165, 251.88, 0.016321), (0.000164, 251.83, 26.651886),
    (0.000126, 349.42, 36.412478), (0.000110, 84.66, 18.206239), (0.000062, 141.74, 53.303771),
    (0.000060, 207.14, 2.453732), (0.000056, 154.84, 7.306860), (0.000047, 34.52, 27.261239),
    (0.000042, 207.19, 0.121824), (0.000040, 291.34, 1.844379), (0.000037, 161.72, 24.198154),
    (0.000035, 239.56, 25.513099), (0.000023, 331.55, 3.592518)]


def new_moon_jde(k):
    """第 k 個新月(k = 0 為 2000-01-06 前後)的力學時儒略日。Meeus 第 49 章。"""
    T = k / 1236.85
    jde = (2451550.09766 + 29.530588861 * k + 0.00015437 * T ** 2
           - 0.000000150 * T ** 3 + 0.00000000073 * T ** 4)
    E = 1 - 0.002516 * T - 0.0000074 * T ** 2
    M = math.radians(2.5534 + 29.10535670 * k - 0.0000014 * T ** 2 - 0.00000011 * T ** 3)
    Mp = math.radians(201.5643 + 385.81693528 * k + 0.0107582 * T ** 2
                      + 0.00001238 * T ** 3 - 0.000000058 * T ** 4)
    F = math.radians(160.7108 + 390.67050284 * k - 0.0016118 * T ** 2
                     - 0.00000227 * T ** 3 + 0.000000011 * T ** 4)
    Om = math.radians(124.7746 - 1.56375588 * k + 0.0020672 * T ** 2 + 0.00000215 * T ** 3)
    for c, e, m, mp, f, om in NEW_MOON_TERMS:
        jde += c * E ** e * math.sin(m * M + mp * Mp + f * F + om * Om)
    for i, (c, a0, ak) in enumerate(PLANET_TERMS):
        a = a0 + ak * k - (0.009173 * T ** 2 if i == 0 else 0.0)
        jde += c * math.sin(math.radians(a))
    return jde


def new_moon_ut(k):
    """第 k 個新月的 UT 儒略日(ΔT 與節氣產生器共用)。"""
    jde = new_moon_jde(k)
    return jde - delta_t(2000.0 + (jde - 2451545.0) / 365.25) / 86400.0


def jd_to_date8(jd):
    """UT 儒略日 → UTC+8 的公曆日期。"""
    return datetime.date(1970, 1, 1) + datetime.timedelta(days=math.floor(jd - JD_UNIX + TZ_HOURS / 24.0))


def ms_to_date8(ms):
    return datetime.date(1970, 1, 1) + datetime.timedelta(days=(ms + TZ_HOURS * 3600000) // 86400000)


def compute():
    """回傳 (months, newmoons)。months:[{start(date), year, month, leap, days}],涵蓋 1900 正月–2100 臘月。"""
    # 新月:1899 年 11 月前到 2102 年初,足以覆蓋 1899 與 2101 年冬至所在月及其下一月
    k0 = math.floor((1899.0 - 2000.0) * 12.3685) - 2
    k1 = math.ceil((2102.2 - 2000.0) * 12.3685) + 2
    moons = [(k, new_moon_ut(k)) for k in range(k0, k1 + 1)]
    starts = [jd_to_date8(jd) for _, jd in moons]
    for a, b in zip(starts, starts[1:]):
        assert (b - a).days in (29, 30), (a, b)

    def month_of(d):
        """d(日期)所在月的索引:starts[i] ≤ d < starts[i+1]。"""
        for i in range(len(starts) - 1):
            if starts[i] <= d < starts[i + 1]:
                return i
        raise ValueError(d)

    # 中氣(UTC+8 日期),1899–2101;jieqi 序號 1,3,…,23(大寒…冬至)
    zq = sorted(ms_to_date8(term_ms(y, i)) for y in range(Y0 - 1, Y1 + 2) for i in range(1, 24, 2))
    has_zq = [False] * len(starts)
    for d in zq:
        has_zq[month_of(d)] = True
    m11 = {y: month_of(ms_to_date8(term_ms(y, 23))) for y in range(Y0 - 1, Y1 + 2)}

    months = []
    for y in range(Y0 - 1, Y1 + 1):  # 段落:y 年十一月 → y+1 年十一月(不含)
        a, b = m11[y], m11[y + 1]
        n = b - a
        assert n in (12, 13), (y, n)
        leap_i = None
        if n == 13:
            leap_i = next(i for i in range(a + 1, b) if not has_zq[i])
        num, lyear = 11, y  # 十一、十二月(含其閏月)屬 y 年;正月起屬 y+1 年
        for i in range(a, b):
            leap = i == leap_i
            if not leap and i != a:
                num = num % 12 + 1
                if num == 1:
                    lyear = y + 1
            months.append({'start': starts[i], 'year': lyear, 'month': num, 'leap': leap,
                           'days': (starts[i + 1] - starts[i]).days})
    overrides = load_overrides()
    apply_overrides(months, overrides)
    months = [m for m in months if Y0 <= m['year'] <= Y1]
    return months, moons, overrides


def load_overrides():
    with open(OVERRIDES, encoding='utf-8') as f:
        data = json.load(f)
    if not isinstance(data, list):
        raise ValueError('lunar-overrides.json 頂層必須是陣列')
    keys = ('year', 'month', 'leap', 'computed', 'start', 'source', 'fetched', 'reason')
    for o in data:
        missing = [k for k in keys if k not in o]
        if missing:
            raise ValueError('lunar-overrides.json 缺欄位 %s:%r' % (missing, o))
    return data


def apply_overrides(months, overrides):
    """逐月覆寫初一;計算值必須等於 computed(防止演算法變了覆寫還默默套用),再重算月長。"""
    for o in overrides:
        hit = [m for m in months if (m['year'], m['month'], m['leap']) == (o['year'], o['month'], o['leap'])]
        if len(hit) != 1:
            raise ValueError('覆寫找不到唯一的月:%r' % (o,))
        m = hit[0]
        if m['start'].isoformat() != o['computed']:
            raise ValueError('覆寫的 computed 與計算值不符:%s vs %r' % (m['start'], o))
        m['start'] = datetime.date.fromisoformat(o['start'])
    for a, b in zip(months, months[1:]):
        a['days'] = (b['start'] - a['start']).days
        if a['days'] not in (29, 30):
            raise ValueError('覆寫後月長不合理:%r' % (a,))


def build(months, overrides):
    rows = []
    for m in months:
        rows.append("['%s',%d,%d,%d,%d]" % (m['start'].isoformat(), m['year'], m['month'],
                                           1 if m['leap'] else 0, m['days']))
    ov_js = json.dumps([{k: o[k] for k in ('year', 'month', 'leap', 'computed', 'start', 'source', 'fetched', 'reason')}
                        for o in overrides], ensure_ascii=False)
    head = ("// 由 guanguan/tools/build_lunar.py 產生,勿手改。\n"
            "// 1900 正月–2100 臘月農曆月表;每列 [初一(UTC+8 日期), 農曆年, 月, 閏(1/0), 天數],載入時轉成物件。\n"
            "// 覆寫來源:guanguan/data/lunar-overrides.json;驗證報告:guanguan/docs/lunar-verification.md\n"
            "(() => {\n"
            "  const GG = window.GG = window.GG || {};\n"
            "  const R = [\n")
    tail = ("\n  ];\n"
            "  GG.LUNAR = Object.freeze({\n"
            "    version: '%s',\n"
            "    algorithm: '%s',\n"
            "    range: [%d, %d],\n") % (VERSION, ALGORITHM, Y0, Y1)
    tail += ("    overrides: Object.freeze(" + ov_js + ".map(o => Object.freeze(o))),\n"
             "    months: Object.freeze(R.map(r => Object.freeze({ start: r[0], year: r[1], month: r[2], leap: r[3] === 1, days: r[4] })))\n"
             "  });\n"
             "})();\n")
    js = head + ',\n'.join('    ' + r for r in rows) + tail
    with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
        f.write(js)
    print('wrote', OUT, len(js), 'bytes,', len(months), 'months')


def self_check():
    # Meeus 例 49.a:1977 年 2 月新月,k = −283,JDE = 2443192.65118
    jde = new_moon_jde(-283)
    print('ex49.a new moon JDE %.5f want 2443192.65118 diff %.1fs' % (jde, (jde - 2443192.65118) * 86400))


if __name__ == '__main__':
    self_check()
    ms_, _, ov = compute()
    if '--check' not in sys.argv:
        build(ms_, ov)
