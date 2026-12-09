# sync_sansan_art.py 的單元測試（只用標準函式庫）。
# 用法：python guanguan/tools/test_sync_sansan_art.py
# 用一個假的參參資料夾（暫存目錄）跑完整同步，不需要真的參參 repo，也不連網。
import io, json, os, shutil, sys, tempfile, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sync_sansan_art as S  # noqa: E402

SVG_HERO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">\n<rect width="1600" height="900" fill="#eee"/>\n</svg>\n'
SVG_WORK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" role="img"><title>甲</title><rect width="9" height="9"/></svg>\n'
SECRET = '某某協作者'


def read(path):
    with io.open(path, encoding='utf-8') as f:
        return f.read()


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with io.open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)


def fake_repo(root):
    write(os.path.join(root, 'assets/heroes/hero-01-a.svg'), SVG_HERO)
    write(os.path.join(root, 'assets/heroes/hero-02-b.svg'), SVG_HERO)
    write(os.path.join(root, 'assets/heroes/hero-03-c.svg'), SVG_HERO)
    write(os.path.join(root, 'assets/heroes/manifest.json'), json.dumps({'assets': [
        {'id': 'asset-hero-01-a', 'file': 'assets/heroes/hero-01-a.svg', 'author': SECRET, 'license': '專案內部占位使用', 'alt': '甲圖'},
        {'id': 'asset-hero-02-b', 'file': 'assets/heroes/hero-02-b.svg', 'author': SECRET, 'license': '專案內部占位使用', 'alt': '乙圖'},
        {'id': 'asset-hero-03-c', 'file': 'assets/heroes/hero-03-c.svg', 'author': SECRET, 'license': '專案內部占位使用', 'alt': '丙圖'},
    ]}, ensure_ascii=False))
    write(os.path.join(root, 'data/heroes/hero-01-a.json'), json.dumps(
        {'id': 'hero-01-a', 'title': '甲', 'asset': 'asset-hero-01-a', 'quote': '行到水窮處。', 'attribution': '某詩人〈某篇〉'}, ensure_ascii=False))
    write(os.path.join(root, 'data/heroes/hero-02-b.json'), json.dumps(
        {'id': 'hero-02-b', 'title': '乙', 'asset': 'asset-hero-02-b', 'quote': '無常', 'attribution': '參參策展主題・非原典引句'}, ensure_ascii=False))
    write(os.path.join(root, 'data/heroes/hero-03-c.json'), json.dumps(
        {'id': 'hero-03-c', 'title': '丙', 'asset': 'asset-hero-03-c', 'quote': None, 'attribution': None}, ensure_ascii=False))
    for n in ('work-01-x', 'work-02-y', 'work-03-z', 'work-04-w'):
        write(os.path.join(root, 'assets/works/%s.svg' % n), SVG_WORK)
    write(os.path.join(root, 'assets/works/work-01-x-base.svg'), SVG_WORK)
    work = lambda i, n, credit, line: {
        'id': n, 'kind': 'work', 'title': '%02d 作品%s' % (i, n[-1]), 'file': 'assets/works/%s.svg' % n, 'size': [1600, 1000],
        'alt': '作品%s的說明' % n[-1], 'author': SECRET, 'adoptedBy': SECRET + '：採用', 'license': '參參專案內部使用',
        'baseFile': 'assets/works/%s-base.svg' % n,
        'copy': {'author': SECRET, 'credit': credit, 'line': line, 'story': [SECRET]}}
    write(os.path.join(root, 'assets/works/manifest.json'), json.dumps({'note': SECRET + ' 的備註', 'assets': [
        work(1, 'work-01-x', '參參據禪籍轉述', '來過的都聽見。'),
        work(2, 'work-02-y', '參參的靜景（沒有文字出處）', '石頭在。'),
        work(3, 'work-03-z', '王維〈終南別業〉', '走到水盡。'),
        work(4, 'work-04-w', '參參轉述（出處憑記憶，待查）', '一步一顆石。'),
    ]}, ensure_ascii=False))


class TextKind(unittest.TestCase):
    def test_hero(self):
        self.assertEqual(S.hero_text_kind({'quote': '無常', 'attribution': '參參策展主題・非原典引句'}), 'theme')
        self.assertEqual(S.hero_text_kind({'quote': '吃茶去。', 'attribution': '趙州'}), 'quote')
        self.assertEqual(S.hero_text_kind({'quote': None, 'attribution': None}), 'none')
        self.assertEqual(S.hero_text_kind({'quote': '', 'attribution': ''}), 'none')

    def test_work(self):
        # 作品的 line 全是參參的轉述：只有 still 與 paraphrase，不會是 quote。
        self.assertEqual(S.work_text_kind('參參據禪籍轉述'), 'paraphrase')
        self.assertEqual(S.work_text_kind('參參策展導言'), 'paraphrase')
        self.assertEqual(S.work_text_kind('參參轉述（出處憑記憶，待查）'), 'paraphrase')
        self.assertEqual(S.work_text_kind('參參的靜景（沒有文字出處）'), 'still')
        self.assertEqual(S.work_text_kind('《碧巖錄》第四十六則'), 'paraphrase')
        self.assertEqual(S.work_text_kind(''), 'paraphrase')

    def test_work_credit(self):
        self.assertEqual(S.work_credit('參參據禪籍轉述'), '參參據禪籍轉述')
        self.assertEqual(S.work_credit('參參的靜景（沒有文字出處）'), '參參的靜景（沒有文字出處）')
        # 書名、篇名、人名是轉述所本，不帶進觀觀
        self.assertEqual(S.work_credit('《碧巖錄》第四十六則'), '參參轉述')
        self.assertEqual(S.work_credit('王維〈終南別業〉'), '參參轉述')

    def test_title(self):
        self.assertEqual(S.strip_number('01 吃茶去'), '吃茶去')
        self.assertEqual(S.strip_number('15 十牛圖・尋牛'), '十牛圖・尋牛')
        self.assertEqual(S.strip_number('山間浮雲'), '山間浮雲')


class Verified(unittest.TestCase):
    def test_only_quote_with_same_text(self):
        table = {'verified': [{'id': 'a', 'text': '行到水窮處。'}, {'id': 'b', 'text': '無常'}]}
        self.assertTrue(S.is_verified({'id': 'a', 'textKind': 'quote', 'text': '行到水窮處。'}, table))
        # 參參改了字：查核自動失效
        self.assertFalse(S.is_verified({'id': 'a', 'textKind': 'quote', 'text': '行到水窮處，'}, table))
        # 不是引文：查核表裡有也不算
        self.assertFalse(S.is_verified({'id': 'b', 'textKind': 'theme', 'text': '無常'}, table))
        # 不在查核表
        self.assertFalse(S.is_verified({'id': 'c', 'textKind': 'quote', 'text': '行到水窮處。'}, table))
        self.assertFalse(S.is_verified({'id': 'a', 'textKind': 'quote', 'text': '行到水窮處。'}, {'verified': []}))


class Build(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.src = os.path.join(self.tmp, 'sansan')
        self.out = os.path.join(self.tmp, 'guanguan')
        fake_repo(self.src)
        write(os.path.join(self.out, 'tools/art-quotes-verified.json'), json.dumps(
            {'verified': [{'id': 'hero-01-a', 'text': '行到水窮處。'}, {'id': 'work-03-z', 'text': '走到水盡。'}]}, ensure_ascii=False))
        # 上次同步留下、這次清單沒有的圖要被清掉
        write(os.path.join(self.out, 'assets/sansan/hero-99-old.svg'), SVG_HERO)

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def run_build(self):
        S.build(self.src, self.out, commit='a' * 40, today='2026-12-09')
        art = read(os.path.join(self.out, 'data/art.js'))
        man = read(os.path.join(self.out, 'assets/sansan/manifest.json'))
        return art, man

    def test_outputs(self):
        art, man = self.run_build()
        data = S.parse_art_js(art)
        ids = [x['id'] for x in data['items']]
        self.assertEqual(ids, ['hero-01-a', 'hero-02-b', 'hero-03-c', 'work-01-x', 'work-02-y', 'work-03-z', 'work-04-w'])
        self.assertEqual(data['source'], {'repo': 'sansan', 'commit': 'a' * 40, 'syncedAt': '2026-12-09'})
        self.assertEqual(data['delayMs'], 5000)
        self.assertEqual(data['fadeMs'], 600)
        by = {x['id']: x for x in data['items']}
        self.assertEqual(by['hero-01-a']['textKind'], 'quote')
        self.assertIs(by['hero-01-a']['verified'], True)
        self.assertEqual(by['hero-02-b']['textKind'], 'theme')
        self.assertIs(by['hero-02-b']['verified'], False)
        self.assertEqual(by['hero-03-c']['textKind'], 'none')
        self.assertEqual(by['hero-03-c']['text'], '')
        self.assertEqual(by['hero-03-c']['credit'], '')
        self.assertEqual((by['hero-01-a']['w'], by['hero-01-a']['h']), (1600, 900))
        self.assertEqual(by['hero-01-a']['alt'], '甲圖')
        self.assertEqual(by['work-01-x']['title'], '作品x')
        self.assertEqual(by['work-01-x']['textKind'], 'paraphrase')
        self.assertEqual(by['work-02-y']['textKind'], 'still')
        self.assertEqual(by['work-03-z']['textKind'], 'paraphrase')
        self.assertEqual(by['work-03-z']['credit'], '參參轉述')
        self.assertEqual(by['work-03-z']['text'], '走到水盡。')
        self.assertNotIn('王維', art, '作品的原典出處不帶進觀觀')
        for w in ('work-01-x', 'work-02-y', 'work-03-z', 'work-04-w'):
            self.assertIs(by[w]['verified'], False, w + ' 作品一律不標 verified')
        self.assertEqual(by['work-04-w']['credit'], '參參轉述（出處憑記憶，待查）')
        self.assertEqual(by['work-01-x']['file'], 'work-01-x.svg')
        # 只複製完整圖：base／part 不複製；舊檔清掉
        files = sorted(os.listdir(os.path.join(self.out, 'assets/sansan')))
        self.assertEqual(files, ['hero-01-a.svg', 'hero-02-b.svg', 'hero-03-c.svg', 'manifest.json',
                                 'work-01-x.svg', 'work-02-y.svg', 'work-03-z.svg', 'work-04-w.svg'])
        # 協作者姓名與參參的內部備註不帶進觀觀
        for text in (art, man):
            self.assertNotIn(SECRET, text)
        m = json.loads(man)
        self.assertEqual(m['source']['commit'], 'a' * 40)
        self.assertEqual(m['author'], '參參')
        self.assertEqual([x['id'] for x in m['items']], ids)
        self.assertEqual(m['items'][0]['sourceFile'], 'assets/heroes/hero-01-a.svg')
        self.assertEqual(m['items'][0]['sourceLicense'], '專案內部占位使用')
        self.assertTrue(m['items'][0]['license'])

    def test_svg_gets_intrinsic_size(self):
        self.run_build()
        t = read(os.path.join(self.out, 'assets/sansan/hero-01-a.svg'))
        self.assertTrue(t.startswith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900">'), t[:120])
        self.assertIn('<rect width="1600" height="900" fill="#eee"/>', t, '其餘內容原樣')

    def test_rerun_same_output(self):
        a1, m1 = self.run_build()
        svg1 = read(os.path.join(self.out, 'assets/sansan/work-01-x.svg'))
        a2, m2 = self.run_build()
        svg2 = read(os.path.join(self.out, 'assets/sansan/work-01-x.svg'))
        self.assertEqual(a1, a2)
        self.assertEqual(m1, m2)
        self.assertEqual(svg1, svg2)

    def test_rejects_unsafe_svg(self):
        write(os.path.join(self.src, 'assets/works/work-02-y.svg'),
              '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000"><script>alert(1)</script></svg>')
        with self.assertRaises(S.SyncError):
            S.build(self.src, self.out, commit='a' * 40, today='2026-12-09')

    def test_rejects_size_mismatch(self):
        write(os.path.join(self.src, 'assets/works/work-02-y.svg'), SVG_HERO)
        with self.assertRaises(S.SyncError):
            S.build(self.src, self.out, commit='a' * 40, today='2026-12-09')


class WorkerCatalog(unittest.TestCase):
    """--worker-catalog：由 data/art.js 產生 Worker 的 GG_ART_CATALOG 區塊（合參贈圖）。"""

    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.src = os.path.join(self.tmp, 'sansan')
        self.out = os.path.join(self.tmp, 'guanguan')
        fake_repo(self.src)
        self.data = S.build(self.src, self.out, commit='a' * 40, today='2026-12-09')

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def test_format(self):
        text = S.worker_catalog_from(self.out)
        lines = text.split('\n')
        self.assertEqual(lines[0], '// GG_ART_CATALOG:BEGIN（由 guanguan/tools/sync_sansan_art.py --worker-catalog 產生，不手改）')
        self.assertEqual(lines[1], 'const GG_ART_CATALOG = [')
        self.assertEqual(lines[2], '  { id: "hero-01-a", title: "甲", hint: "甲圖" },')
        self.assertEqual(lines[5], '  { id: "work-01-x", title: "作品x", hint: "作品x的說明" },')
        self.assertEqual(lines[-3:], ['];', '// GG_ART_CATALOG:END', ''])
        self.assertEqual(len(lines), 2 + 7 + 3)
        self.assertEqual(text, S.worker_catalog(self.data))
        # 只放 id、標題、畫面：引文、出處、協作者都不在清單裡
        for w in ('行到水窮處', '某詩人', '來過的都聽見', SECRET, 'verified', 'credit'):
            self.assertNotIn(w, text)

    def test_escapes_quotes(self):
        data = {'items': [{'id': 'a-1', 'title': '甲"乙', 'alt': '反斜線\\與"引號'}]}
        self.assertIn('  { id: "a-1", title: "甲\\"乙", hint: "反斜線\\\\與\\"引號" },', S.worker_catalog(data))

    def test_rejects_bad_fields(self):
        ok = {'id': 'a-1', 'title': '甲', 'alt': '甲圖'}
        for bad in ({'alt': '甲｜圖'}, {'alt': '甲|圖'}, {'alt': '甲\n圖'}, {'title': '<b>'}, {'alt': ''}, {'title': ' 甲'},
                    {'id': 'A-1'}, {'id': 'a 1'}, {'id': None}):
            item = dict(ok, **bad)
            with self.assertRaises(S.SyncError, msg=repr(bad)):
                S.worker_catalog({'items': [item]})
        with self.assertRaises(S.SyncError):
            S.worker_catalog({'items': [ok, dict(ok)]})
        with self.assertRaises(S.SyncError):
            S.worker_catalog({'items': []})

    def test_main_prints_and_writes_nothing(self):
        # 真的 repo：印出的區塊要和 ven-i/worker.js 起訖標記之間的內容逐字相同，且不改任何檔
        root = os.path.dirname(os.path.dirname(os.path.abspath(S.__file__)))
        art = os.path.join(root, 'data/art.js')
        before = (os.path.getmtime(art), read(art))
        buf = io.BytesIO()

        class Out:
            buffer = buf

            @staticmethod
            def flush():
                pass
        old = sys.stdout
        sys.stdout = Out()
        try:
            self.assertEqual(S.main(['sync_sansan_art.py', '--worker-catalog']), 0)
        finally:
            sys.stdout = old
        text = buf.getvalue().decode('utf-8')
        self.assertEqual((os.path.getmtime(art), read(art)), before)
        self.assertEqual(text.count('\n  { id: '), 70)
        worker = os.path.join(os.path.dirname(root), 'ven-i', 'worker.js')
        with io.open(worker, encoding='utf-8', newline='') as f:
            src = f.read().replace('\r\n', '\n')
        i = src.find(S.CATALOG_BEGIN)
        j = src.find(S.CATALOG_END + '\n', i)
        self.assertTrue(i > 0 and j > i, 'worker.js 找不到 GG_ART_CATALOG 起訖標記')
        self.assertEqual(src[i:j + len(S.CATALOG_END) + 1], text, 'worker.js 的清單要和 --worker-catalog 的輸出一致，請重新貼上')


if __name__ == '__main__':
    unittest.main()
