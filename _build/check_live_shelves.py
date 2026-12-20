"""Check the public Pages response after a homepage release, allowing for propagation."""
import time
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen
from os import environ
import re

origin = 'https://teavamc.github.io'
root = Path(__file__).resolve().parents[1]
revision = environ.get('GITHUB_SHA', 'current')


def fetch(path):
    with urlopen(origin + path + '?release=' + revision, timeout=12) as response:
        return response.read().decode('utf-8')


def shelf(html):
    return html.partition('data-previews="contributions">')[2].partition('</ul>')[0].strip()


home = (root / 'index.html').read_text(encoding='utf-8')
expected = shelf(home)
links = re.findall(r'class="memo" href="(/contributions/[a-z0-9_-]+/)"', expected)
assert len(set(links)) == 12
deadline = time.monotonic() + 300
while True:
    try:
        live = fetch('/')
        if (shelf(live) == expected and '.memo-grid' in fetch('/shelf/home.css')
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
