"""Writes assets/search-en.js and assets/search-hi.js, the text that the home page searches.

Run it after changing a page:  python tools/make_search.py
It needs nothing but Python 3. The rules are the same as in readPage() in assets/search.js.
"""
import glob, html, json, os, re
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VOID = set('area base br col embed hr img input link meta source track wbr'.split())
INLINE = set('a b i em strong code span sub sup mark small label'.split())
PLAIN = set('b strong i em sub sup br'.split())
NOT_TEXT = {'script', 'style', 'select', 'footer'}


class Node:
    def __init__(self, tag, attrs, parent):
        self.tag, self.attrs, self.parent, self.children = tag, dict(attrs), parent, []

    def classes(self):
        return (self.attrs.get('class') or '').split()

    def inside(self, *names):
        n = self.parent
        while n:
            if any(c in names for c in n.classes()):
                return True
            n = n.parent
        return False


class Tree(HTMLParser):
    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.root = self.now = Node('root', [], None)
        self.feed(text)
        self.close()

    def handle_starttag(self, tag, attrs):
        # Tags that HTML lets a writer leave open.
        if tag in ('li', 'p', 'tr', 'td', 'th') and self.now.tag == tag:
            self.now = self.now.parent
        n = Node(tag, attrs, self.now)
        self.now.children.append(n)
        if tag not in VOID:
            self.now = n

    def handle_startendtag(self, tag, attrs):
        self.now.children.append(Node(tag, attrs, self.now))

    def handle_endtag(self, tag):
        n = self.now
        while n and n.tag != tag:
            n = n.parent
        if n and n.parent:
            self.now = n.parent

    def handle_data(self, data):
        self.now.children.append(data)


def every(n):
    for c in n.children:
        if isinstance(c, Node):
            yield c
            yield from every(c)


def text_of(n):
    return ''.join(c if isinstance(c, str) else text_of(c) for c in n.children)


def is_whole(n):  # as whole() in notes.js: a formula, code or input is moved as one piece
    return n.tag in ('code', 'input', 'output') or (n.attrs.get('class') or '').startswith('katex')


def parts(n, out):
    for c in n.children:
        if isinstance(c, Node):
            if c.tag not in PLAIN or c.attrs:
                out.append(c)
            if not is_whole(c):
                parts(c, out)
    return out


def hinglish(n):
    """The element as it looks after the language switch."""
    hi = n.attrs['data-hi']
    if n.tag == 'pre':
        new = Tree(hi).root
    else:
        old = parts(n, [])
        new = Tree(re.sub(r'<([\w-]+) (\d+)>', r'<\1 data-k="\2">', re.sub(r'\{(\d+)\}', r'<i data-k="\1"></i>', hi))).root
        for m in list(every(new)):
            if 'data-k' in m.attrs:
                part = old[int(m.attrs['data-k']) - 1]
                m.tag, m.attrs = part.tag, part.attrs
                if is_whole(part):
                    m.children = part.children
                    for c in m.children:
                        if isinstance(c, Node):
                            c.parent = m
    n.children = new.children
    for c in n.children:
        if isinstance(c, Node):
            c.parent = n


def skipped(n):
    c = n.classes()
    return (n.tag in NOT_TEXT or 'hidden' in n.attrs or bool({'katex', 'pager', 'nth', 'check', 'asked', 'right-is', 'openall'} & set(c))
            or n.tag == 'summary' and n.inside('ask'))


def read(path, hi):
    root = Tree(open(path, encoding='utf-8').read()).root
    nav = next(n for n in every(root) if n.tag == 'nav')
    main = next(n for n in every(root) if n.tag == 'main')
    names = {}
    def both(n):
        en = text_of(n)
        return en, html.unescape(re.sub(r'<[^>]+>|\{\d+\}', '', n.attrs['data-hi'])) if 'data-hi' in n.attrs else en
    for group in (n for n in nav.children if isinstance(n, Node) and n.tag == 'details'):
        summary = both(next(n for n in every(group) if n.tag == 'summary'))
        for a in (n for n in every(group) if n.tag == 'a'):
            name = both(a)
            names[a.attrs['href'][1:]] = (summary if name[0] == 'Chapter start' else name, summary[hi])
    out, state = [], {'gap': ''}

    def add(data):
        if not out:
            return
        if out[-1][4]:
            out[-1][4] += state['gap']
        state['gap'] = ''
        out[-1][4] += re.sub(r'\s', ' ', data)

    def walk(n):
        if hi and 'data-hi' in n.attrs:
            hinglish(n)
        if n.attrs.get('id') in names:
            (en, other), week = names[n.attrs['id']]
            out.append([n.attrs['id'], en, other, week, ''])
        for c in n.children:
            if isinstance(c, str):
                if c.strip():
                    add(c)
                else:
                    state['gap'] = state['gap'] or ' '
            elif skipped(c):
                state['gap'] = state['gap'] or ' '
            else:
                apart = c.tag not in INLINE or n.tag == 'button' and n.inside('opts') or n.tag == 'li' and n.inside('why')
                if apart and state['gap'] != '\n\n':
                    state['gap'] = '\n\n' if c.tag == 'details' else '\n'
                walk(c)
                if apart:
                    state['gap'] = '\n'
    walk(main)
    for s in out:
        s[4] = re.sub(r' {2,}', ' ', s[4]).strip()
    return out


def course_names():
    home = Tree(open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()).root
    out = {}
    for n in every(home):
        if 'course' in n.classes():
            link = next(a.attrs['href'] for a in every(n) if a.tag == 'a')
            out[link.split('/')[0]] = text_of(next(h for h in every(n) if h.tag == 'h2'))
    return out


if __name__ == '__main__':
    names = course_names()
    pages = sorted(p.replace('\\', '/') for p in glob.glob('*/*.html', root_dir=ROOT))
    for hi, lang in enumerate(('en', 'hi')):
        data = [[p, names[p.split('/')[0]], read(os.path.join(ROOT, p), hi)] for p in pages]
        body = ',\n'.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in data)
        out = os.path.join(ROOT, 'assets', f'search-{lang}.js')
        with open(out, 'w', encoding='utf-8', newline='\n') as f:
            f.write('// Written by tools/make_search.py. Do not edit.\n(window.SEARCH ??= {}).%s = [\n%s\n];\n' % (lang, body))
        print(lang, sum(len(x[2]) for x in data), 'sections,', os.path.getsize(out) // 1000, 'kB')
