// 觀觀極簡測試框架：結果寫進 #out、document.title，並 POST 給 jte-testrun.py
(() => {
  const suites = [];
  const lines = [];
  let pass = 0, fail = 0;
  function log(s) {
    lines.push(s);
    const out = document.getElementById('out');
    if (out) out.textContent = lines.join('\n');
  }
  window.T = {
    suite(name, fn) { suites.push({ name, fn }); },
    async check(name, fn) {
      try { await fn(); pass++; log('PASS ' + name); }
      catch (e) { fail++; log('FAIL ' + name + ' :: ' + (e && e.message || e)); }
    },
    // 略過的項目:只記一行,不計入 pass 也不計入 fail
    skip(name, reason) { log('SKIP ' + name + ' :: ' + reason); },
    eq(a, b, m) { if (a !== b) throw new Error((m || 'eq') + ' got[' + a + '] want[' + b + ']'); },
    deepEq(a, b, m) {
      const x = JSON.stringify(a), y = JSON.stringify(b);
      if (x !== y) throw new Error((m || 'deepEq') + ' got' + x + ' want' + y);
    },
    ok(c, m) { if (!c) throw new Error(m || 'assert failed'); },
    // 只接受程式「主動拒絕」丟出的錯誤;TypeError/ReferenceError/SyntaxError 代表程式缺漏或壞掉,不算通過。
    throws(fn, m) {
      try { fn(); } catch (e) {
        if (e instanceof TypeError || e instanceof ReferenceError || e instanceof SyntaxError) {
          throw new Error((m || 'throws') + ' 丟出的是程式錯誤而非主動拒絕:' + e.name + ': ' + e.message);
        }
        return;
      }
      throw new Error((m || 'throws') + ' did not throw');
    },
    allLineSets() {
      const out = [];
      for (let i = 0; i < 4096; i++) {
        const v = []; let x = i;
        for (let k = 0; k < 6; k++) { v.push(6 + (x % 4)); x = Math.floor(x / 4); }
        out.push(v);
      }
      return out;
    },
    // expected:這一頁應該跑到的測試組名稱。測試檔沒載入(例如伺服器拒絕連線)時直接算失敗,避免少跑還顯示全過。
    async run(expected) {
      (expected || []).forEach(n => {
        if (!suites.some(s => s.name === n)) { fail++; log('FAIL 測試組沒有載入:' + n); }
      });
      for (const s of suites) {
        log('# ' + s.name);
        try { await s.fn(); }
        catch (e) { fail++; log('FAIL suite ' + s.name + ' :: ' + (e && e.message || e)); }
      }
      if (!suites.length) { fail++; log('FAIL 沒有任何測試組'); }
      log('---'); log('DONE pass=' + pass + ' fail=' + fail);
      document.title = 'RESULT pass=' + pass + ' fail=' + fail;
      try { await fetch('/__result', { method: 'POST', body: lines.join('\n') }); } catch (e) {}
    }
  };
})();
