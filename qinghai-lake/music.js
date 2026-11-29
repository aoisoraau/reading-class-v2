(() => {
  const button = document.getElementById('musicToggle');
  if (!button) return;

  const soundtrack = new Audio();
  soundtrack.preload = 'none';
  soundtrack.loop = true;
  soundtrack.volume = 0.24;
  soundtrack.src = 'qinghai-lake-score.mp3';

  function reflectPlayback() {
    const playing = !soundtrack.paused && !soundtrack.ended;
    const label = (playing ? '暫停配樂' : '播放配樂') + '《青海湖畔・微瀾》';
    button.setAttribute('aria-pressed', String(playing));
    button.setAttribute('aria-label', label);
    button.title = label;
  }

  button.addEventListener('click', async () => {
    if (!soundtrack.paused) {
      soundtrack.pause();
      return;
    }
    try {
      await soundtrack.play();
    } catch (error) {
      reflectPlayback();
      if (error.name !== 'AbortError') {
        const notice = document.getElementById('notice');
        if (notice) notice.textContent = '配樂暫時無法播放，請再試一次。';
      }
    }
  });
  for (const event of ['play', 'pause', 'ended', 'error']) {
    soundtrack.addEventListener(event, reflectPlayback);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) soundtrack.pause();
  });
  window.addEventListener('pagehide', () => soundtrack.pause());
  reflectPlayback();
  button.disabled = false;
})();
