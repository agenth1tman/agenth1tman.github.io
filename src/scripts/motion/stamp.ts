// Stamp slam: the stamp drops onto the paper with a small overshoot. The
// dossier runs the full sequence: CLASSIFIED, struck out, then DECLASSIFIED.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

type Hit = () => void;

function slam(el: Element, onHit?: Hit) {
  return gsap.fromTo(
    el,
    { scale: 1.7, opacity: 0 },
    { scale: 1, opacity: 1, duration: 0.18, ease: 'back.out(2.2)', onComplete: onHit },
  );
}

/** A nudge on the paper underneath, as if the stamp hit it. */
function jolt(paper: Element | null) {
  if (paper) gsap.fromTo(paper, { y: 3 }, { y: 0, duration: 0.28, ease: 'power3.out', clearProps: 'transform' });
}

export function stampDossier(container: HTMLElement, { onHit, onStrike }: { onHit?: Hit; onStrike?: Hit } = {}) {
  const [voided, stamp] = container.querySelectorAll<HTMLElement>('.stamp');
  const strike = voided?.querySelector<HTMLElement>('.stamp__strike');
  if (!voided || !stamp || !strike) return;
  const paper = container.closest('.sheet');

  gsap.set([voided, stamp], { opacity: 0 });
  gsap.set(strike, { scaleX: 0 });

  const tl = gsap
    .timeline({ paused: true })
    .add(slam(voided, () => (onHit?.(), jolt(paper))))
    .to(strike, { scaleX: 1, duration: 0.24, ease: 'power2.inOut', onStart: onStrike }, '+=0.35')
    .to(voided, { opacity: 0.75, duration: 0.2 }, '<')
    .add(slam(stamp, () => (onHit?.(), jolt(paper))), '+=0.25');

  ScrollTrigger.create({ trigger: container, start: 'top 72%', once: true, onEnter: () => void tl.play() });
}

export function stampSeal(seal: Element, { onHit }: { onHit?: Hit } = {}) {
  gsap.set(seal, { opacity: 0 });
  const paper = seal.closest('.citation');
  ScrollTrigger.create({
    trigger: seal,
    start: 'top 78%',
    once: true,
    onEnter: () => {
      gsap.fromTo(
        seal,
        { scale: 1.6, rotate: -20, opacity: 0 },
        {
          scale: 1,
          rotate: -8,
          opacity: 1,
          duration: 0.2,
          ease: 'back.out(2.2)',
          onComplete: () => (onHit?.(), jolt(paper)),
        },
      );
    },
  });
}
