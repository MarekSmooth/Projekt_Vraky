// Jemné zobrazení sekcí při scrollu: z lehce ztlumeného stavu (opacity 0.35, posun 16 px) do plné viditelnosti.
// Bez JS nebo při prefers-reduced-motion je obsah vidět hned (styl v main.css platí jen s třídou .reveal-on).
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!reduce && 'IntersectionObserver' in window) {
  const items = [...document.querySelectorAll('[data-reveal]')];
  const show = el => el.classList.add('is-visible');

  // Sekce, které už jsou v okně nebo nad ním, se ukážou hned – bez čekání na observer
  const showInView = () => {
    for (const el of items) {
      if (el.getBoundingClientRect().top < window.innerHeight) show(el);
    }
  };

  showInView();
  document.documentElement.classList.add('reveal-on');

  // Ostatní se odhalí, jakmile se jejich horní okraj přiblíží ke spodní hraně okna
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      show(e.target);
      io.unobserve(e.target);
    }
  }, { threshold: 0, rootMargin: '0px 0px 10% 0px' });
  items.filter(el => !el.classList.contains('is-visible')).forEach(el => io.observe(el));

  window.addEventListener('resize', showInView, { passive: true });
}
