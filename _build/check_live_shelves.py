"""Check the public Pages response after a homepage release, allowing for propagation."""
import time
import json
from xml.etree import ElementTree
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen
from os import environ
import re

origin = 'https://teavamc.github.io'
root = Path(__file__).resolve().parents[1]
revision = environ.get('GITHUB_SHA', 'current')


def fetch(path):
    return binary(path).decode('utf-8')


def binary(path):
    with urlopen(origin + path + '?release=' + revision, timeout=12) as response:
        return response.read()


def credits(html):
    section = re.search(r'<nav [^>]*class="credits"[^>]*>.*?</nav>', html, re.S)
    return section[0] if section else ''


def shelf(html):
    return html.partition('data-previews="contributions">')[2].partition('</ul>')[0].strip()


home = (root / 'index.html').read_text(encoding='utf-8')
expected = shelf(home)
home_css = (root / 'shelf/home.css').read_text(encoding='utf-8')
english_credits = credits(home)
chinese_credits = credits((root / 'zh/index.html').read_text(encoding='utf-8'))
assert english_credits and chinese_credits
papers = home.partition('data-previews="notes">')[2].partition('</ul>')[0].strip()
paper = re.search(r'class="sheet" href="(/notes/[a-z0-9_-]+/)"', papers)[1]
mark = re.search(r'class="engraving" src="(/brands/notes/[a-z-]+\.svg)"', papers)[1]
links = re.findall(r'class="memo" href="(/contributions/[a-z0-9_-]+/)"', expected)
assert len(set(links)) == 12
deadline = time.monotonic() + 300
while True:
    try:
        live = fetch('/')
        if (papers in live and shelf(live) == expected
                and credits(live) == english_credits and credits(fetch('/zh/')) == chinese_credits
                and fetch('/shelf/home.css') == home_css
                and 'rack.closest' in fetch('/shelf/rack.js')
                and all('class="reader-split"' in page and '/analytics/readers.js?v=5' in page
                        and '/analytics/readers.css?v=5' in page for page in (live, fetch('/zh/')))
                and all(fetch('/analytics/' + asset) == (root / 'analytics' / asset).read_text()
                        for asset in ('readers.js', 'readers.css'))):
            break
    except (TimeoutError, URLError) as exc:
        print(exc)
    if time.monotonic() >= deadline:
        raise SystemExit('Public shelf did not match the expected release in time')
    time.sleep(12)
print('Verified both public reader panels and the matching map script and stylesheet.')
marks = set(re.findall(r'src="(/brands/[^/"]+\.svg)"', english_credits))
assert marks
for path in marks:
    assert ElementTree.fromstring(binary(path)).tag.endswith('}svg'), path
print(f'Both homepage contribution sections match this release. Verified {len(marks)} project logos.')
for link in links:
    assert '<article' in fetch(link), link
print('Public homepage matches the two-row snapshot. CSS, paging and all 12 reports are reachable.')

article = fetch(paper)
assert f'<link rel="canonical" href="{origin}{paper}">' in article
assert paper in fetch('/notes/')
assert sum(entry['url'] == paper for entry in json.loads(fetch('/search.json'))) == 1
for path in ['/feed.xml', '/sitemap.xml']:
    urls = [node.text for node in ElementTree.fromstring(binary(path)).iter()
            if node.tag.split('}')[-1] in ('link', 'loc')]
    assert urls.count(origin + paper) == 1, path
figures = set(re.findall(r'<img [^>]*src="(/figures/[^"]+\.svg)"', article))
for path in figures | {mark}:
    assert ElementTree.fromstring(binary(path)).tag.endswith('}svg'), path
image = re.search(r'<meta property="og:image" content="https://teavamc\.github\.io(/social/[a-zA-Z0-9_-]+\.png)"', article)[1]
assert binary(image).startswith(b'\x89PNG\r\n\x1a\n')
print(f'Public paper {paper}, article, mark, {len(figures)} figures, search, feed, sitemap and social card verified.')

# Pages can serve the previous release for a short period after the push.
chinese = json.loads((root / 'zh/search.json').read_text())
deadline = time.monotonic() + 300
while True:
    try:
        zh_home = fetch('/zh/')
        if (json.loads(fetch('/zh/search.json')) == chinese and
                '/wiki/language.js' in fetch('/') and '研究笔记' in zh_home and
                all(href in zh_home for href in re.findall(r'href="(/(?:shelf/home|wiki/language)\.css[^"]*)"', home)) and
                fetch('/shelf/home.css') == (root / 'shelf/home.css').read_text() and
                '<p class="tagline" lang="en">Read the source. <em>Share the findings.</em></p>' in zh_home):
            break
    except (TimeoutError, URLError, ValueError) as exc:
        print(exc)
    if time.monotonic() >= deadline:
        raise SystemExit('The live Chinese homepage or search index differs from the release')
    time.sleep(10)
for route in ('/zh'+paper, '/zh'+links[0]):
    entry = next(a for a in chinese if a['url'] == route)
    public = fetch(route)
    assert 'lang="zh-CN"' in public and origin+route in public
    assert entry['title'] in re.search(r'<title>(.*?)</title>',public)[1].replace('&amp;', '&')
    assert 'class="language"' in public
for path in ['/zh/feed.xml','/sitemap.xml']:
    urls = [node.text for node in ElementTree.fromstring(binary(path)).iter()
            if node.tag.split('}')[-1] in ('link', 'loc')]
    assert urls.count(origin + '/zh' + paper) == 1, path
print('Verified the public Chinese homepage, full search index, research note, PR, feed and sitemap.')
