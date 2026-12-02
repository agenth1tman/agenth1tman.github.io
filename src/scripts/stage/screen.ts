// What the TV shows: the subject readout drawn into a canvas in Departure Mono,
// and the tube itself as a shader: HDR phosphor (the lens bloom picks it up),
// scanlines, the shadow mask, ghosting, curvature, the power-on line, static,
// and the dusty glass with the lamp reflected in it.
import { CanvasTexture, ShaderMaterial, LinearFilter, SRGBColorSpace, Vector3, Vector4, type Texture } from 'three';

const W = 1024;
const H = 768;

export const SCREEN_LINES = ['SUBJECT: UMER SHAHID', 'STATUS: BUILDING'];

/** One project on CH 02: its op code and title. */
export type OpLine = [code: string, title: string];

/** How many channels the dial steps through. */
export const CHANNELS = 4;

/**
 * The picture on the tube. CH 01 is the subject readout (typed in; `typed` is
 * how many characters show), CH 02 the operations on file, CH 03 colour bars,
 * CH 04 no signal (the shader adds the snow).
 */
export class ScreenPicture {
  readonly texture: CanvasTexture;
  /**
   * Where the text cursor sits, in the texture's UV (x0, y0, x1, y1). The
   * shader draws it, so its blink costs no redraw (none when there is no cursor).
   */
  readonly cursor = new Vector4(2, 2, 2, 2);
  private ctx: CanvasRenderingContext2D;
  private typed = -1;
  private channel = -1;
  readonly total = SCREEN_LINES.join('').length;

  constructor(private ops: OpLine[] = []) {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    // A canvas kept in main memory: on many Android GPUs, uploading a
    // GPU-drawn canvas into WebGL stalls the page while it is read back.
    this.ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    this.texture = new CanvasTexture(canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.minFilter = LinearFilter;
    this.texture.generateMipmaps = false;
    this.draw(this.total, 0);
  }

  /** Redraw only when something visible changed (each redraw is a texture upload). */
  draw(typed: number, channel: number) {
    typed = Math.max(0, Math.min(this.total, Math.floor(typed)));
    if (typed === this.typed && channel === this.channel) return;
    this.typed = typed;
    this.channel = channel;
    this.cursor.set(2, 2, 2, 2);

    const c = this.ctx;
    const left = 110;
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
    c.textBaseline = 'top';

    if (channel === 2) this.bars();
    else {
      // Corner chrome: channel and location, amber like the HUD.
      c.font = '33px "Departure Mono", monospace';
      c.fillStyle = '#d9a441';
      c.fillText(`CH 0${channel + 1}`, left, 100);
      const loc = 'LHR 31.52N 74.35E';
      c.fillText(loc, W - left - c.measureText(loc).width, 100);
    }
    if (channel === 0) this.readout(left, typed);
    if (channel === 1) this.operations(left);
    if (channel === 3) {
      c.font = '66px "Departure Mono", monospace';
      c.fillStyle = '#e8e6df';
      const t = 'NO SIGNAL';
      c.fillText(t, (W - c.measureText(t).width) / 2, H / 2 - 33);
    }
    if (channel !== 2) {
      c.fillStyle = 'rgba(232,230,223,0.5)';
      c.fillRect(left, H - 158, W - left * 2, 3);
      c.font = '33px "Departure Mono", monospace';
      c.fillText('FILE 0001 / EYES ONLY', left, H - 136);
    }
    this.texture.needsUpdate = true;
  }

  /** The cursor block, from canvas pixels to UV (the texture is flipped in y). */
  private box(x: number, y: number, w: number, h: number) {
    this.cursor.set(x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H);
  }

  private readout(left: number, typed: number) {
    const c = this.ctx;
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
    this.box(end.x + 10, end.y + 2, 36, 60);
  }

  private operations(left: number) {
    const c = this.ctx;
    c.fillStyle = '#e8e6df';
    c.font = '44px "Departure Mono", monospace';
    c.fillText('OPERATIONS ON FILE', left, 190);
    c.font = '33px "Departure Mono", monospace';
    const room = W - left * 2 - 150;
    const rows = this.ops.slice(0, 6);
    rows.forEach(([code, title], i) => {
      const y = 268 + i * 46;
      c.fillStyle = '#d9a441';
      c.fillText(code, left, y);
      c.fillStyle = '#e8e6df';
      let t = title.toUpperCase();
      while (c.measureText(t).width > room && t.length > 4) t = t.slice(0, -2) + '…';
      c.fillText(t, left + 150, y);
    });
    this.box(left, 268 + rows.length * 46 + 4, 20, 30);
  }

  /** Colour bars: the tuning card between programmes. */
  private bars() {
    const c = this.ctx;
    const top = ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0'];
    const mid = ['#0000c0', '#111', '#c000c0', '#111', '#00c0c0', '#111', '#c0c0c0'];
    const bw = W / top.length;
    top.forEach((col, i) => {
      c.fillStyle = col;
      c.fillRect(i * bw, 0, bw + 1, H * 0.66);
      c.fillStyle = mid[i];
      c.fillRect(i * bw, H * 0.66, bw + 1, H * 0.08);
    });
    c.fillStyle = '#0a0a0a';
    c.fillRect(0, H * 0.74, W, H * 0.26);
    c.fillStyle = '#e8e6df';
    c.fillRect(W * 0.18, H * 0.74, W * 0.14, H * 0.26);
    c.font = '33px "Departure Mono", monospace';
    c.fillStyle = '#e8e6df';
    c.fillText('CH 03', W * 0.62, H * 0.82);
  }
}

/**
 * The glass. Unlit: the tube makes its own light. Output is linear HDR.
 *
 * `media` turns it into a monitor (the Operations CRT): the tube shows an image
 * (`uMedia`, placed by `uFit`: scale xy and offset zw from the screen's UV),
 * with `picture` drawn over it as transparent chrome (the readouts). It shows
 * screenshots people should read, so it is gentler: less gain, spread and mask.
 */
export function screenMaterial(picture: CanvasTexture, size: { w: number; h: number; r: number; bow: number }, { media = false } = {}) {
  return new ShaderMaterial({
    defines: media ? { MEDIA: 1 } : {},
    uniforms: {
      uPicture: { value: picture },
      uMedia: { value: null as Texture | null },
      uFit: { value: new Vector4(1, 1, 0, 0) },
      uCrop: { value: new Vector3(1, 0, 0) }, // zoom and pan within the fitted image
      uGain: { value: media ? 0.78 : 2.0 }, // phosphor brightness in HDR: how much the bloom catches
      uSpread: { value: media ? 0.05 : 0.12 }, // phosphor bleed into the neighbouring pixels
      uMask: { value: media ? 0.14 : 0.35 }, // the shadow mask's strength at rest
      uSize: { value: [size.w, size.h] },
      uShape: { value: [size.r, size.bow] },
      uTime: { value: 0 },
      uLine: { value: 1 }, // power-on: horizontal extent of the scan line, 0..1
      uOpen: { value: 1 }, // power-on: how far the picture has opened from the line, 0..1
      uOn: { value: 1 }, // 0 = tube dark, 1 = lit
      uStatic: { value: 0 },
      uDive: { value: 0 }, // 0..1 as the camera nears the glass
      uRoll: { value: 0 }, // vertical hold: 0..1 rolls the picture through one frame
      uLamp: { value: 1 }, // the hanging lamp's brightness, for its reflection
      uCursor: { value: new Vector4(2, 2, 2, 2) }, // the text cursor's box in UV (ScreenPicture.cursor)
      uCursorOn: { value: 0 },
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
      uniform float uTime, uLine, uOpen, uOn, uStatic, uDive, uLamp, uRoll, uGain, uSpread, uMask;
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

      #ifdef MEDIA
      uniform sampler2D uMedia;
      uniform vec4 uFit;
      uniform vec3 uCrop;
      // The image where the fit puts it (black round it), and the chrome on top.
      vec3 src(vec2 uv) {
        vec2 m = (uv - 0.5) * uFit.xy + 0.5 + uFit.zw;
        vec3 c = vec3(0.0);
        if (m.x > 0.0 && m.x < 1.0 && m.y > 0.0 && m.y < 1.0) c = texture2D(uMedia, (m - 0.5) / uCrop.x + 0.5 + uCrop.yz).rgb;
        vec4 o = texture2D(uPicture, uv);
        return mix(c, o.rgb, o.a);
      }
      #else
      uniform vec4 uCursor;
      uniform float uCursorOn;
      vec3 src(vec2 uv) {
        // The cursor block, in the text's colour (#e8e6df, linear).
        vec2 inside = step(uCursor.xy, uv) * step(uv, uCursor.zw);
        return max(texture2D(uPicture, uv).rgb, vec3(0.807, 0.791, 0.738) * (inside.x * inside.y * uCursorOn));
      }
      #endif

      #ifdef MEDIA
      const float GHOST = 0.06;
      const float HAZE = 0.35;
      #else
      const float GHOST = 0.14;
      const float HAZE = 1.0;
      #endif

      vec3 picture(vec2 uv) {
        vec2 px = 1.0 / vec2(1024.0, 768.0);
        vec3 c = src(uv);
        // Ghost: a faint echo to the right, like a long cable run.
        c += src(uv - vec2(9.0, 0.0) * px) * GHOST;
        // Phosphor spread.
        vec3 b = src(uv + vec2(2.5, 0.0) * px) + src(uv - vec2(2.5, 0.0) * px)
               + src(uv + vec2(0.0, 2.5) * px) + src(uv - vec2(0.0, 2.5) * px);
        return c + b * uSpread;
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

        // Vertical hold slipping: the frame rolls up through the tube, the dark
        // blanking bar passing across.
        float ry = fract(sUv.y + uRoll);
        float blank = uRoll > 0.0 ? smoothstep(0.0, 0.05, ry) * smoothstep(1.0, 0.94, ry) : 1.0;

        vec3 col = vec3(0.0);
        if (sUv.y > 0.0 && sUv.y < 1.0) col = picture(vec2(sUv.x + jit, uRoll > 0.0 ? ry : sUv.y)) * blank;
        col = pow(max(col, 0.0), vec3(1.15)) * uGain;          // phosphor in HDR: the bloom catches it
        col += vec3(0.010, 0.014, 0.013) * (1.0 + bar * 0.6);   // the raster's own glow

        // Scanlines, and up close the shadow mask's red, green and blue stripes.
        float scan = 0.72 + 0.28 * sin(sUv.y * 260.0 * 6.2832);
        float stripe = mod(floor(vUv.x * 1024.0 * mix(1.0, 0.5, uDive)), 3.0);
        vec3 mask = vec3(stripe == 0.0 ? 1.0 : 0.62, stripe == 1.0 ? 1.0 : 0.62, stripe == 2.0 ? 1.0 : 0.62);
        float maskK = uMask + 0.5 * uDive;
        #ifdef MEDIA
        // A small monitor has fewer pixels than the tube has lines: fade the
        // lines and the mask to their average before they turn to moiré.
        float fine = smoothstep(0.75, 0.35, fwidth(sUv.y * 260.0));
        scan = mix(0.86, scan, fine);
        maskK *= smoothstep(0.9, 0.4, fwidth(vUv.x * 1024.0));
        #endif
        col *= scan;
        col *= mix(vec3(1.0), mask, maskK);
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
        glass += vec3(0.05) * dust * (0.4 + uLamp * 0.6) * HAZE;
        col += glass;

        // Dark rim where the glass meets the bezel.
        col *= smoothstep(0.0, -0.03, edge) * 0.8 + 0.2;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}
