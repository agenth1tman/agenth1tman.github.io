// The 404's test card: the set scans the channels and finds nothing on this
// one. Point at or tap the card to scan again (with a burst of static through
// the flash limiter). Reduced motion shows the result straight away.
import { flick } from './motion/flick';
import { reduced } from './motion/env';
import { sound } from './sound/engine';

const pad = (n: number) => String(n).padStart(2, '0');

export function initNoSignal() {
  const card = document.querySelector<HTMLElement>('[data-nosignal]');
  const ch = card?.querySelector<HTMLElement>('[data-nosignal-ch]');
  const state = card?.querySelector<HTMLElement>('[data-nosignal-state]');
  if (!card || !ch || !state || reduced) return;

  let timer = 0;
  const scan = () => {
    clearInterval(timer);
    flick(card, { strength: 0.3, onFlick: () => sound.play('static') });
    state.textContent = 'Searching';
    let n = 0;
    // About 12 channels a second (the grain's rhythm), for two seconds.
    timer = window.setInterval(() => {
      n += 1;
      ch.textContent = `CH ${pad(1 + Math.floor(Math.random() * 99))}`;
      if (n % 4 === 0) state.textContent = `Searching${'.'.repeat((n / 4) % 4)}`;
      if (n < 24) return;
      clearInterval(timer);
      ch.textContent = 'CH 404';
      state.textContent = 'No carrier';
    }, 1000 / 12);
  };
  scan();
  card.addEventListener('click', scan);
}
