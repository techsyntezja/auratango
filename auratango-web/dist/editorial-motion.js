// Presentation only: leave forms, account screens and their state untouched.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => reduced.matches || document.documentElement.dataset.motion === 'reduced';
  let main, observer;
  const reveal = el => { el.classList.add('motion-shown', 'visible'); observer?.unobserve(el); };
  function prepare() {
    const next = document.getElementById('main');
    if (!next || next === main) return;
    observer?.disconnect();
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
  }
  new MutationObserver(prepare).observe(document.getElementById('app'), {childList:true});
  reduced.addEventListener('change', () => { if (still()) main?.querySelectorAll('.editorial-reveal').forEach(reveal); });
  new MutationObserver(() => { if (still()) main?.querySelectorAll('.editorial-reveal').forEach(reveal); }).observe(document.documentElement,{attributes:true,attributeFilter:['data-motion']});
  prepare();
})();
