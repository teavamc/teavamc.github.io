"""Generate the article links on the homepage, in the same order as the feed."""
from html import escape

PROJECTS = {
    'agentteams': ('AgentTeams', 'agentteams'),
    'multica': ('Multica', 'multica'),
    'dubbo': ('Dubbo', 'dubbo'),
    'hermes': ('Hermes', 'hermes'),
    'opensandbox': ('OpenSandbox', 'opensandbox'),
    'deer-flow': ('DeerFlow', 'deer-flow'),
    'localmcp': ('Spring AI', 'spring'),
    'spring-ai': ('Spring AI', 'spring'),
    'agent-loop': ('Agents', 'teavamc'),
}


def archive_paper(path, paragraphs):
    """A paper may ship from docs before its Wiki page exists."""
    slug = path.strip('/').split('/')[-1]
    project, mark = next((value for prefix, value in PROJECTS.items()
                          if slug == prefix or slug.startswith(prefix + '-')),
                         ('Teavamc', 'teavamc'))
    summary = next((p for p in paragraphs if len(p) > 66 and '·' not in p
                    and not p.startswith(('Figure ', 'Photo ', 'https:'))), '')
    if not summary:
        raise ValueError(f"Missing paper summary for {path}")
    return dict(project=project, mark=mark, summary=summary)


def paper_row(path, title, card, published, minutes):
    project = card["project"]
    logo = escape(card["mark"])
    excerpt = card["summary"]
    return (
        f'<li class="paper"><a class="sheet" href="{escape(path)}" aria-label="{escape(title)}">'
        f'<span class="leaf"><span class="press-top"><span>{escape(project)}</span>'
        f'<img class="engraving" src="/brands/notes/{logo}.svg" width="20" height="20" alt=""></span>'
        f'<span class="press-title">{escape(title)}</span><span class="press-copy">{escape(excerpt)}</span>'
        f'<span class="press-meta"><time datetime="{published}">{published:%b %d, %Y}</time>'
        f'<span>{minutes} min</span></span></span></a></li>'
    )
