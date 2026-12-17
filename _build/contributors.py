"""Refresh verified upstream counts at build time, keeping the last snapshot offline."""
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

PROJECTS = [
    ('opensandbox-group/OpenSandbox', 'OpenSandbox', 'Alibaba', 'opensandbox'),
    ('bytedance/deer-flow', 'DeerFlow', 'ByteDance', 'deer-flow'),
    ('multica-ai/multica', 'Multica', 'Index Labs', 'multica'),
]


def refresh(html):
    links = []
    total = 0
    for repo, title, company, logo in PROJECTS:
        query = 'is:pr is:merged author:teavamc'
        params = urlencode({'q': f'repo:{repo} {query}', 'per_page': 1})
        try:
            with urlopen('https://api.github.com/search/issues?' + params, timeout=7) as res:
                data = json.load(res)
            count = data['total_count']
            if data['incomplete_results'] or not isinstance(count, int) or count < 0:
                raise ValueError('Incomplete GitHub search')
        except (OSError, ValueError, KeyError) as exc:
            print(f'Keeping previous contribution counts ({exc})', file=sys.stderr)
            return html
        if not count:
            continue
        total += count
        label = f"{count} merged PR{'s' if count != 1 else ''}"
        href = f'https://github.com/{repo}/pulls?' + urlencode({'q': query})
        links.append(f'''<a href="{href}" aria-label="{title} by {company}, {label} on GitHub">
  <img src="/brands/{logo}.svg" alt="" width="26" height="26">
  <span>{title}</span><sup aria-hidden="true">{count}</sup>
  <small>{company}</small>
  <span class="merge-count" aria-hidden="true">{label} ↗</span>
</a>''')
    if not links:
        return html
    summary = f"{total} MERGED PR{'s' if total != 1 else ''}"
    html = re.sub(r'<span class="merged-total">[^<]*</span>',
                  f'<span class="merged-total">{summary}</span>', html, count=1)
    return re.sub(r'(<div class="upstreams">).*?(</div>)',
                  lambda m: m[1]+'\n'+'\n'.join(links)+'\n'+m[2], html, count=1, flags=re.S)


if __name__ == '__main__':
    home = Path(__file__).resolve().parents[1] / 'index.html'
    home.write_text(refresh(home.read_text()))
