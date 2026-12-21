(() => {
  'use strict';
  if (window.languageRedirect) return;
  const wiki = new URL('https://github.com/teavamc/engineering-notes/wiki');
  const root = document.body.dataset.wikiRoot || 'Home';
  const sectionTitle = document.body.dataset.wikiTitle || 'Open Source Contributions';
  const indexLabel = document.body.dataset.wikiIndexLabel || 'All contributions';
  const raw = 'https://raw.githubusercontent.com/wiki/teavamc/engineering-notes/';
  const slugPattern = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,100}$/;
  const engine = typeof window.markdownit === 'function' ? window.markdownit({html:false}) : null;
  const index = document.querySelector('#index');
  const article = document.querySelector('#article');
  const context = document.querySelector('#context');
  const status = document.querySelector('#status');
  const menu = document.querySelector('#menu');
  const mobile = matchMedia('(max-width: 44rem)');
  const routes = new Map();
  const section = root === 'Home' ? '/contributions/' : '/notes/';
  const snapshot = article.dataset.snapshot;
  const staticLinks = new Map([...index.querySelectorAll('a[data-page]')].map(a => [a.dataset.page, a.pathname]));
  const selected = new URL(location.href).searchParams.get('page');
  if (selected && staticLinks.has(selected)) {
    const dest = new URL(location.href);
    dest.pathname = staticLinks.get(selected);
    dest.searchParams.delete('page');
    location.replace(dest);
    return;
  }
  const byId = id => new URL(id === 'Home' && root === 'Home' ? wiki.href : wiki.href + '/' + (id === 'Home' ? root : id));
  function wikiId(href) {
    let url;
    try { url = new URL(href, wiki.href + '/'); } catch { return null; }
    if (url.origin !== wiki.origin) return null;
    if (url.pathname === wiki.pathname || url.pathname === wiki.pathname + '/') return root === 'Home' ? 'Home' : null;
    if (!url.pathname.startsWith(wiki.pathname + '/')) return null;
    const id = url.pathname.slice(wiki.pathname.length + 1);
    if (id === root) return 'Home';
    return slugPattern.test(id) ? id : null;
  }
  function routeHref(id, hash = '') {
    const url = new URL(staticLinks.get(id) || section, location.origin);
    if (!staticLinks.has(id) && id !== 'Home') url.searchParams.set('page', id);
    url.hash = hash;
    return url.pathname + url.search + url.hash;
  }
  async function markdown(id) {
    if (id !== 'Home' && !slugPattern.test(id)) throw new Error('Invalid page');
    const response = await fetch(raw + (id === 'Home' ? root : id) + '.md', {
      cache: 'no-cache', credentials: 'omit', signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) throw new Error('Wiki request failed');
    return response.text();
  }
  // The native Wiki still contains links written before the repository rename.
  function canonicalLink(value) {
    let link;
    try { link = new URL(value); } catch { return value; }
    const old = link.origin === wiki.origin ? '/teavamc/bugfix-reports' :
      link.origin === 'https://raw.githubusercontent.com' ?
      (link.pathname.startsWith('/wiki/') ? '/wiki/teavamc/bugfix-reports' : '/teavamc/bugfix-reports') : '';
    if (old && (link.pathname === old || link.pathname.startsWith(old + '/'))) {
      link.pathname = old.slice(0, -'bugfix-reports'.length) + 'engineering-notes' + link.pathname.slice(old.length);
      return link.href;
    }
    return value;
  }
  function parsed(text) {
    if (!engine) throw new Error('Markdown renderer unavailable');
    const fragment = document.createElement('template');
    fragment.innerHTML = engine.render(text);
    for (const node of fragment.content.querySelectorAll('a[href], img[src]')) {
      const attr = node.tagName === 'A' ? 'href' : 'src';
      const value = node.getAttribute(attr);
      const moved = canonicalLink(value);
      if (moved !== value) node.setAttribute(attr, moved);
    }
    return fragment.content;
  }
  function navLink(id, label, number = '') {
    const a = document.createElement('a');
    a.href = routeHref(id);
    a.dataset.page = id;
    a.title = label;
    if (number) {
      a.dataset.numbered = '';
      const num = document.createElement('span');
      num.className = 'pr-number';
      num.textContent = number;
      num.setAttribute('aria-hidden', 'true');
      const text = document.createElement('span');
      text.textContent = label;
      a.append(num, text);
    } else {
      a.textContent = label;
    }
    return a;
  }
  function buildIndex(home) {
    const out = document.createDocumentFragment();
    routes.set('Home', {label:'Index', group:'Index'});
    out.append(navLink('Home', indexLabel));
    for (const heading of home.querySelectorAll('h2')) {
      const project = heading.querySelector('a[href]');
      const id = project && wikiId(project.getAttribute('href'));
      if (!id || id === 'Home' || routes.has(id)) continue;
      const label = project.textContent.trim();
      routes.set(id, {label, group:label});
      const group = document.createElement('section');
      group.className = 'group';
      group.append(navLink(id, label));
      const list = document.createElement('ul');
      for (let sibling = heading.nextElementSibling; sibling && !/^H[12]$/.test(sibling.tagName); sibling = sibling.nextElementSibling) {
        if (sibling.tagName !== 'UL' && sibling.tagName !== 'OL') continue;
        for (const link of sibling.querySelectorAll('li a[href]')) {
          const reportId = wikiId(link.getAttribute('href'));
          if (!reportId || routes.has(reportId)) continue;
          const title = link.textContent.trim();
          const numbered = title.match(/^#(\d+)\s*[—–-]\s*(.+)$/);
          const li = document.createElement('li');
          const number = numbered ? numbered[1] : '';
          const display = numbered ? numbered[2] : title;
          routes.set(reportId, {label:display, group:label, number});
          li.append(navLink(reportId, display, number));
          list.append(li);
        }
      }
      if (list.children.length) group.append(list);
      out.append(group);
    }
    if (root === 'Home' && routes.size < 2) throw new Error('Wiki index not found');
    // The site can publish notes ahead of the Wiki. Keep its rendered
    // navigation and index pages together until the Wiki lists them all.
    if (snapshot && !selected && root === 'Research-Notes' &&
        [...staticLinks.keys()].some(key => !routes.has(key))) return false;
    index.replaceChildren(out);
    return true;
  }
  // Wiki titles often contain bare method names. Keep the text and anchor intact.
  function formatCalls(heading) {
    const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.parentElement.closest('code') && node.data.includes('()')) nodes.push(node);
    }
    for (const node of nodes) {
      const parts = node.data.split(/(\b[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*\(\))/g);
      if (parts.length === 1) continue;
      node.replaceWith(...parts.map((part, index) => {
        if (index % 2 === 0) return part;
        const code = document.createElement('code');
        code.textContent = part;
        return code;
      }));
    }
  }

  function decorate(fragment, id) {
    const ids = new Map();
    for (const heading of fragment.querySelectorAll('h1,h2,h3,h4,h5,h6')) {
      const base = heading.textContent.toLowerCase().trim().replace(/[^\p{L}\p{N}\-_ ]/gu,'').replaceAll(' ','-') || 'section';
      const n = ids.get(base) || 0;
      heading.id = n ? base + '-' + n : base;
      ids.set(base, n + 1);
      formatCalls(heading);
    }
    for (const link of fragment.querySelectorAll('a[href]')) {
      const href = link.getAttribute('href');
      if (href.startsWith('#')) continue;
      const target = wikiId(href);
      if (target && routes.has(target)) {
        const hash = new URL(href, wiki.href + '/').hash;
        link.href = routeHref(target, hash);
        link.dataset.page = target;
      } else if (!/^[a-z][a-z0-9+.-]*:/i.test(href)) {
        link.href = new URL(href, wiki.href + '/').href;
      }
    }
    for (const image of fragment.querySelectorAll('img')) {
      // Both prerendered pages and live Wiki updates use the site's copy.
      const source = 'https://raw.githubusercontent.com/teavamc/engineering-notes/main/docs/figures/';
      const url = image.getAttribute('src') || '';
      const name = url.slice(source.length);
      if (url.startsWith(source) && /^[a-zA-Z0-9_-]+[.]svg$/.test(name)) {
        image.dataset.original = url;
        image.src = '/figures/' + name;
      }
      image.loading = 'lazy';
      image.referrerPolicy = 'no-referrer';
    }
    for (const table of fragment.querySelectorAll('table')) {
      const frame = document.createElement('div');
      frame.className = 'table-wrap';
      frame.tabIndex = 0;
      frame.setAttribute('role','region');
      frame.setAttribute('aria-label','Table');
      table.replaceWith(frame);
      frame.append(table);
    }
  }
  function showFallback(id) {
    const h = document.createElement('h1');
    h.textContent = routes.get(id)?.label || sectionTitle;
    const p = document.createElement('p');
    p.textContent = 'The reader could not load this page. ';
    const a = document.createElement('a');
    a.href = byId(slugPattern.test(id) ? id : 'Home');
    a.textContent = 'Read on GitHub ↗';
    p.append(a);
    article.replaceChildren(h,p);
    article.setAttribute('aria-busy','false');
    status.textContent = 'Page unavailable in this reader.';
  }
  let homeMarkdown;
  async function show(id) {
    for (const a of index.querySelectorAll('[data-page]')) {
      if (a.dataset.page === id) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    }
    if (!snapshot || selected) article.setAttribute('aria-busy','true');
    const entry = routes.get(id);
    context.textContent = ['Wiki',entry?.group || 'Page',entry?.number && 'PR ' + entry.number].filter(Boolean).join(' / ');
    status.textContent = 'Loading page.';
    try {
      if (!entry) throw new Error('Page not in index');
      const source = id === 'Home' ? homeMarkdown : await markdown(id);
      // Keep the prerendered DOM (and the reader's scroll position) when current.
      if (snapshot && !selected && crypto.subtle) {
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source));
        if (snapshot === Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('')) {
          status.textContent = '';
          return;
        }
      }
      const fragment = parsed(source);
      decorate(fragment,id);
      const info = article.querySelector('.reading-info');
      if (info && article.dataset.id === id) fragment.querySelector('h1')?.after(info);
      article.dataset.id = id;
      article.replaceChildren(fragment);
      article.setAttribute('aria-busy','false');
      const heading = article.querySelector('h1');
      document.title = (heading?.textContent || entry.label) + ' · TEAVAMC';
      status.textContent = heading?.textContent || entry.label;

      let anchor;
      try { anchor = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch {}
      if (anchor && article.contains(anchor)) anchor.scrollIntoView();

    } catch {
      if (!snapshot || selected) showFallback(id);
      else status.textContent = '';
    }
  }
  // Native navigation updates head metadata, history and fragment links together.
  menu.open = !mobile.matches;
  mobile.addEventListener('change', () => { menu.open = !mobile.matches; });
  // Locally authored guides already contain their complete article and index.
  if (root === 'Rattle' || document.documentElement.lang.startsWith('zh')) {
    index.addEventListener('click', event => {
      if (mobile.matches && event.target.closest('a')) menu.open = false;
    });
    return;
  }
  (async () => {
    try {
      if (!engine) throw new Error('Markdown renderer unavailable');
      homeMarkdown = await markdown('Home');
      if (!buildIndex(parsed(homeMarkdown))) return;
      await show(selected || article.dataset.id || 'Home');
    } catch {
      if (!snapshot || selected) showFallback(selected || 'Home');
    }
  })();

  // Show the verified wiki commit time first. GitHub's public activity feed
  // may lag; it can only advance, never clear or roll back the visible date.
  (async function refreshWikiTime() {
    const time = document.querySelector('#wiki-updated');
    if (!time) return;
    try {
      const response = await fetch('https://api.github.com/repos/teavamc/engineering-notes/events?per_page=30', {
        credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(4500)
      });
      if (!response.ok) return;
      const events = await response.json();
      if (!Array.isArray(events)) return;
      const shown = Date.parse(time.dateTime);
      const newest = events.reduce((latest,event) => {
        const pages = event?.payload?.pages;
        if (event?.type !== 'GollumEvent' || !Array.isArray(pages) || !pages.length ||
            pages.some(page => page.sha === time.dataset.revision)) return latest;
        const stamp = Date.parse(event.created_at);
        return Number.isFinite(stamp) && stamp <= Date.now() && stamp > latest ? stamp : latest;
      }, shown);
      if (newest <= shown) return;
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Shanghai', month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
      }).formatToParts(newest);
      const part = name => parts.find(p => p.type === name).value;
      time.textContent = part('month') + ' ' + part('day') + ', ' + part('hour') + ':' + part('minute');
      time.dateTime = new Date(newest).toISOString();
    } catch {
      // Keep the verified snapshot if the unauthenticated API is unavailable.
    }
  })();
})();
