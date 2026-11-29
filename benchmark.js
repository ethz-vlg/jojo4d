{
  const section = document.querySelector('#benchmark');
  const template = document.querySelector('#benchmark-panel');
  const methods = [
    { key: 'Ours (ARROW)', label: 'Jojo4D', color: '#1f7a4d' },
    { key: 'VGGT-Omega', label: 'VGGT-Ω', color: '#8625ad' },
    { key: 'ARROW-FF', label: 'ARROW-FF', color: '#b96500' },
    { key: 'Pi3X', label: 'Pi3X', color: '#0072b2' },
  ];
  const datasets = [
    { name: 'Hi4D', color: '#bbd3ee' },
    { name: 'Perpetua', color: '#f6cfa3' },
    { name: 'Syn4D', color: '#d3c5ec' },
    { name: 'CHARGE', color: '#f2bccb' },
    { name: 'MCRL', color: '#c9bee8' },
    { name: 'MV-Kubric', color: '#bfe3d4' },
    { name: 'DexYCB', color: '#f3e3a6' },
  ];
  const cameraNumber = new Intl.NumberFormat('en', { maximumSignificantDigits: 3 });
  const charts = [
    {
      id: 'cameras',
      title: 'Camera estimation',
      scale: 'Pose error in degrees · log scale',
      metrics: [{ axis: 'R', label: 'Rotation' }, { axis: 't', label: 'Translation dir.' }],
      better: 'lower',
      ticks: [1, 0.1, 0.01],
      tickLabel: value => value + '°',
      format: value => cameraNumber.format(value) + '°',
      radius: value => 0.1 + 0.3 * (1 - Math.log10(Math.min(10, Math.max(0.01, value)))),
    },
    {
      id: 'reconstruction',
      title: 'Point cloud reconstruction',
      scale: 'F1 score at 2 cm and 5 cm',
      metrics: [{ axis: '2 cm', label: 'F1 at 2 cm' }, { axis: '5 cm', label: 'F1 at 5 cm' }],
      better: 'higher',
      ticks: [25, 50, 75, 100],
      tickLabel: value => value + '%',
      format: value => value.toFixed(1) + '%',
      radius: value => 0.1 + 0.9 * value / 100,
    },
  ];

  const center = 200;
  const plotRadius = 136;
  const ringInner = 156;
  const ringOuter = 190;
  const sectorStep = 2 * Math.PI / datasets.length;
  const sectorStart = index => -Math.PI / 2 + index * sectorStep;
  const metricAngle = (datasetIndex, metricIndex) => sectorStart(datasetIndex) + (metricIndex + 0.5) * sectorStep / 2;

  let preview = null;
  let pinnedDataset = null;
  let highlightedMethod = null;

  function previewDataset(name, input) {
    if (pinnedDataset) return;
    preview = { name, input };
    render();
  }

  function clearPreview(input) {
    if (preview?.input !== input) return;
    preview = null;
    render();
  }

  function togglePin(name) {
    pinnedDataset = pinnedDataset === name ? null : name;
    preview = null;
    render();
  }

  function svgElement(tag, attributes = {}) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    return element;
  }

  function point(angle, radius) {
    return [center + Math.cos(angle) * radius, center + Math.sin(angle) * radius];
  }

  function arc(start, end, radius) {
    const direction = end > start ? 1 : 0;
    return 'A ' + radius + ' ' + radius + ' 0 0 ' + direction + ' ' + point(end, radius).join(' ');
  }

  function sector(start, end, inner, outer) {
    const outside = 'M ' + point(start, outer).join(' ') + ' ' + arc(start, end, outer);
    if (inner === 0) return outside + ' L ' + center + ' ' + center + ' Z';
    return outside + ' L ' + point(end, inner).join(' ') + ' ' + arc(end, start, inner) + ' Z';
  }

  function addLabel(parent, label, angle, radius, className) {
    const [x, y] = point(angle, radius);
    const text = svgElement('text', { x, y, class: className });
    text.textContent = label;
    parent.append(text);
  }

  function makePlot(chart, values) {
    const svg = svgElement('svg', { viewBox: '0 0 400 400', 'aria-label': chart.title + ' by dataset' });
    const sectors = datasets.map((dataset, index) => {
      const start = sectorStart(index) + 0.022;
      const end = sectorStart(index + 1) - 0.022;
      const ring = sector(start, end, ringInner, ringOuter);
      const wedge = svgElement('path', { d: sector(start, end, 0, ringOuter) });
      const band = svgElement('path', { d: ring });
      const highlight = svgElement('path', { d: ring, class: 'benchmark-sector-outline' });
      const group = svgElement('g', { class: 'benchmark-sector', 'aria-hidden': 'true' });
      group.style.setProperty('--dataset-color', dataset.color);
      wedge.classList.add('benchmark-sector-fill');
      band.classList.add('benchmark-sector-band');
      group.append(wedge, band);
      svg.append(group);

      const labelRadius = (ringInner + ringOuter) / 2;
      const reverse = Math.sin((start + end) / 2) > 0.15;
      const first = reverse ? end : start;
      const last = reverse ? start : end;
      const pathId = chart.id + '-dataset-' + index;
      const labelArc = svgElement('path', {
        id: pathId, d: 'M ' + point(first, labelRadius).join(' ') + ' ' + arc(first, last, labelRadius),
        fill: 'none',
      });
      const label = svgElement('text', { class: 'benchmark-dataset-label', dy: '0.34em' });
      const textPath = svgElement('textPath', { href: '#' + pathId, startOffset: '50%' });
      textPath.textContent = dataset.name;
      label.append(textPath);
      group.append(labelArc, label);

      const target = svgElement('g', {
        class: 'benchmark-sector-target', tabindex: 0, role: 'button', 'aria-label': dataset.name,
      });
      target.append(svgElement('path', { d: wedge.getAttribute('d'), fill: 'transparent' }), highlight);
      target.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse') previewDataset(dataset.name, 'mouse');
      });
      target.addEventListener('pointerleave', () => clearPreview('mouse'));
      target.addEventListener('focus', () => {
        if (target.matches(':focus-visible')) previewDataset(dataset.name, 'keyboard');
      });
      target.addEventListener('blur', () => clearPreview('keyboard'));
      target.addEventListener('click', () => togglePin(dataset.name));
      target.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          if (!event.repeat) togglePin(dataset.name);
        }
      });
      return { group, target, dataset };
    });

    const grid = svgElement('g', { class: 'benchmark-guides', 'aria-hidden': 'true' });
    for (const tick of chart.ticks) {
      grid.append(svgElement('circle', { cx: center, cy: center, r: plotRadius * chart.radius(tick) }));
    }
    for (let index = 0; index < datasets.length; index++) {
      chart.metrics.forEach((metric, metricIndex) => {
        const angle = metricAngle(index, metricIndex);
        const [x, y] = point(angle, plotRadius);
        grid.append(svgElement('line', { x1: center, y1: center, x2: x, y2: y }));
        addLabel(grid, metric.axis, angle, (plotRadius + ringInner) / 2, 'benchmark-axis-label');
      });
    }
    svg.append(grid);

    const series = methods.map(method => {
      const vertices = datasets.map(({ name }, index) => values[name][method.key].map(
        (value, metricIndex) => point(metricAngle(index, metricIndex), plotRadius * chart.radius(value)),
      ));
      const group = svgElement('g', { class: 'benchmark-series', 'aria-hidden': 'true' });
      group.style.setProperty('--series-color', method.color);
      group.classList.toggle('is-jojo4d', method === methods[0]);
      group.append(svgElement('polygon', { points: vertices.flat().map(vertex => vertex.join(',')).join(' ') }));
      const markers = chart.metrics.map(() => svgElement('circle', { r: 3.4 }));
      group.append(...markers);
      svg.append(group);
      return { method, group, vertices, markers };
    });

    const scale = svgElement('g', { 'aria-hidden': 'true' });
    for (const tick of chart.ticks) {
      addLabel(scale, chart.tickLabel(tick), -Math.PI / 2, plotRadius * chart.radius(tick), 'benchmark-tick');
    }
    svg.append(scale, ...sectors.map(({ target }) => target));
    return { svg, sectors, series };
  }

  function makePanel(chart) {
    const panel = template.content.firstElementChild.cloneNode(true);
    const title = panel.querySelector('h3');
    title.id = 'benchmark-' + chart.id;
    title.textContent = chart.title;
    panel.setAttribute('aria-labelledby', title.id);
    panel.querySelector('.benchmark-scale').textContent = chart.scale;
    const table = panel.querySelector('table');
    const arrow = chart.better === 'higher' ? '↑' : '↓';
    chart.metrics.forEach((metric, index) => {
      const header = table.tHead.rows[0].cells[index + 1];
      header.textContent = metric.label + '\u00a0' + arrow;
      header.setAttribute('aria-label', metric.label + ', ' + chart.better + ' is better');
      if (index === 0) header.setAttribute('aria-sort', chart.better === 'higher' ? 'descending' : 'ascending');
    });

    const values = jojo4dBenchmark[chart.id];
    const rows = methods.map(method => {
      const row = table.tBodies[0].insertRow();
      const label = document.createElement('th');
      label.scope = 'row';
      label.textContent = method.label;
      row.append(label);
      row.classList.toggle('is-jojo4d', method === methods[0]);
      const cells = chart.metrics.map(() => row.insertCell());
      const averages = chart.metrics.map((_, index) =>
        datasets.reduce((sum, dataset) => sum + values[dataset.name][method.key][index], 0) / datasets.length
      );
      return { row, method, cells, averages };
    });

    const plot = makePlot(chart, values);
    panel.querySelector('.benchmark-plot').append(plot.svg);
    section.querySelector('.benchmark-grid').append(panel);
    return {
      chart, table, values, rows, sectors: plot.sectors, series: plot.series,
      datasetLabel: panel.querySelector('.benchmark-dataset'),
      settingsLabel: panel.querySelector('.benchmark-settings'),
    };
  }

  const legend = section.querySelector('.benchmark-legend');
  const methodButtons = methods.map(method => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = method.label;
    button.style.setProperty('--series-color', method.color);
    button.addEventListener('click', () => {
      highlightedMethod = highlightedMethod === method ? null : method;
      render();
    });
    legend.append(button);
    return { method, button };
  });
  const panels = charts.map(makePanel);

  section.addEventListener('keydown', event => {
    if (event.key === 'Escape' && (pinnedDataset || preview)) {
      pinnedDataset = null;
      preview = null;
      render();
    }
  });

  function render() {
    const name = pinnedDataset ?? preview?.name;
    const datasetIndex = datasets.findIndex(dataset => dataset.name === name);
    for (const { method, button } of methodButtons) {
      button.setAttribute('aria-pressed', highlightedMethod === method);
    }
    for (const panel of panels) {
      const data = panel.values[name];
      panel.datasetLabel.textContent = name ?? `Average across ${datasets.length} datasets`;
      panel.settingsLabel.textContent = data ? data._settings.join(', ') + ' cameras' : '';
      panel.table.setAttribute('aria-label', panel.chart.title + ' · ' + panel.datasetLabel.textContent);
      for (const { dataset, group, target } of panel.sectors) {
        const active = dataset.name === name;
        group.classList.toggle('is-selected', active);
        target.setAttribute('aria-pressed', dataset.name === pinnedDataset);
      }
      for (const { group, method, vertices, markers } of panel.series) {
        group.classList.toggle('is-muted', highlightedMethod !== null && highlightedMethod !== method);
        markers.forEach((marker, index) => {
          marker.setAttribute('visibility', data ? 'visible' : 'hidden');
          if (data) {
            const [x, y] = vertices[datasetIndex][index];
            marker.setAttribute('cx', x);
            marker.setAttribute('cy', y);
          }
        });
      }
      const ranked = panel.rows.map(entry => ({ ...entry, scores: data ? data[entry.method.key] : entry.averages }));
      const direction = panel.chart.better === 'higher' ? -1 : 1;
      ranked.sort((a, b) => direction * ((a.scores[0] - b.scores[0]) || (a.scores[1] - b.scores[1])));
      const body = panel.table.tBodies[0];
      ranked.forEach(({ row, method, cells, scores }, rank) => {
        if (body.rows[rank] !== row) body.insertBefore(row, body.rows[rank]);
        row.classList.toggle('is-highlighted', highlightedMethod === method);
        cells.forEach((cell, index) => {
          const value = panel.chart.format(scores[index]);
          if (cell.textContent !== value) cell.textContent = value;
        });
      });
    }
  }

  render();
  section.hidden = false;
}
