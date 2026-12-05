// 六爻「你和這件事」取用神（yongshen-v1）：由納甲盤與使用者的選擇，算出看哪一爻、和世爻是生是剋。純函式，無 DOM。
// 規則與文案一律查 GG.YONGSHEN（guanguan/data/yongshen.js），不在這裡另寫一份；五行生剋查 GG.NAJIA_TABLES。
// 只做第一版的確定性步驟（設計文件 §4 §5）：找爻（本卦→變爻→伏神）、兩現取捨（持世→唯一動爻→全部標出）、五行生剋。
// 旺衰、旬空、月破、伏神得出與否都不判斷；分不出來就全部列出，不用爻位默默挑一爻。
//
// choice 的形狀：
//   { who:'self',  topic:'love'|'job'|'exam'|'money'|'health', detail? }   love→'m'|'f'|'x'；job→'position'|'income'；exam→'score'|'rank'
//   { who:'other', topic:'elder'|'peer'|'friend'|'junior'|'pet'|'spouse'|'outsider', detail? }   只有 spouse 要 detail（'m'|'f'|'x'）
//   { who:'party' }
//   detail 為 null／undefined 視同沒給；多出其他鍵一律不合法。
(() => {
  const GG = window.GG = window.GG || {};
  const Y = () => GG.YONGSHEN;
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const KEYS = ['who', 'topic', 'detail'];

  // 選項樹 → 規則 id。job+income 與 money 同一條（問的都是收入）。
  const SELF_RULE = {
    love: { m: 'YS-LOVE-M', f: 'YS-LOVE-F', x: 'YS-LOVE-X' },
    job: { position: 'YS-JOB', income: 'YS-MONEY' },
    exam: { score: 'YS-EXAM-SCORE', rank: 'YS-EXAM-RANK' },
    money: 'YS-MONEY',
    health: 'YS-HEALTH'
  };
  const OTHER_RULE = {
    elder: 'YS-KIN-ELDER', peer: 'YS-KIN-PEER', friend: 'YS-KIN-FRIEND', junior: 'YS-KIN-JUNIOR', pet: 'YS-KIN-PET',
    spouse: { m: 'YS-KIN-SPOUSE-M', f: 'YS-KIN-SPOUSE-F', x: 'YS-KIN-SPOUSE-X' },
    outsider: 'YS-OUTSIDER'
  };

  // 合法的選擇 → 正規化後的複本（只留有值的鍵）；不合法或不完整 → null
  function normalize(choice) {
    if (!choice || typeof choice !== 'object' || Array.isArray(choice)) return null;
    if (!Object.keys(choice).every(k => KEYS.indexOf(k) >= 0)) return null;
    const detail = choice.detail == null ? null : choice.detail;
    if (choice.who === 'party') {
      return choice.topic == null && detail === null ? { who: 'party' } : null;
    }
    const table = choice.who === 'self' ? SELF_RULE : choice.who === 'other' ? OTHER_RULE : null;
    if (!table || typeof choice.topic !== 'string' || !own(table, choice.topic)) return null;
    const node = table[choice.topic];
    if (typeof node === 'string') return detail === null ? { who: choice.who, topic: choice.topic } : null;
    if (typeof detail !== 'string' || !own(node, detail)) return null;
    return { who: choice.who, topic: choice.topic, detail };
  }
  function ruleIdOf(choice) {
    const c = normalize(choice);
    if (!c) return null;
    if (c.who === 'party') return 'YS-PARTY';
    const node = (c.who === 'self' ? SELF_RULE : OTHER_RULE)[c.topic];
    return typeof node === 'string' ? node : node[c.detail];
  }
  const validChoice = choice => ruleIdOf(choice) !== null;
  // 規則或通則（YS-ABSENT、YS-MULTI）；找不到回 null（例如舊紀錄的規則已改版）
  function ruleOf(id) {
    const d = Y();
    if (!d || typeof id !== 'string') return null;
    const r = d.rules.find(x => x.id === id);
    if (r) return r;
    const g = Object.keys(d.general).map(k => d.general[k]).find(x => x.id === id);
    return g || null;
  }

  // 世爻五行對用神五行。用神就是世爻本身（本卦同一爻）時不算生剋，記 chiShi。
  function relationOf(shi, c) {
    const tb = GG.NAJIA_TABLES;
    if (c.where === 'primary' && c.position === shi.position) return 'chiShi';
    if (c.element === shi.element) return 'biHe';
    if (tb.elementGenerates[c.element] === shi.element) return 'yongShengShi';
    if (tb.elementGenerates[shi.element] === c.element) return 'shiShengYong';
    if (tb.elementOvercomes[c.element] === shi.element) return 'yongKeShi';
    if (tb.elementOvercomes[shi.element] === c.element) return 'shiKeYong';
    throw new Error('yongshen：五行 ' + shi.element + '、' + c.element + ' 無生剋關係');
  }
  // 變爻與伏神不是卦上那一爻本身，moving／shi／ying 一律 false（位置上的世應另看 najia.lines）
  const fromLine = l => ({ where: 'primary', position: l.position, relative: l.relative, stem: l.stem, branch: l.branch,
    element: l.element, moving: !!l.moving, shi: !!l.shi, ying: !!l.ying });
  const fromChanged = l => ({ where: 'changed', position: l.position, relative: l.changed.relative, stem: l.changed.stem,
    branch: l.changed.branch, element: l.changed.element, moving: false, shi: false, ying: false });
  const fromHidden = h => ({ where: 'hidden', position: h.position, relative: h.relative, stem: h.stem, branch: h.branch,
    element: h.element, moving: false, shi: false, ying: false });

  function resolve(najia, choice) {
    if (!najia || typeof najia !== 'object' || !Array.isArray(najia.lines) || najia.lines.length !== 6) return null;
    const c = normalize(choice);
    if (!c) return null;
    const ruleId = ruleIdOf(c);
    const rule = ruleOf(ruleId);
    if (!rule) return null;
    const lines = najia.lines;
    const shiLine = lines.find(l => l && l.shi);
    if (!shiLine) return null;
    const shi = { position: shiLine.position, relative: shiLine.relative, element: shiLine.element };
    const target = { kind: rule.target.kind, relative: rule.target.kind === 'relative' ? rule.target.relative : null };
    const trace = [{ ruleId, step: 'rule', input: { choice: Object.assign({}, c) }, output: { target: Object.assign({}, target) } }];

    // 找爻：本卦 → 動爻變出來的爻 → 伏神（YS-ABSENT）
    let found = 'none', candidates = [];
    if (target.kind === 'shi') {
      found = 'primary'; candidates = [fromLine(shiLine)];
    } else if (target.kind === 'ying') {
      const y = lines.find(l => l && l.ying);
      if (y) { found = 'primary'; candidates = [fromLine(y)]; }
    } else {
      const rel = target.relative;
      const prim = lines.filter(l => l && l.relative === rel);
      const chg = lines.filter(l => l && l.moving && l.changed && l.changed.relative === rel);
      const hid = (Array.isArray(najia.hidden) ? najia.hidden : []).filter(h => h && h.relative === rel);
      if (prim.length) { found = 'primary'; candidates = prim.map(fromLine); }
      else if (chg.length) { found = 'changed'; candidates = chg.map(fromChanged); }
      else if (hid.length) { found = 'hidden'; candidates = hid.map(fromHidden); }
    }
    candidates.sort((a, b) => a.position - b.position);
    trace.push({ ruleId: found === 'primary' ? ruleId : 'YS-ABSENT', step: 'find',
      output: { found, positions: candidates.map(x => x.position) } });

    // 兩現以上取捨（YS-MULTI）：只在本卦上用持世、唯一動爻兩條；變爻、伏神多個時全部標出
    let pickedBy = null, picked = [];
    if (candidates.length === 1) { pickedBy = 'only'; picked = [candidates[0].position]; }
    else if (candidates.length > 1) {
      const shiOnes = found === 'primary' ? candidates.filter(x => x.shi) : [];
      const movingOnes = found === 'primary' ? candidates.filter(x => x.moving) : [];
      if (shiOnes.length === 1) { pickedBy = 'shi'; picked = [shiOnes[0].position]; }
      else if (movingOnes.length === 1) { pickedBy = 'moving'; picked = [movingOnes[0].position]; }
      else { pickedBy = 'all'; picked = candidates.map(x => x.position); }
    }
    trace.push({ ruleId: candidates.length > 1 ? 'YS-MULTI' : ruleId, step: 'pick', output: { found, pickedBy, picked: picked.slice() } });

    const relations = picked.map(p => {
      const cand = candidates.find(x => x.position === p);
      return { where: cand.where, position: p, type: relationOf(shi, cand) };
    });
    trace.push({ ruleId, step: 'relation', input: { shi: Object.assign({}, shi) }, output: relations.map(x => Object.assign({}, x)) });

    // 一起標的爻：只在本卦上找；找不到就不列
    const secondary = [];
    rule.secondary.forEach(s => {
      const hits = s.kind === 'ying' ? lines.filter(l => l && l.ying) : lines.filter(l => l && l.relative === s.relative);
      hits.forEach(l => {
        const cand = fromLine(l);
        secondary.push({ role: s.label, kind: s.kind, where: 'primary', position: l.position, relative: l.relative,
          element: l.element, relation: relationOf(shi, cand) });
      });
    });

    return {
      ruleSetVersion: Y().version,
      choice: c,
      ruleId,
      target,
      found,
      candidates,
      picked,
      pickedBy,
      secondary,
      shi,
      relations,
      ruleTrace: trace
    };
  }

  // 紀錄的納甲盤：起卦時排的優先，其次是補排的；都沒有回 null
  const chartOf = r => (r.najia && Array.isArray(r.najia.lines) ? r.najia
    : r.najiaBackfill && r.najiaBackfill.najia && Array.isArray(r.najiaBackfill.najia.lines) ? r.najiaBackfill.najia : null);
  // 一筆紀錄的「你和這件事」：起卦前選的（r.yongshen）優先於起卦後補標的（r.yongshenBackfill）。
  // 快照沒存結果但有排盤就當場算（排盤壞掉時 resolve 可能丟錯，由呼叫端接）。判讀頁與圖說共用，兩處決定一致。
  function stateOf(r) {
    const ent = r.yongshen || r.yongshenBackfill || null;
    const nj = chartOf(r);
    let res = ent && ent.result && typeof ent.result === 'object' ? ent.result : null;
    if (ent && !res && nj) res = resolve(nj, ent.choice);
    // 快照可能被改過或來自舊版：清單只留物件，免得一個空項目拖垮整區
    const objs = a => (Array.isArray(a) ? a.filter(x => !!x && typeof x === 'object') : []);
    if (res) res = Object.assign({}, res, { candidates: objs(res.candidates), relations: objs(res.relations), secondary: objs(res.secondary) });
    return { ent, res, nj };
  }

  GG.yongshen = Object.freeze({ ruleIdOf, ruleOf, validChoice, normalize, resolve, chartOf, stateOf });
})();
