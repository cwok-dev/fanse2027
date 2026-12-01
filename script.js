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

  /* ───────── 장면 단위 이동 ─────────
     휠·스와이프·키보드 입력이 일정량을 넘으면 다음/이전 장면으로 한 번에 이동.
     장면 = 각 주제가 고정된 위치 (+ 사진 전환이 있는 주제는 전환 완료 위치) */
  const DUR = 900, WHEEL = 30, SWIPE = 48, QUIET = 160;
  let anim = 0, acc = 0, lastWheel = 0;

  function stops() {
    const out = [];
    secs.forEach(s => {
      const mk = s.previousElementSibling, hold = s.nextElementSibling;
      const my = mk.getBoundingClientRect().top + scrollY;
      const st = parseFloat(s.style.top) || 0;
      out.push(my - hh);                       // 주제 시작
      if (st < hh) out.push(my - st);          // 화면보다 긴 주제: 끝까지 보이는 위치
      if (hold && hold.classList.contains('x')) out.push(my - st + hold.offsetHeight * 0.85); // 전환 완료
    });
    const max = root.scrollHeight - vh;
    return [...new Set(out.map(y => Math.round(Math.min(max, Math.max(0, y)))))].sort((a, b) => a - b);
  }

  const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  function go(y) {
    const from = scrollY, dist = y - from;
    if (Math.abs(dist) < 2) return;
    if (reduce.matches) { scrollTo(0, y); return; }
    const t0 = performance.now(), id = ++anim;
    (function step(now) {
      if (id !== anim) return;
      const k = Math.min(1, (now - t0) / DUR);
      scrollTo(0, from + dist * ease(k));
      if (k < 1) requestAnimationFrame(step); else anim = 0;
    })(t0);
  }
  function move(dir) {
    const list = stops(), y = scrollY;
    const next = dir > 0 ? list.find(v => v > y + 2) : [...list].reverse().find(v => v < y - 2);
    if (next !== undefined) go(next);
  }
  const busy = () => anim !== 0;

  addEventListener('wheel', e => {
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;   // 확대·가로 스크롤은 통과
    e.preventDefault();
    const now = performance.now(), gap = now - lastWheel;
    lastWheel = now;
    if (busy() || gap < QUIET && acc === null) return;                   // 이동 중·관성 꼬리 무시
    if (gap > QUIET) acc = 0;
    acc += e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    if (Math.abs(acc) >= WHEEL) { move(Math.sign(acc)); acc = null; }
  }, { passive: false });

  let ty = null;
  addEventListener('touchstart', e => {
    ty = e.target.closest('.dots') ? null : e.touches[0].clientY;
  }, { passive: true });
  addEventListener('touchmove', e => { if (ty !== null) e.preventDefault(); }, { passive: false });
  addEventListener('touchend', e => {
    if (ty === null) return;
    const dy = ty - e.changedTouches[0].clientY;
    ty = null;
    if (!busy() && Math.abs(dy) >= SWIPE) move(Math.sign(dy));
  }, { passive: true });

  addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key;
    let dir = 0;
    if (k === 'ArrowDown' || k === 'PageDown' || (k === ' ' && !e.shiftKey)) dir = 1;
    else if (k === 'ArrowUp' || k === 'PageUp' || (k === ' ' && e.shiftKey)) dir = -1;
    else if (k === 'Home') { e.preventDefault(); go(0); return; }
    else if (k === 'End') { e.preventDefault(); go(root.scrollHeight - vh); return; }
    if (!dir) return;
    e.preventDefault();
    if (!busy()) move(dir);
  });

  // 목차·번호 클릭도 같은 이동으로
  d.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const mk = d.getElementById(a.getAttribute('href').slice(1));
    if (!mk || !mk.classList.contains('mk')) return;
    e.preventDefault();
    go(Math.max(0, Math.round(mk.getBoundingClientRect().top + scrollY - hh)));
    history.replaceState(null, '', a.getAttribute('href'));
  });

  // 등장 모션
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -24% 0px' });
  secs.forEach(s => io.observe(s));

  measure();
})();
