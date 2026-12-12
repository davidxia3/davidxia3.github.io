/* Slideshow of the 32 recorded proposals in WingBench agent episode A065,
   using the geometry published on the WingBench project page. All frames share
   one coordinate frame and a fixed camera, so differences between slides are
   real changes in the design. Short transitions are interpolated for display. */
(() => {
  'use strict';
  const stage = document.querySelector('#wing-preview');
  const canvas = document.querySelector('#wing-preview-canvas');
  const button = stage?.querySelector('.wing-motion');
  const context = canvas?.getContext('2d');
  if (!stage || !context || !button) return;

  const HOLD = 1300, MORPH = 450;
  const YAW = -1.05, ELEV = 1.05;
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = preference.matches;
  let visible = false, loading = false;
  let frames, faces, camera;
  let width = 0, height = 0;
  let index = 0, slideStart = 0, frameId = 0;

  const ca = Math.cos(YAW), sa = Math.sin(YAW), ce = Math.cos(ELEV), se = Math.sin(ELEV);
  const project = ([x, y, z]) => {
    const xx = x * ca - y * sa, yy = x * sa + y * ca;
    return [xx, yy * se - z * ce, yy * ce + z * se];
  };

  function fitCamera() {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const frame of frames) for (const v of frame.v) {
      const [x, y] = project(v);
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    camera = {midX: (minX + maxX) / 2, midY: (minY + maxY) / 2, w: maxX - minX, h: maxY - minY};
  }

  function shade(a, b, c, top) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const len = Math.hypot(...n) || 1;
    const light = Math.max(0, Math.min(1, .35 + .53 * Math.abs(n[2] / len) + .15 * n[0] / len - .10 * n[1] / len));
    return top
      ? `rgb(${Math.round(53 + light * 78)},${Math.round(89 + light * 81)},${Math.round(117 + light * 82)})`
      : `rgb(${Math.round(38 + light * 46)},${Math.round(70 + light * 57)},${Math.round(95 + light * 63)})`;
  }

  function draw(vertices, frame) {
    if (!width || !height) return;
    const factor = Math.min(width * .94 / camera.w, height * .74 / camera.h);
    const points = vertices.map(v => {
      const [x, y, z] = project(v);
      return [(x - camera.midX) * factor + width / 2, (y - camera.midY) * factor + height * .46, z];
    });
    context.clearRect(0, 0, width, height);
    const ordered = faces.map((face, i) => ({face, i, z: (points[face[0]][2] + points[face[1]][2] + points[face[2]][2] + points[face[3]][2]) / 4}));
    ordered.sort((a, b) => a.z - b.z);
    context.lineJoin = 'round';
    context.lineWidth = .2;
    for (const {face, i} of ordered) {
      const color = shade(vertices[face[0]], vertices[face[1]], vertices[face[2]], i < faces.length / 2);
      context.beginPath();
      face.forEach((k, j) => j ? context.lineTo(points[k][0], points[k][1]) : context.moveTo(points[k][0], points[k][1]));
      context.closePath();
      context.fillStyle = color;
      context.strokeStyle = 'rgba(34,71,101,.18)';
      context.fill();
      context.stroke();
    }
        context.font = '11px system-ui, -apple-system, Segoe UI, sans-serif';
    context.fillStyle = '#555';
    context.textBaseline = 'bottom';
    context.fillText(`Search step ${frame.q} / ${frames.length}`, 2, height - 4);
  }

  function blend(a, b, t) {
    const s = t * t * (3 - 2 * t);
    return a.map((v, k) => [v[0] + (b[k][0] - v[0]) * s, v[1] + (b[k][1] - v[1]) * s, v[2] + (b[k][2] - v[2]) * s]);
  }

  function render(now) {
    const elapsed = now - slideStart;
    if (paused || elapsed >= MORPH || index === 0 && !slideStart) {
      draw(frames[index].v, frames[index]);
    } else {
      const previous = frames[(index - 1 + frames.length) % frames.length];
      draw(blend(previous.v, frames[index].v, elapsed / MORPH), frames[index]);
    }
  }

  function tick(now) {
    frameId = 0;
    if (paused || !visible || document.hidden || !frames) return;
    if (!slideStart) slideStart = now;
    if (now - slideStart >= MORPH + HOLD) {
      index = (index + 1) % frames.length;
      slideStart = now;
    }
    render(now);
    frameId = requestAnimationFrame(tick);
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = box.width; height = box.height;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (frames) draw(frames[index].v, frames[index]);
  }

  function updateMotion() {
    if (frameId) cancelAnimationFrame(frameId);
    frameId = 0;
    slideStart = 0;
    const label = paused ? 'Play wing slideshow' : 'Pause wing slideshow';
    button.setAttribute('aria-label', label);
    button.title = label;
    button.innerHTML = paused
      ? '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 4 9 6-9 6Z" fill="currentColor"/></svg>'
      : '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 5v10M13 5v10" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
    if (frames) draw(frames[index].v, frames[index]);
    if (visible && !document.hidden && frames && !paused) frameId = requestAnimationFrame(tick);
  }

  async function load() {
    if (loading) return;
    loading = true;
    try {
      const response = await fetch('images/wingbench/a065-trace.json');
      if (!response.ok) throw new Error('Trace unavailable');
      const data = await response.json();
      faces = data.faces;
      frames = data.frames.map(frame => {
        const v = [];
        for (let k = 0; k < frame.v.length; k += 3) v.push([frame.v[k] / data.scale, frame.v[k + 1] / data.scale, frame.v[k + 2] / data.scale]);
        return {...frame, v};
      });
      fitCamera();
      stage.classList.add('is-ready');
      resize();
      button.hidden = false;
      updateMotion();
    } catch {
      // The static first design remains visible if the trace cannot load.
      frames = null;
      stage.classList.remove('is-ready');
      button.hidden = true;
    }
  }

  button.addEventListener('click', () => { paused = !paused; updateMotion(); });
  preference.addEventListener('change', event => { paused = event.matches; updateMotion(); });
  document.addEventListener('visibilitychange', updateMotion);
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    if (visible) load();
    updateMotion();
  }, {rootMargin: '80px'}).observe(stage);
})();
