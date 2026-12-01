#!/usr/bin/env python3
# ven-i/data/hexagrams.json → guanguan/data/hexagrams.js
# 只轉入原文與白話；不轉 state/summary/keywords/image（見設計文件第 6 節）。
# 可選讀 guanguan/data/verification.json 覆寫各卦原文的查證狀態。
# 可選讀 guanguan/data/corrections.json 勘誤（ven-i 不改）；每筆勘誤都記在該卦的 corrections，可追溯。
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
GG_DIR = os.path.normpath(os.path.join(HERE, '..'))
ROOT = os.path.normpath(os.path.join(GG_DIR, '..'))
SRC = os.path.join(ROOT, 'ven-i', 'data', 'hexagrams.json')
OUT = os.path.join(GG_DIR, 'data', 'hexagrams.js')
VERIFY = os.path.join(GG_DIR, 'data', 'verification.json')
CORRECTIONS = os.path.join(GG_DIR, 'data', 'corrections.json')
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


def apply_corrections(by_number, corrections):
    # field 形如 "lines.6.original" 或 "judgment.original"；目標字串必須以 from 開頭，只替換這個開頭。
    if not isinstance(corrections, list):
        raise ValueError('corrections.json 頂層必須是陣列')
    for c in corrections:
        if not isinstance(c, dict):
            raise ValueError('corrections.json 每筆必須是物件：%r' % (c,))
        num, field, frm, to = c.get('number'), c.get('field'), c.get('from'), c.get('to')
        src = c.get('sourceIds')
        if num not in by_number:
            raise ValueError('勘誤指到不存在的卦序：%r' % (num,))
        if not (isinstance(frm, str) and frm and isinstance(to, str) and to):
            raise ValueError('勘誤 %s %s 缺少 from/to' % (num, field))
        if not (isinstance(src, list) and src and all(isinstance(x, str) for x in src)):
            raise ValueError('勘誤 %s %s 缺少 sourceIds' % (num, field))
        h = by_number[num]
        parts = field.split('.') if isinstance(field, str) else []
        if len(parts) == 3 and parts[0] == 'lines' and parts[2] == 'original' and parts[1] in ('1', '2', '3', '4', '5', '6'):
            target = next(l for l in h['lines'] if l['position'] == int(parts[1]))
        elif parts == ['judgment', 'original']:
            target = h['judgment']
        else:
            raise ValueError('勘誤欄位不支援：%s %r' % (num, field))
        text = target['original']
        if not text.startswith(frm):
            raise ValueError('勘誤 %s %s：原文不是以「%s」開頭（實為「%s」）' % (num, field, frm, text[:8]))
        target['original'] = to + text[len(frm):]
        h.setdefault('corrections', []).append({'field': field, 'from': frm, 'to': to, 'sourceIds': list(src)})


def main():
    with open(SRC, encoding='utf-8') as f:
        data = json.load(f)
    statuses = {}
    if os.path.exists(VERIFY):
        with open(VERIFY, encoding='utf-8') as f:
            vdata = json.load(f)
        if not isinstance(vdata, dict):
            raise ValueError('verification.json 頂層必須是物件')
        statuses = vdata.get('original', {})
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
    if os.path.exists(CORRECTIONS):
        with open(CORRECTIONS, encoding='utf-8') as f:
            apply_corrections({h['number']: h for h in out}, json.load(f))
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
