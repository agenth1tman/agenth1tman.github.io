// The shared stage, as the page sees it (main bundle, small): every set piece
// gets the one Stage from getStage(), so they share a canvas, a renderer and a
// GL context. The TV's frame-rate probe (dive.ts) decides for all of them:
// `stageVerdict` resolves true once the device passed (or a pass is
// remembered) and false if every piece should keep its poster.
import type { Stage } from './stage';
import { debug } from './tune';

let made: Promise<Stage | null> | null = null;
let live: Stage | null = null;
let dropped = false;
let settle!: (ok: boolean) => void;

/** Whether the 3D pieces run on this visit. Decided once. */
export const stageVerdict = new Promise<boolean>((resolve) => (settle = resolve));

export function decideStage(ok: boolean) {
  settle(ok && !dropped);
}

/** The shared stage, created on first call. Resolves null if WebGL will not start. */
export function getStage(): Promise<Stage | null> {
  made ??= import('./stage')
    .then(async ({ Stage }) => {
      if (dropped) return null;
      live = new Stage();
      // ?debug: hook the readout in before any piece allocates textures.
      if (debug) (await import('../debug')).watchStage(live);
      return live;
    })
    .catch((err) => {
      console.warn('The WebGL stage could not start; showing posters.', err);
      return null;
    });
  return made;
}

/** Free the GPU and remove the canvas for the rest of the visit. Every piece falls back to its poster. */
export function dropStage() {
  dropped = true;
  settle(false);
  live?.destroy();
  live = null;
}

/** The live stage's tier and pixel ratio, or null when there is none. */
export function stageInfo() {
  return live && !live.isLost ? { lite: live.lite, ratio: live.renderer.getPixelRatio() } : null;
}

/** Pause the 3D pieces while the page is leaving (the cut covers them), or resume. */
export function holdStage(on: boolean) {
  live?.hold(on);
}
