import * as THREE from './three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { DRACOLoader } from './vendor/DRACOLoader.js';
import { createBlobShadow, createGlowSprite, MStd } from './graphics.js';

const gltfLoader = new GLTFLoader();
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./vendor/draco/');
gltfLoader.setDRACOLoader(dracoLoader);

const texLoader = new THREE.TextureLoader();

const MODEL_FILES = {
  sport: './assets/models/bike_sport.glb',
  cruiser: './assets/models/bike_cruiser.glb',
  street: './assets/models/bike_street.glb',
  lod: './assets/models/bike_ai_lod.glb',
};

const modelCache = {};
const texCache = new Map();
const roadAlbedoCache = new Map();

let preloadPromise = null;

export function preloadCoreModels(onProgress) {
  if (preloadPromise) return preloadPromise;
  const entries = Object.entries(MODEL_FILES);
  let done = 0;
  preloadPromise = Promise.all(
    entries.map(([key, url]) =>
      new Promise((resolve) => {
        gltfLoader.load(
          url,
          (gltf) => {
            gltf.scene.traverse(o => { if (o.isMesh) { o.userData.sharedGeo = true; if (o.geometry) o.geometry.userData.shared = true; } }); modelCache[key] = gltf.scene;
            done++;
            if (onProgress) onProgress(done / entries.length);
            resolve(gltf.scene);
          },
          undefined,
          (err) => {
            console.warn('[TiltRider] Model load failed:', url, err);
            done++;
            if (onProgress) onProgress(done / entries.length);
            resolve(null);
          }
        );
      })
    )
  );
  return preloadPromise;
}

export function modelsReady() {
  return !!(modelCache.sport && modelCache.cruiser && modelCache.street && modelCache.lod);
}

function styleForBike(md) {
  if (md === 'bison' || md === 'comet' || md === 'glide') return 'cruiser';
  if (md === 'hopper' || md === 'scoot' || md === 'pebble') return 'street';
  return 'sport';
}

const CITY_THEMES = new Set(['city', 'paris', 'london', 'nyc', 'tokyo', 'hyd', 'dubai']);
const DESERT_THEMES = new Set(['canyon', 'egypt', 'rome']);
const COAST_THEMES = new Set(['coast', 'taj', 'sydney', 'sf', 'mumbai']);

/* ---------------- Poly Haven CC0 PBR texture loader ---------------- */
function loadWebpTex(url, { srgb = true, rep = true, aniso = 8 } = {}) {
  if (texCache.has(url)) return texCache.get(url);
  const t = texLoader.load(url);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso; t.userData = { shared: true };
  texCache.set(url, t);
  return t;
}

export function getPbrSet(name, res, renderer) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const dir = `./assets/textures/${res}`;
  return {
    map: loadWebpTex(`${dir}/${name}_diff.webp`, { srgb: true, rep: true, aniso }),
    normalMap: loadWebpTex(`${dir}/${name}_nor.webp`, { srgb: false, rep: true, aniso }),
    roughnessMap: loadWebpTex(`${dir}/${name}_rough.webp`, { srgb: false, rep: true, aniso }),
  };
}

// Composites crisp lane lines & red/white curbs onto real Poly Haven CC0 asphalt albedo
export function getPolyHavenRoadAlbedo(theme, res, renderer) {
  const key = `${theme}_${res}`;
  if (roadAlbedoCache.has(key)) return roadAlbedoCache.get(key);
  const size = res === '2k' ? 1024 : 512;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); tex.userData = { shared: true };

  const paintOverlay = (img) => {
    const w = size, h = size;
    if (img) {
      g.drawImage(img, 0, 0, w, h);
      // subtle theme tint over real asphalt so city roads look deeper charcoal and desert roads slightly dusty
      const tint = theme === 'snow' ? 'rgba(180,195,215,0.22)'
        : CITY_THEMES.has(theme) ? 'rgba(12,14,22,0.34)'
        : DESERT_THEMES.has(theme) ? 'rgba(130,96,68,0.16)'
        : 'rgba(18,22,28,0.18)';
      g.fillStyle = tint;
      g.fillRect(0, 0, w, h);
    } else {
      g.fillStyle = CITY_THEMES.has(theme) ? '#2a2c35' : '#3f424a';
      g.fillRect(0, 0, w, h);
    }
    // subtle darker tire tracks
    for (const lx of [w * 0.27, w * 0.73]) {
      const gr = g.createLinearGradient(lx - w * 0.08, 0, lx + w * 0.08, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(0.5, 'rgba(0,0,0,0.18)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(lx - w * 0.08, 0, w * 0.16, h);
    }
    // rumble curbs
    const cw = w * 0.058;
    const step = h / 8;
    for (let y = 0; y < h; y += step) {
      g.fillStyle = (Math.round(y / step) % 2) ? 'rgba(242,242,242,0.94)' : 'rgba(214,38,40,0.94)';
      g.fillRect(0, y, cw, step);
      g.fillRect(w - cw, y, cw, step);
    }
    // edge solid lines
    g.fillStyle = 'rgba(246,246,246,0.92)';
    g.fillRect(cw + w * 0.008, 0, w * 0.022, h);
    g.fillRect(w - cw - w * 0.030, 0, w * 0.022, h);
    // center dashed line
    g.fillStyle = CITY_THEMES.has(theme) ? 'rgba(255,210,58,0.94)' : 'rgba(244,244,244,0.92)';
    g.fillRect(w * 0.5 - w * 0.015, 0, w * 0.03, h * 0.56);
    // lane dividers
    g.fillStyle = 'rgba(255,255,255,0.84)';
    g.fillRect(w * 0.28 - w * 0.008, 0, w * 0.016, h * 0.40);
    g.fillRect(w * 0.72 - w * 0.008, h * 0.50, w * 0.016, h * 0.40);
    if (theme === 'snow') {
      g.fillStyle = 'rgba(235,245,255,0.28)';
      g.fillRect(0, 0, w * 0.14, h);
      g.fillRect(w * 0.86, 0, w * 0.14, h);
    }
    tex.needsUpdate = true;
  };

  paintOverlay(null);
  const img = new Image();
  img.onload = () => paintOverlay(img);
  img.src = `./assets/textures/${res}/asphalt_diff.webp`;

  roadAlbedoCache.set(key, tex);
  return tex;
}

export function terrainPbrName(theme, side) {
  if (theme === 'snow') return 'snow';
  if (theme === 'alps') return 'grass';
  if (theme === 'venice') return side < 0 ? 'sand' : 'concrete';
  if (theme === 'santorini') return side < 0 ? 'sand' : 'rock';
  if (theme === 'iceland') return side < 0 ? 'sand' : 'snow';
  if (theme === 'niagara') return side < 0 ? 'rock' : 'grass';
  if (CITY_THEMES.has(theme)) return 'concrete';
  if (COAST_THEMES.has(theme)) return side < 0 ? 'sand' : 'grass';
  if (theme === 'egypt') return 'sand';
  if (theme === 'canyon') return 'rock';
  if (theme === 'rome') return 'dirt';
  return 'grass';
}

// Anti-tiling macro detail variation injected into MeshStandardMaterial via onBeforeCompile
export function applyAntiTiling(mat, strength = 0.14) {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPosAT;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorldPosAT = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPosAT;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float at1 = sin(vWorldPosAT.x * 0.043 + vWorldPosAT.z * 0.037) * cos(vWorldPosAT.z * 0.029 - vWorldPosAT.x * 0.021);
        float at2 = sin(vWorldPosAT.x * 0.13 - vWorldPosAT.z * 0.11);
        diffuseColor.rgb *= (1.0 + (at1 * 0.65 + at2 * 0.35) * ${strength.toFixed(3)});`
      );
  };
  mat.customProgramCacheKey = () => 'antiTile_' + strength;
}

/* ---------------- Blender GLB bike instantiator ---------------- */
export function buildBlenderBike(o, geo, mats, decalTexFn, sharedMaps, bloomOn, useLod = false) {
  const style = useLod ? 'lod' : styleForBike(o.model);
  const src = modelCache[style] || modelCache.sport;
  if (!src) return null;

  const root = new THREE.Group();
  const lean = new THREE.Group();
  root.add(lean);

  const blob = createBlobShadow(1.38, 2.8, sharedMaps);
  root.add(blob);

  const clone = src.clone(true);
  lean.add(clone);

  // Subtle per-bike silhouette/variant differentiation across all 11 shop bikes
  const md = o.model;
  if (md === 'pebble') clone.scale.set(0.84, 0.80, 0.82);
  else if (md === 'falcon') clone.scale.set(0.95, 0.94, 1.12);
  else if (md === 'bolt') clone.scale.set(1.06, 1.03, 1.05);
  else if (md === 'nova') clone.scale.set(1.05, 1.04, 1.06);
  else if (md === 'glide') clone.scale.set(1.12, 1.05, 1.08);

  // Live recolorable PBR materials (keeping baked Blender AO vertex colors!)
  const paintTex = decalTexFn(o.paint, o.decal);
  const paintMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: paintTex,
    roughness: 0.20,
    metalness: 0.48,
    envMapIntensity: 1.4,
    vertexColors: true,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(o.paint),
    roughness: 0.22,
    metalness: 0.50,
    envMapIntensity: 1.35,
    vertexColors: true,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(o.helmet),
    roughness: 0.14,
    metalness: 0.26,
    envMapIntensity: 1.45,
    vertexColors: true,
  });
  const jacketMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(o.jacket),
    roughness: 0.58,
    metalness: 0.08,
    envMapIntensity: 0.9,
    vertexColors: true,
  });

  const extraMatMap = {
    PaintMat: paintMat,
    PaintAccentMat: accentMat,
    HelmetMat: helmetMat,
    JacketMat: jacketMat,
    ChromeMat: mats.chrome,
    GoldMat: mats.gold,
    DarkMetalMat: mats.dark,
    TyreMat: mats.tyre,
    SeatMat: mats.seat,
    VisorMat: mats.visor,
    HeadlightMat: md === 'spark' ? mats.glow : mats.light,
    TaillightMat: md === 'spark' ? mats.glow : mats.tail,
    GloveMat: mats.glove,
  };

  clone.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    const oldM = obj.material;
    const mName = oldM && oldM.name ? oldM.name : '';
    const hasVC = !!(obj.geometry && obj.geometry.attributes && obj.geometry.attributes.color);
    if (extraMatMap[mName]) {
      const target = extraMatMap[mName];
      // Clone shared mat if vertexColors needed without mutating global mats
      if (hasVC && !target.vertexColors && target !== paintMat && target !== accentMat && target !== helmetMat && target !== jacketMat) {
        const cm = target.clone();
        cm.vertexColors = true;
        obj.material = cm;
      } else {
        obj.material = target;
      }
    } else if (mName === 'GlassMat') {
      obj.material = MStd(0x9ed8ff, { rough: 0.06, metal: 0.18, env: 1.6, transparent: true, opacity: 0.45 });
    } else if (mName === 'JacketStripeMat') {
      const sm = MStd(0xf5f5f7, { rough: 0.46, metal: 0.08 });
      if (hasVC) sm.vertexColors = true;
      obj.material = sm;
    } else if (mName === 'PantsMat') {
      const pm = MStd(0x22304c, { rough: 0.78, metal: 0.04 });
      if (hasVC) pm.vertexColors = true;
      obj.material = pm;
    }
  });

  // Signature shop bike add-ons (Nova twin-tier wing, Bolt rear wing, Spark neon underglow, Glide panniers)
  if (md === 'bolt' || md === 'nova') {
    const wing = new THREE.Mesh(geo.box, accentMat);
    wing.scale.set(md === 'nova' ? 0.64 : 0.50, 0.035, 0.16);
    wing.position.set(0, 1.16, 0.80);
    wing.castShadow = true;
    clone.add(wing);
    if (md === 'nova') {
      const wing2 = new THREE.Mesh(geo.box, mats.gold);
      wing2.scale.set(0.46, 0.025, 0.12);
      wing2.position.set(0, 1.30, 0.82);
      clone.add(wing2);
    }
  } else if (md === 'spark') {
    const bar = new THREE.Mesh(geo.box, mats.glow);
    bar.scale.set(0.40, 0.04, 0.88);
    bar.position.set(0, 0.56, 0.0);
    clone.add(bar);
  } else if (md === 'glide') {
    for (const sx of [-1, 1]) {
      const bag = new THREE.Mesh(geo.box, accentMat);
      bag.scale.set(0.24, 0.30, 0.48);
      bag.position.set(sx * 0.34, 0.62, 0.46);
      bag.castShadow = true;
      clone.add(bag);
    }
  }

  // Optional bloom glow sprites on headlights & taillights
  if (bloomOn) {
    const hg = createGlowSprite(md === 'spark' ? 0x7af6ff : 0xfff0c4, 0.72, sharedMaps);
    hg.position.set(0, 0.84, -0.96);
    clone.add(hg);
    const tg = createGlowSprite(md === 'spark' ? 0x7af6ff : 0xff2828, 0.58, sharedMaps);
    tg.position.set(0, style === 'cruiser' ? 0.76 : 1.02, style === 'cruiser' ? 1.0 : 0.94);
    clone.add(tg);
  }

  // Extract named animated pivots from the Blender GLB
  const wf = clone.getObjectByName('WheelFront') || new THREE.Group();
  const wr = clone.getObjectByName('WheelRear') || new THREE.Group();
  const rider = clone.getObjectByName('RiderRoot') || new THREE.Group();
  const torso = clone.getObjectByName('RiderTorso') || new THREE.Group();

  const legs = [];
  for (const [sideTag, sx] of [['L', -1], ['R', 1]]) {
    const hip = clone.getObjectByName(`Leg${sideTag}_Hip`);
    const thigh = clone.getObjectByName(`Leg${sideTag}_Thigh`);
    const knee = clone.getObjectByName(`Leg${sideTag}_Knee`);
    const shin = clone.getObjectByName(`Leg${sideTag}_Shin`);
    const boot = clone.getObjectByName(`Leg${sideTag}_Boot`);
    if (hip && thigh && knee && shin && boot) {
      hip.userData = { thigh, knee, shin, boot, side: sx };
      legs.push(hip);
    }
  }

  const wheelR = style === 'cruiser' ? 0.34 : style === 'street' ? 0.35 : 0.32;
  return { root, lean, rider, wf, wr, legs, torso, wheelR, blob };
}
