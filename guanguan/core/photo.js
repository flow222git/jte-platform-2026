// 拍照辨籤：辨識稿與籤詩資料檔（六十甲子籤、關帝一百籤兩套一起比）的確定性比對。純函式，無 DOM。
// AI 只照抄籤紙文字；籤號一律由這裡比對判定，結果只預填，使用者確認才建立紀錄。
// 門檻、判定順序與異體字表照 3c 參考值（.superpowers/sdd/photo/constraints.md）；兩套籤系的規則照 3d 參考值「拍照比對」。
(() => {
  const GG = window.GG = window.GG || {};
  // 異體字表（左換成右），只做常見字的小表，不做大型異體字庫。
  const VARIANTS = {
    '台': '臺', '为': '為', '爲': '為', '裏': '裡', '着': '著', '衆': '眾', '囘': '回', '啓': '啟',
    '敎': '教', '峯': '峰', '綫': '線', '舘': '館', '凖': '準', '竒': '奇', '逺': '遠'
  };
  const HIGH = 0.8, LOW = 0.5, MAX_CANDIDATES = 3;
  // 標點、空白（含全形空白）不參與比對；讀不到的記號 □○◎ 一律換成 □，算一個不相符的字。
  const SKIP = /[\s\p{P}\p{Z}\p{Cc}]/u;
  const UNREAD = { '○': '□', '◎': '□' };
  const canon = ch => UNREAD[ch] || VARIANTS[ch] || ch;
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
  // 候選排序：分數高到低，同分籤號小者先；再同分同號（兩套籤系）依籤系清單順序。
  const tradIndex = id => GG.qian.traditions().findIndex(t => t.id === id);
  const rank = list => list.slice().sort((p, q) => (q.score - p.score) || (p.slipId - q.slipId)
    || (tradIndex(p.tradition) - tradIndex(q.tradition)));

  const isStr = x => typeof x === 'string';
  // 籤系清單（GG.qian.traditions()）各附該籤系的詩；比對時兩套一起比。
  const book = () => GG.qian.traditions().map(t => Object.assign({}, t, {
    slips: GG.QIAN.traditions.find(x => x.id === t.id).versions.find(v => v.id === t.versionId).slips
  }));
  // 籤系名稱線索（3d 參考值）：含「關帝」「關聖」「雷雨」→ guandi100；含「甲子」→ 60jiazi；
  // 含「觀音」「六十四」「百首」→ other。「一百」單獨不算 other（「關帝一百籤」）。依序比，先中先算。
  const LABEL_HINTS = [[['關帝', '關聖', '雷雨'], 'guandi100'], [['甲子'], '60jiazi'], [['觀音', '六十四', '百首'], 'other']];
  function labelHint(label) {
    const h = LABEL_HINTS.find(([ks]) => ks.some(k => label.indexOf(k) >= 0));
    return h ? h[1] : null;
  }
  // 各籤系印在籤紙上的「標記」欄位：六十甲子籤印干支、關帝一百籤印宮位。標記與該籤相符＝該籤系的線索。
  const MARK = { '60jiazi': 'ganzhi', guandi100: 'palace' };

  // match(ocr) → { kind, tradition, slipId, candidates:[{ tradition, slipId, score }], notes }。
  // 判定順序：unreadable → other → 有籤號（consistent／conflict）→ 沒籤號（poemMatch／conflict／other）。
  // tradition：consistent 時為比對到的籤系；conflict 時依線索已定出籤系才有值（畫面並排用），其餘為 null。
  // 舊的 8 鍵辨識稿（沒有 palace）照樣可比。
  function match(ocr) {
    const TX = GG.PHOTO_TEXT, N = TX.notes, F = TX.conflictFields;
    const o = ocr && typeof ocr === 'object' ? ocr : {};
    const B = book();
    const T = id => B.find(t => t.id === id);
    const names = list => list.map(t => t.name);
    // 「有詩句」：去掉讀不到記號（□○◎）與標點空白後還有字的列才算；全是記號的列不算詩句。
    const lines = (Array.isArray(o.lines) ? o.lines.filter(isStr) : [])
      .filter(l => normalize(l).replace(/□/g, '').length > 0);
    const text = normalize(lines.join(''));
    const hasLines = lines.length > 0;
    const num = Number.isInteger(o.slipNumber) && o.slipNumber >= 1 ? o.slipNumber : null;
    const label = isStr(o.traditionLabel) ? o.traditionLabel : '';
    // 讀到的標記：干支、宮位（沒讀到為 null）。
    const read = { ganzhi: isStr(o.ganzhi) && o.ganzhi ? o.ganzhi : null, palace: isStr(o.palace) && o.palace ? o.palace : null };
    // 讀到的標記對應該籤系的哪一首（對不上任何一首為 null）。
    const byMark = tid => {
      const k = MARK[tid], v = read[k];
      return v === null ? null : (T(tid).slips.find(s => s[k] === v) || null);
    };
    const byGanzhi = byMark('60jiazi'), byPalace = byMark('guandi100');
    const out = (kind, tradition, slipId, candidates, notes) => ({ kind, tradition, slipId, candidates, notes });
    const scored = () => rank([].concat(...B.map(t => t.slips.map(s => ({ tradition: t.id, slipId: s.id, score: similarity(text, s.lines.join('')) })))));
    const near = all => all.filter(c => c.score >= LOW).slice(0, MAX_CANDIDATES);
    const nameOf = c => T(c.tradition).name;

    // 1. unreadable：沒詩句、沒籤號，也沒有對得上的干支或宮位
    if (!ocr || typeof ocr !== 'object' || o.readable !== true || (!hasLines && num === null && !byGanzhi && !byPalace)) {
      return out('unreadable', null, null, [], [N.unreadable]);
    }
    // 2. other：籤系名稱屬其他籤系；或籤號超出所有收錄籤系的首數
    const hint = labelHint(label);
    if (hint === 'other' || (num !== null && num > Math.max(...B.map(t => t.count)))) {
      const notes = [hint === 'other' ? N.otherLabel(label, names(B)) : N.otherNumber(num, B)];
      if (hasLines) notes.push(N.otherFillUser);
      return out('other', null, null, [], notes);
    }
    // 讀到的標記屬哪些籤系；籤系名稱優先，否則只讀到一種標記時取該標記的籤系。
    const marks = Object.keys(MARK).filter(id => read[MARK[id]] !== null);
    let tid = hint || (marks.length === 1 ? marks[0] : null);

    // 3. 有籤號
    if (num !== null) {
      const all = hasLines ? scored() : [];
      if (!tid && marks.length > 1) return out('conflict', null, null, near(all), [F.bothMarks(read.ganzhi, read.palace)]);
      if (!tid) {
        const fits = B.filter(t => num <= t.count);
        if (!hasLines) {
          // 只讀到籤號：無法確認籤系，不預填。籤號只落在一套籤系（例如 61–100 只有關帝一百籤）時列該首，僅供參考。
          if (fits.length === 1) {
            return out('conflict', null, null, [{ tradition: fits[0].id, slipId: num, score: null }],
              [N.onlyNumber(names(fits)), N.onlyNumberRef(fits[0].name, num)]);
          }
          return out('conflict', null, null, [], [N.onlyNumber(names(fits))]);
        }
        // 沒有籤系名稱與標記：詩句與哪一套的這個籤號 ≥ 0.8，就是那一套。
        const own = fits.map(t => all.find(c => c.tradition === t.id && c.slipId === num)).filter(c => c.score >= HIGH);
        if (!own.length) {
          const notes = [F.poemNoTrad(num, names(fits))];
          if (all[0].score >= HIGH) notes.push(F.poemCloser(nameOf(all[0]), all[0].slipId));
          return out('conflict', null, null, near(all), notes);
        }
        tid = own[0].tradition;
      }
      const t = T(tid);
      if (num > t.count) {
        const notes = [N.otherNumber(num, [t])];
        if (hasLines) notes.push(N.otherFillUser);
        return out('other', null, null, [], notes);
      }
      const slip = t.slips.find(s => s.id === num);
      const notes = [];
      // 本籤系的標記與籤號核對；讀到別套籤系的標記也算矛盾。
      const mk = MARK[tid];
      let markAgrees = null;
      if (read[mk] !== null) {
        markAgrees = read[mk] === slip[mk];
        if (!markAgrees) {
          const at = byMark(tid);
          notes.push(mk === 'ganzhi' ? (at ? F.ganzhi(num, read.ganzhi, at.id) : F.ganzhiInvalid(num, read.ganzhi))
            : (at ? F.palace(num, read.palace, t.name, at.id) : F.palaceInvalid(num, read.palace)));
        }
      }
      marks.filter(id => id !== tid).forEach(id => notes.push(F.foreignMark(F.markName[MARK[id]], read[MARK[id]], t.name)));
      let poemAgrees = false;
      if (hasLines) {
        poemAgrees = all.find(c => c.tradition === tid && c.slipId === num).score >= HIGH;
        if (!poemAgrees) {
          notes.push(F.poem(num, markAgrees, F.markName[mk], t.name));
          const b = all[0];
          if (!(b.tradition === tid && b.slipId === num) && b.score >= HIGH) notes.push(F.poemCloser(nameOf(b), b.slipId));
        }
      }
      // 矛盾時附上詩句最接近的候選（≥ 0.5）供參考，不預填。
      if (notes.length) return out('conflict', tid, null, near(all), notes);
      // 沒有矛盾，還要至少一項該籤系線索：標記相符、詩句 ≥ 0.8、籤系名稱。
      const seen = { mark: markAgrees === true, poem: poemAgrees, label: hint === tid ? label : '' };
      if (!seen.mark && !seen.poem && !seen.label) return out('conflict', null, null, [], [N.onlyNumber(names(B.filter(x => num <= x.count)))]);
      return out('consistent', tid, num, [], [N.consistent(num, seen, t.name, F.markName[mk])]);
    }
    // 4. 沒籤號
    // 4a. 沒詩句、只有標記（對得上某一首）：對應的那一首僅供參考，不預填。
    if (!hasLines) {
      const cands = [], notes = [];
      if (byGanzhi) { cands.push({ tradition: '60jiazi', slipId: byGanzhi.id, score: null }); notes.push(N.ganzhiOnly(read.ganzhi, T('60jiazi').name, byGanzhi.id)); }
      if (byPalace) { cands.push({ tradition: 'guandi100', slipId: byPalace.id, score: null }); notes.push(N.palaceOnly(read.palace, T('guandi100').name, byPalace.id)); }
      if (cands.length > 1) notes.unshift(F.bothMarks(read.ganzhi, read.palace));
      return out('conflict', null, null, cands, notes);
    }
    // 4b. 有詩句：兩套共比；讀到標記或籤系名稱時交叉檢查，候選只留與之相符者。
    const all = scored();
    const best = all[0], bestName = nameOf(best);
    if (best.score >= HIGH) {
      const highs = all.filter(c => c.score >= HIGH);
      let kept = highs;
      const notes = [];
      if (read.ganzhi !== null) {
        if (!(best.tradition === '60jiazi' && byGanzhi && byGanzhi.id === best.slipId)) {
          notes.push(byGanzhi ? F.ganzhiPoem(read.ganzhi, bestName, best.slipId, byGanzhi.id) : F.ganzhiPoemInvalid(read.ganzhi, bestName, best.slipId));
        }
        kept = kept.filter(c => c.tradition === '60jiazi' && byGanzhi && c.slipId === byGanzhi.id);
      }
      if (read.palace !== null) {
        if (!(best.tradition === 'guandi100' && byPalace && byPalace.id === best.slipId)) {
          notes.push(byPalace ? F.palacePoem(read.palace, bestName, best.slipId, byPalace.id) : F.palacePoemInvalid(read.palace, bestName, best.slipId));
        }
        kept = kept.filter(c => c.tradition === 'guandi100' && byPalace && c.slipId === byPalace.id);
      }
      if (hint) {
        if (best.tradition !== hint) notes.push(F.labelPoem(label, T(hint).name, bestName, best.slipId));
        kept = kept.filter(c => c.tradition === hint);
      }
      if (notes.length) return out('conflict', null, null, highs.slice(0, MAX_CANDIDATES), notes);
      return out('poemMatch', null, null, kept.slice(0, MAX_CANDIDATES), [N.poemMatch(bestName, best.slipId)]);
    }
    if (best.score >= LOW) return out('conflict', null, null, near(all), [F.nearest(bestName, best.slipId)]);
    return out('other', null, null, [], [N.otherPoem(names(B)), N.otherFillUser]);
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

  // ── 辨識稿防禦檢查：前端自己的一份，規則與 canonical ggValidateOcr（tests/ai.tests.js 標準版）相同 ──
  // 回傳錯誤字串或 null。Worker 已驗證過，這裡再擋一次，避免舊版或異常的回應進到畫面。
  // schema 省略驗原 8 鍵；schema===2 驗 12 鍵（加 grade、matters、palace、slipTitle）。
  const OCR_KEYS = ['readable', 'slipNumber', 'ganzhi', 'lines', 'traditionLabel', 'temple', 'deity', 'unclear'];
  const OCR_KEYS_V2 = OCR_KEYS.concat(['grade', 'matters', 'palace', 'slipTitle']);
  const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const CTRL = /[\u0000-\u001F\u007F\u0085\u2028\u2029\u202A-\u202E\u2066-\u2069]/;
  function checkOcr(o, schema) {
    const v2 = schema === 2, KEYS = v2 ? OCR_KEYS_V2 : OCR_KEYS;
    const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
    const hasOwn = (x, k) => Object.prototype.hasOwnProperty.call(x, k);
    // 依碼點計字數；不得只有空白、不得含控制字元、換行類與 bidi 控制字元
    const isText = (v, max) => typeof v === 'string' && v.trim().length >= 1 && Array.from(v).length <= max && !CTRL.test(v);
    const textOrNull = (v, max) => v === null || isText(v, max);
    const isGanzhi = v => typeof v === 'string' && v.length === 2 && STEMS.indexOf(v[0]) >= 0 && BRANCHES.indexOf(v[1]) >= 0
      && STEMS.indexOf(v[0]) % 2 === BRANCHES.indexOf(v[1]) % 2;
    const textList = (v, max) => Array.isArray(v) && v.length <= (max || 8) && v.every(s => isText(s, 40));
    const isPalace = v => typeof v === 'string' && v.length === 2 && STEMS.indexOf(v[0]) >= 0 && STEMS.indexOf(v[1]) >= 0;
    if (!isObj(o) || !Object.keys(o).every(k => KEYS.indexOf(k) >= 0) || !KEYS.every(k => hasOwn(o, k))) return '辨識結果格式不對。';
    if (typeof o.readable !== 'boolean') return '辨識結果的可讀標記不對。';
    if (o.slipNumber !== null && (!Number.isInteger(o.slipNumber) || o.slipNumber < 1 || o.slipNumber > 200)) return '辨識結果的籤號不對。';
    if (o.ganzhi !== null && !isGanzhi(o.ganzhi)) return '辨識結果的干支不對。';
    if (!textList(o.lines)) return '辨識結果的詩句應為 0 到 8 列、每列 1 到 40 字。';
    if (!textOrNull(o.traditionLabel, 20) || !textOrNull(o.temple, 30) || !textOrNull(o.deity, 20)) return '辨識結果的籤系、廟名或神明名不對。';
    if (!textList(o.unclear)) return '辨識結果的看不清說明不對。';
    if (o.readable === false && o.lines.length !== 0) return '辨識結果標為讀不到，卻有詩句。';
    if (v2) {
      if (!textOrNull(o.grade, 8)) return '辨識結果的吉凶等第不對。';
      if (!textList(o.matters, 15)) return '辨識結果的事項判語應為 0 到 15 則、每則 1 到 40 字。';
      if (o.palace !== null && !isPalace(o.palace)) return '辨識結果的宮位不對。';
      if (!textOrNull(o.slipTitle, 20)) return '辨識結果的籤題不對。';
      if (o.readable === false && o.matters.length !== 0) return '辨識結果標為讀不到，卻有事項判語。';
    }
    return null;
  }

  // ── 照片：縮圖、旋轉、重新編碼成 JPEG（重新編碼即去掉 EXIF，含 GPS）──
  // 照片只在記憶體：不寫 localStorage、IndexedDB、sessionStorage 或任何快取；退路用的 object URL 用完就 revoke。
  const MAX_SIDE = 1600, MAX_BYTES = 1500000, QUALITY = [0.85, 0.7];
  const ROTATIONS = [0, 90, 180, 270];
  const EXIF_SIG = [0x45, 0x78, 0x69, 0x66, 0, 0]; // Exif\0\0

  // 依 JPEG 區段走到 SOS（FF DA）為止，找 APP1（FF E1）且內容以 Exif\0\0 起頭者。
  function hasExif(bytes) {
    if (!bytes || typeof bytes.length !== 'number' || bytes.length < 4 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) return false;
    let i = 2;
    while (i + 4 <= bytes.length) {
      if (bytes[i] !== 0xFF) return false;
      const m = bytes[i + 1];
      if (m === 0xFF) { i += 1; continue; } // 填充位元組
      if (m === 0xDA || m === 0xD9) return false; // 影像資料開始或檔尾：檔頭區段已走完
      if (m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { i += 2; continue; } // 沒有長度欄位的標記
      const len = (bytes[i + 2] << 8) | bytes[i + 3];
      if (len < 2) return false;
      if (m === 0xE1 && len >= 2 + EXIF_SIG.length && EXIF_SIG.every((b, k) => bytes[i + 4 + k] === b)) return true;
      i += 2 + len;
    }
    return false;
  }

  // 只讀檔頭取原始尺寸（JPEG 的 SOF、PNG 的 IHDR），不解碼像素。回 { w, h, swap } 或 null（讀不出來）。
  // swap：JPEG 的 EXIF 方向不是 1–4（解碼後寬高會對調，或讀不出方向），這時寧可不帶 resize。
  const be16 = (b, i) => (b[i] << 8) | b[i + 1];
  const be32 = (b, i) => b[i] * 0x1000000 + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
  function exifOrientation(b, start, end) {
    const t = start + 6; // TIFF 檔頭（Exif\0\0 之後）
    if (t + 8 > end) return 0;
    const le = b[t] === 0x49 && b[t + 1] === 0x49;
    if (!le && !(b[t] === 0x4D && b[t + 1] === 0x4D)) return 0;
    const u16 = i => le ? b[i] | (b[i + 1] << 8) : be16(b, i);
    const u32 = i => le ? b[i] + (b[i + 1] << 8) + (b[i + 2] << 16) + b[i + 3] * 0x1000000 : be32(b, i);
    const ifd = t + u32(t + 4);
    if (ifd + 2 > end) return 0;
    const n = u16(ifd);
    for (let k = 0; k < n; k++) {
      const e = ifd + 2 + k * 12;
      if (e + 12 > end) return 0;
      if (u16(e) === 0x0112) return u16(e + 8);
    }
    return 1; // 沒有方向欄位＝正常方向
  }
  async function probeSize(blob) {
    let b;
    try { b = new Uint8Array(await blob.slice(0, 256 * 1024).arrayBuffer()); } catch (e) { return null; }
    if (b.length >= 24 && be32(b, 0) === 0x89504E47 && be32(b, 12) === 0x49484452) {
      const w = be32(b, 16), h = be32(b, 20);
      return w > 0 && h > 0 ? { w, h, swap: false } : null;
    }
    if (b.length < 4 || b[0] !== 0xFF || b[1] !== 0xD8) return null;
    let i = 2, orient = 1;
    while (i + 4 <= b.length) {
      if (b[i] !== 0xFF) return null;
      const m = b[i + 1];
      if (m === 0xFF) { i += 1; continue; }
      if (m === 0xDA || m === 0xD9) return null;
      if (m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { i += 2; continue; }
      const len = be16(b, i + 2);
      if (len < 2) return null;
      if (m === 0xE1 && EXIF_SIG.every((x, k) => b[i + 4 + k] === x)) {
        orient = exifOrientation(b, i + 4, Math.min(b.length, i + 2 + len));
      }
      // SOF0–SOF15；C4（DHT）、C8、CC（DAC）不是 SOF。
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
        if (i + 9 > b.length) return null;
        const h = be16(b, i + 5), w = be16(b, i + 7);
        return w > 0 && h > 0 ? { w, h, swap: !(orient >= 1 && orient <= 4) } : null;
      }
      i += 2 + len;
    }
    return null;
  }

  // 解碼：先用 createImageBitmap，失敗退回 <img>＋object URL。回傳 { src, w, h, close } 或 null；close() 釋放資源（含 revoke）。
  // 檔頭讀得出尺寸、長邊超過 1600、且方向不會讓寬高對調時，先帶 resize 直接解碼成縮小版，省下整張大圖的記憶體；
  // resize 失敗（瀏覽器不支援等）再不帶 resize 解碼一次。
  async function decodeImage(blob, size) {
    if (typeof createImageBitmap === 'function') {
      const tries = [];
      if (size && !size.swap && Math.max(size.w, size.h) > MAX_SIDE) {
        const s = MAX_SIDE / Math.max(size.w, size.h);
        tries.push({ resizeWidth: Math.max(1, Math.round(size.w * s)), resizeHeight: Math.max(1, Math.round(size.h * s)), resizeQuality: 'high' });
      }
      tries.push(undefined);
      for (const opt of tries) {
        try {
          const b = opt ? await createImageBitmap(blob, opt) : await createImageBitmap(blob);
          if (b && b.width > 0 && b.height > 0) return { src: b, w: b.width, h: b.height, close: () => { if (b.close) b.close(); } };
          if (b && b.close) b.close();
        } catch (e) { /* 換下一種解碼方式 */ }
      }
    }
    const url = URL.createObjectURL(blob);
    const release = () => URL.revokeObjectURL(url);
    try {
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
      if (!img.naturalWidth || !img.naturalHeight) { release(); return null; }
      return { src: img, w: img.naturalWidth, h: img.naturalHeight, close: release };
    } catch (e) { release(); return null; }
  }
  const toJpeg = (canvas, q) => new Promise(res => {
    try { canvas.toBlob(b => res(b || null), 'image/jpeg', q); } catch (e) { res(null); }
  });
  function toBase64(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }

  // prepare(blob, rotation) → Promise<{ok:true, data:<base64>, width, height, bytes} | {ok:false, error}>；不丟錯。
  // 長邊最多 1600px（不放大）、順時針旋轉 0／90／180／270、JPEG 品質 0.85，超過 1,500,000 bytes 改 0.7 再試，仍超過回錯誤。
  // opts.maxBytes 只給測試用（模擬照片太大），正式呼叫不帶；只能把上限調低，比 MAX_BYTES 大的值不採用。
  async function prepare(blob, rotation, opts) {
    const E = GG.PHOTO_TEXT.errors;
    const rot = rotation === undefined ? 0 : rotation;
    if (ROTATIONS.indexOf(rot) < 0) return { ok: false, error: E.rotation };
    const max = opts && opts.maxBytes > 0 ? Math.min(opts.maxBytes, MAX_BYTES) : MAX_BYTES;
    if (typeof Blob === 'undefined' || !(blob instanceof Blob) || !blob.size) return { ok: false, error: E.decode };
    const size = await probeSize(blob);
    const img = await decodeImage(blob, size);
    if (!img) return { ok: false, error: size && Math.max(size.w, size.h) > MAX_SIDE ? E.decodeLarge : E.decode };
    let canvas = null;
    try {
      const scale = Math.min(1, MAX_SIDE / Math.max(img.w, img.h));
      const w = Math.max(1, Math.round(img.w * scale)), h = Math.max(1, Math.round(img.h * scale));
      const turn = rot === 90 || rot === 270;
      canvas = document.createElement('canvas');
      canvas.width = turn ? h : w; canvas.height = turn ? w : h;
      const g = canvas.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height); // 透明底（PNG）轉 JPEG 時不變黑
      g.translate(canvas.width / 2, canvas.height / 2);
      g.rotate(rot * Math.PI / 180);
      g.drawImage(img.src, -w / 2, -h / 2, w, h);
      for (const q of QUALITY) {
        const out = await toJpeg(canvas, q);
        if (!out) return { ok: false, error: E.decode };
        if (out.size > max) continue;
        const bytes = new Uint8Array(await out.arrayBuffer());
        // 自檢：必須是 JPEG（FF D8）且沒有 EXIF，否則不送。
        if (bytes[0] !== 0xFF || bytes[1] !== 0xD8 || hasExif(bytes)) return { ok: false, error: E.decode };
        return { ok: true, data: toBase64(bytes), width: canvas.width, height: canvas.height, bytes: bytes.length };
      }
      return { ok: false, error: E.tooLarge };
    } catch (e) {
      return { ok: false, error: E.decode };
    } finally {
      img.close();
      if (canvas) { canvas.width = 0; canvas.height = 0; }
    }
  }

  GG.photo = { VARIANTS, LABEL_HINTS, normalize, similarity, rank, match, diffChars,
    checkOcr, hasExif, prepare, MAX_SIDE, MAX_BYTES, QUALITY };
})();
