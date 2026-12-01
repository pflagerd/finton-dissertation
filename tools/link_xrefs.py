"""Turn printed cross-references into links: "Figure 12", "Table 3",
"Equation 44", "Section 5.2.1", "Chapter 6" and citations like "[27]" or
"[3, 41]" become <a class="xref"> links to the page that holds them.

  python3 tools/link_xrefs.py [FIRST LAST]

Reads every page's id="..." to learn where each figure, table, equation,
section, chapter and bibliography entry is. Changes only text between tags
(never alt text or attributes), skips text already inside a link, and is
safe to run again: what's already linked is left alone. By default it works
on PDF pages 46-265 and leaves Chapter 1 (pages 14-45, edited by hand) alone.
"""
import pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
FIRST, LAST = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (46, 265)
where = {}
for f in sorted((root / 'pages').glob('p*.html')):
    for i in re.findall(r'\bid="([^"]+)"', f.read_text(encoding='utf-8')):
        where.setdefault(i, f.name)


def link(target, text, here):
    f = where.get(target)
    if not f: return None
    href = f'#{target}' if f == here else f'{f}#{target}'
    return f'<a class="xref" href="{href}">{text}</a>'


def numbers(kind, here):
    """'Figure 12', 'Figures 12 and 13', 'Equations 59 and 60' ..."""
    def sub(m):
        word, rest = m.group(1), m.group(2)
        def one(n):
            return link(f'{kind}-{n.group(0)}', n.group(0), here) or n.group(0)
        if word.endswith('s'):
            return word + re.sub(r'\d+', one, rest)
        l = link(f'{kind}-{re.match(r"\d+", rest.strip()).group(0)}', word + rest, here)
        return l or m.group(0)
    return sub


def fix_text(t, here):
    t = re.sub(r'\b(Figures?)(\s(?:\d+(?:,\s|\sand\s|–)?)+)', numbers('figure', here), t)
    t = re.sub(r'\b(Tables?)(\s(?:\d+(?:,\s|\sand\s|–)?)+)', numbers('table', here), t)
    t = re.sub(r'\b(Equations?)(\s(?:\d+(?:,\s|\sand\s|–)?)+)', numbers('eq', here), t)
    t = re.sub(r'\b(Sections?)\s(\d+(?:\.\d+)+)',
               lambda m: link('sec-' + m.group(2).replace('.', '-'), m.group(0), here) or m.group(0), t)
    t = re.sub(r'\b(Chapters?)\s(\d+)\b', lambda m: link(f'chapter-{m.group(2)}', m.group(0), here) or m.group(0), t)
    # Bibliography numbers start at 1, so a bracket with a 0 in it, such as the interval
    # [0, 1], is maths, not a citation; so is a bracket just after ∈, as in c ∈ [2, 20].
    is_maths = lambda m: '0' in re.findall(r'\d+', m.group(1)) or t[:m.start()].rstrip().endswith('∈')
    t = re.sub(r'\[(\d+(?:,\s?\d+)*)\]', lambda m: m.group(0) if is_maths(m) else '[' + re.sub(
        r'\d+', lambda n: link(f'bib-{n.group(0)}', n.group(0), here) or n.group(0), m.group(1)) + ']', t)
    return t


def fix_page(s, here):
    head, sep, rest = s.partition('<main')
    main, sep2, tail = rest.partition('</main>')
    out, depth_a, skip = [], 0, 0
    for part in re.split(r'(<[^>]+>)', main):
        if part.startswith('<'):
            tag = part[1:].split()[0].rstrip('>').lower() if len(part) > 2 else ''
            if tag == 'a': depth_a += 1
            elif tag == '/a': depth_a -= 1
            out.append(part)
        elif depth_a or not part.strip():
            out.append(part)
        else:
            out.append(fix_text(part, here))
    main = ''.join(out)
    # a caption's own "Figure 5:" is not a reference to itself
    main = re.sub(r'(<figcaption[^>]*>|<p class="caption"[^>]*>|<div class="figcaption"[^>]*>)<a class="xref" href="#[^"]*">([^<]*)</a>', r'\1\2', main)
    return head + sep + main + sep2 + tail


n = 0
for pg in range(FIRST, LAST + 1):
    f = root / 'pages' / f'p{pg:03d}.html'
    if not f.exists(): continue
    s = f.read_text(encoding='utf-8')
    t = fix_page(s, f.name)
    if t != s:
        f.write_text(t, encoding='utf-8'); n += t.count('class="xref"') - s.count('class="xref"')
print('cross-reference links changed by', n)
