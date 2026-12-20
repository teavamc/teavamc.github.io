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


def shelf(html):
    return html.partition('data-previews="contributions">')[2].partition('</ul>')[0].strip()


home = (root / 'index.html').read_text(encoding='utf-8')
expected = shelf(home)
papers = home.partition('data-previews="notes">')[2].partition('</ul>')[0].strip()
paper = re.search(r'class="sheet" href="(/notes/[a-z0-9_-]+/)"', papers)[1]
mark = re.search(r'class="engraving" src="(/brands/notes/[a-z-]+\.svg)"', papers)[1]
links = re.findall(r'class="memo" href="(/contributions/[a-z0-9_-]+/)"', expected)
assert len(set(links)) == 12
deadline = time.monotonic() + 300
while True:
    try:
        live = fetch('/')
        if (papers in live and shelf(live) == expected and '.memo-grid' in fetch('/shelf/home.css')
                and 'rack.closest' in fetch('/shelf/rack.js')):
            break
    except (TimeoutError, URLError) as exc:
        print(exc)
    if time.monotonic() >= deadline:
        raise SystemExit('Public shelf did not match the expected release in time')
    time.sleep(12)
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
