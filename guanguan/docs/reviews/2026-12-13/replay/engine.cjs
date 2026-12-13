const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const dir = path.join(__dirname, 'evidence');
const source = filename => fs.readFileSync(path.join(dir, filename), 'utf8');
const sandbox = vm.createContext({ window: {}, console, Intl, URL, AbortController, setTimeout, clearTimeout });
for (const filename of [
  'v3config.js', 'guanguan__data__sources.js', 'guanguan__data__hexagrams.js',
  'guanguan__data__jieqi.js', 'guanguan__data__lunar.js', 'guanguan__data__najia-tables.js',
  'guanguan__core__calendar.js', 'guanguan__core__hexagram.js', 'guanguan__core__najia.js',
  'guanguan__core__yongshen.js', 'rules.js', 'risk.js', 'v3ys.js', 'v3ai.js'
]) vm.runInContext(source(filename), sandbox, { filename });
const GG = sandbox.window.GG;
const castAt = '2026-12-06T13:00:00+08:00';
const timezone = 'Asia/Taipei';
const ziRule = '23';
const pillars = GG.cal.pillars(Date.parse(castAt), timezone, ziRule);
const chartFor = lines => { const analysis = GG.hex.analyze(lines); return { analysis, najia: GG.najia.chart(analysis, pillars) }; };
module.exports = { GG, source, castAt, timezone, ziRule, chartFor };
