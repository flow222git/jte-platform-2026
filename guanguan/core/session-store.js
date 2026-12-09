// 席紀錄存取：只存本機。沒有改 plannedMethods 的方法；合參只能追加。
// 讀寫、壞檔備份與 blocked 防呆沿用 store.js 的 backing，不另寫一份。
(() => {
  const GG = window.GG = window.GG || {};
  const { backing, isRecord, copy } = GG.store;

  function create(storage, key) {
    const b = backing(storage, key || 'guanguan_sessions_v1');
    const { load, save } = b;
    const find = (l, id) => l.find(x => isRecord(x) && x.id === id);

    return {
      persistent: b.persistent,
      list() { return copy(load().filter(isRecord)).sort((a, c) => String(c.createdAt).localeCompare(String(a.createdAt))); },
      get(id) { const r = find(load(), id); return r ? copy(r) : null; },
      add(session) {
        const l = load();
        if (b.isBlocked()) return b.blockedResult();
        if (l.some(x => x && x.id === session.id)) return { ok: false, error: 'duplicate id' };
        l.push(copy(session));
        return save(l);
      },
      // 只接受 next() 指定的方法；同一則問事也不能占兩個位置。全部占完自動標 complete。
      attachReading(sessionId, readingId, methodId) {
        const l = load();
        if (b.isBlocked()) return b.blockedResult();
        const s = find(l, sessionId);
        if (!s) return { ok: false, error: 'not found' };
        if (typeof readingId !== 'string' || !readingId) return { ok: false, error: 'bad reading id' };
        const nx = GG.session.next(s);
        if (!nx) return { ok: false, error: 'complete' };
        if (nx.id !== methodId) return { ok: false, error: 'wrong method' };
        if (s.readingIds.indexOf(readingId) >= 0) return { ok: false, error: 'duplicate reading' };
        s.readingIds = s.readingIds.concat([readingId]);
        if (!GG.session.next(s)) s.status = 'complete';
        return save(l);
      },
      // 起卦開始紀錄：六爻第一爻顯示時、席內每次求籤時追加一筆，只增不減；只接受 next() 指定的方法，席完成後不再接受。
      // 選填 number（求籤抽到的籤號）與 tradition（該筆籤系 id）：籤號範圍依籤系，number 是 1 到該籤系首數的整數才存
      // （首數取 GG.qian.traditions()，core/qian.js 與籤詩資料檔須先載入）；其他值、沒帶或不認得的籤系丟棄號碼，但這一筆照記（次數不能因格式問題少算）。
      // 籤系不另存進這一筆：席的計畫（plannedMethods）已記下籤系。
      addCastStart(sessionId, entry) {
        const e = entry || {};
        const l = load();
        if (b.isBlocked()) return b.blockedResult();
        const s = find(l, sessionId);
        if (!s) return { ok: false, error: 'not found' };
        const nx = GG.session.next(s);
        if (!nx || s.status === 'complete') return { ok: false, error: 'complete' };
        if (nx.id !== e.methodId) return { ok: false, error: 'wrong method' };
        const item = { methodId: nx.id, at: e.at || new Date().toISOString() };
        const t = GG.qian.traditions().find(x => x.id === e.tradition);
        if (t && Number.isInteger(e.number) && e.number >= 1 && e.number <= t.count) item.number = e.number;
        s.castStarts = (Array.isArray(s.castStarts) ? s.castStarts : []).concat([item]);
        return save(l);
      },
      // 合參只能追加，且席要完整（每個計畫方法都已占位）才行。
      // 選填 art（合參贈圖 { id, why }）：經 GG.ai.cleanArt 合格才存（core/ai.js、data/art.js 須先載入，沒載入就不存）；
      // 不合格只丟掉 art，這則合參照存；沒有 art 就不寫這個鍵。
      addSynthesis(sessionId, entry) {
        const e = entry || {};
        const text = String(e.text || '').trim();
        if (!text) return { ok: false, error: 'empty' };
        const l = load();
        if (b.isBlocked()) return b.blockedResult();
        const s = find(l, sessionId);
        if (!s) return { ok: false, error: 'not found' };
        if (s.status !== 'complete') return { ok: false, error: 'incomplete' };
        const item = { at: e.at || new Date().toISOString(), model: String(e.model || ''), text };
        const art = e.art !== undefined && GG.ai && GG.ai.cleanArt ? GG.ai.cleanArt(e.art) : null;
        if (art) item.art = art;
        s.synthesis = (Array.isArray(s.synthesis) ? s.synthesis : []).concat([item]);
        return save(l);
      },
      // 只刪席本身；問事紀錄在另一個 store，不動。
      remove(id) {
        const l = load();
        if (b.isBlocked()) return b.blockedResult();
        const n = l.filter(x => !(isRecord(x) && x.id === id));
        if (n.length === l.length) return { ok: false, error: 'not found' };
        return save(n);
      },
      exportJSON() {
        return JSON.stringify({ app: 'guanguan', schema: 1, exportedAt: new Date().toISOString(), sessions: load() }, null, 2);
      }
    };
  }
  GG.sessionStore = { create };
})();
