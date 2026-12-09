# 觀觀 × 參參 共用圖的同步工具：從參參 repo 複製 14 張主圖與 56 幅「畫與故事」作品，產生觀觀要用的清單。
# 用法（repo 根目錄）：python guanguan/tools/sync_sansan_art.py <參參 repo 路徑>
#       python guanguan/tools/sync_sansan_art.py --worker-catalog
#         只讀已產生的 guanguan/data/art.js，印出可貼進 ven-i/worker.js 的 GG_ART_CATALOG 區塊（含起訖標記），
#         不需要參參 repo，也不寫任何檔。同步之後跑一次，把整段換掉 worker.js 裡起訖標記之間的內容（合參贈圖用）。
# 產出（都不要手改，改了下次同步會被蓋掉）：
#   guanguan/assets/sansan/*.svg         圖的副本（根元素補上 width／height，其餘原樣）
#   guanguan/assets/sansan/manifest.json 每幅的來源檔、尺寸、alt、授權說明；檔頭記來源 commit 與同步日期
#   guanguan/data/art.js                 GG.ART：首頁要用的清單與文案（canonical）
# 引文查核表 guanguan/tools/art-quotes-verified.json 手動維護（格式見 guanguan/docs/art-quote-verification.md）；
# 只有主圖的引文（textKind quote）會查核：「在查核表裡、而且文字與查核表逐字相同」才標 verified: true，參參日後改字，查核自動失效。
# 作品的文字全是參參的轉述，不查核；作品的 credit 若是書名、篇名、人名，一律寫成「參參轉述」。
# 設計文件：docs/superpowers/specs/2026-12-09-guanguan-sansan-art-design.md
# 參參的清單裡有協作者的名字（author、adoptedBy、copy.author 等），這支程式只取需要的欄位，作者一律寫「參參」。
# 只用標準函式庫。同一天、同一個參參 commit 重跑，輸出逐位元組相同。
import datetime, glob, io, json, os, re, subprocess, sys

SITE_URL = 'https://flow222git.github.io/sansan-site/'
DELAY_MS = 5000   # 首頁山徑圖停留多久
FADE_MS = 600     # 換圖淡出淡入
# credit／creditLink：說明區最後一行（首頁主圖與合參贈圖共用）；giftTitle／giftLabel：合參贈圖區的小標與標籤（設計文件 §6.4）。
TEXT = {'credit': '圖與文字來自參參', 'creditLink': '到參參看看 →',
        'giftTitle': '送你一幅圖', 'giftLabel': 'AI 依這次合參挑的圖，不是占斷的一部分。'}
AUTHOR = '參參'
WORK_CREDIT = '參參轉述'
LICENSE = '參參原創（程式繪製）；專案負責人 2026-12-09 決定與觀觀共用，副本由同步工具產生，來源以參參為準。參參標誌不在範圍內。'
# SVG 不可含這些（<img> 載入時 script 本來就不執行，但副本仍一律擋下，連外資源也不收）。
FORBIDDEN = ('<script', 'href=', '<image', '<use', '<style', '<foreignobject', 'url(http', '@import', 'javascript:')
RELEVANT = ('assets/heroes', 'assets/works', 'data/heroes')


class SyncError(Exception):
    pass


def read_json(path):
    with io.open(path, encoding='utf-8') as f:
        return json.load(f)


def write_text(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with io.open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)


def hero_text_kind(h):
    attribution = h.get('attribution') or ''
    if '非原典引句' in attribution:
        return 'theme'
    return 'quote' if h.get('quote') else 'none'


def work_text_kind(credit):
    # 作品的 copy.line 全是參參的白話轉述，不是原典引文（2026-12-09 查核後修正設計）：只分靜景與轉述，不會是 quote。
    return 'still' if '靜景' in (credit or '') else 'paraphrase'


def work_credit(credit):
    # credit 寫書名、篇名、人名的，指的是轉述所本的出處，不是 line 的出處；不帶進觀觀，一律寫「參參轉述」。
    credit = (credit or '').strip()
    return credit if credit.startswith('參參') else WORK_CREDIT


def strip_number(title):
    return re.sub(r'^\d+\s+', '', title or '').strip()


def is_verified(item, table):
    if item.get('textKind') != 'quote':
        return False
    return any(isinstance(e, dict) and e.get('id') == item['id'] and e.get('text') == item['text']
               for e in (table or {}).get('verified', []))


def svg_copy(text, where, want=None):
    """檢查 SVG 並在根元素補上 width／height（取 viewBox）。回傳 (新內容, w, h)。"""
    low = text.lower()
    for bad in FORBIDDEN:
        if bad in low:
            raise SyncError('%s 含有不收的內容：%s' % (where, bad))
    m = re.search(r'<svg\b[^>]*>', text)
    if not m or text[:m.start()].strip():
        raise SyncError('%s 不是以 <svg 開頭' % where)
    root = m.group(0)
    vb = re.search(r'\bviewBox="0 0 (\d+) (\d+)"', root)
    if not vb:
        raise SyncError('%s 的根元素沒有 viewBox="0 0 W H"' % where)
    w, h = int(vb.group(1)), int(vb.group(2))
    if want and (w, h) != tuple(want):
        raise SyncError('%s 的 viewBox %dx%d 與參參清單的 size %s 不同' % (where, w, h, want))
    has_w = re.search(r'\swidth="([^"]*)"', root)
    has_h = re.search(r'\sheight="([^"]*)"', root)
    if has_w or has_h:
        if not (has_w and has_h and has_w.group(1) == str(w) and has_h.group(1) == str(h)):
            raise SyncError('%s 的 width／height 與 viewBox 不一致' % where)
        return text, w, h
    new_root = root[:vb.end()] + ' width="%d" height="%d"' % (w, h) + root[vb.end():]
    return text[:m.start()] + new_root + text[m.end():], w, h


def collect(src):
    """讀參參的資料，回傳 [(item, 來源檔相對路徑, 參參的 license 字串)]，順序：主圖依檔名、作品依參參清單。"""
    out = []
    heroes_manifest = read_json(os.path.join(src, 'assets/heroes/manifest.json'))
    assets = {a['id']: a for a in heroes_manifest.get('assets', [])}
    for path in sorted(glob.glob(os.path.join(src, 'data/heroes/hero-*.json'))):
        h = read_json(path)
        a = assets.get(h.get('asset'))
        if not a:
            raise SyncError('%s 的 asset %s 不在 assets/heroes/manifest.json' % (os.path.basename(path), h.get('asset')))
        kind = hero_text_kind(h)
        item = {'id': h['id'], 'kind': 'hero', 'file': os.path.basename(a['file']), 'w': 0, 'h': 0,
                'title': (h.get('title') or '').strip(), 'alt': (a.get('alt') or '').strip(), 'textKind': kind,
                'text': (h.get('quote') or '').strip() if kind != 'none' else '',
                'credit': (h.get('attribution') or '').strip() if kind != 'none' else ''}
        out.append((item, a['file'], a.get('license') or '', None))
    works = read_json(os.path.join(src, 'assets/works/manifest.json'))
    for a in works.get('assets', []):
        copy = a.get('copy') or {}
        line = (copy.get('line') or '').strip()
        if not line:
            raise SyncError('%s 缺 copy.line' % a['id'])
        item = {'id': a['id'], 'kind': 'work', 'file': os.path.basename(a['file']), 'w': 0, 'h': 0,
                'title': strip_number(a.get('title') or a.get('name') or ''), 'alt': (a.get('alt') or '').strip(),
                'textKind': work_text_kind(copy.get('credit')), 'text': line, 'credit': work_credit(copy.get('credit'))}
        out.append((item, a['file'], a.get('license') or '', a.get('size')))
    return out


def art_js(data):
    body = json.dumps(data, ensure_ascii=False, indent=2)
    return ('// 觀觀 × 參參 共用圖（canonical）：首頁主圖的清單與文案。\n'
            '// 由 guanguan/tools/sync_sansan_art.py 從參參 repo 產生，不要手改；要改文字請改參參再重新同步。\n'
            '// textKind：quote 主圖的原典引文（verified 為 true 才顯示文字與出處）、theme 主圖的策展主題、none 沒有文字；\n'
            '// 作品只有 paraphrase 參參的轉述與 still 參參的靜景（作品的 credit 不帶原典出處）。\n'
            '// 設計文件：docs/superpowers/specs/2026-12-09-guanguan-sansan-art-design.md\n'
            '(() => {\n'
            '  const GG = window.GG = window.GG || {};\n'
            '  GG.ART = ' + body.replace('\n', '\n  ') + ';\n'
            '})();\n')


def parse_art_js(text):
    m = re.search(r'GG\.ART = (\{.*\});\n\}\)\(\);\n$', text, re.S)
    if not m:
        raise SyncError('art.js 格式不對')
    return json.loads(m.group(1))


CATALOG_BEGIN = '// GG_ART_CATALOG:BEGIN（由 guanguan/tools/sync_sansan_art.py --worker-catalog 產生，不手改）'
CATALOG_END = '// GG_ART_CATALOG:END'
# 合參贈圖的清單在提示裡是「id｜標題｜畫面」一行一幅，所以這三欄不可有分隔符號、換行或角括號。
CATALOG_BAD = re.compile(r'[|｜\r\n<>]')


def worker_catalog(data):
    """由 GG.ART 的資料產生 Worker 的 GG_ART_CATALOG 區塊（含起訖標記，結尾一個換行）：每幅 { id, title, hint }，hint 取 alt。"""
    lines = [CATALOG_BEGIN, 'const GG_ART_CATALOG = [']
    seen = set()
    for it in data.get('items') or []:
        row = (it.get('id'), it.get('title'), it.get('alt'))
        if not all(isinstance(v, str) and v.strip() == v and v for v in row):
            raise SyncError('%s 的 id、標題或 alt 是空的或頭尾有空白' % (row[0],))
        if not re.match(r'^[a-z0-9-]+$', row[0]) or row[0] in seen:
            raise SyncError('id 不對或重複：%s' % row[0])
        if any(CATALOG_BAD.search(v) for v in row[1:]):
            raise SyncError('%s 的標題或 alt 含有 ｜、|、換行或角括號，不能放進贈圖清單' % row[0])
        seen.add(row[0])
        lines.append('  { id: %s, title: %s, hint: %s },' % tuple(json.dumps(v, ensure_ascii=False) for v in row))
    if not seen:
        raise SyncError('art.js 沒有任何圖')
    lines += ['];', CATALOG_END]
    return '\n'.join(lines) + '\n'


def worker_catalog_from(out_root):
    with io.open(os.path.join(out_root, 'data/art.js'), encoding='utf-8', newline='') as f:
        return worker_catalog(parse_art_js(f.read().replace('\r\n', '\n')))


def build(src, out_root, commit, today):
    if not re.match(r'^[0-9a-f]{40}$', commit or ''):
        raise SyncError('來源 commit 格式不對：%r' % commit)
    table_path = os.path.join(out_root, 'tools/art-quotes-verified.json')
    table = read_json(table_path) if os.path.exists(table_path) else {'verified': []}
    rows = collect(src)
    ids = [r[0]['id'] for r in rows]
    files = [r[0]['file'] for r in rows]
    if len(set(ids)) != len(ids) or len(set(files)) != len(files):
        raise SyncError('id 或檔名重複')
    copies = {}
    for item, rel, _lic, size in rows:
        if item['file'] != item['id'] + '.svg':
            raise SyncError('%s 的檔名不是 id.svg：%s' % (item['id'], item['file']))
        if not item['title'] or not item['alt']:
            raise SyncError('%s 缺標題或 alt' % item['id'])
        with io.open(os.path.join(src, rel), encoding='utf-8', newline='') as f:
            text = f.read()
        text, w, h = svg_copy(text.replace('\r\n', '\n'), rel, size)
        item['w'], item['h'] = w, h
        item['verified'] = is_verified(item, table)
        copies[item['file']] = text
    dest = os.path.join(out_root, 'assets/sansan')
    os.makedirs(dest, exist_ok=True)
    for old in glob.glob(os.path.join(dest, '*.svg')):
        if os.path.basename(old) not in copies:
            os.remove(old)
    for name, text in copies.items():
        write_text(os.path.join(dest, name), text)
    source = {'repo': 'sansan', 'commit': commit, 'syncedAt': today}
    manifest = {
        'note': '觀觀首頁共用的參參圖。由 guanguan/tools/sync_sansan_art.py 產生，不要手改；來源以參參為準。',
        'source': source, 'author': AUTHOR, 'license': LICENSE,
        'items': [{'id': it['id'], 'file': it['file'], 'w': it['w'], 'h': it['h'], 'alt': it['alt'],
                   'sourceFile': rel, 'author': AUTHOR, 'license': LICENSE, 'sourceLicense': lic}
                  for it, rel, lic, _size in rows]}
    write_text(os.path.join(dest, 'manifest.json'), json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
    data = {'source': source, 'siteUrl': SITE_URL, 'delayMs': DELAY_MS, 'fadeMs': FADE_MS, 'text': TEXT,
            'items': [it for it, _rel, _lic, _size in rows]}
    write_text(os.path.join(out_root, 'data/art.js'), art_js(data))
    return data


def git(src, *args):
    return subprocess.run(['git', '-C', src] + list(args), check=True, capture_output=True, text=True,
                          encoding='utf-8').stdout


def main(argv):
    out_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    if len(argv) == 2 and argv[1] == '--worker-catalog':
        # 直接寫 UTF-8 位元組：不受主控台編碼影響，Windows 上也不會把換行轉成 CRLF
        sys.stdout.flush()
        sys.stdout.buffer.write(worker_catalog_from(out_root).encode('utf-8'))
        sys.stdout.buffer.flush()
        return 0
    if len(argv) < 2 or argv[1].startswith('--'):
        print('用法：python guanguan/tools/sync_sansan_art.py <參參 repo 路徑> [--allow-dirty]\n'
              '　或：python guanguan/tools/sync_sansan_art.py --worker-catalog', file=sys.stderr)
        return 2
    src = os.path.abspath(argv[1])
    commit = git(src, 'rev-parse', 'HEAD').strip()
    dirty = git(src, 'status', '--porcelain', '--', *RELEVANT).strip()
    if dirty and '--allow-dirty' not in argv:
        print('參參的圖或文字有未提交的改動，清單記的 commit 會對不上；請先提交，或加 --allow-dirty：\n' + dirty,
              file=sys.stderr)
        return 1
    data = build(src, out_root, commit, datetime.date.today().isoformat())
    n = {}
    for it in data['items']:
        n[it['textKind']] = n.get(it['textKind'], 0) + 1
    print('同步 %d 幅（參參 %s）：%s；已查核引文 %d 句'
          % (len(data['items']), commit[:7], '、'.join('%s %d' % kv for kv in sorted(n.items())),
             sum(1 for it in data['items'] if it['verified'])))
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main(sys.argv))
    except SyncError as e:
        print('同步中止：' + str(e), file=sys.stderr)
        sys.exit(1)
