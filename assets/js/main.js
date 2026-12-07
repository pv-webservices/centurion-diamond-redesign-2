/* ============================================================
   CENTURION DIAMOND — motion system
   GSAP + ScrollTrigger + Lenis
   ============================================================ */
(function () {
  'use strict';

  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var MOBILE  = window.matchMedia('(max-width: 900px)').matches;

  gsap.registerPlugin(ScrollTrigger);
  if (window.SplitText) gsap.registerPlugin(SplitText);

  var yr = document.getElementById('yr');
  if (yr) yr.textContent = new Date().getFullYear();

  /* ---------------------------------------------- smooth scroll */
  var lenis = null;
  function initSmoothScroll() {
    if (REDUCED || typeof Lenis === 'undefined') return;
    lenis = new Lenis({
      duration: 1.15,
      easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); },
      smoothWheel: true,
      touchMultiplier: 1.7
    });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);
    window.lenis = lenis;

    document.querySelectorAll('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var id = a.getAttribute('href');
        if (id.length < 2) return;
        var t = document.querySelector(id);
        if (!t) return;
        e.preventDefault();
        /* next tick: a link in the mobile sheet first closes it, and closing
           restarts Lenis, which would cancel a scroll queued before it */
        setTimeout(function () {
          var to = navTarget(t);
          lenis.scrollTo(to, { offset: typeof to === 'number' ? 0 : -headerClearance(), duration: 1.4, force: true });
        }, 0);
      });
    });
  }

  /* ---------------------------------------------- where a chapter link lands
     A pinned chapter opens on ink (its light arrives with the scroll), and
     some overlap the chapter before them by a viewport, so the element's own
     top is a black frame. `data-nav-land` names the point in the chapter's
     own progress (0..1) where its opening is composed; links land there. */
  /* the inner pages' header turns solid once scrolled, so a section reached
     by an anchor starts below it rather than behind it */
  function headerClearance() {
    var hdr = document.getElementById('hdr');
    return document.body.classList.contains('pg') && hdr ? hdr.offsetHeight : 0;
  }

  function navTarget(t) {
    var land = parseFloat(t.getAttribute('data-nav-land'));
    if (isNaN(land) || REDUCED) return t;
    var st = ScrollTrigger.getAll().filter(function (s) { return s.trigger === t && s.pin; })[0];
    if (!st) return t;
    return Math.round(st.start + (st.end - st.start) * land);
  }

  /* ---------------------------------------------- custom cursor */
  function initCursor() {
    if (REDUCED || MOBILE || window.matchMedia('(hover: none)').matches) return;
    var cur = document.getElementById('cur');
    var x = gsap.quickTo(cur, 'x', { duration: 0.42, ease: 'power3' });
    var y = gsap.quickTo(cur, 'y', { duration: 0.42, ease: 'power3' });
    window.addEventListener('mousemove', function (e) {
      document.body.classList.add('has-cursor');
      x(e.clientX); y(e.clientY);
    }, { passive: true });

    document.querySelectorAll('a, button, .card').forEach(function (el) {
      el.addEventListener('mouseenter', function () {
        gsap.to(cur, { scale: 1.9, rotate: 45, duration: 0.5, ease: 'power3' });
      });
      el.addEventListener('mouseleave', function () {
        gsap.to(cur, { scale: 1, rotate: 0, duration: 0.5, ease: 'power3' });
      });
    });
  }


  /* ---------------------------------------------- preloader
     The facet count, then the Enter gate. Shown once per visit: coming back
     to the homepage from another page of the site opens straight onto it. */
  var ENTERED_KEY = 'cd-entered';
  function hasEntered() {
    try { return sessionStorage.getItem(ENTERED_KEY) === '1'; } catch (e) { return false; }
  }
  function markEntered() {
    try { sessionStorage.setItem(ENTERED_KEY, '1'); } catch (e) { /* private mode: the gate shows again next time */ }
  }
  function runPreloader(done) {
    var pre = document.getElementById('pre');
    if (!pre || !CD.runFacetPreloader) { done(); return; }
    if (hasEntered()) {
      pre.style.display = 'none';
      document.getElementById('curtain').style.display = 'none';
      done();
      return;
    }
    /* once the gate has faded (about a second), honour any #chapter link */
    CD.runFacetPreloader(done, REDUCED, function () { markEntered(); setTimeout(scrollToHash, 1000); });
  }

  /* a link from another page to a homepage chapter (index.html#cut) lands on
     it once the pins have measured themselves */
  function scrollToHash() {
    var t = location.hash.length > 1 && document.querySelector(location.hash);
    if (!t) return;
    ScrollTrigger.refresh();
    var to = navTarget(t);
    if (lenis) lenis.scrollTo(to, { offset: typeof to === 'number' ? 0 : -headerClearance(), immediate: true, force: true });
    else if (typeof to === 'number') window.scrollTo(0, to);
    else t.scrollIntoView();
  }

  /* hero lives in assets/js/hero/* — see CD.initHero */

  /* ---------------------------------------------- generic reveals */
  function initReveals() {
    var map = {
      up:    { opacity: 1, y: 0 },
      fade:  { opacity: 1 },
      left:  { opacity: 1, x: 0 },
      right: { opacity: 1, x: 0 },
      scale: { opacity: 1, scale: 1 },
      clip:  { clipPath: 'inset(0 0 0% 0)' }
    };
    // group siblings so they stagger together
    var groups = new Map();
    document.querySelectorAll('[data-anim]').forEach(function (el) {
      var p = el.parentElement;
      if (!groups.has(p)) groups.set(p, []);
      groups.get(p).push(el);
    });

    groups.forEach(function (els) {
      els.forEach(function (el, i) {
        var kind = el.getAttribute('data-anim');
        var to = Object.assign({
          duration: kind === 'clip' ? 1.25 : 1.05,
          ease: kind === 'clip' ? 'expo.inOut' : 'expo.out',
          delay: Math.min(i * 0.09, 0.45),
          scrollTrigger: { trigger: el, start: 'top 88%', once: true }
        }, map[kind] || map.up);
        gsap.to(el, to);
      });
    });
  }



  /* ---------------------------------------------- ghost text drift */
  function initGhost() {
    if (REDUCED) return;
    document.querySelectorAll('[data-ghost]').forEach(function (g, i) {
      gsap.fromTo(g,
        { xPercent: i % 2 ? 12 : -12 },
        {
          xPercent: i % 2 ? -12 : 12, ease: 'none',
          scrollTrigger: { trigger: g.parentElement, start: 'top bottom', end: 'bottom top', scrub: true }
        });
    });
  }

  /* ---------------------------------------------- marquee */
  function initMarquee() {
    var track = document.getElementById('marq');
    if (!track || REDUCED) return;
    var half = track.scrollWidth / 2;

    gsap.to(track, { x: -half, duration: 26, ease: 'none', repeat: -1 });
    // scroll velocity nudges the marquee
    gsap.to(track, {
      x: '-=' + half * 0.55, ease: 'none',
      scrollTrigger: { trigger: track.closest('.marq'), start: 'top bottom', end: 'bottom top', scrub: 1 }
    });
  }

  /* ---------------------------------------------- image parallax */
  function initParallax() {
    if (REDUCED) return;
    document.querySelectorAll('[data-parallax]').forEach(function (img) {
      gsap.fromTo(img, { yPercent: -8, scale: 1.14 }, {
        yPercent: 8, ease: 'none',
        scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });
  }

  /* ---------------------------------------------- stat counters */
  function initCounters() {
    document.querySelectorAll('[data-count]').forEach(function (el) {
      var target = parseFloat(el.getAttribute('data-count'));
      if (REDUCED) { el.textContent = target; return; }
      var o = { v: 0 };
      gsap.to(o, {
        v: target, duration: 2.1, ease: 'power2.out',
        onUpdate: function () { el.textContent = Math.round(o.v); },
        scrollTrigger: { trigger: el, start: 'top 86%', once: true }
      });
    });
  }

  /* ---------------------------------------------- video: play only in view
     `data-manual` opts a video out entirely: a scroll-scrubbed clip is
     seeked, never played, and an autoplay here would fight its engine for
     the playhead. */
  function initVideos() {
    document.querySelectorAll('video:not([data-manual])').forEach(function (v) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            if (v.preload === 'none') v.preload = 'auto';
            var p = v.play();
            if (p && p.catch) p.catch(function () {});
          } else { v.pause(); }
        });
      }, { threshold: 0.12 });
      io.observe(v);
    });
  }

  /* ---------------------------------------------- header menu
     Only the menu lives here — the header's progress-driven dimming is owned
     by CD.heroHeader so the two never fight over the same element. */
  function initHeader() {
    var btn = document.getElementById('navToggle');
    var sheet = document.getElementById('navSheet');
    if (!btn || !sheet) return;

    function setMenu(open) {
      btn.setAttribute('aria-expanded', String(open));
      sheet.classList.toggle('is-open', open);
      sheet.setAttribute('aria-hidden', String(!open));
      document.body.classList.toggle('is-locked', open);
      if (lenis) open ? lenis.stop() : lenis.start();
    }
    btn.addEventListener('click', function () {
      setMenu(sheet.getAttribute('aria-hidden') === 'true');
    });
    sheet.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { setMenu(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && sheet.classList.contains('is-open')) setMenu(false);
    });
  }

  /* ---------------------------------------------- boot */
  function start() {
    initSmoothScroll();
    initCursor();
    initReveals();
    initGhost();
    initMarquee();
    initParallax();
    initCounters();
    initVideos();
    initHeader();
    /* page order, so each pin measures after the ones above it */
    if (window.CD && CD.initJourney) CD.initJourney();
    if (window.CD && CD.initSparkle) CD.initSparkle();
    if (window.CD && CD.initStudy) CD.initStudy();
    if (window.CD && CD.initLight) CD.initLight();
    if (window.CD && CD.initPillars) CD.initPillars();
    if (window.CD && CD.initExclusive) CD.initExclusive();
    if (window.CD && CD.initDisplay) CD.initDisplay();
    if (window.CD && CD.initFinale) CD.initFinale();
    if (window.CD && CD.initPage) CD.initPage();       // retail / contact / store locator
    ScrollTrigger.refresh();
  }

  window.addEventListener('load', function () {
    start();
    runPreloader(function () {
      if (window.CD && CD.initHero) CD.initHero();
      if (!document.body.classList.contains('is-locked')) scrollToHash();
    });
  });

  var rt;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () { ScrollTrigger.refresh(); }, 220);
  });
})();
