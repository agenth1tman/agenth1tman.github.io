// The location readout calls in the deployment: press the coordinates and a
// British voice says "Agent deployed in… Lahore." It is the browser's own
// speech (no audio file), so the voice is whichever British English voice the
// device has. A press is the request, so it speaks even with the site's sound off.
import { gsap } from 'gsap';
import { reduced } from './motion/env';
import { scrambleTo } from './motion/decrypt';
import { hudReadout } from './motion/hud';
import { sound } from './sound/engine';
import { site } from '../data/site';

// Male British voices first (they read as an operator), then any British voice.
const PREFERRED = [/daniel/i, /uk english male/i, /george/i, /ryan/i, /arthur/i, /oliver/i, /thomas/i];

function britishVoice() {
  const voices = speechSynthesis.getVoices();
  const gb = voices.filter((v) => /^en[-_]GB/i.test(v.lang));
  for (const re of PREFERRED) {
    const v = gb.find((x) => re.test(x.name));
    if (v) return v;
  }
  return gb[0] ?? voices.find((v) => /^en/i.test(v.lang)) ?? null;
}

// Chrome can drop an utterance's end event if nothing holds on to it.
let speaking: SpeechSynthesisUtterance | null = null;

function say(text: string, voice: SpeechSynthesisVoice | null, onEnd?: () => void) {
  const u = new SpeechSynthesisUtterance(text);
  speaking = u;
  if (voice) u.voice = voice;
  u.lang = voice?.lang ?? 'en-GB';
  u.rate = 0.9;
  u.pitch = 0.82;
  u.onend = u.onerror = () => {
    if (speaking === u) speaking = null;
    onEnd?.();
  };
  speechSynthesis.speak(u);
}

export function initDeployCall() {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-deploy]')];
  if (!buttons.length) return;
  const speech = 'speechSynthesis' in window;
  // Chrome lists its voices only after asking once.
  if (speech) speechSynthesis.getVoices();

  let busy = false;
  let call = 0;
  for (const btn of buttons) {
    const text = btn.querySelector<HTMLElement>('[data-deploy-text]');
    btn.addEventListener('click', () => {
      if (busy) return;
      busy = true;
      const id = ++call;
      btn.classList.add('is-calling');
      hudReadout(`Agent deployed — ${site.city}`);
      if (sound.on) sound.play('squelch');
      if (text && !reduced) scrambleTo(text, 'AGENT DEPLOYED');

      const done = () => {
        if (id !== call || !busy) return;
        busy = false;
        btn.classList.remove('is-calling');
        hudReadout(null);
        if (text) {
          if (reduced) text.textContent = site.readout;
          else scrambleTo(text, site.readout);
        }
      };
      if (!speech) return void gsap.delayedCall(1.8, done);

      // Two lines with a held breath between them: "Agent deployed in…" "Lahore."
      speechSynthesis.cancel();
      const voice = britishVoice();
      say('Agent deployed in', voice, () => {
        window.setTimeout(() => say(`${site.city}.`, voice, done), 380);
      });
      // If the device never reports the end, don't leave the button stuck.
      window.setTimeout(done, 6000);
    });
  }
}
