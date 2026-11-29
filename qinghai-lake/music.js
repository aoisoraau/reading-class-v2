(() => {
  const button = document.getElementById('musicToggle');
  if (!button) return;

  const soundtrack = new Audio('qinghai-lake-score.mp3');
  soundtrack.preload = 'auto';
  soundtrack.loop = true;
  soundtrack.volume = 0.24;
  let enabled = true;
  let request = 0;

  function showPreference() {
    const action = enabled ? '關閉配樂' : '開啟配樂';
    const label = action + '《青海湖畔・微瀾》';
    button.setAttribute('aria-pressed', String(enabled));
    button.setAttribute('aria-label', label);
    button.title = label;
  }

  function start() {
    if (!enabled || document.hidden || !soundtrack.paused) return;
    const current = ++request;
    soundtrack.play().catch(error => {
      if (current !== request || !enabled || document.hidden) return;
      if (error.name === 'NotAllowedError' || error.name === 'AbortError') return;
      enabled = false;
      showPreference();
      const notice = document.getElementById('notice');
      if (notice) notice.textContent = '配樂暫時無法播放，請再試一次。';
    });
  }

  function suspend() {
    ++request;
    soundtrack.pause();
  }

  button.addEventListener('click', () => {
    enabled = !enabled;
    showPreference();
    if (enabled) start();
    else suspend();
  });
  function unlock(event) {
    if (event.isTrusted && !button.contains(event.target)) start();
  }
  for (const type of ['pointerup', 'touchend', 'keydown', 'click']) {
    document.addEventListener(type, unlock, {capture: true, passive: true});
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend();
    else start();
  });
  window.addEventListener('pagehide', suspend);
  window.addEventListener('pageshow', start);
  showPreference();
  button.disabled = false;
  start();
})();
