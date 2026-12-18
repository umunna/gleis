// Heatwave, rising from the bottom, inside the Lotse circle. A small canvas port of the
// React Bits effect: colour bands rise, bend toward the pointer, and ripple on tap.
const CLAY = ['#2b1a14', '#6b3420', '#a85a38', '#f0c3a8', '#fbf3ec'];
const STATES = {
  calm: { speed: 10, amp: 5, freq: 1.1 },
  working: { speed: 34, amp: 9, freq: 1.6 },
  calling: { speed: 22, amp: 8, freq: 1.3, surge: true },
  listening: { speed: 18, amp: 6, freq: 1.4 },
};
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

export function mount(canvas, { colors = CLAY, state = 'calm' } = {}) {
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, dpr = 1, raf = 0, t0 = performance.now(), last = t0, s = 0;
  let cur = { ...STATES[state] || STATES.calm };
  let target = cur, level = 0, levelShown = 0;
  const pointer = { x: 0.5, y: 0.5, near: 0, nearShown: 0 };
  const ripples = [];
  let visible = true;

  function size() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = Math.max(1, r.width); h = Math.max(1, r.height);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (reduced.matches) draw(performance.now());
  }

  function draw(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const t = (now - t0) / 1000;
    for (const k of ['speed', 'amp', 'freq']) cur[k] += (target[k] - cur[k]) * Math.min(1, dt * 3);
    levelShown += (level - levelShown) * Math.min(1, dt * 12);
    pointer.nearShown += (pointer.near - pointer.nearShown) * Math.min(1, dt * 6);
    const surge = target.surge ? Math.max(0, Math.sin(t * 2.6)) ** 6 : 0;
    s += dt * cur.speed * (1 + levelShown * 2 + surge * 3);

    const gap = h / 4.2;
    const base = Math.floor(s / gap), frac = s - base * gap;
    const amp = cur.amp * (1 + levelShown * 3 + surge * 2) * (h / 200);
    const n = Math.ceil(h / gap) + 2;
    const step = Math.max(4, w / 48);
    ctx.clearRect(0, 0, w, h);
    for (let j = n; j >= 0; j--) {
      const top = h + gap - frac - j * gap;
      const id = j - base;
      ctx.fillStyle = colors[((id % colors.length) + colors.length) % colors.length];
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + step; x += step) {
        let y = top + amp * Math.sin((x / w) * Math.PI * 2 * cur.freq + t * 1.7 + id * 1.3);
        const dx = (x / w - pointer.x);
        y -= pointer.nearShown * (h * 0.09) * Math.exp(-(dx * dx) / 0.02);
        for (const r of ripples) {
          const age = t - r.t;
          const d = Math.hypot(x - r.x, top - r.y);
          const front = age * h * 0.9;
          y += Math.exp(-age * 2.2) * (h * 0.05) * Math.exp(-((d - front) ** 2) / (2 * (h * 0.06) ** 2)) * Math.sin((d - front) / (h * 0.03));
        }
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    }
    while (ripples.length && t - ripples[0].t > 2.5) ripples.shift();
  }

  function loop(now) {
    if (visible && !document.hidden) draw(now);
    raf = requestAnimationFrame(loop);
  }

  const ro = new ResizeObserver(size); ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(canvas);
  const move = e => { const r = canvas.getBoundingClientRect(); pointer.x = (e.clientX - r.left) / r.width; pointer.y = (e.clientY - r.top) / r.height; pointer.near = 1; };
  const leave = () => { pointer.near = 0; };
  const tap = e => { const r = canvas.getBoundingClientRect(); ripples.push({ x: e.clientX - r.left, y: e.clientY - r.top, t: (performance.now() - t0) / 1000 }); };
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerleave', leave);
  canvas.addEventListener('pointerdown', tap);
  size();
  if (reduced.matches) draw(performance.now()); else raf = requestAnimationFrame(loop);

  return {
    set(next) { target = { ...STATES[next] || STATES.calm }; },
    level(v) { level = Math.max(0, Math.min(1, v)); },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerleave', leave); canvas.removeEventListener('pointerdown', tap); },
  };
}
