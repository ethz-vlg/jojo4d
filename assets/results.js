{
  const teaser = document.querySelector('#teaser video');
  const selector = document.querySelector('.scene-selector');
  const player = document.querySelector('#scene-player');
  const caption = document.querySelector('#scene-caption');
  const selected = () => selector.querySelector('[aria-pressed="true"]');

  function play(video) {
    video.play().catch(() => { /* The browser can block autoplay. */ });
  }

  // Manage the teaser explicitly so coming back from another section or tab
  // restarts decoding at the saved time and respects a pause made in the player.
  if (teaser) {
    let teaserVisible = false;
    let userPaused = false;
    let visibilityPause = false;
    teaser.autoplay = false;

    function updateTeaser() {
      if (teaserVisible && !document.hidden) {
        if (!userPaused && teaser.paused) play(teaser);
      } else if (!teaser.paused) {
        visibilityPause = true;
        teaser.pause();
      }
    }

    teaser.addEventListener('pause', () => {
      const bounds = teaser.getBoundingClientRect();
      if (!visibilityPause && !document.hidden && bounds.bottom > 0 && bounds.top < innerHeight) {
        userPaused = true;
      }
      visibilityPause = false;
    });
    teaser.addEventListener('play', () => { userPaused = false; });
    const observer = new IntersectionObserver(([entry]) => {
      teaserVisible = entry.isIntersecting;
      updateTeaser();
    });
    observer.observe(teaser);
    document.addEventListener('visibilitychange', updateTeaser);
    window.addEventListener('pageshow', updateTeaser);
  }

  // Videos below the teaser download and play only near the viewport, so the teaser loads first.
  const near = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) play(target);
      else target.pause();
    }
  }, { rootMargin: '300px 0px' });
  for (const video of document.querySelectorAll('video[data-autoplay-near]')) near.observe(video);

  selector.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;

    if (button.getAttribute('aria-pressed') !== 'true') {
      selected().setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-pressed', 'true');
      caption.querySelector('strong').textContent = button.dataset.title;
      caption.querySelector('span').textContent = button.dataset.setup;
    }
    player.poster = button.dataset.poster;
    if (player.currentSrc !== new URL(button.dataset.src, document.baseURI).href) {
      player.src = button.dataset.src;
    }
    play(player);
  });
}
