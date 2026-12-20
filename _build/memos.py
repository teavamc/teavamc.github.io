"""Static two-row previews. The full chronological collection lives at /contributions/."""
from html import escape

LIMIT = 12
MARKS = {
    'AgentTeams': 'agentteams', 'DeerFlow': 'deer-flow', 'OpenSandbox': 'opensandbox',
    'Multica': 'multica', 'Apache Dubbo': 'notes/dubbo', 'Spring AI': 'notes/spring',
    'Hermes Agent': 'notes/hermes', 'Hermes Agent Self-Evolution': 'notes/hermes',
}


def measured(card):
    def display(value):
        if isinstance(value, int):
            return f'{value:,}'
        return f'{value:.3g}' if 0 < abs(value) < .01 else f'{value:,.2f}'

    if card['unit'] == 'ms' and card['before'] >= 1000 and 10 <= card['after'] < 999:
        return f'{card["before"] / 1000:.2f} s → {card["after"]:.0f} ms'
    before, after = map(display, (card['before'], card['after']))
    if before == after:
        before, after = str(card['before']), str(card['after'])
    unit = '' if card['unit'] == 'count' else ' ' + card['unit']
    return f'{before} → {after}{unit}'


def memo(card):
    project = escape(card['project'])
    logo = MARKS.get(card['project'], 'notes/teavamc')
    title = escape(card['title'])
    label = f'{project} #{card["pr"]}'
    if 'outcome' in card:
        result = f'<span class="outcome">{escape(card["outcome"])}</span>'
    else:
        result = (f'<span class="result"><small>{escape(card["metric"])}</small>'
                  f'<b>{escape(measured(card))}</b></span>')
    return (
        '<li><div class="slip">'
        f'<a class="upstream" href="{escape(card["pr_url"])}" aria-label="{label} on GitHub">'
        f'<img src="/brands/{logo}.svg" width="16" height="16" alt="">'
        f'<span>#{card["pr"]}<span aria-hidden="true"> ↗</span></span></a>'
        f'<a class="memo" href="{escape(card["url"])}">'
        f'<strong>{title}</strong>{result}</a></div></li>'
    )


def memo_rows(cards):
    return [memo(card) for card in cards[:LIMIT]]
