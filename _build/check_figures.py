"""Run against a local HTTP server or the deployed site, with GitHub blocked."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

import shutil
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright
from check_search import verify_search

root = Path(__file__).resolve().parents[1]


def check(browser, base):
    # Discover pages after the renderer has written new articles.
    pages = sorted(
        p for section in ('notes', 'contributions')
        for p in (root / section).rglob('index.html') if '<img ' in p.read_text()
    )
    page = browser.new_page(color_scheme='dark')
    page.add_init_script("try { localStorage.setItem('teavamc.lang','en') } catch {}")
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base + '/') else r.abort())
    count = 0
    sample = None
    for path in pages:
        url = base + '/' + path.parent.relative_to(root).as_posix() + '/'
        response = page.goto(url)
        assert response.ok, url
        page.evaluate("document.querySelectorAll('article img').forEach(img => img.loading='eager')")
        images = page.locator('article img')
        assert images.count() == path.read_text().count('<img '), url
        for img in images.all():
            original = img.get_attribute('data-original')
            assert original and original.startswith('https://raw.githubusercontent.com/teavamc/engineering-notes/main/docs/figures/'), url
            if sample is None:
                sample = (url, img.get_attribute('src'), original)
            img.scroll_into_view_if_needed()
            try:
                img.evaluate('el => el.decode()')
            except Exception as exc:
                raise AssertionError((url, img.get_attribute('src'), original)) from exc
            assert img.evaluate("""el => el.naturalWidth > 0 &&
                el.src.startsWith(location.origin + '/figures/') &&
                el.closest('a')?.href === el.src"""), url
            count += 1
    print(f'{count} images decoded with local zoom links across {len(pages)} pages')
    page.close()
    return sample


def check_fallback(browser, base, sample, both_fail):
    url, src, original = sample
    local = base + src
    page = browser.new_page(viewport={'width':390,'height':844})
    page.add_init_script("try { localStorage.setItem('teavamc.lang','en') } catch {}")
    attempts = []
    def route(r):
        url = r.request.url
        if r.request.resource_type == 'image' and url in (local, original):
            attempts.append(url)
            if url == local or both_fail:
                return r.abort()
            # Simulate the original image server without using the network.
            return r.fulfill(path=root / src.lstrip('/'), content_type='image/svg+xml')
        return r.continue_() if url.startswith(base + '/') else r.abort()

    page.route('**/*', route)
    response = page.goto(url)
    assert response.ok, url
    page.evaluate("document.querySelectorAll('article img').forEach(img => img.loading='eager')")
    if both_fail:
        page.wait_for_function("""href => [...document.querySelectorAll('article a')].some(
            a => a.href === href && a.textContent.includes('Open original'))""", arg=original)
    else:
        page.wait_for_function("""href => [...document.querySelectorAll('article img')].some(
            img => img.naturalWidth && img.src === href &&
            img.closest('a')?.href === href)""", arg=original)
    assert attempts == [local, original], attempts
    page.close()


def verify(browser, base):
    sample = check(browser, base)
    if sample:
        check_fallback(browser, base, sample, False)
        check_fallback(browser, base, sample, True)
        print('Single retry and text fallback verified')


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def verify_build(browser):
    handler = partial(QuietHandler, directory=str(root))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            verify(browser, f'http://127.0.0.1:{server.server_port}')
            verify_search(browser, f'http://127.0.0.1:{server.server_port}')
        finally:
            server.shutdown()
            thread.join()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        verify(browser, sys.argv[1].rstrip('/'))
        browser.close()
