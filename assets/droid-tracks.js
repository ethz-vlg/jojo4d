// The atlas stores all three views side by side. Track coordinates use the BA resolution.
{
  const figure = document.querySelector('#droid-tracks');
  const video = figure.querySelector('video');
  const canvases = [...figure.querySelectorAll('canvas')];
  const contexts = canvases.map(canvas => canvas.getContext('2d'));
  const slider = figure.querySelector('input[type="range"]');
  const output = figure.querySelector('output');
  const play = figure.querySelector('.track-play');
  const help = figure.querySelector('.track-help');
  const status = figure.querySelector('.track-status');
  const modes = [...figure.querySelectorAll('[data-mode]')];
  const layers = ['rejected', 'kept'].map(key => figure.querySelector('[data-layer="' + key + '"]'));
  const counts = layers.map(button => button.querySelector('span'));
  const explanations = {
    temporal: '',
    spatial: 'These observations match the same instant across cameras. Kept observations entered the second pass. Toggle either color to inspect the other.',
  };
  const width = 512, height = 288, fps = 15;
  const last = Number(slider.max);
  const groups = (last + 1) * contexts.length * 2;
  const cache = new Map();
  let mode = 'temporal';
  let observations;
  let displayed = Number(slider.value);
  let ready = false;

  function getObservations(key) {
    if (!cache.has(key)) {
      const request = fetch('assets/failures/droid-' + key + '.bin').then(async response => {
        if (!response.ok) throw new Error('Track data unavailable');
        const bytes = await response.arrayBuffer();
        const offsets = new Uint32Array(bytes, 0, groups + 1);
        const coordinates = new Uint8Array(bytes, offsets.byteLength);
        if (coordinates.length !== offsets[groups] * 3) throw new Error('Incomplete track data');
        return { offsets, coordinates };
      });
      cache.set(key, request);
      request.catch(() => cache.delete(key));
    }
    return cache.get(key);
  }

  async function changeMode(key) {
    mode = key;
    observations = null;
    counts.forEach(span => { span.textContent = ''; });
    modes.forEach(button => button.setAttribute('aria-pressed', button.dataset.mode === mode));
    help.textContent = explanations[key];
    help.hidden = !help.textContent;
    status.textContent = 'Loading observations…';
    draw();
    try {
      const data = await getObservations(key);
      if (mode !== key) return;
      observations = data;
      status.textContent = '';
      draw();
    } catch {
      if (mode === key) status.textContent = 'Observations could not load. Select the track type to retry.';
    }
  }

  function marks(ctx, start, end, kept) {
    if (start === end) return;
    const pixels = observations.coordinates;
    ctx.beginPath();
    for (let i = 3 * start; i < 3 * end; i += 3) {
      const packed = pixels[i] | (pixels[i + 1] << 8) | (pixels[i + 2] << 16);
      const x = (packed & 2047) / 4 + .5, y = (packed >> 11) / 4 + .5;
      if (kept) {
        ctx.moveTo(x + 1.25, y);
        ctx.arc(x, y, 1.25, 0, 2 * Math.PI);
      } else {
        ctx.moveTo(x - 1.2, y - 1.2);
        ctx.lineTo(x + 1.2, y + 1.2);
        ctx.moveTo(x - 1.2, y + 1.2);
        ctx.lineTo(x + 1.2, y - 1.2);
      }
    }
    if (kept) {
      ctx.fillStyle = '#42fa8c';
      ctx.fill();
      ctx.strokeStyle = '#073c29';
      ctx.lineWidth = .45;
    } else {
      ctx.strokeStyle = '#ff6555';
      ctx.lineWidth = 1.05;
    }
    ctx.stroke();
  }

  function draw() {
    if (!ready || video.readyState < 2) return;
    const totals = [0, 0];
    const viewWidth = video.videoWidth / contexts.length;
    contexts.forEach((ctx, cam) => {
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      ctx.drawImage(video, cam * viewWidth, 0, viewWidth, video.videoHeight, 0, 0, width, height);
      if (observations) {
        layers.forEach((button, kept) => {
          const group = (displayed * contexts.length + cam) * 2 + kept;
          const start = observations.offsets[group], end = observations.offsets[group + 1];
          totals[kept] += end - start;
          if (button.getAttribute('aria-pressed') === 'true') marks(ctx, start, end, kept);
        });
      }
      canvases[cam].hidden = false;
    });
    if (observations) counts.forEach((span, kept) => { span.textContent = totals[kept].toLocaleString('en'); });
  }

  function showFrame(time) {
    if (video.seeking || !ready) return;
    displayed = Math.max(0, Math.min(last, Math.floor(time * fps + .001)));
    slider.value = displayed;
    output.textContent = 'Frame ' + displayed + ' / ' + last;
    draw();
  }
  function onFrame(_, metadata) {
    showFrame(metadata.mediaTime);
    video.requestVideoFrameCallback(onFrame);
  }
  function start() {
    video.addEventListener('loadedmetadata', () => { video.currentTime = (displayed + .1) / fps; }, { once: true });
    video.addEventListener('seeked', () => {
      ready = true;
      showFrame(video.currentTime);
      figure.querySelector('.track-toolbar').hidden = false;
      figure.querySelector('.track-timeline').hidden = false;
    });
    video.addEventListener('error', () => { status.textContent = 'The recording could not load.'; });
    if ('requestVideoFrameCallback' in video) video.requestVideoFrameCallback(onFrame);
    else video.addEventListener('timeupdate', () => showFrame(video.currentTime));
    video.src = 'assets/failures/droid-views.mp4';
    video.load();
    changeMode(mode);
  }
  modes.forEach(button => button.addEventListener('click', () => changeMode(button.dataset.mode)));
  layers.forEach(button => button.addEventListener('click', () => {
    button.setAttribute('aria-pressed', button.getAttribute('aria-pressed') !== 'true');
    draw();
  }));
  slider.addEventListener('input', () => {
    video.pause();
    video.currentTime = (Number(slider.value) + .1) / fps;
  });
  play.addEventListener('click', () => {
    if (video.paused) video.play().catch(() => { status.textContent = 'Playback could not start.'; });
    else video.pause();
  });
  video.addEventListener('play', () => { play.textContent = 'Pause'; });
  video.addEventListener('pause', () => { play.textContent = 'Play'; });
  const disclosure = figure.closest('details');
  let started = false;
  disclosure.addEventListener('toggle', () => {
    if (!disclosure.open) {
      video.pause();
    } else if (!started) {
      started = true;
      start();
    }
  });
  function openLinkedCase() {
    const target = document.getElementById(location.hash.slice(1));
    const linked = target?.closest('details.failure-case');
    if (linked) linked.open = true;
  }
  window.addEventListener('hashchange', openLinkedCase);
  openLinkedCase();
  if (disclosure.open && !started) {
    started = true;
    start();
  }
}
