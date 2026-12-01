// Presentation only: leave forms, account screens and their state untouched.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => reduced.matches || document.documentElement.dataset.motion === 'reduced';
  let main, observer, stopFlow = () => {};
  const reveal = el => { el.classList.add('motion-shown', 'visible'); observer?.unobserve(el); };
  function prepare() {
    const next = document.getElementById('main');
    if (!next || next === main) return;
    observer?.disconnect();
    stopFlow();
    main = next;
    if (/^#\/(book|member|studio|login|confirmation)(\/|$)/.test(location.hash)) return;
    const targets = [...main.querySelectorAll('.reveal,.section-head h2,.page-head h1,.rouge-copy h1,.rouge-copy .lead,.rouge-copy .hero-actions,.story-split>div>h2')];
    observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting) reveal(entry.target); });
    }, {threshold: .08, rootMargin: '0px 0px -24px 0px'}) : null;
    targets.forEach(el => {
      if (el.closest('form,.modal') || el.offsetHeight > innerHeight * 1.3) return;
      el.classList.add('editorial-reveal');
      const siblings = [...el.parentElement.children].filter(e => targets.includes(e));
      el.style.setProperty('--arrival-delay', `${Math.min(siblings.indexOf(el), 3) * 85}ms`);
      if (still() || !observer) reveal(el); else observer.observe(el);
    });
    // Keep every section in document flow; only the photographic layer drifts.
    if (main.querySelector(':scope>.rouge-hero')) {
      const sections = [...main.children].filter(el => el.matches('.home-paths,.home-packages,.signature-people,.home-journal'));
      const studio = document.querySelector('#app>.studio-visits');
      if (studio) sections.push(studio);
      const arrivals = new IntersectionObserver(entries => entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('section-arrived');
          arrivals.unobserve(entry.target);
        }
      }), {threshold:0, rootMargin:'0px 0px -36px 0px'});
      sections.forEach(el => { el.classList.add('section-flow'); if (still()) el.classList.add('section-arrived'); else arrivals.observe(el); });
      const photos = [...main.querySelectorAll('.rouge-hero-image img,.path-image img,.story-photo img,.essay-image img')];
      photos.forEach(el => el.classList.add('flow-photo'));
      let frame;
      const paint = () => {
        frame = null;
        photos.forEach(photo => {
          const rect = photo.parentElement.getBoundingClientRect();
          const offset = still() ? 0 : Math.max(-18, Math.min(18, (innerHeight / 2 - rect.top - rect.height / 2) * .035));
          photo.style.setProperty('--photo-drift', `${offset.toFixed(2)}px`);
        });
        if (still()) sections.forEach(el => el.classList.add('section-arrived'));
      };
      const schedule = () => { if (!frame) frame = requestAnimationFrame(paint); };
      addEventListener('scroll', schedule, {passive:true});
      addEventListener('resize', schedule);
      reduced.addEventListener('change', schedule);
      const preference = new MutationObserver(schedule);
      preference.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion']});
      paint();
      stopFlow = () => { arrivals.disconnect(); preference.disconnect(); cancelAnimationFrame(frame); removeEventListener('scroll',schedule); removeEventListener('resize',schedule); reduced.removeEventListener('change',schedule); sections.forEach(el => el.classList.remove('section-flow','section-arrived')); photos.forEach(el => { el.classList.remove('flow-photo'); el.style.removeProperty('--photo-drift'); }); };
    }
  }
  new MutationObserver(prepare).observe(document.getElementById('app'), {childList:true});
  reduced.addEventListener('change', () => { if (still()) main?.querySelectorAll('.editorial-reveal').forEach(reveal); });
  new MutationObserver(() => { if (still()) main?.querySelectorAll('.editorial-reveal').forEach(reveal); }).observe(document.documentElement,{attributes:true,attributeFilter:['data-motion']});
  prepare();
})();
