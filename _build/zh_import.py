"""One-time, offline translation import for approved public pages only."""
import sys,requests,time
from concurrent.futures import ThreadPoolExecutor
from zh_units import *

num=re.compile(r'\d+(?:[.,]\d+)*')
def nums(x):return sorted(num.findall(MARK.sub('',x)))
terms={'median':'中位数','agent':'智能体','agents':'智能体','issue':'议题','issues':'议题','lease':'租约','sandbox':'沙箱','worker':'工作进程','buffer':'缓冲区','buffers':'缓冲区','scheduler':'调度器','snapshot':'快照','commit':'提交','rollback':'回滚','webhook':'Webhook','queue':'队列','trace':'调用链','pull request':'拉取请求','payload':'载荷','harness':'执行框架','race condition':'竞态条件','tool call':'工具调用','cursor':'游标','timeout':'超时','read receipt':'已读回执','controller':'控制器','latency':'延迟','throughput':'吞吐量','cache':'缓存','skill':'技能','token':'令牌','tokens':'令牌','deadlock':'死锁','deadlines':'截止时间','deadline':'截止时间','allocation':'内存分配','batch':'批次','thread':'线程','runbook':'运行手册'}
def ask(s,strict=False):
    gl='，'.join(k+' 译为 '+v for k,v in terms.items() if re.search(r'\b'+re.escape(k)+r'\b',s,re.I))
    prompt=('在以下文本中，'+gl+'。\n' if gl else '')+'将以下软件工程文本翻译为简体中文，原样保留所有形如[K0]的占位符、数字、单位和技术名称。只输出译文，不作解释：\n\n'+s
    if strict:prompt='将以下文本翻译为中文，注意只需要输出翻译后的文本，不要额外解释，保留所有方括号标记和数值：\n\n'+s
    for i in range(3):
        try:
            r=requests.post('http://127.0.0.1:8787/v1/chat/completions',json={'messages':[{'role':'user','content':prompt}],'temperature':0,'max_tokens':min(1700,max(60,len(s)+32))},timeout=260)
            r.raise_for_status()
            result=r.json()['choices'][0]
            v=result['message']['content'].strip()
            v=re.sub(r'[【［\[]\s*[Kk]\s*(\d+)\s*[\]】］]',r'[K\1]',v)
            if result['finish_reason']=='length' or re.search(r'(.{5,40})\1{3}',v):return ''
            return compact(v)
        except Exception:
            if i==2:raise
            time.sleep(1)
def good(s,v):
    return valid(s,v) and nums(s)==nums(v) and (re.search('[一-鿿]',v) or not re.search('[a-z]{2,}',MARK.sub('',s))) and ('median' not in s.lower() or '中位' in v) and len(v)<2*len(s)+40
def translate(s):
    v=ask(s)
    if good(s,v):return v
    v=ask(s,True)
    if good(s,v):return v
    # Reconstruct difficult inline spans from trusted literal markers.
    pieces=re.split(r'(\[K\d+\]|\d+(?:[.,]\d+)*|\bmedian\b)',s,flags=re.I)
    out=[]
    for p in pieces:
        if not p:continue
        if p.lower()=='median':out.append('中位数');continue
        if MARK.fullmatch(p) or not re.search('[A-Za-z]{2}',p):
            out.append(p);continue
        t=short(p.strip())
        if t is None:t=ask(p.strip(),True)
        if not t or nums(t)!=nums(p) or MARK.search(t):t=p
        out.append(t)
    return ''.join(out)
if __name__=='__main__':
    shard=int(sys.argv[1])
    buckets=[[] for _ in range(12)]
    weights=[0]*len(buckets)
    for a in sorted(pages(),key=lambda a:-len(a['text'])):
        i=weights.index(min(weights))
        buckets[i].append(a)
        weights[i]+=len(a['text'])
    work=buckets[shard]
    print('Articles',len(work),weights[shard],flush=True)
    memory={}
    with ThreadPoolExecutor(max_workers=4) as pool:
        for a in work:
            keys=extract(a)
            missing=[k for k in keys if k not in memory]
            vals=list(pool.map(translate,missing))
            memory.update(zip(missing,vals))
            data={k:memory[k] for k in keys}
            assert all(valid(k,v) for k,v in data.items())
            save(Path('drafts')/catalog(a).name,data)
            print(a['url'],len(data),'review',sum(not good(k,v) for k,v in data.items()),flush=True)
