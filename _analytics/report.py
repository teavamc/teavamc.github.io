"""Produce an owner-only HTML report from authenticated Wrangler on this machine."""
import argparse
import html
import json
import subprocess
import tempfile
from pathlib import Path

args = argparse.ArgumentParser()
args.add_argument('--local',action='store_true')
args.add_argument('--days',type=int,default=30,choices=(7,30,90,365))
opts = args.parse_args()
folder = Path(__file__).resolve().parent
titles = {entry['url']: entry['title'] for entry in json.loads((folder.parent/'search.json').read_text())}
doc = f'''<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Teavamc · Readership</title>
<style>body{{font:16px/1.55 system-ui;margin:5vw auto;padding:0 4vw;max-width:1050px;color:#eee;background:#161616}}
div{{overflow:auto}}table{{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}}
th,td{{padding:.6em .45em;text-align:right;border-bottom:1px solid #383838}}td:first-child,th:first-child{{text-align:left}}
th,small{{color:#e6bf78}}h2{{margin-top:2em}}</style>
<small>TEAVAMC / PRIVATE REPORT / {opts.days} DAYS UTC</small>
<h1>Readership</h1><p>Deep reads require 30 active seconds and 50% depth. GitHub clicks count once per article load.</p>'''
for title,dimension in [('Daily activity','day'),('Articles','page'),('Acquisition','source,medium,campaign'),('Regions','country'),('Article attribution','page,source,medium,campaign')]:
    sql = f"""SELECT {dimension},sum(views) views,sum(visits) entries,sum(engaged) deep_reads,
      sum(github_clicks) github FROM traffic WHERE day >= date('now','-{opts.days-1} days')
      GROUP BY {dimension} ORDER BY {'day' if dimension=='day' else 'views'} DESC"""
    result=subprocess.check_output(['wrangler','d1','execute','teavamc-readers',
        '--local' if opts.local else '--remote','--command',sql,'--json'],cwd=folder,text=True)
    rows=json.loads(result)[0]['results']
    doc+=f'<h2>{title}</h2>'
    if not rows:
        doc+='<p>No activity recorded.</p>'
        continue
    doc+='<div><table><tr>'+''.join('<th>'+k.replace('_',' ').title()+'</th>' for k in rows[0])+'</tr>'
    for row in rows:
        if 'page' in row:
            row['page']=titles.get(row['page'],row['page'])
        doc+='<tr>'+''.join('<td>'+html.escape(str(v if v!='' else '—'))+'</td>' for v in row.values())+'</tr>'
    doc+='</table></div>'
with tempfile.NamedTemporaryFile(mode='w',suffix='.html',prefix='readership-',delete=False) as f:
    f.write(doc)
    print(f.name)
