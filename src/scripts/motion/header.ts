// The top bar is clear while the TV scene fills the view (or at the very top
// of other pages), so nothing sits over the picture. Past it, the bar's ground
// fades in and a red scan line runs once along its edge. Scrolling down hides
// it; a small scroll up brings it back.
export function initHeader() {
  const root = document.documentElement;
  const header = document.querySelector<HTMLElement>('.site-header');
  if (!header) return;
  const track = document.querySelector<HTMLElement>('[data-dive]');
  let limit = 8;
  const measure = () => {
    limit = track && root.classList.contains('has-dive') ? track.getBoundingClientRect().bottom + scrollY - header.offsetHeight * 2 : 8;
  };
  measure();
  addEventListener('resize', measure);
  document.fonts?.ready.then(measure);

  let lastY = scrollY;
  const hide = (on: boolean) => root.classList.toggle('header-hidden', on);
  let clear: boolean | null = null;
  const update = () => {
    const next = scrollY < limit;
    if (next === clear) return;
    const first = clear === null;
    clear = next;
    root.classList.toggle('header-clear', next);
    // The scan line plays each time the bar comes in (not on the first paint).
    root.classList.remove('header-in');
    if (!next && !first) {
      void header.offsetWidth;
      root.classList.add('header-in');
      // Leaving the TV downward, the bar stays out of the way, so the Subject
      // file's name comes in on a clear top; a scroll up brings it back.
      if (scrollY > lastY) hide(true);
    }
  };
  update();
  addEventListener('scroll', update, { passive: true });

  // Out of the way while you read down the page; back the moment you scroll
  // up even a little (or reach the top). Focus inside it brings it back too.
  let travel = 0;
  let holdUntil = 0;
  // A teleport lands with one big jump: keep the bar in view through it.
  addEventListener('header:show', () => {
    holdUntil = performance.now() + 700;
    travel = 0;
    hide(false);
  });
  addEventListener(
    'scroll',
    () => {
      const y = scrollY;
      const dy = y - lastY;
      lastY = y;
      if (clear || y < header.offsetHeight * 2 || performance.now() < holdUntil) {
        travel = 0;
        return hide(false);
      }
      // Count travel in one direction; a reversal starts the count again.
      travel = Math.sign(dy) === Math.sign(travel) ? travel + dy : dy;
      if (travel > 24) hide(true);
      else if (travel < -6) hide(false);
    },
    { passive: true },
  );
  header.addEventListener('focusin', () => hide(false));
}
