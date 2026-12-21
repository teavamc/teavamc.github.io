from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
from pathlib import Path
import base64,os,json,sys

ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

def shot(page,target,label):
    if not os.environ.get('SCREENSHOTS'):return
    jpg=target.screenshot(type='jpeg',quality=69,animations='disabled')
    print('SHOT',label,base64.b64encode(jpg).decode(),flush=True)

def verify(browser,base):
    for width,zh,theme in [(1560,True,'dark'),(1280,False,'light'),(820,True,'light'),(390,True,'dark'),(320,False,'dark')]:
        page=browser.new_page(viewport={'width':width,'height':960},color_scheme=theme,reduced_motion='reduce')
        page.set_default_timeout(8000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
        home=base+('/zh/' if zh else '/')
        page.goto(home+('?lang=zh' if zh else '?lang=en'))
        page.evaluate('document.fonts.ready')
        days=page.locator('.activity-days button')
        days.first.wait_for()
        data=json.loads((ROOT/'shelf/activity.json').read_text())
        assert days.count()==len(data['days'])
        assert page.locator('.activity-days').evaluate("g=>new Set([...g.children].map(c=>c.offsetTop)).size")==7
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        if width in (1560,390):shot(page,page.locator('main .intro'),'hero'+str(width))
        if width==1560 and os.environ.get('SCREENSHOTS'):
            page.set_viewport_size({'width':1560,'height':448})
            shot(page,page,'fullHome')
            page.set_viewport_size({'width':1560,'height':960})
        days.last.focus()
        page.keyboard.press('ArrowLeft')
        assert days.nth(days.count()-8).evaluate('b=>document.activeElement===b')
        assert page.locator('.activity figcaption span').inner_text()==days.nth(days.count()-8).get_attribute('aria-label')
        page.goto(home+'contributions/')
        board=page.locator('.atlas-board')
        board.wait_for()
        page.evaluate('document.fonts.ready')
        page.evaluate("() => new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))")
        assert page.locator('.atlas-lines').evaluate('c=>c.width>=c.clientWidth && c.height>=c.clientHeight && c.width>0')
        page.evaluate("Promise.all([...document.querySelectorAll('.peak-mark img')].map(i=>i.decode()))")
        if width in (1560,1280,390):shot(page,page.locator('.atlas'),'atlas'+str(width))
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        assert page.locator('.peak').count()==page.locator('article > h2').count()>0
        for node in page.locator('.peak').all():
            ident=node.get_attribute('data-project')
            ref=page.locator('article > h2 > a[data-page="'+ident+'"]')
            assert node.locator('.peak-project').get_attribute('href')==ref.get_attribute('href')
            assert node.locator('.peak-tag').count()>=1
        overlaps=board.evaluate("""b=>{
          const all=[...b.children].map(el=>[el.dataset.project,el.getBoundingClientRect()]);
          return all.filter(([n,r],i)=>all.slice(0,i).some(([k,s])=>
            s.left<r.right-1&&r.left<s.right-1&&s.top<r.bottom-1&&r.top<s.bottom-1)).map(t=>t[0])
        }""")
        assert not overlaps,(width,overlaps)
        assert board.evaluate("""b=>[...b.querySelectorAll(".peak-tags a")].every(a=>{
            const r=a.getBoundingClientRect();
            return r.left>=0 && r.right<=innerWidth
        })"""),width
        page.locator('a[href="#list"]').click()
        page.locator('article > h2').first.wait_for()
        page.locator('.atlas-back').click()
        board.wait_for()
        project=board.locator('[data-project="agent-teams"]')
        tag=project.locator('.peak-tag').first
        href=tag.get_attribute('href')
        tag.click()
        page.wait_for_url(base+href)
        page.locator('article h1').wait_for()
        page.go_back()
        project.locator('.peak-project').click()
        page.wait_for_url(home+'contributions/agent-teams/')
        assert page.locator('article li a[data-page]').count()>=1
        assert not errors,errors
        print('Verified calendar, project map, direct report and project list at',width,theme,flush=True)
        page.close()

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as http:
        Thread(target=http.serve_forever,daemon=True).start()
        with sync_playwright() as pw:
            b=pw.chromium.launch()
            verify(b,sys.argv[1] if len(sys.argv)>1 else f'http://127.0.0.1:{http.server_port}')
            b.close()
        http.shutdown()
