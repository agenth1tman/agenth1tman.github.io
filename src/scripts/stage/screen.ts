// What the TV shows: the subject readout drawn into a canvas in Departure Mono,
// and the tube itself as a shader: HDR phosphor (the lens bloom picks it up),
// scanlines, the shadow mask, ghosting, curvature, the power-on line, static,
// and the dusty glass with the lamp reflected in it.
import { CanvasTexture, ShaderMaterial, LinearFilter, SRGBColorSpace } from 'three';

const W = 1024;
const H = 768;

export const SCREEN_LINES = ['SUBJECT: UMER SHAHID', 'STATUS: BUILDING'];

/** The picture on the tube. `typed` is how many characters of the readout show. */
export class ScreenPicture {
  readonly texture: CanvasTexture;
  private ctx: CanvasRenderingContext2D;
  private typed = -1;
  private cursor = true;
  readonly total = SCREEN_LINES.join('').length;

  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    this.ctx = canvas.getContext('2d')!;
    this.texture = new CanvasTexture(canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.minFilter = LinearFilter;
    this.texture.generateMipmaps = false;
    this.draw(this.total, true);
  }

  /** Redraw only when something visible changed (each redraw is a texture upload). */
  draw(typed: number, cursor: boolean) {
    typed = Math.max(0, Math.min(this.total, Math.floor(typed)));
    if (typed === this.typed && cursor === this.cursor) return;
    this.typed = typed;
    this.cursor = cursor;

    const c = this.ctx;
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
    c.textBaseline = 'top';
    const left = 110;

    // Corner chrome: channel and location, amber like the HUD.
    c.font = '33px "Departure Mono", monospace';
    c.fillStyle = '#d9a441';
    c.fillText('CH 01', left, 100);
    const loc = 'LHR 31.52N 74.35E';
    c.fillText(loc, W - left - c.measureText(loc).width, 100);

    // The readout, typed in.
    c.font = '66px "Departure Mono", monospace';
    c.fillStyle = '#e8e6df';
    let rest = typed;
    let y = 316;
    let end = { x: left, y };
    for (const line of SCREEN_LINES) {
      const shown = line.slice(0, Math.max(0, rest));
      rest -= line.length;
      c.fillText(shown, left, y);
      end = { x: left + c.measureText(shown).width, y };
      if (rest <= 0) break;
      y += 94;
    }
    if (cursor) c.fillRect(end.x + 10, end.y + 2, 36, 60);

    c.fillStyle = 'rgba(232,230,223,0.5)';
    c.fillRect(left, H - 158, W - left * 2, 3);
    c.font = '33px "Departure Mono", monospace';
    c.fillText('FILE 0001 / EYES ONLY', left, H - 136);
    this.texture.needsUpdate = true;
  }
}

/** The glass. Unlit: the tube makes its own light. Output is linear HDR. */
export function screenMaterial(picture: CanvasTexture, size: { w: number; h: number; r: number; bow: number }) {
  return new ShaderMaterial({
    uniforms: {
      uPicture: { value: picture },
      uSize: { value: [size.w, size.h] },
      uShape: { value: [size.r, size.bow] },
      uTime: { value: 0 },
      uLine: { value: 1 }, // power-on: horizontal extent of the scan line, 0..1
      uOpen: { value: 1 }, // power-on: how far the picture has opened from the line, 0..1
      uOn: { value: 1 }, // 0 = tube dark, 1 = lit
      uStatic: { value: 0 },
      uDive: { value: 0 }, // 0..1 as the camera nears the glass
      uLamp: { value: 1 }, // the hanging lamp's brightness, for its reflection
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uPicture;
      uniform vec2 uSize, uShape;
      uniform float uTime, uLine, uOpen, uOn, uStatic, uDive, uLamp;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }

      // The "TV shape": a rounded rectangle whose sides bow out a little.
      float tvShape(vec2 p, vec2 b, float r, float bow) {
        vec2 t = p / b;
        b.x += bow * (1.0 - t.y * t.y);
        b.y += bow * (1.0 - t.x * t.x);
        vec2 q = abs(p) - b + r;
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
      }

      vec3 picture(vec2 uv) {
        vec2 px = 1.0 / vec2(1024.0, 768.0);
        vec3 c = texture2D(uPicture, uv).rgb;
        // Ghost: a faint echo to the right, like a long cable run.
        c += texture2D(uPicture, uv - vec2(9.0, 0.0) * px).rgb * 0.14;
        // Phosphor spread.
        vec3 b = texture2D(uPicture, uv + vec2(2.5, 0.0) * px).rgb + texture2D(uPicture, uv - vec2(2.5, 0.0) * px).rgb
               + texture2D(uPicture, uv + vec2(0.0, 2.5) * px).rgb + texture2D(uPicture, uv - vec2(0.0, 2.5) * px).rgb;
        return c + b * 0.12;
      }

      void main() {
        vec2 p = (vUv - 0.5) * uSize;
        float edge = tvShape(p, uSize * 0.5 - 0.012, uShape.x, uShape.y);
        if (edge > 0.0) { gl_FragColor = vec4(0.002, 0.002, 0.002, 1.0); return; }

        vec2 c = vUv - 0.5;
        vec2 uv = 0.5 + c * (1.0 + 0.3 * dot(c, c)) * 0.96;

        // Power-on: the picture opens vertically out of one bright line.
        float open = max(uOpen, 0.002);
        vec2 sUv = vec2(uv.x, 0.5 + (uv.y - 0.5) / open);
        float band = smoothstep(open * 0.5 + 0.004, open * 0.5, abs(uv.y - 0.5))
                   * smoothstep(uLine * 0.5 + 0.01, uLine * 0.5, abs(uv.x - 0.5));

        // Horizontal hold: a faint wobble, and a slow interference bar rolling up.
        float row = floor(sUv.y * 260.0);
        float jit = (hash(vec2(row, floor(uTime * 20.0))) - 0.5) * 0.0016;
        float bar = smoothstep(0.0, 0.08, 0.08 - abs(fract(sUv.y * 0.6 + uTime * 0.07) - 0.5));
        jit += bar * 0.002 * sin(sUv.y * 90.0 + uTime * 30.0);

        vec3 col = vec3(0.0);
        if (sUv.y > 0.0 && sUv.y < 1.0) col = picture(vec2(sUv.x + jit, sUv.y));
        col = pow(max(col, 0.0), vec3(1.15)) * 2.0;            // phosphor in HDR: the bloom catches it
        col += vec3(0.010, 0.014, 0.013) * (1.0 + bar * 0.6);   // the raster's own glow

        // Scanlines, and up close the shadow mask's red, green and blue stripes.
        float scan = 0.72 + 0.28 * sin(sUv.y * 260.0 * 6.2832);
        col *= scan;
        float stripe = mod(floor(vUv.x * 1024.0 * mix(1.0, 0.5, uDive)), 3.0);
        vec3 mask = vec3(stripe == 0.0 ? 1.0 : 0.62, stripe == 1.0 ? 1.0 : 0.62, stripe == 2.0 ? 1.0 : 0.62);
        col *= mix(vec3(1.0), mask, 0.35 + 0.5 * uDive);
        col *= 0.975 + 0.025 * sin(uTime * 59.0);   // flicker: a few percent, never a flash

        // The line is white-hot while it is thin.
        float thin = 1.0 - smoothstep(0.02, 0.35, uOpen);
        col = mix(col, vec3(6.0, 5.9, 5.7), thin);

        // Static: snow.
        float n = hash(floor(vUv * vec2(300.0, 225.0)) + floor(uTime * 30.0) * 7.13);
        col = mix(col, vec3(n * n * 2.2), uStatic);

        float vig = smoothstep(0.78, 0.2, length(c * vec2(1.05, 1.2)));
        // Dim as the camera reaches the glass, so the hand-off to the page is low contrast.
        col *= mix(0.35, 1.0, vig) * band * uOn * mix(1.0, 0.5, uDive);

        // The glass: near-black grey-green, darker at the rim, with dust and smudges.
        float dust = vnoise(vUv * 180.0) * vnoise(vUv * 23.0 + 4.0);
        float smudge = vnoise(vUv * 6.0 + 2.0);
        vec3 glass = vec3(0.010, 0.013, 0.012) * mix(0.5, 1.0, vig);
        float fres = pow(1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0), 3.0);
        glass += vec3(0.03, 0.034, 0.036) * fres;
        // The lamp, reflected high on the curve of the glass.
        vec2 lp = c - vec2(-0.05, 0.36);
        float lamp = exp(-dot(lp * vec2(1.0, 1.6), lp * vec2(1.0, 1.6)) * 80.0) * 0.22
                   + exp(-dot(lp, lp) * 6.0) * 0.05;
        glass += vec3(1.0, 0.82, 0.6) * lamp * uLamp * (0.7 + 0.6 * smudge) * (1.0 - 0.8 * uDive);
        glass += vec3(0.05) * dust * (0.4 + uLamp * 0.6);
        col += glass;

        // Dark rim where the glass meets the bezel.
        col *= smoothstep(0.0, -0.03, edge) * 0.8 + 0.2;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}
