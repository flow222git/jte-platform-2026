// 紀錄層：只存本機。沒有改寫原判讀的方法；追記只能追加。
(() => {
  const GG = window.GG = window.GG || {};
  function memoryStorage() {
    const m = {};
    return {
      getItem: k => (k in m ? m[k] : null),
      setItem: (k, v) => { m[k] = String(v); },
      removeItem: k => { delete m[k]; },
      keys: () => Object.keys(m)
    };
  }
  function defaultStorage() {
    try {
      const ls = window.localStorage;
      ls.setItem('__gg_probe', '1'); ls.removeItem('__gg_probe');
      return { storage: ls, persistent: true };
    } catch (e) {
      return { storage: memoryStorage(), persistent: false };
    }
  }
  const copy = x => JSON.parse(JSON.stringify(x));
  // 只有「物件且 id 是字串」的元素算一筆紀錄；其他元素讀取時略過，寫回時原樣保留。
  const isRecord = x => !!x && typeof x === 'object' && typeof x.id === 'string';
  const BLOCKED = { ok: false, error: '紀錄檔損壞且無法備份，為避免覆蓋已停止寫入' };
  const REVIEW_OUTCOMES = ['hit', 'miss', 'unclear'];
  const errText = e => String(e && (e.name ? e.name + ': ' : '') + (e.message || e) || e);

  // 共用的存取底層（讀、寫、壞檔備份、blocked 防呆）。問事與席兩種 store 共用，不各寫一份。
  function backing(storage, key) {
    let persistent = true;
    if (!storage) { const d = defaultStorage(); storage = d.storage; persistent = d.persistent; }
    // 壞掉的存檔備份失敗時設為 true：原檔留著，這個 store 之後一律拒絕寫入，避免蓋掉。
    let blocked = false;

    function load() {
      const raw = storage.getItem(key);
      if (raw == null) return [];
      try {
        const v = JSON.parse(raw);
        if (Array.isArray(v)) return v;
        throw new Error('not an array');
      } catch (e) {
        try { storage.setItem(key + '_corrupt_' + Date.now(), raw); }
        catch (e2) { blocked = true; return []; }
        try { storage.removeItem(key); } catch (e3) {}
        return [];
      }
    }
    function save(list) {
      try { storage.setItem(key, JSON.stringify(list)); return { ok: true }; }
      catch (e) { return { ok: false, error: errText(e) }; }
    }
    function clear() {
      load();
      if (blocked) return copy(BLOCKED);
      try { storage.removeItem(key); return { ok: true }; }
      catch (e) { return { ok: false, error: errText(e) }; }
    }
    return { persistent, load, save, clear, isBlocked: () => blocked, blockedResult: () => copy(BLOCKED) };
  }

  function create(storage, key) {
    key = key || GG.CONFIG.storageKey;
    const b = backing(storage, key);
    const { persistent, load, save } = b;
    const blockedNow = () => b.isBlocked();
    return {
      persistent,
      list() { return copy(load().filter(isRecord)).sort((a, b) => String(b.castAt).localeCompare(String(a.castAt))); },
      get(id) { const r = load().find(x => isRecord(x) && x.id === id); return r ? copy(r) : null; },
      add(reading) {
        const l = load();
        if (blockedNow()) return b.blockedResult();
        if (l.some(x => x && x.id === reading.id)) return { ok: false, error: 'duplicate id' };
        l.push(copy(reading));
        return save(l);
      },
      addFollowup(id, text, at) {
        const t = String(text || '').trim();
        if (!t) return { ok: false, error: 'empty' };
        const l = load();
        if (blockedNow()) return b.blockedResult();
        const r = l.find(x => isRecord(x) && x.id === id);
        if (!r) return { ok: false, error: 'not found' };
        r.followups = (r.followups || []).concat([{ at: at || new Date().toISOString(), text: t }]);
        return save(l);
      },
      // AI 解讀只能追加；不改原判讀與其他欄位。
      addAiReading(id, entry) {
        const e = entry || {};
        const text = String(e.text || '').trim();
        if (!text) return { ok: false, error: 'empty' };
        const l = load();
        if (blockedNow()) return b.blockedResult();
        const r = l.find(x => isRecord(x) && x.id === id);
        if (!r) return { ok: false, error: 'not found' };
        const item = { at: e.at || new Date().toISOString(), model: String(e.model || ''), text };
        // 2b-2：Worker 回應說這則有參考「你和這件事」標出的爻，才存下記號（只認 true）
        if (e.yongshen === true) item.yongshen = true;
        r.aiReadings = (Array.isArray(r.aiReadings) ? r.aiReadings : []).concat([item]);
        return save(l);
      },
      // 回顧只能追加：應驗 hit／未應驗 miss／無法判定 unclear，備註選填（最多 300 字）。
      addReview(id, entry) {
        const e = entry || {};
        if (REVIEW_OUTCOMES.indexOf(e.outcome) < 0) return { ok: false, error: 'bad outcome' };
        const l = load();
        if (blockedNow()) return b.blockedResult();
        const r = l.find(x => isRecord(x) && x.id === id);
        if (!r) return { ok: false, error: 'not found' };
        const item = { at: e.at || new Date().toISOString(), outcome: e.outcome, note: String(e.note || '').trim().slice(0, 300) };
        r.reviews = (Array.isArray(r.reviews) ? r.reviews : []).concat([item]);
        return save(l);
      },
      // 補排盤（2a 以前的紀錄）：只能寫一次，且原紀錄沒有 najia 時才行；不碰其他欄位。
      addNajiaBackfill(id, entry) {
        const e = entry || {};
        const nj = e.najia;
        if (!nj || typeof nj !== 'object' || !Array.isArray(nj.lines) || nj.lines.length !== 6) return { ok: false, error: 'bad najia' };
        const l = load();
        if (blockedNow()) return b.blockedResult();
        const r = l.find(x => isRecord(x) && x.id === id);
        if (!r) return { ok: false, error: 'not found' };
        if (r.najia || r.najiaBackfill) return { ok: false, error: 'exists' };
        r.najiaBackfill = { at: e.at || new Date().toISOString(), najia: copy(nj) };
        return save(l);
      },
      // 起卦後補標「你和這件事」（2b）：只能一次，起卦前已選（yongshen）或已補標都拒絕；不碰其他欄位。
      // choice 由 GG.yongshen.validChoice 驗；result 是呼叫端算好的 resolve 快照（沒有排盤時可為 null），照存不重算。
      addYongshenBackfill(id, entry) {
        const e = entry || {};
        const ys = GG.yongshen;
        if (!ys || !ys.validChoice(e.choice)) return { ok: false, error: 'invalid' };
        const l = load();
        if (blockedNow()) return b.blockedResult();
        const r = l.find(x => isRecord(x) && x.id === id);
        if (!r) return { ok: false, error: 'not found' };
        if (r.yongshen || r.yongshenBackfill) return { ok: false, error: 'exists' };
        r.yongshenBackfill = { at: e.at || new Date().toISOString(), choice: ys.normalize(e.choice),
          result: e.result == null ? null : copy(e.result) };
        return save(l);
      },
      remove(id) {
        const l = load();
        if (blockedNow()) return b.blockedResult();
        const n = l.filter(x => !(isRecord(x) && x.id === id));
        if (n.length === l.length) return { ok: false, error: 'not found' };
        return save(n);
      },
      clear() { return b.clear(); },
      exportJSON() {
        return JSON.stringify({ app: 'guanguan', schema: 1, exportedAt: new Date().toISOString(), readings: load() }, null, 2);
      }
    };
  }
  GG.store = { create, memoryStorage, backing, isRecord, copy };
})();
