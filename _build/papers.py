"""Generate the article links on the homepage, in the same order as the feed."""
from html import escape


def paper_row(path, title, card, published, minutes):
    project = escape(card["project"])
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
