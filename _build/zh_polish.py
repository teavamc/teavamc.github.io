from zh_units import *
fixes=load(ROOT/'_build/zh_review.json')
for path in sorted((ZH/'articles').glob('*.json')):
    table=load(path)
    corrections=fixes.get(path.stem,{})
    assert set(corrections)<=set(table)
    for k,v in table.items():
        if k in corrections:v=corrections[k]
        if k=='[K0]Open for review[K1]':v='[K0]等待评审[K1]'
        if k=='[K0]Open for review on 2026-12-17.[K1]':v='[K0]截至 2026-12-17，PR 仍在评审中。[K1]'
        if k.startswith('[K0]Included in the v1.3.0 hotfix[K1] via [K2]. The [K3]maintainer confirmed inclusion[K4] and closed my original PR.'):
            v='[K0]已纳入 v1.3.0 热修复版本[K1]，对应提交为 [K2]。[K3]维护者确认已收录[K4]，随后关闭了我原先的 PR。'
        if k.startswith('Engineering diary · '):
            v=re.sub(r'Engineering diary · (\d+) December 2026',r'工程日记 · 2026 年 12 月 \1 日',k).replace('Beijing time','北京时间')
        m=re.fullmatch(r'\[K0\]Review the patch\[K1\] · \[K2\](PR revision|Revision) ([0-9a-f]+)\[K3\]( · \[K4\]Replay evidence\[K5\])?',k)
        if m:v='[K0]查看补丁[K1] · [K2]提交 '+m[2]+'[K3]'+(' · [K4]回放记录[K5]' if m[3] else '')
        if 'agent-teams-' in path.stem or 'agentteams-' in path.stem:
            if 'Leader' in k:v=v.replace('领导者','Leader').replace('领队','Leader')
            if 'Matrix' in k:v=v.replace('矩阵','Matrix')
        if 'worker' in k.lower():v=v.replace('工人','工作进程')
        if 'median' in k.lower():v=v.replace('中值','中位数')
        v=re.sub(r'(?<=\d)毫秒',' ms',v)
        v=re.sub(r'(?<=\d)(KiB|MiB|MB|ms|GB|KB)\b',r' \1',v)
        v=re.sub(r'(?<=[一-鿿])(?=[A-Za-z0-9])|(?<=[A-Za-z0-9])(?=[一-鿿])',' ',v)
        v=re.sub(r'^(\[K0\])?图\s*(\d+)\s*[.。]\s*',r'\1图 \2　',v)
        assert valid(k,v),(path,k,v)
        table[k]=v
    save(path,table)
