"""Compile paired static pages. Translations live in versioned local catalogs."""
import argparse, html, sys
import xml.etree.ElementTree as ET
from zh_units import (ROOT, ZH, BeautifulSoup, NavigableString, re, json, copy,
                      load, save, pages, source, catalog, compact, units, short, valid, apply, MARK)
HOST='https://teavamc.github.io'
UI=load(ZH/'interface.json')
TITLES=load(ZH/'titles.json')
SUM=load(ZH/'summaries.json')
CHINESE=re.compile('[一-鿿]')
def write(path,text):
    path.parent.mkdir(parents=True,exist_ok=True)
    if not path.exists() or path.read_text()!=text:
        path.write_text(text,encoding='utf-8')

def frame(text,url):
    for name,version in [('wiki/reader',12),('wiki/search',5),('wiki/outline',4),('wiki/theme',2),('analytics/readers',4)]:
        text=re.sub(r'(/'+name+r'\.js\?v=)\d+',lambda m:m[1]+str(max(version,int(m[0].split('=')[-1]))),text)
    text=re.sub(r'<!-- locale -->.*?<!-- /locale -->','',text,flags=re.S)
    rattle=url.startswith('/rattle/')
    cn=url.startswith('/zh/') or (rattle and not url.startswith('/rattle/en/'))
    if rattle:
        en=url.replace('/rattle/','/rattle/en/',1) if cn else url
        zh=en.replace('/rattle/en/','/rattle/',1)
    else:
        en=url[3:] if cn else url
        zh='/zh'+en
    def wrap(t):return '<!-- locale -->'+t+'<!-- /locale -->'
    links='' if rattle else ''.join(f'<link rel="alternate" hreflang="{lang}" href="{HOST}{path}">' for lang,path in [('zh-CN',zh),('en',en),('x-default',zh)])
    if en=='/contributions/':
        links+='<link rel="stylesheet" href="/wiki/projects.css?v=1"><script defer src="/wiki/projects.js?v=1"></script>'
    if en=='/notes/':
        links+='<link rel="stylesheet" href="/wiki/galaxy.css?v=1"><script defer src="/wiki/galaxy.js?v=1"></script>'
    locale_css='/wiki/language.css?v=2' if en=='/' else '/wiki/language.css'
    text=text.replace('</head>',wrap(links+f'<link rel="stylesheet" href="{locale_css}"><script src="/wiki/language.js"></script>')+'</head>')
    lang,to,label=('en',en,'EN') if cn else ('zh',zh,'中文')
    toggle=f'<a class="language" lang="{lang}" hreflang="{lang}" href="{to}?lang={lang}" aria-label="{"English" if cn else "切换到中文"}">{label}</a>'
    text,n=re.subn(r'<div class="tools">',lambda m:m[0]+wrap(toggle),text,count=1)
    assert n,url
    return text

def local(s):
    s=compact(s)
    if s=='· Local verification':return '· 本地验证'
    if s in UI:return UI[s]
    if s.endswith(' on GitHub'):return '在 GitHub 查看 '+s.removesuffix(' on GitHub')
    if s.startswith('Wiki / Index ·'):return s.replace('Wiki / Index','目录')
    for pattern,repl in [
        (r'(\d+) ACCEPTED CONTRIBUTIONS',r'\1 项贡献获采纳'),
        (r'(\d+) merged PRs · (\d+) co-authored fixes',r'合并了 \1 个 PR · 共同署名修复 \2 项'),
        (r'(\d+) merged PRs ↗',r'已合并 \1 个 PR ↗'),
        (r'(\d+) \+ (\d+) credited ↗',r'合并 \1 · 共同署名 \2 ↗'),
        (r'(\d+) min(?: read)?',r'\1 分钟'),
        (r'Wiki / (.*)',r'开源贡献 / \1'),
        (r'(#\d+ — )?(.*?)( · Merged)?',None),
    ]:
        m=re.fullmatch(pattern,s)
        if not m:continue
        if repl:return m.expand(repl)
        if m[2] in UI:return (m[1] or '')+UI[m[2]]+(' · 已合并' if m[3] else '')
    return s

def interface(parent,skip_article=False):
    for t in list(parent.find_all(string=True)):
        if t.find_parent(['script','style','pre','code','svg']) or (skip_article and t.find_parent('article')):continue
        x=local(str(t))
        if x!=compact(str(t)):
            t.replace_with(str(t).replace(str(t).strip(),x))
    for t in parent.select('[aria-label],[title],[placeholder]'):
        for attr in ['aria-label','title','placeholder']:
            if attr in t.attrs:t[attr]=local(t[attr])
    for t in parent.select('time[datetime]'):
        d=t['datetime']
        if re.match(r'\d{4}-\d\d-\d\d',d):
            t.string=f'{d[:4]}年{int(d[5:7])}月{int(d[8:10])}日'+(' '+d[11:16] if 'T' in d else '')

def translate(soup,a):
    table=load(catalog(a))
    article=soup.article
    before=[t.text for t in article.select('pre,code')]
    links=[t['href'] for t in article.select('a[href]')]
    for k,tag,atoms in list(units(article)):
        v=table.get(k,short(k))
        assert valid(k,v),(a['url'],k,v)
        if v==k:continue
        if atoms is None:tag.replace_with(NavigableString(' '+v+' '))
        else:
            tag.clear()
            apply(tag,atoms,v)
    title=TITLES[a['url']]
    codes=list(article.h1.select('code'))
    article.h1.clear()
    for code in codes:
        prefix,match,title=title.partition(code.text)
        assert match,(a['url'],code.text)
        article.h1.append(prefix)
        article.h1.append(code)
    article.h1.append(title)
    for t in article.select('.reading-info'):interface(t)
    assert before==[t.text for t in article.select('pre,code')],a['url']
    assert links==[t['href'] for t in article.select('a[href]')],a['url']
    assert len(CHINESE.findall(article.get_text()))>30,a['url']
    article.attrs.pop('data-snapshot',None)
    for p in article.select('p'):
        if len(CHINESE.findall(p.text))>8:return compact(p.text)[:150]
    return article.h1.text

def metadata(soup,url,title,desc):
    canonical=HOST+'/zh'+url
    soup.title.string=title
    soup.find('link',rel='canonical')['href']=canonical
    for t in soup.select('link[type="application/rss+xml"]'):
        t['href']='/zh/feed.xml'
        t['title']='工程笔记'
    for t in soup.select('meta[content]'):
        key=t.get('property',t.get('name'))
        value={'description':desc,'og:title':title,'twitter:title':title,'og:description':desc,'twitter:description':desc,
               'og:site_name':'Teavamc · 工程笔记','og:url':canonical,'og:image:alt':title,'twitter:image:alt':title}.get(key)
        if value:t['content']=value
    for t in soup.select('script[type="application/ld+json"]'):
        data=json.loads(t.string)
        data.update(url=canonical,inLanguage='zh-CN',description=desc)
        for key in ('name','headline'):
            if key in data:data[key]=title.removesuffix(' · Teavamc')
        if 'mainEntityOfPage' in data:data['mainEntityOfPage']=canonical
        t.string=json.dumps(data,ensure_ascii=False).replace('<',r'\u003c')

def xmlfiles(descriptions,urls):
    atom='http://www.w3.org/2005/Atom'
    ET.register_namespace('atom',atom)
    rss=ET.parse(ROOT/'feed.xml')
    c=rss.find('channel')
    c.find('title').text='Teavamc · 工程笔记'
    c.find('description').text='智能体基础设施研究笔记与开源贡献。'
    c.find('language').text='zh-CN'
    c.find('link').text=HOST+'/zh/'
    c.find('{'+atom+'}link').set('href',HOST+'/zh/feed.xml')
    for item in c.findall('item'):
        url=item.findtext('link').removeprefix(HOST)
        if url not in descriptions:continue
        item.find('title').text=TITLES[url]
        item.find('description').text=descriptions[url]
        for key in ('link','guid'):item.find(key).text=HOST+'/zh'+url
        for t in item.findall('category'):t.text=local(t.text)
    rss.write(ROOT/'zh/feed.xml',encoding='utf-8',xml_declaration=True)
    ns='http://www.sitemaps.org/schemas/sitemap/0.9'
    ET.register_namespace('',ns)
    tree=ET.parse(ROOT/'sitemap.xml')
    root=tree.getroot()
    for node in list(root):
        loc=node.find('{'+ns+'}loc').text
        if loc.startswith(HOST+'/zh/'):root.remove(node)
    for url in sorted(urls):
        node=ET.SubElement(root,'{'+ns+'}url')
        ET.SubElement(node,'{'+ns+'}loc').text=HOST+'/zh'+url
    ET.indent(tree)
    tree.write(ROOT/'sitemap.xml',encoding='utf-8',xml_declaration=True)

def run(pending=False,approve=False):
    entries={a['url']:a for a in pages()}
    assert len(entries)==len(pages())
    home=BeautifulSoup((ROOT/'index.html').read_text(),'html.parser')
    papers={a['href']:a.select_one('.press-copy').text for a in home.select('a.sheet')}
    labels=[t.text for t in home.select('.memo strong,.memo small,.memo .outcome')]
    unknown=[s for s in labels if s not in UI]
    old=load(ZH/'sources.json') if (ZH/'sources.json').exists() else {}
    sources={url:[a['title'],papers.get(url)] for url,a in entries.items()}
    tasks={}
    for url,a in entries.items():
        UI[compact(a['title'])]=TITLES.get(url,'')
        if sources[url]!=old.get(url) or not TITLES.get(url) or (url in papers and not SUM.get(url)):
            tasks[url]={'metadata':sources[url]}
        if pending:
            table=load(catalog(a)) if catalog(a).exists() else {}
            soup=BeautifulSoup(source(a).read_text(),'html.parser')
            missing=list(dict.fromkeys(k for k,_,_ in units(soup.article) if short(k) is None and not valid(k,table.get(k))))
            if missing:tasks.setdefault(url,{})['paragraphs']=missing
    if pending:
        print(json.dumps({'articles':tasks,'interface':unknown},ensure_ascii=False,indent=2))
        return
    if unknown or (tasks and not approve):
        raise SystemExit('Translate missing or changed copy first. Run zh_render.py --pending')
    assert all(TITLES.get(u) and CHINESE.search(TITLES[u]) for u in entries)
    assert all(SUM.get(u) for u in papers)
    files=[ROOT/'index.html']+[f for d in ('notes','contributions') for f in sorted((ROOT/d).rglob('index.html'))]
    translated={}
    descriptions={}
    urls=[]
    for file in files:
        url='/'+str(file.relative_to(ROOT)).removesuffix('index.html')
        urls.append(url)
        original=file.read_text()
        clean=re.sub(r'<!-- locale -->.*?<!-- /locale -->','',original,flags=re.S)
        soup=BeautifulSoup(clean,'html.parser')
        soup.html['lang']='zh-CN'
        if url in entries:
            desc=translate(soup,entries[url])
            descriptions[url]=SUM.get(url,desc)
            translated[url]=compact(soup.article.get_text(' ',strip=True))
            for a in soup.select('article a[data-page="Home"]'):a.string=local(a.text)
        interface(soup.body,url in entries)
        for a in soup.select('a[href]'):
            h=a['href']
            if h in TITLES and a.get('data-page') and (url not in entries or not a.find_parent('article')):
                t=a.select_one('.pr-number + span') or a
                m=re.match(r'^#\d+ — ',t.text)
                t.string=(m[0] if m else '')+TITLES[h]
                if a.get('title'):a['title']=TITLES[h]
            if 'sheet' in a.get('class',[]):
                a.select_one('.press-copy').string=SUM[h]
                a.select_one('.press-title').string=TITLES[h]
                a['aria-label']=TITLES[h]
            if h=='/' or h.startswith(('/notes/','/contributions/')):a['href']='/zh'+h
        if url=='/':
            soup.select_one('.tagline')['lang']='en'
            title='Teavamc · 工程笔记'
            desc='我为 AI 智能体构建基础设施。这里记录我在智能体运行时、工具调用、沙箱和分布式系统上的研究与开源贡献。'
        else:
            title=soup.article.h1.get_text(strip=True)+' · Teavamc'
            desc=descriptions.get(url) or next((compact(p.text) for p in soup.article.select('p') if len(p.text)>12 and CHINESE.search(p.text)),title)
        metadata(soup,url,title,desc)
        write(ROOT/'zh'/file.relative_to(ROOT),frame(str(soup),'/zh'+url))
        write(file,frame(clean,url))
    assert set(entries)==set(translated)
    for f in sorted((ROOT/'rattle').rglob('index.html')):
        route='/'+str(f.relative_to(ROOT)).removesuffix('index.html')
        s=f.read_text()
        if not route.startswith('/rattle/en/'):
            def nav(m):
                group=BeautifulSoup(m[0],'html.parser')
                interface(group)
                for a in group.select('a[href]'):
                    if a['href'] in ('/','/notes/','/contributions/'):a['href']='/zh'+a['href']
                return str(group)
            s=re.sub(r'<header class="top">.*?</dialog>',nav,s,flags=re.S)
        write(f,frame(s,route))
    search=[]
    for a in load(ROOT/'search.json'):
        u=a['url']
        if u in entries:
            search.append(dict(a,url='/zh'+u,title=TITLES[u],project=local(a['project']),text=translated[u]))
        elif not u.startswith('/rattle/en/'):search.append(a)
    save(ROOT/'zh/search.json',search)
    xmlfiles(descriptions,urls)
    if approve:save(ZH/'sources.json',sources)
    for f in (ROOT/'zh').rglob('index.html'):
        if '/'+str(f.relative_to(ROOT/'zh')).removesuffix('index.html') not in urls:
            f.unlink()
    print('Built',len(entries),'paired articles,',len(urls),'Chinese routes and',len(search),'search records')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--pending',action='store_true')
    parser.add_argument('--accept-metadata',action='store_true')
    args=parser.parse_args()
    run(args.pending,args.accept_metadata)
