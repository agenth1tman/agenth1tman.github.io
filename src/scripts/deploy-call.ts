// The location readout calls in the deployment: press the coordinates and the
// handler says, over the earpiece, "Agent deployed in…" and a field voice
// answers over the radio, "Lahore." A rendered clip
// (src/assets/audio/deployed.wav: Piper's British northern male voice for the
// handler, Windows' David voice for the reply, since Piper's voice cannot say
// "Lahore"; credited in public/audio/CREDITS.md), inlined in
// a chunk that loads when the pointer or focus first reaches the coordinates. It
// plays as ordinary media, so a press works with the site's sound off and on
// a phone in silent mode: the press is the request.
import { reduced } from './motion/env';
import { scrambleTo } from './motion/decrypt';
import { hudReadout } from './motion/hud';
import { sound } from './sound/engine';
import { site } from '../data/site';

let clip: Promise<string> | null = null;
const load = () => (clip ??= import('../assets/audio/deployed.wav?inline').then((m) => m.default));

export function initDeployCall() {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-deploy]')];
  if (!buttons.length) return;

  let busy = false;
  for (const btn of buttons) {
    const text = btn.querySelector<HTMLElement>('[data-deploy-text]');
    btn.addEventListener('pointerenter', () => void load(), { once: true });
    btn.addEventListener('focus', () => void load(), { once: true });
    btn.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      btn.classList.add('is-calling');
      hudReadout(`Agent deployed — ${site.city}`);
      if (sound.on) sound.play('squelch');
      if (text && !reduced) scrambleTo(text, 'AGENT DEPLOYED');

      const done = () => {
        if (!busy) return;
        busy = false;
        btn.classList.remove('is-calling');
        hudReadout(null);
        if (!text) return;
        if (reduced) text.textContent = site.readout;
        else scrambleTo(text, site.readout);
      };
      // If the clip can't load or play, the readout still comes back.
      const fallback = window.setTimeout(done, 4000);
      try {
        const audio = new Audio(await load());
        audio.volume = 0.9;
        audio.addEventListener('ended', () => {
          clearTimeout(fallback);
          window.setTimeout(done, 300);
        });
        await audio.play();
      } catch {
        /* the timeout puts it back */
      }
    });
  }
}
