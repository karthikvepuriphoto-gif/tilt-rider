import * as THREE from './three.module.min.js';
import { BACKDROP_COL_2, isNewLandmark2, computeLandmarkPlacement2, buildLandmarkMesh2 } from './tracks2.js';

const CITY_THEMES = new Set(['city', 'paris', 'london', 'nyc', 'tokyo', 'hyd', 'dubai']);
const DESERT_THEMES = new Set(['canyon', 'egypt', 'rome']);
const COAST_THEMES = new Set(['coast', 'taj', 'sydney', 'sf', 'mumbai']);
const FOREST_THEMES = new Set(['forest', 'beijing', 'rio']);

function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}

function makeTex(w, h, draw, { rep = false, srgb = true, aniso = 8 } = {}) {
  const c = makeCanvas(w, h, draw);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

// Convert a grayscale height canvas into a tangent-space normal map DataTexture/CanvasTexture
function heightToNormalTex(w, h, heightFn, strength = 2.0, rep = true) {
  const hmap = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) hmap[y * w + x] = heightFn(x, y, w, h);
  }
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    const ym = (y - 1 + h) % h, yp = (y + 1) % h;
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w, xp = (x + 1) % w;
      const dx = (hmap[y * w + xp] - hmap[y * w + xm]) * strength;
      const dy = (hmap[yp * w + x] - hmap[ym * w + x]) * strength;
      const nx = -dx, ny = -dy, nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      const o = (y * w + x) * 4;
      d[o] = ((nx * inv) * 0.5 + 0.5) * 255;
      d[o + 1] = ((ny * inv) * 0.5 + 0.5) * 255;
      d[o + 2] = ((nz * inv) * 0.5 + 0.5) * 255;
      d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function hash2(x, y) {
  let n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/* ---------------- shared procedural maps ---------------- */
let _shared = null;
export function getSharedMaps(renderer) {
  if (_shared) return _shared;
  const maxA = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // Asphalt normal map: micro aggregate grain + subtle longitudinal wear & tar seams
  const roadNormal = heightToNormalTex(256, 256, (x, y, w, h) => {
    const grain = hash2(x, y) * 0.45 + hash2(x >> 1, y >> 1) * 0.35;
    const seam = (y % 64 < 2) ? -0.18 : 0;
    const curb = (x < 16 || x > w - 16) ? ((y % 32 < 2) ? -0.25 : 0.1) : 0;
    return grain * 0.55 + seam + curb;
  }, 0.85, true);
  roadNormal.anisotropy = maxA;

  // Asphalt roughness map: worn shiny tire tracks, rougher center/edges
  const roadRoughDry = makeTex(256, 256, (g, w, h) => {
    g.fillStyle = '#d4d4d4'; g.fillRect(0, 0, w, h);
    // slight tire polish tracks
    for (const tx of [w * 0.24, w * 0.38, w * 0.62, w * 0.76]) {
      const gr = g.createLinearGradient(tx - 18, 0, tx + 18, 0);
      gr.addColorStop(0, 'rgba(180,180,180,0)');
      gr.addColorStop(0.5, 'rgba(145,145,145,0.65)');
      gr.addColorStop(1, 'rgba(180,180,180,0)');
      g.fillStyle = gr; g.fillRect(tx - 18, 0, 36, h);
    }
    for (let i = 0; i < 1800; i++) {
      const v = 175 + Math.floor(hash2(i, i * 3) * 65);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(hash2(i, 7) * w, hash2(i, 13) * h, 2, 2);
    }
  }, { rep: true, srgb: false, aniso: maxA });

  // Wet road roughness map: glossy puddle streaks + dark wet sheen
  const roadRoughWet = makeTex(256, 256, (g, w, h) => {
    g.fillStyle = '#484848'; g.fillRect(0, 0, w, h);
    // mirror-like puddles
    for (let i = 0; i < 28; i++) {
      const px = hash2(i, 3) * w, py = hash2(i, 9) * h;
      const rx = 14 + hash2(i, 17) * 26, ry = 24 + hash2(i, 23) * 52;
      const gr = g.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
      gr.addColorStop(0, 'rgba(18,18,18,0.9)');
      gr.addColorStop(0.7, 'rgba(40,40,40,0.4)');
      gr.addColorStop(1, 'rgba(72,72,72,0)');
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2); g.fill();
    }
    // slightly rougher painted lines & curbs
    g.fillStyle = 'rgba(130,130,130,0.5)';
    g.fillRect(0, 0, w * 0.06, h);
    g.fillRect(w * 0.94, 0, w * 0.06, h);
  }, { rep: true, srgb: false, aniso: maxA });

  // Terrain / cliff / rock normal map
  const terrainNormal = heightToNormalTex(256, 256, (x, y, w, h) => {
    const a = Math.sin(x / w * Math.PI * 8) * Math.cos(y / h * Math.PI * 8) * 0.25;
    const b = Math.sin((x + y) / w * Math.PI * 16) * 0.18;
    const n = hash2(x >> 1, y >> 1) * 0.45 + hash2(x, y) * 0.25;
    return a + b + n;
  }, 2.2, true);
  terrainNormal.repeat.set(14, 14);

  // Water ripple normal map
  const waterNormal = heightToNormalTex(256, 256, (x, y, w, h) => {
    const u = x / w * Math.PI * 2, v = y / h * Math.PI * 2;
    return Math.sin(u * 4 + Math.sin(v * 3)) * 0.35
      + Math.cos(v * 6 - u * 2) * 0.25
      + Math.sin(u * 11 + v * 9) * 0.15;
  }, 1.6, true);
  waterNormal.repeat.set(45, 45);

  // Building window albedo/emissive + normal + roughness
  const windowAlbedo = makeTex(256, 512, (g, w, h) => {
    g.fillStyle = '#232634'; g.fillRect(0, 0, w, h);
    // architectural horizontal bands
    g.fillStyle = '#2f3346';
    for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 4);
    for (let y = 8; y < h; y += 20) {
      for (let x = 8; x < w; x += 18) {
        const r = hash2(x, y);
        g.fillStyle = r < 0.38 ? '#ffe09a' : r < 0.50 ? '#9be0ff' : r < 0.56 ? '#ff9ee0' : '#181c28';
        g.fillRect(x, y, 11, 13);
        // subtle glass highlight
        g.fillStyle = 'rgba(255,255,255,0.14)';
        g.fillRect(x, y, 11, 3);
      }
    }
  }, { rep: true, srgb: true, aniso: maxA });

  const windowNormal = heightToNormalTex(128, 256, (x, y) => {
    const inWin = ((x % 9) >= 2 && (x % 9) <= 7) && ((y % 10) >= 2 && (y % 10) <= 8);
    return inWin ? 0.15 : 0.85;
  }, 1.6, true);

  const windowRough = makeTex(128, 256, (g, w, h) => {
    g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#242424';
    for (let y = 4; y < h; y += 10) for (let x = 4; x < w; x += 9) g.fillRect(x, y, 5, 6);
  }, { rep: true, srgb: false, aniso: maxA });

  // Soft blob shadow texture for grounding bikes/cars/trucks
  const blobShadow = makeTex(128, 128, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, w * 0.08, w / 2, h / 2, w * 0.48);
    r.addColorStop(0, 'rgba(0,0,0,0.68)');
    r.addColorStop(0.55, 'rgba(0,0,0,0.34)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  }, { rep: false, srgb: true, aniso: 1 });

  // Soft additive glow sprite texture for headlights/taillights/streetlamps
  const glowSprite = makeTex(128, 128, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.22, 'rgba(255,255,255,0.65)');
    r.addColorStop(0.55, 'rgba(255,255,255,0.18)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  }, { rep: false, srgb: true, aniso: 1 });

  _shared = {
    roadNormal, roadRoughDry, roadRoughWet, terrainNormal, waterNormal,
    windowAlbedo, windowNormal, windowRough, blobShadow, glowSprite, maxA,
  };
  return _shared;
}

export function makeRoadAlbedo(theme, renderer) {
  const maxA = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return makeTex(512, 512, (g, w, h) => {
    const base = theme === 'snow' ? '#585f6a'
      : (theme === 'canyon' || theme === 'egypt' || theme === 'rome') ? '#524b47'
      : CITY_THEMES.has(theme) ? '#2a2c35'
      : theme === 'taj' ? '#55534c'
      : '#3e4149';
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    // darker subtle tire lane wear
    for (const lx of [w * 0.27, w * 0.73]) {
      const gr = g.createLinearGradient(lx - 44, 0, lx + 44, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(0.5, 'rgba(0,0,0,0.14)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(lx - 44, 0, 88, h);
    }
    // asphalt aggregate speckles
    for (let i = 0; i < 6500; i++) {
      const v = hash2(i, 19) * 44 - 22;
      const c = v > 0 ? 255 : 0;
      g.fillStyle = `rgba(${c},${c},${c},${Math.abs(v) / 210})`;
      g.fillRect(hash2(i, 3) * w, hash2(i, 7) * h, 2, 2);
    }
    // subtle horizontal tar joints
    g.fillStyle = 'rgba(0,0,0,0.16)';
    for (let y = 0; y < h; y += 128) g.fillRect(w * 0.06, y, w * 0.88, 2);

    // rumble curbs (red/white)
    const cw = w * 0.058;
    for (let y = 0; y < h; y += 64) {
      g.fillStyle = ((y / 64) % 2) ? '#f0f0f0' : '#d8282a';
      g.fillRect(0, y, cw, 64);
      g.fillRect(w - cw, y, cw, 64);
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(cw - 3, y, 3, 64);
      g.fillRect(w - cw, y, 3, 64);
    }
    // edge solid lines
    g.fillStyle = '#f6f6f6';
    g.fillRect(cw + 4, 0, 12, h);
    g.fillRect(w - cw - 16, 0, 12, h);
    // center dashed line
    g.fillStyle = CITY_THEMES.has(theme) ? '#ffd23a' : '#f4f4f4';
    g.fillRect(w / 2 - 8, 0, 16, h * 0.56);
    // lane dividers
    g.fillStyle = 'rgba(255,255,255,0.88)';
    g.fillRect(w * 0.28 - 4, 0, 8, h * 0.4);
    g.fillRect(w * 0.72 - 4, h * 0.5, 8, h * 0.4);
    if (theme === 'snow') {
      for (let i = 0; i < 900; i++) {
        g.fillStyle = 'rgba(240,248,255,0.42)';
        g.fillRect(hash2(i, 41) * w, hash2(i, 53) * h, 4, 4);
      }
    }
  }, { rep: true, srgb: true, aniso: maxA });
}

/* ---------------- PMREM environment lighting ---------------- */
let _pmrem = null;
function getPMREM(renderer) {
  if (!_pmrem) {
    _pmrem = new THREE.PMREMGenerator(renderer);
    _pmrem.compileEquirectangularShader();
  }
  return _pmrem;
}

export function buildTrackEnv(renderer, def, isRain = false) {
  const pmrem = getPMREM(renderer);
  const envSc = new THREE.Scene();
  const top = new THREE.Color(def.sky[0]);
  const hor = new THREE.Color(def.sky[1]);
  const bot = new THREE.Color(def.sky[2]);
  if (isRain) {
    top.lerp(new THREE.Color(0x283244), 0.45);
    hor.lerp(new THREE.Color(0x526072), 0.45);
    bot.lerp(new THREE.Color(0x202630), 0.4);
  }
  const envSky = new THREE.Mesh(
    new THREE.SphereGeometry(40, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        top: { value: top }, hor: { value: hor }, bot: { value: bot },
        sdir: { value: new THREE.Vector3(...def.sun).normalize() },
        scol: { value: new THREE.Color(def.sunCol) },
        sint: { value: def.night ? 1.4 : (isRain ? 0.8 : 2.6) },
      },
      vertexShader: 'varying vec3 vp;void main(){vp=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 top,hor,bot,sdir,scol;uniform float sint;varying vec3 vp;void main(){float y=vp.y;vec3 c=y>0.?mix(hor,top,pow(clamp(y,0.,1.),.65)):mix(hor,bot,clamp(-y*2.5,0.,1.));float s=max(dot(vp,sdir),0.);c+=scol*(pow(s,48.)*sint+pow(s,6.)*.35);gl_FragColor=vec4(c,1.);}',
    })
  );
  envSc.add(envSky);
  // Subtle bright studio-like bounce cards for crisp specular highlights on bikes
  const cardCol = def.night ? 0x6a88ff : (isRain ? 0x9aa8bc : 0xfff4e0);
  const c1 = new THREE.Mesh(new THREE.PlaneGeometry(18, 6), new THREE.MeshBasicMaterial({ color: cardCol, side: THREE.DoubleSide }));
  c1.position.set(0, 18, 0); c1.rotation.x = Math.PI / 2; envSc.add(c1);
  const rt = pmrem.fromScene(envSc, 0.04);
  envSky.geometry.dispose(); envSky.material.dispose();
  c1.geometry.dispose(); c1.material.dispose();
  return rt;
}

export function buildGarageEnv(renderer, pitColor = 0xff8a3c) {
  const pmrem = getPMREM(renderer);
  const envSc = new THREE.Scene();
  envSc.background = new THREE.Color(0x161a32);
  // Softbox ceiling + warm/cool side strips for showroom reflections on paint & chrome
  const mkBox = (col, x, y, z, sx, sy, sz) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), new THREE.MeshBasicMaterial({ color: col }));
    m.position.set(x, y, z); envSc.add(m); return m;
  };
  const boxes = [
    mkBox(0xffffff, 0, 12, 0, 14, 0.5, 14),
    mkBox(0xffe0b8, 12, 5, 6, 0.5, 6, 12),
    mkBox(0x70a8ff, -12, 5, -6, 0.5, 6, 12),
    mkBox(pitColor, 0, -6, 0, 18, 0.5, 18),
  ];
  const rt = pmrem.fromScene(envSc, 0.03);
  boxes.forEach(b => { b.geometry.dispose(); b.material.dispose(); });
  return rt;
}

/* ---------------- sky dome with animated clouds ---------------- */
export function buildSkyDome(def, isRain = false, qual = 'high') {
  const top = new THREE.Color(def.sky[0]);
  const hor = new THREE.Color(def.sky[1]);
  const bot = new THREE.Color(def.sky[2]);
  if (isRain) {
    top.lerp(new THREE.Color(0x202938), 0.5);
    hor.lerp(new THREE.Color(0x4c5a6c), 0.5);
    bot.lerp(new THREE.Color(0x1c222c), 0.45);
  }
  const cloudCol = def.night ? new THREE.Color(0x3a3260) : (isRain ? new THREE.Color(0x6c7a8c) : new THREE.Color(def.sunCol).lerp(new THREE.Color(0xffffff), 0.65));
  const cloudLit = def.night ? new THREE.Color(0x7c8cff) : (isRain ? new THREE.Color(0x98a8b8) : new THREE.Color(def.sunCol));

  const skyM = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: top },
      hor: { value: hor },
      bot: { value: bot },
      sdir: { value: new THREE.Vector3(...def.sun).normalize() },
      scol: { value: new THREE.Color(def.sunCol) },
      ccol: { value: cloudCol },
      clit: { value: cloudLit },
      night: { value: def.night ? 1.0 : 0.0 },
      rain: { value: isRain ? 1.0 : 0.0 },
      cloudsOn: { value: qual === 'low' ? 0.4 : 1.0 },
      time: { value: 0.0 },
      aurora: { value: def.aurora ? 1.0 : 0.0 },
    },
    vertexShader: `
      varying vec3 vp;
      void main() {
        vp = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position.z = gl_Position.w;
      }
    `,
    fragmentShader: `
      uniform vec3 top, hor, bot, sdir, scol, ccol, clit;
      uniform float night, rain, cloudsOn, time, aurora;
      varying vec3 vp;

      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float h3(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
      float vn(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x),
                   mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.52;
        mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
        for (int i = 0; i < 4; i++) {
          v += a * vn(p);
          p = m * p;
          a *= 0.48;
        }
        return v;
      }

      void main() {
        float y = vp.y;
        vec3 c = y > 0.0 ? mix(hor, top, pow(clamp(y, 0.0, 1.0), 0.58))
                         : mix(hor, bot, clamp(-y * 4.0, 0.0, 1.0));
        // horizon atmospheric haze band
        float hBand = exp(-abs(y) * 9.0);
        c = mix(c, hor * 1.06, hBand * 0.35);

        float s = max(dot(vp, sdir), 0.0);
        float sunMul = (1.0 - rain * 0.65);
        c += scol * (pow(s, 520.0) * (night > 0.5 ? 0.9 : 3.2) + pow(s, 10.0) * 0.28) * sunMul;

        // stars on night tracks
        if (night > 0.5 && y > 0.05 && rain < 0.5) {
          vec3 q = floor(vp * 300.0);
          float st = step(0.9965, h3(q));
          float tw = 0.7 + 0.3 * sin(time * 2.5 + h3(q + 3.1) * 20.0);
          c += vec3(st * tw) * smoothstep(0.05, 0.28, y);
        }

        // animated Aurora Borealis curtains for Iceland Northern Lights
        if (aurora > 0.5 && y > 0.04) {
          float ang = atan(vp.x, vp.z);
          float w1 = sin(ang * 3.0 + time * 0.45 + sin(vp.x * 4.0 + time * 0.3) * 1.4);
          float w2 = sin(ang * 5.0 - time * 0.32 + cos(vp.z * 3.5 - time * 0.25) * 1.2);
          float band1 = exp(-pow((y - (0.28 + 0.08 * w1)) * 7.5, 2.0));
          float band2 = exp(-pow((y - (0.42 + 0.09 * w2)) * 6.5, 2.0));
          float shimmer = 0.65 + 0.35 * sin(ang * 14.0 + time * 1.8 + y * 9.0);
          vec3 aCol1 = mix(vec3(0.08, 0.96, 0.62), vec3(0.18, 0.78, 1.0), clamp(y * 1.6, 0.0, 1.0));
          vec3 aCol2 = mix(vec3(0.35, 0.95, 0.55), vec3(0.62, 0.26, 0.98), clamp((y - 0.22) * 2.4, 0.0, 1.0));
          c += (aCol1 * band1 * 0.95 + aCol2 * band2 * 0.75) * shimmer * smoothstep(0.04, 0.18, y);
        }

        // soft procedural cloud deck above horizon
        if (y > 0.02 && cloudsOn > 0.1) {
          vec2 cuv = vp.xz / (y + 0.16) * 1.15 + vec2(time * 0.012, time * 0.006);
          float n = fbm(cuv);
          float cov = mix(0.47, 0.32, rain);
          float cl = smoothstep(cov, cov + 0.32, n) * smoothstep(0.02, 0.18, y) * smoothstep(0.95, 0.3, y);
          vec3 col = mix(ccol, clit, pow(s, 3.0) * 0.65 + (1.0 - n) * 0.25);
          c = mix(c, col, cl * mix(0.72, 0.88, rain) * cloudsOn);
        }
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), skyM);
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  return { sky, skyM };
}

/* ---------------- PBR material helper & shared geometries ---------------- */
export function MStd(color, { rough = 0.55, metal = 0.08, emissive = 0x000000, emInt = 0, env = 1.0, flat = false, transparent = false, opacity = 1, side = THREE.FrontSide } = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness: rough, metalness: metal,
    emissive, emissiveIntensity: emInt, envMapIntensity: env,
    flatShading: flat, transparent, opacity, side,
  });
}

export function createGlowSprite(color, scale, sharedMaps) {
  const mat = new THREE.SpriteMaterial({
    map: sharedMaps.glowSprite,
    color,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(scale, scale, 1);
  sp.userData.isGlow = true;
  return sp;
}

export function createBlobShadow(sx, sz, sharedMaps) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(sx, sz),
    new THREE.MeshBasicMaterial({ map: sharedMaps.blobShadow, transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.04;
  m.renderOrder = 1;
  return m;
}

/* ---------------- sculpted bike & rider ---------------- */
function part(g, mat, sx, sy, sz, x, y, z, parent, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(g, mat);
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

let _capGeo = null;
function capGeo() {
  if (!_capGeo) _capGeo = new THREE.CapsuleGeometry(0.5, 1.0, 6, 12);
  return _capGeo;
}

export function buildBikeModel(o, geo, mats, decalTexFn, sharedMaps, bloomOn) {
  const root = new THREE.Group(), lean = new THREE.Group();
  root.add(lean);

  // Blob shadow under the bike so it always feels grounded even on Low quality or far away
  const blob = createBlobShadow(1.35, 2.75, sharedMaps);
  root.add(blob);

  const body = new THREE.MeshStandardMaterial({
    map: decalTexFn(o.paint, o.decal),
    roughness: 0.22,
    metalness: 0.42,
    envMapIntensity: 1.3,
  });
  const paint = MStd(o.paint, { rough: 0.22, metal: 0.45, env: 1.3 });
  const glass = MStd(0xa6dcff, { rough: 0.06, metal: 0.15, env: 1.6, transparent: true, opacity: 0.48 });
  const md = o.model;
  const shape = {
    pebble: { wr: .22, wb: 1.08, wide: true },
    scoot: { wr: .26, wb: 1.38 },
    spark: { wr: .3, wb: 1.52, disc: true },
    glide: { wr: .36, wb: 1.8 },
    falcon: { wr: .28, wb: 1.92, disc: true },
    nova: { wr: .33, wb: 1.58, disc: true },
  }[md] || {};
  const wr = shape.wr || (md === 'hopper' ? .36 : md === 'bison' ? .34 : .32);
  const wb = shape.wb || (md === 'bison' ? 1.65 : md === 'hopper' ? 1.4 : 1.45);
  const classic = !shape.wr;

  // Upgraded wheels: thick rubber tire + metallic alloy rim + brake rotor + hub
  const wheel = (z) => {
    const w = new THREE.Group(); w.position.set(0, wr, z);
    const t = new THREE.Mesh(geo.tor, mats.tyre);
    t.scale.set(wr * .78, wr * .78, (shape.wide || md === 'hopper') ? wr * 1.35 : wr * 1.08);
    t.rotation.y = Math.PI / 2;
    t.castShadow = true;
    w.add(t);
    // inner metallic rim ring
    const rim = new THREE.Mesh(geo.tor, mats.chrome);
    rim.scale.set(wr * .54, wr * .54, wr * .52);
    rim.rotation.y = Math.PI / 2;
    w.add(rim);
    // brake disc rotor
    const rotor = part(geo.cyl, mats.chrome, wr * .44, .03, wr * .44, .07, 0, 0, w);
    rotor.rotation.z = Math.PI / 2;
    if (shape.disc) {
      const d = part(geo.cyl, mats.dark, wr * .58, .07, wr * .58, 0, 0, 0, w); d.rotation.z = Math.PI / 2;
      const hub = part(geo.cyl, md === 'nova' ? mats.gold : paint, wr * .28, .09, wr * .28, 0, 0, 0, w); hub.rotation.z = Math.PI / 2;
    } else {
      const h = part(geo.cyl, mats.chrome, wr * .26, .14, wr * .26, 0, 0, 0, w); h.rotation.z = Math.PI / 2;
      for (let a = 0; a < 3; a++) {
        const sp = part(geo.box, mats.chrome, .032, wr * 1.15, .045, 0, 0, 0, w);
        sp.rotation.x = a * Math.PI / 3;
      }
    }
    lean.add(w);
    return w;
  };
  const wf = wheel(-wb / 2), wrr = wheel(wb / 2);

  // Engine block, swingarm, twin chrome exhausts & telescopic front forks
  if (classic) {
    part(geo.box, mats.dark, .28, .3, .52, 0, wr + .18, .04, lean);
    // cooling fins / engine cover
    part(geo.cyl, mats.chrome, .12, .34, .12, 0, wr + .15, .02, lean, 0, 0, Math.PI / 2);
    // twin chrome exhaust pipes with dark tips
    for (const sx of [-1, 1]) {
      part(geo.cyl, mats.chrome, .048, .58, .048, sx * .18, wr + .11, .44, lean, 1.32);
      part(geo.cyl, mats.dark, .042, .08, .042, sx * .18, wr + .19, .72, lean, 1.32);
    }
    // rear swingarm
    for (const sx of [-1, 1]) part(geo.box, mats.dark, .04, .06, wb * .48, sx * .11, wr + .03, wb * .25, lean);
    // dual front forks + triple clamp
    for (const sx of [-1, 1]) {
      part(geo.cyl, mats.chrome, .028, .76, .028, sx * .12, wr + .35, -wb / 2 + .1, lean, -.35);
      part(geo.cyl, mats.gold, .036, .32, .036, sx * .12, wr + .52, -wb / 2 + .18, lean, -.35);
    }
  } else {
    for (const sx of [-1, 1]) {
      part(geo.cyl, mats.chrome, .025, .58, .025, sx * .1, wr + .28, -wb / 2 + .05, lean, -.44);
      part(geo.box, mats.dark, .035, .05, wb * .44, sx * .1, wr + .02, wb * .24, lean);
    }
  }

  // Model-specific sculpted bodywork
  let headPos = [0, wr + .56, -.85], tailPos = [0, wr + .7, wb / 2 + .06];
  if (md === 'bison') {
    part(geo.sph, body, .28, .21, .46, 0, wr + .58, -.2, lean);
    part(geo.box, mats.seat, .34, .1, .6, 0, wr + .46, .32, lean);
    part(geo.cyl, mats.chrome, .026, .62, .026, .22, wr + .95, -.48, lean, .4);
    part(geo.cyl, mats.chrome, .026, .62, .026, -.22, wr + .95, -.48, lean, .4);
    part(geo.cyl, mats.chrome, .022, .64, .022, 0, wr + 1.22, -.36, lean, 0, 0, Math.PI / 2);
    part(geo.sph, paint, .32, .12, .48, 0, wr + .62, .72, lean, .2);
    part(geo.cyl, mats.chrome, .14, .12, .14, 0, wr + .7, -.74, lean, Math.PI / 2);
    part(geo.sph, mats.light, .12, .12, .05, 0, wr + .7, -.8, lean);
    headPos = [0, wr + .7, -.84];
  } else if (md === 'hopper') {
    part(geo.sph, body, .24, .18, .44, 0, wr + .62, -.15, lean);
    part(geo.box, mats.seat, .24, .08, .75, 0, wr + .58, .35, lean, -.08);
    part(geo.box, paint, .28, .04, .54, 0, wr * 2 + .12, -wb / 2 + .05, lean, .15);
    part(geo.box, paint, .24, .04, .52, 0, wr * 2 + .15, wb / 2 - .1, lean, -.25);
    part(geo.cyl, mats.dark, .022, .82, .022, 0, wr + 1.0, -.5, lean, 0, 0, Math.PI / 2);
    part(geo.box, paint, .28, .32, .06, 0, wr + .75, -.7, lean, -.3);
    part(geo.box, mats.light, .16, .1, .04, 0, wr + .76, -.74, lean, -.3);
    headPos = [0, wr + .76, -.78];
  } else if (md === 'comet') {
    part(geo.sph, body, .26, .18, .48, 0, wr + .62, -.22, lean);
    part(geo.box, mats.seat, .26, .1, .48, 0, wr + .55, .26, lean);
    part(geo.sph, body, .22, .16, .24, 0, wr + .62, .58, lean);
    part(geo.cyl, mats.chrome, .15, .12, .15, 0, wr + .78, -.72, lean, Math.PI / 2);
    part(geo.sph, mats.light, .12, .12, .04, 0, wr + .78, -.79, lean);
    part(geo.cyl, mats.dark, .02, .64, .02, 0, wr + .72, -.55, lean, 0, 0, Math.PI / 2);
    headPos = [0, wr + .78, -.82];
  } else if (md === 'pebble') {
    part(geo.box, mats.dark, .22, .2, .32, 0, wr + .22, .02, lean);
    part(geo.sph, body, .26, .18, .32, 0, wr + .52, -.02, lean);
    part(geo.box, mats.seat, .2, .07, .28, 0, wr + .58, .26, lean);
    part(geo.box, paint, .24, .2, .05, 0, wr + .5, -.42, lean, -.25);
    part(geo.cyl, mats.dark, .018, .48, .018, 0, wr + .88, -.28, lean, 0, 0, Math.PI / 2);
    part(geo.cyl, mats.chrome, .035, .24, .035, .16, wr + .22, .32, lean, Math.PI / 2);
    part(geo.box, mats.light, .1, .06, .03, 0, wr + .46, -.5, lean);
    part(geo.box, mats.tail, .12, .05, .03, 0, wr + .5, .48, lean);
    headPos = [0, wr + .46, -.54]; tailPos = [0, wr + .5, .52];
  } else if (md === 'scoot') {
    part(geo.box, mats.dark, .46, .06, .82, 0, wr + .1, .06, lean);
    part(geo.box, body, .44, .78, .12, 0, wr + .62, -.48, lean, -.1);
    part(geo.box, glass, .38, .34, .04, 0, wr + 1.12, -.58, lean, -.18);
    part(geo.sph, body, .36, .28, .46, 0, wr + .42, .4, lean);
    part(geo.box, mats.seat, .32, .08, .34, 0, wr + .64, .34, lean);
    part(geo.cyl, mats.chrome, .02, .54, .02, 0, wr + 1.08, -.18, lean, 0, 0, Math.PI / 2);
    part(geo.box, mats.light, .2, .1, .04, 0, wr + .46, -.56, lean);
    part(geo.box, paint, .38, .24, .14, 0, wr + .55, .68, lean);
    part(geo.box, mats.tail, .18, .06, .03, 0, wr + .62, .76, lean);
    headPos = [0, wr + .46, -.6]; tailPos = [0, wr + .62, .8];
  } else if (md === 'spark') {
    part(geo.box, body, .36, .16, 1.2, 0, wr + .24, 0, lean);
    part(geo.sph, body, .28, .18, .58, 0, wr + .44, -.12, lean, .1);
    part(geo.box, mats.seat, .26, .07, .38, 0, wr + .5, .32, lean);
    part(geo.box, mats.glow, .38, .04, .78, 0, wr + .34, -.02, lean);
    part(geo.cyl, mats.dark, .02, .5, .02, 0, wr + .64, -.4, lean, 0, 0, Math.PI / 2);
    part(geo.box, mats.glow, .24, .05, .04, 0, wr + .4, -.74, lean);
    part(geo.box, mats.glow, .22, .04, .03, 0, wr + .4, .74, lean);
    headPos = [0, wr + .4, -.78]; tailPos = [0, wr + .4, .78];
  } else if (md === 'glide') {
    part(geo.sph, body, .42, .34, .44, 0, wr + .74, -.62, lean);
    part(geo.box, glass, .52, .46, .05, 0, wr + 1.22, -.82, lean, -.12);
    part(geo.sph, body, .3, .2, .44, 0, wr + .64, -.08, lean);
    part(geo.box, mats.seat, .34, .1, .55, 0, wr + .62, .32, lean);
    part(geo.box, body, .32, .34, .3, 0, wr + .82, .74, lean);
    part(geo.box, paint, .24, .3, .42, .36, wr + .5, .28, lean);
    part(geo.box, paint, .24, .3, .42, -.36, wr + .5, .28, lean);
    part(geo.cyl, mats.chrome, .025, .78, .025, 0, wr + .3, -.1, lean, 0, 0, Math.PI / 2);
    part(geo.cyl, mats.chrome, .025, .78, .025, 0, wr + .3, .35, lean, 0, 0, Math.PI / 2);
    part(geo.sph, mats.light, .18, .18, .08, 0, wr + .72, -.92, lean);
    part(geo.cyl, mats.dark, .022, .66, .022, 0, wr + 1.08, -.35, lean, 0, 0, Math.PI / 2);
    part(geo.box, mats.tail, .14, .06, .03, .12, wr + .9, .9, lean);
    part(geo.box, mats.tail, .14, .06, .03, -.12, wr + .9, .9, lean);
    headPos = [0, wr + .72, -.96]; tailPos = [0, wr + .9, .94];
  } else if (md === 'falcon') {
    part(geo.cone, body, .22, .92, .18, 0, wr + .5, -.74, lean, -Math.PI / 2);
    part(geo.sph, body, .28, .2, .66, 0, wr + .4, 0, lean);
    part(geo.cone, body, .18, .82, .15, 0, wr + .42, .78, lean, Math.PI / 2);
    part(geo.sph, glass, .19, .11, .34, 0, wr + .54, -.12, lean);
    part(geo.box, mats.seat, .18, .04, .42, 0, wr + .46, .02, lean);
    part(geo.box, paint, .05, .08, .55, .2, wr + .48, -.15, lean);
    part(geo.box, paint, .05, .08, .55, -.2, wr + .48, -.15, lean);
    part(geo.box, mats.light, .14, .05, .03, 0, wr + .4, -1.14, lean);
    part(geo.cyl, mats.dark, .016, .34, .016, 0, wr + .52, -.5, lean, 0, 0, Math.PI / 2);
    part(geo.box, mats.tail, .1, .04, .03, 0, wr + .46, 1.15, lean);
    headPos = [0, wr + .4, -1.18]; tailPos = [0, wr + .46, 1.18];
  } else if (md === 'nova') {
    part(geo.sph, body, .26, .2, .42, 0, wr + .52, -.58, lean, .3);
    part(geo.box, body, .48, .18, .78, 0, wr + .4, 0, lean);
    part(geo.box, mats.gold, .07, .05, .95, 0, wr + .64, -.08, lean);
    part(geo.sph, mats.light, .11, .11, .06, .16, wr + .52, -.86, lean);
    part(geo.sph, mats.light, .11, .11, .06, -.16, wr + .52, -.86, lean);
    part(geo.box, paint, .16, .18, .46, .34, wr + .42, .02, lean);
    part(geo.box, paint, .16, .18, .46, -.34, wr + .42, .02, lean);
    part(geo.sph, mats.glow, .13, .13, .13, 0, wr + .4, .08, lean);
    part(geo.box, mats.seat, .24, .06, .34, 0, wr + .56, .3, lean);
    part(geo.box, paint, .66, .03, .22, 0, wr + .78, .62, lean);
    part(geo.box, mats.gold, .48, .02, .16, 0, wr + .96, .62, lean);
    part(geo.box, mats.dark, .03, .24, .04, .3, wr + .8, .62, lean);
    part(geo.box, mats.dark, .03, .24, .04, -.3, wr + .8, .62, lean);
    part(geo.cone, body, .12, .44, .12, 0, wr + .5, .98, lean, Math.PI / 2);
    part(geo.cyl, mats.dark, .02, .52, .02, 0, wr + .72, -.38, lean, 0, 0, Math.PI / 2);
    part(geo.box, mats.tail, .22, .05, .03, 0, wr + .58, .78, lean);
    headPos = [0, wr + .52, -.92]; tailPos = [0, wr + .58, .82];
  } else {
    // Sport / Superbike (Viper & Bolt): sculpted aero fairing, curved fuel tank, tapered tail, bubble windscreen
    const big = md === 'bolt' ? 1.12 : 1;
    // sculpted curved fuel tank
    part(geo.sph, body, .23 * big, .20, .38, 0, wr + .60, -.14, lean, .12);
    // sleek nose cowl + lower belly pan
    part(geo.sph, body, .25 * big, .24, .38, 0, wr + .54, -.58, lean, -.32);
    part(geo.box, body, .36 * big, .26, .68, 0, wr + .24, -.12, lean);
    // side fairing panels angled for aero look
    for (const sx of [-1, 1]) {
      part(geo.box, paint, .05, .28, .62, sx * .21 * big, wr + .42, -.32, lean, -.18);
    }
    // curved tinted windscreen
    part(geo.sph, glass, .19 * big, .14, .26, 0, wr + .80, -.64, lean, -.55);
    // upswept sport tail + seat
    part(geo.cone, body, .20 * big, .68, .15, 0, wr + .66, .58, lean, Math.PI / 2 - .22);
    part(geo.box, mats.seat, .26, .07, .38, 0, wr + .66, .20, lean);
    // LED headlight strip
    part(geo.box, mats.light, .24, .08, .05, 0, wr + .55, -.88, lean);
    // clip-on handlebars + grips
    part(geo.cyl, mats.dark, .02, .58, .02, 0, wr + .72, -.5, lean, 0, 0, Math.PI / 2);
    for (const sx of [-1, 1]) part(geo.cyl, mats.glove, .028, .14, .028, sx * .26, wr + .72, -.5, lean, 0, 0, Math.PI / 2);
    if (md === 'bolt') {
      part(geo.box, paint, .52, .035, .14, 0, wr + .92, .74, lean);
      part(geo.box, mats.dark, .03, .2, .05, .2, wr + .82, .74, lean);
      part(geo.box, mats.dark, .03, .2, .05, -.2, wr + .82, .74, lean);
    }
    headPos = [0, wr + .55, -.94];
    tailPos = [0, wr + .70, wb / 2 + .12];
  }
  if (classic) part(geo.box, mats.tail, .18, .06, .04, 0, wr + .7, wb / 2 + .06, lean);

  // Subtle bloom glow sprites on headlights & taillights
  if (bloomOn) {
    const hg = createGlowSprite(md === 'spark' ? 0x7af6ff : 0xfff0c4, 0.72, sharedMaps);
    hg.position.set(...headPos); lean.add(hg);
    const tg = createGlowSprite(md === 'spark' ? 0x7af6ff : 0xff2828, 0.58, sharedMaps);
    tg.position.set(...tailPos); lean.add(tg);
  }

  // Sculpted Rider with Capsule limbs + glossy helmet + curved visor
  const rider = new THREE.Group(); lean.add(rider);
  const jk = MStd(o.jacket, { rough: 0.62, metal: 0.08 });
  const hm = MStd(o.helmet, { rough: 0.14, metal: 0.25, env: 1.4 });
  const pants = MStd(0x24304a, { rough: 0.78, metal: 0.04 });
  const stripeMat = MStd(0xf5f5f5, { rough: 0.5, metal: 0.1 });
  const pose = {
    pebble: { tuck: .3, seat: .74, barZ: -.34, barY: .98 },
    scoot: { tuck: .06, seat: .7, barZ: -.16, barY: 1.14 },
    spark: { tuck: .74, seat: .52, barZ: -.46, barY: .66 },
    glide: { tuck: .12, seat: .74, barZ: -.22, barY: 1.18 },
    falcon: { tuck: 1.02, seat: .4, barZ: -.62, barY: .48 },
    nova: { tuck: .78, seat: .58, barZ: -.5, barY: .7 },
  }[md];
  const tuck = pose ? pose.tuck : (md === 'bison' ? 0 : md === 'hopper' ? .25 : .65);
  const seatY = wr + (pose ? pose.seat : (md === 'bison' ? .5 : .66));
  const torso = new THREE.Group(); torso.position.set(0, seatY + .05, .2); torso.rotation.x = -tuck; rider.add(torso);
  // Sculpted tapered racing jacket torso + shoulder pads + racing hump
  part(capGeo(), jk, .36, .34, .24, 0, .32, 0, torso);
  part(geo.sph, jk, .23, .14, .16, 0, .52, 0, torso);
  part(geo.sph, stripeMat, .16, .12, .12, 0, .44, .10, torso); // aero back hump
  part(geo.box, stripeMat, .39, .08, .26, 0, .44, 0, torso);
  // Glossy full-face helmet + curved reflective visor + aero crest
  part(geo.sph, hm, .21, .215, .235, 0, .79, -.02, torso);
  part(geo.sph, mats.visor, .195, .09, .14, 0, .79, -.13, torso);
  part(geo.box, hm, .045, .05, .28, 0, .99, .02, torso);

  const barZ = pose ? pose.barZ : (md === 'bison' ? -.36 : -.5), barY = wr + (pose ? pose.barY : (md === 'bison' ? 1.22 : .74));
  for (const sx of [-1, 1]) {
    const sh = new THREE.Vector3(sx * .23, seatY + .05 + .55 * Math.cos(tuck), .2 - .55 * Math.sin(tuck));
    const hd = new THREE.Vector3(sx * .27, barY, barZ);
    const arm = new THREE.Mesh(capGeo(), jk);
    arm.position.copy(sh).add(hd).multiplyScalar(.5);
    const dist = sh.distanceTo(hd);
    arm.scale.set(.105, dist * 0.52, .105);
    arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), hd.clone().sub(sh).normalize());
    arm.castShadow = true;
    rider.add(arm);
    part(geo.sph, mats.glove, .072, .072, .072, hd.x, hd.y, hd.z, rider);
  }

  // Hinged legs: hip -> thigh -> knee -> shin -> boot (exact same bone hierarchy for kick animation)
  const legs = [];
  for (const sx of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(sx * .18, seatY + .05, .16); rider.add(hip);
    const thigh = new THREE.Group(); hip.add(thigh);
    part(capGeo(), pants, .145, .22, .15, 0, -.2, 0, thigh);
    const knee = new THREE.Group(); knee.position.set(0, -.4, 0); thigh.add(knee);
    part(geo.sph, mats.dark, .08, .08, .085, 0, 0, -.03, knee); // knee slider pad
    const shin = new THREE.Group(); knee.add(shin);
    part(capGeo(), pants, .125, .20, .125, 0, -.18, 0, shin);
    const boot = new THREE.Group(); boot.position.set(0, -.38, 0); shin.add(boot);
    part(geo.box, mats.dark, .16, .11, .3, 0, -.03, .08, boot);
    hip.userData = { thigh, knee, shin, boot, side: sx };
    legs.push(hip);
  }
  root.traverse(m => { if (m.isMesh && m !== blob) m.castShadow = true; });
  return { root, lean, rider, wf, wr: wrr, legs, torso, wheelR: wr, blob };
}

/* ---------------- sculpted traffic cars & trucks ---------------- */
export function buildCarModel(color, geo, mats, sharedMaps, bloomOn) {
  const g = new THREE.Group();
  g.add(createBlobShadow(2.4, 4.9, sharedMaps));
  const body = MStd(color, { rough: 0.24, metal: 0.48, env: 1.35 });
  const glass = MStd(0x1b2b3c, { rough: 0.08, metal: 0.35, env: 1.6 });
  // Lower chassis + sculpted hood & trunk
  part(geo.box, body, 2.02, .56, 4.35, 0, .58, 0, g);
  part(geo.box, body, 1.94, .22, 1.35, 0, .92, -1.35, g, .08); // sloped hood
  // Cabin with angled windshield & rear window
  part(geo.box, body, 1.68, .54, 1.95, 0, 1.15, .15, g);
  part(geo.box, glass, 1.56, .48, .12, 0, 1.14, -.86, g, -.42); // front windshield
  part(geo.box, glass, 1.54, .46, .12, 0, 1.14, 1.16, g, .38); // rear window
  part(geo.box, glass, 1.72, .38, 1.55, 0, 1.16, .16, g); // side windows
  // Chrome bumpers & grille
  part(geo.box, mats.chrome, 1.98, .14, .12, 0, .38, -2.20, g);
  part(geo.box, mats.chrome, 1.98, .14, .12, 0, .38, 2.20, g);
  part(geo.box, mats.dark, 1.0, .24, .06, 0, .62, -2.19, g);
  // Side mirrors
  for (const sx of [-1, 1]) part(geo.box, body, .22, .12, .16, sx * 1.06, .96, -.65, g);
  // 4 Wheels with metallic alloy rims
  for (const [x, z] of [[-.94, -1.36], [.94, -1.36], [-.94, 1.36], [.94, 1.36]]) {
    const w = part(geo.cyl, mats.tyre, .37, .28, .37, x, .37, z, g); w.rotation.z = Math.PI / 2;
    const r = part(geo.cyl, mats.chrome, .22, .30, .22, x, .37, z, g); r.rotation.z = Math.PI / 2;
  }
  // Headlights + Taillights + optional glow
  for (const sx of [-.68, .68]) {
    part(geo.box, mats.light, .44, .16, .06, sx, .68, -2.20, g);
    part(geo.box, mats.tail, .48, .15, .06, sx, .70, 2.20, g);
    if (bloomOn) {
      const tg = createGlowSprite(0xff2828, 0.7, sharedMaps); tg.position.set(sx, .70, 2.26); g.add(tg);
    }
  }
  return g;
}

export function buildTruckModel(color, geo, mats, sharedMaps, bloomOn) {
  const g = new THREE.Group();
  const blob = createBlobShadow(2.9, 7.6, sharedMaps);
  blob.position.z = 1.9;
  g.add(blob);
  const cab = MStd(color, { rough: 0.28, metal: 0.42, env: 1.25 });
  const glass = MStd(0x162230, { rough: 0.08, metal: 0.35, env: 1.6 });
  const cargo = MStd(color === 0xffd040 ? 0xe8a010 : 0xe2e6ee, { rough: 0.45, metal: 0.18, env: 1.0 });
  // Cab + windshield + chrome grille & bumper
  part(geo.box, cab, 2.42, 1.15, 2.9, 0, .98, .25, g);
  part(geo.box, glass, 2.15, .68, 1.35, 0, 1.72, -.28, g);
  part(geo.box, mats.chrome, 2.46, .22, .16, 0, .46, -1.25, g);
  part(geo.box, mats.chrome, 1.4, .48, .08, 0, .92, -1.22, g);
  // Cargo box + warning stripe
  part(geo.box, cargo, 2.54, 1.72, 3.7, 0, 1.48, 3.6, g);
  part(geo.box, MStd(0xff5a1f, { rough: 0.4, metal: 0.1 }), 2.58, .18, 3.72, 0, .92, 3.6, g);
  // 6 wheels with rims
  for (const [x, z] of [[-1.08, -1.05], [1.08, -1.05], [-1.08, 1.65], [1.08, 1.65], [-1.08, 4.45], [1.08, 4.45]]) {
    const w = part(geo.cyl, mats.tyre, .43, .34, .43, x, .43, z, g); w.rotation.z = Math.PI / 2;
    const r = part(geo.cyl, mats.chrome, .24, .36, .24, x, .43, z, g); r.rotation.z = Math.PI / 2;
  }
  for (const sx of [-.82, .82]) {
    part(geo.box, mats.light, .48, .24, .08, sx, .92, -1.24, g);
    part(geo.box, mats.tail, .52, .22, .08, sx, 1.1, 5.46, g);
  }
  // Roof beacon so kids spot cross traffic early
  part(geo.sph, MStd(0xff2a2a, { rough: 0.2, metal: 0.1, emissive: 0xff1818, emInt: 0.9 }), .28, .28, .28, 0, 2.22, -.2, g);
  if (bloomOn) {
    const bg = createGlowSprite(0xff3030, 1.1, sharedMaps); bg.position.set(0, 2.3, -.2); g.add(bg);
  }
  return g;
}

/* ---------------- organic instanced foliage geometries ---------------- */
// Merge multiple simple BufferGeometries into one single BufferGeometry for InstancedMesh
function mergeGeos(list) {
  const pos = [], norm = [], idx = [];
  let vOff = 0;
  for (const g of list) {
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      norm.push(n.getX(i), n.getY(i), n.getZ(i));
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + vOff);
    } else {
      for (let i = 0; i < p.count; i++) idx.push(i + vOff);
    }
    vOff += p.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  out.setIndex(idx);
  return out;
}

let _palmCrownGeo = null;
export function getPalmCrownGeo() {
  if (_palmCrownGeo) return _palmCrownGeo;
  const parts = [];
  const nFronds = 7;
  for (let i = 0; i < nFronds; i++) {
    const a = (i / nFronds) * Math.PI * 2;
    // Inner rising frond segment
    const g1 = new THREE.ConeGeometry(0.36, 1.4, 4);
    g1.scale(1.0, 1.0, 0.22);
    g1.rotateX(Math.PI * 0.36);
    g1.translate(0, 0.22, 0.62);
    g1.rotateY(a);
    parts.push(g1);
    // Outer drooping frond tip
    const g2 = new THREE.ConeGeometry(0.28, 1.1, 4);
    g2.scale(1.0, 1.0, 0.18);
    g2.rotateX(Math.PI * 0.66);
    g2.translate(0, -0.08, 1.45);
    g2.rotateY(a);
    parts.push(g2);
  }
  // Coconuts cluster at center
  const cap = new THREE.SphereGeometry(0.28, 6, 5);
  parts.push(cap);
  _palmCrownGeo = mergeGeos(parts);
  return _palmCrownGeo;
}

let _bushGeo = null;
export function getBushGeo() {
  if (_bushGeo) return _bushGeo;
  const parts = [
    new THREE.IcosahedronGeometry(0.75, 1),
    new THREE.IcosahedronGeometry(0.55, 1).translate(0.5, -0.1, 0.2),
    new THREE.IcosahedronGeometry(0.52, 1).translate(-0.48, -0.12, -0.15),
  ];
  _bushGeo = mergeGeos(parts);
  return _bushGeo;
}

/* ---------------- natural backdrop ridges & city skyline ---------------- */
export function buildBackdropMeshes(def, track, scene, instFn, geo, rngf) {
  const th = def.theme, rnd = rngf(def.seed * 3), list = [];
  const colMap = {
    coast: 0x5c8478, canyon: 0xb0603a, city: 0x16182c, forest: 0x2e404a, snow: 0xb8c8dc,
    taj: 0x7aa078, hyd: 0xa07858, paris: 0x202034, beijing: 0x526048, london: 0x505a68,
    nyc: 0x16182c, egypt: 0xc89050, tokyo: 0x241634, sydney: 0x5c8698, rio: 0x326242,
    rome: 0xa88868, sf: 0x647886, dubai: 0x1c1632, mumbai: 0x7a6860,
    ...BACKDROP_COL_2,
  };
  const col = colMap[th] || 0x606870;
  const isCity = CITY_THEMES.has(th), isCoast = COAST_THEMES.has(th), isDesert = DESERT_THEMES.has(th);
  const cnt = isCoast ? 20 : 38;
  for (let k = 0; k < cnt; k++) {
    const a = (k / cnt) * Math.PI * 2 + (rnd() - 0.5) * 0.15;
    if (isCoast && Math.cos(a - 1) > 0.15) continue;
    const d = 1550 + rnd() * 650;
    // Lower, wider coastal hills instead of giant pyramids; tall skyline for cities
    const h = isCity ? 70 + rnd() * 170 : isCoast ? 70 + rnd() * 110 : 120 + rnd() * 210;
    const w = isCity ? 38 + rnd() * 55 : 320 + rnd() * 340;
    list.push({ x: Math.cos(a) * d, y: isCity ? track.minY + h * 0.45 - 10 : track.minY - 14, z: Math.sin(a) * d, sx: w, sy: h, sz: w, ry: rnd() * 6 });
  }
  const c = new THREE.Color(col).lerp(new THREE.Color(def.fog[0]), 0.58);
  // Soft rounded ridge domes instead of pointy cones
  const ridgeGeo = isCity ? geo.box
    : isDesert ? new THREE.CylinderGeometry(0.55, 1.0, 1, 7)
    : new THREE.SphereGeometry(0.85, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.52);
  instFn(ridgeGeo, new THREE.MeshBasicMaterial({ color: c, fog: false }), list, false);
  if (th === 'snow' || th === 'alps' || th === 'iceland') {
    const caps = list.map(it => ({ ...it, y: it.y + it.sy * 0.25, sx: it.sx * 0.52, sy: it.sy * 0.36, sz: it.sx * 0.52 }));
    instFn(new THREE.SphereGeometry(0.8, 7, 4, 0, Math.PI * 2, 0, Math.PI * 0.45), new THREE.MeshBasicMaterial({ color: 0xf0f6ff, fog: false }), caps, false);
  }
}

/* ---------------- landmarks with clear sightlines ---------------- */
export function computeLandmarkPlacement(def, track, RW, terrainYFn) {
  const lm = def.landmark;
  if (!lm) return null;
  if (isNewLandmark2(lm)) return computeLandmarkPlacement2(def, track, RW, terrainYFn);
  const tr = track, i = Math.floor(tr.N * 0.35), p = tr.P[i], r = tr.R[i], t0 = tr.T[i];
  const NEWLM = ['opera', 'redeemer', 'colosseum', 'goldengate', 'burj', 'gateway'];
  let ox, oz, oy, rotY = 0;

  if (NEWLM.includes(lm)) {
    const t1 = tr.T[(i + Math.floor(tr.N * 0.04)) % tr.N];
    const turn = Math.sign(t0.x * t1.z - t0.z * t1.x) || 1;
    // Closer & clearly visible along the straight/outside of the bend from 0.35*L - 180..220
    const cfg = {
      burj: { ahead: 160, minOff: RW + 32, maxOff: 160, clear: RW + 26 },
      colosseum: { ahead: 110, minOff: RW + 26, maxOff: 130, clear: RW + 22 },
      gateway: { ahead: 110, minOff: RW + 24, maxOff: 120, clear: RW + 20 },
      opera: { ahead: 120, minOff: RW + 28, maxOff: 140, clear: RW + 22 },
      goldengate: { ahead: 130, minOff: RW + 22, maxOff: 130, clear: RW + 18 },
      redeemer: { ahead: 140, minOff: RW + 38, maxOff: 160, clear: RW + 30 },
    }[lm];

    const minD = (x, z) => {
      let m = 1e9;
      for (let k = 0; k < tr.N; k += 2) {
        const q = tr.P[k];
        const d = Math.hypot(q.x - x, q.z - z);
        if (d < m) m = d;
      }
      return m;
    };

    ox = p.x + r.x * (RW + 34);
    oz = p.z + r.z * (RW + 34);
    let bestSide = -turn;
    for (const sg of [-turn, turn]) {
      let found = false;
      for (let off = cfg.minOff; off <= cfg.maxOff; off += 14) {
        const x = p.x + t0.x * cfg.ahead + r.x * off * sg;
        const z = p.z + t0.z * cfg.ahead + r.z * off * sg;
        if (minD(x, z) > cfg.clear) {
          ox = x; oz = z; bestSide = sg; found = true; break;
        }
      }
      if (found) break;
    }

    // Find closest track sample to (ox, oz) to compute accurate ground elevation
    let nearI = i, nearD = 1e9;
    for (let k = 0; k < tr.N; k++) {
      const d = Math.hypot(tr.P[k].x - ox, tr.P[k].z - oz);
      if (d < nearD) { nearD = d; nearI = k; }
    }
    const np = tr.P[nearI], nr = tr.R[nearI];
    const sideSign = ((ox - np.x) * nr.x + (oz - np.z) * nr.z) >= 0 ? 1 : -1;
    const tY = terrainYFn(nearI, sideSign, nearD);
    // Ensure Colosseum, Gateway, Opera sit cleanly above terrain & road level so hills never hide them
    oy = (lm === 'colosseum') ? Math.max(np.y + 4, tY + 1)
      : (lm === 'gateway' || lm === 'opera') ? Math.max(np.y + 0.5, tY)
      : (lm === 'burj') ? Math.max(np.y, tY - 1)
      : Math.max(np.y, tY - 1);

    // Orient iconic front face toward the approaching rider!
    const approachPt = tr.P[(i - Math.floor(180 / tr.step) + tr.N) % tr.N];
    const toRiderX = approachPt.x - ox, toRiderZ = approachPt.z - oz;
    const faceRiderY = Math.atan2(toRiderX, toRiderZ);
    if (lm === 'gateway' || lm === 'redeemer') rotY = faceRiderY;
    else if (lm === 'opera') rotY = faceRiderY + 0.45; // 3/4 view shows overlapping sails!
    else if (lm === 'goldengate') rotY = faceRiderY + 0.35;
    else rotY = Math.atan2(-t0.z, t0.x);

    return { lm, ox, oy, oz, rotY, clearRadius: lm === 'burj' ? 75 : 52, approachX: approachPt.x, approachZ: approachPt.z };
  }

  // Original landmarks
  const far = RW + 28;
  ox = p.x + r.x * far;
  oz = p.z + r.z * far;
  oy = p.y;
  return { lm, ox, oy, oz, rotY: 0, clearRadius: 38, approachX: p.x, approachZ: p.z };
}

export function buildLandmarkMesh(placement, geo, sharedMaps, bloomOn, scene) {
  if (!placement) return null;
  if (isNewLandmark2(placement.lm)) return buildLandmarkMesh2(placement, geo, sharedMaps, bloomOn, scene);
  const { lm, ox, oy, oz, rotY } = placement;
  const g = new THREE.Group();
  const white = MStd(0xf6f2ea, { rough: 0.35, metal: 0.08 });
  const cream = MStd(0xebdfc8, { rough: 0.45, metal: 0.06 });
  const stone = MStd(0xa8967c, { rough: 0.78, metal: 0.04 });
  const gold = MStd(0xffd24a, { rough: 0.22, metal: 0.85, env: 1.4 });
  const dark = MStd(0x282832, { rough: 0.5, metal: 0.3 });
  const iron = MStd(0x464854, { rough: 0.38, metal: 0.75 });
  const brick = MStd(0xaa5a38, { rough: 0.75, metal: 0.04 });
  const sand = MStd(0xdcb872, { rough: 0.82, metal: 0.02 });

  if (lm === 'taj') {
    part(geo.box, white, 18, 10, 18, 0, 5, 0, g);
    part(geo.sph, cream, 7, 6.5, 7, 0, 13, 0, g);
    for (const [dx, dz] of [[-10, -10], [10, -10], [-10, 10], [10, 10]]) {
      part(geo.cyl, white, 1.2, 16, 1.2, dx, 8, dz, g);
      part(geo.sph, cream, 1.6, 1.4, 1.6, dx, 16.5, dz, g);
    }
    part(geo.box, gold, 2, .4, 2, 0, 16.6, 0, g);
  } else if (lm === 'charminar') {
    part(geo.box, brick, 14, 16, 14, 0, 8, 0, g);
    for (const [dx, dz] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) {
      part(geo.cyl, brick, 1.8, 22, 1.8, dx, 11, dz, g);
      part(new THREE.ConeGeometry(2.2, 4, 8), gold, 1, 1, 1, dx, 24, dz, g);
    }
    part(geo.box, cream, 10, 4, 10, 0, 18, 0, g);
  } else if (lm === 'eiffel') {
    for (let k = 0; k < 8; k++) {
      const t = k / 7, y = 2 + t * 48, w = 10 * (1 - t * .85);
      part(geo.box, iron, w, 6, w, 0, y, 0, g);
    }
    part(geo.box, iron, 1.2, 10, 1.2, 0, 56, 0, g);
    part(geo.box, MStd(0xffe080, { rough: 0.2, emissive: 0xffd060, emInt: 1.5 }), 2.2, 1.4, 2.2, 0, 61, 0, g);
    if (bloomOn) { const sp = createGlowSprite(0xffd87a, 14, sharedMaps); sp.position.set(0, 61, 0); g.add(sp); }
  } else if (lm === 'wall') {
    for (let k = -4; k <= 4; k++) {
      part(geo.box, stone, 8, 5 + Math.abs(k) * .3, 3.5, k * 7.5, 3, k * 1.2, g);
      part(geo.box, stone, 2, 2.2, 2, k * 7.5 - 2.5, 6.5, k * 1.2, g);
      part(geo.box, stone, 2, 2.2, 2, k * 7.5 + 2.5, 6.5, k * 1.2, g);
    }
  } else if (lm === 'bigben') {
    part(geo.box, stone, 8, 36, 8, 0, 18, 0, g);
    part(geo.box, cream, 9, 6, 9, 0, 34, 0, g);
    part(new THREE.ConeGeometry(5, 10, 4), dark, 1, 1, 1, 0, 42, 0, g);
    part(geo.box, MStd(0xffe898, { rough: 0.2, emissive: 0xffd870, emInt: 0.9 }), 3.8, 3.8, .3, 0, 34, 4.6, g);
  } else if (lm === 'liberty') {
    part(geo.cyl, stone, 4, 8, 4, 0, 4, 0, g);
    const pat = MStd(0x64b09e, { rough: 0.55, metal: 0.35 });
    part(geo.box, pat, 5, 14, 5, 0, 15, 0, g);
    part(geo.box, pat, 8, 2, 2, 0, 20, 0, g);
    part(new THREE.ConeGeometry(3, 5, 6), gold, 1, 1, 1, 0, 26, 0, g);
  } else if (lm === 'pyramid') {
    part(new THREE.ConeGeometry(1, 1, 4), sand, 28, 22, 28, 0, 11, 0, g);
    part(new THREE.ConeGeometry(1, 1, 4), sand, 18, 14, 18, 22, 7, 8, g);
    part(new THREE.ConeGeometry(1, 1, 4), sand, 12, 10, 12, -18, 5, -6, g);
  } else if (lm === 'tokyo') {
    part(geo.box, MStd(0xc0c8d8, { rough: 0.3, metal: 0.6 }), 10, 40, 10, 0, 20, 0, g);
    part(geo.sph, MStd(0xff4060, { rough: 0.2, emissive: 0xff3060, emInt: 1.2 }), 6, 6, 6, 0, 44, 0, g);
    part(geo.box, MStd(0x4060ff, { rough: 0.2, emissive: 0x3060ff, emInt: 1.0 }), 14, 3, 3, 0, 12, 0, g);
  } else if (lm === 'opera') {
    // Iconic overlapping curved white sails oriented 3/4 to the approaching rider
    const sailMat = MStd(0xfaf8f2, { rough: 0.24, metal: 0.14, env: 1.3 });
    for (const [dx, dz, sc, tilt] of [[-14, 0, 1.05, .28], [-5, 1.5, 1.35, .22], [5, 0, 1.5, .18], [15, -1, 1.1, .14]]) {
      const sh = part(new THREE.SphereGeometry(1, 14, 10, 0, Math.PI, 0, Math.PI * 0.72), sailMat, 6.2 * sc, 12.5 * sc, 5.2 * sc, dx, 3.2, dz, g);
      sh.rotation.z = tilt;
      sh.material.side = THREE.DoubleSide;
    }
    part(geo.box, cream, 44, 4.5, 16, 0, 2.2, 0, g);
  } else if (lm === 'redeemer') {
    part(new THREE.ConeGeometry(1, 1, 8), MStd(0x3a7a3a, { rough: 0.88, flat: true }), 30, 34, 30, 0, 17, 0, g);
    part(geo.box, stone, 3.5, 3.5, 3.5, 0, 35, 0, g);
    const glowW = MStd(0xfff8ee, { rough: 0.4, emissive: 0xffe8c8, emInt: 0.45 });
    part(geo.box, glowW, 2.8, 12, 2.4, 0, 42.5, 0, g);
    part(geo.box, glowW, 15, 2.0, 1.8, 0, 46.5, 0, g);
    part(geo.sph, white, 1.7, 1.9, 1.7, 0, 49.4, 0, g);
  } else if (lm === 'colosseum') {
    // Raised podium + bold 3-tier travertine amphitheater with dark recessed arches & warm interior glow
    const trav = MStd(0xd8b888, { rough: 0.68, metal: 0.05, side: THREE.DoubleSide });
    const band = MStd(0x9a7850, { rough: 0.75 });
    const arch = MStd(0x382418, { rough: 0.9 });
    // solid base podium so it never floats or clips into hills
    part(geo.cyl, stone, 26.5, 24, 22.5, 0, -11, 0, g);
    const ring = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true);
    part(ring, trav, 24, 17, 20, 0, 9.5, 0, g);
    // stepped broken upper wall (classic Colosseum silhouette)
    const upper = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true, 0, Math.PI * 1.15);
    part(upper, trav, 24.1, 6, 20.1, 0, 20.5, 0, g);
    const tor = new THREE.TorusGeometry(1, .035, 6, 28);
    for (let k = 0; k < 4; k++) {
      part(tor, band, 24.3, 20.3, 24.3, 0, 2.5 + k * 4.8, 0, g).rotation.x = Math.PI / 2;
    }
    for (let tier = 0; tier < 3; tier++) {
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2;
        const m = part(geo.box, arch, 2.3, 3.2, .6, Math.cos(a) * 24.1, 4.6 + tier * 4.8, Math.sin(a) * 20.1, g);
        m.rotation.y = -a + Math.PI / 2;
      }
    }
  } else if (lm === 'goldengate') {
    const red = MStd(0xd04028, { rough: 0.38, metal: 0.42, env: 1.1 });
    for (const dx of [-24, 24]) {
      part(geo.box, red, 2.8, 42, 2.8, dx, 21, -2.4, g);
      part(geo.box, red, 2.8, 42, 2.8, dx, 21, 2.4, g);
      part(geo.box, red, 3.0, 2.4, 7, dx, 28, 0, g);
      part(geo.box, red, 3.0, 2.4, 7, dx, 36, 0, g);
      part(geo.box, red, 3.0, 2.4, 7, dx, 41, 0, g);
    }
    part(geo.box, red, 86, 2.0, 6.5, 0, 12, 0, g);
    for (let k = -9; k <= 9; k++) {
      const x = k * 4.6, ax = Math.abs(x), y = ax <= 24 ? 14 + 26 * (ax / 24) ** 2 : 40 - (ax - 24) * 1.1;
      part(geo.box, red, 4.0, .5, .5, x, y, 2.4, g);
      part(geo.box, red, 4.0, .5, .5, x, y, -2.4, g);
    }
  } else if (lm === 'burj') {
    // Monumental, unmistakable Burj Khalifa: Y-profile stepped silver-blue glass + glowing LED bands + tall spire
    const glass = MStd(0x88b8f8, { rough: 0.14, metal: 0.72, emissive: 0x3868b8, emInt: 0.85, env: 1.5 });
    glass.fog = false;
    const ledBand = new THREE.MeshBasicMaterial({ color: 0xd8f0ff, fog: false });
    const goldLed = new THREE.MeshBasicMaterial({ color: 0xffe49c, fog: false });
    // Podium base
    part(geo.cyl, MStd(0x3a4868, { rough: 0.4, metal: 0.5 }), 16, 6, 16, 0, 3, 0, g);
    const tiers = [
      [11.5, 32], [9.4, 28], [7.5, 25], [5.8, 22], [4.3, 19], [3.0, 16], [1.9, 13],
    ];
    let y = 4;
    for (let t = 0; t < tiers.length; t++) {
      const [w, h] = tiers[t];
      // 3-lobed Y-plan wings rotated 120°
      for (let wing = 0; wing < 3; wing++) {
        const a = (wing / 3) * Math.PI * 2;
        const m = part(geo.box, glass, w * 0.55, h, w * 1.05, Math.sin(a) * w * 0.34, y + h / 2, Math.cos(a) * w * 0.34, g);
        m.rotation.y = a;
      }
      // glowing LED accent ring at each setback
      part(geo.cyl, t % 2 === 0 ? ledBand : goldLed, w * 0.72, 1.1, w * 0.72, 0, y + h, 0, g);
      y += h;
    }
    // Tall gleaming spire + aviation beacon
    const spireMat = new THREE.MeshBasicMaterial({ color: 0xfff0c0, fog: false });
    part(geo.cyl, spireMat, .55, 34, .55, 0, y + 17, 0, g);
    part(geo.sph, new THREE.MeshBasicMaterial({ color: 0xff3030, fog: false }), 1.5, 1.5, 1.5, 0, y + 35, 0, g);
    if (bloomOn) {
      const sp1 = createGlowSprite(0xa8dcff, 34, sharedMaps); sp1.position.set(0, y * 0.65, 0); g.add(sp1);
      const sp2 = createGlowSprite(0xffe8a0, 22, sharedMaps); sp2.position.set(0, y + 26, 0); g.add(sp2);
      const sp3 = createGlowSprite(0xff3030, 16, sharedMaps); sp3.position.set(0, y + 35, 0); g.add(sp3);
    }
  } else if (lm === 'gateway') {
    // Iconic Gateway of India facing the approaching rider with clear open central triumphal arch!
    const ys = MStd(0xe0bc7c, { rough: 0.58, metal: 0.08, emissive: 0x3a2408, emInt: 0.25 });
    const trim = MStd(0xf4d8a0, { rough: 0.45, metal: 0.12 });
    const innerArch = MStd(0x281c14, { rough: 0.9 });
    // Podium steps
    part(geo.box, ys, 30, 2.5, 12, 0, 1.25, 0, g);
    // Left & right massive piers leaving a wide open central archway (gap x = -5.5..+5.5)
    part(geo.box, ys, 8.5, 18, 10, -9.8, 11, 0, g);
    part(geo.box, ys, 8.5, 18, 10, 9.8, 11, 0, g);
    // Arch spandrel + upper entablature
    part(geo.box, ys, 28, 7.5, 10.4, 0, 22.5, 0, g);
    part(geo.box, trim, 29.5, 1.4, 11.2, 0, 26.5, 0, g);
    // Recessed arch frame highlight
    part(geo.box, innerArch, 11.2, 2.4, 10.2, 0, 17.8, 0, g);
    // 4 corner turrets + central dome
    for (const dx of [-12.5, -5.2, 5.2, 12.5]) {
      part(geo.cyl, trim, 1.4, 5.5, 1.4, dx, 29.5, 0, g);
      part(geo.sph, trim, 1.7, 1.6, 1.7, dx, 32.5, 0, g);
    }
    part(geo.sph, cream, 4.8, 3.6, 4.8, 0, 29.5, 0, g);
    // Warm architectural uplight glow on the arch
    if (bloomOn) {
      const sp = createGlowSprite(0xffd080, 16, sharedMaps); sp.position.set(0, 16, 6); g.add(sp);
    }
  }

  g.position.set(ox, oy, oz);
  g.rotation.y = rotY;
  const sc = lm === 'redeemer' ? 2.4
    : lm === 'colosseum' ? 1.85
    : lm === 'burj' ? 1.9
    : lm === 'opera' ? 1.7
    : lm === 'gateway' ? 1.75
    : lm === 'goldengate' ? 1.45
    : lm === 'wall' ? 1.15
    : lm === 'eiffel' ? 1.2
    : 1.05;
  g.scale.setScalar(sc);
  scene.add(g);
  return g;
}

/* ---------------- rain particle system ---------------- */
export function makeRain(qual, scene) {
  const n = qual === 'low' ? 700 : qual === 'med' ? 1400 : 2200;
  const pos = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) {
    const x = (Math.random() - 0.5) * 90;
    const y = Math.random() * 40 - 4;
    const z = (Math.random() - 0.5) * 90;
    const o = i * 6;
    pos[o] = x; pos[o + 1] = y; pos[o + 2] = z;
    pos[o + 3] = x; pos[o + 4] = y - 1.35; pos[o + 5] = z;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xc8e0ff, transparent: true, opacity: 0.42, depthWrite: false });
  const lines = new THREE.LineSegments(g, mat);
  lines.frustumCulled = false;
  scene.add(lines);
  return { lines, pos, n };
}

export function stepRain(rain, dt, camPos, fwd, speed) {
  if (!rain) return;
  const a = rain.pos, c = camPos;
  const fall = 38 * dt;
  const driftX = -fwd.x * speed * dt * 0.45;
  const driftZ = -fwd.z * speed * dt * 0.45;
  const streakX = -fwd.x * Math.min(1.1, speed * 0.018);
  const streakZ = -fwd.z * Math.min(1.1, speed * 0.018);
  for (let i = 0; i < rain.n; i++) {
    const o = i * 6;
    let x = a[o] + driftX, y = a[o + 1] - fall, z = a[o + 2] + driftZ;
    if (y < c.y - 6) y += 40;
    if (y > c.y + 34) y -= 40;
    if (x > c.x + 45) x -= 90; else if (x < c.x - 45) x += 90;
    if (z > c.z + 45) z -= 90; else if (z < c.z - 45) z += 90;
    a[o] = x; a[o + 1] = y; a[o + 2] = z;
    a[o + 3] = x + streakX; a[o + 4] = y - 1.35; a[o + 5] = z + streakZ;
  }
  rain.lines.geometry.attributes.position.needsUpdate = true;
}

/* ---------------- lightweight screen-space bloom / sun flare ---------------- */
const _sunV = new THREE.Vector3();
export function drawBloomFX(fx, w, h, camera, def, isRain) {
  if (isRain) return;
  _sunV.set(...def.sun).normalize().multiplyScalar(2000).add(camera.position);
  _sunV.project(camera);
  if (_sunV.z < 1 && _sunV.x > -1.35 && _sunV.x < 1.35 && _sunV.y > -0.2 && _sunV.y < 1.35) {
    const sx = (_sunV.x * 0.5 + 0.5) * w;
    const sy = (0.5 - _sunV.y * 0.5) * h;
    const rad = Math.max(w, h) * (def.night ? 0.16 : 0.28);
    const col = new THREE.Color(def.sunCol);
    const r = Math.round(col.r * 255), g = Math.round(col.g * 255), b = Math.round(col.b * 255);
    fx.save();
    fx.globalCompositeOperation = 'lighter';
    const gr = fx.createRadialGradient(sx, sy, 0, sx, sy, rad);
    gr.addColorStop(0, `rgba(${r},${g},${b},${def.night ? 0.16 : 0.26})`);
    gr.addColorStop(0.35, `rgba(${r},${g},${b},${def.night ? 0.06 : 0.11})`);
    gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    fx.fillStyle = gr;
    fx.fillRect(0, 0, w, h);
    fx.restore();
  }
}
