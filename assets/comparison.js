import { orbitViewer } from './orbit.js';
import { scenes } from './comparison-scenes.js';

{
  const viewer = document.querySelector('#comparison');
  const scenePicker = viewer.querySelector('#comparison-scene');
  const method = viewer.querySelector('#comparison-method');
  const topBaselines = method.querySelector('optgroup');
  const stage = viewer.querySelector('.comparison-stage');
  const range = stage.querySelector('input');
  const caption = viewer.querySelector('#comparison-detail');
  const rightName = viewer.querySelector('#comparison-right-name');

  const divider = stage.querySelector('.comparison-rule');
  const canvas = stage.querySelector('canvas');
  const controls = viewer.querySelector('.orbit-controls');
  const status = viewer.querySelector('#orbit-status');
  let orbit, generation = 0;
  let left, leftSlug;
  let nearViewer = false;
  const visibility = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    nearViewer = true;
    visibility.disconnect();
    updateView();
  }, { rootMargin: '700px 0px' });
  visibility.observe(stage);

  function sceneLabel(scene) {
    return `F1 ${scene.jojoF5.toFixed(2)}% · ${scene.scene}`;
  }

  function selectedBaseline() {
    return scenes[scenePicker.value].methods.find(entry => entry.key === method.value);
  }

  async function updateView() {
    const version = ++generation;
    const slug = scenePicker.value;
    const scene = scenes[slug];
    const baseline = selectedBaseline();
    const key = method.value;
    const space = baseline?.space ? scene.spaces[baseline.space] : null;
    const keepLeft = leftSlug === slug && left;
    if (keepLeft) orbit.show([left, null]);
    else controls.hidden = canvas.hidden = true;
    status.textContent = keepLeft ? '' : 'Loading 3D point clouds…';
    rightName.textContent = baseline?.name ?? 'Ground truth';
    const rightScore = viewer.querySelector('#comparison-right-score');
    rightScore.textContent = 'Loading…';
    try {
      if (baseline?.space && !space) throw Error('Missing camera transform');
      orbit ??= orbitViewer(canvas, range, controls);
      const prefix = 'https://huggingface.co/ethz-vlg/jojo4d/resolve/main/results/pointclouds/' + slug + '-';
      const pair = await Promise.all([
        keepLeft || orbit.load(prefix + 'jojo4d-packed.bin'),
        orbit.load(prefix + key + '-packed.bin', space),
      ]);
      if (version !== generation) return;
      if (!keepLeft) orbit.setHome(scene.home);
      left = pair[0];
      leftSlug = slug;
      controls.hidden = canvas.hidden = false;
      status.textContent = '';
      orbit.show(pair);
      rightScore.textContent = baseline ? 'F1 ' + baseline.f5.toFixed(2) + '%' : 'Reference';
    } catch {
      if (version !== generation) return;
      if (!keepLeft) status.textContent = 'The 3D points could not be loaded.';
      rightScore.textContent = 'Could not load points';
    }
  }

  function updatePanels() {
    const scene = scenes[scenePicker.value];
    const title = scene.dataset + ' · ' + scene.scene;
    caption.textContent = [title, 'Frame ' + scene.frame, scene.cameras + ' cameras'].join(' · ');
    viewer.querySelector('#comparison-ours-score').textContent = 'F1 ' + scene.jojoF5.toFixed(2) + '%';
    if (nearViewer) updateView();
  }

  range.addEventListener('input', () => {
    stage.style.setProperty('--split', range.value + '%');
    range.setAttribute('aria-valuetext', range.value + ' percent Jojo4D');
  });
  // The handle has a real touch target; keep the native range for keyboards
  // and assistive technology without depending on a browser's range thumb.
  let dragId = null;
  function moveDivider(event) {
    if (event.pointerId !== dragId) return;
    const box = stage.getBoundingClientRect();
    range.value = Math.round((event.clientX - box.left) / box.width * 100);
    range.dispatchEvent(new Event('input'));
  }
  divider.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    dragId = event.pointerId;
    divider.setPointerCapture(dragId);
    moveDivider(event);
  });
  // WebKit can retarget a captured finger's next move to the canvas as the
  // handle moves under it. Listen on the window for the active pointer.
  window.addEventListener('pointermove', moveDivider, true);
  function endDrag(event) {
    if (event.pointerId === dragId) dragId = null;
  }
  window.addEventListener('pointerup', endDrag, true);
  window.addEventListener('pointercancel', endDrag, true);
  divider.addEventListener('lostpointercapture', endDrag);
  function selectScene() {
    const options = scenes[scenePicker.value].methods.map(({ key, name, f5 }) => new Option(`${name} · F1 ${f5.toFixed(2)}%`, key));
    const reference = new Option('Ground truth', 'reference');
    topBaselines.replaceChildren(...options);
    method.replaceChildren(topBaselines, reference);
    const scene = scenes[scenePicker.value];
    method.value = scene.initialMethod ?? scene.methods[0].key;
    left = leftSlug = null;
    updatePanels();
  }

  const paperOrder = ['Hi4D', 'Perpetua', 'Syn4D', 'CHARGE', 'MultiCamRobolab', 'MV-Kubric', 'DexYCB'];
  scenePicker.replaceChildren(...paperOrder.map(name => {
    // One group per dataset and camera count, e.g. "Hi4D · 2 cameras".
    const entries = Object.entries(scenes).filter(([, scene]) => scene.dataset === name);
    const counts = [...new Set(entries.map(([, scene]) => scene.cameras))].sort((a, b) => a - b);
    return counts.map(count => {
      const group = document.createElement('optgroup');
      group.label = `${name} · ${count} cameras`;
      const members = entries.filter(([, scene]) => scene.cameras === count);
      members.sort(([, a], [, b]) => a.scene.localeCompare(b.scene, 'en', { numeric: true }));
      for (const [key, scene] of members) group.append(new Option(sceneLabel(scene), key));
      return group;
    });
  }).flat());

  scenePicker.value = 'hi4d-pair28_fight28';
  scenePicker.addEventListener('change', selectScene);
  method.addEventListener('change', updatePanels);
  selectScene();
}
