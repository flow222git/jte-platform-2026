#!/usr/bin/env python3
# ven-i/data/hexagrams.json → guanguan/data/hexagrams.js
# 只轉入原文與白話；不轉 state/summary/keywords/image（見設計文件第 6 節）。
# 可選讀 guanguan/data/verification.json 覆寫各卦原文的查證狀態。
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
GG_DIR = os.path.normpath(os.path.join(HERE, '..'))
ROOT = os.path.normpath(os.path.join(GG_DIR, '..'))
SRC = os.path.join(ROOT, 'ven-i', 'data', 'hexagrams.json')
OUT = os.path.join(GG_DIR, 'data', 'hexagrams.js')
VERIFY = os.path.join(GG_DIR, 'data', 'verification.json')
SOURCE_ID = 'veni-hex-1.0.0'
VERSION = 'gg-hex-0.1.0'


def name_fix(s):
    # 只用於卦名；經文原文保留通行本「无」
    return s.replace('无', '無')


def split_trigram(s):
    parts = s.split('・')
    if len(parts) != 2:
        raise ValueError('無法解析上下卦：' + s)
    return parts


def main():
    with open(SRC, encoding='utf-8') as f:
        data = json.load(f)
    statuses = {}
    if os.path.exists(VERIFY):
        with open(VERIFY, encoding='utf-8') as f:
            statuses = json.load(f).get('original', {})
        if not isinstance(statuses, dict):
            raise ValueError('verification.json 的 original 必須是物件')
        valid_keys = set(str(i) for i in range(1, 65))
        bad = sorted(k for k in statuses if k not in valid_keys)
        if bad:
            raise ValueError('verification.json 有不合法的卦序鍵（只接受字串 "1".."64"）：%s' % ', '.join(repr(k) for k in bad))
    out = []
    for h in sorted(data['hexagrams'], key=lambda x: x['number']):
        up = split_trigram(h['trigrams']['upper'])
        lo = split_trigram(h['trigrams']['lower'])
        ex = h.get('extra_line')
        status = statuses.get(str(h['number']), 'pending')
        if status not in ('pending', 'verified', 'disputed'):
            raise ValueError('不合法的查證狀態 %s:%s' % (h['number'], status))
        out.append({
            'number': h['number'],
            'name': name_fix(h['name']),
            'fullName': name_fix(h['full_name']),
            'binary': h['binary'],
            'upper': up[0], 'upperImage': up[1],
            'lower': lo[0], 'lowerImage': lo[1],
            'judgment': {'original': h['judgment']['original'], 'literal': h['judgment']['literal']},
            'lines': [{'position': l['position'], 'original': l['original'], 'literal': l['literal']}
                      for l in h['lines']],
            'yong': ({'label': ex['label'], 'original': ex['original'], 'literal': ex['literal']}
                     if ex else None),
            'provenance': {
                'original': {'sourceId': SOURCE_ID, 'status': status},
                'literal': {'sourceId': SOURCE_ID, 'status': 'draft'}
            }
        })
    if len(out) != 64:
        raise ValueError('應有 64 卦，實得 %d' % len(out))
    payload = {
        'version': VERSION,
        'derivedFrom': 'ven-i/data/hexagrams.json@' + data['_meta']['version'],
        'list': out
    }
    body = json.dumps(payload, ensure_ascii=False, indent=1)
    with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
        f.write('// 由 guanguan/tools/build_hexagrams.py 產生，勿手改。\n')
        f.write('(() => {\n  const GG = window.GG = window.GG || {};\n  GG.HEXAGRAMS = ')
        f.write(body)
        f.write(';\n})();\n')
    print('wrote %s (%d hexagrams)' % (OUT, len(out)))
    return 0


if __name__ == '__main__':
    sys.exit(main())
