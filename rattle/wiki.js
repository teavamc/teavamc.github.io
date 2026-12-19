const english = document.documentElement.lang === 'en';
function updateLanguageLinks() {
  for (const link of document.querySelectorAll('a[hreflang]')) {
    link.hash = location.hash;
  }
}
updateLanguageLinks();
window.addEventListener('hashchange', updateLanguageLinks);
// Keep links from the original single-page tutorial working.
if (location.hash && document.querySelector('#article').dataset.id === 'Home') {
  const target = [...document.querySelectorAll('#index a')].find(a => a.hash === location.hash);
  if (target) location.replace(target.href);
}
if (document.getElementById('next')) setupReplay();

function setupReplay() {
  const events = [['start',7], ['finish',7], ['start',8], ['cancel',7]];
  const get = id => document.getElementById(id);
  let step, blind, checked;
  function show() {
    const label = id => id === null ? (english ? 'Idle' : '空闲') : english ? 'Turn ' + id + ' running' : '第 ' + id + ' 轮运行中';
    const [kind, id] = events[step - 1] || [];
    get('event').textContent = step + ' / 4　' + (step ? kind + '(' + id + ')' : (english ? 'Ready' : '等待开始'));
    get('blind').textContent = label(blind);
    get('checked').textContent = label(checked);
    get('next').disabled = step === events.length;
    get('hint').textContent = step === 4 ? (english ? 'The target was 7. Only the ID check kept turn 8 running.' : '取消的目标是 7。只有核对轮次的实现保住了第 8 轮。')
      : step === 3 ? (english ? 'Turn 8 has started. Who is the next message for?' : '第 8 轮已经启动。下一条消息的目标是谁？') : (english ? 'Pause after step three and predict the outcome.' : '第三步后，先猜一猜两种实现的下一步。');
  }
  function reset() {
    step = 0;
    blind = checked = null;
    show();
  }
  get('next').onclick = () => {
    const [kind, id] = events[step++];
    if (kind === 'start') {
      blind = checked = id;
    } else {
      if (kind === 'cancel' || blind === id) blind = null;
      if (checked === id) checked = null;
    }
    show();
  };
  get('reset').onclick = reset;
  reset();
}
