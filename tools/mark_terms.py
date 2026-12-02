#!/usr/bin/env python3
"""Mark the three title terms, "intelligent agent" and "reinforcement learning", wherever they appear in the dissertation's running text.

    python3 tools/mark_terms.py            # mark pages/p003.html ... pages/p265.html
    python3 tools/mark_terms.py --dry-run  # only count what it would mark

Each "cognitive economy", "representation(s)", "on-line" (with "learning" when it
follows), "intelligent agent(s)" and "reinforcement learning" becomes <a class="term" href="w0N-....html">...</a>, which opens that term's
pop-up. Where Dr. Finton uses the term in a specifically different sense, the link gets
a #...-ctx-... hash naming a context section of the write-up (data-tab="context"),
which adds a tab for that sense and opens the pop-up on it. CONTEXTS below says which.

Left alone: text already inside a link, headings, the contents and lists of figures
and tables, the bibliography, the title and copyright pages, the hidden notes, maths,
comments and anything in <head>. Running it again changes nothing, because marked
text is already inside a link. "representational" and other inflections are not
marked.
"""
import re
import sys
from pathlib import Path

PAGES = Path(__file__).resolve().parent.parent / 'pages'

TERMS = [
    ('w01-cognitive-economy.html', re.compile(r'\bcognitive\s+economy\b', re.I)),
    ('w02-representation.html', re.compile(r'\brepresentations?\b', re.I)),
    ('w03-on-line-learning.html', re.compile(r'\bon-line(?:\s+learning)?\b', re.I)),
    ('w04-intelligent-agent.html', re.compile(r'\bintelligent\s+agents?\b', re.I)),
    ('w05-reinforcement-learning.html', re.compile(r'\breinforcement\s+learning\b', re.I)),
]

# Context tabs. Each rule: (write-up, context id, test). A test is either
# ('line', file, text) - the term on a line of that page containing text - or
# ('before', regex) / ('after', regex) on the words right before or after the term.
CONTEXTS = [
    # cognitive economy
    ('w01-cognitive-economy.html', 'ce-ctx-storage', ('line', 'p037.html', 'has also been used in the literature')),
    ('w01-cognitive-economy.html', 'ce-ctx-storage', ('line', 'p037.html', 'two different definitions')),
    ('w01-cognitive-economy.html', 'ce-ctx-storage', ('line', 'p037.html', 'Collins and Quillian (1969) used the term')),
    ('w01-cognitive-economy.html', 'ce-ctx-storage', ('line', 'p038.html', 'Although Conrad')),
    ('w01-cognitive-economy.html', 'ce-ctx-perception', ('line', 'p039.html', 'type of cognitive economy')),
    ('w01-cognitive-economy.html', 'ce-ctx-perception', ('line', 'p040.html', 'The advantage of this kind of categorization')),
    ('w01-cognitive-economy.html', 'ce-ctx-rosch', ('line', 'p093.html', 'Under the heading')),
    ('w01-cognitive-economy.html', 'ce-ctx-rescher', ('line', 'p094.html', 'In his book')),
    ('w01-cognitive-economy.html', 'ce-ctx-amount', ('line', 'p073.html', 'the increased cognitive economy')),
    ('w01-cognitive-economy.html', 'ce-ctx-amount', ('line', 'p090.html', 'The most effective representations exhibit high')),
    ('w01-cognitive-economy.html', 'ce-ctx-amount', ('line', 'p116.html', 'high degree of cognitive economy')),
    ('w01-cognitive-economy.html', 'ce-ctx-amount', ('line', 'p199.html', 'but with improved cognitive economy')),
    ('w01-cognitive-economy.html', 'ce-ctx-amount', ('line', 'p206.html', 'The price we pay')),
    ('w01-cognitive-economy.html', 'ce-ctx-people', ('line', 'p255.html', 'human cognition appears')),
    ('w01-cognitive-economy.html', 'ce-ctx-people', ('line', 'p255.html', 'experts appear to develop representations')),
    ('w01-cognitive-economy.html', 'ce-ctx-people', ('line', 'p259.html', 'govern human decision-making')),
    # representation
    ('w02-representation.html', 'rep-ctx-environment', ('line', 'p091.html', 'Figure 11 shows in schematic form')),
    ('w02-representation.html', 'rep-ctx-environment', ('line', 'p091.html', 'is its environment')),
    ('w02-representation.html', 'rep-ctx-environment', ('line', 'p091.html', 'in Figure 11, the representation groups')),
    ('w02-representation.html', 'rep-ctx-environment', ('line', 'p092.html', 'Figure 11: The agent')),
    ('w02-representation.html', 'rep-ctx-discrete', ('before', r'\bdiscrete\s+$')),
    ('w02-representation.html', 'rep-ctx-partition', ('before', r'\bpartition(?:ed)?\s+$|\bup—partition\s+$|\bright—partition\s+$')),
    ('w02-representation.html', 'rep-ctx-partition', ('after', r'^\s+is\s+a\s+partition\b|^\s+was\s+a\s+partition\b')),
    ('w02-representation.html', 'rep-ctx-overlap', ('before', r'\bcoarse[- ]coded\s+$|\blocalist\s+$')),
    ('w02-representation.html', 'rep-ctx-overlap', ('after', r'^\s+is\s+not\s+a\s+partition\b')),
    ('w02-representation.html', 'rep-ctx-designed', ('before', r'\b162-box\s+$|\bhand-designed\s+$|\bgenerated\s+$')),
    ('w02-representation.html', 'rep-ctx-designed', ('line', 'p249.html', 'which had been hand-designed')),
    ('w02-representation.html', 'rep-ctx-people', ('before', r'\bexpert\s+$')),
    ('w02-representation.html', 'rep-ctx-people', ('line', 'p255.html', 'experts appear to develop representations')),
    ('w02-representation.html', 'rep-ctx-people', ('line', 'p259.html', 'when our representation proves')),
    ('w02-representation.html', 'rep-ctx-people', ('line', 'p038.html', 'It is based on a model of representation')),
    # on-line
    ('w03-on-line-learning.html', 'ol-ctx-algorithms', ('line', 'p117.html', 'implemented in on-line algorithms')),
    ('w03-on-line-learning.html', 'ol-ctx-algorithms', ('line', 'p133.html', 'implemented in on-line algorithms')),
    # intelligent agent
    ('w04-intelligent-agent.html', 'ia-ctx-general', ('line', 'p199.html', 'feature extraction by intelligent agents')),
    # reinforcement learning: the field (checked first), then the methods and learners
    ('w05-reinforcement-learning.html', 'rl-ctx-field', ('line', 'p017.html', 'is an important field of study')),
    ('w05-reinforcement-learning.html', 'rl-ctx-field', ('after', r'^\s+studies\b')),
    ('w05-reinforcement-learning.html', 'rl-ctx-field', ('line', 'p020.html', 'Modern reinforcement learning descends')),
    ('w05-reinforcement-learning.html', 'rl-ctx-field', ('line', 'p020.html', 'From optimal control, reinforcement learning gained')),
    ('w05-reinforcement-learning.html', 'rl-ctx-field', ('line', 'p095.html', 'Researchers in reinforcement learning')),
    ('w05-reinforcement-learning.html', 'rl-ctx-methods', ('after', r'^\s+(?:algorithms?|methods?|agents?|systems?|capability)\b')),
    ('w05-reinforcement-learning.html', 'rl-ctx-methods', ('before', r'\bdoing\s+$')),
    ('w05-reinforcement-learning.html', 'rl-ctx-methods', ('line', 'p128.html', 'common to most algorithms for reinforcement learning')),
    ('w05-reinforcement-learning.html', 'rl-ctx-methods', ('line', 'p128.html', 'other mechanisms for reinforcement learning')),
    ('w05-reinforcement-learning.html', 'rl-ctx-methods', ('line', 'p072.html', 'learning action values in reinforcement learning')),
]

SKIP_TAGS = {'a', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'title', 'head', 'script', 'style', 'svg', 'aside', 'math'}
SKIP_CLASSES = {'toc', 'toc-entry', 'bib', 'notes', 'math', 'titlepage', 'chapter-label', 'secno'}
VOID = {'br', 'img', 'hr', 'meta', 'link', 'input', 'wbr', 'source', 'col', 'area', 'base', 'embed', 'track'}
TOKEN = re.compile(r'<!--.*?-->|<[^>]+>|[^<]+', re.S)


def context_for(writeup, file, line, before, after):
    for w, ctx, test in CONTEXTS:
        if w != writeup:
            continue
        kind = test[0]
        if kind == 'line' and test[1] == file and test[2] in re.sub(r'<[^>]+>', '', line):
            return ctx
        if kind == 'before' and re.search(test[1], before, re.I):
            return ctx
        if kind == 'after' and re.search(test[1], after, re.I):
            return ctx
    return ''


def mark_page(path, counts, ctx_counts):
    s = path.read_text(encoding='utf-8')
    out, stack, pos = [], [], 0
    lines = s.split('\n')
    changed = False
    for m in TOKEN.finditer(s):
        tok = m.group(0)
        if tok.startswith('<!--') or tok.startswith('<!'):
            out.append(tok); continue
        if tok.startswith('<'):
            tm = re.match(r'<(/?)([a-zA-Z0-9]+)([^>]*)>', tok)
            if tm:
                closing, name, attrs = tm.group(1), tm.group(2).lower(), tm.group(3)
                if closing:
                    while stack:
                        top = stack.pop()
                        if top[0] == name:
                            break
                elif name not in VOID and not attrs.rstrip().endswith('/'):
                    cm = re.search(r'class="([^"]*)"', attrs)
                    stack.append((name, set(cm.group(1).split()) if cm else set()))
            out.append(tok); continue
        skip = any(t in SKIP_TAGS or (c & SKIP_CLASSES) for t, c in stack)
        if skip or not any(t == 'main' for t, _ in stack):
            out.append(tok); continue
        text = tok
        for writeup, pat in TERMS:
            pieces, last = [], 0
            for tm in pat.finditer(text):
                if '\x00' in text[:tm.start()].rsplit('\x01', 1)[-1]:  # inside a link made just now
                    continue
                line_no = s.count('\n', 0, m.start()) + text.count('\n', 0, tm.start())  # added links hold no newlines
                line = lines[line_no] if line_no < len(lines) else ''
                before = re.sub(r'\x00[^\x01]*\x01', '', text[:tm.start()])[-40:]
                after = text[tm.end():tm.end() + 40]
                ctx = context_for(writeup, path.name, line, before, after)
                href = writeup + (f'#{ctx}' if ctx else '')
                pieces.append(text[last:tm.start()])
                pieces.append(f'\x00<a class="term" href="{href}">{tm.group(0)}</a>\x01')
                last = tm.end()
                counts[writeup] = counts.get(writeup, 0) + 1
                if ctx:
                    ctx_counts[ctx] = ctx_counts.get(ctx, 0) + 1
            if pieces:
                pieces.append(text[last:])
                text = ''.join(pieces)
                changed = True
        out.append(text.replace('\x00', '').replace('\x01', ''))
    return ''.join(out), changed


def main():
    dry = '--dry-run' in sys.argv
    counts, ctx_counts = {}, {}
    files = [p for p in sorted(PAGES.glob('p*.html')) if p.name not in ('p001.html', 'p002.html')]
    for p in files:
        new, changed = mark_page(p, counts, ctx_counts)
        if changed and not dry:
            p.write_text(new, encoding='utf-8')
    for w, n in counts.items():
        print(f'{w}: {n} marked')
    for c, n in sorted(ctx_counts.items()):
        print(f'  #{c}: {n}')


if __name__ == '__main__':
    main()
