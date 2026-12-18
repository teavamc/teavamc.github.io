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
    ('agentscope-ai/AgentTeams', 'AgentTeams', 'Alibaba', 'agentteams'),
]

# Maintainer PR and the original submissions explicitly credited in its merge.
INTEGRATIONS = {'agentscope-ai/AgentTeams': (1935, {1936, 1937, 1938, 1939, 1940})}


def search_prs(repo, query, per_page=1):
    params = urlencode({'q': f'repo:{repo} {query}', 'per_page': per_page})
    with urlopen('https://api.github.com/search/issues?' + params, timeout=7) as res:
        data = json.load(res)
    count = data['total_count']
    if data['incomplete_results'] or not isinstance(count, int) or count < 0:
        raise ValueError('Incomplete GitHub search')
    return data


def refresh(html):
    links = []
    total = direct = 0
    for repo, title, company, logo in PROJECTS:
        query = 'is:pr is:merged author:teavamc'
        submitted_query = 'is:pr is:public author:teavamc -user:teavamc'
        source, credited = INTEGRATIONS.get(repo, (None, set()))
        try:
            data = search_prs(repo, query, 100 if credited else 1)
            count = data['total_count']
            submitted = search_prs(repo, submitted_query)['total_count']
            remaining = credited
            if credited:
                merged = {item['number'] for item in data['items']}
                if len(merged) != count:
                    raise ValueError('Cannot verify overlap with credited fixes')
                remaining = credited - merged
        except (OSError, ValueError, KeyError, TypeError) as exc:
            print(f'Keeping previous contribution counts ({exc})', file=sys.stderr)
            return html
        direct += count
        merged_count = count
        count += len(remaining)
        if not count:
            continue
        total += count
        label = f"{count} merged PR{'s' if count != 1 else ''}"
        href = f'https://github.com/{repo}/pulls?' + urlencode({'q': query})
        detail = label
        if remaining:
            href = f'https://github.com/{repo}/pull/{source}'
            label = f'{len(remaining)} via #{source}'
            detail = f'{len(remaining)} fixes integrated via #{source}, co-authored'
            if merged_count:
                label = f'{merged_count} + {label}'
                detail = f'{merged_count} merged PRs and {detail}'
        links.append((submitted, repo.lower(), f'''<a href="{href}" aria-label="{title} by {company}, {detail} on GitHub" title="{detail}">
  <img src="/brands/{logo}.svg" alt="" width="26" height="26">
  <span>{title}</span><sup aria-hidden="true">{count}</sup>
  <small>{company}</small>
  <span class="merge-count" aria-hidden="true">{label} ↗</span>
</a>'''))
    if not links:
        return html
    links = [link for _, _, link in sorted(links, key=lambda item: (-item[0], item[1]))]
    summary = f'{total} ACCEPTED CONTRIBUTIONS'
    breakdown = f'{direct} merged PRs · {total - direct} fixes integrated by maintainers'
    html = re.sub(r'<div class="credit-detail">[^<]*</div>',
                  f'<div class="credit-detail">{breakdown}</div>', html, count=1)
    html = re.sub(r'<span class="merged-total">[^<]*</span>',
                  f'<span class="merged-total">{summary}</span>', html, count=1)
    return re.sub(r'(<div class="upstreams">).*?(</div>)',
                  lambda m: m[1]+'\n'+'\n'.join(links)+'\n'+m[2], html, count=1, flags=re.S)


if __name__ == '__main__':
    home = Path(__file__).resolve().parents[1] / 'index.html'
    home.write_text(refresh(home.read_text()))
