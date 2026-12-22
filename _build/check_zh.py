"""Check bilingual snapshots, routing, reading and search offline."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
from zh_units import ROOT, pages, source, BeautifulSoup, load
from urllib.parse import urlsplit
import shutil

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

def validate():
    search={a['url']:a for a in load(ROOT/'zh/search.json')}
    articles=pages()
    for a in articles:
        url=a['url']
        en=BeautifulSoup(source(a).read_text(),'html.parser')
        cn=BeautifulSoup((ROOT/'zh'/url.strip('/')/'index.html').read_text(),'html.parser')
        assert cn.html['lang']=='zh-CN' and cn.article.h1.text==search['/zh'+url]['title'],url
        assert cn.select_one('link[rel="canonical"]')['href']=='https://teavamc.github.io/zh'+url
        for selector,key in [('pre,code',None),('[id]','id'),('img[src]','src'),('a[href]','href')]:
            def values(s):
                return [(t[key].removeprefix('/zh/') if t[key].startswith('/zh/') else t[key].removeprefix('/')) if key else t.text for t in s.article.select(selector)]
            assert values(en)==values(cn),(url,selector)
        for link in cn.select('a[href^="/zh/"]'):
            path=urlsplit(link['href']).path
            assert (ROOT/path.strip('/')/'index.html').is_file(),(url,path)
    print('Matched titles, anchors, code, figures and links for',len(articles),'pairs')

def exercise(browser,base):
    for width in (375,820,1440):
        page=browser.new_page(viewport={'width':width,'height':880})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
        page.set_default_timeout(6500)
        page.goto(base+'/',wait_until='commit')
        page.wait_for_url(base+'/zh/')
        page.evaluate('document.fonts.ready')
        assert page.locator('.language').inner_text()=='EN'
        assert page.locator('.top-nav a[aria-current="page"]').inner_text()=='主页'
        tagline = page.locator('.tagline[lang="en"]')
        assert tagline.text_content().strip() == 'Read the source. Share the findings.'
        assert tagline.locator('em').evaluate('el => getComputedStyle(el).fontStyle') == 'italic'
        size, lines = tagline.evaluate("""el => {
            const css = getComputedStyle(el);
            return [parseFloat(css.fontSize), Math.round(el.offsetHeight / parseFloat(css.lineHeight))];
        }""")
        assert lines == 2, (width, size, lines)
        if width >= 912:
            # Wide layout pairs the two-line slogan with the activity calendar.
            assert abs(size - min(width * .05, 3.85 * 16)) < .1, (width, size)
            calendar = page.locator('.activity-days')
            calendar.wait_for()
            assert tagline.locator('em').evaluate("""el => {
                const words = document.createRange();
                words.selectNodeContents(el);
                const text = words.getBoundingClientRect();
                const grid = document.querySelector('.activity-days').getBoundingClientRect();
                return text.right < grid.left && text.top < grid.bottom && text.bottom > grid.top;
            }"""), width
        else:
            assert size <= 52, (width, size)
        print(f'{width}px viewport, tagline {size}px on {lines} lines')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),width
        assert page.locator('.memo').count()==12
        assert page.locator('.sheet').count()==len([a for a in pages() if a['section']=='notes'])
        assert not page.eval_on_selector_all('.sheet',"""as=>as.filter(a=>{
            const title=a.querySelector('.press-title'),copy=a.querySelector('.press-copy');
            return title.offsetTop+title.offsetHeight>copy.offsetTop+1
        }).map(a=>a.pathname)"""),width
        page.locator('#open-search').click()
        page.locator('#search input').fill('时间线')
        page.locator('#matches a[href="/zh/notes/multica-timeline/"]').wait_for()
        page.keyboard.press('Escape')
        path='/notes/multica-timeline/?utm_source=x#before-the-fix'
        page.goto(base+path,wait_until='commit')
        page.wait_for_url(base+'/zh'+path)
        assert page.locator('article h1').inner_text().find('时间线')>=0
        assert page.locator('#before-the-fix').inner_text()=='修复前'
        page.locator('.language').click()
        page.wait_for_url(base+path)
        assert page.locator('#before-the-fix').inner_text()=='Before the fix'
        page.goto(base+'/contributions/dubbo-pr-16752/')
        assert page.locator('html').get_attribute('lang')=='en'
        page.locator('.top-nav a').first.click()
        page.wait_for_url(base+'/')
        assert page.locator('.top-nav a[aria-current="page"]').inner_text()=='Home'
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),width
        page.goto(base+'/contributions/dubbo-pr-16752/')
        page.locator('.language').click()
        page.wait_for_url(base+'/zh/contributions/dubbo-pr-16752/')
        assert page.locator('article a[href="https://github.com/apache/dubbo/pull/16752"]').count()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),width
        page.locator('.top-nav a').first.click()
        page.wait_for_url(base+'/zh/')
        assert not errors,errors
        page.close()
        print('Verified default, switch, hash, memory, PR, layout, search at',width)

if __name__=='__main__':
    validate()
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as http:
        Thread(target=http.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser=pw.chromium.launch(executable_path=shutil.which('chromium'))
                exercise(browser,f'http://127.0.0.1:{http.server_port}')
                browser.close()
        finally:http.shutdown()
