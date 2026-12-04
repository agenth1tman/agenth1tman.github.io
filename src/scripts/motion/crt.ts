// Noise tiles for the CRT layer and the channel flick, handed to CSS as custom
// properties (the animation itself is CSS transforms). They used to be drawn on
// a canvas at load, but encoding them cost up to ~600ms on the first page of a
// visit (more right after a page with a 3D set), so they are small fixed
// files now: public/crt/noise.png (sparse bone specks, ~7% of pixels lit, so
// dim text keeps its 4.5:1 contrast) and public/crt/static.png (dense grey).

export function initNoise(root: HTMLElement) {
  root.style.setProperty('--noise', 'url(/crt/noise.png)');
  root.style.setProperty('--static', 'url(/crt/static.png)');
}
