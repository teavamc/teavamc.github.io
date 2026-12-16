"""Publish only public map totals and article counts, keeping the last good copy offline."""
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]


def number(n):
    if type(n) is not int or n < 0:
        raise ValueError('Invalid count')
    return n


def refresh_readership():
    match = re.search(r'name="reader-service" content="(https://[\w.-]+\.workers\.dev)"',
                      (ROOT / 'index.html').read_text())
    if not match:
        return

    def fetch(path):
        with urlopen(Request(match[1] + path, headers={"User-Agent": "Teavamc-Site-Build/1.0"}), timeout=7) as response:
            return json.load(response)

    def summary(period):
        data = fetch('/summary?days=' + period)
        countries = []
        for row in data['countries']:
            if not re.fullmatch('[A-Z]{2}', row['code']):
                raise ValueError('Invalid country')
            countries.append(dict(code=row['code'], views=number(row['views'])))
        return dict(views=number(data['views']), visits=number(data['visits']), countries=countries)

    def article(path):
        return number(fetch('/views?page=' + quote(path, safe=''))['views'])

    try:
        periods = {days: summary(days) for days in ('7', '30', 'all')}
        paths = sorted('/' + p.parent.relative_to(ROOT).as_posix() + '/'
                       for section in ('notes', 'contributions')
                       for p in (ROOT / section).glob('*/index.html')
                       if 'id="article-views"' in p.read_text())
        with ThreadPoolExecutor(max_workers=4) as pool:
            articles = dict(zip(paths, pool.map(article, paths)))
    except (OSError, ValueError, KeyError, TypeError) as exc:
        print(f'Keeping previous readership snapshot ({exc})', file=sys.stderr)
        return
    snapshot = dict(asOf=datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC'),
                    periods=periods, articles=articles)
    (ROOT / 'analytics/readership.json').write_text(json.dumps(snapshot, indent=2) + '\n')


if __name__ == '__main__':
    refresh_readership()
