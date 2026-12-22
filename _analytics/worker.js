// Only aggregate counters persist. No IPs, coordinates, full referrers or identifiers.
const origin = 'https://teavamc.github.io';
const headers = {'Access-Control-Allow-Origin':origin,'Cache-Control':'no-store'};
const respond = (v,status=200) => Response.json(v,{status,headers});
const validPath = p => typeof p==='string' && /^\/(?:(?:notes|contributions)\/(?:[a-z0-9_-]{1,110}\/)?)?$/.test(p);
const tag = v => typeof v==='string' && /^[a-z0-9_-]{1,64}$/.test(v) ? v : '';
const day = ms => new Date(ms).toISOString().slice(0,10);
async function collect(request, db) {
  if(request.headers.get('Origin')!==origin) return respond(null,403);
  if(request.headers.get('Content-Type')?.split(';')[0]!=='text/plain' ||
     Number(request.headers.get('Content-Length')||Infinity)>1024) return respond(null,400);
  let body;
  try { body = await request.json(); } catch { return respond(null,400); }
  if(!validPath(body?.page) || !['view','read','github'].includes(body.kind)) return respond(null,400);
  const {page,kind}=body;
  const code=request.cf?.country;
  const country=/^[A-Z]{2}$/.test(code) && code!=='XX' ? code : '';
  const view=kind==='view';
  const now=Date.now();
  const statements=[db.prepare(`INSERT INTO traffic VALUES(?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(day,page,country,source,medium,campaign) DO UPDATE SET
    views=views+excluded.views, visits=visits+excluded.visits,
    engaged=engaged+excluded.engaged, github_clicks=github_clicks+excluded.github_clicks`)
    .bind(day(now),page,country,tag(body.source)||'direct',tag(body.medium),tag(body.campaign),
      +view,+(view && body.entry===true),+(kind==='read'),+(kind==='github'))];
  if(view) statements.push(db.prepare(`INSERT INTO totals VALUES(?,1)
    ON CONFLICT(page) DO UPDATE SET views=views+1 RETURNING views`).bind(page));
  if(view && body.entry===true && country) {
    // Keep only eight 15-minute region groups. Multiple arrivals share a row.
    const slot=Math.floor(now/900000)*900000;
    statements.push(
      db.prepare('INSERT OR IGNORE INTO recent_regions(slot,country) VALUES (?,?)').bind(slot,country),
      db.prepare(`DELETE FROM recent_regions WHERE (slot,country) IN (
        SELECT slot,country FROM recent_regions ORDER BY slot DESC,country LIMIT -1 OFFSET ?
      )`).bind(8)
    );
  }
  const results=await db.batch(statements);
  return respond(view ? {views:results[1].results[0].views} : {});
}
async function summary(url,db,ctx) {
  const range=url.searchParams.get('days')||'30';
  if(!['7','30','all'].includes(range)) return respond(null,400);
  const key=new URL('/summary?days='+range,url).href;
  const cache=globalThis.caches?.default;
  const hit=await cache?.match(key);
  if(hit) return hit;
  const now=Date.now();
  const from=range==='all'?'':day(now-(Number(range)-1)*86400000);
  const {results}=await db.prepare(`SELECT country,sum(views) AS views,sum(visits) AS visits,
    max(CASE WHEN views>0 THEN day END) AS last_day FROM traffic WHERE day>=?
    GROUP BY country HAVING sum(views)>0 ORDER BY views DESC`).bind(from).all();
  const data={views:0,visits:0,countries:[]};
  for(const row of results) {
    data.views+=row.views;
    data.visits+=row.visits;
    if(row.country) data.countries.push({code:row.country,views:row.views,today:row.last_day===day(now)});
  }
  const groups=await db.prepare(`SELECT slot,country FROM recent_regions
    WHERE slot>=? ORDER BY slot DESC,country LIMIT 8`).bind(from ? Date.parse(from+'T00:00:00Z') : 0).all();
  const known=new Set(data.countries.map(c=>c.code));
  data.recent=groups.results.filter(row=>known.has(row.country))
    .map(row=>({code:row.country,slot:new Date(row.slot).toISOString()}));
  const res=Response.json(data,{headers:{...headers,'Cache-Control':'public, max-age=300'}});
  if(cache) ctx.waitUntil(cache.put(key,res.clone()));
  return res;
}
export default {
  async fetch(request,env,ctx) {
    const url=new URL(request.url);
    try {
      if(request.method==='POST' && url.pathname==='/collect') return await collect(request,env.DB);
      if(request.method==='GET' && url.pathname==='/summary') return await summary(url,env.DB,ctx);
      const page=url.searchParams.get('page');
      if(request.method==='GET' && url.pathname==='/views' && validPath(page)){
        const row=await env.DB.prepare('SELECT views FROM totals WHERE page=?').bind(page).first();
        return respond({views:row?.views||0});
      }
      return respond(null,404);
    } catch { return respond(null,503); }
  }
};
