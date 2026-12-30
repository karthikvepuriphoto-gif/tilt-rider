import * as THREE from './three.module.min.js';
import { MStd, createGlowSprite, getBushGeo } from './graphics.js';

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

export const NEW_TRACKS_2 = [
  {
    id: 'lincoln', name: 'Lincoln Hometown Run', desc: 'Nebraska State Capitol, Memorial Stadium, Haymarket brick and golden cornfields!',
    theme: 'lincoln', landmark: 'lincoln', rw: 10.2, R: 440, seed: 222,
    rad: [[2, .11, .4], [3, .07, 1.3], [5, .035, .8]], hills: [[2, 4, 0], [5, 1.5, 1]],
    laps: 2, traffic: 8, obst: 6, cross: 4, ramps: 3, bumps: 2, diff: 1,
    sky: [0x3882d8, 0xffe4b4, 0x98c4e0], sun: [-0.55, 0.38, -0.45], sunCol: 0xfff0c8, sunInt: 2.8,
    hemi: [0xe0f0ff, 0x9a8c54, 1.3], fog: [0xefe0c2, 160, 1250], grip: 1,
    art: 'linear-gradient(#3882d8,#ffe4b4 55%,#d4a020 56%,#cc1820 72%,#5a8f38 73%)'
  },
  {
    id: 'fuji', name: 'Tokyo & Mt. Fuji', desc: 'Neon streets into cherry blossoms, a giant Torii gate and snow-capped Mt. Fuji!',
    theme: 'fuji', landmark: 'fuji', rw: 9.8, R: 460, seed: 233,
    rad: [[2, .12, 1.1], [4, .07, .2], [6, .035, 1.7]], hills: [[2, 10, .3], [4, 4, 1.5]],
    laps: 2, traffic: 10, obst: 7, cross: 4, ramps: 4, bumps: 2, diff: 2,
    sky: [0x4a88dc, 0xffd8e4, 0xa8c4e4], sun: [0.45, 0.42, -0.5], sunCol: 0xfff2e8, sunInt: 2.7,
    hemi: [0xffeaf4, 0x5c7a52, 1.3], fog: [0xf0dce4, 150, 1250], grip: 1,
    art: 'linear-gradient(#4a88dc,#ffd8e4 52%,#ffffff 53%,#506090 66%,#ff8fb8 67%)'
  },
  {
    id: 'alps', name: 'Swiss Alps Pass', desc: 'Climb past chalets and grazing cows toward the snow-capped Matterhorn!',
    theme: 'alps', landmark: 'matterhorn', rw: 9.4, R: 485, seed: 244,
    rad: [[3, .12, .6], [5, .07, 1.8], [7, .03, .2]], hills: [[2, 20, 0], [4, 8, 1.2]],
    laps: 2, traffic: 4, obst: 8, cross: 2, ramps: 4, bumps: 3, diff: 3,
    sky: [0x2a76d4, 0xd8ecff, 0x9ab8d8], sun: [0.55, 0.52, -0.35], sunCol: 0xfffaf0, sunInt: 2.9,
    hemi: [0xeaf4ff, 0x4c7a42, 1.35], fog: [0xd8e8f6, 150, 1250], grip: .94,
    art: 'linear-gradient(#2a76d4,#d8ecff 50%,#ffffff 51%,#5a9c42 68%)'
  },
  {
    id: 'venice', name: 'Venice Canal Dash', desc: 'Zoom beside gondolas, arched bridges and St Mark\'s Campanile!',
    theme: 'venice', landmark: 'venice', rw: 9.8, R: 430, seed: 255,
    rad: [[2, .13, .2], [4, .07, 1.4], [6, .03, .7]], hills: [[2, 2, 0], [5, 1, 1]],
    laps: 2, traffic: 9, obst: 7, cross: 4, ramps: 3, bumps: 2, diff: 2,
    sky: [0x3c84d4, 0xffe2be, 0x8cc2d8], sun: [-0.45, 0.36, -0.55], sunCol: 0xffebd0, sunInt: 2.7,
    hemi: [0xeaf2ff, 0xa87654, 1.25], fog: [0xf0dec6, 145, 1150], grip: .98,
    art: 'linear-gradient(#3c84d4,#ffe2be 54%,#c8603c 55%,#1b86a8 72%)'
  },
  {
    id: 'santorini', name: 'Santorini Sunset', desc: 'White and blue-domed cliff village overlooking the golden Aegean Sea!',
    theme: 'santorini', landmark: 'santorini', rw: 9.6, R: 445, seed: 268,
    rad: [[2, .12, 1.6], [3, .08, .4], [5, .04, 1.2]], hills: [[2, 12, .4], [5, 4, 1.6]],
    laps: 2, traffic: 6, obst: 7, cross: 3, ramps: 4, bumps: 2, diff: 2,
    sky: [0x3858a8, 0xffa66e, 0xd87c68], sun: [-0.68, 0.18, -0.35], sunCol: 0xffb878, sunInt: 2.6,
    hemi: [0xffdec8, 0x506890, 1.25], fog: [0xf0b290, 140, 1150], grip: .98,
    art: 'linear-gradient(#3858a8,#ffa66e 52%,#ffffff 53%,#1e66d0 64%,#1658a0 74%)'
  },
  {
    id: 'machu', name: 'Machu Picchu Trail', desc: 'Misty Andes mountain pass with Inca terraces, stone ruins and llamas!',
    theme: 'machu', landmark: 'machu', rw: 9.4, R: 475, seed: 277,
    rad: [[3, .11, 1.4], [5, .07, .3], [7, .035, 2.0]], hills: [[3, 18, .2], [5, 7, 1.4]],
    laps: 2, traffic: 4, obst: 9, cross: 2, ramps: 4, bumps: 3, diff: 3,
    sky: [0x4c7ea8, 0xd8e6dc, 0x789880], sun: [0.4, 0.48, -0.5], sunCol: 0xfff4e0, sunInt: 2.4,
    hemi: [0xe0efe6, 0x3a6434, 1.3], fog: [0xcadcd2, 115, 1000], grip: .95,
    art: 'linear-gradient(#4c7ea8,#d8e6dc 52%,#3a7a38 53%,#8a8474 72%)'
  },
  {
    id: 'niagara', name: 'Niagara Falls Run', desc: 'Autumn trees, rainbow mist, tour boat and the roaring Niagara waterfall!',
    theme: 'niagara', landmark: 'niagara', rw: 10.0, R: 450, seed: 288,
    rad: [[2, .12, .7], [4, .07, 1.9], [6, .03, .4]], hills: [[2, 6, 0], [5, 2, 1]],
    laps: 2, traffic: 8, obst: 7, cross: 4, ramps: 4, bumps: 2, diff: 3,
    sky: [0x3884d8, 0xd8ecff, 0x7eb8d0], sun: [0.5, 0.45, -0.45], sunCol: 0xfff4dc, sunInt: 2.7,
    hemi: [0xe4f4ff, 0x8a5828, 1.3], fog: [0xd4e8f4, 140, 1150], grip: .96,
    art: 'linear-gradient(#3884d8,#d8ecff 50%,#e06820 51%,#1e82a0 72%)'
  },
  {
    id: 'iceland', name: 'Iceland Aurora Run', desc: 'Midnight ride under dancing Northern Lights, black sand beach and basalt church!',
    theme: 'iceland', landmark: 'iceland', rw: 9.8, R: 465, seed: 299,
    rad: [[2, .13, 1.2], [4, .08, .5], [6, .035, 1.8]], hills: [[2, 9, .3], [5, 3, 1.5]],
    laps: 2, traffic: 5, obst: 8, cross: 2, ramps: 4, bumps: 2, diff: 4,
    sky: [0x040918, 0x0e2838, 0x08101c], sun: [0.25, 0.55, 0.35], sunCol: 0x80ffd0, sunInt: 1.05,
    hemi: [0x48b898, 0x161c24, 1.25], fog: [0x0e1c28, 110, 980], grip: .90, night: true, aurora: true,
    art: 'linear-gradient(#040918,#10d890 44%,#6040c8 56%,#1e2228 60%,#e8f2ff 78%)'
  },
];

export const THEMECOL_2 = {
  lincoln: { L: ['#8ca448', '#c8a842', '#d2b24c', '#74983e', '#688c36'], R: ['#a89678', '#8a9c46', '#72943a', '#5e8230', '#709040'], base: 0x6b8c3c },
  fuji: { L: ['#889098', '#689848', '#52863a', '#447430', '#587848'], R: ['#9098a0', '#709c50', '#5a8a3e', '#487632', '#60804c'], base: 0x527a44 },
  alps: { L: ['#6aa044', '#569438', '#4c8434', '#d8e4f0', '#f4f8ff'], base: 0x4e8438 },
  venice: { L: ['#b8b0a0', '#9a9488', '#6a8a98', '#207898', '#1a6888'], R: ['#c8b8a0', '#b8a890', '#a89880', '#988874', '#887a68'], base: 0x1b7c9c },
  santorini: { L: ['#b8a898', '#988878', '#687078', '#2068a8', '#165898'], R: ['#c8b8a8', '#b09888', '#947c6c', '#806858', '#9a8474'], base: 0x1664aa },
  machu: { L: ['#60883e', '#4c7c32', '#3c6c28', '#305c22', '#446a34'], base: 0x365c28 },
  niagara: { L: ['#9a8a68', '#788a58', '#5a7868', '#1e7688', '#186478'], R: ['#a88048', '#8c6e38', '#6a6830', '#585a2a', '#6e6434'], base: 0x1c7288 },
  iceland: { L: ['#26282e', '#1e2026', '#181a20', '#161c24', '#141c28'], R: ['#303640', '#485260', '#a8b8c8', '#dce8f4', '#edf4fc'], base: 0x142230 },
};

export const WATER_THEMES_2 = new Set(['venice', 'santorini', 'niagara', 'iceland']);
export const NEW_THEMES_2 = new Set(NEW_TRACKS_2.map(t => t.theme));

export const BACKDROP_COL_2 = {
  lincoln: 0x6a8e4a,
  fuji: 0x586c94,
  alps: 0x7090b8,
  venice: 0x7898a8,
  santorini: 0x7a6880,
  machu: 0x3a6448,
  niagara: 0x8a643c,
  iceland: 0x162230,
};

const NEWLM2 = ['lincoln', 'fuji', 'matterhorn', 'venice', 'santorini', 'machu', 'niagara', 'iceland'];
export function isNewLandmark2(lm) { return NEWLM2.includes(lm); }

export function computeLandmarkPlacement2(def, tr, RW, terrainYFn) {
  const lm = def.landmark;
  const i = Math.floor(tr.N * 0.35), p = tr.P[i], r = tr.R[i], t0 = tr.T[i];
  const t1 = tr.T[(i + Math.floor(tr.N * 0.04)) % tr.N];
  const turn = Math.sign(t0.x * t1.z - t0.z * t1.x) || 1;

  const cfg = {
    lincoln:    { ahead: 120, minOff: RW + 26, maxOff: 130, clear: RW + 22, clearR: 62 },
    fuji:       { ahead: 190, minOff: RW + 38, maxOff: 170, clear: RW + 30, clearR: 75 },
    matterhorn: { ahead: 175, minOff: RW + 38, maxOff: 165, clear: RW + 28, clearR: 72 },
    venice:     { ahead: 115, minOff: RW + 24, maxOff: 125, clear: RW + 20, clearR: 54 },
    santorini:  { ahead: 115, minOff: RW + 24, maxOff: 130, clear: RW + 20, clearR: 54 },
    machu:      { ahead: 120, minOff: RW + 26, maxOff: 135, clear: RW + 22, clearR: 56 },
    niagara:    { ahead: 130, minOff: RW + 26, maxOff: 140, clear: RW + 22, clearR: 64 },
    iceland:    { ahead: 105, minOff: RW + 20, maxOff: 115, clear: RW + 18, clearR: 54 },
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

  let ox = p.x + r.x * (RW + 34), oz = p.z + r.z * (RW + 34);
  // Prefer seaside/canal side (-1) for Niagara waterfall so it faces the river, hillside (+1) for Santorini/Venice/Lincoln
  const sideOrder = (lm === 'niagara') ? [-1, 1] : (lm === 'santorini' || lm === 'venice') ? [1, -1] : [-turn, turn];
  for (const sg of sideOrder) {
    let found = false;
    for (let off = cfg.minOff; off <= cfg.maxOff; off += 14) {
      const x = p.x + t0.x * cfg.ahead + r.x * off * sg;
      const z = p.z + t0.z * cfg.ahead + r.z * off * sg;
      if (minD(x, z) > cfg.clear) { ox = x; oz = z; found = true; break; }
    }
    if (found) break;
  }

  let nearI = i, nearD = 1e9;
  for (let k = 0; k < tr.N; k++) {
    const d = Math.hypot(tr.P[k].x - ox, tr.P[k].z - oz);
    if (d < nearD) { nearD = d; nearI = k; }
  }
  const np = tr.P[nearI], nr = tr.R[nearI];
  const sideSign = ((ox - np.x) * nr.x + (oz - np.z) * nr.z) >= 0 ? 1 : -1;
  const tY = terrainYFn(nearI, sideSign, nearD);
  const oy = (lm === 'niagara') ? np.y - 4
    : (lm === 'santorini') ? Math.max(np.y + 9, tY + 6)
    : (lm === 'machu') ? Math.max(np.y + 3, tY)
    : Math.max(np.y, tY - 1);

  const approachPt = tr.P[(i - Math.floor(170 / tr.step) + tr.N) % tr.N];
  const rotY = Math.atan2(approachPt.x - ox, approachPt.z - oz);

  return { lm, ox, oy, oz, rotY, clearRadius: cfg.clearR, approachX: approachPt.x, approachZ: approachPt.z };
}

export function buildLandmarkMesh2(placement, geo, sharedMaps, bloomOn, scene) {
  const { lm, ox, oy, oz, rotY } = placement;
  const g = new THREE.Group();

  const white = MStd(0xf6f4ee, { rough: 0.38, metal: 0.06 });
  const limestone = MStd(0xe8dec8, { rough: 0.52, metal: 0.05 });
  const gold = MStd(0xffcf38, { rough: 0.18, metal: 0.90, emissive: 0x705008, emInt: 0.35, env: 1.5 });
  const red = MStd(0xc81822, { rough: 0.42, metal: 0.12 });
  const brick = MStd(0xb44c34, { rough: 0.72, metal: 0.04 });
  const stone = MStd(0x8c8678, { rough: 0.85, metal: 0.03 });
  const snowM = MStd(0xf4f8ff, { rough: 0.45, metal: 0.05 });
  snowM.fog = false;

  if (lm === 'lincoln') {
    // 1. Nebraska State Capitol: wide limestone square base + tall 400ft-style tower + golden dome + Sower statue!
    part(geo.box, limestone, 28, 7, 28, 0, 3.5, 0, g);
    part(geo.box, limestone, 22, 4, 22, 0, 9, 0, g);
    // Main Capitol tower
    part(geo.box, limestone, 9.5, 42, 9.5, 0, 30, 0, g);
    // Corner pilasters & setback
    part(geo.box, limestone, 7.6, 7, 7.6, 0, 54, 0, g);
    // Golden ribbed dome
    part(geo.sph, gold, 4.4, 4.2, 4.4, 0, 58.5, 0, g);
    // Golden Sower pedestal + Sower statue silhouette on top!
    part(geo.cyl, gold, 0.8, 3.2, 0.8, 0, 63.6, 0, g);
    part(geo.box, gold, 1.8, 2.8, 1.0, 0, 66.2, 0, g); // Sower torso
    part(geo.box, gold, 3.2, 0.65, 0.7, 0.6, 66.8, 0, g); // sowing arm
    part(geo.sph, gold, 0.65, 0.75, 0.65, 0, 68.2, 0, g); // head
    if (bloomOn) {
      const sp = createGlowSprite(0xffe070, 20, sharedMaps); sp.position.set(0, 63, 0); g.add(sp);
    }

    // 2. Memorial Stadium in Huskers Red right beside the Capitol!
    const st = new THREE.Group();
    st.position.set(30, 0, 4);
    part(geo.box, red, 26, 8, 20, 0, 4, 0, st); // lower red brick bowl
    part(geo.box, red, 28, 4.5, 5, 0, 9.5, -8.5, st); // north upper deck
    part(geo.box, red, 28, 4.5, 5, 0, 9.5, 8.5, st);  // south upper deck
    part(geo.box, MStd(0x2e8c38, { rough: 0.8 }), 20, 0.4, 12, 0, 8.2, 0, st); // turf field
    part(geo.box, white, 20, 0.45, 0.4, 0, 8.25, 0, st); // 50-yard line
    // 4 glowing stadium light towers
    const lampM = MStd(0xfff6d8, { rough: 0.15, emissive: 0xffe8a0, emInt: 2.0 });
    for (const [lx, lz] of [[-12, -9], [12, -9], [-12, 9], [12, 9]]) {
      part(geo.cyl, stone, 0.45, 16, 0.45, lx, 14, lz, st);
      part(geo.box, lampM, 3.2, 1.4, 0.7, lx, 22.5, lz, st);
    }
    g.add(st);

  } else if (lm === 'fuji') {
    // Monumental snow-capped Mt. Fuji + iconic vermilion Torii gate in front!
    const fujiBase = MStd(0x4a5a82, { rough: 0.85, flat: true });
    fujiBase.fog = false;
    // Broad volcanic cone + white snow cap
    part(new THREE.ConeGeometry(1, 1, 20), fujiBase, 88, 66, 88, 0, 33, -26, g);
    part(new THREE.ConeGeometry(0.36, 1, 20), snowM, 46, 29, 46, 0, 52.5, -26, g);
    // Bold vermilion-red Torii gate prominently in front of Fuji
    const torii = MStd(0xd82820, { rough: 0.35, metal: 0.08 });
    const darkRoof = MStd(0x1e2028, { rough: 0.5 });
    for (const dx of [-11, 11]) {
      part(geo.cyl, torii, 1.35, 30, 1.35, dx, 15, 24, g);
      part(geo.cyl, darkRoof, 1.7, 3.6, 1.7, dx, 1.8, 24, g);
    }
    part(geo.box, torii, 31, 2.6, 2.0, 0, 29.5, 24, g); // top kasagi beam
    part(geo.box, darkRoof, 33, 1.1, 2.4, 0, 31.2, 24, g); // dark cap
    part(geo.box, torii, 26, 1.8, 1.6, 0, 23.5, 24, g); // lower nuki beam
    part(geo.box, gold, 2.8, 3.8, 1.8, 0, 26.5, 24, g); // center plaque

  } else if (lm === 'matterhorn') {
    // Iconic crooked-pyramid Matterhorn peak with granite faces & bright snow ridges
    const rockM = MStd(0x5a6272, { rough: 0.88, flat: true });
    rockM.fog = false;
    const m1 = part(new THREE.ConeGeometry(1, 1, 5), rockM, 52, 82, 46, 0, 40, 0, g);
    m1.rotation.z = 0.09; // signature slight Matterhorn bend!
    const m2 = part(new THREE.ConeGeometry(1, 1, 4), snowM, 34, 48, 30, 3, 58, 3, g);
    m2.rotation.z = 0.09;
    // Flanking glacier shoulders
    part(new THREE.ConeGeometry(1, 1, 6), rockM, 36, 46, 36, -34, 22, -8, g);
    part(new THREE.ConeGeometry(1, 1, 6), snowM, 24, 28, 24, -34, 34, -8, g);
    part(new THREE.ConeGeometry(1, 1, 6), rockM, 34, 42, 34, 36, 20, -10, g);
    part(new THREE.ConeGeometry(1, 1, 6), snowM, 22, 26, 22, 36, 32, -10, g);

  } else if (lm === 'venice') {
    // St Mark's Campanile (red-brick shaft, white marble belfry, pyramidal spire, golden angel)
    part(geo.box, brick, 10, 42, 10, 0, 21, 0, g);
    part(geo.box, limestone, 10.6, 1.5, 10.6, 0, 42.5, 0, g);
    part(geo.box, white, 9.6, 8.5, 9.6, 0, 47.5, 0, g); // belfry
    // Dark belfry arches on front face
    const dark = MStd(0x222028, { rough: 0.9 });
    for (const dx of [-2.8, 0, 2.8]) part(geo.box, dark, 1.6, 5.2, 0.5, dx, 47.2, 4.7, g);
    part(new THREE.ConeGeometry(6.8, 16, 4), brick, 1, 1, 1, 0, 60, 0, g).rotation.y = Math.PI / 4;
    part(geo.sph, gold, 1.2, 1.8, 1.2, 0, 69, 0, g); // golden finial
    // Doge's Palace inspired side wing with cream colonnade
    part(geo.box, MStd(0xe8c4a8, { rough: 0.6 }), 26, 14, 12, 20, 7, 0, g);
    part(geo.box, white, 26.4, 5, 12.4, 20, 2.5, 0, g);

  } else if (lm === 'santorini') {
    // Cascading whitewashed cliff village with gleaming cobalt-blue domes & bell-arch!
    const domeBlue = MStd(0x1866e0, { rough: 0.22, metal: 0.18, env: 1.4 });
    // Deep cliff rock podium
    part(geo.box, MStd(0x7c685c, { rough: 0.9 }), 46, 22, 26, 0, -10, 0, g);
    // Main white church + iconic cobalt-blue dome
    part(geo.box, white, 16, 12, 14, 0, 6, 0, g);
    part(geo.sph, domeBlue, 7.2, 6.2, 7.2, 0, 12.5, 0, g);
    part(geo.box, white, 0.7, 3.2, 0.7, 0, 20, 0, g); // cross
    part(geo.box, white, 2.2, 0.6, 0.6, 0, 20.6, 0, g);
    // Flanking terraced white cubic houses + smaller blue domes
    part(geo.box, white, 12, 9, 10, -15, 4.5, 4, g);
    part(geo.sph, domeBlue, 4.8, 4.0, 4.8, -15, 9.5, 4, g);
    part(geo.box, white, 13, 15, 11, 15, 7.5, -3, g);
    part(geo.sph, domeBlue, 5.2, 4.4, 5.2, 15, 15.5, -3, g);
    // Classic 3-bell white wall arch
    part(geo.box, white, 9, 6, 1.4, -7, 15, 5, g);
    for (const dx of [-2.4, 0, 2.4]) part(geo.sph, gold, 0.65, 0.85, 0.65, -7 + dx, 14.2, 5, g);

  } else if (lm === 'machu') {
    // Stepped green Inca terraces + weathered stone ruins + dramatic emerald Huayna Picchu peak!
    const peakM = MStd(0x2e6e34, { rough: 0.88, flat: true });
    peakM.fog = false;
    part(new THREE.ConeGeometry(1, 1, 7), peakM, 34, 66, 30, 8, 30, -24, g);
    part(new THREE.ConeGeometry(1, 1, 6), MStd(0x3a7a3e, { rough: 0.88, flat: true }), 26, 44, 24, -22, 19, -20, g);
    // 4 stepped stone/grass agricultural terraces
    for (let t = 0; t < 4; t++) {
      const w = 44 - t * 4, y = t * 3.8;
      part(geo.box, stone, w, 3.6, 18 - t * 2, 0, y + 1.8, 4 - t * 3, g);
      part(geo.box, MStd(0x4a8e38, { rough: 0.85 }), w - 0.6, 0.6, 17 - t * 2, 0, y + 3.7, 4 - t * 3, g);
    }
    // Inca stone temple ruins with gabled walls on top terrace
    for (const dx of [-10, 0, 10]) {
      part(geo.box, stone, 7.5, 6.5, 6, dx, 18.5, -5, g);
      part(new THREE.ConeGeometry(5.5, 3.5, 4), stone, 1, 1, 1, dx, 23.2, -5, g).rotation.y = Math.PI / 4;
    }

  } else if (lm === 'niagara') {
    // Roaring Horseshoe Niagara Waterfall + Rainbow Arc + Maid of the Mist Boat!
    const cliff = MStd(0x5a5650, { rough: 0.92, flat: true });
    const waterFall = MStd(0xd8f4ff, { rough: 0.15, metal: 0.1, emissive: 0x70c8e8, emInt: 0.65, env: 1.4 });
    const foam = MStd(0xffffff, { rough: 0.5, emissive: 0xd0f0ff, emInt: 0.45 });
    // Horseshoe curved rock cliff + cascading white/cyan waterfall curtain
    for (let k = -3; k <= 3; k++) {
      const a = k * 0.24;
      const cx = Math.sin(a) * 34, cz = -Math.cos(a) * 16;
      const m = part(geo.box, cliff, 11, 24, 9, cx, 10, cz - 4, g); m.rotation.y = -a;
      const wf = part(geo.box, waterFall, 10.5, 22, 2.2, cx, 10, cz + 1.2, g); wf.rotation.y = -a;
      part(geo.sph, foam, 6.5, 3.5, 5.5, cx, 0.5, cz + 4.5, g);
    }
    // Bright 5-band Rainbow Arc spanning over the falls!
    const rbCols = [0xff3030, 0xff9820, 0xffe430, 0x38d850, 0x3898ff];
    rbCols.forEach((col, idx) => {
      const rRad = 26 - idx * 1.05;
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(rRad, 0.48, 6, 32, Math.PI),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.78, fog: false })
      );
      arc.position.set(0, 12, 8);
      g.add(arc);
    });
    // Maid of the Mist tour boat in the river below
    const boat = new THREE.Group();
    boat.position.set(4, 1.0, 22);
    part(geo.box, white, 12, 2.2, 4.4, 0, 1.1, 0, boat);
    part(geo.box, MStd(0x1860c8, { rough: 0.35 }), 9.5, 1.2, 3.6, 0, 2.8, 0, boat);
    part(geo.box, white, 4.5, 1.8, 3.0, -2, 4.2, 0, boat);
    g.add(boat);

  } else if (lm === 'iceland') {
    // Iconic Hallgrimskirkja Basalt Church: symmetrical stepped volcanic-gray organ-pipe columns + spire!
    const basalt = MStd(0x98a6b8, { rough: 0.52, metal: 0.18, emissive: 0x3a5468, emInt: 0.65 });
    const glowWin = MStd(0xffe6a0, { rough: 0.15, emissive: 0xffd068, emInt: 2.0 });
    const steps = 6;
    for (let s = 0; s < steps; s++) {
      const h = 10 + s * 6.5;
      const dx = (steps - s) * 2.5;
      part(geo.box, basalt, 2.3, h, 7.5, -dx, h / 2, 0, g);
      part(geo.box, basalt, 2.3, h, 7.5, dx, h / 2, 0, g);
    }
    // Tall central tower & spire
    part(geo.box, basalt, 5.2, 54, 9.5, 0, 27, 0, g);
    part(new THREE.ConeGeometry(3.4, 14, 4), basalt, 1, 1, 1, 0, 61, 0, g).rotation.y = Math.PI / 4;
    // Glowing arched entrance & cross beacon
    part(geo.box, glowWin, 2.6, 9, 0.6, 0, 6, 4.9, g);
    part(geo.box, glowWin, 1.2, 6, 0.6, 0, 44, 4.9, g);
    if (bloomOn) {
      const sp = createGlowSprite(0x90ffd8, 22, sharedMaps); sp.position.set(0, 62, 0); g.add(sp);
    }
  }

  g.position.set(ox, oy, oz);
  g.rotation.y = rotY;
  const sc = {
    lincoln: 1.45, fuji: 2.1, matterhorn: 2.0, venice: 1.35,
    santorini: 1.45, machu: 1.55, niagara: 1.55, iceland: 1.45,
  }[lm] || 1.4;
  g.scale.setScalar(sc);
  scene.add(g);
  return g;
}

/* ---------------- custom instanced scenery for the 8 new tracks ---------------- */
export function buildScenery2(def, tr, RW, Q, lmPlace, terrainYFn, inst, geo, rngf, sharedMaps, scene) {
  const th = def.theme, rnd = rngf(def.seed * 7), N = tr.N, dens = Q.dens;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const blocked = (x, z, extraR = 0) => {
    if (!lmPlace) return false;
    if (Math.hypot(x - lmPlace.ox, z - lmPlace.oz) < lmPlace.clearRadius + extraR) return true;
    if (extraR > 0 && lmPlace.approachX !== undefined) {
      const ax = lmPlace.approachX, az = lmPlace.approachZ;
      const vx = lmPlace.ox - ax, vz = lmPlace.oz - az;
      const len2 = vx * vx + vz * vz || 1;
      const t = clamp(((x - ax) * vx + (z - az) * vz) / len2, 0, 1);
      if (Math.hypot(x - (ax + vx * t), z - (az + vz * t)) < 32) return true;
    }
    return false;
  };
  const place = (count, minO, maxO, fn, sides = [-1, 1], extraClear = 0) => {
    for (let n = 0; n < count * dens; n++) {
      const i = Math.floor(rnd() * N), side = sides[Math.floor(rnd() * sides.length)];
      const off = (RW - 8.4) + minO + rnd() * (maxO - minO);
      const p = tr.P[i], r = tr.R[i];
      const x = p.x + r.x * off * side, z = p.z + r.z * off * side;
      if (blocked(x, z, extraClear)) continue;
      fn({ x, y: terrainYFn(i, side, off), z, i, side, off });
    }
  };
  const pbr = (c, rough = 0.82, metal = 0.04, flat = true) => MStd(c, { rough, metal, flat, env: 0.7 });
  const cyl6 = new THREE.CylinderGeometry(1, 1, 1, 6);
  const cone = new THREE.ConeGeometry(1, 1, 7);
  const ico = new THREE.IcosahedronGeometry(1, 0);
  const sph = new THREE.SphereGeometry(1, 8, 6);

  // Roadside bollards for speed sensation
  const bollards = [];
  for (let i = 0; i < N; i += Math.round(36 / tr.step)) {
    for (const side of [-1, 1]) {
      const p = tr.P[i], r = tr.R[i], o = (RW + 0.9) * side;
      bollards.push({ x: p.x + r.x * o, y: p.y + 0.45, z: p.z + r.z * o, sx: .14, sy: .9, sz: .14, c: th === 'iceland' ? 0x80ffd0 : (side < 0 ? 0xff7040 : 0xffffff) });
    }
  }
  inst(cyl6, pbr(0xffffff, 0.35, 0.25, false), bollards, false);

  const trunk = [], crown = [], crown2 = [], bush = [], rock = [], house = [], roof = [], dome = [], animal = [], animalHead = [], extra = [], bld = [];

  if (th === 'lincoln') {
    // Golden Nebraska cornfields on left + Haymarket brick buildings & prairie trees on right!
    place(460, 10.5, 44, q => {
      const h = 2.2 + rnd() * 1.1;
      trunk.push({ x: q.x, y: q.y + h / 2, z: q.z, sx: .16, sy: h, sz: .16, c: 0x769c36 });
      extra.push({ x: q.x, y: q.y + h * 0.75, z: q.z, sx: .28, sy: .75, sz: .28, c: 0xeec432 }); // golden corn tassel/ear
    }, [-1]);
    // Haymarket red-brick buildings
    place(85, 16, 54, q => {
      const h = 7 + rnd() * 10, w = 8 + rnd() * 6;
      house.push({ x: q.x, y: q.y + h / 2, z: q.z, sx: w, sy: h, sz: 7, ry: Math.atan2(tr.T[q.i].x, tr.T[q.i].z), c: [0xa84232, 0x98382c, 0xb8523e, 0x8c3a30][Math.floor(rnd() * 4)] });
      roof.push({ x: q.x, y: q.y + h + .35, z: q.z, sx: w + .5, sy: .7, sz: 7.4, ry: Math.atan2(tr.T[q.i].x, tr.T[q.i].z), c: 0xe8dcc8 });
    }, [1], 14);
    // Prairie trees
    place(160, 12, 65, q => {
      const h = 5 + rnd() * 4;
      trunk.push({ x: q.x, y: q.y + h * 0.3, z: q.z, sx: .3, sy: h * 0.6, sz: .3, c: 0x5c3e24 });
      crown.push({ x: q.x, y: q.y + h * 0.75, z: q.z, sx: 2.3, sy: 2.1, sz: 2.3, ry: rnd() * 6, c: rnd() < .5 ? 0x3f8a36 : 0x54a03e });
    });
    inst(cyl6, pbr(0xffffff, 0.85), trunk);
    inst(geo.box, pbr(0xffffff, 0.78), extra);
    inst(sph, pbr(0xffffff, 0.82), crown);
    inst(geo.box, pbr(0xffffff, 0.72, 0.05, false), house);
    inst(geo.box, pbr(0xffffff, 0.6, 0.05, false), roof);

  } else if (th === 'fuji') {
    // Neon city buildings on first third of track, pink cherry blossoms everywhere else!
    place(340, 10.5, 58, q => {
      if (q.i < N * 0.32 && q.off > 17) {
        const h = 14 + rnd() * 38, w = 8 + rnd() * 7;
        bld.push({ x: q.x, y: q.y + h / 2, z: q.z, sx: w, sy: h, sz: w, ry: Math.atan2(tr.T[q.i].x, tr.T[q.i].z), c: [0x8890c0, 0xc888b8, 0x90b8c8][Math.floor(rnd() * 3)] });
      } else {
        const h = 5 + rnd() * 4;
        trunk.push({ x: q.x, y: q.y + h * 0.32, z: q.z, sx: .28, sy: h * 0.65, sz: .28 });
        crown.push({ x: q.x, y: q.y + h * 0.82, z: q.z, sx: 2.6 + rnd() * .9, sy: 1.9, sz: 2.6 + rnd() * .9, ry: rnd() * 6, c: [0xffb4cc, 0xff9ec0, 0xffcfe0][Math.floor(rnd() * 3)] });
      }
    }, [-1, 1], 16);
    place(140, 10.5, 42, q => { const s = .7 + rnd() * .7; bush.push({ x: q.x, y: q.y + s * .4, z: q.z, sx: s, sy: s * .7, sz: s, ry: rnd() * 6, c: 0x3e8842 }); });
    inst(cyl6, pbr(0x523426, 0.9), trunk);
    inst(sph, pbr(0xffffff, 0.78), crown);
    inst(getBushGeo(), pbr(0xffffff, 0.85), bush);
    if (bld.length) {
      const bm = new THREE.MeshStandardMaterial({ map: sharedMaps.windowAlbedo, normalMap: sharedMaps.windowNormal, roughnessMap: sharedMaps.windowRough, roughness: 0.6, metalness: 0.25, emissive: 0xffffff, emissiveMap: sharedMaps.windowAlbedo, emissiveIntensity: 0.5 });
      inst(geo.box, bm, bld, false);
    }

  } else if (th === 'alps') {
    // Alpine pine trees (snow-dusted higher up), wooden Swiss chalets, and grazing black-and-white cows!
    place(420, 10.5, 72, q => {
      const h = 6 + rnd() * 7;
      const high = q.off > 36;
      trunk.push({ x: q.x, y: q.y + 1.2, z: q.z, sx: .36, sy: 2.4, sz: .36 });
      crown.push({ x: q.x, y: q.y + 2 + h * .36, z: q.z, sx: h * .32, sy: h * .58, sz: h * .32, ry: rnd() * 6, c: high ? 0x2f5a44 : 0x2a6828 });
      crown2.push({ x: q.x, y: q.y + 2 + h * .72, z: q.z, sx: h * .22, sy: h * .44, sz: h * .22, ry: rnd() * 6, c: high ? 0xf4f8ff : 0x3a8232 });
    });
    // Swiss chalets
    place(45, 16, 52, q => {
      house.push({ x: q.x, y: q.y + 2.2, z: q.z, sx: 6.5, sy: 4.4, sz: 5.5, ry: rnd() * 6, c: 0x9c6b42 });
      roof.push({ x: q.x, y: q.y + 5.4, z: q.z, sx: 5.8, sy: 2.2, sz: 5.2, ry: rnd() * 6, c: 0x4a2e20 });
    });
    // Grazing cows (white bodies + dark spots/heads)
    place(55, 10.5, 28, q => {
      const ry = rnd() * 6;
      animal.push({ x: q.x, y: q.y + 0.9, z: q.z, sx: 0.95, sy: 0.85, sz: 1.6, ry, c: 0xf6f6f2 });
      animalHead.push({ x: q.x + Math.sin(ry) * 0.95, y: q.y + 1.15, z: q.z + Math.cos(ry) * 0.95, sx: 0.55, sy: 0.55, sz: 0.65, ry, c: 0x282422 });
    });
    inst(cyl6, pbr(0x523620, 0.9), trunk);
    inst(cone, pbr(0xffffff, 0.78), crown);
    inst(cone, pbr(0xffffff, 0.78), crown2);
    inst(geo.box, pbr(0xffffff, 0.76, 0.04, false), house);
    inst(new THREE.ConeGeometry(1, 1, 4), pbr(0xffffff, 0.8), roof);
    inst(geo.box, pbr(0xffffff, 0.75, 0.02, false), animal);
    inst(geo.box, pbr(0xffffff, 0.75, 0.02, false), animalHead);

  } else if (th === 'venice') {
    // Terracotta Venetian buildings on right, gondolas & arched stone bridges on the left canal!
    place(145, 13, 52, q => {
      const h = 8 + rnd() * 12, w = 7 + rnd() * 6;
      house.push({ x: q.x, y: q.y + h / 2, z: q.z, sx: w, sy: h, sz: 7, ry: Math.atan2(tr.T[q.i].x, tr.T[q.i].z), c: [0xd4704c, 0xe4a862, 0xc85c42, 0xead4b0, 0xd88868][Math.floor(rnd() * 5)] });
      roof.push({ x: q.x, y: q.y + h + 1.1, z: q.z, sx: w * .76, sy: 2.2, sz: 5.8, ry: Math.atan2(tr.T[q.i].x, tr.T[q.i].z), c: 0xa4422a });
    }, [1], 14);
    // Gondolas floating on the canal water (-1 side)
    const waterY = tr.minY - 4.7;
    place(75, 13, 38, q => {
      const ry = Math.atan2(tr.T[q.i].x, tr.T[q.i].z) + (rnd() - .5) * .4;
      extra.push({ x: q.x, y: waterY, z: q.z, sx: 1.1, sy: 0.55, sz: 5.2, ry, c: 0x18181e });
      animalHead.push({ x: q.x, y: waterY + 0.5, z: q.z, sx: 0.85, sy: 0.45, sz: 1.4, ry, c: 0xc82428 }); // red seat
    }, [-1]);
    // Arched stone bridges along the canal edge
    for (let i = 0; i < N; i += Math.round(140 / tr.step)) {
      const p = tr.P[i], r = tr.R[i], o = -(RW + 14);
      const x = p.x + r.x * o, z = p.z + r.z * o;
      if (blocked(x, z, 10)) continue;
      dome.push({ x, y: p.y + 1.2, z, sx: 10, sy: 3.2, sz: 4.2, ry: Math.atan2(r.x, r.z), c: 0xe6dcc8 });
    }
    inst(geo.box, pbr(0xffffff, 0.72, 0.04, false), house);
    inst(new THREE.ConeGeometry(1, 1, 4), pbr(0xffffff, 0.78), roof);
    inst(geo.box, pbr(0xffffff, 0.35, 0.15, false), extra);
    inst(geo.box, pbr(0xffffff, 0.6, 0.05, false), animalHead);
    inst(new THREE.TorusGeometry(0.5, 0.12, 6, 14, Math.PI), pbr(0xffffff, 0.75), dome);

  } else if (th === 'santorini') {
    // Cascading whitewashed cliff buildings with cobalt-blue domes!
    place(115, 13, 62, q => {
      const w = 5.5 + rnd() * 4, h = 4.5 + rnd() * 4.5, ry = rnd() * 6;
      house.push({ x: q.x, y: q.y + h / 2, z: q.z, sx: w, sy: h, sz: w, ry, c: 0xfaf8f4 });
      if (rnd() < 0.58) dome.push({ x: q.x, y: q.y + h + 0.2, z: q.z, sx: w * 0.44, sy: w * 0.36, sz: w * 0.44, ry, c: 0x1a68e4 });
    }, [1], 12);
    place(110, 10.5, 40, q => { const s = .7 + rnd() * .8; bush.push({ x: q.x, y: q.y + s * .4, z: q.z, sx: s, sy: s * .7, sz: s, ry: rnd() * 6, c: rnd() < .45 ? 0xe03a88 : 0x3f8442 }); }, [1]);
    place(70, 10, 45, q => { const s = 1 + rnd() * 2.5; rock.push({ x: q.x, y: q.y + s * .25, z: q.z, sx: s, sy: s * .7, sz: s, ry: rnd() * 6, c: 0x8a786c }); });
    inst(geo.box, pbr(0xffffff, 0.52, 0.04, false), house);
    inst(sph, MStd(0xffffff, { rough: 0.24, metal: 0.16, env: 1.3 }), dome);
    inst(getBushGeo(), pbr(0xffffff, 0.85), bush);
    inst(ico, pbr(0xffffff, 0.9), rock);

  } else if (th === 'machu') {
    // Inca stone terraces, Andean trees, and grazing llamas!
    place(95, 13, 52, q => {
      house.push({ x: q.x, y: q.y + 1.4, z: q.z, sx: 10 + rnd() * 8, sy: 2.8, sz: 3.5, ry: Math.atan2(tr.T[q.i].x, tr.T[q.i].z), c: 0x8e887a });
    });
    place(280, 11, 68, q => {
      const h = 5 + rnd() * 6;
      trunk.push({ x: q.x, y: q.y + h * .3, z: q.z, sx: .3, sy: h * .6, sz: .3 });
      crown.push({ x: q.x, y: q.y + h * .78, z: q.z, sx: 2.4, sy: 2.1, sz: 2.4, ry: rnd() * 6, c: [0x2d6e2c, 0x3c8236, 0x245824][Math.floor(rnd() * 3)] });
    });
    // Grazing llamas (cream/white/tan body + tall neck & head!)
    place(50, 10.5, 28, q => {
      const ry = rnd() * 6, col = [0xf4eee4, 0xd8b890, 0xfffaf2][Math.floor(rnd() * 3)];
      animal.push({ x: q.x, y: q.y + 0.9, z: q.z, sx: 0.72, sy: 0.75, sz: 1.35, ry, c: col });
      animalHead.push({ x: q.x + Math.sin(ry) * 0.55, y: q.y + 1.75, z: q.z + Math.cos(ry) * 0.55, sx: 0.34, sy: 1.2, sz: 0.42, ry, c: col });
    });
    inst(geo.box, pbr(0xffffff, 0.88), house);
    inst(cyl6, pbr(0x563c24, 0.9), trunk);
    inst(sph, pbr(0xffffff, 0.82), crown);
    inst(geo.box, pbr(0xffffff, 0.8, 0.02, false), animal);
    inst(geo.box, pbr(0xffffff, 0.8, 0.02, false), animalHead);

  } else if (th === 'niagara') {
    // Vibrant red/orange/gold autumn trees + gorge boulders!
    const autCols = [0xd83020, 0xe86c1c, 0xf2b424, 0xc84018, 0xd88820, 0x488430];
    place(420, 10.5, 65, q => {
      const h = 6 + rnd() * 6.5;
      trunk.push({ x: q.x, y: q.y + h * .3, z: q.z, sx: .32, sy: h * .6, sz: .32 });
      crown.push({ x: q.x, y: q.y + h * .8, z: q.z, sx: 2.7 + rnd() * 1.1, sy: 2.5, sz: 2.7 + rnd() * 1.1, ry: rnd() * 6, c: autCols[Math.floor(rnd() * autCols.length)] });
    }, [1]);
    place(130, 10.5, 45, q => { const s = .7 + rnd() * .9; bush.push({ x: q.x, y: q.y + s * .4, z: q.z, sx: s, sy: s * .7, sz: s, ry: rnd() * 6, c: autCols[Math.floor(rnd() * 4)] }); }, [1]);
    place(110, 10.5, 55, q => { const s = 1 + rnd() * 3; rock.push({ x: q.x, y: q.y + s * .25, z: q.z, sx: s, sy: s * .7, sz: s, ry: rnd() * 6, c: 0x6a6864 }); });
    inst(cyl6, pbr(0x4e3422, 0.9), trunk);
    inst(sph, pbr(0xffffff, 0.8), crown);
    inst(getBushGeo(), pbr(0xffffff, 0.85), bush);
    inst(ico, pbr(0xffffff, 0.9), rock);

  } else if (th === 'iceland') {
    // Black basalt rock columns, snow-dusted boulders & Nordic streetlamps!
    place(260, 10.5, 60, q => {
      const h = 2 + rnd() * 7;
      extra.push({ x: q.x, y: q.y + h / 2, z: q.z, sx: 0.9 + rnd() * 1.1, sy: h, sz: 0.9 + rnd() * 1.1, ry: rnd() * 6, c: rnd() < .3 ? 0xdce8f4 : 0x2a303a });
    });
    place(160, 10, 55, q => {
      const s = 1 + rnd() * 3.2;
      rock.push({ x: q.x, y: q.y + s * .25, z: q.z, sx: s, sy: s * .65, sz: s, ry: rnd() * 6, c: q.side > 0 && rnd() < .5 ? 0xd8e4f0 : 0x242830 });
    });
    inst(cyl6, pbr(0xffffff, 0.72, 0.12), extra);
    inst(ico, pbr(0xffffff, 0.88), rock);
  }
}

/* ---------------- Niagara Falls rising mist spray ---------------- */
export function makeMistParticles(lmPlace, dotTex, qual, scene) {
  if (!lmPlace || lmPlace.lm !== 'niagara') return null;
  const n = qual === 'low' ? 140 : 320;
  const p = new Float32Array(n * 3);
  const v = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    p[i * 3] = lmPlace.ox + (Math.random() - 0.5) * 90;
    p[i * 3 + 1] = lmPlace.oy + Math.random() * 38;
    p[i * 3 + 2] = lmPlace.oz + (Math.random() - 0.5) * 70;
    v[i] = 2.5 + Math.random() * 3.5;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xeaf8ff, size: 7.5, map: dotTex, transparent: true, opacity: 0.28, depthWrite: false }));
  pts.frustumCulled = false;
  scene.add(pts);
  return { pts, p, v, n, baseY: lmPlace.oy };
}

export function stepMist(mist, dt) {
  if (!mist) return;
  const { p, v, n, baseY } = mist;
  for (let i = 0; i < n; i++) {
    p[i * 3 + 1] += v[i] * dt;
    if (p[i * 3 + 1] > baseY + 42) p[i * 3 + 1] = baseY + 1;
  }
  mist.pts.geometry.attributes.position.needsUpdate = true;
}
