// AI 解讀：依 2.2 契約組請求、呼叫 Worker。純邏輯，不碰 DOM；只在使用者按下按鈕時由 app.js 呼叫。
(() => {
  const GG = window.GG = window.GG || {};
  const LIMIT = { question: 300, ruleText: 200, original: 200, literal: 400, flags: 20, flag: 10 };
  const TIMEOUT_MS = 60000;
  const STATUS = ['verified', 'disputed', 'pending'];
  const MSG = {
    400: '資料格式不符',
    403: '來源不被允許',
    429: '今天的解讀次數已用完',
    other: '服務暫時無法回應',
    network: '連不上解讀服務',
    timeout: '等候逾時，服務暫時無法回應',
    empty: '服務沒有回傳解讀內容'
  };

  // 依 UTF-16 長度截斷（與 Worker 的 .length 一致），超過時以「…」收尾，不切斷代理對。
  function clip(s, max) {
    s = String(s == null ? '' : s);
    if (s.length <= max) return s;
    let t = s.slice(0, max - 1);
    const c = t.charCodeAt(t.length - 1);
    if (c >= 0xd800 && c <= 0xdbff) t = t.slice(0, -1);
    return t + '…';
  }
  // 納甲排盤事實（設計文件 2a 第 6 節）：只從紀錄存下的快照照抄契約欄位，不重算、不判讀。
  // 有 najia 用 najia，否則用事後補排的 najiaBackfill.najia；四柱任一缺漏就整段不送。
  function najiaFacts(r) {
    const src = r.najia || (r.najiaBackfill && r.najiaBackfill.najia);
    if (!src || !src.pillars || !src.palace || !Array.isArray(src.lines) || src.lines.length !== 6) return null;
    const P = src.pillars;
    const pillars = { year: P.year, month: P.month, day: P.day, hour: P.hour };
    if (Object.keys(pillars).some(k => typeof pillars[k] !== 'string')) return null;
    const out = {
      pillars,
      monthBranch: P.monthBranch, dayStem: P.dayStem, dayBranch: P.dayBranch,
      voidBranches: (src.voidBranches || []).slice(0, 2),
      ziRule: P.ziRule || r.ziRule,
      timezone: P.timeZone || r.timezone,
      palace: { name: src.palace.name, element: src.palace.element, generation: src.palace.generation },
      lines: src.lines.map(x => {
        const o = { position: x.position, spirit: x.spirit, relative: x.relative, stem: x.stem, branch: x.branch,
          element: x.element, shi: !!x.shi, ying: !!x.ying, moving: !!x.moving };
        if (x.moving && x.changed) {
          o.changed = { stem: x.changed.stem, branch: x.changed.branch, element: x.changed.element, relative: x.changed.relative };
        }
        return o;
      })
    };
    if (Array.isArray(src.hidden) && src.hidden.length) {
      out.hidden = src.hidden.slice(0, 6).map(h => ({ position: h.position, relative: h.relative, stem: h.stem,
        branch: h.branch, element: h.element, flyingRelative: h.flyingRelative }));
    }
    return out;
  }
  const hexRef = n => { const h = GG.hex.byNumber(n); return { number: h.number, name: h.name, fullName: h.fullName }; };

  // 一則經文讀法：六爻與梅花共用，欄位與送給 Worker 的 readings 項目相同。
  function readingFact(hex, kind, position, role, isPrimary) {
    const t = GG.hex.text(hex, kind, position);
    const h = GG.hex.byNumber(hex);
    const st = h.provenance && h.provenance.original && h.provenance.original.status;
    return {
      hexName: h.name,
      label: t.label,
      role: role === '貞' || role === '悔' ? role : null,
      primary: !!isPrimary,
      original: clip(t.original, LIMIT.original),
      literal: clip(t.literal, LIMIT.literal),
      textStatus: STATUS.indexOf(st) >= 0 ? st : 'pending'
    };
  }

  // 六爻的 AI 事實（cast、readings、選配 najia）：buildRequest 與 GG.methods.aiFacts 共用。
  function liuyaoFacts(r) {
    const trace = r.ruleTrace;
    const meta = GG.rules.ZHUXI_V1_META.find(m => m.id === trace.ruleId);
    const moving = (r.movingLines || []).slice();
    let seen = false;
    const readings = trace.readings.slice(0, 2).map(x => {
      const primary = !!x.primary && !seen;
      if (primary) seen = true;
      return readingFact(x.hex, x.kind, x.position, x.role, primary);
    });
    const out = {
      cast: {
        primary: hexRef(r.primaryHex),
        changed: moving.length && r.changedHex ? hexRef(r.changedHex) : null,
        movingLines: moving,
        ruleId: trace.ruleId,
        ruleText: clip(meta ? meta.text : '', LIMIT.ruleText)
      },
      readings
    };
    // 排盤事實只在 CONFIG.aiSendNajia 開啟時送。舊版 Worker 會忽略不認得的頂層欄位（照常 200、只是沒有 <chart>），
    // 所以要先部署 Worker，開旗標才有效果；Worker 只在 najia 內部嚴格拒收不認得的欄位，
    // 因此日後 najia 新增欄位，一律先上 Worker 再上前端。
    if (GG.CONFIG && GG.CONFIG.aiSendNajia === true) {
      const nj = najiaFacts(r);
      if (nj) out.najia = nj;
    }
    return out;
  }

  function buildRequest(r) {
    const question = clip(String(r.question || '').trim(), LIMIT.question);
    const f = liuyaoFacts(r);
    const req = {
      question,
      cast: f.cast,
      readings: f.readings,
      // 依問題重算，不只信存檔裡的 riskFlags（舊紀錄字表較短）。
      riskFlags: GG.risk.flags(r.question).slice(0, LIMIT.flags).map(x => clip(x, LIMIT.flag))
    };
    if (f.najia) req.najia = f.najia;
    return req;
  }

  // → Promise<{ok:true, text, model, chartDropped?} | {ok:false, error, status?, chartDropped?}>；不丟錯。
  // 帶了 najia 卻被 Worker 以 400 擋下時，拿掉 najia 重送一次（以重送結果為準），避免壞掉的排盤快照擋住解讀；
  // 這時結果帶 chartDropped: true，畫面據此說明 AI 這次沒有讀到排盤。
  async function interpret(r, fetchImpl, opts) {
    const f = fetchImpl || (typeof fetch === 'function' ? fetch.bind(window) : null);
    const o = Object.assign({ timeoutMs: TIMEOUT_MS, endpoint: GG.CONFIG.aiEndpoint }, opts);
    let req, body;
    try { req = buildRequest(r); body = JSON.stringify(req); }
    catch (e) { return { ok: false, error: MSG[400] }; }
    if (!f) return { ok: false, error: MSG.network };
    const first = await send(f, o, body);
    if (first.ok || first.status !== 400 || !req.najia) return first;
    delete req.najia;
    return Object.assign(await send(f, o, JSON.stringify(req)), { chartDropped: true });
  }

  async function send(f, o, body) {
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    let timedOut = false, timer;
    const timeout = new Promise(res => {
      timer = setTimeout(() => { timedOut = true; if (ctrl) ctrl.abort(); res(null); }, o.timeoutMs);
    });
    try {
      const res = await Promise.race([
        f(o.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal: ctrl ? ctrl.signal : undefined }),
        timeout
      ]);
      if (timedOut || !res) return { ok: false, error: MSG.timeout };
      if (res.status !== 200) return { ok: false, status: res.status, error: MSG[res.status] || MSG.other };
      let data = null;
      try { data = await res.json(); } catch (e) { data = null; }
      if (timedOut) return { ok: false, error: MSG.timeout };
      const text = data && typeof data.reading === 'string' ? data.reading.trim() : '';
      if (!text) return { ok: false, status: 200, error: MSG.empty };
      return { ok: true, text, model: data && typeof data.model === 'string' ? data.model : '' };
    } catch (e) {
      return { ok: false, error: timedOut ? MSG.timeout : MSG.network };
    } finally {
      clearTimeout(timer);
    }
  }
  GG.ai = { buildRequest, interpret, clip, LIMIT, MSG, liuyaoFacts, readingFact };
})();
