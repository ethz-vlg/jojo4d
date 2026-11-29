// Each cloud is expressed in the paper camera's frame, with a shared target
// and distance across methods. The seven header floats store XYZ offsets,
// quantization steps, and the tangent of half the vertical field of view.
async function fetchCloud(url, space) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Point cloud unavailable');
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  const data = await new Response(stream).arrayBuffer();
  const count = (data.byteLength - 28) / 9;
  if (!Number.isInteger(count) || count <= 0) throw new Error('Incomplete point cloud');
  const header = new Float32Array(data, 0, 7);
  // The nine byte planes hold deltas for XYZ (low and high bytes per axis),
  // followed by deltas for red minus green, green, and blue minus green.
  const planes = new Uint8Array(data, 28);
  const position = new Uint16Array(3);
  const color = new Uint8Array(3);
  const xyz = new Float32Array(count * 3);
  const colors = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    const j = i * 3;
    for (let axis = 0; axis < 3; axis++) {
      const lo = i + 2 * axis * count;
      position[axis] += planes[lo] | (planes[lo + count] << 8);
      xyz[j + axis] = header[axis] + position[axis] * header[axis + 3];
      color[axis] += planes[i + (6 + axis) * count];
    }
    if (space) {
      // Undo the other export's display transform, not its evaluation alignment.
      const x = xyz[j], y = xyz[j + 1], z = xyz[j + 2];
      for (let a = 0; a < 3; a++) {
        const r = space[a];
        xyz[j + a] = r[0]*x + r[1]*y + r[2]*z + r[3];
      }
    }
    const green = color[1];
    const red = (color[0] + green) & 255;
    const blue = (color[2] + green) & 255;
    colors[i] = 0xff000000 | red | (green << 8) | (blue << 16);
  }
  return { xyz, colors, fov: header[6] };
}

export function orbitViewer(canvas, range, controls) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const cache = new Map();
  let clouds, frame, depth, pixels, pending, drag;
  let yaw = 0, pitch = 0, distance = 1;
  let home = [0, 0, 1, 0, 0, 0];

  const target = [0, 0, 0];
  const keys = new Set();
  const movement = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE']);
  let lastMove = 0, fast = false;
  function stopMoving() { keys.clear(); lastMove = 0; fast = false; }
  function translate(right, up, back) {
    const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
    target[0] += right * cy + (back * cp - up * sp) * sy;
    target[1] += up * cp + back * sp;
    target[2] += -right * sy + (back * cp - up * sp) * cy;
  }
  function render(now) {
    pending = false;
    if (canvas.hidden || !clouds) { stopMoving(); return; }
    if (keys.size) {
      const x = keys.has('KeyD') - keys.has('KeyA');
      const y = keys.has('KeyE') - keys.has('KeyQ');
      const z = keys.has('KeyS') - keys.has('KeyW');
      const dt = Math.max(0, Math.min((now - lastMove) / 1000, .075));
      const step = dt * distance * (fast ? 3 : .75) / Math.max(1, Math.hypot(x, y, z));
      translate(x * step, y * step, z * step);
      lastMove = now;
    }
    const width = Math.min(960, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 1.5)));
    if (!width) return;
    const height = Math.max(1, Math.round(width * canvas.clientHeight / canvas.clientWidth));
    if (!frame || width !== frame.width || height !== frame.height) {
      canvas.width = width;
      canvas.height = height;
      frame = ctx.createImageData(width, height);
      depth = new Float32Array(width * height);
      pixels = new Uint32Array(frame.data.buffer);
    }
    depth.fill(Infinity);
    pixels.fill(0xffffffff);
    const split = Math.round(width * Number(range.value) / 100);
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    clouds.forEach((cloud, side) => {
      if (!cloud) return;
      const { xyz, colors } = cloud;
      const left = side === 0 ? 0 : split, right = side === 0 ? split : width;
      const focal = height / (2 * clouds[0].fov);
      const size = Math.max(2, Math.round(width / 240));
      for (let i = 0; i < colors.length; i++) {
        const j = i * 3;
        const x = xyz[j] - target[0], y = xyz[j + 1] - target[1], z = xyz[j + 2] - target[2];
        const rotatedZ = sy * x + cy * z;
        const d = distance - sp * y - cp * rotatedZ;
        if (d <= .025) continue;
        const scale = focal / d;
        const col = Math.floor(width / 2 + scale * (cy * x - sy * z));
        const row = Math.floor(height / 2 - scale * (cp * y - sp * rotatedZ));
        if (col + size <= left || col >= right || row + size <= 0 || row >= height) continue;
        const end = Math.min(right, col + size);
        for (let yy = Math.max(0, row); yy < Math.min(height, row + size); yy++) {
          for (let xx = Math.max(left, col); xx < end; xx++) {
            const idx = yy * width + xx;
            if (d < depth[idx]) { depth[idx] = d; pixels[idx] = colors[i]; }
          }
        }
      }
    });
    ctx.putImageData(frame, 0, 0);
    if (keys.size) redraw();
  }
  function redraw() {
    if (!pending && !canvas.hidden) { pending = true; requestAnimationFrame(render); }
  }
  function rotate(dx, dy) {
    yaw += dx;
    pitch = Math.max(-1.5, Math.min(1.5, pitch + dy));
    redraw();
  }
  function reset() {
    stopMoving();
    [yaw, pitch, distance, target[0], target[1], target[2]] = home;
    redraw();
  }
  function zoom(factor) { distance = Math.max(.25*home[2], Math.min(4*home[2], distance*factor)); redraw(); }

  canvas.parentElement.addEventListener('wheel', e => {
    if (canvas.hidden) return;
    e.preventDefault();
    const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1);
    zoom(Math.exp(Math.max(-.7, Math.min(.7, pixels * .0015))));
  }, { passive: false });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || (e.button !== 0 && e.button !== 2)) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, look: e.button === 2 };
    canvas.setPointerCapture(e.pointerId);
    canvas.focus({ preventScroll: true });
  });
  canvas.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    if (drag.look) translate(0, 0, distance);
    rotate((drag.x - e.clientX) * .009, (e.clientY - drag.y) * .009);
    if (drag.look) translate(0, 0, -distance);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; });
  canvas.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    fast = e.shiftKey;
    if (movement.has(e.code)) {
      e.preventDefault();
      if (!keys.size) lastMove = performance.now();
      keys.add(e.code);
      redraw();
      return;
    }
    const actions = { ArrowLeft: () => rotate(-.12, 0), ArrowRight: () => rotate(.12, 0),
      ArrowUp: () => rotate(0, .12), ArrowDown: () => rotate(0, -.12), Home: reset,
      '+': () => zoom(.85), '-': () => zoom(1/.85) };
    if (actions[e.key]) { e.preventDefault(); actions[e.key](); }
  });
  canvas.addEventListener('keyup', e => { keys.delete(e.code); fast = e.shiftKey; });
  canvas.addEventListener('blur', stopMoving);
  window.addEventListener('blur', stopMoving);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopMoving(); });
  controls.addEventListener('click', e => {
    const action = e.target.closest('button')?.dataset.action;
    if (action === 'reset') reset();
    if (action === 'in') zoom(.85);
    if (action === 'out') zoom(1/.85);
  });
  new ResizeObserver(redraw).observe(canvas);
  range.addEventListener('input', redraw);

  function load(url, space) {
    const pending = cache.get(url) ?? fetchCloud(url, space).catch(error => {
      if (cache.get(url) === pending) cache.delete(url);
      throw error;
    });
    cache.delete(url);
    cache.set(url, pending);
    if (cache.size > 6) cache.delete(cache.keys().next().value);
    return pending;
  }
  return { load, setHome(pose) { home = pose ?? [0, 0, 1, 0, 0, 0]; reset(); }, show(pair) { clouds = pair; redraw(); } };
}
