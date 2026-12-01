#!/usr/bin/env python3
# 從 ven-i/index.html 逐字抽出排卦與變爻規則，產生 guanguan/tests/venioracle.js（只當獨立對照組）。
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
SRC = os.path.join(ROOT, 'ven-i', 'index.html')
OUT = os.path.join(ROOT, 'guanguan', 'tests', 'venioracle.js')
STARTS = ['const TRIGRAM=', 'const GUA64=', 'function trigramName(', 'function buildHex(',
          'function transformedHex(', 'function focusRule(']


def grab(src, start):
    i = src.index(start)
    if src.count(start) != 1:
        raise ValueError('起點不唯一：' + start)
    j = src.index('{', i)
    depth = 0
    k = j
    while True:
        c = src[k]
        if c == '{':
            depth += 1
        elif c == '}':
            depth -= 1
            if depth == 0:
                break
        k += 1
    end = k + 1
    if end < len(src) and src[end] == ';':
        end += 1
    return src[i:end]


def main():
    with open(SRC, encoding='utf-8') as f:
        src = f.read()
    parts = [grab(src, s) for s in STARTS]
    with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
        f.write('// 由 guanguan/tools/extract_venioracle.py 從 ven-i/index.html 逐字抽出，勿手改。\n')
        f.write('// 只當獨立對照組；ven-i 原檔不動。\n(() => {\n')
        f.write('\n'.join(parts))
        f.write('\nfunction toOracleLines(values){\n')
        f.write('  return values.map(v => ({ yin: v === 6 || v === 8, changing: v === 6 || v === 9 }));\n}\n')
        f.write('window.VENI_ORACLE = { toOracleLines, buildHex, transformedHex, focusRule };\n})();\n')
    print('wrote %s (%d parts)' % (OUT, len(parts)))
    return 0


if __name__ == '__main__':
    sys.exit(main())
