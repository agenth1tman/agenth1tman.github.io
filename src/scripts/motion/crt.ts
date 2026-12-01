// Noise tiles for the CRT layer and the channel flick, drawn once at load and
// handed to CSS as custom properties. The animation itself is CSS transforms.

function tile(size: number, pixel: (v: number) => [number, number]) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const [lum, alpha] = pixel(Math.random());
    img.data[i] = img.data[i + 1] = img.data[i + 2] = lum;
    img.data[i + 3] = alpha;
  }
  ctx.putImageData(img, 0, 0);
  return `url(${canvas.toDataURL()})`;
}

export function initNoise(root: HTMLElement) {
  // Sparse bone specks: ~7% of pixels lit, averaging well under 1% white over
  // the page, so dim text keeps its 4.5:1 contrast.
  root.style.setProperty(
    '--noise',
    tile(128, (v) => [232, v > 0.93 ? Math.round(((v - 0.93) / 0.07) * 34) : 0]),
  );
  // Dense grey static for flicks.
  root.style.setProperty(
    '--static',
    tile(96, (v) => [Math.round(v * 255), 255]),
  );
}
