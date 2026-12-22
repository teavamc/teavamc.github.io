import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from './worker.js';
const origin='https://teavamc.github.io';
const sql=new DatabaseSync(':memory:');
sql.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
const DB={
  prepare(s){
    return {bind(...args) {
      const st=sql.prepare(s);
      return {all:()=>({results:st.all(...args)}),first:()=>st.get(...args)};
    }};
  },
  batch: statements=>statements.map(s=>s.all())
};
async function call(path,body,from=origin) {
  const request=new Request('https://local.test'+path,body?{
    method:'POST',headers:{Origin:from,'Content-Length':String(JSON.stringify(body).length)},
    body:JSON.stringify(body)}:{});
  request.cf={country:'DE'};
  return worker.fetch(request,{DB},{});
}
const now=Date.now();
const slot=new Date(Math.floor(now/900000)*900000).toISOString();
Date.now=()=>now;
const page='/notes/opensandbox-snapshot-recovery/';
const event={kind:'view',page,entry:true,source:'x',medium:'social',campaign:'retry'};
assert.equal((await call('/collect',event,'https://other.example')).status,403);
assert.equal((await call('/collect',{...event,page:'/bad?extra'})).status,400);
assert.equal((await call('/summary?days=500')).status,400);
for(const kind of ['view','read','github']) assert.equal((await call('/collect',{...event,kind})).status,200);
const summary=await (await call('/summary')).json();
assert.deepEqual(summary,{views:1,visits:1,countries:[{code:'DE',views:1,today:true}],recent:[{code:'DE',slot}]});
assert.equal((await (await call('/views?page='+page)).json()).views,1);
assert.deepEqual({...sql.prepare('SELECT * FROM article_channels').get()},
  {page,source:'x',medium:'social',campaign:'retry',views:1,entrances:1,engaged:1,github_clicks:1});
sql.exec("UPDATE traffic SET day=date('now','-10 days')");
assert.equal((await (await call('/summary?days=7')).json()).views,0);
assert.equal((await (await call('/summary?days=all')).json()).views,1);
console.log('Counts, attribution, reporting periods and request validation passed');

assert.deepEqual((await (await call('/summary?days=7')).json()).recent,[]);
Date.now=()=>now+900000;
for (const kind of ['read','github','view']) {
  await call('/collect',{...event,kind,entry:kind!=='view'});
}
assert.equal(sql.prepare('SELECT count(*) n FROM recent_regions').get().n,1);
for(let i=1;i<=12;i++){
  Date.now=()=>now+i*900000;
  for(let j=0;j<2;j++) await call('/collect',event);
}
const recent=(await (await call('/summary?days=all')).json()).recent;
assert.equal(recent.length,8);
assert.equal(sql.prepare('SELECT count(*) n FROM recent_regions').get().n,8);
assert.deepEqual(recent,Array.from({length:8},(_,i)=>({
  code:'DE',slot:new Date(Date.parse(slot)+(12-i)*900000).toISOString()
})));
console.log('Verified bounded 15-minute groups, deduplication and date range filtering');
