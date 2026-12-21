"""Prerender the public Wiki using the site's bundled reader. Refresh public contribution counts when available."""
import os
import hashlib
import io
import json
import re
import shutil
import subprocess
import sys
from string import Template
from datetime import datetime, timedelta, timezone
from email.utils import format_datetime
from html import escape
from pathlib import Path
from xml.etree import ElementTree as ET

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

from check_figures import verify_build
from contributors import refresh
from memos import memo_rows
from papers import archive_paper, paper_row
from preview_data import Previews
from render_rattle import render_rattle
from readership import refresh_readership

ROOT = Path(__file__).resolve().parents[1]
WIKI = Path(sys.argv[1]).resolve()
ARCHIVE = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else WIKI.parent / 'engineering-notes'
ORIGIN = 'https://teavamc.github.io'
RAW = 'https://raw.githubusercontent.com/wiki/teavamc/engineering-notes/'
DESC = json.loads((ROOT / '_build/descriptions.json').read_text())
AUTHOR = {'@type': 'Person', 'name': 'Teavamc', 'url': ORIGIN + '/', 'sameAs': 'https://github.com/teavamc'}
SLUGS = {
    'agent-infra-opensandbox': 'opensandbox-architecture-and-internals',
    'agent-infra-localmcp': 'localmcp-java-reflection-spring-ai',
}
records = []
search_entries = []
paper_rows = {}
previews = Previews(ARCHIVE, ROOT)
SECTIONS = {
    'notes': ('Research-Notes', 'Research Notes', 'All notes'),
    'contributions': ('Home', 'Open Source Contributions', 'All contributions'),
}
STYLE_VERSION = hashlib.sha256((ROOT / 'wiki/reader.css').read_bytes()).hexdigest()[:12]
READER = Template((ROOT / '_build/reader.html').read_text())


# These diaries appeared on Pages before their Markdown reached Wiki master.
FIRST_PUBLISHED = {
    'dubbo-mcp-ack': '2026-12-17T14:52:52+08:00',
    'dubbo-mcp-http2': '2026-12-17T14:52:52+08:00',
    'opensandbox-redis-cancellation': '2026-12-17T09:05:35+08:00',
}


def git(*args):
    return subprocess.check_output(['git', '-C', WIKI, *args], text=True).strip()


# This note ships through an archive PR before it appears in the Wiki.
# Use the Wiki as soon as its index includes the article.
NOTE_ID = 'agentteams-task-reliability'
NOTE_FILE = Path('docs') / (NOTE_ID + '.md')
archive_note = f'/wiki/{NOTE_ID})' not in (WIKI / 'Research-Notes.md').read_text()


def source_bytes(name):
    if not archive_note or name not in ('Research-Notes.md', 'agent-infra.md', NOTE_FILE.name):
        return (WIKI / name).read_bytes()
    article = (ARCHIVE / NOTE_FILE).read_text()
    if name == NOTE_FILE.name:
        figures = 'https://raw.githubusercontent.com/teavamc/engineering-notes/main/docs/figures/'
        return article.replace('](figures/', '](' + figures).encode()
    source = (WIKI / name).read_text()
    url = 'https://github.com/teavamc/engineering-notes/wiki/' + NOTE_ID
    if url + ')' not in source:
        marker = ('/wiki/agent-infra)' if name == 'Research-Notes.md' else '## Engineering notes')
        marker += '\n\n'
        if marker not in source:
            raise ValueError(f'Cannot find Agent Infra in {name}')
        title = article.splitlines()[0].removeprefix('# ')
        source = source.replace(marker, f'{marker}- [{title}]({url})\n', 1)
    return source.encode()


def route(section, key):
    if key == 'Home':
        return f'/{section}/'
    slug = SLUGS.get(key, key.lower())
    assert re.fullmatch('[a-z0-9][a-z0-9_-]*', slug)
    return f'/{section}/{slug}/'


def font(size, style='Regular'):
    path = subprocess.check_output(['fc-match', '-f', '%{file}', f'Liberation Sans:style={style}'], text=True)
    return ImageFont.truetype(path, size)


def cover(path, label, heading, mark):
    image = Image.new('L', (1200, 630), 252)
    image.paste(mark, (70, 54))
    draw = ImageDraw.Draw(image)
    draw.text((1128, 83), 'TEAVAMC.GITHUB.IO', font=font(21,'Bold'), fill=65, anchor='rm')
    draw.line((70, 140, 1130, 140), fill=45, width=2)
    draw.text((70, 178), label.upper(), font=font(26,'Bold'), fill=82)
    for size in range(80, 32, -2):
        face = font(size,'Bold')
        lines = ['']
        for word in heading.replace('Spring AI', 'Spring~AI').replace('Engineering Notes','Engineering~Notes').split():
            word = word.replace('~', ' ')
            test = (lines[-1] + ' ' + word).strip()
            if draw.textlength(test, font=face) > 1050:
                lines.append(word)
            else:
                lines[-1] = test
        if len(lines) <= 3 and all(draw.textlength(l, font=face) < 1060 for l in lines):
            break
    assert all(lines) and len(lines) <= 3
    for i, line in enumerate(lines):
        draw.text((67, 233 + i * (size + 8)), line, font=face, fill=20)
    draw.line((70, 530, 1130, 530), fill=185)
    draw.text((70, 555), 'Read the source. Share the findings.', font=font(27), fill=60)
    image.save(ROOT / path.lstrip('/'), optimize=True)


def metadata(path, key, title, label, desc, mark, dates=None):
    article = dates is not None
    url = ORIGIN + path
    image = '/social/' + key.lower() + '.png'
    cover(image, label, title, mark)
    headline = title if path == '/' else title + ' · Teavamc'
    if article and path.startswith('/contributions/'):
        headline = label + ' · ' + title
    schema = {'@context':'https://schema.org', '@type':'Article' if article else ('WebSite' if path=='/' else 'CollectionPage'),
              'url':url, 'name':title, 'description':desc, 'author':AUTHOR, 'image':ORIGIN+image, 'inLanguage':'en'}
    if article:
        schema.update(headline=title, mainEntityOfPage=url, datePublished=dates[0], dateModified=dates[1], articleSection=label)
    records.append(schema)
    meta = {'description':desc, 'author':'Teavamc', 'og:title':headline, 'og:description':desc,
            'og:type':'article' if article else 'website', 'og:site_name':'Teavamc · Engineering Notes',
            'og:url':url, 'og:image':ORIGIN+image, 'og:image:width':'1200', 'og:image:height':'630',
            'og:image:type':'image/png', 'og:image:alt':label+' — '+title, 'twitter:card':'summary_large_image',
            'twitter:title':headline, 'twitter:description':desc, 'twitter:image':ORIGIN+image, 'twitter:image:alt':label+' — '+title}
    if dates:
        meta.update({'article:published_time':dates[0], 'article:modified_time':dates[1]})
    tags = [f'<title>{escape(headline)}</title>', f'<link rel="canonical" href="{url}">',
            '<link rel="alternate" type="application/rss+xml" title="Engineering Notes" href="/feed.xml">']
    for k,v in meta.items():
        attr = 'property' if k.startswith(('og:', 'article:')) else 'name'
        tags.append(f'<meta {attr}="{k}" content="{escape(v)}">')
    data = json.dumps(schema,ensure_ascii=False).replace('<',r'\u003c')
    tags.append(f'<script type="application/ld+json">{data}</script>')
    return '\n'.join(tags)


def publish_figure(src):
    match = re.fullmatch(r'/figures/([a-zA-Z0-9_-]+[.]svg)', src)
    if not match:
        raise ValueError(f'Expected a local figure, got {src}. Add the diagram to docs/figures first.')
    source = ARCHIVE / 'docs/figures' / match[1]
    data = source.read_bytes()
    if ET.fromstring(data).tag != '{http://www.w3.org/2000/svg}svg':
        raise ValueError(f'Invalid diagram: {source}')
    target = ROOT / 'figures' / match[1]
    target.parent.mkdir(exist_ok=True)
    target.write_bytes(data)


def reader(section):
    root, title, label = SECTIONS[section]
    active = {key: ' aria-current="page"' if section == key else '' for key in SECTIONS}
    return READER.substitute(rattle='', root=root, title=title, label=label, updated=updated, style_version=STYLE_VERSION,
                             suffix='' if root == 'Home' else '/' + root, **active)


def serve(req):
    url = req.request.url.split('?')[0]
    if url.startswith(RAW):
        name = url[len(RAW):]
        assert re.fullmatch(r'[a-zA-Z0-9_-]+\.md', name)
        req.fulfill(body=source_bytes(name),headers={'Access-Control-Allow-Origin':'*'},content_type='text/plain')
    elif url.startswith(ORIGIN+'/'):
        name = url[len(ORIGIN)+1:]
        if name.endswith('/') and name[:-1] in SECTIONS:
            body = reader(name[:-1])
            req.fulfill(body=body,content_type='text/html')
        elif re.fullmatch(r'brands/notes/[a-z-]+\.svg', name):
            req.fulfill(path=ROOT/name, content_type='image/svg+xml')
        elif name in ('wiki/outline.js', 'wiki/search.js', 'shelf/rack.js'):
            # Apply interactive enhancements only in the visitor's browser.
            req.fulfill(body='', content_type='application/javascript')
        elif name in ('wiki/header.css','wiki/theme.js','shelf/home.css','wiki/reader.js','wiki/markdown-it.min.js','index.html','wiki/reader.css','fonts/type.css','fonts/space-grotesk.woff2','fonts/dm-sans.woff2','fonts/geist-mono.woff2'):
            req.fulfill(path=ROOT/name)
        else:
            req.abort()
    else:
        req.abort()


def pages(page, section, root, logo):
    template = reader(section)
    base = ORIGIN+'/'+section+'/'
    page.goto(base)
    page.wait_for_selector('#index .group')
    ids = page.locator('#index a[data-page]').evaluate_all('as => as.map(a => a.dataset.page)')
    urls = {key:route(section,key) for key in ids}
    assert len(set(urls.values())) == len(ids)
    for key,path in urls.items():
        if key != 'Home':
            page.goto(base+'?page='+key)
        page.wait_for_selector('article[aria-busy=false] h1[id]',timeout=6000)
        source_id = root if key=='Home' else key
        markdown = source_bytes(source_id+'.md')
        sha = hashlib.sha256(markdown).hexdigest()
        result = page.evaluate("""urls => {
          const article = document.querySelector('article');
          const current = document.querySelector('#index [aria-current]');
          const group = current.closest('.group');
          for (const a of document.querySelectorAll('a[data-page]')) {
            a.href = urls[a.dataset.page] + a.hash;
          }
          // The reader already supplies the publication date and project context.
          const meta = article.querySelector('h1 + p');
          const first = meta?.querySelector('a:first-child');
          const pr = first && /^PR #\\d+$/.test(first.textContent) &&
            first.href.startsWith('https://github.com/') ? first.outerHTML : '';
          if (pr) meta.remove();
          const paragraphs = [...article.querySelectorAll('p')].map(p=>p.textContent.trim());
          return {pr, paragraphs, prUrl:pr ? first.href : '', figures:[...article.querySelectorAll('img')].map(img=>img.getAttribute('src')),
            index:document.querySelector('#index').innerHTML, content:article.innerHTML,
            context:document.querySelector('#context').textContent, title:article.querySelector('h1').textContent,
            label:group?.querySelector('a').textContent, number:current.querySelector('.pr-number')?.textContent,
            text:article.innerText,
            story:!!current.closest('li'), intro:paragraphs.find(s=>s.length>60 && !s.includes(' · '))};
        }""",urls)
        for figure_url in result['figures']:
            publish_figure(figure_url)
        label = result['label'] or 'Engineering Notes'
        if result['number']:
            label += ' #'+result['number']
        dates = None
        if result['story']:
            search_entries.append(dict(section=section, url=path, title=result['title'], project=label,
                                       text=' '.join(result['text'].split())))
            if archive_note and source_id == NOTE_ID:
                history = subprocess.check_output(
                    ['git', '-C', ARCHIVE, 'log', '--format=%cI', '--', NOTE_FILE],
                    text=True).splitlines()
            else:
                history = git('log','--format=%cI','--',source_id+'.md').splitlines()
            dates = FIRST_PUBLISHED.get(source_id, history[-1]), history[0]
        desc = DESC.get(source_id) or (result['intro'] or result['title'])[:160]
        if dates:
            published = datetime.fromisoformat(dates[0]).date()
            minutes = max(1, (len(result['text'].split()) + 219) // 220)
            if section == 'notes':
                # A staged note keeps its curated summary when it moves to the Wiki.
                if source_id in previews.notes or not (archive_note and source_id == NOTE_ID):
                    card = previews.paper(source_id)
                else:
                    card = archive_paper(path, result['paragraphs'])
                paper_rows[path] = paper_row(path, result['title'], card, published, minutes)
            elif section == 'contributions':
                previews.report(path, result['label'], result['number'], result['prUrl'], markdown.decode('utf-8'))
            pr_link = (result['pr'] + ' · ') if result['pr'] else ''
            byline = (f'<div class="reading-info">{pr_link}<time datetime="{published}">{published:%b %d, %Y}</time>'
                      f'<span>{minutes} min read</span><span id="article-views" hidden></span></div>')
            result['content'] = result['content'].replace('</h1>', '</h1>' + byline, 1)
        head = metadata(path,source_id,result['title'],label,desc,logo,dates)
        html = re.sub(r'<title>.*?</title>',lambda _:head,template)
        for tag,id_,value in [('nav','index',result['index']),('p','context',escape(result['context'])),('article','article',result['content'])]:
            html = re.sub(f'(<{tag} [^>]*id="{id_}"[^>]*>).*?</{tag}>',
                          lambda m:m[1]+value+f'</{tag}>',html,flags=re.S)
        html = html.replace('aria-busy="true"',f'aria-busy="false" data-id="{key}" data-snapshot="{sha}"')
        target = ROOT/path.strip('/')/'index.html'
        target.parent.mkdir(exist_ok=True)
        target.write_text(html)


def homepage_previews(text, articles, reports):
    # Preserve feed order, including simultaneous publications.
    notes = [paper_rows[e['url'].removeprefix(ORIGIN)] for e in articles
             if e['url'].startswith(ORIGIN + '/notes/')]
    for section, rows in [('notes', notes), ('contributions', memo_rows(reports))]:
        if not rows:
            raise ValueError(f'Empty homepage section {section}')
        pattern = rf'(<ul [^>]*data-previews="{section}">).*?(</ul>)'
        text, matches = re.subn(pattern, lambda m: '\n'.join([m[1], *rows, m[2]]), text, flags=re.S)
        if matches != 1:
            raise ValueError(f'Expected one preview list for {section}')
    return text


def feeds(articles):
    sitemap = ET.Element('urlset',xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
    ET.register_namespace('atom','http://www.w3.org/2005/Atom')
    rss = ET.Element('rss',version='2.0')
    channel = ET.SubElement(rss,'channel')
    ET.SubElement(channel,'{http://www.w3.org/2005/Atom}link',href=ORIGIN+'/feed.xml',rel='self',type='application/rss+xml')
    for k,v in [('title','Teavamc · Engineering Notes'),('link',ORIGIN+'/'),('description','Agent infrastructure research and open source contributions.'),('language','en')]:
        ET.SubElement(channel,k).text=v
    for entry in sorted(records,key=lambda x:x['url']):
        n=ET.SubElement(sitemap,'url')
        ET.SubElement(n,'loc').text=entry['url']
        if 'dateModified' in entry:
            ET.SubElement(n,'lastmod').text=entry['dateModified']
    for entry in articles:
        item=ET.SubElement(channel,'item')
        for k,v in [('title',entry['headline']),('link',entry['url']),('guid',entry['url']),('description',entry['description']),
                    ('category',entry['articleSection']),('pubDate',format_datetime(datetime.fromisoformat(entry['datePublished'])))]:
            ET.SubElement(item,k).text=v
    for filename,node in [('sitemap.xml',sitemap),('feed.xml',rss)]:
        ET.indent(node)
        ET.ElementTree(node).write(ROOT/filename,encoding='utf-8',xml_declaration=True)


if git('rev-parse','--is-shallow-repository') != 'false':
    sys.exit('Clone the Wiki with full history for publication dates.')
stamp = datetime.fromisoformat(git('log','-1','--format=%cI')).astimezone(timezone(timedelta(hours=8)))
updated = f'<time id="wiki-updated" datetime="{stamp.isoformat()}" data-revision="{git("rev-parse","HEAD")}">{stamp:%b %d, %H:%M}</time>'
(ROOT/'social').mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox'])
    page = browser.new_page(reduced_motion='reduce',color_scheme='light')
    page.route('**/*',serve)
    page.set_content((ROOT / '_build/social-mark.html').read_text())
    logo = Image.open(io.BytesIO(page.locator('.mark').screenshot())).convert('L').resize((320,59),Image.Resampling.LANCZOS)
    page.goto(ORIGIN+'/index.html')
    home = ROOT/'index.html'
    text = refresh(home.read_text())
    # The reader template owns the site navigation and search dialog.
    pattern = r'<header class="top">.*?</dialog>'
    header = re.search(pattern, reader('notes'), re.S).group(0)
    header = header.replace(' aria-current="page"', '').replace(
        'aria-label="TEAVAMC home"', 'aria-label="TEAVAMC home" aria-current="page"')
    text, count = re.subn(pattern, lambda _: header, text, flags=re.S)
    assert count == 1
    head = metadata('/','teavamc','Teavamc · Engineering Notes','Agent infrastructure',page.locator('meta[name=description]').get_attribute('content'),logo)
    text = re.sub(r'<title>.*?(?=<style>)',lambda _:head+'\n',text,flags=re.S)
    text = re.sub(r'/(notes|contributions)/\?page=([\w-]+)',lambda m:route(m[1],m[2]),text)
    for section, (root, _, _) in SECTIONS.items():
        pages(page, section, root, logo)
    page.close()
    paths, entries = render_rattle()
    records.extend({'url': ORIGIN + path} for path in paths)
    search_entries.extend(entries)
    (ROOT/'search.json').write_text(json.dumps(search_entries, ensure_ascii=False, indent=2)+'\n')
    verify_build(browser)
    browser.close()
articles = sorted((e for e in records if 'datePublished' in e),
                  key=lambda e: datetime.fromisoformat(e['datePublished']), reverse=True)
preview_json = previews.render(e['url'].removeprefix(ORIGIN) for e in articles)
home.write_text(homepage_previews(text, articles, json.loads(preview_json)))
(ROOT / 'contribution-previews.json').write_text(preview_json, encoding='utf-8')
feeds(articles)
refresh_readership()
print('Rendered', len(records), 'URLs')

# Preparing a translation queue is the only non-publishing pass.
if os.environ.get('TEAVAMC_PREPARE_ZH') != '1':
    from zh_render import run as build_chinese
    build_chinese()
