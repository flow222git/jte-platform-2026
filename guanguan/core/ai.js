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
  const hexRef = n => { const h = GG.hex.byNumber(n); return { number: h.number, name: h.name, fullName: h.fullName }; };

  function buildRequest(r) {
    const trace = r.ruleTrace;
    const meta = GG.rules.ZHUXI_V1_META.find(m => m.id === trace.ruleId);
    const moving = (r.movingLines || []).slice();
    const question = clip(String(r.question || '').trim(), LIMIT.question);
    let seen = false;
    const readings = trace.readings.slice(0, 2).map(x => {
      const t = GG.hex.text(x.hex, x.kind, x.position);
      const h = GG.hex.byNumber(x.hex);
      const st = h.provenance && h.provenance.original && h.provenance.original.status;
      const primary = !!x.primary && !seen;
      if (primary) seen = true;
      return {
        hexName: h.name,
        label: t.label,
        role: x.role === '貞' || x.role === '悔' ? x.role : null,
        primary,
        original: clip(t.original, LIMIT.original),
        literal: clip(t.literal, LIMIT.literal),
        textStatus: STATUS.indexOf(st) >= 0 ? st : 'pending'
      };
    });
    return {
      question,
      cast: {
        primary: hexRef(r.primaryHex),
        changed: moving.length && r.changedHex ? hexRef(r.changedHex) : null,
        movingLines: moving,
        ruleId: trace.ruleId,
        ruleText: clip(meta ? meta.text : '', LIMIT.ruleText)
      },
      readings,
      // 依問題重算，不只信存檔裡的 riskFlags（舊紀錄字表較短）。
      riskFlags: GG.risk.flags(r.question).slice(0, LIMIT.flags).map(f => clip(f, LIMIT.flag))
    };
  }

  // → Promise<{ok:true, text, model} | {ok:false, error, status?}>；不丟錯。
  async function interpret(r, fetchImpl, opts) {
    const f = fetchImpl || (typeof fetch === 'function' ? fetch.bind(window) : null);
    const o = Object.assign({ timeoutMs: TIMEOUT_MS, endpoint: GG.CONFIG.aiEndpoint }, opts);
    let body;
    try { body = JSON.stringify(buildRequest(r)); }
    catch (e) { return { ok: false, error: MSG[400] }; }
    if (!f) return { ok: false, error: MSG.network };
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
  GG.ai = { buildRequest, interpret, clip, LIMIT, MSG };
})();
