// 拍照辨籤：辨識稿與六十甲子籤資料檔的確定性比對。純函式，無 DOM。
// AI 只照抄籤紙文字；籤號一律由這裡比對判定，結果只預填，使用者確認才建立紀錄。
// 門檻、判定順序與異體字表照 3c 參考值（.superpowers/sdd/photo/constraints.md）。
(() => {
  const GG = window.GG = window.GG || {};
  // 異體字表（左換成右），只做常見字的小表，不做大型異體字庫。
  const VARIANTS = {
    '台': '臺', '为': '為', '爲': '為', '裏': '裡', '着': '著', '衆': '眾', '囘': '回', '啓': '啟',
    '敎': '教', '峯': '峰', '綫': '線', '舘': '館', '凖': '準', '竒': '奇', '逺': '遠'
  };
  // 其他籤系的名稱關鍵字。
  const OTHER_LABELS = ['觀音', '關帝', '關聖', '雷雨', '六十四', '一百', '百首'];
  const HIGH = 0.8, LOW = 0.5, MAX_CANDIDATES = 3;
  // 標點、空白（含全形空白）不參與比對；□（讀不到的字）保留，算一個不相符的字。
  const SKIP = /[\s\p{P}\p{Z}\p{Cc}]/u;
  const canon = ch => VARIANTS[ch] || ch;
  const chars = s => Array.from(s == null ? '' : String(s));
  function normalize(s) {
    return chars(s).filter(ch => !SKIP.test(ch)).map(canon).join('');
  }
  function levenshtein(a, b) {
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[b.length];
  }
  // 1 − 距離 ÷ max(兩者長度)，長度依碼點；兩者皆空為 0。
  function similarity(a, b) {
    const x = chars(normalize(a)), y = chars(normalize(b));
    const m = Math.max(x.length, y.length);
    if (m === 0) return 0;
    return 1 - levenshtein(x, y) / m;
  }
  // 候選排序：分數高到低，同分籤號小者先。
  const rank = list => list.slice().sort((p, q) => (q.score - p.score) || (p.slipId - q.slipId));

  const slips = () => GG.QIAN.traditions.find(t => t.id === GG.qian.TRADITION)
    .versions.find(v => v.id === GG.qian.VERSION).slips;
  const isStr = x => typeof x === 'string';

  function match(ocr) {
    const TX = GG.PHOTO_TEXT, N = TX.notes, F = TX.conflictFields;
    const o = ocr && typeof ocr === 'object' ? ocr : {};
    const lines = Array.isArray(o.lines) ? o.lines.filter(isStr) : [];
    const text = normalize(lines.join(''));
    const hasLines = text.length > 0;
    const num = Number.isInteger(o.slipNumber) && o.slipNumber >= 1 ? o.slipNumber : null;
    const ganzhi = isStr(o.ganzhi) && o.ganzhi ? o.ganzhi : null;
    const label = isStr(o.traditionLabel) ? o.traditionLabel : '';
    const out = (kind, slipId, candidates, notes) => ({ kind, slipId, candidates, notes });
    const scored = () => rank(slips().map(s => ({ slipId: s.id, score: similarity(text, s.lines.join('')) })));

    // 1. unreadable
    if (!ocr || typeof ocr !== 'object' || o.readable !== true || (!hasLines && num === null)) {
      return out('unreadable', null, [], [N.unreadable]);
    }
    // 2. other
    const hit = OTHER_LABELS.find(k => label.indexOf(k) >= 0);
    if (hit || (num !== null && num > GG.qian.COUNT)) {
      const notes = [hit ? N.otherLabel(label) : N.otherNumber(num)];
      if (hasLines) notes.push(N.otherFillUser);
      return out('other', null, [], notes);
    }
    // 3. 有籤號（1–60）：consistent／conflict
    if (num !== null) {
      const slip = GG.qian.find(GG.qian.TRADITION, GG.qian.VERSION, num);
      const notes = [];
      let ganzhiAgrees = null;
      if (ganzhi !== null) {
        ganzhiAgrees = ganzhi === slip.ganzhi;
        if (!ganzhiAgrees) {
          const other = slips().find(s => s.ganzhi === ganzhi);
          notes.push(other ? F.ganzhi(num, ganzhi, other.id) : F.ganzhiInvalid(num, ganzhi));
        }
      }
      let all = [];
      if (hasLines) {
        all = scored();
        const own = all.find(c => c.slipId === num);
        if (own.score < HIGH) {
          notes.push(F.poem(num, ganzhiAgrees));
          if (all[0].slipId !== num && all[0].score >= HIGH) notes.push(F.poemCloser(all[0].slipId));
        }
      }
      if (!notes.length) return out('consistent', num, [], [N.consistent(num)]);
      notes.push(N.conflictBlank);
      // 矛盾時附上詩句最接近的候選（≥ 0.5）供參考，不預填。
      return out('conflict', null, all.filter(c => c.score >= LOW).slice(0, MAX_CANDIDATES), notes);
    }
    // 4. 沒籤號（一定有詩句）：poemMatch／conflict／other
    const all = scored();
    const best = all[0];
    if (best.score >= HIGH) {
      return out('poemMatch', null, all.filter(c => c.score >= HIGH).slice(0, MAX_CANDIDATES), [N.poemMatch(best.slipId)]);
    }
    if (best.score >= LOW) {
      return out('conflict', null, all.filter(c => c.score >= LOW).slice(0, MAX_CANDIDATES), [F.nearest(best.slipId), N.conflictBlank]);
    }
    return out('other', null, [], [N.otherPoem, N.otherFillUser]);
  }

  // 辨識稿與原文逐字對齊（LCS），標出辨識稿每個字是否與原文相同；給畫面並排檢查用，不改字。
  // 比對時套異體字表；辨識稿裡的標點空白不算差異（same:true），原字照樣輸出。
  function diffChars(ocrText, canonText) {
    const src = chars(ocrText);
    const idx = [], a = [];
    src.forEach((ch, i) => { if (!SKIP.test(ch)) { idx.push(i); a.push(canon(ch)); } });
    const b = chars(normalize(canonText));
    const L = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
    for (let i = a.length - 1; i >= 0; i--) {
      for (let j = b.length - 1; j >= 0; j--) {
        L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
      }
    }
    const same = src.map(() => true);
    idx.forEach(k => { same[k] = false; });
    let i = 0, j = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { same[idx[i]] = true; i++; j++; }
      else if (L[i + 1][j] >= L[i][j + 1]) i++;
      else j++;
    }
    return src.map((ch, k) => ({ ch, same: same[k] }));
  }

  GG.photo = { VARIANTS, OTHER_LABELS, normalize, similarity, rank, match, diffChars };
})();
