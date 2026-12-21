"""Exercise the generated search index without relying on GitHub."""
import json
import shutil
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright


def verify_search(browser, base):
    entries = json.loads((Path(__file__).resolve().parents[1] / 'search.json').read_text())
    for section, width in [('notes', 375), ('contributions', 1280), ('rattle', 375)]:
        page = browser.new_page(viewport={'width': width, 'height': 768})
        page.add_init_script("try { localStorage.setItem('teavamc.lang','en') } catch {}")
        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base + '/') else r.abort())
        page.goto(f'{base}/rattle/en/' if section == 'rattle' else f'{base}/{section}/')
        page.locator('#open-search').click()
        page.wait_for_selector('#matches a')
        links = page.locator('#matches a')
        assert links.count() == sum(e['section'] == section for e in entries)
        field = page.locator('#search input')
        field.fill('no-match-[.*]-000000')
        assert not links.count()
        page.locator('[data-scope=all]').click()
        field.fill('')
        assert links.count() == len(entries)
        entry = next(e for e in entries if e['section'] != section)
        field.fill(entry['project'] + ' ' + entry['title'][:75])
        assert links.first.get_attribute('href') == entry['url']
        field.press('ArrowDown')
        page.keyboard.press('Enter')
        page.wait_for_url(base + entry['url'])
        page.keyboard.press('Control+k')
        page.locator('#search').wait_for()
        page.keyboard.press('Escape')
        page.locator('#search').wait_for(state='hidden')
        page.close()
    print(f"Verified search across {len(entries)} articles")


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        verify_search(browser, sys.argv[1].rstrip('/'))
        browser.close()
