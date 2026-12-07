# 觀觀的木版風插圖：全部由這支程式畫出（SVG，黑白加一點赤土色）。
# 用法：python guanguan/tools/make_woodcut_icons.py guanguan/assets/icons
# 改圖請改這裡再重跑，不要手改 SVG。畫法參考參參的木版畫（稜角色塊、刀痕紋理），沒有使用參參的任何圖檔。
import io, math, os, sys

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
INK, CLAY, STONE = '#2b2c27', '#986F58', '#A39B8D'
GRAIN = ('<pattern id="gr" width="37" height="23" patternUnits="userSpaceOnUse" patternTransform="rotate(-11)">'
         '<rect width="37" height="23" fill="#fff"/>'
         '<path d="M2 4l10 .8-7 .9ZM17 10l13-.9-5 1.6ZM1 18l12-.8-5 1.6ZM25 4l8 .8-7 .8ZM21 20l11-1.6-4 1.7ZM9 13l6 .5-5 .7Z" fill="#000"/>'
         '</pattern>')
BOX = 'x="-600" y="-600" width="2000" height="2000"'
_n = [0]


def svg(name, w, h, title, body):
    _n[0] = 0
    s = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" role="img"><title>%s</title><defs>%s</defs>%s</svg>\n'
         % (w, h, w, h, title, GRAIN, body))
    io.open(os.path.join(OUT, name + '.svg'), 'w', encoding='utf-8', newline='\n').write(s)


def _masked(inner, carve, fill, base):
    _n[0] += 1
    mid = 'm%d' % _n[0]
    return ('<mask id="%s" maskUnits="userSpaceOnUse" %s><rect %s fill="%s"/>%s</mask><g mask="url(#%s)" fill="%s">%s</g>'
            % (mid, BOX, BOX, base, carve, mid, fill, inner))


def cut(inner, carve='', fill=INK):      # 帶刀痕的色塊，carve 是刻掉的地方（真的透空）
    return _masked(inner, carve, fill, 'url(#gr)')


def solid(inner, carve='', fill=CLAY):   # 平塗色塊，可刻線
    return _masked(inner, carve, fill, '#fff')


def poly(pts, fill=None):
    return '<polygon points="%s"%s/>' % (pts, ' fill="%s"' % fill if fill else '')


def k(d, w=3, c='#000'):                 # 刻線（放在 carve 裡）
    return '<path d="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round" stroke-linejoin="round"/>' % (d, c, w)


def kp(pts, c='#000'):
    return '<polygon points="%s" fill="%s"/>' % (pts, c)


def circ(cx, cy, r, fill):
    return '<circle cx="%s" cy="%s" r="%s" fill="%s"/>' % (cx, cy, r, fill)


def g(tf, inner):
    return '<g transform="%s">%s</g>' % (tf, inner)


# ---------- 山徑：兩山之間一道關口，路只走在山腳 ----------
gate = (poly('302,290 308,290 308,320 302,320') + poly('328,290 334,290 334,320 328,320')
        + poly('292,290 344,290 338,281 298,281') + poly('306,281 330,281 326,274 310,274'))
svg('mountain-path', 600, 400, '山徑',
    circ(318, 118, 30, CLAY)
    + poly('0,262 60,206 110,228 178,170 236,222 300,198 372,236 430,182 492,226 548,192 600,230 600,300 0,300', STONE)
    + cut(poly('0,312 0,292 44,246 98,158 128,190 172,92 216,172 246,150 290,296 286,312'),
          k('M172 98 L164 146') + k('M98 164 L92 200', 2.5) + k('M246 156 L250 192', 2.5))
    + cut(poly('342,312 338,296 372,236 404,148 434,180 472,108 522,198 552,178 600,262 600,312'),
          k('M472 114 L480 160') + k('M404 154 L398 192', 2.5) + k('M552 184 L556 218', 2.5))
    + '<g fill="%s">%s</g>' % (INK, gate)
    + cut(poly('0,400 0,324 120,318 250,326 318,320 420,326 520,318 600,326 600,400'),
          k('M286 406 C 356 388, 258 366, 312 350', 21) + k('M312 350 C 342 340, 304 334, 318 327', 11)
          + k('M318 327 C 322 324, 318 323, 318 320', 6)
          + k('M56 352 L112 349 M146 376 L212 372 M430 354 L494 351 M498 382 L562 378 M84 388 L128 386 M396 388 L452 385', 2.5)))


# ---------- 古錢 ----------
def coin(cx, cy, rot, face):
    ticks = (kp('-6,-41 6,-41 5,-25 -5,-25') + kp('-7,25 7,25 5,41 -5,41') + kp('-41,-6 -25,-5 -25,5 -41,6')
             + kp('41,-7 25,-5 25,5 41,6')) if face else k('M-34 -8 Q-38 8 -30 24', 2.5) + k('M30 -24 Q38 -8 34 8', 2.5)
    return (circ(cx + 7, cy + 9, 60, STONE)
            + g('translate(%d %d) rotate(%d)' % (cx, cy, rot),
                cut('<circle r="60"/>', '<circle r="47" fill="none" stroke="#000" stroke-width="3"/>'
                    + '<rect x="-15" y="-15" width="30" height="30" fill="#000"/>' + ticks)))

svg('qian-coins', 360, 360, '古錢', coin(112, 132, -8, True) + coin(250, 126, 12, False) + coin(184, 248, 4, True))

# ---------- 蓍草 ----------
tops = [(104, 58), (128, 44), (150, 66), (172, 50), (192, 40), (214, 60), (236, 48), (258, 70)]
stalks, nodes = '', ''
for i, (xt, yt) in enumerate(tops):
    xb = 146 + i * 10
    stalks += poly('%s,%s %s,%s %s,318 %s,318' % (xt - 3.5, yt, xt + 3.5, yt, xb + 3.5, xb - 3.5))
    for t in (0.33, 0.6):
        x, y = xt + (xb - xt) * t, yt + (318 - yt) * t + (i % 3) * 6
        nodes += k('M%.1f %.1f L%.1f %.1f' % (x - 6, y, x + 6, y), 2)
svg('yarrow', 360, 360, '蓍草',
    poly('58,334 304,320 304,327 58,341', STONE) + cut(poly('52,328 298,314 298,320 52,335'))
    + cut(stalks, nodes)
    + solid(poly('134,228 232,220 234,244 136,252') + poly('232,222 264,242 259,248 232,236') + poly('230,238 254,266 248,270 228,246'),
            k('M140 240 L228 233', 2))
    )


# ---------- 梅 ----------
def blossom(cx, cy, r):
    out = ''
    for i in range(5):
        a = math.radians(-90 + 72 * i)
        out += circ(round(cx + r * 1.12 * math.cos(a), 1), round(cy + r * 1.12 * math.sin(a), 1), r, CLAY)
    out += circ(cx, cy, round(r * 0.36, 1), INK)
    for i in range(5):
        a = math.radians(-54 + 72 * i)
        out += circ(round(cx + r * 0.95 * math.cos(a), 1), round(cy + r * 0.95 * math.sin(a), 1), 1.7, INK)
    return out

svg('plum', 360, 360, '梅',
    cut(poly('30,326 54,306 120,262 156,214 150,160 170,150 184,206 176,236 238,186 270,120 262,84 280,78 292,118 262,200 196,262 66,338')
        + poly('156,214 104,176 96,128 108,124 118,166 168,200') + poly('262,200 318,186 344,150 352,156 326,198 268,216'),
        k('M70 316 L140 266 M190 242 L246 192 M272 134 L268 98 M108 168 L150 200', 2.5))
    + blossom(100, 106, 16) + blossom(284, 58, 14) + blossom(352, 136, 11)
    + circ(160, 144, 8, INK) + circ(334, 210, 6, INK) + circ(212, 262, 6, INK)
    + '<ellipse cx="226" cy="306" rx="9" ry="5" transform="rotate(-24 226 306)" fill="%s"/>' % CLAY
    + '<ellipse cx="296" cy="276" rx="7" ry="4" transform="rotate(30 296 276)" fill="%s"/>' % CLAY)

# ---------- 筊（一正一反） ----------
BOWL = 'M36 104 L244 104 Q140 272 36 104Z'
DOME = 'M124 304 Q228 118 332 304Z'
svg('jiaobei', 360, 360, '筊',
    g('translate(7 9)', '<path d="%s" fill="%s"/><path d="%s" fill="%s"/>' % (BOWL, STONE, DOME, STONE))
    + solid('<path d="%s"/>' % BOWL, k('M64 122 L216 122', 3))
    + cut('<path d="%s"/>' % DOME, k('M170 270 Q228 190 286 270', 3)))


# ---------- 籤筒 ----------
def slip(x, rot, h, tip):
    marks = ''.join(k('M-3 %d L3 %d' % (-h + 40 + j * 18, -h + 40 + j * 18), 2) for j in range(3))
    s = cut('<rect x="-7" y="-%d" width="14" height="%d"/>' % (h, h), marks)
    if tip:
        s += '<rect x="-7" y="-%d" width="14" height="26" fill="%s"/>' % (h, CLAY)
    return g('translate(%d 152) rotate(%d)' % (x, rot), s)

svg('qian-slip', 360, 360, '籤筒',
    slip(146, -16, 104, False) + slip(168, -6, 120, False) + slip(192, 4, 152, True) + slip(216, 14, 100, False)
    + cut(poly('112,148 248,148 232,318 128,318'),
          k('M116 186 L244 186') + k('M126 290 L234 290')
          + kp('180,208 206,238 180,268 154,238') + kp('180,221 195,238 180,255 165,238', '#fff'))
    + poly('104,138 256,138 251,153 109,153', INK)
    + poly('78,338 214,330 215,343 79,351', STONE)
    + cut(poly('72,332 208,324 209,337 73,345'), k('M110 336 L116 336 M132 334 L138 334 M154 333 L160 333', 2))
    + poly('72,332 96,330.6 97,343.6 73,345', CLAY))

# ---------- 卦卡：畫的是觀卦（上二陽、下四陰） ----------
yao = ''
for i, solid_line in enumerate([1, 1, 0, 0, 0, 0]):
    y = 92 + i * 32
    yao += (kp('128,%d 232,%d 232,%d 128,%d' % (y, y + 2, y + 15, y + 13)) if solid_line else
            kp('128,%d 170,%d 170,%d 128,%d' % (y, y + 1, y + 14, y + 13)) + kp('190,%d 232,%d 232,%d 190,%d' % (y + 1, y + 2, y + 15, y + 14)))
svg('gua-card', 360, 360, '卦',
    g('rotate(-4 180 180)',
      poly('100,52 276,60 272,326 104,318', STONE)
      + cut(poly('92,44 268,52 264,318 96,310'), k('M107 60 L254 67 L251 302 L110 296 Z', 2.5) + yao)
      + '<rect x="221" y="268" width="20" height="20" fill="%s"/>' % CLAY))


# ---------- 月 ----------
def star(cx, cy, r, fill=INK):
    return poly('%s,%s %s,%s %s,%s %s,%s %s,%s %s,%s %s,%s %s,%s' % (
        cx, cy - r, cx + r * .22, cy - r * .22, cx + r, cy, cx + r * .22, cy + r * .22,
        cx, cy + r, cx - r * .22, cy + r * .22, cx - r, cy, cx - r * .22, cy - r * .22), fill)

svg('moon', 360, 360, '月',
    cut('<path d="M196 58 A106 106 0 1 0 284 210 A92 92 0 1 1 196 58Z"/>')
    + star(84, 82, 11) + star(296, 104, 8) + star(264, 48, 5, CLAY)
    + poly('30,292 130,274 236,284 330,266 330,284 236,302 130,294 30,310', STONE)
    + cut(poly('74,322 170,313 292,318 292,325 170,321 74,330')))

# ---------- 紀錄 ----------
svg('journal', 360, 360, '紀錄',
    poly('268,72 281,81 277,307 264,300', STONE) + poly('88,290 264,300 277,307 101,298', STONE)
    + cut(poly('84,62 268,72 264,300 88,290'),
          k('M116 66 L120 292') + k('M146 104 L236 109 L235 150 L145 145 Z', 2.5) + k('M160 126 L220 129', 3)
          + k('M148 196 L232 200 M148 226 L232 230 M148 256 L200 258', 3))
    + poly('226,70 246,71 244,138 235,124 225,137', CLAY))

# ---------- 拍照 ----------
svg('phone-scan', 360, 360, '拍照',
    cut(poly('136,80 226,84 222,284 140,280'),
        k('M198 108 L198 126 M198 136 L198 154 M198 164 L198 182 M198 192 L198 210 M166 108 L166 126 M166 136 L166 154 M166 164 L166 182 M166 192 L166 210 M166 220 L166 238', 5))
    + '<rect x="190" y="238" width="17" height="17" fill="%s"/>' % CLAY
    + k('M70 112 L70 62 L120 62 M240 62 L290 62 L290 112 M290 250 L290 300 L240 300 M120 300 L70 300 L70 250', 9, INK))

# ---------- AI 伴讀 ----------
svg('ai-companion', 360, 360, '伴讀',
    cut(poly('170,56 194,166 304,190 194,214 170,324 146,214 36,190 146,166'), circ(170, 190, 9, '#000'))
    + poly('286,44 294,82 330,90 294,98 286,136 278,98 242,90 278,82', CLAY))

# ---------- 合參 ----------
petals = ''.join(circ(round(92 + 9 * math.cos(math.radians(-90 + 72 * i)), 1), round(180 + 9 * math.sin(math.radians(-90 + 72 * i)), 1), 6, '#000') for i in range(5))
svg('heshen', 360, 360, '合參',
    circ(187, 189, 118, STONE)
    + cut('<circle cx="180" cy="180" r="118"/>',
          '<circle cx="180" cy="180" r="62" fill="none" stroke="#000" stroke-width="2.5"/>'
          + k('M158 76 L202 76 M158 88 L202 88 M158 100 L202 100', 5)
          + '<path d="M262 156 Q292 180 262 204 Q274 180 262 156Z" fill="#000"/>'
          + '<rect x="172" y="250" width="16" height="38" fill="#000"/>' + petals)
    + circ(180, 180, 15, CLAY))

# ---------- 雲日（讀不到、出錯時） ----------
svg('cloud-sun', 360, 360, '雲日',
    circ(236, 128, 48, CLAY)
    + poly('64,270 82,222 128,206 150,168 204,158 240,184 284,186 312,222 324,270', STONE)
    + cut(poly('56,262 74,214 120,198 142,160 196,150 232,176 276,178 304,214 316,262'),
          k('M96 238 L150 234 M176 214 L240 210 M210 242 L286 240 M118 216 L150 214', 3)))


# ---------- 擲筊三種結果（小圖） ----------
def dome(x):
    return cut('<path d="M%d 66 Q%d -18 %d 66Z"/>' % (x, x + 50, x + 100), k('M%d 50 Q%d 16 %d 50' % (x + 22, x + 50, x + 78), 2.5))


def bowl(x):
    return solid('<path d="M%d 16 L%d 16 Q%d 96 %d 16Z"/>' % (x, x + 100, x + 50, x), k('M%d 25 L%d 25' % (x + 14, x + 86), 2.5))

svg('jiaobei-sheng', 240, 80, '聖筊', bowl(14) + dome(126))
svg('jiaobei-yin', 240, 80, '陰筊', dome(14) + dome(126))
svg('jiaobei-xiao', 240, 80, '笑筊', bowl(14) + bowl(126))


# ---------- 標誌（暫用）：六道橫條排成觀卦（風地觀：上二陽、下四陰） ----------
def guan_bars(color):
    out = ''
    for i, s in enumerate([1, 1, 0, 0, 0, 0]):
        y = 58 + i * 33
        if s:
            out += kp('72,%d 228,%d 229,%d 71,%d' % (y, y + 2, y + 20, y + 18), color)
        else:
            out += kp('72,%d 136,%d 136,%d 71,%d' % (y, y + 1, y + 19, y + 18), color) + kp('164,%d 228,%d 229,%d 164,%d' % (y + 1, y + 2, y + 20, y + 19), color)
    return out

svg('mark', 300, 300, '觀觀', cut(guan_bars(INK)))

print('wrote', len([f for f in os.listdir(OUT) if f.endswith('.svg')]), 'svg')
