// The camera's lens: the scene renders into an HDR target, then bloom (a bright
// pass blurred at ½, ¼ and ⅛ size), chromatic aberration, a cold film grade,
// tone mapping, vignette and grain. Small and hand-rolled instead of the
// EffectComposer, so each pass is only what this look needs.
import {
  WebGLRenderTarget,
  HalfFloatType,
  ShaderMaterial,
  Mesh,
  BufferGeometry,
  Float32BufferAttribute,
  OrthographicCamera,
  Scene,
  Vector2,
  LinearFilter,
  type WebGLRenderer,
  type Camera,
  type Texture,
} from 'three';
import { tune } from './tune';

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const BRIGHT = /* glsl */ `
  uniform sampler2D tInput;
  uniform float uThreshold;
  varying vec2 vUv;
  void main() {
    // max() also drops any NaN, which the blur would otherwise smear into blocks.
    vec3 c = max(texture2D(tInput, vUv).rgb, 0.0);
    float l = max(c.r, max(c.g, c.b));
    gl_FragColor = vec4(c * smoothstep(uThreshold, uThreshold + 0.8, l), 1.0);
  }
`;

// 9-tap Gaussian via 5 linear-filtered fetches.
const BLUR = /* glsl */ `
  uniform sampler2D tInput;
  uniform vec2 uDir;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tInput, vUv).rgb * 0.2270270270;
    vec2 o1 = uDir * 1.3846153846;
    vec2 o2 = uDir * 3.2307692308;
    c += texture2D(tInput, vUv + o1).rgb * 0.3162162162;
    c += texture2D(tInput, vUv - o1).rgb * 0.3162162162;
    c += texture2D(tInput, vUv + o2).rgb * 0.0702702703;
    c += texture2D(tInput, vUv - o2).rgb * 0.0702702703;
    gl_FragColor = vec4(c, 1.0);
  }
`;

const COMPOSITE = /* glsl */ `
  uniform sampler2D tScene, tBloom1, tBloom2, tBloom3;
  uniform float uTime, uBloom, uExposure, uAberration, uGrain, uFade;
  uniform vec2 uRes;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

  vec3 aces(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }
  vec3 toSRGB(vec3 c) {
    return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  }

  void main() {
    vec2 d = vUv - 0.5;
    // Lens fringe, stronger toward the edges of the frame.
    vec2 ca = d * dot(d, d) * uAberration;
    vec3 col;
    col.r = texture2D(tScene, vUv - ca).r;
    col.g = texture2D(tScene, vUv).g;
    col.b = texture2D(tScene, vUv + ca).b;

    vec3 bloom = texture2D(tBloom1, vUv).rgb * 0.5 + texture2D(tBloom2, vUv).rgb * 0.75 + texture2D(tBloom3, vUv).rgb;
    col += bloom * uBloom;

    // Grade: cold, slightly green shadows, warm highlights, a little desaturated.
    col *= uExposure;
    float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(l), col, 0.78);
    col *= mix(vec3(0.86, 1.0, 1.04), vec3(1.06, 1.0, 0.92), smoothstep(0.05, 0.9, l));
    col = aces(col);

    // Lens vignette.
    col *= 1.0 - smoothstep(0.35, 1.05, length(d * vec2(1.1, 1.0))) * 0.55;
    col = toSRGB(col);

    // Film grain, in display space so it reads in the shadows.
    float g = hash(vUv * uRes + fract(uTime * 7.31) * 113.0) - 0.5;
    col += g * uGrain * (1.0 - col * 0.6);

    gl_FragColor = vec4(col * uFade, 1.0);
  }
`;

export class Post {
  private target: WebGLRenderTarget;
  private bright: WebGLRenderTarget;
  private levels: [WebGLRenderTarget, WebGLRenderTarget][] = [];
  private quad: Mesh;
  private scene = new Scene();
  private camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private brightMat: ShaderMaterial;
  private blurMat: ShaderMaterial;
  readonly composite: ShaderMaterial;
  private size = new Vector2();
  private samples: number;

  constructor(private renderer: WebGLRenderer, { samples = 4 } = {}) {
    this.samples = samples;
    const opts = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false };
    this.target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples });
    this.bright = new WebGLRenderTarget(1, 1, opts);
    for (let i = 0; i < 3; i++) this.levels.push([new WebGLRenderTarget(1, 1, opts), new WebGLRenderTarget(1, 1, opts)]);

    // One triangle that covers the screen.
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new Mesh(geo);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);

    this.brightMat = new ShaderMaterial({ vertexShader: VERT, fragmentShader: BRIGHT, uniforms: { tInput: { value: null }, uThreshold: { value: 0.9 } }, depthTest: false });
    this.blurMat = new ShaderMaterial({ vertexShader: VERT, fragmentShader: BLUR, uniforms: { tInput: { value: null }, uDir: { value: new Vector2() } }, depthTest: false });
    this.composite = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: COMPOSITE,
      depthTest: false,
      uniforms: {
        tScene: { value: this.target.texture },
        tBloom1: { value: this.levels[0][0].texture },
        tBloom2: { value: this.levels[1][0].texture },
        tBloom3: { value: this.levels[2][0].texture },
        uTime: { value: 0 },
        uBloom: { value: 0.9 },
        uExposure: { value: 1.0 },
        uAberration: { value: 0.014 },
        // The poster render turns grain off: the page's CRT layer adds its own,
        // and a grain-free still compresses to a fraction of the size.
        uGrain: { value: (globalThis as { __fileStill?: boolean }).__fileStill ? 0 : 0.07 },
        uFade: { value: 1 },
        uRes: { value: new Vector2() },
      },
    });
  }

  /**
   * The lite tier's lens: 2× multisampling instead of 4×. The bloom, grade,
   * tone mapping, vignette and grain all stay: without the ½-size bloom the
   * power lamp and the cursor lose their glow, and without any multisampling
   * the chrome's thin highlights break into dashes. The stage's lower
   * resolution is where lite saves its time.
   */
  setLite(on: boolean) {
    const samples = on ? Math.min(this.samples, tune.msaa ?? 2) : this.samples;
    if (samples === this.target.samples) return;
    this.target.samples = samples;
    this.target.dispose(); // reallocated on next use, with the new sample count
  }

  setSize(width: number, height: number) {
    this.renderer.getDrawingBufferSize(this.size);
    const w = Math.max(1, this.size.x);
    const h = Math.max(1, this.size.y);
    this.target.setSize(w, h);
    this.bright.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
    this.levels.forEach(([a, b], i) => {
      const s = 2 ** (i + 1);
      a.setSize(Math.ceil(w / s), Math.ceil(h / s));
      b.setSize(Math.ceil(w / s), Math.ceil(h / s));
    });
    (this.composite.uniforms.uRes.value as Vector2).set(w, h);
    void width;
    void height;
  }

  private pass(mat: ShaderMaterial, to: WebGLRenderTarget | null) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.scene, this.camera);
  }

  private blur(input: Texture, [a, b]: [WebGLRenderTarget, WebGLRenderTarget]) {
    const dir = this.blurMat.uniforms.uDir.value as Vector2;
    this.blurMat.uniforms.tInput.value = input;
    dir.set(1 / a.width, 0);
    this.pass(this.blurMat, b);
    this.blurMat.uniforms.tInput.value = b.texture;
    dir.set(0, 1 / a.height);
    this.pass(this.blurMat, a);
  }

  /**
   * Compile a scene's materials for the lens's HDR target, which needs other
   * variants than the screen (no tone mapping). Resolves once they are linked.
   */
  compileScene(scene: Scene, camera: Camera) {
    const r = this.renderer;
    const prev = r.getRenderTarget();
    r.setRenderTarget(this.target);
    const done = r.compileAsync(scene, camera);
    r.setRenderTarget(prev);
    return done;
  }

  /** Start compiling the lens passes ahead of their first use. */
  compile() {
    for (const mat of [this.brightMat, this.blurMat, this.composite]) {
      this.quad.material = mat;
      this.renderer.compile(this.scene, this.camera);
    }
  }

  render(scene: Scene, camera: Camera, time: number) {
    const r = this.renderer;
    r.setRenderTarget(this.target);
    r.render(scene, camera);

    this.brightMat.uniforms.tInput.value = this.target.texture;
    this.pass(this.brightMat, this.bright);
    // Each level blurs the one above it, so the glow widens with each step down.
    let input: Texture = this.bright.texture;
    for (const level of this.levels) {
      this.blur(input, level);
      input = level[0].texture;
    }

    this.composite.uniforms.uTime.value = time;
    this.pass(this.composite, null);
  }
}
