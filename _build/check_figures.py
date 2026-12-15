"""Run against a local HTTP server or the deployed site, with GitHub blocked."""
import shutil
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
base = sys.argv[1].rstrip('/')
pages = [p for section in ('notes', 'contributions')
         for p in (root / section).rglob('index.html') if '<img ' in p.read_text()]


def check(browser):
    page = browser.new_page(color_scheme='dark')
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base + '/') else r.abort())
    count = 0
    for path in pages:
        url = base + '/' + path.parent.relative_to(root).as_posix() + '/'
        assert page.goto(url).ok, url
        images = page.locator('article img')
        assert images.count() == path.read_text().count('<img '), url
        for img in images.all():
            img.scroll_into_view_if_needed()
            img.evaluate('el => el.decode()')
            assert img.evaluate("""el => el.naturalWidth > 0 &&
                el.src.startsWith(location.origin + '/figures/') &&
                el.closest('a')?.href === el.src"""), url
            count += 1
    print(f'{count} images decoded with local zoom links across {len(pages)} pages')
    page.close()


def check_fallback(browser, both_fail):
    page = browser.new_page(viewport={'width':390,'height':844})
    attempts = []
    def route(r):
        url = r.request.url
        if r.request.resource_type == 'image' and url.endswith('.svg'):
            attempts.append(url)
            if url.startswith(base + '/') or both_fail:
                return r.abort()
            # Simulate the original image server without using the network.
            return r.fulfill(path=root / 'figures' / url.rsplit('/', 1)[1], content_type='image/svg+xml')
        return r.continue_() if url.startswith(base + '/') else r.abort()

    page.route('**/*', route)
    page.goto(base + '/notes/opensandbox-snapshot-recovery/')
    page.evaluate("document.querySelectorAll('article img').forEach(img => img.loading='eager')")
    if both_fail:
        page.wait_for_selector('article a:has-text("Open original")')
        page.wait_for_function("!document.querySelector('article img')")
    else:
        page.wait_for_function("""() => [...document.querySelectorAll('article img')].every(
            img => img.naturalWidth && img.src === img.dataset.original &&
            img.closest('a').href === img.src)""")
    assert len(attempts) == 4 and len(set(attempts)) == 4, attempts
    page.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    check(browser)
    check_fallback(browser, False)
    check_fallback(browser, True)
    print('Single retry and text fallback verified')
    browser.close()
