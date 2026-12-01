#!/usr/bin/env python3
# 從 ven-i/jingfang/engine.js 整檔逐字抽出，產生 guanguan/tests/jingfang-oracle.js（只當獨立對照組）。
# 做法與 extract_venioracle.py 相同：原檔一字不改，外面包一層 IIFE，
# 在 IIFE 內遮蔽 globalThis，讓原檔掛的 globalThis.JingFang 落在區域物件上，再轉掛到 window.JINGFANG_ORACLE。
# 這樣測試頁不會多出 window.JingFang，也不會動到 ven-i。
import hashlib
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
SRC = os.path.join(ROOT, 'ven-i', 'jingfang', 'engine.js')
OUT = os.path.join(ROOT, 'guanguan', 'tests', 'jingfang-oracle.js')
TAIL = '})(globalThis);'


def main():
    with open(SRC, encoding='utf-8') as f:
        src = f.read()
    if 'global.JingFang = {' not in src:
        raise ValueError('engine.js 找不到 global.JingFang 的掛載點，結構已變，請重新檢查抽取方式')
    if src.rstrip().count(TAIL) != 1 or not src.rstrip().endswith(TAIL):
        raise ValueError('engine.js 結尾不是 ' + TAIL + '，結構已變，請重新檢查抽取方式')
    digest = hashlib.sha256(src.encode('utf-8')).hexdigest()
    with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
        f.write('// 由 guanguan/tools/extract_jingfang_oracle.py 從 ven-i/jingfang/engine.js 整檔逐字抽出，勿手改。\n')
        f.write('// 只當獨立對照組；ven-i 原檔不動。來源 sha256 ' + digest + '\n')
        f.write('(() => {\nconst globalThis = {};\n')
        f.write(src.rstrip('\n'))
        f.write('\nwindow.JINGFANG_ORACLE = globalThis.JingFang;\n})();\n')
    print('wrote %s (%d chars, sha256 %s)' % (OUT, len(src), digest[:12]))
    return 0


if __name__ == '__main__':
    sys.exit(main())
