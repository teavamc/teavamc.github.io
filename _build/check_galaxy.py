"""Test the research map against the bilingual static note indexes."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import sys
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(browser, base):
    for width, language, theme in [(1480,'zh','dark'),(1280,'en','light'),(1024,'zh','light'),(820,'en','dark'),(390,'zh','dark'),(320,'en','dark')]:
        page=browser.new_page(viewport={'width':width,'height':920},color_scheme=theme)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
        page.set_default_timeout(6000)
        url=base+('/zh' if language=='zh' else '')+'/notes/'
        page.goto(url+'?lang='+language)
        page.locator('.sky-panel h2').wait_for()
        page.evaluate('document.fonts.ready')
        page.evaluate('() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
        links=lambda selector: sorted(page.locator(selector).evaluate_all('as=>as.map(a=>a.pathname)'))
        expected=links('#article li a[data-page]')
        assert len(expected)==len(set(expected))>0
        assert links('.sky-list li a')==expected
        assert links('#index [data-note-topic] li a')==expected
        assert not page.locator('.sky-name[href="#topic-other"]').count(), links('#index [data-note-topic="other"] li a')
        assert page.locator('#index [data-note-topic]').count()==page.locator('.sky-name').count()
        assert page.locator('.sky-star').count()==page.locator('.sky-list section').count()
        assert page.locator('.sky-name').evaluate_all("as=>as.every(a=>a.querySelectorAll('.sky-star').length===1)")
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), (width,page.evaluate("[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth).map(e=>e.className).slice(0,8)"))
        assert page.locator('.sky-name').evaluate_all("""items=>{
            const rects=items.map(el=>el.getBoundingClientRect());
            return rects.every((a,i)=>a.left>=0 && a.right<=innerWidth && !rects.slice(0,i).some(b=>
              Math.min(a.right,b.right)-Math.max(a.left,b.left)>2 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2))
        }"""),(width,page.locator('.sky-name').evaluate_all('items=>items.map(el=>[el.innerText,el.getBoundingClientRect().toJSON()])'))
        for idx,name in enumerate(page.locator('.sky-name').all()):
            name.locator('.sky-star').click()
            page.locator('.sky-name[aria-current=true][href="'+name.get_attribute('href')+'"]').wait_for()
            assert name.get_attribute('aria-current')=='true'
            assert links(f'.sky-list section:nth-child({idx+1}) li a')==links('.sky-panel li a')
            key=name.get_attribute('href').removeprefix('#topic-')
            assert links(f'#index [data-note-topic="{key}"] li a')==links('.sky-panel li a')
            assert int(name.locator('sup').inner_text())==len(links('.sky-panel li a'))
        page.locator('.sky-step a').last.click()
        page.locator('.sky-nav a[href="#list"]').click()
        page.locator('.sky-list').wait_for()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.locator('.sky-list h2 a').first.click()
        page.locator('.sky-panel').wait_for()
        star=page.locator('.sky-panel li a').first
        target=star.get_attribute('href')
        star.click()
        page.wait_for_url(base+target)
        page.locator('article h1').wait_for()
        assert links('#index [data-note-topic] li a')==expected
        assert page.locator('#index [data-note-topic] a[aria-current=page]').count()==1
        page.go_back()
        page.locator('.sky-field').wait_for()
        page.goto(url+'#agent-infra')
        page.locator('article #agent-infra').wait_for()
        page.locator('.sky-back').click()
        page.locator('.sky-field').wait_for()
        assert not errors,errors
        print('Verified',width,language,theme,len(expected),'notes',flush=True)
        page.close()


if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as http:
        Thread(target=http.serve_forever,daemon=True).start()
        with sync_playwright() as pw:
            b=pw.chromium.launch()
            check(b,sys.argv[1] if len(sys.argv)>1 else f'http://127.0.0.1:{http.server_port}')
            b.close()
        http.shutdown()
