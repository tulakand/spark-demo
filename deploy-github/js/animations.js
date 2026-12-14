/* =============================================================================
   Spark Apparel — Pemicu animasi (CSS + IntersectionObserver, tanpa library)
   ============================================================================= */
(function () {
  const reduceMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const supportsIO = 'IntersectionObserver' in window;

  let revealObserver = null;
  let scrollTicking = false;
  const observed = new WeakSet();

  const REVEAL_SELECTOR = [
    'h1:not(.hero-anim)',
    'h2',
    'blockquote',
    '.group',
    '#cara-order .grid > div',
    '#tentang-kami .grid > div',
    '#lokasi .max-w-7xl > *'
  ].join(',');

  function bindNav() {
    const nav = document.querySelector('nav');
    if (nav) {
      const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 10);
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }

    document.querySelectorAll('nav a').forEach((link) => {
      if (link.className && String(link.className).includes('uppercase')) {
        link.classList.add('nav-anim-link');
      }
    });
  }

  function scan() {
    if (reduceMotion || !supportsIO) return;

    if (!revealObserver) {
      revealObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    }

    const elements = Array.from(document.querySelectorAll(REVEAL_SELECTOR));
    const perParent = new Map();

    elements.forEach((el) => {
      if (observed.has(el)) return;
      if (el.closest('.hero-anim')) return;
      if (el.matches('h2') && el.closest('.group')) return;

      observed.add(el);
      el.classList.add('reveal');

      const parent = el.parentElement || document.body;
      const index = perParent.get(parent) || 0;
      perParent.set(parent, index + 1);
      el.style.setProperty('--reveal-delay', Math.min(index, 6) * 70 + 'ms');

      revealObserver.observe(el);
    });

    revealPassed();
  }

  // Cadangan agar elemen yang "terlewati" saat scroll cepat / lompat anchor
  // tetap muncul (tidak tertinggal transparan).
  function revealPassed() {
    const vh = window.innerHeight || document.documentElement.clientHeight;
    document.querySelectorAll('.reveal:not(.is-visible)').forEach((el) => {
      if (el.getBoundingClientRect().top < vh * 0.92) {
        el.classList.add('is-visible');
        if (revealObserver) revealObserver.unobserve(el);
      }
    });
    scrollTicking = false;
  }

  function onScrollReveal() {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(revealPassed);
  }

  function animateCounter(el) {
    const target = Number(el.dataset.count) || 0;
    if (reduceMotion) {
      el.textContent = target.toLocaleString('id-ID');
      return;
    }

    const duration = 1200;
    const start = performance.now();

    function tick(now) {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(target * eased).toLocaleString('id-ID');
      if (progress < 1) requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  }

  function initCounters() {
    const counters = document.querySelectorAll('[data-count]');
    if (!counters.length) return;

    if (reduceMotion || !supportsIO) {
      counters.forEach(animateCounter);
      return;
    }

    const counterObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animateCounter(entry.target);
          counterObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.5 });

    counters.forEach((counter) => counterObserver.observe(counter));
  }

  function start() {
    bindNav();
    scan();
    initCounters();
    window.addEventListener('scroll', onScrollReveal, { passive: true });
    revealPassed();
  }

  window.SparkReveal = { scan };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
