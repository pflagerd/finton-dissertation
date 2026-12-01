"""Convert pages of Dr. Finton's dissertation PDF into hand-editable HTML pages.

One HTML file per PDF page. Running text becomes plain semantic HTML
(paragraphs, headings, lists, italics, <var> maths). Anything that plain HTML
text can't carry faithfully -- figures, tables, multi-line or built-up display
equations -- is cut out of the PDF as a vector SVG (figures/pNNN-*.svg) and
placed with an <img> at the same position and size, with the text it contains
as alt text. Those SVGs can be replaced by hand-written HTML/SVG at any time.

PDF pages 1-2 (title, copyright) are laid out line by line as printed; pages
5-13 (Contents, List of Tables, List of Figures) become linked lists with dot
leaders. Run Chapters first, then 1-13, so the lists can find their anchors.

Usage (from the site folder; needs Python 3, Pillow, NumPy, poppler-utils, and
pdfminer.six to restore symbols pdftohtml drops, such as most epsilons):
  python3 tools/convert.py dissertation.pdf FIRST LAST [--force]

It never overwrites an existing page unless --force is given. Pages 14-45
(Chapter 1) were finished by hand: don't regenerate them with --force.
"""
import html, json, pathlib, re, subprocess, sys, tempfile
import xml.etree.ElementTree as ET
from collections import Counter
from PIL import Image
import numpy as np

FORCE = '--force' in sys.argv
ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
PDF = pathlib.Path(ARGS[0]).resolve()
FIRST, LAST = int(ARGS[1]), int(ARGS[2])
SITE = pathlib.Path(__file__).resolve().parent.parent
OUT = SITE / 'pages'
FIGS = SITE / 'figures'
FRONT = 13          # PDF pages 1-13 are front matter; printed page = PDF page - 13 after that
PX = 1.5            # pdftohtml -zoom 1.5: 1.5 px per pt

# ---------------------------------------------------------------- inputs
WORK = pathlib.Path(tempfile.mkdtemp(prefix='finton-'))
subprocess.run(['pdftohtml', '-xml', '-i', '-fontfullname', '-q', '-zoom', '1.5', str(PDF), str(WORK / 'all')], check=True)
subprocess.run(['pdftotext', '-layout', str(PDF), str(WORK / 'full.txt')], check=True)
XML = (WORK / 'all.xml').read_text(encoding='utf-8')
WORDS = Counter(re.findall(r"[A-Za-z][A-Za-z-]*[A-Za-z]", (WORK / 'full.txt').read_text(encoding='utf-8')))


def role(family):
    f = family.split('+')[-1].split('~')[0]
    for pre, r in (('CMR', 'rm'), ('CMTI', 'it'), ('CMMI', 'mi'), ('CMSY', 'sy'), ('CMEX', 'ex'),
                   ('CMSS', 'sf'), ('CMBX', 'bf'), ('CMCSC', 'sc'), ('CMTT', 'tt')):
        if f.startswith(pre): return r
    return 'other'   # Helvetica, Times, Courier, Symbol: lettering inside drawings


FS = {}
for i, sz, fam in re.findall(r'<fontspec id="(\d+)" size="(\d+)" family="([^"]+)"', XML):
    r = role(fam)
    if fam.endswith('+Symbol') and int(sz) == 18: r = 'sy'
    FS[i] = (int(sz), r)

PAGES = {}
for m in re.finditer(r'<page number="(\d+)".*?</page>', XML, re.S):
    items = []
    for t in re.finditer(r'<text top="(\d+)" left="(\d+)" width="(\d+)" height="(\d+)" font="(\d+)">(.*?)</text>', m.group(0)):
        top, left, w, h, f, s = t.groups()
        s = html.unescape(re.sub(r'</?[ib]>', '', s))
        if not s.strip(): continue
        items.append(dict(top=int(top), left=int(left), w=int(w), h=int(h), font=f, s=s,
                          size=FS[f][0], role=FS[f][1]))
    PAGES[int(m.group(1))] = items


# pdftohtml drops glyphs that the Computer Modern fonts keep in slots 0-31
# (Greek in CMMI, relations in CMSY), e.g. the epsilon in
# "Q1max - epsilon". pdfminer.six still sees them as (cid:N); put the ones that
# no pdftohtml box covers back, using the standard TeX font layouts.
TEX = {
    'mi': 'ΓΔΘΛΞΠΣΥΦΨΩαβγδϵζηθικλμνξπρστυϕχψωεϑϖϱςφ',
    'sy': '−·×∗÷⋄±∓⊕⊖⊗⊘⊙◯∘•≍≡⊆⊇≤≥⪯⪰∼≈⊂⊃≪≫≺≻',
}   # CMR's low slots (Greek capitals, ligatures) come through pdftohtml already


def recover_glyphs():
    try:
        from pdfminer.high_level import extract_pages
        from pdfminer.layout import LTChar, LTContainer
    except ImportError:
        print('pdfminer.six not installed: glyphs pdftohtml drops (some Greek and symbols) stay missing')
        return

    def walk(o):
        if isinstance(o, LTChar): yield o
        elif isinstance(o, LTContainer):
            for c in o: yield from walk(c)
    want = [pg for pg in range(FIRST, LAST + 1) if pg in PAGES]
    n = 0
    for pg, lay in zip(want, extract_pages(str(PDF), page_numbers=[p - 1 for p in want])):
        H = lay.height; items = PAGES[pg]
        chars = []
        for ch in walk(lay):
            top = round((H - ch.y1) * PX); left = round(ch.x0 * PX)
            w = max(1, round((ch.x1 - ch.x0) * PX)); h = round((ch.y1 - ch.y0) * PX)
            chars.append((ch, top, left, w, h))
        for ch, top, left, w, h in chars:
            m = re.fullmatch(r'\(cid:(\d+)\)', ch.get_text())
            if not m: continue
            r = role(ch.fontname)
            table = TEX.get(r)
            code = int(m.group(1))
            if not table or code >= len(table): continue
            g = table[code]; cx, cy = left + w / 2, top + h / 2
            # pdftohtml has it, perhaps in the wrong place: put it where it belongs
            same = [i for i in items if i['s'].strip() == g and abs(i['top'] - top) <= 4 and abs(i['left'] - left) <= 30]
            if same:
                same[0].update(left=left, w=w); continue
            cover = [i for i in items if i['left'] - 1 <= cx <= i['left'] + i['w'] + 1 and i['top'] - 1 <= cy <= i['top'] + i['h'] + 1]
            def inside(c, before=None):
                return [o for o, t2, l2, w2, h2 in chars if o.get_text().strip() and abs(t2 - c['top']) <= 6
                        and c['left'] - 1 <= l2 + w2 / 2 <= c['left'] + c['w'] + 1 and (before is None or l2 + w2 / 2 < before)]
            if cover:
                short = [c for c in cover if g not in c['s'] and len(re.sub(r'\s', '', c['s'])) < len(inside(c))]
                if not short: continue    # the boxes over it already hold as many glyphs as the PDF draws there
                cover = short
            new = dict(top=top, left=left, w=w, h=h, font='pdfminer', s=g, size=round(ch.size * PX), role=r)
            if cover:
                # pdftohtml left the glyph out of a longer box: split the box where
                # the glyph sits, counting the box's own glyphs to its left
                c = cover[0]; txt = c['s']
                k = len([o for o in inside(c, cx) if o is not ch])
                j, seen = 0, 0
                while j < len(txt) and seen < k:
                    if not txt[j].isspace(): seen += 1
                    j += 1
                lt, rt = txt[:j].rstrip(), txt[j:].lstrip()
                if not lt and not rt: continue
                items.remove(c)
                # the pieces take the PDF's own glyph edges, so word spaces survive
                pos = {id(o): (l2, w2) for o, t2, l2, w2, h2 in chars}
                before = [pos[id(o)] for o in inside(c, cx) if o is not ch]
                after = [pos[id(o)] for o in inside(c) if o is not ch and pos[id(o)][0] + pos[id(o)][1] / 2 > cx]
                if lt:
                    r_edge = max((l2 + w2 for l2, w2 in before), default=left)
                    items.append(dict(c, s=lt, w=max(1, r_edge - c['left'])))
                if rt:
                    l_edge = min((l2 for l2, w2 in after), default=left + w)
                    items.append(dict(c, s=rt, left=l_edge, w=max(1, c['left'] + c['w'] - l_edge)))
            items.append(new)
            n += 1
    print('recovered', n, 'glyphs pdftohtml dropped')


def roman(n):
    out = ''
    for v, s in ((10, 'x'), (9, 'ix'), (5, 'v'), (4, 'iv'), (1, 'i')):
        while n >= v: out += s; n -= v
    return out


def printed_of(pg):
    if pg <= 2: return ''
    if pg <= FRONT: return roman(pg - 2)
    return str(pg - FRONT)


def pdf_of(printed):
    printed = printed.strip()
    if printed.isdigit(): return int(printed) + FRONT
    for pg in range(3, FRONT + 1):
        if roman(pg - 2) == printed: return pg
    return None


# ---------------------------------------------------------------- drawings
def drawing_clusters(pg, items, gap=8):
    ras = WORK / f'r-{pg:03d}'
    subprocess.run(['pdftoppm', '-gray', '-r', '108', '-f', str(pg), '-l', str(pg), '-singlefile', str(PDF), str(ras)], check=True)
    a = np.asarray(Image.open(str(ras) + '.pgm').convert('L')) < 170
    a = a.copy(); H, W = a.shape
    for it in items:
        a[max(0, it['top'] - 2):min(H, it['top'] + it['h'] + 3), max(0, it['left'] - 2):min(W, it['left'] + it['w'] + 3)] = False
    h2, w2 = H // 2, W // 2
    g = a[:h2 * 2, :w2 * 2].reshape(h2, 2, w2, 2).any(axis=(1, 3))
    seen = np.zeros_like(g); boxes = []
    for y, x in zip(*np.nonzero(g)):
        if seen[y, x]: continue
        stack = [(y, x)]; seen[y, x] = True; y0 = y1 = y; x0 = x1 = x
        while stack:
            cy, cx = stack.pop()
            y0 = min(y0, cy); y1 = max(y1, cy); x0 = min(x0, cx); x1 = max(x1, cx)
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < h2 and 0 <= nx < w2 and g[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True; stack.append((ny, nx))
        boxes.append([int(x0) * 2, int(y0) * 2, int(x1) * 2 + 2, int(y1) * 2 + 2])
    boxes = merge_boxes([b for b in boxes if b[2] - b[0] >= 5 or b[3] - b[1] >= 5], gap)
    return boxes


def merge_boxes(boxes, gap):
    boxes = [list(b) for b in boxes]
    changed = True
    while changed:
        changed = False; out = []
        for b in boxes:
            for o in out:
                if b[0] <= o[2] + gap and o[0] <= b[2] + gap and b[1] <= o[3] + gap and o[1] <= b[3] + gap:
                    o[:4] = [min(o[0], b[0]), min(o[1], b[1]), max(o[2], b[2]), max(o[3], b[3])]
                    changed = True; break
            else:
                out.append(b)
        boxes = out
    return boxes


# ---------------------------------------------------------------- rows
def rows_of(items):
    """Group text into visual lines. Small type joins the nearest line as a
    sub- or superscript; lettering in drawing fonts is kept apart."""
    big = [i for i in items if i['role'] != 'other' and i['size'] >= 18]
    small = [i for i in items if i['role'] != 'other' and i['size'] < 18]
    rows = []
    for it in sorted(big, key=lambda i: (i['top'], i['left'])):
        for r in rows:
            if abs(r['top'] - it['top']) <= 4 and (it['size'] == r['size'] or (it['size'] < 30 and r['size'] < 30)):
                r['items'].append(it); break
        else:
            rows.append(dict(top=it['top'], size=it['size'], items=[it]))
    for it in small:
        best = min(rows, key=lambda r: abs(r['top'] + 4 - it['top'])) if rows else None
        if best and -12 <= it['top'] - best['top'] <= 16 and it['role'] != 'ex':
            it['script'] = 'sup' if it['top'] < best['top'] + 3 else 'sub'
            best['items'].append(it)
        else:
            rows.append(dict(top=it['top'], size=it['size'], items=[it]))
    for r in rows:
        r['items'].sort(key=lambda i: (i['left'], 0 if i.get('script') == 'sup' else 1))
        box(r)
    return sorted(rows, key=lambda r: r['top'])


def box(r):
    r['left'] = min(i['left'] for i in r['items'])
    r['right'] = max(i['left'] + i['w'] for i in r['items'])
    r['y0'] = min(i['top'] for i in r['items'])
    r['y1'] = max(i['top'] + i['h'] for i in r['items'])
    r['text'] = ''.join(i['s'] for i in r['items'])


def esc(s): return html.escape(s, quote=False)


def plain(s): return re.sub(r'<[^>]+>', '', s)


SCRIPT = dict(zip('ABCDEFGHIJKLMNOPQRSTUVWXYZ', '𝒜ℬ𝒞𝒟ℰℱ𝒢ℋℐ𝒥𝒦ℒℳ𝒩𝒪𝒫𝒬ℛ𝒮𝒯𝒰𝒱𝒲𝒳𝒴𝒵'))


def inline(it):
    s = esc(it['s'].strip())
    if not s: return ''
    r = it['role']
    if r == 'it': return f'<em>{s}</em>'
    if r == 'mi': return f'<var>{s}</var>'
    if r == 'sy' and re.fullmatch(r'[A-Z]+', s): return '<var class="cal">' + ''.join(SCRIPT[c] for c in s) + '</var>'
    if r == 'sf': return f'<span class="sf">{s}</span>'
    if r == 'bf': return f'<b>{s}</b>'
    if r == 'tt': return f'<code>{s}</code>'
    if r == 'sc': return f'<span class="sc">{s}</span>'
    return s


ACCENTS = {'\u02c6': '\u0302', '^': '\u0302', '¨': '\u0308', '˙': '\u0307', '´': '\u0301', '`': '\u0300',
           '˜': '\u0303', '~': '\u0303', '¯': '\u0304', 'ˇ': '\u030c', '˘': '\u0306', '˚': '\u030a'}
SPACING = {k for k in ACCENTS if ord(k) > 127}
LETTER = r'[A-Za-z\u0131\u0237\u0391-\u03a9\u03b1-\u03c9\u03d1\u03d5\u03d6\u03f1\u03f5]'
NEG = {'∈': '∉', '=': '≠', '⊆': '⊈', '⊇': '⊉', '⊂': '⊄', '⊃': '⊅', '≡': '≢', '∼': '≁', '≤': '≰', '≥': '≱', '∃': '∄'}


def fuse(its):
    """TeX sets an accent and a negation slash as separate glyphs over the
    letter or relation; put them back together as one character."""
    out = []
    for it in its:
        s = it['s']
        # inside one box: accent then letter, CMSY "6" (the \not slash) then a relation
        s = re.sub(r'([\u02c6¨˙´˜¯ˇ˘˚])\s?([A-Za-z\u0131\u0237])', lambda m: m.group(2).replace('\u0131', 'i').replace('\u0237', 'j') + ACCENTS[m.group(1)], s)
        if it['role'] == 'sy':
            s = re.sub(r'6\s*([∈=⊆⊇⊂⊃≡∼≤≥∃])', lambda m: NEG[m.group(1)], s)
        it = dict(it, s=s)
        if out:
            p = out[-1]; ps = p['s'].rstrip(); t = it['s'].lstrip()
            letter = re.match(LETTER, t)
            # accent box (or a box ending in an accent) sitting over the next letter
            if ps and ps[-1] in SPACING and letter and not it.get('script') and it['left'] <= p['left'] + p['w'] + 2 \
                    and (len(ps) > 1 or abs(it['left'] - p['left']) <= 8):
                c = t[0].replace('\u0131', 'i').replace('\u0237', 'j') + ACCENTS[ps[-1]] + t[1:]
                if len(ps) == 1:
                    out[-1] = dict(it, s=c, left=min(p['left'], it['left'])); continue
                out[-1] = dict(p, s=ps[:-1]); it = dict(it, s=c)
            # accent box sorted after the box holding the letter it sits on
            elif len(t) == 1 and t in SPACING and not p.get('script') and p['left'] - 2 <= it['left'] + it['w'] / 2 <= p['left'] + p['w'] + 2:
                k = (it['left'] + it['w'] / 2 - p['left']) / max(p['w'], 1) * len(ps)
                cands = [j for j, ch in enumerate(ps) if re.fullmatch(LETTER, ch)]
                if cands:
                    j = min(cands, key=lambda j: abs(j + 0.5 - k))
                    if abs(j + 0.5 - k) <= 1.5:
                        ch = ps[j].replace('\u0131', 'i').replace('\u0237', 'j')
                        out[-1] = dict(p, s=ps[:j] + ch + ACCENTS[t] + ps[j + 1:]); continue
            elif p['role'] == 'sy' and ps == '6' and 0 <= it['left'] - p['left'] <= 12 and t[:1] in NEG:
                out[-1] = dict(it, s=NEG[t[0]] + t[1:], left=p['left'], w=it['left'] + it['w'] - p['left']); continue
        out.append(it)
    return out


def render_line(r):
    out = []; prev_right = None; i = 0; its = fuse(r['items']); sig = False
    while i < len(its):
        it = its[i]
        gap = None if prev_right is None else it['left'] - prev_right
        sp = ' ' if gap is not None and gap > 2 and not it.get('script') else ''
        if it.get('script'):
            if i + 1 < len(its) and its[i + 1].get('script') and abs(its[i + 1]['left'] - it['left']) <= 2 and its[i + 1]['script'] != it['script']:
                a, b = (it, its[i + 1]) if it['script'] == 'sup' else (its[i + 1], it)
                out.append(f'<span class="ss"><sup>{inline(a)}</sup><sub>{inline(b)}</sub></span>')
                prev_right = max(a['left'] + a['w'], b['left'] + b['w']); i += 2; continue
            out.append(f"<{it['script']}>{inline(it)}</{it['script']}>")
        else:
            if gap is not None and gap > 100 and not sig and it['role'] == 'it' and its[-1]['left'] + its[-1]['w'] >= 740:
                out.append('<span class="signature">'); sig = True; sp = ''     # "Thanks!   David J. Finton, ..."
            out.append(sp + inline(it))
        prev_right = it['left'] + it['w']; i += 1
    if sig: out.append('</span>')
    s = ''.join(out)
    for tag in ('em', 'var', 'b', 'code'):
        s = re.sub(rf'</{tag}>(\s?)<{tag}>', r'\1', s)
    s = re.sub(r'</span>(\s?)<span class="sf">', r'\1', s)
    return s.strip()


JOIN = {'wave-length'}


def dehyphen(a, b):
    m1 = re.search(r"([A-Za-z]+)-$", a); m2 = re.match(r"([A-Za-z]+)", b)
    if not (m1 and m2): return True
    joined, hy = m1.group(1) + m2.group(1), m1.group(1) + '-' + m2.group(1)
    if hy.lower() in JOIN: return False
    if WORDS[hy] > 0 and WORDS[hy] >= WORDS[joined]: return True
    a_, b_ = m1.group(1), m2.group(1)
    if WORDS[joined] == 0 and len(a_) >= 3 and len(b_) >= 3 and WORDS[a_] >= 3 and WORDS[b_] >= 3:
        return True
    return False


def join_lines(parts):
    text = parts[0]
    for p in parts[1:]:
        pp = plain(text)
        if pp.endswith('-') and not pp.endswith('--'):
            if dehyphen(pp, plain(p)): text += p
            else: text = re.sub(r'-((?:</\w+>)*)$', r'\1', text) + p
        elif pp.endswith('—') or pp.endswith('/'):
            text += p
        else:
            text += ' ' + p
    for t in ('em', 'var', 'b', 'code'):
        text = re.sub(rf'</{t}>(\s?)<{t}>', r'\1', text)
    text = re.sub(r'</span>(\s?)<span class="sf">', r'\1', text)
    text = re.sub(r'<var>((?:[^<&]|&\w+;)*?)([,.;:]+)</var>', lambda m: (f'<var>{m.group(1)}</var>' if m.group(1).strip() else '') + m.group(2), text)
    text = re.sub(r'<span class="sf">([^<]*?)([,.;:]+)</span>', r'<span class="sf">\1</span>\2', text)
    return text.replace('<var></var>', '')


# ---------------------------------------------------------------- page layout
CAPTION = re.compile(r'\s*(Figure|Table)\s+(\d+):')
EQNUM = re.compile(r'^\((\d+)\)$')
MATHROLES = {'mi', 'sy', 'ex'}


def is_math_row(r):
    """A display equation (or other centred, built-up material)."""
    if CAPTION.match(r['text']): return False
    if r['size'] > 18: return False                       # headings
    roles = [i['role'] for i in r['items']]
    if 'ex' in roles: return True
    last = r['items'][-1]
    if EQNUM.match(last['s'].strip()) and last['left'] >= 720 and len(r['items']) > 1:
        return True
    if r['left'] >= 186 and not re.match(r'\s*\[\d+\]', r['text']): return True
    chars = sum(len(i['s']) for i in r['items'])
    mathc = sum(len(i['s']) for i in r['items'] if i['role'] in MATHROLES)
    if 160 <= r['left'] < 186 and r['right'] < 700 and chars and mathc / chars >= 0.3: return True
    return False


def find_regions(pg, items, rows):
    clusters = drawing_clusters(pg, PAGES[pg])   # mask every text box, folio included
    flow = [r for r in rows if not is_math_row(r) and not CAPTION.match(r['text'])]
    seeds = []
    for c in clusters:
        w, h = c[2] - c[0], c[3] - c[1]
        cy = (c[1] + c[3]) / 2
        inline_row = next((r for r in flow if r['y0'] - 6 <= cy <= r['y1'] + 6), None)
        if inline_row and h < 40 and w < 200:
            inline_row['drawn'] = True       # an overline or rule inside running text
            continue
        seeds.append(list(c))
    for it in items:
        if it['role'] == 'other':
            seeds.append([it['left'], it['top'], it['left'] + it['w'], it['top'] + it['h']])
    for r in rows:
        if is_math_row(r):
            seeds.append([r['left'], r['y0'], r['right'], r['y1']]); r['math'] = True
    if not seeds: return []
    # merge anything that touches or sits within 20 px vertically
    regs = []
    for s in sorted(seeds, key=lambda b: b[1]):
        for g in regs:
            if s[1] <= g[3] + 20 and g[1] <= s[3] + 20 and s[0] <= g[2] + 400 and g[0] <= s[2] + 400:
                g[:] = [min(g[0], s[0]), min(g[1], s[1]), max(g[2], s[2]), max(g[3], s[3])]; break
        else:
            regs.append(list(s))
    regs = merge_boxes(regs, 0)
    # absorb running-text rows that sit inside a region (labels set in the body font,
    # table cells, the parts of a built-up equation)
    while True:
        for r in rows: r.pop('region', None)
        grew = False
        for r in rows:
            if CAPTION.match(r['text']): continue
            hgt = max(1, r['y1'] - r['y0'])
            for k, g in enumerate(regs):
                ov = min(r['y1'], g[3]) - max(r['y0'], g[1])
                if ov > 0.5 * hgt and r['left'] < g[2] + 40 and r['right'] > g[0] - 40:
                    nb = [min(g[0], r['left']), min(g[1], r['y0']), max(g[2], r['right']), max(g[3], r['y1'])]
                    if nb != g: g[:] = nb; grew = True
                    r['region'] = k; break
        merged = merge_boxes(regs, 0)
        if len(merged) != len(regs): regs = merged; continue
        if not grew: break
    out = []
    for k, g in enumerate(regs):
        members = [r for r in rows if r.get('region') == k]
        labels = [it for it in items if it['role'] == 'other' and g[0] - 2 <= it['left'] and it['left'] + it['w'] <= g[2] + 2 and g[1] - 2 <= it['top'] and it['top'] + it['h'] <= g[3] + 2]
        out.append(dict(box=g, rows=members, labels=labels))
    return out


def caption_blocks(rows):
    """Caption rows ("Figure 12: ...") plus the lines that continue them."""
    caps = []
    i = 0
    while i < len(rows):
        r = rows[i]
        m = CAPTION.match(r['text'])
        if m and r.get('region') is None:
            group = [r]; j = i + 1
            while j < len(rows) and rows[j].get('region') is None and rows[j]['y0'] - group[-1]['y1'] < 22 \
                    and not CAPTION.match(rows[j]['text']) and rows[j]['size'] <= 18:
                group.append(rows[j]); j += 1
            for g in group: g['caption'] = True
            caps.append(dict(kind=m.group(1).lower(), n=int(m.group(2)), rows=group,
                             y0=group[0]['y0'], y1=group[-1]['y1']))
            i = j
        else:
            i += 1
    return caps


def svg_crop(pg, box, name, full_svg_cache={}):
    """Cut box (px at zoom 1.5) out of the page as a standalone vector SVG."""
    if pg not in full_svg_cache:
        f = WORK / f's-{pg:03d}.svg'
        subprocess.run(['pdftocairo', '-svg', '-f', str(pg), '-l', str(pg), str(PDF), str(f)], check=True)
        full_svg_cache.clear(); full_svg_cache[pg] = f.read_text(encoding='utf-8')
    src = full_svg_cache[pg]
    x0, y0, x1, y1 = [v / PX for v in box]
    ns = {'svg': 'http://www.w3.org/2000/svg', 'xlink': 'http://www.w3.org/1999/xlink'}
    ET.register_namespace('', ns['svg']); ET.register_namespace('xlink', ns['xlink'])
    root = ET.fromstring(src)
    defs = root.find('svg:defs', ns)
    keep = []
    for el in list(root):
        if el.tag.endswith('defs'): continue
        bb = element_bbox(el)
        if bb is None or (bb[0] <= x1 and bb[2] >= x0 and bb[1] <= y1 and bb[3] >= y0):
            keep.append(el)
        root.remove(el)
    # Plots can be thousands of tiny strokes with identical styles: join them into
    # one <path>, and drop precision nobody can see (1/10 pt or better).
    def rnd(v, dp):
        return str(round(float(v))) if dp == 0 else f'{float(v):.{dp}f}'.rstrip('0').rstrip('.')
    for el in [e for k in keep for e in k.iter()] + ([e for e in defs.iter()] if defs is not None else []):
        if el.tag.endswith('path') and el.get('d'):
            t = el.get('transform', '')
            scale = abs(nums(t)[0]) if t.startswith('matrix') else 1
            dp = 0 if scale < 0.2 else 2
            el.set('d', re.sub(r'-?\d+\.\d+(?:e-?\d+)?', lambda m: rnd(m.group(0), dp), el.get('d')))
        elif el.tag.endswith('use'):
            for a in ('x', 'y'):
                if el.get(a): el.set(a, rnd(el.get(a), 2))
    merged = []
    for el in keep:
        if el.tag.endswith('path') and el.get('d'):
            if merged and merged[-1].tag == el.tag and {k: v for k, v in merged[-1].attrib.items() if k != 'd'} == {k: v for k, v in el.attrib.items() if k != 'd'} \
                    and 'fill-rule' not in el.attrib:
                merged[-1].set('d', merged[-1].get('d').rstrip() + ' ' + el.get('d').strip()); continue
        merged.append(el)
    keep = merged
    used = set()
    for el in keep:
        root.append(el)
        for u in el.iter():
            for k, v in u.attrib.items():
                if k.endswith('href') and v.startswith('#'): used.add(v[1:])
                for ref in re.findall(r'url\(#([^)]+)\)', v): used.add(ref)
    if defs is not None:
        # glyph defs are <g><g id=glyph-..>; clip paths and images are direct children
        for holder in list(defs):
            if holder.get('id') is None:
                for gl in list(holder):
                    if gl.get('id') not in used: holder.remove(gl)
                if not len(holder): defs.remove(holder)
            elif holder.get('id') not in used:
                defs.remove(holder)
    w, h = x1 - x0, y1 - y0
    root.set('width', f'{w:.2f}pt'); root.set('height', f'{h:.2f}pt')
    root.set('viewBox', f'{x0:.2f} {y0:.2f} {w:.2f} {h:.2f}')
    out = ET.tostring(root, encoding='unicode')
    (FIGS / name).write_text('<?xml version="1.0" encoding="UTF-8"?>\n' + out + '\n', encoding='utf-8')
    return w, h


def nums(s): return [float(v) for v in re.findall(r'-?\d+(?:\.\d+)?(?:e-?\d+)?', s)]


def element_bbox(el):
    """Rough page-space bounding box of a top-level SVG element, or None if unknown."""
    xs, ys = [], []
    for e in el.iter():
        tag = e.tag.split('}')[-1]
        pts = []
        if tag == 'use':
            x, y = float(e.get('x', 0)), float(e.get('y', 0)); pts = [(x, y - 12), (x + 10, y + 4)]
        elif tag == 'path' and e.get('d'):
            v = nums(e.get('d')); pts = list(zip(v[0::2], v[1::2]))
        elif tag in ('rect', 'image'):
            x, y = float(e.get('x', 0)), float(e.get('y', 0))
            pts = [(x, y), (x + float(e.get('width', 0)), y + float(e.get('height', 0)))]
        if not pts: continue
        t = e.get('transform')
        if t and t.startswith('matrix'):
            a, b, c, d, tx, ty = nums(t)
            pts = [(a * x + c * y + tx, b * x + d * y + ty) for x, y in pts]
        for x, y in pts: xs.append(x); ys.append(y)
    if not xs: return None
    return min(xs), min(ys), max(xs), max(ys)


def sec_id(num): return 'sec-' + num.replace('.', '-')


def slug(s): return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


BIB = False


def classify(r, prev, prev_bottom):
    size = r['size']; ro = r['items'][0]['role']; L = r['left']
    first = r['items'][0]['s'].strip()
    gap = r['y0'] - prev_bottom if prev_bottom is not None else 999
    if size >= 30: return 'h1'
    if size >= 25 and ro == 'bf': return 'h2'
    if size >= 21 and ro == 'bf': return 'h3'
    if ro == 'bf' and len(r['items']) <= 8 and r['right'] < 700 and L <= 137: return 'h4'
    if re.match(r'\[\d+\]', first) and (138 <= L <= 152 or (BIB and 128 <= L <= 152)): return 'bib'
    if prev and prev[0] in ('bib', 'bibcont') and 165 <= L <= 178 and gap < 20: return 'same'
    if prev is None and prev_bottom is None and 165 <= L <= 178 and BIB: return 'bibcont'
    if 150 <= L <= 158 and re.match(r'(\d+\.|•|\(\w+\))', first): return 'li'
    if 170 <= L <= 185 and r['right'] >= 785:
        return 'same' if prev and prev[0] in ('li', 'licont') and gap < 25 else 'licont'
    if 155 <= L <= 165: return 'p'
    if L <= 137:
        if prev and prev[0] in ('p', 'cont', 'noindent') and gap < 25: return 'same'
        return 'cont' if prev is None and prev_bottom is None else 'noindent'
    if 170 <= L <= 185:
        if prev and prev[0] in ('li', 'licont') and gap < 25: return 'same'
        if prev and prev[0] == 'quote' and gap < 25: return 'same'
        return 'quote'
    return 'center'


def build_page(pg):
    items = PAGES[pg]
    rows = rows_of(items)
    folio = None
    if rows and rows[0]['top'] < 120 and rows[0]['left'] > 700:
        folio = rows.pop(0)
    regions = find_regions(pg, [i for i in items if not (folio and i in folio['items'])], rows)
    caps = caption_blocks(rows)
    # attach each caption to the nearest region
    # captions here are printed under their figure or table: prefer the drawing
    # just above that has no caption yet, then one just below, then any near one
    for c in sorted(caps, key=lambda c: c['y0']):
        above = [(c['y0'] - g['box'][3], g) for g in regions if -4 <= c['y0'] - g['box'][3] < 140 and not g.get('caps')]
        below = [(g['box'][1] - c['y1'], g) for g in regions if -4 <= g['box'][1] - c['y1'] < 80 and not g.get('caps')]
        near = [(min(abs(c['y0'] - g['box'][3]), abs(g['box'][1] - c['y1'])), g) for g in regions]
        near = [t for t in near if t[0] < 80]
        pick = min(above or below or near, key=lambda t: t[0], default=None)
        if pick:
            pick[1].setdefault('caps', []).append(c)
    stream = []   # (top, kind, payload)
    for r in rows:
        if r.get('region') is not None or r.get('caption'): continue
        stream.append((r['y0'], 'row', r))
    for k, g in enumerate(regions):
        stream.append((g['box'][1], 'region', g))
    for c in caps:
        if not any(c in g.get('caps', []) for g in regions):
            stream.append((c['y0'], 'lonecap', c))
    stream.sort(key=lambda t: t[0])
    blocks = []; prev = None; prev_bottom = None
    for top, what, x in stream:
        if blocks and blocks[-1][0] == 'region' and len(blocks[-1]) == 3:
            blocks[-1].append(top)
        if what == 'region':
            blocks.append(['region', x, prev_bottom]); prev = None
            prev_bottom = max([x['box'][3]] + [c['y1'] for c in x.get('caps', [])])
            continue
        if what == 'lonecap':
            blocks.append(['lonecap', x, prev_bottom]); prev = None; prev_bottom = x['y1']; continue
        kind = classify(x, prev, prev_bottom)
        if kind == 'same' or (kind in ('h2', 'h3') and prev and prev[0] == kind) or \
                (kind == 'h1' and prev and prev[0] == 'h1' and not re.match(r'Chapter \d+$', prev[1][0]['text'].strip())):
            prev[1].append(x)
        else:
            prev = [kind, [x], prev_bottom]; blocks.append(prev)
        prev_bottom = x['y1']
    return folio, blocks, regions


def region_html(pg, k, g, prev_bottom, next_top):
    caps = sorted(g.get('caps', []), key=lambda c: c['y0'])
    kind = caps[0]['kind'] if caps else 'math'
    eqs = []
    for r in g['rows']:
        last = r['items'][-1]['s'].strip()
        m = EQNUM.match(last)
        if m and r['items'][-1]['left'] >= 700: eqs.append(m.group(1))
    if kind in ('figure', 'table'):
        rid = f"{kind}-{caps[0]['n']}"; name = f"p{pg:03d}-{rid}.svg"
    elif eqs:
        rid = f'eq-{eqs[0]}'; name = f'p{pg:03d}-{rid}.svg'
    else:
        rid = None; name = f'p{pg:03d}-{k + 1}.svg'
    b = list(g['box']); pad = 4
    b = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad]
    w, h = svg_crop(pg, b, name)
    text_rows = sorted(g['rows'], key=lambda r: r['top'])
    alt = ' '.join(plain(render_line(r)) for r in text_rows)
    if g['labels']:
        alt = (alt + ' ' + ' '.join(i['s'].strip() for i in sorted(g['labels'], key=lambda i: (i['top'], i['left'])))).strip()
    alt = re.sub(r'\s+', ' ', alt).strip()
    if kind == 'figure': alt = f"Drawing for Figure {caps[0]['n']}" + (f": labels {alt}" if alt else '')
    alt = html.escape(alt[:600])
    left = b[0] / PX - 90
    top_gap = (b[1] - prev_bottom) / PX - 6.7 if prev_bottom is not None else b[1] / PX - 97
    bottom = max([b[3]] + [c['y1'] for c in caps])
    bot_gap = (next_top - bottom) / PX - 6.7 if next_top is not None else 0
    style = f'margin: {max(0, top_gap):.1f}pt 0 {max(0, bot_gap):.1f}pt {left:.1f}pt'
    img = f'<img src="../figures/{name}" style="width: {w:.1f}pt; margin-left: {left:.1f}pt" alt="{alt}">' if kind in ('figure', 'table') \
        else f'<img src="../figures/{name}" style="width: {w:.1f}pt" alt="{alt}">'
    extra = ''.join(f'<span id="eq-{n}" class="anchor"></span>' for n in eqs[1:]) if kind == 'math' or eqs else ''
    if kind in ('figure', 'table'):
        # one region can hold two captions (a table drawn beside a figure):
        # each goes above or below the drawing as printed; the second gets its own id
        above, below = [], []
        for j, c in enumerate(caps):
            t = join_lines([render_line(r) for r in c['rows']])
            up = c['y1'] <= g['box'][1] + 4
            gap = (g['box'][1] - pad - c['y1'] if up else c['y0'] - g['box'][3] - pad) / PX - 6.7
            st = f' style="margin-{"bottom" if up else "top"}: {max(0, gap):.1f}pt"'
            h_ = f'<figcaption{st}>{t}</figcaption>' if j == 0 else \
                f'<div class="figcaption" id="{c["kind"]}-{c["n"]}"{st}>{t}</div>'
            (above if up else below).append(h_)
        inner = '\n'.join(above + [img] + below)
        idattr = f' id="{rid}"'
        return f'<figure class="pdf {kind}"{idattr} style="margin: {max(0, top_gap):.1f}pt 0 {max(0, bot_gap):.1f}pt">\n{extra}{inner}\n</figure>', rid, eqs
    idattr = f' id="{rid}"' if rid else ''
    return f'<div class="math"{idattr} style="{style}">{extra}{img}</div>', rid, eqs


def to_html(pg, folio, blocks, regions):
    out = []; ids = []
    for bi, blk in enumerate(blocks):
        kind = blk[0]
        if kind == 'region':
            g = blk[1]; k = regions.index(g)
            nxt = None
            h, rid, eqs = region_html(pg, k, g, blk[2], blk[3] if len(blk) > 3 else None)
            out.append(h)
            if rid: ids.append(rid)
            ids += [f'eq-{n}' for n in eqs[1:]]
            continue
        if kind == 'lonecap':
            c = blk[1]
            t = join_lines([render_line(r) for r in c['rows']])
            out.append(f'<p class="caption" id="{c["kind"]}-{c["n"]}">{t}</p>'); ids.append(f'{c["kind"]}-{c["n"]}')
            continue
        rs = blk[1]
        text = join_lines([render_line(r) for r in rs])
        pl = plain(text)
        if kind in ('h1', 'h2', 'h3', 'h4'): text = re.sub(r'</?b>', '', text)
        if kind == 'h1':
            if len(rs) > 1: text = '<br>\n'.join(re.sub(r'</?b>', '', render_line(r)) for r in rs)   # keep the printed line break
            m = re.match(r'Chapter (\d+)', pl)
            if m:
                out.append(f'<p class="chapter-label">{text}</p>'); continue
            label = next((o for o in reversed(out) if o.startswith('<p class="chapter-label">')), None)
            cid = 'chapter-' + re.search(r'\d+', label).group(0) if label else slug(pl)
            cls = '' if label else ' class="unnumbered"'
            out.append(f'<h1 id="{cid}"{cls}>{text}</h1>'); ids.append(cid)
        elif kind in ('h2', 'h3'):
            m = re.match(r'(\d+(?:\.\d+)+)\s+(.*)', pl)
            if m:
                out.append(f'<{kind} id="{sec_id(m.group(1))}"><span class="secno">{m.group(1)}</span> {text[text.find(m.group(2)[:6]):] if m.group(2)[:6] in text else esc(m.group(2))}</{kind}>')
                ids.append(sec_id(m.group(1)))
            else:
                out.append(f'<{kind} id="{slug(pl)}">{text}</{kind}>')
        elif kind == 'h4':
            out.append(f'<h4 id="{slug(pl)}">{text}</h4>')
        elif kind == 'p': out.append(f'<p>{text}</p>')
        elif kind == 'cont': out.append(f'<p class="cont">{text}</p>')
        elif kind == 'noindent': out.append(f'<p class="noindent">{text}</p>')
        elif kind == 'quote': out.append(f'<blockquote><p>{text}</p></blockquote>')
        elif kind in ('li', 'licont'):
            if kind == 'li':
                m = re.match(r'\s*(\d+)\.\s*', pl)
                if m:
                    text = re.sub(r'^(\s*(?:<[^>]+>)*)\d+\.\s*', r'\1', text)
                    item = f'  <li value="{m.group(1)}">{text}</li>'; tag = 'ol'
                else:
                    text = re.sub(r'^(\s*(?:<[^>]+>)*)•\s*', r'\1', text)
                    item = f'  <li>{text}</li>'; tag = 'ol' if text.startswith('(') else 'ul'
            else:
                item = f'  <li class="cont">{text}</li>'; tag = 'ol'
            if out and re.search(r'</[ou]l>$', out[-1]):
                out[-1] = out[-1][:-5] + item + '\n' + out[-1][-5:]
            else:
                out.append(f'<{tag}>\n' + item + f'\n</{tag}>')
        elif kind == 'bib':
            m = re.match(r'\s*\[(\d+)\]\s*', pl)
            text = re.sub(r'^(\s*(?:<[^>]+>)*)\[\d+\]\s*', r'\1', text)
            out.append(f'<p class="bib" id="bib-{m.group(1)}"><span class="bib-n">[{m.group(1)}]</span> {text}</p>')
            ids.append(f'bib-{m.group(1)}')
        elif kind == 'bibcont': out.append(f'<p class="bib cont">{text}</p>')
        else: out.append(f'<p class="display">{text}</p>')
    return out, ids


# ---------------------------------------------------------------- front matter
TOP0 = 144          # pdftohtml top of the first text line on a page (the sheet's top padding)


def title_page(pg):
    """Title and copyright pages: each line placed where the PDF has it,
    centred on the text block."""
    items = [dict(i) for i in PAGES[pg]]
    for i in items:
        if i['s'] == '': i['s'] = '©'      # Symbol's copyright sign, in a private-use slot
    for i in [i for i in PAGES[pg] if False]: pass
    rows = rows_of([dict(i, role='rm') if i['role'] == 'other' else i for i in items])
    out = ['<div class="titlepage">']
    for r in rows:
        size = r['size'] / PX
        top = r['y0'] / PX - 6.67 - 0.1 * size          # line-height 1.2; see .folio for the 6.67
        out.append(f'<p style="top: {top:.1f}pt; font-size: {size:.2f}pt">{render_line(r)}</p>')
    out.append('</div>')
    return ['\n'.join(out)], []


ENTRY_NUM = re.compile(r'^(\d+(?:\.\d+)*)$')
PAGE_NO = re.compile(r'^(.*?)(?:\s*(?:\.\s*){2,})?\s*(\d+|[ivxl]+)\s*$')


def toc_page(pg):
    """Contents, List of Tables, List of Figures: each entry a link to the
    page (and the heading, figure or table) it names, with dot leaders."""
    items = PAGES[pg]
    rows = rows_of(items)
    out, ids = [], []
    if rows and rows[0]['top'] < 120 and rows[0]['left'] > 700: rows.pop(0)      # folio
    kind = 'contents'
    head = None
    if rows and rows[0]['size'] >= 30:
        head = rows.pop(0); t = plain(render_line(head)).strip()
        hid = slug(t); ids.append(hid)
        out.append(f'<h1 id="{hid}" class="unnumbered">{esc(t)}</h1>')
    first_name = plain(render_line(rows[0])) if rows else ''
    if 5 <= pg <= 9: kind = 'contents'
    elif pg == 10: kind = 'table'
    else: kind = 'figure'
    base = 256 if head else TOP0
    # group rows into entries: an entry ends on the row that carries its page number
    entries, cur = [], None
    for r in rows:
        its = [dict(i) for i in r['items'] if not re.fullmatch(r'[\s.]*', i['s'])]
        if not its: continue
        first = its[0]['s'].strip()
        # an entry runs until the row that carries its page number
        if cur is None or its[0]['role'] == 'bf':
            cur = dict(rows=[], top=r['y0'], items=[], bold=its[0]['role'] == 'bf'); entries.append(cur)
        cur['rows'].append(r); cur['items'].append(its)
        m = PAGE_NO.match(its[-1]['s'])
        if m and (its[-1]['left'] + its[-1]['w'] >= 740):
            cur['page'] = m.group(2)
            its[-1]['s'] = m.group(1)
            if not its[-1]['s'].strip(): its.pop()
            cur = None if True else cur
    prev_y = None
    blocks = []
    for e in entries:
        lines = e['items']
        num = None; numleft = lines[0][0]['left']
        f0 = lines[0][0]['s'].strip()
        if ENTRY_NUM.match(f0):
            num = f0; lines[0] = lines[0][1:]
        elif e['bold']:
            m = re.match(r'(\d+)\s+(.*)', f0)
            if m: num = m.group(1); lines[0][0] = dict(lines[0][0], s=m.group(2))
        titleleft = lines[0][0]['left'] if lines[0] else numleft + 40
        parts = []
        for its in lines:
            if not its: continue
            parts.append(render_line(dict(items=its)))
        title = join_lines(parts) if parts else ''
        title = re.sub(r'(?:\s*\.){2,}\s*$', '', title)
        title = re.sub(r'(?:\s*\.){3,}\s*', ' ', title).strip()
        title = re.sub(r'</?b>', '', title)
        page = e.get('page')
        href = None
        if page:
            tp = pdf_of(page)
            if tp:
                href = f'p{tp:03d}.html'
                anchor = None
                if kind == 'contents':
                    if num and '.' not in num: anchor = f'chapter-{num}'
                    elif num: anchor = sec_id(num)
                    elif tp > FRONT: anchor = slug(plain(title))
                else:
                    anchor = f'{kind}-{num}' if num else None
                if anchor and anchor_exists(tp, anchor): href += '#' + anchor
        level = 0 if (e['bold'] or not num) and kind == 'contents' else num.count('.') + (1 if kind == 'contents' else 0) if num else 1
        mt = (e['top'] - (prev_y + 38 if prev_y is not None else base)) / PX
        prev_y = e['rows'][-1]['y0']
        style = [f'padding-left: {(numleft - 135) / PX:.1f}pt']
        if mt > 1.5: style.append(f'margin-top: {mt:.1f}pt')
        numw = (titleleft - numleft) / PX
        cls = 'toc-entry' + (' toc-major' if e['bold'] else '')
        inner = (f'<span class="toc-num" style="width: {numw:.1f}pt">{num}</span>' if num and not e['bold'] else
                 (f'<span class="toc-num">{num}</span> ' if num else ''))
        inner += f'<span class="toc-title">{title}</span>'
        if page:
            if not e['bold']: inner += '<span class="leader" aria-hidden="true"></span>'
            else: inner += '<span class="gap"></span>'
            inner += f'<span class="toc-page">{page}</span>'
        tag = f'<a href="{href}">' if href else '<span class="nolink">'
        end = '</a>' if href else '</span>'
        blocks.append(f'  <li class="{cls}" style="{"; ".join(style)}">{tag}{inner}{end}</li>')
    out.append(f'<ol class="toc toc-{kind}">\n' + '\n'.join(blocks) + '\n</ol>')
    return out, ids


_ANCHORS = {}


def anchor_exists(tp, anchor):
    f = OUT / f'p{tp:03d}.html'
    if tp not in _ANCHORS:
        _ANCHORS[tp] = set(re.findall(r'id="([^"]+)"', f.read_text(encoding='utf-8'))) if f.exists() else None
    ids = _ANCHORS[tp]
    return ids is None or anchor in ids



# Browser-tab titles. Change COVER_TITLE to change what the tab says when the site opens.
COVER_TITLE = 'Cognitive Economy and the Role of Representation in On-Line Learning'
TITLE_SUFFIX = 'Finton, Cognitive Economy (2002)'

PAGE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<link rel="stylesheet" href="../css/dissertation.css">
<link rel="stylesheet" href="../css/reader.css">
<script type="module" src="../js/reader.js"></script>
</head>
<body data-pdf-page="{pdf}" data-printed-page="{printed}">
<main class="sheet{sheetclass}">
{folio}
{body}

</main>

<!-- Notes for this page. Mark a phrase with <a class="term" href="#n-name">phrase</a>
     (or a figure with data-note="n-name"), then write the note as an
     <aside class="note" id="n-name"> in this section. -->
<section class="notes" aria-label="Notes on this page">
</section>
</body>
</html>
"""

ABBR = ('p.', 'pp.', 'e.g.', 'i.e.', 'et al.', 'cf.', 'vs.', 'Fig.', 'Dr.', 'Prof.', 'Eq.', 'Ph.D.')


def one_sentence_per_line(block):
    if not block.startswith(('<p', '<blockquote', '  <li')): return block
    if block.startswith('<p class="bib'): return block
    out, depth, i = [], 0, 0
    for j, ch in enumerate(block):
        if ch == '<': depth += 1
        elif ch == '>': depth -= 1
        elif ch == ' ' and depth == 0 and j > 0:
            before = block[i:j]
            pl = plain(before)
            if re.search(r'[.?!][”’)]?$', pl) and re.match(r'[A-Z“(]', re.sub(r'^(<[^>]+>)+', '', block[j + 1:])) \
                    and not pl.endswith(ABBR) and not re.search(r'\b[A-Z]\.$', pl):
                out.append(before); i = j + 1
    out.append(block[i:])
    return '\n'.join(out)


def page_html(pg, blocks, sheetclass=''):
    printed = printed_of(pg)
    title = f'Page {printed}' if printed else ('Title page' if pg == 1 else 'Copyright page')
    # The cover's browser tab shows the dissertation's own title; other pages keep 'Page N · Finton, ...'.
    title = COVER_TITLE if pg == 1 else f'{title} · {TITLE_SUFFIX}'
    blocks = [b if b.startswith(('<ol class="toc', '<div class="titlepage')) else
              one_sentence_per_line(b) if not b.startswith('<ol') and not b.startswith('<ul') else
              '\n'.join(one_sentence_per_line(l) if l.startswith('  <li') else l for l in b.split('\n')) for b in blocks]
    folio = f'<div class="folio">{printed}</div>\n' if printed else ''
    return PAGE.format(title=title, pdf=pg, printed=printed or '–', folio=folio,
                       body='\n\n'.join(blocks), sheetclass=sheetclass)


def mark_runs_on(result, first, last):
    for pg in range(first, last):
        if pg + 1 not in result: continue
        nxt = result[pg + 1]
        if not nxt: continue
        carried = nxt[0].startswith('<p class="cont">') or nxt[0].startswith('<p class="bib cont">') or \
            (re.match(r'<[ou]l>', nxt[0]) and nxt[0].split('\n')[1].startswith('  <li class="cont">'))
        if not carried: continue
        b = result[pg]
        if not b: continue
        if b[-1].startswith('<p>'): b[-1] = '<p class="runs-on">' + b[-1][3:]
        elif b[-1].startswith('<p class="') and not b[-1].startswith('<p class="display'):
            b[-1] = b[-1].replace('<p class="', '<p class="runs-on ', 1)
        elif re.match(r'<[ou]l>', b[-1]):
            i = b[-1].rfind('  <li'); b[-1] = b[-1][:i] + b[-1][i:].replace('  <li', '  <li class="runs-on"', 1).replace('class="runs-on" class="cont"', 'class="runs-on cont"')


def main():
    OUT.mkdir(exist_ok=True); FIGS.mkdir(exist_ok=True)
    recover_glyphs()
    result, idmap = {}, {}
    global BIB
    for pg in range(FIRST, LAST + 1):
        BIB = pg >= 260
        if pg <= 2: out, ids = title_page(pg)
        elif 5 <= pg <= FRONT: out, ids = toc_page(pg)
        else:
            folio, blocks, regions = build_page(pg)
            out, ids = to_html(pg, folio, blocks, regions)
        result[pg] = out
        for i in ids: idmap.setdefault(i, pg)
    mark_runs_on(result, FIRST, LAST)
    for pg in range(FIRST, LAST + 1):
        f = OUT / f'p{pg:03d}.html'
        if f.exists() and not FORCE:
            print('kept (exists):', f.name); continue
        f.write_text(page_html(pg, result[pg], ' frontmatter' if pg <= 2 else ''), encoding='utf-8')
    (WORK / 'ids.json').write_text(json.dumps(idmap))
    print('converted', LAST - FIRST + 1, 'pages; ids in', WORK / 'ids.json')


if __name__ == '__main__':
    main()
