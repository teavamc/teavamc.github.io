"""Exercise the actual homepage without sending analytics or using remote fonts."""
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://teavamc.github.io'


def local(route):
    url = urlsplit(route.request.url)
    path = (ROOT / (url.path.strip('/') or 'index.html')).resolve()
    if url.netloc != 'teavamc.github.io' or not path.is_relative_to(ROOT):
        return route.abort()
    if url.path.startswith('/analytics/'):
        return route.fulfill(status=200, body='', content_type='application/javascript')
    if not path.is_file():
        return route.abort()
    route.fulfill(path=path)


def check(page, width, columns):
    page.set_viewport_size(dict(width=width, height=960))
    page.goto(ORIGIN + '/')
    page.evaluate('document.fonts.ready')
    rack = page.locator('.reports .memo-grid')
    cards = rack.locator('.slip')
    output = page.locator('.reports output')
    expect(cards).to_have_count(12)
    expect(output).to_have_text(f'1–{2 * columns} / 12')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    projects = page.locator('.upstreams > a')
    counts = [int(n) for n in projects.locator('sup').all_text_contents()]
    assert counts and counts == sorted(counts, reverse=True)
    assert sum(counts) == int(page.locator('.credit-detail strong').inner_text().split()[0])
    if width == 1440:
        assert projects.evaluate_all('links => new Set(links.map(a => a.getBoundingClientRect().x)).size > 1 || links.length === 1'), width
    elif width <= 640:
        assert projects.evaluate_all('links => new Set(links.map(a => a.offsetLeft)).size === 1'), width
    assert rack.evaluate("""rack => {
        const items = [...rack.children];
        const lines = new Set(items.map(li => li.offsetTop));
        const visible = items.filter(li => li.offsetLeft + li.offsetWidth <= rack.clientWidth + 1);
        return lines.size === 2 && visible.length === 2 * Number(getComputedStyle(rack).getPropertyValue('--slots'));
    }"""), width
    assert cards.evaluate_all("""cards => cards.every(el => {
        const img = el.querySelector('img');
        return img.naturalWidth && el.scrollWidth <= el.clientWidth + 1 &&
          el.scrollHeight <= el.clientHeight + 1 &&
          [...el.querySelectorAll('strong, small, b, .outcome')].every(t => t.scrollWidth <= t.clientWidth + 1);
    })"""), width
    first_paper = page.locator('.library .paper').first
    assert first_paper.evaluate("""el => {
        const title = el.querySelector('.press-title');
        const copy = el.querySelector('.press-copy');
        const mark = el.querySelector('.engraving');
        return mark.naturalWidth > 0 && title.offsetTop + title.offsetHeight <= copy.offsetTop + 1;
    }"""), width
    paper = page.locator('.library .paper').first.evaluate('e => e.offsetWidth')
    assert cards.first.evaluate('e => e.offsetWidth') < paper
    first = page.locator('.library output').text_content()
    if columns < 6:
        page.get_by_role('button', name='Next contributions').click()
        expect(output).not_to_have_text(f'1–{2 * columns} / 12')
        page.get_by_role('button', name='Previous contributions').click()
        expect(output).to_have_text(f'1–{2 * columns} / 12')
    links = rack.locator('a.memo')
    links.first.focus()
    page.keyboard.press('ArrowDown')
    expect(links.nth(1)).to_be_focused()
    page.keyboard.press('ArrowRight')
    expect(links.nth(3)).to_be_focused()
    expect(page.locator('.library output')).to_have_text(first)
    print(f'{width}px: two rows, {columns} columns, both shelves independent')


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(reduced_motion='reduce')
    page.add_init_script("try { localStorage.setItem('teavamc.lang','en') } catch {}")
    page.route('**/*', local)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    for width, slots in [(1440, 6), (800, 5), (640, 4), (410, 3), (320, 2)]:
        page.emulate_media(color_scheme='dark' if width in (1440, 800, 320) else 'light')
        check(page, width, slots)
    assert not errors, errors
    browser.close()
