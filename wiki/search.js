(() => {
  const zh = document.documentElement.lang.startsWith('zh');
  const dialog = document.querySelector('#search');
  const trigger = document.querySelector('#open-search');
  const input = dialog.querySelector('input');
  const scopes = dialog.querySelectorAll('[data-scope]');
  const status = dialog.querySelector('#search-status');
  const matches = dialog.querySelector('#matches');
  let scope = document.querySelector('.top-nav [aria-current]')?.pathname.replace(/^\/zh\//, '/').split('/')[1] || 'all';
  let articles;
  let loading;

  function highlight(node, text, terms) {
    if (!terms.length) {
      node.textContent = text;
      return;
    }
    const escaped = terms.map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const pattern = new RegExp(escaped.join('|'), 'gi');
    let start = 0;
    for (const match of text.matchAll(pattern)) {
      const mark = document.createElement('mark');
      mark.textContent = match[0];
      node.append(text.slice(start, match.index), mark);
      start = match.index + match[0].length;
    }
    node.append(text.slice(start));
  }

  function render() {
    for (const button of scopes) button.setAttribute('aria-pressed', button.dataset.scope === scope);
    if (!articles) return;
    const terms = [...new Set(input.value.toLowerCase().split(/\s+/).filter(Boolean))];
    const results = [];
    for (const article of articles) {
      if (scope !== 'all' && scope !== article.section) continue;
      const title = article.title.toLowerCase();
      const project = article.project.toLowerCase();
      const body = article.text.toLowerCase();
      let score = 0;
      let offset = -1;
      for (const term of terms) {
        if (title.includes(term)) score += 4;
        else if (project.includes(term)) score += 3;
        else if (body.includes(term)) {
          if (offset === -1) offset = body.indexOf(term);
          score++;
        } else {
          score = -1;
          break;
        }
      }
      if (score >= 0) results.push({article, score, offset});
    }
    results.sort((a,b) => b.score - a.score);
    matches.replaceChildren();
    for (const {article, offset} of results) {
      const link = document.createElement('a');
      link.href = article.url;
      const meta = document.createElement('small');
      highlight(meta, article.project, terms);
      const title = document.createElement('strong');
      highlight(title, article.title, terms);
      link.append(meta, title);
      if (offset !== -1) {
        const snippet = document.createElement('span');
        const start = Math.max(0, offset - 48);
        const end = offset + 104;
        highlight(snippet, (start ? '…' : '') + article.text.slice(start, end) +
          (end < article.text.length ? '…' : ''), terms);
        link.append(snippet);
      }
      matches.append(link);
    }
    matches.scrollTop = 0;
    const count = results.length;
    status.textContent = zh ? (count ? count + ' 条结果' : '未找到匹配文章，试试其他关键词或范围。') : count ? count + (count === 1 ? ' result' : ' results') : 'No matches. Try another term or scope.';
  }

  async function openSearch() {
    dialog.showModal();
    input.select();
    render();
    if (articles || loading) return;
    loading = true;
    status.textContent = zh ? '正在载入文章…' : 'Loading articles…';
    try {
      const response = await fetch(zh ? '/zh/search.json' : '/search.json', {cache:'no-cache'});
      if (!response.ok) throw new Error();
      articles = await response.json();
      render();
    } catch {
      status.textContent = zh ? '搜索暂不可用，请重新打开搜索重试。' : 'Search is unavailable. Reopen to try again.';
    } finally {
      loading = false;
    }
  }

  trigger.hidden = false;
  if (/Mac|iPhone|iPad/.test(navigator.platform)) trigger.querySelector('kbd').textContent = '⌘ K';
  trigger.addEventListener('click', openSearch);
  dialog.querySelector('.search-bar button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  for (const button of scopes) button.addEventListener('click', () => {
    scope = button.dataset.scope;
    render();
    input.focus();
  });
  input.addEventListener('input', render);
  document.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Escape' && dialog.open) {
      event.preventDefault();
      dialog.close();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (dialog.open) input.select();
      else openSearch();
    } else if (dialog.open && (event.target === input || matches.contains(event.target))) {
      if (event.key === 'Enter' && event.target === input) matches.firstElementChild?.click();
      if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
        event.preventDefault();
        if (event.target === input) {
          (event.key === 'ArrowDown' ? matches.firstElementChild : matches.lastElementChild)?.focus();
        } else {
          const next = event.key === 'ArrowDown' ? event.target.nextElementSibling : event.target.previousElementSibling;
          (next || input).focus();
        }
      }
    }
  });
})();
