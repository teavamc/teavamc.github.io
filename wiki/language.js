(() => {
  const key = 'teavamc.lang';
  const current = new URL(location.href);
  const explicit = current.searchParams.get('lang');
  let pref;
  try { pref = localStorage.getItem(key); } catch {}
  const en = document.querySelector('link[hreflang="en"]');
  const zh = document.querySelector('link[hreflang="zh-CN"],link[hreflang="zh"]');
  if (!en || !zh) return;
  const isZh = document.documentElement.lang.startsWith('zh');
  const rattle = current.pathname.startsWith('/rattle/');
  if (explicit === 'zh' || explicit === 'en') {
    pref = explicit;
    try { localStorage.setItem(key,pref); } catch {}
    current.searchParams.delete('lang');
    history.replaceState(history.state,'',current);
  }
  if ((explicit === 'en' && isZh) || (!isZh && (explicit === 'zh' || (!rattle && pref !== 'en')))) {
    const target = new URL(isZh ? en.href : zh.href);
    current.pathname = target.pathname;
    window.languageRedirect = true;
    location.replace(current);
    return;
  }
  addEventListener('DOMContentLoaded', () => {
    const link = document.querySelector('.tools .language');
    if (!link) return;
    function destination() {
      const target = new URL(location.href);
      target.pathname = new URL(isZh ? en.href : zh.href).pathname;
      target.searchParams.set('lang',isZh ? 'en' : 'zh');
      if (!rattle && !target.hash && scrollY > 100) {
        const headings = [...document.querySelectorAll('article :is(h2,h3)[id]')];
        const visible = headings.filter(h => h.getBoundingClientRect().top <= 130).pop();
        if (visible) target.hash = visible.id;
      }
      link.href = target;
    }
    destination();
    link.addEventListener('click',destination);
    link.addEventListener('focus',destination);
    link.addEventListener('pointerdown',destination);
    if (!isZh) {
      for (const a of document.querySelectorAll('.top-nav a[href="/rattle/"]')) a.href='/rattle/en/';
    }
  });
})();
