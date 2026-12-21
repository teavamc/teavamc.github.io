"""Extract bilingual publication units from the rendered English snapshot."""
import re, json, copy
from pathlib import Path
from bs4 import BeautifulSoup, NavigableString, Tag
from collections import Counter
ROOT=Path(__file__).resolve().parents[1]
ZH=ROOT/'_build'/'zh'
def load(file):
    return json.loads(file.read_text(encoding='utf-8'))
def save(file,data):
    file.parent.mkdir(parents=True,exist_ok=True)
    file.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
def pages():
    return [a for a in load(ROOT/'search.json') if a['section'] in ('notes','contributions')]
def source(a):
    url=a['url']
    assert re.fullmatch(r'/(notes|contributions)/[a-z0-9-]+/',url)
    return ROOT/url.strip('/')/'index.html'
def catalog(a):
    return ZH/'articles'/(a['url'].strip('/').replace('/','--')+'.json')
def compact(s):
    return re.sub(r'\s+',' ',s).strip()
def short(s):
    if s in COMMON: return COMMON[s]
    if not re.search(r'[a-zA-Z]{2}',s):return s
    if re.fullmatch(r'(?:PR\s*)?#\d+|[a-zA-Z0-9 .-]{1,40} #\d+|(?:https?://|www\.)\S+|[a-f0-9]{7,40}|[A-Z0-9 ._/+-]+|[A-Za-z0-9_-]+[.][a-z]+',s): return s
    if re.fullmatch(r'Revision [0-9a-f]{6,40}',s):return '提交 '+s.split()[1]
    return None
COMMON={
'Before the fix':'修复前','Root cause':'根因','How I reproduced it':'复现过程','After the fix':'修复后',
'Verification and limits':'验证与局限','What changed':'改动内容','Review the patch':'查看补丁','Read the patch':'查看补丁',
'Source':'源码','Before':'修复前','After':'修复后','What I changed':'我的改动','How to reproduce':'如何复现','Reproduction':'复现步骤',
'Verification':'验证','References':'参考资料','Why it matters':'为什么值得关注','Related work':'相关工作',
'All reports':'全部报告','All notes':'全部笔记','Open the PR':'查看 PR','Read the PR':'查看 PR',
'Before the change':'改动前','After the change':'改动后','Expected':'预期','Actual':'实际','Control':'对照组',
'Case':'场景','Result':'结果','Workload':'负载','Metric':'指标','Change':'变化','Test':'测试','Baseline':'基线',
'Yes':'是','No':'否','None':'无','Pass':'通过','Fail':'失败','Project':'项目','Time':'时间','Total':'合计',
'What I measured':'测量指标','What I verified':'验证结果','The fix':'修复方案','The problem':'问题','Limits':'局限',
'The experiment':'实验设计','What went wrong':'问题出在哪里','Why it happened':'原因分析',
}
MARK=re.compile(r'\[K(\d+)\]')
def encode(tag):
    atoms=[]
    def inner(n):
        if isinstance(n,NavigableString):return str(n)
        if n.name in ('code','kbd','samp','img','br','svg','math','sub','sup','pre') or (n.name=='a' and short(compact(n.text))==compact(n.text)):
            key=len(atoms)
            atoms.append(n)
            return '[K%d]'%key
        if n.name in ('a','strong','em','b','i','del','s','span','mark'):
            i=len(atoms)
            atoms.append((n,True))
            body=''.join(inner(c) for c in n.contents)
            j=len(atoms)
            atoms.append((n,False))
            return '[K%d]'%i+body+'[K%d]'%j
        raise ValueError(n.name)
    return compact(''.join(inner(c) for c in tag.contents)),atoms
def valid(key,value):
    return isinstance(value,str) and bool(value.strip()) and MARK.findall(key)==MARK.findall(value) and not re.search(r'[\x00-\x08]',value)
def apply(tag,atoms,value):
    # Only the original DOM supplies elements, attributes and URLs.
    stack=[tag]
    text=0
    for m in MARK.finditer(value):
        if text<m.start():stack[-1].append(NavigableString(value[text:m.start()]))
        obj=atoms[int(m[1])]
        if isinstance(obj,tuple):
            n,start=obj
            if start:
                node=copy.deepcopy(n)
                node.clear()
                stack[-1].append(node)
                stack.append(node)
            else:stack.pop()
        else:stack[-1].append(copy.deepcopy(obj))
        text=m.end()
    if text<len(value):stack[-1].append(NavigableString(value[text:]))
    assert len(stack)==1
def units(article):
    block='p,h2,h3,h4,h5,h6,li,th,td,figcaption,summary,dt,dd,caption,blockquote'
    for tag in article.select(block):
        if tag.find_parent(['pre','code']) or tag.find_parent(class_='reading-info'):continue
        if tag.select_one('a[data-page="Home"]') and tag.find_next_sibling('h1'):continue
        if tag.select_one(block) or tag.find(['ul','ol','table','figure','details','div']):
            for child in list(tag.children):
                if isinstance(child,NavigableString) and compact(child):
                    yield compact(child),child,None
            continue
        try:k,atoms=encode(tag)
        except ValueError:
            for t in tag.find_all(string=True):
                if compact(t) and not t.find_parent(['code','pre','kbd']):yield compact(t),t,None
            continue
        if k and re.search(r'[a-zA-Z]',MARK.sub('',k)):yield k,tag,atoms
def extract(a):
    soup=BeautifulSoup(source(a).read_text(),'html.parser')
    return list(dict.fromkeys(k for k,_,_ in units(soup.article) if short(k) is None))
