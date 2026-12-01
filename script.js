/* FANSE2027 — 스크롤 스택 · 머무는 구간 · 사진 전환 · 현재 주제 표시 · 등장 모션 */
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
  const clamp = v => Math.min(1, Math.max(0, v));

  // 섹션별 전환 대상. hold = 섹션 바로 뒤 머무는 구간, mk = 섹션 바로 앞 앵커
  const fx = secs.map(s => ({
    s, mk: s.previousElementSibling, hold: s.nextElementSibling,
    b: s.querySelector('.vis.multi .b'),
    blinds: s.querySelector('.blinds'),
    last: ''
  })).filter(m => m.b || m.blinds);

  const STEP = 24; // 가로 줄무늬 주기(px), 두께는 4px 단위
  let hh = 0, nb = 0, vh = 0, cur = -1, ticking = false;

  function measure() {
    const cs = getComputedStyle(root);
    hh = parseFloat(cs.getPropertyValue('--hh')) || 0;
    nb = parseFloat(cs.getPropertyValue('--nb')) || 0;
    vh = innerHeight;
    const avail = vh - nb;
    // 화면보다 긴 섹션은 끝까지 읽힌 뒤 고정
    secs.forEach(s => {
      const h = s.offsetHeight;
      s.style.top = (h > avail - hh ? avail - h : hh) + 'px';
    });
    // 기둥 개수 = 현재 그리드 컬럼 × 2
    const n = parseInt(cs.getPropertyValue('--n')) || 8;
    fx.forEach(m => {
      if (m.blinds && m.blinds.children.length !== n) {
        m.blinds.innerHTML = '<i></i>'.repeat(n);
        m.last = '';
      }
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

  // 섹션이 고정된 뒤 머무는 구간을 얼마나 지났는지 → 0~1
  function progress(m) {
    const top = parseFloat(m.s.style.top) || 0;
    const len = m.hold.offsetHeight;
    if (!len) return 0;
    let t = clamp(((top - m.mk.getBoundingClientRect().top) / len - 0.15) / 0.7);
    if (reduce.matches) t = t < 0.5 ? 0 : 1;
    return t;
  }

  // 가로 줄무늬: 아래 줄부터 두꺼워지며 두 번째 사진을 드러냄
  function stripes(m, t) {
    const h = m.b.offsetHeight, n = Math.ceil(h / STEP);
    const key = Math.round(t * 400) + ':' + h;
    if (key === m.last) return;
    m.last = key;
    const stops = [];
    for (let i = 0; i < n; i++) {
      const y = i * STEP;
      const local = clamp(t * 1.6 - (i / n) * 0.6);
      const w = Math.round(local * STEP / 4) * 4;
      stops.push(`#000 ${y}px ${y + w}px`, `transparent ${y + w}px ${y + STEP}px`);
    }
    const mask = `linear-gradient(to bottom, ${stops.join(',')})`;
    m.b.style.webkitMaskImage = mask;
    m.b.style.maskImage = mask;
  }

  // 세로 기둥: 2장이면 닫혔다(왼→오) 열리며(왼→오) 사진 교체, 1장이면 열리며 사진 공개
  function pillars(m, t) {
    const bars = m.blinds.children, n = bars.length;
    const key = Math.round(t * 400) + ':' + n;
    if (key === m.last || !n) return;
    m.last = key;
    let phase, closing;
    if (m.b) {
      closing = t < 0.5;
      phase = closing ? t / 0.5 : (t - 0.5) / 0.5;
      m.b.classList.toggle('on', !closing);
    } else {
      closing = false; phase = t;
    }
    m.blinds.style.setProperty('--og', closing ? 'left' : 'right');
    for (let i = 0; i < n; i++) {
      const local = clamp(phase * 1.6 - (i / Math.max(1, n - 1)) * 0.6);
      bars[i].style.setProperty('--s', (closing ? local : 1 - local).toFixed(3));
    }
  }

  function frame() {
    ticking = false;
    let a = 0;
    mks.forEach((m, i) => {
      const t = m.getBoundingClientRect().top;
      if (t - hh <= (vh - hh) * 0.4) a = i;
      if (i > 0) {
        const p = reduce.matches ? 0 : clamp((vh - nb - t) / (vh - nb - hh));
        secs[i - 1].style.setProperty('--p', p.toFixed(3));
      }
    });
    setActive(a);
    fx.forEach(m => {
      const t = progress(m);
      m.blinds ? pillars(m, t) : stripes(m, t);
    });
    if (bar) {
      const max = root.scrollHeight - vh;
      bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    }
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
