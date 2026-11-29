// Keep playback controls below inline videos so pinching a phone screen never
// brings a control panel over the reconstruction. Desktop uses native controls.
{
  const touch = matchMedia('(hover: none), (pointer: coarse)');
  for (const video of document.querySelectorAll('video[controls]')) {
    const bar = document.createElement('div');
    bar.className = 'touch-playback';
    bar.setAttribute('role', 'group');
    const title = video.getAttribute('aria-label') || 'Selected scene';
    bar.setAttribute('aria-label', title + ' controls');
    function button(label, action) {
      const item = document.createElement('button');
      item.type = 'button';
      item.textContent = label;
      item.addEventListener('click', action);
      bar.append(item);
      return item;
    }
    const play = button('Play', () => {
      if (video.paused) video.play().catch(sync);
      else video.pause();
    });
    const seek = document.createElement('input');
    seek.type = 'range';
    seek.min = '0';
    seek.step = '0.1';
    seek.value = '0';
    seek.setAttribute('aria-label', 'Seek ' + title);
    seek.addEventListener('input', () => {
      if (Number.isFinite(video.duration)) video.currentTime = seek.valueAsNumber;
    });
    bar.append(seek);
    const time = document.createElement('span');
    bar.append(time);
    const sound = video.defaultMuted ? null : button('Mute', () => { video.muted = !video.muted; sync(); });

    function clock(seconds) {
      return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
    }
    function sync() {
      if (!touch.matches) return;
      play.textContent = video.paused ? 'Play' : 'Pause';
      seek.disabled = !Number.isFinite(video.duration) || video.duration <= 0;
      const position = clock(video.currentTime);
      if (!seek.disabled) seek.max = video.duration;
      seek.value = video.currentTime;
      time.textContent = position;
      seek.setAttribute('aria-valuetext', position + (seek.disabled ? '' : ' of ' + clock(video.duration)));
      if (sound) sound.textContent = video.muted ? 'Unmute' : 'Mute';
    }
    let hovered = false;
    let keyboardFocused = false;
    function updateControls() {
      video.controls = !touch.matches && (hovered || keyboardFocused || (!video.loop && video.paused));
    }
    video.addEventListener('pointerenter', event => {
      hovered = event.pointerType !== 'touch';
      updateControls();
    });
    video.addEventListener('pointerleave', () => { hovered = false; updateControls(); });
    video.addEventListener('focusin', () => {
      keyboardFocused = video.matches(':focus-visible');
      updateControls();
    });
    video.addEventListener('focusout', event => {
      if (video.contains(event.relatedTarget)) return;
      keyboardFocused = false;
      updateControls();
    });
    video.addEventListener('pointerdown', () => { keyboardFocused = false; updateControls(); });
    video.addEventListener('play', updateControls);
    video.addEventListener('pause', updateControls);
    function apply() {
      video.tabIndex = touch.matches ? -1 : 0;
      updateControls();
      video.classList.toggle('external-playback', touch.matches);
      bar.hidden = !touch.matches;
      sync();
    }
    video.after(bar);
    for (const event of ['timeupdate', 'play', 'pause', 'durationchange', 'emptied', 'volumechange']) {
      video.addEventListener(event, sync);
    }
    touch.addEventListener('change', apply);
    apply();
  }
}
