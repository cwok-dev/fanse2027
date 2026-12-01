/* FANSE2027 — 스크롤 스택 · 현재 주제 표시 · 등장 모션 */
(() => {
  const d = document, root = d.documentElement;
  root.classList.add('js');

  const secs = [...d.querySelectorAll('.sec')];
  const mks  = [...d.querySelectorAll('.mk')];
  const navs = [...d.querySelectorAll('[data-go]')];
  const dots = d.querySelector('.dots');
  const cnt  = d.querySelector('[data-count]');
  const bar  = d.querySelector('.bar i');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  // 2장 전환 대상: [섹션, 비주얼, 두 번째 사진, 전환 구간]
  const multis = secs.filter(s => s.querySelector('.vis.multi')).map(s => ({
    s, b: s.querySelector('.vis.multi .b'), hold: s.nextElementSibling, mk: s.previousElementSibling, last: -1
  }));
  const STEP = 24; // 줄무늬 주기(px), 두께는 4px 단위로 증가

  let hh = 0, nb = 0, vh = 0, cur = -1, ticking = false;

  // 화면보다 긴 섹션은 끝까지 읽힌 뒤 고정되도록 sticky top 계산
  function measure() {
    const cs = getComputedStyle(root);
    hh = parseFloat(cs.getPropertyValue('--hh')) || 0;
    nb = parseFloat(cs.getPropertyValue('--nb')) || 0;
    vh = innerHeight;
    const avail = vh - nb;
    secs.forEach(s => {
      const h = s.offsetHeight;
      s.style.top = (h > avail - hh ? avail - h : hh) + 'px';
    });
    frame();
  }

  function setActive(a) {
    if (a === cur) return;
    cur = a;
    const cs = getComputedStyle(secs[a]);
    root.style.setProperty('--ac', cs.getPropertyValue('--c').trim());
    root.style.setProperty('--ao', cs.getPropertyValue('--o').trim());
    navs.forEach(n => {
      const on = +n.dataset.go === a;
      n.classList.toggle('on', on);
      on ? n.setAttribute('aria-current', 'true') : n.removeAttribute('aria-current');
    });
    if (cnt) cnt.textContent = String(a).padStart(2, '0');
    const on = dots && dots.querySelector('a.on');
    if (on && getComputedStyle(dots).display !== 'none') {
      dots.scrollTo({ left: on.offsetLeft - dots.clientWidth / 2 + on.offsetWidth / 2, behavior: 'smooth' });
    }
  }

  function frame() {
    ticking = false;
    let a = 0;
    mks.forEach((m, i) => {
      const t = m.getBoundingClientRect().top;
      if (t - hh <= (vh - hh) * 0.4) a = i;
      if (i > 0) {
        const p = reduce.matches ? 0 : Math.min(1, Math.max(0, (vh - nb - t) / (vh - nb - hh)));
        secs[i - 1].style.setProperty('--p', p.toFixed(3));
      }
    });
    setActive(a);
    multis.forEach(stripe);
    if (bar) {
      const max = root.scrollHeight - vh;
      bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    }
  }

  // 아래 줄부터 먼저 두꺼워지며 위로 번지는 줄무늬 마스크
  function stripe(m) {
    const top = parseFloat(m.s.style.top) || 0;
    const q = Math.min(1, Math.max(0, (top - m.mk.getBoundingClientRect().top) / m.hold.offsetHeight));
    let t = Math.min(1, Math.max(0, (q - 0.15) / 0.7));
    if (reduce.matches) t = t < 0.5 ? 0 : 1;
    const h = m.b.offsetHeight, n = Math.ceil(h / STEP);
    const key = Math.round(t * 400) + ':' + h;
    if (key === m.last) return;
    m.last = key;
    const stops = [];
    for (let i = 0; i < n; i++) {
      const y = i * STEP, fromBottom = 1 - i / n;            // 0(위) → 1(아래)
      const local = Math.min(1, Math.max(0, t * 1.6 - (1 - fromBottom) * 0.6));
      const w = Math.round(local * STEP / 4) * 4;             // 4px 단위
      stops.push(`#000 ${y}px ${y + w}px`, `transparent ${y + w}px ${y + STEP}px`);
    }
    const mask = `linear-gradient(to bottom, ${stops.join(',')})`;
    m.b.style.webkitMaskImage = mask;
    m.b.style.maskImage = mask;
  }

  addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(frame); }
  }, { passive: true });
  addEventListener('resize', measure);
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(() => requestAnimationFrame(measure));
    secs.forEach(s => ro.observe(s));
  }
  if (d.fonts) d.fonts.ready.then(measure);

  // 등장 모션
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -24% 0px' });
  secs.forEach(s => io.observe(s));

  measure();
})();
