"""Render the local bilingual guide with the shared Wiki reader."""
import hashlib
import json
import re
from html import escape, unescape
from pathlib import Path
from string import Template
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE = {'zh': '/rattle/', 'en': '/rattle/en/'}
GROUPS = [
    ('basics', 'intro', '从单元测试到契约', 'From tests to contracts'),
    ('proofs', 'modules', '读懂项目与证明', 'Projects and proofs'),
    ('runtime', 'cancel', '异步取消与运行时', 'Cancellation and runtimes'),
]


def plain(html):
    return ' '.join(unescape(re.sub('<[^>]+>', ' ', html)).split())


def render_rattle():
    template = Template((ROOT / '_build/reader.html').read_text())
    style = hashlib.sha256((ROOT / 'wiki/reader.css').read_bytes()).hexdigest()[:12]
    paths, entries = [], []
    for language, base in BASE.items():
        en = language == 'en'
        other = 'zh' if en else 'en'
        source = (ROOT / f'_build/rattle-{language}.html').read_text()
        chunks = re.split(r'(?=<h2 id=")', source)
        intro = chunks.pop(0)
        chapters = {}
        for chunk in chunks:
            anchor, heading = re.match(r'<h2 id="(\w+)">(.+?)</h2>', chunk).groups()
            chapters[anchor] = (heading, chunk)
        keys = list(chapters)
        starts = [keys.index(group[1]) for group in GROUPS] + [len(keys)]
        label = 'All lessons' if en else '全部课程'
        index = f'<a href="{base}" data-page="Home">{label}</a>'
        overview = intro
        pages = {}
        for i, (slug, _, zh_title, en_title) in enumerate(GROUPS):
            title = en_title if en else zh_title
            href = base + slug + '/'
            link = f'<a href="{href}" data-page="{slug}">{title}</a>'
            subset = keys[starts[i]:starts[i+1]]
            items = ''.join(f'<li><a href="{href}#{k}">{chapters[k][0]}</a></li>' for k in subset)
            index += f'<section class="group">{link}<ul>{items}</ul></section>'
            overview += f'<h2 id="{slug}">{link}</h2>\n<ul>{items}</ul>\n'
            content = ''.join(chapters[k][1] for k in subset)
            pages[slug] = (title, content)
            entries.append(dict(section='rattle', url=href, title=title,
                                project='Rattle Wiki · ' + ('English' if en else '中文'), text=plain(content)))
        pages['Home'] = ('Rattle Wiki', overview)
        for key, (title, content) in pages.items():
            suffix = '' if key == 'Home' else key + '/'
            path = base + suffix
            paths.append(path)
            html = template.substitute(root='Rattle', title='Rattle Wiki', label=label,
                                       updated='<time datetime="2026-12-19T12:04:47+08:00">Dec 19, 12:04</time>',
                                       style_version=style, suffix='', notes='', contributions='',
                                       rattle=' aria-current="page"')
            html = html.replace('<html lang="en">', '<html lang="en">' if en else '<html lang="zh-CN">')
            head = f'<title>{title} · TEAVAMC</title>\n<link rel="canonical" href="https://teavamc.github.io{path}">'
            for lang, prefix in BASE.items():
                head += f'\n<link rel="alternate" hreflang="{lang}" href="https://teavamc.github.io{prefix}{suffix}">'
            head += f'\n<meta name="description" content="{escape(plain(content)[:155])}">'
            head += '\n<script defer src="/rattle/wiki.js?v=2"></script>'
            html = html.replace('<title>Rattle Wiki · TEAVAMC</title>', head)
            switch = f'<a hreflang="{other}" href="{BASE[other]}{suffix}">{"中文" if en else "English"}</a>'
            context = 'Wiki / Index' if key == 'Home' else 'Wiki / Rattle'
            article = f'<h1>{title}</h1>'
            if key != 'Home':
                count = len(plain(content).split()) if en else len(plain(content))
                rate = 220 if en else 400
                minutes = (count + rate - 1) // rate
                article += ('<div class="reading-info"><time datetime="2026-12-19">Dec 19, 2026</time>'
                            f'<span>{minutes} min read</span><span id="article-views" hidden></span></div>')
            active = index.replace(f'data-page="{key}"', f'data-page="{key}" aria-current="page"')
            for tag, name, body in [('nav', 'index', active), ('p', 'context', context + ' · ' + switch),
                                    ('article', 'article', article + '\n' + content)]:
                html = re.sub(f'(<{tag} [^>]*id="{name}"[^>]*>).*?</{tag}>',
                              lambda m: m[1] + body + f'</{tag}>', html, flags=re.S)
            html = html.replace('aria-busy="true"', f'aria-busy="false" data-id="{key}"')
            dest = ROOT / path.strip('/') / 'index.html'
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(html)
    return paths, entries


if __name__ == '__main__':
    raise SystemExit('Rattle is archived and is not published by this site build.')


def publish_archived_rattle():
    paths, entries = render_rattle()
    search = ROOT / 'search.json'
    existing = [e for e in json.loads(search.read_text()) if e['section'] != 'rattle']
    search.write_text(json.dumps(existing + entries, ensure_ascii=False, indent=2) + '\n')
    sitemap = ROOT / 'sitemap.xml'
    ns = 'http://www.sitemaps.org/schemas/sitemap/0.9'
    ET.register_namespace('', ns)
    tree = ET.parse(sitemap)
    root = tree.getroot()
    for node in list(root):
        if node[0].text.startswith('https://teavamc.github.io/rattle/'):
            root.remove(node)
    for path in sorted(paths):
        node = ET.SubElement(root, 'url')
        ET.SubElement(node, 'loc').text = 'https://teavamc.github.io' + path
    ET.indent(tree)
    tree.write(sitemap, encoding='utf-8', xml_declaration=True)
