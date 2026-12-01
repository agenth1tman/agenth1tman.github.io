// The boot gate's globe: a wireframe Earth in dots (meridians and parallels,
// the far side faint), turning while the file loads, a red search meridian
// sweeping it. locate() swings it round to Lahore and locks a red reticle on
// the city. Drawn on a 2D canvas; reduced motion shows it already locked.
import { gsap } from 'gsap';

const RAD = Math.PI / 180;
const LAT = 31.5204;
const LON = 74.3587; // Lahore

export function createGlobe(canvas: HTMLCanvasElement, still: boolean) {
  const ctx = canvas.getContext('2d');
  // Where the view is centred, the search meridian, and the lock (0 → 1).
  const view = { lon: still ? LON : LON - 140, lat: still ? LAT : 18, search: 0, lock: still ? 1 : 0, ring: 0 };
  let size = 0;
  let dpr = 1;
  const fit = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    size = canvas.clientWidth;
    canvas.width = canvas.height = Math.round(size * dpr);
  };
  fit();
  addEventListener('resize', fit);

  // The graticule, as points: parallels every 15°, meridians every 15°.
  const pts: [number, number][] = [];
  for (let lat = -75; lat <= 75; lat += 15) for (let lon = -180; lon < 180; lon += 3) pts.push([lat, lon]);
  for (let lon = -180; lon < 180; lon += 15) for (let lat = -84; lat <= 84; lat += 3) if (lat % 15) pts.push([lat, lon]);

  const project = (lat: number, lon: number) => {
    const p = lat * RAD;
    const d = (lon - view.lon) * RAD;
    const t = view.lat * RAD;
    return {
      x: Math.cos(p) * Math.sin(d),
      y: Math.cos(t) * Math.sin(p) - Math.sin(t) * Math.cos(p) * Math.cos(d),
      z: Math.sin(t) * Math.sin(p) + Math.cos(t) * Math.cos(p) * Math.cos(d),
    };
  };

  const draw = (time: number) => {
    if (!ctx || !size) return;
    const W = canvas.width;
    const c = W / 2;
    const R = W * 0.4;
    ctx.clearRect(0, 0, W, W);

    // The limb: a hairline and a faint inner glow.
    const glow = ctx.createRadialGradient(c, c, R * 0.6, c, c, R * 1.08);
    glow.addColorStop(0, 'rgba(232,230,223,0)');
    glow.addColorStop(0.9, 'rgba(232,230,223,0.05)');
    glow.addColorStop(1, 'rgba(232,230,223,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, W);
    ctx.strokeStyle = 'rgba(232,230,223,0.28)';
    ctx.lineWidth = dpr;
    ctx.beginPath();
    ctx.arc(c, c, R, 0, Math.PI * 2);
    ctx.stroke();

    const dot = 1.15 * dpr;
    for (const [lat, lon] of pts) {
      const q = project(lat, lon);
      const a = q.z > 0 ? 0.18 + 0.62 * q.z : 0.07;
      ctx.fillStyle = `rgba(232,230,223,${a.toFixed(3)})`;
      ctx.fillRect(c + q.x * R - dot / 2, c - q.y * R - dot / 2, dot, dot);
    }

    // The search meridian, red, sweeping until the lock takes it.
    const sweep = 1 - view.lock;
    if (sweep > 0.01) {
      for (let lat = -88; lat <= 88; lat += 1.5) {
        const q = project(lat, view.search);
        if (q.z <= 0) continue;
        ctx.fillStyle = `rgba(255,74,61,${(0.85 * q.z * sweep).toFixed(3)})`;
        ctx.fillRect(c + q.x * R - dot, c - q.y * R - dot, dot * 2, dot * 2);
      }
    }

    // Lahore: a red point; on the lock, a ring, crosshair lines and brackets.
    const h = project(LAT, LON);
    if (h.z > 0) {
      const x = c + h.x * R;
      const y = c - h.y * R;
      ctx.fillStyle = '#ff4a3d';
      ctx.beginPath();
      ctx.arc(x, y, 2.4 * dpr, 0, Math.PI * 2);
      ctx.fill();
      const pulse = (time % 1.6) / 1.6;
      ctx.strokeStyle = `rgba(255,74,61,${(0.6 * (1 - pulse) * h.z).toFixed(3)})`;
      ctx.lineWidth = dpr;
      ctx.beginPath();
      ctx.arc(x, y, (4 + pulse * 18) * dpr, 0, Math.PI * 2);
      ctx.stroke();

      const k = view.lock;
      if (k > 0) {
        ctx.strokeStyle = `rgba(255,74,61,${(0.5 * k).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W * k, y);
        ctx.moveTo(x, 0);
        ctx.lineTo(x, W * k);
        ctx.stroke();
        // Brackets close in from wide to tight.
        const s = (14 + (1 - k) * 60) * dpr;
        const arm = 6 * dpr;
        ctx.strokeStyle = `rgba(255,74,61,${k.toFixed(3)})`;
        ctx.lineWidth = 1.5 * dpr;
        ctx.beginPath();
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          ctx.moveTo(x + sx * s, y + sy * (s - arm));
          ctx.lineTo(x + sx * s, y + sy * s);
          ctx.lineTo(x + sx * (s - arm), y + sy * s);
        }
        ctx.stroke();
      }
    }
  };

  let spin = !still;
  const tick = (time: number, dt: number) => {
    if (spin) {
      view.lon += dt * 0.012;
      view.search = view.lon + 50 + Math.sin(time * 0.9) * 70;
    }
    draw(time);
  };
  gsap.ticker.add(tick);

  return {
    /** Swing round to Lahore and lock on. */
    locate(): Promise<void> {
      if (still) return Promise.resolve();
      spin = false;
      // The shortest way round to Lahore's meridian.
      const to = view.lon + ((((LON - view.lon) % 360) + 540) % 360) - 180;
      return new Promise((resolve) => {
        gsap
          .timeline({ onComplete: resolve })
          .to(view, { lon: to, lat: LAT, duration: 1.5, ease: 'power3.inOut' })
          .to(view, { search: LON, duration: 1.2, ease: 'power2.inOut' }, 0)
          .to(view, { lock: 1, duration: 0.55, ease: 'power2.out' }, '-=0.25');
      });
    },
    stop() {
      gsap.ticker.remove(tick);
      removeEventListener('resize', fit);
    },
  };
}
