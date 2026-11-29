// Coordinates follow the published method_fig.py layout, scaled to 1200 units wide.
{
  const diagram = document.querySelector('.method-diagram');
  const art = diagram.querySelector('img');
  const width = 1200;
  const height = 400.5;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const stages = [
    {
      id: 'input', title: 'Synchronized videos', box: [0, 16, 143, 384],
      description: 'Jojo4D takes synchronized videos of the same scene as input. The cameras can be fixed or moving, and their calibration can be unknown.',
      video: 'multiview',
    },
    {
      id: 'predictions', title: 'Depth and camera estimates', box: [187.7, 18.3, 223.4, 187.6],
      description: 'For each video, ARROW predicts depth, camera intrinsics, and the camera’s path in a feed-forward pass.',
      video: 'depth',
    },
    {
      id: 'alignment', title: 'Align the cameras', box: [435.5, 18.3, 165.8, 187.6],
      description: 'ARROW also predicts relative camera poses and depths from views captured at the same instant. These estimates help align all camera paths in one coordinate system.',
      preview: 'cameras',
    },
    {
      id: 'graph', title: 'Correspondence graph', box: [187.7, 232.1, 186.8, 150.7],
      description: 'We build a dense correspondence graph by matching pixels across cameras at each instant and between selected frames of each video.',
      preview: 'text',
      animate: false,
    },
    {
      id: 'tracks', title: 'Select tracks', box: [398.9, 232.1, 471.2, 150.7],
      description: 'At each instant, matches across cameras form tracks. Within each moving camera’s video, we also chain matches across frames. Tracks that follow stationary points help constrain camera motion.',
      preview: 'text',
    },
    {
      id: 'adjustment', title: 'Bundle adjustment', box: [625.7, 18.3, 244.4, 187.6],
      description: 'Bundle adjustment refines camera poses, intrinsics, and 3D points together. After the first pass, we remove observations with large reprojection errors and refine again.',
      preview: 'text',
      animate: false,
    },
    {
      id: 'sparse', title: 'Sparse reconstruction', box: [906.8, 18.3, 136.1, 155],
      description: 'Each retained track yields one 3D point. Together, these points form a sparse reconstruction in the same coordinate system as the refined cameras.',
      video: 'sparse',
    },
    {
      id: 'anchors', title: 'Triangulate anchors', box: [906.8, 201, 136.1, 181.8],
      description: 'With the refined cameras fixed, we triangulate 3D anchors from dense matches that agree on depth.',
      video: 'anchors',
    },
    {
      id: 'output', title: '4D point cloud', box: [1067.3, 18.3, 132.7, 364.5],
      description: 'To complete each frame’s point cloud, we align the feed-forward predictions to the anchors, correct their depths locally, and use them to fill gaps.',
      video: 'cloud',
    },
  ];

  const connections = [
    ['input', 'predictions', 'M153 112H184'],
    ['input', 'graph', 'M153 307.5H184'],
    ['predictions', 'alignment', 'M414.5 112H432'],
    ['predictions', 'output', 'M339.5 18.3V3.5H1133.7V14.8'],
    ['alignment', 'adjustment', 'M604.8 112H622.3'],
    ['graph', 'tracks', 'M378 307.5H395.4'],
    ['graph', 'anchors', 'M353.5 382.8V394.2H882.3V270.7H903.3'],
    ['tracks', 'adjustment', 'M747.9 228.7V209.5'],
    ['adjustment', 'sparse', 'M873.6 73.3H903.3'],
    ['sparse', 'anchors', 'M974.8 174.2V200.4'],
    ['anchors', 'output', 'M1046.4 270.7H1063.9'],
  ];

  function svg(tag, attributes = {}) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  }

  const overlay = svg('svg', { class: 'method-signals', viewBox: '0 0 1200 400.5', 'aria-hidden': 'true' });
  // Keep the space between panels (including the original arrows) on the back
  // layer. Each stage paints its own slice of the same decoded artwork.
  const backdrop = svg('clipPath', { id: 'method-connectors-clip', clipPathUnits: 'objectBoundingBox' });
  const holes = stages.map(({ box: [x, y, w, h] }) => {
    // Overlap at the seams so fractional CSS pixels stay opaque at any zoom.
    return `M${(x + 8) / width} ${(y + 8) / height}h${(w - 16) / width}v${(h - 16) / height}h-${(w - 16) / width}Z`;
  });
  backdrop.append(svg('path', { d: 'M0 0H1V1H0Z ' + holes.join(' '), 'clip-rule': 'evenodd' }));
  const defs = svg('defs');
  defs.append(backdrop);
  const wires = svg('g');
  overlay.append(defs, wires);
  diagram.append(overlay);

  const note = document.createElement('aside');
  note.className = 'method-inspector';
  note.hidden = true;
  note.setAttribute('aria-hidden', 'true'); // The same explanation is available on the stage button.
  const preview = svg('svg', { class: 'method-preview' });
  const cameraDrawing = svg('g', { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  preview.append(cameraDrawing);
  const copy = document.createElement('div');
  const title = document.createElement('strong');
  const description = document.createElement('span');
  copy.append(title, description);
  const methodVideo = document.createElement('video');
  methodVideo.className = 'method-video';
  methodVideo.preload = 'none';
  methodVideo.muted = true;
  methodVideo.playsInline = true;
  methodVideo.loop = true;
  note.append(preview, methodVideo, copy);
  diagram.append(note);

  let active = null;
  let input = null;
  let cameraAnimation = null;

  function showCameraPreview() {
    const { cameras, viewBox, referenceFrame } = methodCameraPreview;
    preview.setAttribute('viewBox', viewBox);
    const frustums = cameras.map(({ color, poses }) => {
      const trail = poses.map(([x, y]) => x + ',' + y).join(' ');
      cameraDrawing.append(svg('polyline', {
        points: trail, stroke: color, 'stroke-width': 1, 'stroke-opacity': 0.72,
        'vector-effect': 'non-scaling-stroke',
      }));
      return svg('path', { stroke: color, 'stroke-width': 1.45, 'vector-effect': 'non-scaling-stroke' });
    });
    cameraDrawing.append(...frustums);

    function draw(frame) {
      cameras.forEach(({ poses }, index) => {
        const [x, y, ...corners] = poses[frame];
        const center = x + ',' + y;
        const rim = [];
        for (let i = 0; i < corners.length; i += 2) rim.push(corners[i] + ',' + corners[i + 1]);
        const spokes = rim.map(corner => 'M' + center + 'L' + corner).join('');
        frustums[index].setAttribute('d', 'M' + rim.join('L') + 'Z' + spokes);
      });
    }

    if (reducedMotion.matches) {
      draw(referenceFrame);
      return;
    }
    const started = performance.now();
    const lastFrame = cameras[0].poses.length - 1;
    let previousFrame = 0;
    draw(previousFrame);
    function animate(now) {
      const elapsedFrames = Math.max(0, Math.floor((now - started) * 25 / 1000));
      // Reverse at the end of the clip so the cameras never jump to the start.
      const frame = lastFrame - Math.abs(lastFrame - elapsedFrames % (2 * lastFrame));
      if (frame !== previousFrame) {
        draw(frame);
        previousFrame = frame;
      }
      cameraAnimation = window.requestAnimationFrame(animate);
    }
    cameraAnimation = window.requestAnimationFrame(animate);
  }

  function positionNote() {
    if (!active) return;
    const bounds = diagram.getBoundingClientRect();
    const [x, y, w, h] = active.box;
    const above = bounds.top;
    const below = window.innerHeight - bounds.bottom;
    const left = (x + w / 2) / width * bounds.width - note.offsetWidth / 2;
    note.style.left = Math.max(0, Math.min(bounds.width - note.offsetWidth, left)) + 'px';
    const room = note.offsetHeight + 10;
    const preferAbove = y + h / 2 < height / 2;
    note.classList.toggle('is-above', above >= room ? preferAbove || below < room : below < room && above > below);
  }

  function clear() {
    if (!active) return;
    window.cancelAnimationFrame(cameraAnimation);
    if (active.video) methodVideo.pause();
    cameraDrawing.replaceChildren();
    active.button.setAttribute('aria-pressed', 'false');
    active.piece.classList.remove('is-active');
    diagram.classList.remove('is-exploring');
    note.hidden = true;
    wires.replaceChildren();
    active = null;
    input = null;
  }

  function activate(stage, interaction) {
    if (active === stage) {
      input = interaction;
      return;
    }
    clear();
    active = stage;
    input = interaction;
    const content = stage.video ? 'video' : stage.preview;
    const animated = stage.animate !== false;
    diagram.classList.add('is-exploring');
    stage.button.setAttribute('aria-pressed', 'true');
    if (animated) stage.piece.classList.add('is-active');
    for (const [from, to, d] of connections) {
      if (from !== stage.id && to !== stage.id) continue;
      wires.append(svg('path', { d, class: 'method-wire' }));
      if (animated) wires.append(svg('path', { d, class: 'method-flow', pathLength: 100 }));
    }

    title.textContent = stage.title;
    description.textContent = stage.description;
    note.dataset.preview = content;
    note.dataset.stage = stage.id;
    note.classList.toggle('is-static', !animated);
    note.hidden = false;
    if (stage.video) {
      showVideoPreview(stage.video);
    } else if (content === 'cameras') {
      showCameraPreview();
    }
    positionNote();
  }

  function showVideoPreview(clip) {
    const asset = 'assets/method-' + clip;
    methodVideo.poster = asset + '.webp';
    if (reducedMotion.matches) {
      if (methodVideo.hasAttribute('src')) {
        methodVideo.removeAttribute('src');
        methodVideo.load();
      }
      return;
    }
    const url = asset + '.mp4';
    if (methodVideo.getAttribute('src') === url) methodVideo.currentTime = 0;
    else methodVideo.src = url;
    methodVideo.play().catch(() => { /* Keep the poster available if playback is blocked. */ });
  }

  for (const stage of stages) {
    const button = document.createElement('button');
    button.className = 'method-stage';
    button.type = 'button';
    button.setAttribute('aria-label', stage.title);
    button.setAttribute('aria-description', stage.description);
    button.setAttribute('aria-pressed', 'false');
    const [x, y, w, h] = stage.box;
    const piece = art.cloneNode(false);
    piece.className = 'method-piece';
    piece.alt = '';
    piece.setAttribute('aria-hidden', 'true');
    piece.style.clipPath = `inset(${100 * y / height}% ${100 * (width - x - w) / width}% ${100 * (height - y - h) / height}% ${100 * x / width}%)`;
    piece.style.transformOrigin = `${100 * (x + w / 2) / width}% ${100 * (y + h / 2) / height}%`;
    Object.assign(button.style, {
      left: x / width * 100 + '%', top: y / height * 100 + '%',
      width: w / width * 100 + '%', height: h / height * 100 + '%',
    });
    stage.button = button;
    stage.piece = piece;
    diagram.append(piece, button);

    button.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') activate(stage, 'mouse');
    });
    button.addEventListener('pointerleave', () => {
      if (active === stage && input === 'mouse') clear();
    });
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible')) activate(stage, 'keyboard');
    });
    button.addEventListener('blur', () => {
      if (active === stage && input === 'keyboard') clear();
    });
    button.addEventListener('pointerup', event => {
      if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
      if (active === stage && input === 'touch') clear();
      else activate(stage, 'touch');
    });
    button.addEventListener('click', event => {
      if (event.detail === 0) activate(stage, 'keyboard');
    });
  }

  document.addEventListener('pointerdown', event => {
    if (active && !event.target.closest('.method-stage')) clear();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') clear();
  });
  window.addEventListener('resize', positionNote);
  new ResizeObserver(positionNote).observe(note);
  window.addEventListener('scroll', positionNote, { passive: true });
  reducedMotion.addEventListener('change', clear);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) clear();
    }).observe(diagram);
  }
}
