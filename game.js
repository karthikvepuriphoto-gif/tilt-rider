import * as THREE from './three.module.min.js';
import { NEW_TRACKS_2, THEMECOL_2, WATER_THEMES_2, NEW_THEMES_2, buildScenery2, makeMistParticles, stepMist } from './tracks2.js';
import {
  getSharedMaps, makeRoadAlbedo, buildTrackEnv, buildGarageEnv, buildSkyDome, MStd,
  buildBikeModel, buildCarModel, buildTruckModel, getPalmCrownGeo, getBushGeo,
  buildBackdropMeshes, computeLandmarkPlacement, buildLandmarkMesh,
  makeRain, stepRain, drawBloomFX
} from './graphics.js';
import {
  preloadCoreModels, modelsReady, getPbrSet, getPolyHavenRoadAlbedo,
  terrainPbrName, applyAntiTiling, buildBlenderBike
} from './assets.js';
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
function rngf(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const IS_TOUCH = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;

/* ---------------- data ---------------- */
// Prices are a savings ladder. Viper stays free. Nova is the dream bike.
// Stats are 0–1+ before upgrades. Fully upgraded stats cap at STAT_CAP.
const STAT_CAP = 1.4;
const BIKES = [
  { id: 'viper', name: 'Viper', type: 'Sport', price: 0, spd: .78, acc: .74, hnd: .72, desc: 'Nimble starter sport bike' },
  { id: 'pebble', name: 'Pebble', type: 'Mini', price: 900, spd: .6, acc: .9, hnd: .98, desc: 'Tiny pocket bike. Super easy to flick' },
  { id: 'hopper', name: 'Hopper', type: 'Dirt', price: 1500, spd: .66, acc: .92, hnd: .9, desc: 'Grippy and great off the road' },
  { id: 'bison', name: 'Bison', type: 'Cruiser', price: 2500, spd: .86, acc: .66, hnd: .56, desc: 'Heavy, long kick reach' },
  { id: 'scoot', name: 'Scoot', type: 'Scooter', price: 3200, spd: .72, acc: .8, hnd: .86, desc: 'Upright city scooter with a big shield' },
  { id: 'comet', name: 'Comet', type: 'Café racer', price: 4000, spd: .9, acc: .82, hnd: .76, desc: 'Classic style, all-rounder' },
  { id: 'spark', name: 'Spark', type: 'Electric', price: 5500, spd: .86, acc: 1, hnd: .82, desc: 'Quiet zoom. Quickest off the line' },
  { id: 'bolt', name: 'Bolt', type: 'Superbike', price: 7000, spd: 1, acc: .92, hnd: .74, desc: 'A superbike with serious speed' },
  { id: 'glide', name: 'Glide', type: 'Tourer', price: 10500, spd: .93, acc: .7, hnd: .64, desc: 'Big cases and a tall screen. Comfy, not the fastest' },
  { id: 'falcon', name: 'Falcon', type: 'Aero', price: 16000, spd: 1.08, acc: .8, hnd: .66, desc: 'Long and slippery. A big step up in top speed' },
  { id: 'nova', name: 'Nova', type: 'Legend', price: 24000, spd: 1.14, acc: 1.05, hnd: .96, desc: 'The garage dream. Fast, grippy, worth saving for' },
];
const PAINTS = [
  { id: '#e63946', name: 'Cherry', price: 0 },
  { id: '#ff8c1a', name: 'Orange pop', price: 250 },
  { id: '#ffd60a', name: 'Sunny', price: 250 },
  { id: '#2ec4b6', name: 'Lagoon', price: 300 },
  { id: '#3a86ff', name: 'Bluebird', price: 300 },
  { id: '#8338ec', name: 'Grape', price: 400 },
  { id: '#ff4fa3', name: 'Bubblegum', price: 400 },
  { id: '#1b1b1f', name: 'Midnight', price: 350 },
  { id: '#f1f1f1', name: 'Cloud', price: 250 },
  { id: '#3fbf3f', name: 'Lime', price: 300 },
  { id: '#ff2bd6', name: 'Neon pink', price: 700, pack: 'neon' },
  { id: '#c6ff3a', name: 'Neon lime', price: 700, pack: 'neon' },
  { id: '#7af6ff', name: 'Ice glow', price: 700, pack: 'neon' },
  { id: '#ffe14a', name: 'Gold glow', price: 700, pack: 'neon' },
  { id: '#ff5a7a', name: 'Watermelon', price: 750, pack: 'candy' },
  { id: '#ffb3c7', name: 'Cotton candy', price: 750, pack: 'candy' },
  { id: '#7d5cff', name: 'Jelly purple', price: 750, pack: 'candy' },
  { id: '#3dffe0', name: 'Mint fizz', price: 750, pack: 'candy' },
];
const PAINT_PACKS = [
  { id: 'neon', name: 'Neon paint pack', price: 1800, desc: 'Four glow colors, cheaper together', paints: ['#ff2bd6', '#c6ff3a', '#7af6ff', '#ffe14a'] },
  { id: 'candy', name: 'Candy paint pack', price: 2200, desc: 'Sweet-shop colors, cheaper together', paints: ['#ff5a7a', '#ffb3c7', '#7d5cff', '#3dffe0'] },
];
const DECALS = [
  { id: 'stripes', name: 'Racing stripes', price: 0 },
  { id: 'none', name: 'Plain', price: 0 },
  { id: 'flames', name: 'Flames', price: 450 },
  { id: 'stars', name: 'Stars', price: 450 },
  { id: 'checker', name: 'Checkers', price: 500 },
  { id: 'bolt', name: 'Lightning', price: 650 },
  { id: 'num', name: 'Race number', price: 400 },
  { id: 'hearts', name: 'Hearts', price: 900 },
  { id: 'waves', name: 'Ocean waves', price: 900 },
  { id: 'shoot', name: 'Shooting stars', price: 1200 },
  { id: 'crowns', name: 'Tiny crowns', price: 1500 },
];
const HELMETS = [
  { id: '#ffffff', name: 'Cloud white', price: 0 },
  { id: '#111111', name: 'Ink black', price: 220 },
  { id: '#e63946', name: 'Cherry', price: 280 },
  { id: '#ffd60a', name: 'Sunny', price: 280 },
  { id: '#3a86ff', name: 'Bluebird', price: 320 },
  { id: '#2ec4b6', name: 'Lagoon', price: 320 },
  { id: '#ff4fa3', name: 'Bubblegum', price: 380 },
  { id: '#8338ec', name: 'Grape', price: 380 },
  { id: '#ff8c1a', name: 'Tiger', price: 320 },
  { id: '#3fbf3f', name: 'Frog', price: 320 },
];
const JACKETS = [
  { id: '#111111', name: 'Classic black', price: 0 },
  { id: '#ffffff', name: 'Snow', price: 220 },
  { id: '#e63946', name: 'Cherry', price: 280 },
  { id: '#ffd60a', name: 'Sunny', price: 280 },
  { id: '#3a86ff', name: 'Bluebird', price: 320 },
  { id: '#2ec4b6', name: 'Lagoon', price: 320 },
  { id: '#ff4fa3', name: 'Bubblegum', price: 380 },
  { id: '#8338ec', name: 'Grape', price: 380 },
  { id: '#ff8c1a', name: 'Tiger', price: 320 },
  { id: '#3fbf3f', name: 'Frog', price: 320 },
];
const PITS = [
  { id: 'classic', name: 'Classic pit', price: 0, desc: 'The home garage', floor: 0x2a2f5a, ring: 0xff8a3c, bg: 0x14183a },
  { id: 'sunset', name: 'Sunset pit', price: 1600, desc: 'Warm orange evening lights', floor: 0x5a3028, ring: 0xffb347, bg: 0x2a1418 },
  { id: 'ocean', name: 'Ocean pit', price: 1600, desc: 'Cool blue, like the coast', floor: 0x12344a, ring: 0x3ad0ff, bg: 0x0c1c30 },
  { id: 'candy', name: 'Candy pit', price: 2800, desc: 'Pink lights and a sweet floor', floor: 0x4a1844, ring: 0xff4fa3, bg: 0x241028 },
  { id: 'champion', name: 'Champion pit', price: 5000, desc: 'A gold ring for a full trophy shelf', floor: 0x3a3218, ring: 0xffd25e, bg: 0x1a160c },
];
const NITRO_PRICE = 800, NITRO_PACK = 2000, NITRO_MAX = 5;
const UPG_COST = [400, 700, 1100, 1600, 2300];
const BASE_PAINTS = PAINTS.filter(p => !p.pack);
const RIVAL_BIKES = BIKES.filter(b => b.price <= 7000);
const RIVALS = ['Dusty', 'Zippy', 'Turbo Tess', 'Max Revs', 'Lola Loop', 'Sprocket', 'Nitro Nik', 'Ace', 'Vroom Vic', 'Pip'];
const TRACKS = [
  { id: 'coast', name: 'Sunrise Coast', desc: 'Seaside highway, palm trees and a few beach cars.', theme: 'coast', rw: 10.6, R: 430, seed: 11, rad: [[2, .12, 0], [3, .08, 1], [5, .045, 2]], hills: [[2, 6, 0], [5, 2.5, 1]], laps: 2, traffic: 6, obst: 6, cross: 5, ramps: 3, bumps: 2, diff: 0,
    sky: [0x3d8fe0, 0xffd2a0, 0x9fc4e8], sun: [-0.6, 0.28, -0.5], sunCol: 0xffe2b8, sunInt: 2.8, hemi: [0xcfe4ff, 0x9a8a60, 1.25], fog: [0xf6d8b4, 140, 1200], grip: 1, art: 'linear-gradient(#4a9cf0,#ffd2a0 70%,#2a7fc0 71%)' },
  { id: 'canyon', name: 'Red Rock Canyon', desc: 'Hot desert canyon with big hills, cacti and rocks.', theme: 'canyon', rw: 9.8, R: 470, seed: 22, rad: [[2, .1, .5], [4, .1, 0], [7, .035, 1]], hills: [[3, 14, 0], [6, 5, 2]], laps: 2, traffic: 3, obst: 12, cross: 2, ramps: 4, bumps: 3, diff: 1,
    sky: [0x3f74c8, 0xffc488, 0xd89a66], sun: [0.5, 0.45, -0.4], sunCol: 0xfff0d0, sunInt: 3.0, hemi: [0xd8e6ff, 0xb0603a, 1.2], fog: [0xf0c294, 160, 1100], grip: .95, art: 'linear-gradient(#3f74c8,#ffc488 60%,#c8603a 61%)' },
  { id: 'city', name: 'Neon City Night', desc: 'Downtown at night with streetlights, skyscrapers and lots of traffic.', theme: 'city', R: 400, seed: 33, rad: [[2, .15, 1], [4, .07, 0], [6, .02, 1]], hills: [[2, 3, 0], [5, 1.5, 1]], laps: 2, traffic: 16, obst: 8, cross: 8, ramps: 2, bumps: 1, diff: 2,
    sky: [0x05061a, 0x2a1850, 0x120c2a], sun: [0.3, 0.6, 0.4], sunCol: 0x8fa0ff, sunInt: 0.9, hemi: [0x5060a0, 0x201830, 1.1], fog: [0x1a1238, 80, 800], grip: 1, night: true, art: 'linear-gradient(#05061a,#3a1a6a 70%,#111 71%)' },
  { id: 'forest', name: 'Pine Ridge', desc: 'Steep forest mountain roads at sunset. Tight bends!', theme: 'forest', rw: 9, R: 500, seed: 44, rad: [[3, .12, 2], [5, .07, 1], [8, .03, 0]], hills: [[2, 22, 0], [4, 8, 1]], laps: 2, traffic: 4, obst: 9, cross: 2, ramps: 4, bumps: 3, diff: 3,
    sky: [0x3b4fa0, 0xff9a5a, 0x6a4a6a], sun: [-0.7, 0.14, 0.3], sunCol: 0xffb070, sunInt: 2.4, hemi: [0xffd0b0, 0x3a5a2a, 1.1], fog: [0xe08a68, 110, 950], grip: 1, art: 'linear-gradient(#3b4fa0,#ff9a5a 65%,#2d5a2a 66%)' },
  { id: 'snow', name: 'Frosty Pass', desc: 'Snowy mountain pass with falling snow. Slippery!', theme: 'snow', R: 460, seed: 55, rad: [[2, .1, 2], [3, .1, 0], [6, .05, 1]], hills: [[3, 18, 1], [5, 6, 0]], laps: 2, traffic: 4, obst: 9, cross: 0, ramps: 3, bumps: 2, diff: 4,
    sky: [0x8aa4c4, 0xe6eef6, 0xc8d4e0], sun: [0.4, 0.5, -0.6], sunCol: 0xffffff, sunInt: 2.0, hemi: [0xeef4ff, 0xa0a8b8, 1.5], fog: [0xdfe7f0, 90, 850], grip: .78, art: 'linear-gradient(#8aa4c4,#e6eef6 65%,#fff 66%)' },
  { id: 'taj', name: 'Taj Mahal Run', desc: 'Marble gardens and the glowing Taj Mahal ahead.', theme: 'taj', landmark: 'taj', rw: 10.2, R: 440, seed: 66, rad: [[2, .11, 0], [4, .07, 1], [6, .04, 2]], hills: [[2, 5, 0], [5, 2, 1]], laps: 2, traffic: 5, obst: 7, cross: 3, ramps: 3, bumps: 2, diff: 1,
    sky: [0x4a9ad8, 0xffe2b8, 0xb8d4e8], sun: [-0.4, 0.4, -0.5], sunCol: 0xfff0d0, sunInt: 2.6, hemi: [0xe8f4ff, 0xc8a870, 1.3], fog: [0xf0e0c8, 140, 1100], grip: 1, art: 'linear-gradient(#4a9ad8,#ffe2b8 65%,#e8dcc8 66%)' },
  { id: 'hyd', name: 'Charminar Circuit', desc: 'Hyderabad special — race past the Charminar!', theme: 'hyd', landmark: 'charminar', rw: 9.8, R: 420, seed: 77, rad: [[2, .13, 1], [3, .08, 0], [5, .04, 2]], hills: [[2, 4, 0], [4, 2, 1]], laps: 2, traffic: 10, obst: 8, cross: 5, ramps: 3, bumps: 2, diff: 2,
    sky: [0x3a6aa0, 0xffb070, 0xd89060], sun: [0.5, 0.3, -0.4], sunCol: 0xffd090, sunInt: 2.5, hemi: [0xffe0c0, 0xa06040, 1.2], fog: [0xe8b888, 120, 1000], grip: .98, art: 'linear-gradient(#3a6aa0,#ffb070 60%,#c87040 61%)' },
  { id: 'paris', name: 'Paris Lights', desc: 'Night race under the Eiffel Tower.', theme: 'paris', landmark: 'eiffel', R: 410, seed: 88, rad: [[2, .14, 1], [4, .06, 0], [6, .03, 1]], hills: [[2, 3, 0], [5, 1.5, 1]], laps: 2, traffic: 14, obst: 7, cross: 6, ramps: 2, bumps: 1, diff: 2,
    sky: [0x0a1028, 0x2a1848, 0x14102a], sun: [0.2, 0.55, 0.3], sunCol: 0xffd080, sunInt: 0.85, hemi: [0x6070a0, 0x201828, 1.1], fog: [0x1a1430, 90, 850], grip: 1, night: true, art: 'linear-gradient(#0a1028,#3a2060 70%,#111 71%)' },
  { id: 'beijing', name: 'Great Wall Trail', desc: 'Hills and the Great Wall of China.', theme: 'beijing', landmark: 'wall', rw: 9.4, R: 490, seed: 99, rad: [[3, .11, 2], [5, .06, 1], [8, .03, 0]], hills: [[2, 16, 0], [4, 7, 1]], laps: 2, traffic: 3, obst: 10, cross: 1, ramps: 4, bumps: 3, diff: 3,
    sky: [0x4a6aa0, 0xffc090, 0x8a6a5a], sun: [-0.5, 0.25, 0.4], sunCol: 0xffc080, sunInt: 2.3, hemi: [0xffd8b0, 0x5a4a3a, 1.15], fog: [0xd8a888, 120, 1000], grip: .95, art: 'linear-gradient(#4a6aa0,#ffc090 65%,#6a5a4a 66%)' },
  { id: 'london', name: 'London Loop', desc: 'Foggy streets past Big Ben.', theme: 'london', landmark: 'bigben', R: 405, seed: 111, rad: [[2, .13, 0], [4, .07, 1], [6, .025, 2]], hills: [[2, 2.5, 0], [5, 1.2, 1]], laps: 2, traffic: 12, obst: 7, cross: 5, ramps: 2, bumps: 1, diff: 2,
    sky: [0x6a7a8a, 0xb0b8c0, 0x808890], sun: [0.3, 0.4, -0.5], sunCol: 0xe8e0d0, sunInt: 1.4, hemi: [0xd0d8e0, 0x606870, 1.2], fog: [0xb8c0c8, 70, 700], grip: .96, art: 'linear-gradient(#6a7a8a,#b0b8c0 65%,#505860 66%)' },
  { id: 'nyc', name: 'NYC Midnight', desc: 'Skyscraper canyons of New York.', theme: 'nyc', landmark: 'liberty', R: 395, seed: 122, rad: [[2, .15, 1], [3, .08, 0], [5, .03, 2]], hills: [[2, 2, 0], [4, 1, 1]], laps: 2, traffic: 18, obst: 8, cross: 8, ramps: 2, bumps: 1, diff: 3,
    sky: [0x050818, 0x1a1040, 0x0c0a20], sun: [0.4, 0.55, 0.2], sunCol: 0xa0b0ff, sunInt: 0.8, hemi: [0x5060a0, 0x181828, 1.05], fog: [0x121028, 80, 780], grip: 1, night: true, art: 'linear-gradient(#050818,#2a1860 70%,#0a0a12 71%)' },
  { id: 'egypt', name: 'Pyramid Dash', desc: 'Desert track racing past the pyramids.', theme: 'egypt', landmark: 'pyramid', rw: 10, R: 455, seed: 133, rad: [[2, .1, .5], [4, .08, 0], [7, .04, 1]], hills: [[3, 8, 0], [6, 3, 2]], laps: 2, traffic: 4, obst: 11, cross: 2, ramps: 4, bumps: 2, diff: 2,
    sky: [0x3a70b0, 0xffd090, 0xe0a060], sun: [0.6, 0.5, -0.3], sunCol: 0xfff0c0, sunInt: 3.0, hemi: [0xffe8c0, 0xc08040, 1.25], fog: [0xf0d0a0, 150, 1150], grip: .92, art: 'linear-gradient(#3a70b0,#ffd090 60%,#d09050 61%)' },
  { id: 'tokyo', name: 'Tokyo Neon', desc: 'Neon alleys and towering towers.', theme: 'tokyo', landmark: 'tokyo', R: 400, seed: 144, rad: [[2, .14, 1], [4, .07, 0], [6, .025, 1]], hills: [[2, 2.5, 0], [5, 1.2, 1]], laps: 2, traffic: 15, obst: 8, cross: 7, ramps: 3, bumps: 1, diff: 3,
    sky: [0x08061a, 0x281848, 0x100828], sun: [0.25, 0.6, 0.35], sunCol: 0xff60c0, sunInt: 0.9, hemi: [0x7060b0, 0x201830, 1.15], fog: [0x1a1030, 85, 820], grip: 1, night: true, art: 'linear-gradient(#08061a,#481868 70%,#100818 71%)' },
  { id: 'sydney', name: 'Sydney Harbour Dash', desc: 'Zoom along the harbour past the shiny Opera House sails!', theme: 'sydney', landmark: 'opera', rw: 10.4, R: 435, seed: 155, rad: [[2, .12, .3], [3, .07, 1.2], [5, .04, 2]], hills: [[2, 4, 0], [5, 2, 1]], laps: 2, traffic: 6, obst: 6, cross: 3, ramps: 3, bumps: 2, diff: 1,
    sky: [0x2f86e0, 0xcfe8ff, 0x7ab8e8], sun: [0.5, 0.5, -0.4], sunCol: 0xfff6e0, sunInt: 2.8, hemi: [0xdaf0ff, 0x8a9a80, 1.3], fog: [0xcde4f4, 150, 1200], grip: 1, art: 'linear-gradient(#2f86e0,#cfe8ff 60%,#f4f4f0 61%,#1f6fb0 75%)' },
  { id: 'rio', name: 'Rio Mountain Ride', desc: 'Climb the green hills of Rio — Christ the Redeemer watches from the top!', theme: 'rio', landmark: 'redeemer', rw: 9.4, R: 480, seed: 166, rad: [[3, .12, 1], [5, .07, 2], [7, .03, 0]], hills: [[2, 18, .5], [4, 7, 2]], laps: 2, traffic: 4, obst: 8, cross: 2, ramps: 5, bumps: 3, diff: 3,
    sky: [0x3a7ad0, 0xffd8a8, 0x6aa080], sun: [-0.6, 0.3, -0.4], sunCol: 0xffd8a0, sunInt: 2.6, hemi: [0xffe8d0, 0x3a6a3a, 1.2], fog: [0xe8d0b0, 130, 1050], grip: .97, art: 'linear-gradient(#3a7ad0,#ffd8a8 55%,#3a8a4a 56%)' },
  { id: 'rome', name: 'Roman Colosseum Sprint', desc: 'Race like a gladiator around the giant Colosseum!', theme: 'rome', landmark: 'colosseum', rw: 9.8, R: 425, seed: 177, rad: [[2, .13, 0], [4, .07, 1.5], [6, .035, .5]], hills: [[2, 5, 1], [5, 2, 0]], laps: 2, traffic: 8, obst: 9, cross: 4, ramps: 2, bumps: 4, diff: 2,
    sky: [0x4a86d0, 0xffe0b0, 0xd8b088], sun: [0.4, 0.35, -0.5], sunCol: 0xffe8c0, sunInt: 2.8, hemi: [0xfff0d8, 0xa07850, 1.25], fog: [0xf0d8b0, 140, 1100], grip: .96, art: 'linear-gradient(#4a86d0,#ffe0b0 60%,#c8a070 61%)' },
  { id: 'sf', name: 'Golden Gate Fog Run', desc: 'Sneak through the foggy bay — look for the big red Golden Gate Bridge!', theme: 'sf', landmark: 'goldengate', rw: 9.6, R: 450, seed: 188, rad: [[2, .11, 2], [3, .09, .5], [5, .05, 1]], hills: [[3, 11, 0], [5, 4, 1.5]], laps: 2, traffic: 10, obst: 7, cross: 5, ramps: 3, bumps: 3, diff: 2,
    sky: [0x7a90a8, 0xd8dee4, 0x9aa8b4], sun: [-0.3, 0.45, -0.5], sunCol: 0xfff4e8, sunInt: 1.8, hemi: [0xe0e8f0, 0x6a7a70, 1.35], fog: [0xc8d0d8, 70, 720], grip: .97, art: 'linear-gradient(#7a90a8,#d8dee4 55%,#c8402a 56%,#c8402a 60%,#5a7aa0 61%)' },
  { id: 'dubai', name: 'Dubai Night Lights', desc: 'Glittering desert city at night under the super-tall Burj Khalifa!', theme: 'dubai', landmark: 'burj', R: 400, seed: 199, rad: [[2, .15, 1], [4, .07, 0], [6, .025, 2]], hills: [[2, 2, 0], [4, 1, 1]], laps: 2, traffic: 18, obst: 8, cross: 9, ramps: 3, bumps: 1, diff: 4,
    sky: [0x060a24, 0x3a2050, 0x140c28], sun: [0.3, 0.6, 0.3], sunCol: 0xffc080, sunInt: 0.9, hemi: [0x6a70b0, 0x302018, 1.15], fog: [0x1c1434, 85, 820], grip: 1, night: true, art: 'linear-gradient(#060a24,#5a2a70 70%,#d0a050 71%,#140c18 73%)' },
  { id: 'mumbai', name: 'Mumbai Sea Breeze', desc: 'Sunset ride by the sea to the Gateway of India!', theme: 'mumbai', landmark: 'gateway', rw: 10, R: 445, seed: 211, rad: [[2, .12, 1.5], [4, .08, .3], [6, .04, 1]], hills: [[2, 3, 0], [5, 1.5, 1]], laps: 2, traffic: 12, obst: 7, cross: 6, ramps: 4, bumps: 2, diff: 3,
    sky: [0x3a4a9a, 0xff9a60, 0xc87050], sun: [-0.7, 0.15, -0.3], sunCol: 0xffa060, sunInt: 2.4, hemi: [0xffd0b0, 0x806050, 1.2], fog: [0xe8a080, 120, 1000], grip: .98, art: 'linear-gradient(#3a4a9a,#ff9a60 60%,#d8b070 61%,#2a5a90 72%)' },
  ...NEW_TRACKS_2,
];

/* ---------------- save ---------------- */
const SKEY = 'tiltrider_save_v1';
const FREE = { paint: '#e63946', decal: 'stripes', helmet: '#ffffff', jacket: '#111111', pit: 'classic' };
const DEF = {
  cash: 600, owned: ['viper'], bike: 'viper',
  paint: FREE.paint, decal: FREE.decal, helmet: FREE.helmet, jacket: FREE.jacket,
  ownedPaints: [FREE.paint], ownedDecals: [FREE.decal, 'none'],
  ownedHelmets: [FREE.helmet], ownedJackets: [FREE.jacket],
  ownedPits: [FREE.pit], pit: FREE.pit, nitros: 0, nitroArm: false,
  upg: {}, unlocked: ['coast'], best: {}, wins: 0,
  set: { steer: IS_TOUCH ? 'tilt' : 'touch', sens: 3, inv: false, auto: true, diff: 'easy', sv: 2, qual: 'auto', weather: 'clear', bloom: 'auto', music: true, sound: true, cal: 0 },
};
function withIds(list, ids) {
  const a = [];
  const add = (id) => { if (typeof id === 'string' && id && !a.includes(id)) a.push(id); };
  if (Array.isArray(list)) list.forEach(add);
  ids.forEach(add);
  return a;
}
function loadSave() {
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem(SKEY) || '{}') || {}; } catch (e) { raw = {}; }
  if (!raw || typeof raw !== 'object') raw = {};
  const S = Object.assign(structuredClone(DEF), raw);
  S.set = Object.assign(structuredClone(DEF.set), raw.set || {});
  if (S.set.sv !== 2) { S.set.sv = 2; S.set.auto = true; S.set.sens = 3; S.set.diff = 'easy'; }
  if (!Array.isArray(S.owned)) S.owned = ['viper'];
  S.owned = S.owned.filter(id => BIKES.some(b => b.id === id));
  if (!S.owned.includes('viper')) S.owned.unshift('viper');
  if (!BIKES.some(b => b.id === S.bike)) S.bike = 'viper';
  if (!PAINTS.some(p => p.id === S.paint)) S.paint = FREE.paint;
  if (!DECALS.some(d => d.id === S.decal)) S.decal = FREE.decal;
  if (!HELMETS.some(h => h.id === S.helmet)) S.helmet = FREE.helmet;
  if (!JACKETS.some(j => j.id === S.jacket)) S.jacket = FREE.jacket;
  if (!PITS.some(p => p.id === S.pit)) S.pit = FREE.pit;
  // Older saves had every color for free. Keep the look they had on, plus the free starters.
  S.ownedPaints = withIds(raw.ownedPaints, [FREE.paint, S.paint]).filter(id => PAINTS.some(p => p.id === id));
  S.ownedDecals = withIds(raw.ownedDecals, [FREE.decal, 'none', S.decal]).filter(id => DECALS.some(d => d.id === id));
  S.ownedHelmets = withIds(raw.ownedHelmets, [FREE.helmet, S.helmet]).filter(id => HELMETS.some(h => h.id === id));
  S.ownedJackets = withIds(raw.ownedJackets, [FREE.jacket, S.jacket]).filter(id => JACKETS.some(j => j.id === id));
  S.ownedPits = withIds(raw.ownedPits, [FREE.pit, S.pit]).filter(id => PITS.some(p => p.id === id));
  S.nitros = Math.max(0, Math.min(NITRO_MAX, Math.floor(Number(S.nitros) || 0)));
  S.nitroArm = !!S.nitroArm && S.nitros > 0;
  if (!S.upg || typeof S.upg !== 'object') S.upg = {};
  return S;
}
let S = loadSave();
const save = () => { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) { } };
const upgOf = id => (S.upg[id] = S.upg[id] || { spd: 0, acc: 0, hnd: 0 });
function bikeStats(id) { const b = BIKES.find(x => x.id === id) || BIKES[0], u = upgOf(id); return { spd: Math.min(STAT_CAP, b.spd + u.spd * .045), acc: Math.min(STAT_CAP, b.acc + u.acc * .05), hnd: Math.min(STAT_CAP, b.hnd + u.hnd * .05) }; }

/* ---------------- renderer ---------------- */
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const sharedMaps = getSharedMaps(renderer);
const QUAL = {
  low:  { pr: 1.0, sh: false, shSize: 512,  shRange: 20, dens: .5,  far: 780,  env: false, bloom: false },
  med:  { pr: 1.5, sh: true,  shSize: 1024, shRange: 24, dens: .85, far: 1000, env: true,  bloom: false },
  high: { pr: 2.0, sh: true,  shSize: 2048, shRange: 28, dens: 1.2, far: 1250, env: true,  bloom: true  },
};
let qName = 'med', Q = QUAL.med, dynPR = 1, autoQStep = null, liveSun = null;
function isBloomOn() { return S.set.bloom === 'on' || (S.set.bloom === 'auto' && Q.bloom); }
function isRainOn(def) { return S.set.weather === 'rain' && (!def || def.theme !== 'snow'); }
function detectAutoQuality() {
  if (autoQStep) return autoQStep;
  const maxTex = renderer.capabilities.maxTextureSize || 4096;
  const cores = navigator.hardwareConcurrency || 4;
  if (maxTex < 4096 || cores <= 2) return 'low';
  return IS_TOUCH ? 'med' : 'high';
}
function pickQuality() {
  qName = S.set.qual === 'auto' ? detectAutoQuality() : (QUAL[S.set.qual] ? S.set.qual : 'med');
  Q = QUAL[qName];
  dynPR = Math.min(devicePixelRatio || 1, Q.pr);
  renderer.setPixelRatio(dynPR);
  renderer.shadowMap.enabled = Q.sh;
  if (liveSun) {
    sun.castShadow = Q.sh;
    if (Q.sh) {
      const c = sun.shadow.camera;
      c.left = c.bottom = -Q.shRange; c.right = c.top = Q.shRange; c.updateProjectionMatrix();
    }
  }
}
pickQuality();
const camera = new THREE.PerspectiveCamera(64, 1, 0.3, 4000);
const fxc = $('fx'), fx = fxc.getContext('2d');
let ROT = 0, softPaused = false, softT = 0; const VW = () => ROT ? innerHeight : innerWidth, VH = () => ROT ? innerWidth : innerHeight;
function setRot(a) { ROT = a; document.body.classList.toggle('rot90', a === 90); document.body.classList.toggle('rotm90', a === -90); resize(); }
function resize() {
  const pageP = IS_TOUCH && innerHeight > innerWidth; if (ROT && !pageP) { ROT = 0; document.body.classList.remove('rot90', 'rotm90'); }
  const w = VW(), h = VH(); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  fxc.width = w; fxc.height = h; gcam.aspect = w / h; gcam.updateProjectionMatrix(); placeGarageCam();
  const portrait = IS_TOUCH && h > w;
  if (state === 'race' && portrait) { if (!paused) { paused = true; softPaused = true; sfx.engine(0, false, false); } $('tiltHint').classList.add('on'); }
  else if (softPaused && !portrait) { softT = performance.now(); setTimeout(() => { if (softPaused && !(IS_TOUCH && VH() > VW())) { softPaused = false; paused = false; last = performance.now(); $('tiltHint').classList.remove('on'); } }, 250); }
  $('rotate').classList.toggle('need', portrait && !rotDismissed && state !== 'race');
}
let rotDismissed = false;
addEventListener('resize', () => { resize(); setTimeout(resize, 120); }); addEventListener('orientationchange', () => setTimeout(resize, 200));
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('touchmove', e => { if (!e.target.closest('.cards,#gTab,.set')) e.preventDefault(); }, { passive: false });

/* ---------------- textures ---------------- */
function ctex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; }
function roadTex(theme) {
  return ctex(256, 512, (g, w, h) => {
    const base = theme === 'snow' ? '#5a5f68' : (theme === 'canyon' || theme === 'egypt') ? '#57504c' : CITY_THEMES.has(theme) ? '#2c2c34' : theme === 'taj' ? '#5a5850' : '#44464c';
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { const v = Math.random() * 40 - 20; const c = v > 0 ? 255 : 0; g.fillStyle = `rgba(${c},${c},${c},${Math.abs(v) / 200})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    const cw = w * 0.06;
    for (let y = 0; y < h; y += 64) { g.fillStyle = (y / 64) % 2 ? '#f2f2f2' : '#d8282a'; g.fillRect(0, y, cw, 64); g.fillRect(w - cw, y, cw, 64); }
    g.fillStyle = '#f4f4f4'; g.fillStyle = '#ffffff'; g.fillRect(cw + 2, 0, 9, h); g.fillRect(w - cw - 11, 0, 9, h);
    g.fillStyle = CITY_THEMES.has(theme) ? '#ffd23a' : '#f4f4f4'; g.fillRect(w / 2 - 6, 0, 12, h * .55);
    g.fillStyle = '#ffffff'; g.fillRect(w * .28 - 3, 0, 6, h * .4); g.fillRect(w * .72 - 3, h * .5, 6, h * .4);
    if (theme === 'snow') { for (let i = 0; i < 500; i++) { g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); } }
  }, true);
}
function decalTex(paint, decal) {
  return ctex(256, 128, (g, w, h) => {
    g.fillStyle = paint; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.25)'); gr.addColorStop(.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const lt = decalInk(paint);
    g.fillStyle = lt; g.strokeStyle = lt;
    if (decal === 'stripes') { g.fillRect(w * .38, 0, w * .08, h); g.fillRect(w * .54, 0, w * .08, h); }
    if (decal === 'flames') { const c = ['#ffd60a', '#ff8c1a', '#e63946']; for (let k = 0; k < 3; k++) { g.fillStyle = c[k]; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w * .85; x += 26) { g.lineTo(x + 13, h * (.15 + k * .17) + Math.sin(x) * 8); g.lineTo(x + 26, h * (.55 + k * .12)); } g.lineTo(w * .85, h); g.fill(); } }
    if (decal === 'stars') { for (let i = 0; i < 9; i++) { const x = (i * 53) % w + 14, y = (i * 37) % h + 12, r = 9 + (i % 3) * 4; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, rr = k % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); } }
    if (decal === 'checker') { for (let x = 0; x < w; x += 16) for (let y = 0; y < h; y += 16) if (((x + y) / 16) % 2 === 0 && x > w * .55) g.fillRect(x, y, 16, 16); }
    if (decal === 'bolt') { g.fillStyle = '#ffd60a'; g.beginPath(); g.moveTo(w * .2, h * .1); g.lineTo(w * .55, h * .1); g.lineTo(w * .45, h * .42); g.lineTo(w * .8, h * .42); g.lineTo(w * .3, h * .95); g.lineTo(w * .42, h * .55); g.lineTo(w * .12, h * .55); g.fill(); }
    if (decal === 'num') { g.beginPath(); g.arc(w / 2, h / 2, h * .38, 0, 7); g.fillStyle = '#fff'; g.fill(); g.fillStyle = '#111'; g.font = 'bold 64px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('7', w / 2, h / 2 + 3); }
    if (decal === 'hearts') { const heart = (x, y, s) => { g.beginPath(); g.moveTo(x, y + s * .3); g.bezierCurveTo(x, y, x - s, y, x - s, y + s * .35); g.bezierCurveTo(x - s, y + s * .75, x, y + s, x, y + s * 1.25); g.bezierCurveTo(x, y + s, x + s, y + s * .75, x + s, y + s * .35); g.bezierCurveTo(x + s, y, x, y, x, y + s * .3); g.fill(); }; for (let i = 0; i < 6; i++) heart(40 + (i % 3) * 78, 18 + Math.floor(i / 3) * 52, 16); }
    if (decal === 'waves') { g.lineWidth = 6; for (let row = 0; row < 4; row++) { g.beginPath(); for (let x = 0; x <= w; x += 8) { const y = 22 + row * 28 + Math.sin(x * .08 + row) * 8; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } }
    if (decal === 'shoot') { for (let i = 0; i < 5; i++) { const x = 36 + i * 46, y = 28 + (i % 2) * 48; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 22, y + 14); g.lineTo(x, y); g.stroke(); g.beginPath(); g.arc(x + 2, y - 2, 6, 0, 7); g.fill(); } }
    if (decal === 'crowns') { const crown = (x, y, s) => { g.beginPath(); g.moveTo(x - s, y + s * .7); g.lineTo(x - s, y); g.lineTo(x - s * .45, y + s * .4); g.lineTo(x, y - s * .2); g.lineTo(x + s * .45, y + s * .4); g.lineTo(x + s, y); g.lineTo(x + s, y + s * .7); g.closePath(); g.fill(); }; for (let i = 0; i < 5; i++) crown(40 + i * 46, 28 + (i % 2) * 40, 16); }
  });
}
function decalInk(paint) {
  const n = parseInt(String(paint).replace('#', ''), 16);
  if (!Number.isFinite(n)) return '#ffffff';
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (r * 299 + g * 587 + b * 114) / 1000 > 165 ? '#1b1b1f' : '#ffffff';
}
const dotTex = ctex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.5, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const windowTex = ctex(128, 256, (g, w, h) => { g.fillStyle = '#15151f'; g.fillRect(0, 0, w, h); for (let y = 6; y < h; y += 16) for (let x = 6; x < w; x += 14) { const r = Math.random(); g.fillStyle = r < .45 ? '#ffd88a' : r < .55 ? '#8fd8ff' : r < .6 ? '#ff8ad8' : '#22222e'; g.fillRect(x, y, 8, 10); } });
windowTex.wrapS = windowTex.wrapT = THREE.RepeatWrapping;

/* ---------------- bike builder ---------------- */
const geo = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 14), sph: new THREE.SphereGeometry(1, 16, 12), tor: new THREE.TorusGeometry(1, .32, 10, 22), cone: new THREE.ConeGeometry(1, 1, 14) };
function M(color, shin = 30) {
  const rough = clamp(1 - shin / 170, 0.14, 0.9);
  const metal = shin >= 100 ? 0.72 : shin >= 60 ? 0.32 : 0.08;
  return MStd(color, { rough, metal, env: shin >= 60 ? 1.25 : 0.85 });
}
const mats = {
  tyre: MStd(0x181a1e, { rough: 0.88, metal: 0.02 }),
  chrome: MStd(0xdce2ea, { rough: 0.14, metal: 0.94, env: 1.45 }),
  dark: MStd(0x262830, { rough: 0.48, metal: 0.52 }),
  seat: MStd(0x18181c, { rough: 0.74, metal: 0.04 }),
  visor: MStd(0x0c121c, { rough: 0.06, metal: 0.25, env: 1.65 }),
  glove: MStd(0x202226, { rough: 0.78, metal: 0.04 }),
  light: MStd(0xfff6cc, { rough: 0.15, emissive: 0xfff0b8, emInt: 2.0 }),
  tail: MStd(0xff2020, { rough: 0.2, emissive: 0xff1818, emInt: 1.9 }),
  glow: MStd(0x7af6ff, { rough: 0.15, emissive: 0x4ae8ff, emInt: 1.8 }),
  gold: MStd(0xffd56a, { rough: 0.18, metal: 0.88, env: 1.4 }),
};
function glassMat() { return MStd(0x9fd8ff, { rough: 0.06, metal: 0.18, env: 1.5, transparent: true, opacity: .48 }); }
function part(g, mat, sx, sy, sz, x, y, z, parent, rx = 0) { const m = new THREE.Mesh(g, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; parent.add(m); return m; }
function makeBike(o) {
  const useLod = (o.isP === false) || qName === 'low';
  if (modelsReady()) {
    const m = buildBlenderBike(o, geo, mats, decalTex, sharedMaps, isBloomOn(), useLod);
    if (m) return m;
  }
  return buildBikeModel(o, geo, mats, decalTex, sharedMaps, isBloomOn());
}

/* ---------------- track ---------------- */
let scene, track, sun, hemi, racers = [], traffic = [], obstacles = [], crossTraffic = [], ramps = [], bumps = [], dust, snow, rain = null, mist = null, trackEnvRT = null, skyMat = null, lmPlacement = null, waterBase = false;
function genTrack(def) {
  const ctrl = [], NC = 400;
  for (let j = 0; j < NC; j++) {
    const th = j / NC * Math.PI * 2; let r = 1; for (const [k, a, p] of def.rad) r += a * Math.sin(k * th + p); r *= def.R;
    let y = 0; for (const [k, a, p] of def.hills) y += a * Math.sin(k * th + p);
    ctrl.push(new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r));
  }
  const curve = new THREE.CatmullRomCurve3(ctrl, true, 'centripetal');
  const L0 = curve.getLength(), N = Math.round(L0 / 2), pts = curve.getSpacedPoints(N); pts.pop();
  const P = pts, T = [], Rv = [], K = new Float32Array(N), SL = new Float32Array(N);
  for (let i = 0; i < N; i++) { const a = P[(i - 1 + N) % N], b = P[(i + 1) % N]; const t = new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize(); T.push(t); Rv.push(new THREE.Vector3(-t.z, 0, t.x)); SL[i] = (b.y - a.y) / a.distanceTo(b); }
  let L = 0; for (let i = 0; i < N; i++) L += P[i].distanceTo(P[(i + 1) % N]); const step = L / N;
  for (let i = 0; i < N; i++) { const a = T[i], b = T[(i + 3) % N]; K[i] = (a.x * b.z - a.z * b.x) / (3 * step); }
  const K2 = new Float32Array(N); for (let i = 0; i < N; i++) { let s = 0; for (let d = -4; d <= 4; d++) s += K[(i + d + N) % N]; K2[i] = s / 9; }
  let minY = 1e9, maxY = -1e9; for (const p of P) { minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
  return { def, P, T, R: Rv, K: K2, SL, N, L, step, minY, maxY };
}
function frameAt(s, out) { const tr = track; let u = ((s % tr.L) + tr.L) % tr.L / tr.step; const i = Math.floor(u) % tr.N, j = (i + 1) % tr.N, f = u - Math.floor(u);
  out.p.lerpVectors(tr.P[i], tr.P[j], f); out.t.lerpVectors(tr.T[i], tr.T[j], f).normalize(); out.r.set(-out.t.z, 0, out.t.x); out.k = lerp(tr.K[i], tr.K[j], f); out.sl = lerp(tr.SL[i], tr.SL[j], f); out.i = i; return out; }
const mkF = () => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3(), k: 0, sl: 0, i: 0 });
function wave(i, N, f, ph) { return Math.sin(i / N * Math.PI * 2 * f + ph); }
function profile(i, side) {
  const tr = track, th = tr.def.theme, N = tr.N, y0 = tr.P[i].y, base = tr.minY - 3;
  const n1 = wave(i, N, 7, side * 2), n2 = wave(i, N, 17, side), n3 = wave(i, N, 31, side * 3);
  let o, h;
  if (COAST_THEMES.has(th) || WATER_THEMES_2.has(th)) { if (side < 0) { o = [8.4, 12, 24, 45, 110]; h = [0, -.3, -2.2, -8, base - 25 - y0]; } else { o = [8.4, 13, 28, 70, 260]; h = [0, .4, 3 + 3 * n1, 14 + 10 * n2, base + 30 + 25 * n3 - y0]; } }
  else if (DESERT_THEMES.has(th)) { o = [8.4, 12, 22, 38, 70, 260]; h = [0, .3, 2 + n2, 22 + 10 * n1, 42 + 14 * n3, base + 10 - y0]; }
  else if (CITY_THEMES.has(th)) { o = [8.4, 8.6, 14, 16, 260]; h = [0, .22, .22, 0, base + 2.8 - y0]; }
  else if (FOREST_THEMES.has(th)) { if (side * (n1 > 0 ? 1 : -1) > 0) { o = [8.4, 12, 25, 60, 260]; h = [0, .4, 4 + 2 * n2, 18 + 10 * n3, base + 40 - y0]; } else { o = [8.4, 12, 25, 60, 260]; h = [0, -.4, -4 + n2, -14 + 6 * n3, base - y0]; } }
  else { o = [8.4, 12, 26, 60, 260]; h = [0, .8, 5 + 3 * n2, 22 + 14 * n1, base + 60 + 30 * n3 - y0]; }
  o = o.map((v, j) => j ? v + RW - 8.4 : RW);
  return { o, y: h.map(v => v + y0) };
}
function terrainY(i, side, off) { const pr = profile(i, side); for (let k = 0; k < pr.o.length - 1; k++) if (off <= pr.o[k + 1]) { const f = (off - pr.o[k]) / (pr.o[k + 1] - pr.o[k]); return lerp(pr.y[k], pr.y[k + 1], f); } return pr.y[pr.y.length - 1]; }
const THEMECOL = {
  coast: { L: ['#d9c690', '#e8d6a0', '#e0c890', '#c8b07a', '#c8b07a'], R: ['#c9b682', '#79a84c', '#5f9a3c', '#4d8432', '#6a8f4a'], base: 0x2a86c8 },
  canyon: { L: ['#c79a6a', '#d08a55', '#b8643a', '#9a4a2a', '#c07040', '#c88a58'], base: 0xc88a58 },
  city: { L: ['#777780', '#9a9aa4', '#8a8a94', '#303038', '#202028'], base: 0x202028 },
  forest: { L: ['#6a7a3a', '#4f7a30', '#3d6a28', '#2f5a22', '#3a5a2a'], base: 0x2f4f22 },
  snow: { L: ['#e8eef6', '#f4f8ff', '#e6eef8', '#d0dcea', '#f4f8ff'], base: 0xe6eef8 },
  taj: { L: ['#e8dcc8', '#f0e8d8', '#d8ccb0', '#c8b890', '#a8c878'], R: ['#d8ccb0', '#7ab050', '#5a9840', '#488830', '#70a050'], base: 0xb8d8a0 },
  hyd: { L: ['#d8a878', '#e0b888', '#c89060', '#a87050', '#889090'], base: 0xc89060 },
  paris: { L: ['#888890', '#a0a0a8', '#787880', '#303038', '#202028'], base: 0x282830 },
  beijing: { L: ['#8a7a5a', '#6a7a40', '#5a6a38', '#4a5a30', '#7a6a4a'], base: 0x5a6a38 },
  london: { L: ['#808890', '#9898a0', '#707880', '#404850', '#303840'], base: 0x404850 },
  nyc: { L: ['#707880', '#9098a0', '#606870', '#282830', '#181820'], base: 0x181820 },
  egypt: { L: ['#e0c080', '#d0a060', '#c89050', '#b87840', '#e0b870', '#d8a868'], base: 0xd8a868 },
  tokyo: { L: ['#686878', '#888898', '#585868', '#282038', '#181028'], base: 0x181028 },
  sydney: { L: ['#e0d0a0', '#e8dcb0', '#d0c090', '#b8a878', '#b8a878'], R: ['#c8c098', '#80b058', '#68a048', '#508838', '#6a9a50'], base: 0x1f78c0 },
  rio: { L: ['#7aa040', '#4f8a30', '#3d7a28', '#2f6a22', '#3a6a2a'], base: 0x2f5f22 },
  rome: { L: ['#c8a878', '#d0b088', '#b89068', '#a07850', '#c8a070', '#c0a078'], base: 0xc0a078 },
  sf: { L: ['#b8b8a0', '#c8c8a8', '#a8b090', '#90a080', '#90a080'], R: ['#a8a890', '#6a9058', '#5a8048', '#4a7040', '#5a8050'], base: 0x3a6a98 },
  dubai: { L: ['#787080', '#9890a0', '#686070', '#302838', '#201828'], base: 0x201828 },
  mumbai: { L: ['#d8c090', '#e0c8a0', '#c8b080', '#b09868', '#b09868'], R: ['#c8b088', '#80a050', '#6a9040', '#588038', '#6a8848'], base: 0x2a6aa0 },
  ...THEMECOL_2,
};
const CITY_THEMES = new Set(['city', 'paris', 'london', 'nyc', 'tokyo', 'hyd', 'dubai']);
const DESERT_THEMES = new Set(['canyon', 'egypt', 'rome']);
const COAST_THEMES = new Set(['coast', 'taj', 'sydney', 'sf', 'mumbai']);
const FOREST_THEMES = new Set(['forest', 'beijing', 'rio']);
const CONE_THEMES = new Set(['city', 'coast', 'paris', 'london', 'tokyo', 'nyc', 'hyd', 'taj', 'sydney', 'sf', 'dubai', 'mumbai', 'lincoln', 'fuji', 'venice', 'niagara']);
let RW = 8.4;
function buildWorld(def) {
  RW = def.rw || 8.4;
  scene = new THREE.Scene();
  track = genTrack(def);
  const tr = track, N = tr.N, th = def.theme;
  const rainOn = isRainOn(def);
  if (trackEnvRT) { trackEnvRT.dispose(); trackEnvRT = null; }
  if (Q.env) {
    trackEnvRT = buildTrackEnv(renderer, def, rainOn);
    scene.environment = trackEnvRT.texture;
  }
  const fogCol = new THREE.Color(def.fog[0]);
  if (rainOn) fogCol.lerp(new THREE.Color(0x3a4858), 0.45);
  scene.fog = new THREE.Fog(fogCol, def.fog[1] * (rainOn ? 1.35 : 1.85), Math.min(def.fog[2] * 1.35, Q.far * 1.35));
  camera.far = 3500; camera.updateProjectionMatrix();

  const sd = buildSkyDome(def, rainOn, qName);
  skyMat = sd.skyM;
  scene.add(sd.sky); scene.userData.sky = sd.sky;

  hemi = new THREE.HemisphereLight(def.hemi[0], def.hemi[1], def.hemi[2] * (rainOn ? 0.85 : 1.05));
  scene.add(hemi);
  sun = new THREE.DirectionalLight(def.sunCol, def.sunInt * (rainOn ? 0.55 : 1.05)); liveSun = sun;
  sun.position.set(...def.sun).multiplyScalar(100);
  scene.add(sun); scene.add(sun.target);
  if (Q.sh) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(Q.shSize, Q.shSize);
    const c = sun.shadow.camera;
    c.left = c.bottom = -Q.shRange; c.right = c.top = Q.shRange;
    c.near = 1; c.far = 260;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  }
  if (def.night || rainOn) {
    const hl = new THREE.SpotLight(0xfff2cc, def.night ? 95 : 35, 95, .52, .5, 1.2);
    scene.add(hl); scene.add(hl.target); scene.userData.head = hl;
  }

  // PBR Asphalt Road with procedural normal + roughness maps (glossy & reflective in rain!)
  {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const k = i % N, p = tr.P[k], r = tr.R[k];
      for (const sx of [-1, 1]) {
        pos.push(p.x + r.x * sx * RW, p.y + .02, p.z + r.z * sx * RW);
        uv.push(sx < 0 ? 0 : 1, i * tr.step / 16);
      }
      if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const texRes = qName === 'high' ? '2k' : '1k';
    const asphaltPbr = getPbrSet('asphalt', texRes, renderer);
    const roadMat = new THREE.MeshStandardMaterial({
      map: getPolyHavenRoadAlbedo(th, texRes, renderer),
      normalMap: asphaltPbr.normalMap,
      normalScale: new THREE.Vector2(rainOn ? 0.30 : 0.65, rainOn ? 0.30 : 0.65),
      roughnessMap: rainOn ? sharedMaps.roadRoughWet : asphaltPbr.roughnessMap,
      roughness: rainOn ? 0.34 : 0.95,
      metalness: rainOn ? 0.34 : 0.04,
      envMapIntensity: rainOn ? 1.95 : 0.8,
      side: THREE.DoubleSide,
    });
    const rm = new THREE.Mesh(g, roadMat); rm.receiveShadow = true; scene.add(rm);
  }

  // PBR Terrain with vertex colors + procedural micro-relief normal map
  for (const side of [-1, 1]) {
    const pos = [], col = [], uv = [], idx = []; let nv = 0;
    const tc = THEMECOL[th]; const cols = (side > 0 && tc.R ? tc.R : tc.L).map(c => new THREE.Color(c)); const cc = new THREE.Color();
    for (let i = 0; i <= N; i++) {
      const k = i % N, p = tr.P[k], r = tr.R[k], pr = profile(k, side); nv = pr.o.length;
      for (let j = 0; j < nv; j++) {
        const o = pr.o[j] * side;
        pos.push(p.x + r.x * o, pr.y[j], p.z + r.z * o);
        uv.push(pr.o[j] / 14, (i * tr.step) / 14);
        cc.copy(cols[Math.min(j, cols.length - 1)]).lerp(new THREE.Color(0xffffff), 0.52);
        const n = .94 + .06 * Math.sin(k * .37 + j * 3.1) * Math.sin(k * .11 + j);
        cc.multiplyScalar(n); col.push(cc.r, cc.g, cc.b);
      }
      if (i < N) for (let j = 0; j < nv - 1; j++) { const a = i * nv + j, b = a + nv; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const texResT = qName === 'high' ? '2k' : '1k';
    const tPbr = getPbrSet(terrainPbrName(th, side), texResT, renderer);
    const tMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: tPbr.map,
      normalMap: tPbr.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: tPbr.roughnessMap,
      roughness: th === 'snow' ? 0.72 : 0.96,
      metalness: 0.02,
      envMapIntensity: 0.65,
      side: THREE.DoubleSide,
    });
    applyAntiTiling(tMat, 0.14);
    const m = new THREE.Mesh(g, tMat); m.receiveShadow = true; scene.add(m);
  }

  // Shimmering PBR Water / Ground Base Plane
  const isWater = th === 'coast' || th === 'sydney' || th === 'sf' || th === 'mumbai' || WATER_THEMES_2.has(th);
  waterBase = isWater;
  const baseCol = (THEMECOL[th] || THEMECOL.city).base;
  const baseMat = isWater
    ? new THREE.MeshStandardMaterial({
        color: baseCol,
        normalMap: sharedMaps.waterNormal,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughness: 0.16,
        metalness: 0.28,
        envMapIntensity: 1.55,
      })
    : new THREE.MeshStandardMaterial({ color: baseCol, roughness: 0.92, metalness: 0.02, envMapIntensity: 0.4 });
  const basePl = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), baseMat);
  basePl.rotation.x = -Math.PI / 2;
  basePl.position.y = isWater ? tr.minY - 5 : tr.minY - 3.2;
  scene.add(basePl);

  // Compute landmark placement BEFORE scenery so scenery leaves a clean sightline!
  lmPlacement = computeLandmarkPlacement(def, tr, RW, terrainY);
  buildScenery(def, lmPlacement);
  buildBackdropMeshes(def, tr, scene, inst, geo, rngf);
  buildLandmarkMesh(lmPlacement, geo, sharedMaps, isBloomOn(), scene);

  dust = makeParticles(260, rainOn ? 0xd0e4ff : th === 'snow' ? 0xffffff : CITY_THEMES.has(th) ? 0xb0b0c0 : COAST_THEMES.has(th) ? 0xe8d8b0 : FOREST_THEMES.has(th) ? 0x9a8a6a : 0xd09060, rainOn ? 1.6 : 1.3);
  snow = th === 'snow' ? makeSnow() : null;
  rain = rainOn ? makeRain(qName, scene) : null;
  mist = makeMistParticles(lmPlacement, dotTex, qName, scene);
}
function makeParticles(n, color, size) {
  const g = new THREE.BufferGeometry(); const p = new Float32Array(n * 3).fill(-9999); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color, size, map: dotTex, transparent: true, opacity: .22, depthWrite: false })); pts.frustumCulled = false; scene.add(pts);
  return { pts, p, v: new Float32Array(n * 3), life: new Float32Array(n), n, next: 0 };
}
function emit(ps, x, y, z, vx, vy, vz) { const i = ps.next; ps.next = (i + 1) % ps.n; ps.p[i * 3] = x; ps.p[i * 3 + 1] = y; ps.p[i * 3 + 2] = z; ps.v[i * 3] = vx; ps.v[i * 3 + 1] = vy; ps.v[i * 3 + 2] = vz; ps.life[i] = .9; }
function stepParticles(ps, dt) { for (let i = 0; i < ps.n; i++) { if (ps.life[i] <= 0) continue; ps.life[i] -= dt; if (ps.life[i] <= 0) { ps.p[i * 3 + 1] = -9999; continue; } ps.p[i * 3] += ps.v[i * 3] * dt; ps.p[i * 3 + 1] += ps.v[i * 3 + 1] * dt; ps.p[i * 3 + 2] += ps.v[i * 3 + 2] * dt; ps.v[i * 3 + 1] += .6 * dt; } ps.pts.geometry.attributes.position.needsUpdate = true; }
function makeSnow() { const n = qName === 'low' ? 600 : 1400, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = (Math.random() - .5) * 120; g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: .35, map: dotTex, transparent: true, depthWrite: false })); pts.frustumCulled = false; scene.add(pts); return { pts, p, n }; }

function inst(geom, mat, list, shadow = true) { if (!list.length) return null; const m = new THREE.InstancedMesh(geom, mat, list.length); const o = new THREE.Object3D(), c = new THREE.Color(); list.forEach((it, k) => { o.position.set(it.x, it.y, it.z); o.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0); o.scale.set(it.sx, it.sy, it.sz); o.updateMatrix(); m.setMatrixAt(k, o.matrix); if (it.c !== undefined) m.setColorAt(k, c.set(it.c)); }); m.castShadow = shadow; m.receiveShadow = true; scene.add(m); return m; }
function buildScenery(def, lmPlace) {
  if (NEW_THEMES_2.has(def.theme)) {
    buildScenery2(def, track, RW, Q, lmPlace, terrainY, inst, geo, rngf, sharedMaps, scene);
    return;
  }
  const tr = track, th = def.theme, rnd = rngf(def.seed * 7), N = tr.N, dens = Q.dens;
  const blocked = (x, z, extraR = 0) => {
    if (!lmPlace) return false;
    if (Math.hypot(x - lmPlace.ox, z - lmPlace.oz) < lmPlace.clearRadius + extraR) return true;
    // Also keep the sightline corridor from approach point to landmark clear of tall skyscrapers
    if (extraR > 0 && lmPlace.approachX !== undefined) {
      const ax = lmPlace.approachX, az = lmPlace.approachZ;
      const vx = lmPlace.ox - ax, vz = lmPlace.oz - az;
      const len2 = vx * vx + vz * vz || 1;
      const t = clamp(((x - ax) * vx + (z - az) * vz) / len2, 0, 1);
      const px = ax + vx * t, pz = az + vz * t;
      if (Math.hypot(x - px, z - pz) < 34) return true;
    }
    return false;
  };
  const place = (count, minO, maxO, fn, sides = [-1, 1], extraClear = 0) => {
    for (let n = 0; n < count * dens; n++) {
      const i = Math.floor(rnd() * N), side = sides[Math.floor(rnd() * sides.length)], off = (RW - 8.4) + minO + rnd() * (maxO - minO);
      const p = tr.P[i], r = tr.R[i];
      const x = p.x + r.x * off * side, z = p.z + r.z * off * side;
      if (blocked(x, z, extraClear)) continue;
      fn({ x, y: terrainY(i, side, off), z, i, side, off });
    }
  };
  const L = { trunk: [], crown: [], crown2: [], bush: [], rock: [], bld: [], pole: [], lamp: [], bollard: [], cact: [], arm: [], house: [], roof: [], snowman: [], snowhead: [], umb: [] };
  const pbr = (c, rough = 0.82, metal = 0.04, flat = true) => MStd(c, { rough, metal, flat, env: 0.7 });

  // Roadside curve reflector bollards for speed sensation & visual polish
  for (let i = 0; i < N; i += Math.round(36 / tr.step)) {
    for (const side of [-1, 1]) {
      const p = tr.P[i], r = tr.R[i], o = (RW + 0.9) * side;
      L.bollard.push({ x: p.x + r.x * o, y: p.y + 0.45, z: p.z + r.z * o, sx: .14, sy: .9, sz: .14, c: side < 0 ? 0xff7040 : 0xffffff });
    }
  }

  if (COAST_THEMES.has(th)) {
    place(340, 11, 58, q => {
      const h = 5.5 + rnd() * 5.5;
      const lean = (rnd() - .5) * .26;
      L.trunk.push({ x: q.x, y: q.y + h / 2, z: q.z, sx: .24, sy: h, sz: .24, rz: lean });
      L.crown.push({ x: q.x - Math.sin(lean) * h * .5, y: q.y + h - .2, z: q.z, sx: 1.55 + rnd() * .4, sy: 1.45, sz: 1.55 + rnd() * .4, ry: rnd() * 6, c: rnd() < .5 ? 0x35963a : 0x4db048 });
    });
    place(180, 10.5, 42, q => { const s = .7 + rnd() * .9; L.bush.push({ x: q.x, y: q.y + s * .45, z: q.z, sx: s, sy: s * .75, sz: s, ry: rnd() * 6, c: rnd() < .5 ? 0x3d8a38 : 0x56a442 }); }, [1]);
    place(70, 16, 80, q => { L.house.push({ x: q.x, y: q.y + 2, z: q.z, sx: 6 + rnd() * 4, sy: 4, sz: 6, ry: rnd() * 6, c: th === 'taj' ? [0xfff8f0, 0xf0e8d8, 0xe8dcc8, 0xffffff][Math.floor(rnd() * 4)] : [0xfff4e0, 0xffd8c0, 0xd8f0ff, 0xfff0a0][Math.floor(rnd() * 4)] }); L.roof.push({ x: q.x, y: q.y + 4.8, z: q.z, sx: 5, sy: 1.6, sz: 5, ry: rnd() * 6, c: th === 'taj' ? 0xe8e0d0 : 0xc0503a }); }, [1]);
    place(48, 12, 22, q => { L.umb.push({ x: q.x, y: q.y + 2, z: q.z, sx: 1.7, sy: .52, sz: 1.7, c: [0xff4040, 0xffd040, 0x40a0ff, 0xffffff][Math.floor(rnd() * 4)] }); L.pole.push({ x: q.x, y: q.y + 1, z: q.z, sx: .06, sy: 2, sz: .06 }); }, [-1]);
    place(85, 10, 60, q => { const s = .6 + rnd() * 2; L.rock.push({ x: q.x, y: q.y + s * .3, z: q.z, sx: s, sy: s * .7, sz: s, ry: rnd() * 6, c: 0x8a8070 }); });
  } else if (DESERT_THEMES.has(th)) {
    place(280, 10, 36, q => { const h = 2 + rnd() * 3.2; L.cact.push({ x: q.x, y: q.y + h / 2, z: q.z, sx: .32, sy: h, sz: .32 }); if (rnd() < .72) L.arm.push({ x: q.x + .45, y: q.y + h * .6, z: q.z, sx: .2, sy: h * .35, sz: .2 }); });
    place(140, 10.5, 38, q => { const s = .55 + rnd() * .65; L.bush.push({ x: q.x, y: q.y + s * .35, z: q.z, sx: s, sy: s * .6, sz: s, ry: rnd() * 6, c: th === 'rome' ? 0x5c7a3e : 0x8a8648 }); });
    place(190, 10, 60, q => { const s = 1 + rnd() * 4; L.rock.push({ x: q.x, y: q.y + s * .2, z: q.z, sx: s, sy: s * (.6 + rnd()), sz: s, ry: rnd() * 6, c: th === 'egypt' ? [0xc8a060, 0xb89050, 0xd0a870][Math.floor(rnd() * 3)] : th === 'rome' ? [0xb89c78, 0xa88a68, 0xc4aa84][Math.floor(rnd() * 3)] : [0xa0482a, 0xc0603a, 0x8a3a22][Math.floor(rnd() * 3)] }); });
  } else if (CITY_THEMES.has(th)) {
    const cols = th === 'tokyo' ? [0x8890c0, 0xc080b0, 0x90c0c0, 0xc0a080, 0x7080c0] : th === 'paris' ? [0xa09080, 0xb0a090, 0x908878, 0xc0b0a0, 0x807060] : th === 'hyd' ? [0xc89060, 0xd0a070, 0xa87850, 0x889090, 0xb88058] : [0x8890b0, 0xb0a0c0, 0x90a8c0, 0xc0b0a0, 0x7080a0];
    place(360, 19, 50, q => { const h = 16 + rnd() * rnd() * 88, w = 8 + rnd() * 10; L.bld.push({ x: q.x, y: q.y + h / 2, z: q.z, sx: w, sy: h, sz: w, ry: Math.atan2(tr.T[q.i].x, tr.T[q.i].z), c: cols[Math.floor(rnd() * cols.length)] }); }, [-1, 1], 18);
    for (let i = 0; i < N; i += Math.round(28 / tr.step)) for (const side of [-1, 1]) {
      const p = tr.P[i], r = tr.R[i], o = (RW + 1.1) * side;
      const x = p.x + r.x * o, z = p.z + r.z * o, y = p.y + .2;
      L.pole.push({ x, y: y + 3.5, z, sx: .12, sy: 7, sz: .12 });
      L.lamp.push({ x: x - r.x * side * 1.2, y: y + 7, z: z - r.z * side * 1.2, sx: 1.6, sy: .22, sz: .5, ry: Math.atan2(r.x, r.z) + Math.PI / 2 });
    }
  } else {
    const snowy = th === 'snow';
    place(snowy ? 440 : 620, 10, 78, q => {
      const h = 6 + rnd() * 8.5;
      L.trunk.push({ x: q.x, y: q.y + 1.2, z: q.z, sx: .4, sy: 2.4, sz: .4 });
      L.crown.push({ x: q.x, y: q.y + 2 + h * .35, z: q.z, sx: h * .34, sy: h * .6, sz: h * .34, ry: rnd() * 6, c: snowy ? 0x2f5a44 : [0x2b6626, 0x38782e, 0x21521c][Math.floor(rnd() * 3)] });
      L.crown2.push({ x: q.x, y: q.y + 2 + h * .72, z: q.z, sx: h * .23, sy: h * .46, sz: h * .23, ry: rnd() * 6, c: snowy ? 0xf4f8ff : 0x3e8a34 });
    });
    if (!snowy) place(220, 10.5, 45, q => { const s = .65 + rnd() * .85; L.bush.push({ x: q.x, y: q.y + s * .4, z: q.z, sx: s, sy: s * .7, sz: s, ry: rnd() * 6, c: rnd() < .5 ? 0x2d6b28 : 0x458832 }); });
    place(110, 10, 60, q => { const s = .8 + rnd() * 3; L.rock.push({ x: q.x, y: q.y + s * .2, z: q.z, sx: s, sy: s * .7, sz: s, ry: rnd() * 6, c: snowy ? 0x9aa4b0 : 0x7a7a72 }); });
    if (snowy) place(18, 10, 18, q => { L.snowman.push({ x: q.x, y: q.y + .7, z: q.z, sx: .8, sy: .8, sz: .8, c: 0xffffff }); L.snowhead.push({ x: q.x, y: q.y + 1.75, z: q.z, sx: .5, sy: .5, sz: .5, c: 0xffffff }); });
  }
  const cyl6 = new THREE.CylinderGeometry(1, 1, 1, 6), cone = new THREE.ConeGeometry(1, 1, 7), ico = new THREE.IcosahedronGeometry(1, 0), sph = new THREE.SphereGeometry(1, 8, 6);
  inst(cyl6, pbr(COAST_THEMES.has(th) ? 0x946840 : 0x563820, 0.9, 0.02), L.trunk);
  inst(COAST_THEMES.has(th) ? getPalmCrownGeo() : cone, pbr(0xffffff, 0.78, 0.02), L.crown);
  inst(cone, pbr(0xffffff, 0.78, 0.02), L.crown2);
  inst(getBushGeo(), pbr(0xffffff, 0.85, 0.02), L.bush);
  inst(ico, pbr(0xffffff, 0.9, 0.04), L.rock);
  inst(cyl6, pbr(0x3f9a4a, 0.82, 0.02), L.cact); inst(cyl6, pbr(0x3f9a4a, 0.82, 0.02), L.arm);
  inst(geo.box, pbr(0xffffff, 0.72, 0.05, false), L.house); inst(new THREE.ConeGeometry(1, 1, 4), pbr(0xffffff, 0.78, 0.05), L.roof);
  inst(new THREE.ConeGeometry(1, 1, 8), pbr(0xffffff, 0.65, 0.05), L.umb); inst(sph, pbr(0xffffff, 0.7, 0.02, false), L.snowman); inst(sph, pbr(0xffffff, 0.7, 0.02, false), L.snowhead);
  inst(cyl6, pbr(0x464a58, 0.35, 0.75, false), L.pole);
  inst(cyl6, pbr(0xffffff, 0.4, 0.25, false), L.bollard, false);
  inst(geo.box, MStd(0xfff0b8, { rough: 0.2, emissive: 0xffe49c, emInt: def.night ? 2.4 : 0.4 }), L.lamp, false);
  if (L.bld.length) {
    const bm = new THREE.MeshStandardMaterial({
      map: sharedMaps.windowAlbedo,
      normalMap: sharedMaps.windowNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: sharedMaps.windowRough,
      roughness: 0.62,
      metalness: 0.28,
      emissive: 0xffffff,
      emissiveMap: sharedMaps.windowAlbedo,
      emissiveIntensity: def.night ? 1.15 : 0.14,
      envMapIntensity: 0.9,
    });
    inst(geo.box, bm, L.bld, false);
  }
}
function makeCar(color) { return buildCarModel(color, geo, mats, sharedMaps, isBloomOn()); }
function makeTruck(color) { return buildTruckModel(color, geo, mats, sharedMaps, isBloomOn()); }
function makeRamp() {
  // Local -Z = track forward after placeObj. Entry at +Z (low), tip at -Z (high).
  const g = new THREE.Group();
  const len = 9.5, w = 5.8, h = 2.8, steps = 9;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const z = len * .5 - t * len; // +len/2 → -len/2
    const hh = .2 + t * h;
    part(geo.box, M(i % 2 ? 0xffd040 : 0x222228, 30), w, hh, len / steps + .08, 0, hh / 2, z, g);
  }
  for (const sx of [-w * .5 - .12, w * .5 + .12]) part(geo.box, M(0xff3b30, 70), .28, h * .85, len + .2, sx, h * .42, 0, g);
  part(geo.box, M(0xffd040, 50), w + .4, .18, .5, 0, h + .1, -len * .5, g); // tip lip
  // chevron arrows on top so kids see the ramp face
  for (let i = 0; i < 3; i++) {
    const t = .25 + i * .22, z = len * .5 - t * len, yy = .25 + t * h + .06;
    part(geo.box, M(0xffffff, 10), 1.2, .08, .35, 0, yy, z, g);
  }
  g.userData = { len, w, h };
  return g;
}
function makeObstacle(th) {
  const g = new THREE.Group();
  if (th === 'city' || th === 'coast' || th === 'paris' || th === 'london' || th === 'tokyo' || th === 'nyc' || th === 'sydney' || th === 'sf' || th === 'dubai' || th === 'mumbai') {
    for (const dx of [-.75, .75]) {
      part(new THREE.ConeGeometry(.42, 1.15, 10), M(0xff6a00, 25), 1, 1, 1, dx, .55, 0, g);
      part(geo.box, M(0xffffff), .55, .1, .55, dx, .05, 0, g);
      part(geo.box, M(0x1a1a1a), .55, .1, .55, dx, .15, 0, g);
    }
  } else if (th === 'snow') {
    // High-contrast icy mound: deep blue + cyan so it never blends into white snow
    const ice = new THREE.MeshPhongMaterial({ color: 0x5a9ad0, emissive: 0x1a4068, emissiveIntensity: .55, shininess: 50 });
    const ice2 = new THREE.MeshPhongMaterial({ color: 0x8ec8f0, emissive: 0x2060a0, emissiveIntensity: .4, shininess: 70 });
    const ice3 = new THREE.MeshPhongMaterial({ color: 0x3a6a98, emissive: 0x103050, emissiveIntensity: .45, shininess: 40 });
    part(geo.sph, ice, 2.6, 1.7, 2.3, 0, .75, 0, g);
    part(geo.sph, ice2, 1.7, 1.2, 1.5, .6, 1.25, .25, g);
    part(geo.sph, ice3, 1.4, 1.0, 1.3, -.65, 1.05, -.2, g);
    // bold orange base ring + dark shadow disc
    part(geo.cyl, M(0x1a2838, 5), 2.8, .22, 2.8, 0, .06, 0, g);
    part(geo.cyl, M(0xff7a00, 40), 2.9, .14, 2.9, 0, .2, 0, g);
    // tall striped warning pole + big flag
    part(geo.cyl, M(0xffd040, 50), .1, 3.4, .1, 0, 2.5, 0, g);
    part(geo.box, M(0xff1020, 40), 1.2, .7, .1, .65, 3.9, 0, g);
    part(geo.box, M(0xffffff, 15), 1.2, .22, .11, .65, 3.9, 0, g);
    part(geo.box, M(0xffd040, 40), .55, .55, .55, 0, 4.35, 0, g); // tip beacon
  } else {
    // Rocks: larger, darker, with yellow warning stripe on top
    const col = th === 'canyon' || th === 'egypt' ? 0x8a3a22 : th === 'beijing' ? 0x6a5a4a : 0x4a4a48;
    part(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: col, flatShading: true }), 1.6, 1.35, 1.6, 0, .65, 0, g);
    part(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: col + 0x151515, flatShading: true }), 1.0, .85, 1.1, .7, .45, .3, g);
    part(geo.box, M(0xffd040, 40), 1.5, .18, .35, 0, 1.45, 0, g); // warning stripe
    part(geo.cyl, M(0xff2030, 30), .07, 1.6, .07, 0, 2.1, 0, g);
    part(geo.box, M(0xff2030, 30), .55, .35, .06, .3, 2.85, 0, g);
  }
  return g;
}

/* ---------------- racers ---------------- */
function makeRacer(o) { const b = makeBike(o); scene.add(b.root); return Object.assign({ s: 0, lap: -1, x: 0, xd: 0, v: 0, steer: 0, leanA: 0, crashT: 0, ghost: 0, kickT: 0, kickSide: 0, kickCd: 0, done: false, ft: 0, place: 0, kos: 0, wspin: 0, cdir: 1, laneT: 0, aiCd: 0, aggr: 0, airY: 0, airVy: 0, airPitch: 0, groundY: 0, jumpCd: 0 }, o, { b }); }
function setupRace(ti) {
  const def = TRACKS[ti]; buildWorld(def); racers = []; traffic = []; obstacles = []; crossTraffic = []; ramps = []; bumps = [];
  const st = bikeStats(S.bike); const rnd = rngf(Date.now() & 0xffff);
  const names = RIVALS.slice().sort(() => rnd() - .5);
  for (let k = 0; k < 8; k++) {
    let o;
    if (k === 5) o = { name: 'You', isP: true, model: S.bike, paint: S.paint, decal: S.decal, helmet: S.helmet, jacket: S.jacket, st };
    else { const md = RIVAL_BIKES[Math.floor(rnd() * RIVAL_BIKES.length)].id; const DF = DIFFS[S.set.diff] || DIFFS.easy; const skill = DF.ai * (.9 + def.diff * .045 + ((7 - k) / 8) * .1 + rnd() * .05); o = { name: names[k], isP: false, model: md, paint: BASE_PAINTS[Math.floor(rnd() * BASE_PAINTS.length)].id, decal: DECALS[Math.floor(rnd() * DECALS.length)].id, helmet: HELMETS[Math.floor(rnd() * HELMETS.length)].id, jacket: JACKETS[Math.floor(rnd() * JACKETS.length)].id, st: { spd: .64 * skill, acc: .8 * skill, hnd: .8 }, aggr: (.25 + rnd() * .5 + def.diff * .05) * DF.aggr, lane: (rnd() - .5) * 9 }; }
    const r = makeRacer(o); r.s = track.L - 6 - Math.floor(k / 2) * 7; r.x = (k % 2 ? 2.8 : -2.8); r.laneT = r.isP ? 0 : o.lane; racers.push(r);
  }
  const trnd = rngf(def.seed * 13); const carCols = [0xe0e0e0, 0x2050c0, 0xc02030, 0x30a050, 0xf0c020, 0x404040, 0x7050c0];
  for (let k = 0; k < def.traffic; k++) { const m = makeCar(carCols[k % carCols.length]); scene.add(m); traffic.push({ m, s: 300 + (k + trnd() * .5) * (track.L - 400) / def.traffic, x: [-5, -1.8, 1.8, 5][Math.floor(trnd() * 4)], v: 14 + trnd() * 10 }); }
  for (let k = 0; k < def.obst; k++) { const m = makeObstacle(def.theme); scene.add(m); const ob = { cone: CONE_THEMES.has(def.theme), hitT: 0, fly: null, m, s: 250 + (k + trnd()) * (track.L - 300) / def.obst, x: (trnd() - .5) * 11 }; placeObj(m, ob.s, ob.x, 0); obstacles.push(ob); }
  const nCross = def.cross || 0; const xCols = [0xffd040, 0x2080e0, 0xe03040, 0x30b060, 0xf0f0f0, 0xff7a20];
  for (let k = 0; k < nCross; k++) {
    const m = makeTruck(xCols[k % xCols.length]); scene.add(m);
    const side = k % 2 ? 1 : -1;
    // Park far down a side approach so the player sees them coming long before the junction
    const c = { m, s: 320 + (k + .4) * (track.L - 420) / Math.max(1, nCross), x: side * (RW + 34), side, dir: -side, spd: 11 + trnd() * 5, approachSpd: 7 + trnd() * 3, phase: trnd() * 3, period: 4 + trnd() * 3, hitT: 0, mode: 'wait' };
    placeObj(m, c.s, c.x, Math.PI / 2); m.visible = false; crossTraffic.push(c);
  }
  const nRamp = def.ramps || 0;
  for (let k = 0; k < nRamp; k++) {
    const m = makeRamp(); scene.add(m);
    const ud = m.userData || {};
    const len = ud.len || 9.5, h = ud.h || 2.8, w = ud.w || 5.8;
    const s = 380 + (k + .5) * (track.L - 500) / Math.max(1, nRamp);
    const x = (k % 2 ? 1 : -1) * (1.0 + trnd() * 1.8);
    const rp = { m, s, x, len, h, w }; placeObj(m, s, x, 0); ramps.push(rp);
  }
  // Keep the ramp run-ups clear: nudge cones/rocks and cross-traffic junctions away from every ramp
  const nearRamp = (sv, pad) => ramps.find(rp => Math.abs(wrapDS(sv - rp.s)) < pad);
  for (const ob of obstacles) { let g = 0; while (nearRamp(ob.s, 22) && g++ < 6) ob.s = (ob.s + 26) % track.L; placeObj(ob.m, ob.s, ob.x, 0); }
  for (const c of crossTraffic) { let g = 0; while (nearRamp(c.s, 40) && g++ < 6) c.s = (c.s + 45) % track.L; placeObj(c.m, c.s, c.x, Math.PI / 2); }
  const nBump = def.bumps || 0;
  for (let k = 0; k < nBump; k++) {
    bumps.push({ s: 450 + (k + .3) * (track.L - 600) / Math.max(1, nBump), len: 18 + trnd() * 10, amp: 1.1 + trnd() * .7 });
  }
}
function groundLift(s) {
  let y = 0, slope = 0;
  for (const b of bumps) {
    let ds = wrapDS(s - b.s); if (ds < 0 || ds > b.len) continue;
    const u = ds / b.len, sn = Math.sin(u * Math.PI), cs = Math.cos(u * Math.PI);
    y += b.amp * sn; slope += b.amp * Math.PI / b.len * cs;
  }
  return { y, slope };
}
const F = mkF(), F2 = mkF();
function placeObj(obj, s, x, yawRel) { frameAt(s, F); obj.position.copy(F.p).addScaledVector(F.r, x); obj.rotation.order = 'YXZ'; obj.rotation.y = Math.atan2(-F.t.x, -F.t.z) - yawRel; obj.rotation.x = Math.atan(F.sl); return F; }
const player = () => racers.find(r => r.isP);
const maxV = r => 40 + 34 * r.st.spd;
const steerRate = r => (6 + 6 * r.st.hnd) * track.def.grip;
const DRIFT = .05;
const DIFFS = { easy: { ai: .93, aggr: .65, assist: 1, offF: .82, band: .78, catch: 1.36 }, normal: { ai: 1.0, aggr: .95, assist: .5, offF: .7, band: .86, catch: 1.42 }, pro: { ai: 1.06, aggr: 1.35, assist: 0, offF: .5, band: .94, catch: 1.48 } };
const DF_ = () => DIFFS[S.set.diff] || DIFFS.easy;
const progress = r => r.lap * track.L + r.s;
const wrapDS = ds => { const L = track.L; if (ds > L / 2) ds -= L; if (ds < -L / 2) ds += L; return ds; };
let shake = 0;
function crash(r, dir) {
  if (r.crashT > 0 || r.ghost > 0) return; r.crashT = 2.6; r.cdir = dir || (Math.random() < .5 ? -1 : 1); r.cv = r.v;
  if (r.isP) { sfx.crash(); banner('Whoops! Back on in a sec…', 1800); shake = .6; } else sfx.thud(Math.max(.2, 1 - Math.abs(progress(r) - progress(player())) / 60));
}
const KICK_LEN = .42; // wind-up → snap → hold → retract
function doKick(r, side) { if (r.kickCd > 0 || r.crashT > 0) return; r.kickT = KICK_LEN; r.kickSide = side; r.kickCd = .7; r.kickHit = false; if (r.isP) sfx.whoosh(); }
function resolveKick(r) {
  const reach = r.model === 'bison' ? 2.9 : 2.4;
  for (const o of racers) { if (o === r || o.crashT > 0 || o.ghost > 0) continue; const ds = wrapDS(o.s - r.s), dx = (o.x - r.x) * r.kickSide;
    if (Math.abs(ds) < 2.2 && dx > .4 && dx < reach) { crash(o, r.kickSide); r.kos++; if (r.isP) { sfx.kick(); popText(o, ['BONK!', 'POW!', 'BOOP!', 'WHAM!'][Math.floor(Math.random() * 4)]); } else if (o.isP) { sfx.kick(); popText(o, 'OOF!'); } return true; } }
  return false;
}
function smooth01(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
/** Crisp kick phases from progress u∈[0,1]: chamber (knee bend) then snap extend. */
function kickWeights(u) {
  let chamber = 0, extend = 0;
  if (u < .18) { chamber = smooth01(u / .18); }
  else if (u < .36) { const t = smooth01((u - .18) / .18); chamber = 1 - t; extend = t; }
  else if (u < .58) { extend = 1; }
  else { extend = 1 - smooth01((u - .58) / .42); }
  return { chamber, extend };
}
function updateRacer(r, dt, inp) {
  const tr = track; frameAt(r.s, F); const k = F.k, mv = maxV(r), sr = steerRate(r);
  r.kickCd -= dt; r.ghost -= dt; r._catchUp = 0;
  if (r.kickT > 0) {
    r.kickT -= dt;
    const u = 1 - Math.max(0, r.kickT) / KICK_LEN;
    // active during snap + hold (clear extended leg)
    if (u > .28 && u < .62 && !r.kickHit) r.kickHit = resolveKick(r);
  }
  // Finished: park — freeze place, no more lap wraps or rubber-band teleports
  if (r.done) {
    r.v = Math.max(0, r.v - 40 * dt); r.steer = lerp(r.steer, 0, Math.min(1, dt * 6));
    r.xd = 0; r.airY = 0; r.airVy = 0; r.airPitch = 0;
    if (r.s < tr.L - .5) r.s += r.v * dt;
    poseRacer(r, dt, k); return;
  }
  if (r.crashT > 0) {
    r.crashT -= dt; r.cv = Math.max(0, r.cv - 22 * dt); r.v = r.cv; r.s += r.cv * dt; r.x += r.cdir * Math.min(r.cv, 8) * .35 * dt; r.x = clamp(r.x, -18, 18); r.xd = 0; r.airY = 0; r.airVy = 0; r.airPitch = 0;
    if (r.crashT <= 0) { r.v = 0; r.x = clamp(r.x, -6, 6); r.ghost = 1.6; r.steer = 0; }
  } else {
    let steer, thr, brk;
    if (inp) { steer = inp.steer; thr = inp.thr; brk = inp.brk; if (inp.kick) doKick(r, inp.kick);
      const as = DF_().assist; if (as > 0 && r.isP) {
        const fac = sr * Math.min(1, .35 + r.v / 25);
        steer += as * .7 * (k * r.v * r.v * DRIFT) / fac; // cancel most curve drift
        const edge = RW * .6; if (Math.abs(r.x) > edge) steer -= as * Math.sign(r.x) * Math.min(.6, (Math.abs(r.x) - edge) / RW * 1.6); // soft pull back toward the road
        if (Math.abs(inp.steer) < .08) steer -= as * .04 * r.x / RW; // auto-center
        steer = clamp(steer, -1, 1); } }
    else {
      let tx = r.laneT; r.aiCd -= dt;
      const look = (s0, x0, near = 38) => { const ds = wrapDS(s0 - r.s); return ds > 0 && ds < near && Math.abs(x0 - r.x) < 2.6; };
      for (const c of traffic) if (look(c.s, c.x)) { tx = c.x > r.x ? c.x - 3.4 : c.x + 3.4; if (Math.abs(tx) > 7) tx = c.x + (c.x > 0 ? -3.4 : 3.4); }
      for (const o of obstacles) if (look(o.s, o.x)) { tx = o.x > r.x ? o.x - 3 : o.x + 3; if (Math.abs(tx) > 7) tx = o.x + (o.x > 0 ? -3 : 3); }
      for (const c of crossTraffic) if ((c.mode === 'cross' || c.mode === 'approach') && look(c.s, c.x, 55)) {
        const escape = Math.abs(c.x - r.x) < 2.8 ? (r.x >= 0 ? -1 : 1) : Math.sign(r.x - c.x) || 1;
        tx = clamp(c.x + escape * 4.2, -6.5, 6.5); }
      for (const rp of ramps) { // AI aims for ramps when lined up
        const ds = wrapDS(rp.s - r.s); if (ds > 5 && ds < 40 && Math.abs(rp.x - r.x) < 5) tx = rp.x; }
      if (r.aiCd < 0) { r.aiCd = 2 + Math.random() * 3; r.laneT = clamp(r.laneT + (Math.random() - .5) * 4, -5.5, 5.5); }
      const need = (tx - r.x) * 1.4 + k * r.v * r.v * DRIFT; steer = clamp(need / (sr * Math.min(1, .35 + r.v / 25)), -1, 1);
      // Rubber-band: catch up when behind the player, ease off when far ahead — keep races tight
      const pl = player();
      const gap = progress(r) - progress(pl); // + = AI ahead of player
      const DF = DF_(); let band = 1, catchUp = 0;
      // Once the player has finished, stop reeling AI in — protects locked finish places
      if (!pl.done) {
        if (gap < -6) { catchUp = Math.min(1, (-gap - 6) / 70); band = 1 + catchUp * (DF.catch - 1); }
        else if (gap > 28) band = Math.max(DF.band, 1 - Math.min(1 - DF.band, (gap - 28) / 130 * (1 - DF.band)));
        else if (gap > 8) band = 1 - (gap - 8) / 20 * (1 - (1 + DF.band) / 2);
      }
      r._catchUp = catchUp;
      const vCurve = Math.sqrt(sr * .85 / (Math.abs(k) * DRIFT + 1e-4));
      let tv = Math.min(mv * band, vCurve * (1 + catchUp * .7));
      if (catchUp > 0) {
        const ceiling = Math.max(mv * DF.catch, pl.v + 8 + catchUp * 6);
        tv = Math.min(Math.max(tv, pl.v + 5 + catchUp * 10), ceiling, vCurve * (1 + catchUp) + 14);
      }
      thr = r.v < tv; brk = r.v > tv + (catchUp > .2 ? 12 : 4);
      if (!pl.done) {
        if (gap < -22 && r.crashT <= 0) r.s += Math.min(16, (-gap - 22) * .18) * dt;
        else if (gap > 55 && r.crashT <= 0) r.s -= Math.min(10, (gap - 55) * .1) * dt;
      }
      for (const o of racers) { if (o === r || o.crashT > 0 || o.ghost > 0) continue; if (Math.abs(wrapDS(o.s - r.s)) > 2) continue; const dx = o.x - r.x; if (Math.abs(dx) > .6 && Math.abs(dx) < 2.2 && Math.random() < dt * r.aggr * (o.isP ? 1.2 : .35)) doKick(r, Math.sign(dx)); }
    }
    const off = Math.abs(r.x) > RW - .2, offF = off ? (r.model === 'hopper' ? Math.max(.78, DF_().offF) : (r.isP ? DF_().offF : .5)) : 1;
    if (r.nitroT > 0) r.nitroT -= dt;
    const nitro = r.isP && r.nitroT > 0;
    if (nitro) thr = true;
    const mvE = mv * offF * (nitro ? 1.1 : 1);
    const accMul = ((!r.isP && r._catchUp) ? (1 + r._catchUp * 1.1) : 1) * (nitro ? 1.65 : 1);
    if (thr) r.v += (8 + 9 * r.st.acc) * accMul * dt * Math.max(.05, 1 - (r.v / mvE) ** 2); else r.v -= (1.2 + r.v * .035) * dt; // gentle coast
    if (brk) r.v -= 28 * dt;
    if (r.v > mvE) r.v -= (r.v - mvE) * (r.isP ? .7 : (r._catchUp ? .2 : 1.6)) * dt; // let drafting AI briefly exceed bike max
    r.v = Math.max(0, r.v);
    r.steer = lerp(r.steer, steer, Math.min(1, dt * 10));
    r.xd = r.steer * sr * Math.min(1, .35 + r.v / 25) - k * r.v * r.v * DRIFT;
    r.x += r.xd * dt;
    const as = r.isP ? DF_().assist : 0, rail = RW + 1.2 + (1 - as) * 3;
    if (as > 0 && Math.abs(r.x) > RW + .3) r.x -= Math.sign(r.x) * (Math.abs(r.x) - RW - .3) * 2.5 * as * dt; // soft guardrail pull
    const wall = Math.min(rail, (CITY_THEMES.has(tr.def.theme) ? 13 : 18) + RW - 8.4);
    if (Math.abs(r.x) > wall) { r.x = Math.sign(r.x) * wall; r.v *= Math.pow(.75, dt); }
    r.s += r.v * dt;
    r.jumpCd -= dt;
    // --- ramps / bumps / air ---
    const gl = groundLift(r.s);
    let onRamp = null, alongRamp = 0;
    let rampY = 0;
    for (const rp of ramps) {
      // along 0 = entry (low), along len = tip (high) — matches makeRamp +Z→−Z
      let along = r.s - (rp.s - rp.len * .5);
      const L = tr.L; if (along > L / 2) along -= L; if (along < -L / 2) along += L;
      if (along >= -0.15 && along <= rp.len + 0.2 && Math.abs(r.x - rp.x) <= rp.w * .52) {
        const t = clamp(along / rp.len, 0, 1);
        const y = t * rp.h;
        if (!onRamp || y >= rampY) { onRamp = rp; alongRamp = along; rampY = y; }
      }
    }
    r.groundY = onRamp ? rampY : gl.y;
    // Stick to ramp surface unless truly launched (airVy from tip/bump)
    const freefall = r.airVy !== 0 && (r.airVy > 0 || r.airY > r.groundY + 0.35 || !onRamp); // rising = launched, even on slow frames near the tip
    if (freefall) {
      r.airVy -= 26 * dt; r.airY += r.airVy * dt;
      r.airPitch = lerp(r.airPitch, clamp(r.airVy * .045, -.5, .7), Math.min(1, dt * 6));
      if (r.isP) r.v = Math.min(r.v + 1.8 * dt, mv + 5);
      if (r.airY <= r.groundY) {
        const hard = r.airVy < -14;
        r.airY = r.groundY; r.airVy = 0; r.airPitch *= .35; r.jumpCd = Math.max(r.jumpCd, .3);
        if (hard) { r.wob = Math.max(r.wob || 0, .55); r.v *= .92; if (r.isP) { sfx.thud(.5); shake = Math.max(shake, .18); } }
        else if (r.isP) { popText(r, ['NICE!', 'AIR!', 'WHOA!', 'JUMP!'][Math.floor(Math.random() * 4)]); sfx.beep(990, .08); }
      }
    } else {
      // Snap onto ramp/road — never clip through the wedge
      r.airY = r.groundY; r.airVy = 0;
      r.airPitch = lerp(r.airPitch, onRamp ? (.15 + (alongRamp / Math.max(onRamp.len, 1)) * .45) : clamp(gl.slope * .08, -.25, .35), Math.min(1, dt * 10));
      if (onRamp && r.jumpCd <= 0 && alongRamp > onRamp.len * .72 && r.v > 14) {
        r.airVy = 8.2 + r.v * .16; r.airY = onRamp.h + 0.25; r.v *= 1.08; r.jumpCd = .9; r.airPitch = .55;
        if (r.isP) { popText(r, 'BOOST!'); sfx.whoosh(); window.__jumps = (window.__jumps || 0) + 1; }
      } else if (!onRamp && r.jumpCd <= 0 && gl.slope < -1.5 && gl.y > .55 && r.v > 22) {
        r.airVy = 4.5 + r.v * .09; r.airY = gl.y + .08; r.jumpCd = .7; r.airPitch = .35;
        if (r.isP) { window.__jumps = (window.__jumps || 0) + 1; popText(r, 'BUMP!'); }
      }
    }
    const airborne = freefall && r.airY > r.groundY + 0.05;
    const p = F.p;
    if (!airborne && off && r.v > 6) { for (let n = 0; n < 2; n++) emit(dust, p.x + F.r.x * r.x - F.t.x, p.y + .3, p.z + F.r.z * r.x - F.t.z, (Math.random() - .5) * 3, 1 + Math.random() * 2, (Math.random() - .5) * 3); }
    else if (!airborne && r.v > 20 && Math.random() < (tr.def.theme === 'snow' || DESERT_THEMES.has(tr.def.theme) ? .7 : .25)) emit(dust, p.x + F.r.x * r.x - F.t.x * .9, p.y + .2, p.z + F.r.z * r.x - F.t.z * .9, (Math.random() - .5) * 1.5, .5 + Math.random(), (Math.random() - .5) * 1.5);
  }

  if (r.s >= tr.L) {
    r.s -= tr.L; r.lap++;
    if (r.lap >= tr.def.laps && !r.done) {
      r.done = true; r.ft = raceTime; r.place = ++finishSeq; r.v *= .4;
      if (r.isP) finishPlayer();
    } else if (r.isP && r.lap > 0 && !r.done) { banner(r.lap === tr.def.laps - 1 ? 'FINAL LAP!' : 'Lap ' + (r.lap + 1), 1400); sfx.beep(880, .15); }
  }
  poseRacer(r, dt, k);
}
function poseRacer(r, dt, k) {
  const b = r.b; const yaw = r.crashT > 0 ? 0 : Math.atan2(r.xd, Math.max(r.v, 4));
  placeObj(b.root, r.s, r.x, yaw);
  b.root.position.y += (r.airY || 0);
  b.root.rotation.x += (r.airPitch || 0);
  const lt = r.crashT > 0 ? r.cdir * -1.45 : -r.steer * .55 * Math.min(1, r.v / 18);
  r.leanA = lerp(r.leanA, lt, Math.min(1, dt * (r.crashT > 0 ? 6 : 8))); b.lean.rotation.z = r.leanA;
  if (r.wob > 0) { r.wob = Math.max(0, r.wob - dt); const w = r.wob * r.wob, ph = (1 - r.wob) * 26; b.lean.rotation.z += Math.sin(ph) * .32 * w; b.root.rotation.y += Math.sin(ph * .8 + 1) * .14 * w; } // cone wobble
  r.wspin += r.v * dt / b.wheelR; b.wf.rotation.x = -r.wspin; b.wr.rotation.x = -r.wspin;
  if (r.crashT > 0) { const t = 2.6 - r.crashT; const air = Math.min(t, 1.2) / 1.2; const up = t < 1.2 ? Math.sin(air * Math.PI) * 1.6 : 0; const getUp = clamp((t - 1.8) / .6, 0, 1);
    b.rider.position.set(r.cdir * air * 1.4, up, air * 1.6); b.rider.rotation.set(t < 1.2 ? t * 6 : 0, 0, t < 1.2 ? t * 2.5 * r.cdir : (1 - getUp) * r.cdir * 1.3); }
  else { b.rider.position.set(0, 0, 0); b.rider.rotation.set(0, 0, 0); }
  // Riding rest: thigh back to pegs, knee bent. Kick: chamber (bend) → snap side extend.
  const rest = { hx: 1.08, hy: 0, hz: 0, kx: -.98 };
  const chamber = { hx: 1.4, hy: -.18, hz: .22, kx: -1.7 }; // wind-up: knee folds hard
  const extend = { hx: -.35, hy: 1.85, hz: -1.15, kx: -.02 }; // snap: thigh UP+OUT, knee locked (reads on phone cam)
  let kickCh = 0, kickEx = 0, kickSide = r.kickSide || 1;
  if (r.kickT > 0) {
    const u = 1 - Math.max(0, r.kickT) / KICK_LEN;
    const w = kickWeights(u); kickCh = w.chamber; kickEx = w.extend;
  }
  if (b.torso) {
    const tuck0 = b.torso.userData.tuck0 != null ? b.torso.userData.tuck0 : b.torso.rotation.x;
    b.torso.userData.tuck0 = tuck0;
    b.torso.rotation.x = tuck0;
    b.torso.rotation.z = kickSide * (kickCh * .1 + kickEx * .28); // lean into kick
    b.torso.rotation.y = kickSide * kickEx * .12;
  }
  b.legs.forEach((h) => {
    const side = h.userData.side || 1;
    const kn = h.userData.knee;
    let hx = rest.hx, hy = rest.hy, hz = rest.hz, kx = rest.kx;
    if (r.kickT > 0 && r.kickSide === side) {
      hx = rest.hx + (chamber.hx - rest.hx) * kickCh + (extend.hx - rest.hx) * kickEx;
      hy = rest.hy + (chamber.hy - rest.hy) * kickCh + (extend.hy - rest.hy) * kickEx;
      hz = rest.hz + (chamber.hz - rest.hz) * kickCh + (extend.hz - rest.hz) * kickEx;
      kx = rest.kx + (chamber.kx - rest.kx) * kickCh + (extend.kx - rest.kx) * kickEx;
    }
    // hip: X = thigh fore/aft, Y = yaw out for side kick silhouette, Z = abduct
    h.rotation.set(hx, side * hy, -side * hz);
    const baseX = side * .18, baseY = h.position.y; // restore lateral flare each frame
    if (r.kickT > 0 && r.kickSide === side) h.position.x = baseX + side * (.05 + kickEx * .22);
    else h.position.x = baseX;
    if (kn) kn.rotation.set(kx, 0, 0);
  });
  b.root.visible = !(r.ghost > 0 && Math.floor(r.ghost * 10) % 2 === 0);
}
function updateTraffic(dt) {
  for (const c of traffic) { c.s = (c.s + c.v * dt) % track.L; placeObj(c.m, c.s, c.x, 0);
    for (const r of racers) { if (r.crashT > 0 || r.ghost > 0) continue; const ds = wrapDS(c.s - r.s); if (Math.abs(ds) < 3 && Math.abs(c.x - r.x) < 1.5) { if (r.v > c.v + 3) crash(r, r.x > c.x ? 1 : -1); else r.v = Math.min(r.v, c.v); } } }
  for (const o of obstacles) { if (o.hitT > 0) o.hitT -= dt; if (o.fly) { const f = o.fly; f.t += dt; o.x += f.vx * dt; o.s += f.vs * dt; placeObj(o.m, o.s, o.x, 0); o.m.position.y += Math.max(0, f.vy * f.t - 9 * f.t * f.t); o.m.rotation.z += f.spin * dt; o.m.rotation.x += f.spin * .7 * dt; if (f.t > 1.2) { o.fly = null; o.m.visible = false; } } }
  for (const o of obstacles) for (const r of racers) { if (r.crashT > 0 || r.ghost > 0 || !o.m.visible || (r.airY || 0) > 1.15) continue; // jump over
    if (o.cone) { if (o.hitT > 0) continue; const ds = wrapDS(o.s - r.s); if (Math.abs(ds) < 1.3 && Math.abs(o.x - r.x) < 1.2) { o.hitT = 2; r.v *= .65; r.wob = 1; const side = o.x >= r.x ? 1 : -1; o.fly = { t: 0, vx: side * (5 + Math.random() * 3), vs: Math.max(4, r.v * .6), vy: 5, spin: side * 9 }; if (r.isP) { shake = Math.max(shake, .25); sfx.thud(.7); popText(r, 'WOBBLE!'); try { navigator.vibrate && navigator.vibrate(40); } catch (e) { } window.__coneHits = (window.__coneHits || 0) + 1; } } continue; } const ds = wrapDS(o.s - r.s); if (Math.abs(ds) < 1.3 && Math.abs(o.x - r.x) < 1.2) { if (r.v > 12) crash(r, r.x > o.x ? 1 : -1); else r.v = 0; } }
  updateCrossTraffic(dt);
  for (let a = 0; a < racers.length; a++) for (let c = a + 1; c < racers.length; c++) { const A = racers[a], B = racers[c]; if (A.crashT > 0 || B.crashT > 0) continue; if (Math.abs(wrapDS(A.s - B.s)) < 1.9 && Math.abs(A.x - B.x) < .9) { const push = (.9 - Math.abs(A.x - B.x)) * .5 * (A.x >= B.x ? 1 : -1); A.x += push; B.x -= push; } }
}
function updateCrossTraffic(dt) {
  const p = player();
  for (const c of crossTraffic) {
    if (c.hitT > 0) c.hitT -= dt;
    c.phase += dt;
    const ds = wrapDS(c.s - p.s);
    // wait → approach (visible far ahead, driving in from the side road) → cross → reset
    if (c.mode === 'wait') {
      c.x = c.side * (RW + 34); c.m.visible = false;
      if (ds > 110 && ds < 220 && c.phase > c.period) { c.mode = 'approach'; c.phase = 0; c.m.visible = true; c.dir = -c.side; }
    } else if (c.mode === 'approach') {
      // crawl toward the shoulder while still well ahead of the player
      const edge = c.side * (RW + 9);
      c.x += (edge - c.x) * Math.min(1, dt * .55);
      if (Math.abs(c.x) > Math.abs(edge)) c.x += c.dir * c.approachSpd * dt * .25;
      c.m.visible = ds > -30 && ds < 240;
      placeObj(c.m, c.s, c.x, Math.PI / 2);
      // start crossing once near the road and player is in the approach window
      if (Math.abs(c.x) <= RW + 10.5 && ds > 35 && ds < 130) { c.mode = 'cross'; c.phase = 0; }
      if (ds < 20 && ds > -10) { c.mode = 'cross'; c.phase = 0; } // late scramble if player arrives early
      if (ds < -50 || ds > 250) { c.mode = 'wait'; c.phase = 0; c.period = 3 + Math.random() * 4; }
    } else { // cross
      c.x += c.dir * c.spd * dt;
      placeObj(c.m, c.s, c.x, Math.PI / 2);
      c.m.visible = true;
      for (const r of racers) {
        if (r.crashT > 0 || r.ghost > 0 || c.hitT > 0 || (r.airY || 0) > 1.2) continue;
        const d = wrapDS(c.s - r.s);
        if (Math.abs(d) < 2.4 && Math.abs(c.x - r.x) < 2.0) {
          c.hitT = 1.4; r.v *= .65; r.wob = 1;
          if (r.isP) { shake = Math.max(shake, .3); sfx.thud(.85); popText(r, 'WOBBLE!'); try { navigator.vibrate && navigator.vibrate(45); } catch (e) { } window.__crossHits = (window.__crossHits || 0) + 1; }
        }
      }
      if (Math.abs(c.x) > RW + 16) {
        c.mode = 'wait'; c.side = -c.side; c.x = c.side * (RW + 34); c.period = 4 + Math.random() * 4; c.phase = 0; c.m.visible = false;
      }
    }
    if (c.mode === 'wait') placeObj(c.m, c.s, c.x, Math.PI / 2);
  }
}

/* ---------------- input ---------------- */
const keys = {}; let kickQ = 0; const touch = { l: 0, r: 0, gas: 0, brk: 0 };
addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'KeyZ') kickQ = -1; if (e.code === 'KeyX') kickQ = 1; if ((e.code === 'KeyP' || e.code === 'Escape') && state === 'race') { paused ? resume() : pause(); } if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); });
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
function bindHold(id, k) { const el = $(id); const on = e => { e.preventDefault(); touch[k] = 1; el.classList.add('down'); ensureAudio(); try { el.setPointerCapture(e.pointerId); } catch (x) { } }, off = () => { touch[k] = 0; el.classList.remove('down'); };
  el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off); el.addEventListener('contextmenu', e => e.preventDefault()); }
bindHold('cLeft', 'l'); bindHold('cRight', 'r'); bindHold('cGas', 'gas'); bindHold('cBrake', 'brk');
for (const [id, s] of [['cKickL', -1], ['cKickR', 1]]) { const el = $(id); el.addEventListener('pointerdown', e => { e.preventDefault(); kickQ = s; el.classList.add('down'); setTimeout(() => el.classList.remove('down'), 160); }); }
const tilt = { raw: null, val: 0, has: false, g: null, g0: null, src: '', lockA: null, deg: 0, landT: 0 };
function orientAngle() { if (screen.orientation && typeof screen.orientation.angle === 'number') return screen.orientation.angle; return typeof window.orientation === 'number' ? window.orientation : 0; }
const wrap180 = d => { while (d > 180) d -= 360; while (d < -180) d += 360; return d; };
const gAng = g => Math.atan2(g.y, g.x) * 180 / Math.PI;
function onOrient(e) { if (e.beta == null && e.gamma == null) return; const a = tilt.lockA != null ? tilt.lockA : orientAngle(); let v; if (a === 90) v = e.beta; else if (a === -90 || a === 270) v = -e.beta; else if (a === 180) v = -e.gamma; else v = e.gamma; tilt.raw = v; if (!tilt.has) { tilt.has = true; updateCtlMode(); } if (tilt.src !== 'motion') $('tiltRead').textContent = 'tilt: ' + (v - S.set.cal).toFixed(0) + '°'; }
function onMotion(e) { const a = e.accelerationIncludingGravity; if (!a || a.x == null || a.y == null) return; if (Math.hypot(a.x, a.y) < 2.5) return; // too flat to read
  if (!tilt.g) tilt.g = { x: a.x, y: a.y }; else { tilt.g.x += (a.x - tilt.g.x) * .5; tilt.g.y += (a.y - tilt.g.y) * .5; }
  if (tilt.src !== 'motion') { tilt.src = 'motion'; } if (!tilt.has) { tilt.has = true; updateCtlMode(); }
  if (tilt.g0 == null) tilt.g0 = gAng(tilt.g);
  // Portrait Orientation Lock detection: page portrait but phone held sideways
  const pageP = IS_TOUCH && innerHeight > innerWidth, sideways = Math.abs(tilt.g.x) > Math.abs(tilt.g.y) * 1.4;
  if (pageP && sideways && !ROT && !softPaused) { if (!tilt.landT) tilt.landT = performance.now(); else if (performance.now() - tilt.landT > 700) { setRot(tilt.g.x < 0 ? 90 : -90); tilt.g0 = gAng(tilt.g); } } else tilt.landT = 0;
  $('tiltRead').textContent = 'tilt: ' + wrap180(gAng(tilt.g) - tilt.g0).toFixed(0) + '°'; }
addEventListener('deviceorientation', onOrient); addEventListener('devicemotion', onMotion);
async function requestTilt() { try { if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') { const r = await DeviceOrientationEvent.requestPermission(); if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) { try { await DeviceMotionEvent.requestPermission(); } catch (x) { } } return r === 'granted'; } } catch (e) { return false; } return true; }
function recenter() { if (tilt.g) { tilt.g0 = gAng(tilt.g); banner('Tilt centered ✓', 900); } else if (tilt.raw != null) { S.set.cal = tilt.raw; save(); banner('Tilt centered ✓', 900); } else banner('No tilt sensor found on this device', 1400); }
function tiltDeg() { let d = tilt.src === 'motion' && tilt.g ? wrap180(gAng(tilt.g) - tilt.g0) : wrap180(tilt.raw - S.set.cal); return S.set.inv ? -d : d; }
function readInput(dt) {
  let steer = 0; const useTilt = S.set.steer === 'tilt' && tilt.has;
  if (useTilt) { const full = clamp(30 - S.set.sens * 2, 10, 28), DZ = 3; let d = tiltDeg(); tilt.deg = d; d = Math.abs(d) < DZ ? 0 : d - Math.sign(d) * DZ;
    let n = clamp(d / (full - DZ), -1, 1); n = .45 * n + .55 * n * Math.abs(n); // gentle centre, full lock by ~full°
    tilt.val = lerp(tilt.val, n, Math.min(1, dt * 7)); steer = tilt.val; }
  const kb = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0) + touch.r - touch.l; if (kb) steer = clamp(kb, -1, 1);
  const brk = !!(keys.ArrowDown || keys.KeyS || keys.Space || touch.brk); const thr = !!(S.set.auto || keys.ArrowUp || keys.KeyW || touch.gas) && !brk;
  const kick = kickQ; kickQ = 0; return { steer, thr, brk, kick };
}

/* ---------------- audio ---------------- */
let AC = null; const sfx = { engine() { }, beep() { }, kick() { }, crash() { }, thud() { }, whoosh() { } };
function ensureAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  const master = AC.createGain(); master.gain.value = S.set.sound ? .7 : 0; master.connect(AC.destination); sfx.master = master;
  const nb = AC.createBuffer(1, AC.sampleRate, AC.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const eg = AC.createGain(); eg.gain.value = 0; const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 3; eg.connect(master); lp.connect(eg);
  const o1 = AC.createOscillator(); o1.type = 'sawtooth'; const o2 = AC.createOscillator(); o2.type = 'square'; const g2 = AC.createGain(); g2.gain.value = .35; o1.connect(lp); o2.connect(g2); g2.connect(lp); o1.start(); o2.start();
  const lfo = AC.createOscillator(); lfo.frequency.value = 28; const lg = AC.createGain(); lg.gain.value = 6; lfo.connect(lg); lg.connect(o1.frequency); lfo.start();
  sfx.engine = (sp, thr, on) => { const t = AC.currentTime, gp = sp * 5.2, gear = Math.floor(gp), fr = gp - gear; const f = 48 + gear * 14 + fr * 95 + (thr ? 6 : 0); o1.frequency.setTargetAtTime(f, t, .05); o2.frequency.setTargetAtTime(f * .501, t, .05); lfo.frequency.setTargetAtTime(f * .5, t, .05); lp.frequency.setTargetAtTime(500 + sp * 1600 + (thr ? 400 : 0), t, .05); eg.gain.setTargetAtTime(on ? (thr ? .16 : .1) : 0, t, .08); };
  const noise = (dur, f, type, vol) => { const s = AC.createBufferSource(); s.buffer = nb; const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.value = f; const g = AC.createGain(); const t = AC.currentTime; g.gain.setValueAtTime(Math.max(vol, .002), t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(fl); fl.connect(g); g.connect(master); s.start(t); s.stop(t + dur); };
  const tone = (f, dur, type = 'sine', vol = .3, f2) => { const o = AC.createOscillator(); o.type = type; const g = AC.createGain(); const t = AC.currentTime; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur); };
  sfx.beep = (f, du) => tone(f, du, 'square', .15);
  sfx.kick = () => { noise(.12, 2500, 'bandpass', .6); tone(160, .2, 'sine', .7, 50); tone(600, .15, 'triangle', .2, 1200); };
  sfx.whoosh = () => noise(.18, 1200, 'highpass', .15);
  sfx.crash = () => { noise(.7, 700, 'lowpass', .7); tone(120, .4, 'sine', .5, 40); setTimeout(() => tone(500, .25, 'triangle', .15, 900), 300); };
  sfx.thud = v => noise(.3, 600, 'lowpass', .35 * v);
  const mg = AC.createGain(); mg.gain.value = .12; mg.connect(master); let step = 0, next = AC.currentTime;
  const roots = [0, 0, -4, -2], scale = [0, 3, 5, 7, 10, 12];
  setInterval(() => { if (!S.set.music || state !== 'race' || paused || AC.state !== 'running') { next = AC.currentTime; return; } if (next < AC.currentTime) next = AC.currentTime; while (next < AC.currentTime + .25) { const bar = Math.floor(step / 16) % 4, rt = 45 + roots[bar], st = step % 16;
      const play = (midi, dur, type, v) => { const o = AC.createOscillator(); o.type = type; o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12); const g = AC.createGain(); g.gain.setValueAtTime(v, next); g.gain.exponentialRampToValueAtTime(.001, next + dur); o.connect(g); g.connect(mg); o.start(next); o.stop(next + dur); };
      if (st % 2 === 0) play(rt - 12 + (st % 8 === 6 ? 12 : 0), .2, 'triangle', .9);
      if (st % 4 === 0) { const s = AC.createBufferSource(); s.buffer = nb; const g = AC.createGain(); g.gain.setValueAtTime(st % 8 === 4 ? .5 : .2, next); g.gain.exponentialRampToValueAtTime(.001, next + .08); s.connect(g); g.connect(mg); s.start(next); s.stop(next + .1); }
      play(rt + 12 + scale[(step * 5 + bar) % 6], .12, 'square', .25);
      next += .125; step++; } }, 80);
}
function applySound() { if (sfx.master) sfx.master.gain.value = S.set.sound ? .7 : 0; $('bMute').textContent = S.set.sound ? '🔊' : '🔇'; }

/* ---------------- HUD ---------------- */
let bannerT = 0; function banner(t, ms) { const b = $('banner'); b.textContent = t; b.classList.toggle('on', !!t); clearTimeout(bannerT); if (ms) bannerT = setTimeout(() => b.classList.remove('on'), ms); }
const _pv = new THREE.Vector3();
function popText(r, t) { _pv.copy(r.b.root.position); _pv.y += 2; _pv.project(camera); if (_pv.z > 1) return; const d = document.createElement('div'); d.className = 'pop'; d.textContent = t; d.style.left = ((_pv.x + 1) / 2 * VW()) + 'px'; d.style.top = ((1 - _pv.y) / 2 * VH()) + 'px'; $('pops').appendChild(d); setTimeout(() => d.remove(), 950); }
const sp = $('speedo').getContext('2d'), mini = $('mini').getContext('2d'); let miniPath = null;
function fmt(t) { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); }
function standings() { return racers.slice().sort((a, b) => {
  // Locked finish place wins — never reshuffle after someone crosses the line
  if (a.place && b.place) return a.place - b.place;
  if (a.place) return -1; if (b.place) return 1;
  if (a.done && b.done) return a.ft - b.ft;
  if (a.done) return -1; if (b.done) return 1;
  return progress(b) - progress(a);
}); }
function drawHUD() {
  const p = player(), tr = track; const mph = p.v * 2.237, mx = maxV(p) * 2.237;
  sp.clearRect(0, 0, 220, 140); const cx = 110, cy = 118, R = 92, a0 = Math.PI * .9, a1 = Math.PI * 2.1;
  sp.lineWidth = 14; sp.lineCap = 'round'; sp.strokeStyle = 'rgba(0,0,0,.45)'; sp.beginPath(); sp.arc(cx, cy, R, a0, a1); sp.stroke();
  const f = clamp(mph / Math.max(mx, 1), 0, 1); const g = sp.createLinearGradient(20, 0, 200, 0); g.addColorStop(0, '#3fd0ff'); g.addColorStop(.6, '#ffd25e'); g.addColorStop(1, '#ff3b1f'); sp.strokeStyle = g; sp.beginPath(); sp.arc(cx, cy, R, a0, a0 + (a1 - a0) * Math.max(f, .001)); sp.stroke();
  sp.fillStyle = '#fff'; sp.textAlign = 'center'; sp.font = '900 46px system-ui,sans-serif'; sp.fillText(Math.round(mph), cx, cy - 18); sp.font = '700 13px system-ui,sans-serif'; sp.fillStyle = 'rgba(255,255,255,.7)'; sp.fillText('MPH', cx, cy);
  if (!miniPath) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of tr.P) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); } const sc = 140 / Math.max(x1 - x0, z1 - z0); miniPath = { sc, ox: 90 - (x0 + x1) / 2 * sc, oz: 90 - (z0 + z1) / 2 * sc }; }
  const mp = miniPath; mini.clearRect(0, 0, 180, 180); mini.fillStyle = 'rgba(0,0,0,.35)'; mini.beginPath(); mini.arc(90, 90, 88, 0, 7); mini.fill();
  mini.strokeStyle = 'rgba(255,255,255,.85)'; mini.lineWidth = 5; mini.lineJoin = 'round'; mini.beginPath(); for (let i = 0; i < tr.N; i += 4) { const q = tr.P[i]; const X = q.x * mp.sc + mp.ox, Y = q.z * mp.sc + mp.oz; i ? mini.lineTo(X, Y) : mini.moveTo(X, Y); } mini.closePath(); mini.stroke();
  for (const r of racers) { if (r.isP) continue; frameAt(r.s, F2); mini.fillStyle = r.paint; mini.beginPath(); mini.arc(F2.p.x * mp.sc + mp.ox, F2.p.z * mp.sc + mp.oz, 4.5, 0, 7); mini.fill(); }
  frameAt(p.s, F2); mini.fillStyle = '#ffd25e'; mini.strokeStyle = '#000'; mini.lineWidth = 2; mini.beginPath(); mini.arc(F2.p.x * mp.sc + mp.ox, F2.p.z * mp.sc + mp.oz, 7, 0, 7); mini.fill(); mini.stroke();
  const pos = standings().indexOf(p) + 1; $('hPos').lastChild.textContent = pos + '/' + racers.length; $('hLap').lastChild.textContent = clamp(p.lap + 1, 1, tr.def.laps) + '/' + tr.def.laps; $('hTime').lastChild.textContent = fmt(raceTime);
}
function drawFX() {
  const w = fxc.width, h = fxc.height; fx.clearRect(0, 0, w, h); if (state !== 'race') return; const p = player(); const f = clamp((p.v - 30) / 40, 0, 1);
  if (f > 0 && !paused) { fx.strokeStyle = `rgba(255,255,255,${.35 * f})`; fx.lineWidth = 2; fx.beginPath(); for (let n = 0; n < 26 * f + 4; n++) { const a = Math.random() * Math.PI * 2, r0 = (.35 + Math.random() * .3) * Math.max(w, h) * .5, r1 = r0 + 40 + Math.random() * 120 * f; fx.moveTo(w / 2 + Math.cos(a) * r0, h * .45 + Math.sin(a) * r0 * .7); fx.lineTo(w / 2 + Math.cos(a) * r1, h * .45 + Math.sin(a) * r1 * .7); } fx.stroke(); }
  const vg = fx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .45, w / 2, h / 2, Math.max(w, h) * .75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${.25 + .2 * f})`); fx.fillStyle = vg; fx.fillRect(0, 0, w, h);
  if (isBloomOn() && track) drawBloomFX(fx, w, h, camera, track.def, isRainOn(track.def));
}

/* ---------------- game loop ---------------- */
let state = 'menu', paused = false, raceTime = 0, countT = 0, curTrack = 0, endT = 0, finishSeq = 0, nitroGo = false;
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(); let camInit = false;
let fpsAcc = 0, fpsN = 0, fpsChecked = false;
const SHARED_TEXS = new Set([windowTex, dotTex, ...Object.values(sharedMaps).filter(v => v && v.isTexture)]);
function disposeScene(sc) {
  const sharedGeos = new Set([...Object.values(geo), getPalmCrownGeo(), getBushGeo()]);
  sc.traverse(o => {
    if (o.geometry && !sharedGeos.has(o.geometry) && !o.geometry.userData?.shared) o.geometry.dispose();
    if (o.material) {
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(m => {
        for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap']) {
          if (m[k] && !SHARED_TEXS.has(m[k]) && !m[k].userData?.shared) m[k].dispose();
        }
        if (!Object.values(mats).includes(m)) m.dispose();
      });
    }
  });
}
function startRace(ti) {
  tilt.lockA = orientAngle(); softPaused = false; $('tiltHint').classList.remove('on');
  curTrack = ti; if (scene) disposeScene(scene); miniPath = null; setupRace(ti); state = 'race'; paused = false; raceTime = 0; countT = 3.99; camInit = false; endT = 0; finishSeq = 0; fpsAcc = 0; fpsN = 0; fpsChecked = false; nitroGo = false;
  showScreen(null); $('hud').classList.remove('hidden'); updateCtlMode(); $('count').textContent = ''; banner('', 0);
  for (const r of racers) poseRacer(r, 1, 0);
  ensureAudio(); sfx.beep(440, .2);
}
function updateCtlMode() { const hud = $('hud'); hud.classList.toggle('tiltmode', S.set.steer === 'tilt' && tilt.has); hud.classList.toggle('autothr', !!S.set.auto); hud.classList.toggle('nopointer', !IS_TOUCH && !window.__forceTouch); }
function tickRace(dt) {
  if (countT > 0) { const prev = Math.ceil(countT); countT -= dt; const c = Math.ceil(countT); $('count').textContent = countT > 0 ? c : 'GO!'; if (c !== prev) sfx.beep(c > 0 ? 440 : 880, c > 0 ? .2 : .4); if (countT <= 0) setTimeout(() => { if (countT <= 0) $('count').textContent = ''; }, 700); }
  if (countT > .3 && tilt.g) tilt.g0 = gAng(tilt.g); // hold-angle at GO is centre
  const racing = countT <= 0; if (racing) raceTime += dt; // keep clock running so late finishers get later ft
  if (racing && !nitroGo) {
    nitroGo = true;
    const you = player();
    if (you && S.nitroArm && S.nitros > 0) { S.nitros--; S.nitroArm = false; you.nitroT = 2.1; save(); banner('NITRO!', 1100); sfx.whoosh(); }
  }
  const inp = readInput(dt);
  for (const r of racers) { if (!racing) continue; if (r.isP) updateRacer(r, dt, r.done ? { steer: 0, thr: false, brk: true, kick: 0 } : inp); else updateRacer(r, dt, null); }
  if (racing) updateTraffic(dt); else { traffic.forEach(c => placeObj(c.m, c.s, c.x, 0)); crossTraffic.forEach(c => placeObj(c.m, c.s, c.x, Math.PI / 2)); ramps.forEach(rp => placeObj(rp.m, rp.s, rp.x, 0)); }
  stepParticles(dust, dt);
  if (mist) stepMist(mist, dt);
  const p = player(); frameAt(p.s, F);
  const v = p.v;
  // Phone = short side ≤500 (covers iPhone 17 Pro ~874×402). iPad landscape short side is ~744–820 → mid zoom.
  const shortSide = Math.min(VW(), VH());
  const phoneCam = shortSide <= 500;
  if (window.__trCamDbg !== shortSide + (phoneCam ? 'p' : 'm')) {
    window.__trCamDbg = shortSide + (phoneCam ? 'p' : 'm');
    console.log('[TiltRider cam]', VW() + 'x' + VH(), 'short=' + shortSide, phoneCam ? 'PHONE close' : 'mid');
  }
  const air = p.airY || 0;
  const back = phoneCam ? (3.45 + v * .014) : (6.4 + v * .03);
  const hgt = (phoneCam ? (1.85 + v * .0035) : (3.1 + v * .008)) + air * .85;
  const want = F.p.clone().addScaledVector(F.t, -back).addScaledVector(F.r, p.x * (phoneCam ? .65 : .85)); want.y = Math.max(want.y, F.p.y) + hgt;
  frameAt(p.s + (phoneCam ? 12 + v * .07 : 20 + v * .09), F2);
  const look = F2.p.clone().addScaledVector(F2.r, p.x * (phoneCam ? .5 : .7)); look.y += (phoneCam ? 1.3 : 1.1) + air * .9;
  if (!camInit) { camPos.copy(want); camLook.copy(look); camInit = true; }
  camPos.lerp(want, Math.min(1, dt * (phoneCam ? 9 : 6.5))); camLook.lerp(look, Math.min(1, dt * (phoneCam ? 8 : 6)));
  camera.position.copy(camPos); if (shake > 0) { shake -= dt; camera.position.x += (Math.random() - .5) * shake * .6; camera.position.y += (Math.random() - .5) * shake * .6; }
  camera.position.y += Math.sin(raceTime * 40) * .012 * clamp(v / 60, 0, 1);
  camera.lookAt(camLook); camera.rotateZ(p.leanA * .22);
  const fov = phoneCam ? (46 + clamp(v / 70, 0, 1) * 6) : ((camera.aspect > 1.3 ? 63 : 66) + clamp(v / 70, 0, 1) * 11);
  if (Math.abs(camera.fov - fov) > .1) { camera.fov = lerp(camera.fov, fov, Math.min(1, dt * 3)); camera.updateProjectionMatrix(); }
  scene.userData.sky.position.copy(camera.position);
  if (skyMat) skyMat.uniforms.time.value = raceTime;
  if (waterBase) { sharedMaps.waterNormal.offset.x += dt * 0.015; sharedMaps.waterNormal.offset.y += dt * 0.01; }
  for (const r of racers) {
    if (r.b && r.b.blob) {
      const a = r.airY || 0;
      r.b.blob.position.y = -a + 0.04;
      const sc = Math.max(0.32, 1 - a * 0.11);
      r.b.blob.scale.set(sc, sc, 1);
    }
  }
  sun.target.position.copy(p.b.root.position); sun.position.copy(p.b.root.position).addScaledVector(new THREE.Vector3(...track.def.sun).normalize(), 110);
  const hl = scene.userData.head; if (hl) { hl.position.copy(p.b.root.position).addScaledVector(F.t, -.5); hl.position.y += 1.3; hl.target.position.copy(p.b.root.position).addScaledVector(F.t, 30); }
  if (snow) { const a = snow.p, c = camera.position; for (let i = 0; i < snow.n; i++) { const j = i * 3; a[j + 1] -= dt * 6; a[j] -= F.t.x * v * dt * .5; a[j + 2] -= F.t.z * v * dt * .5; const dx = a[j] - c.x, dy = a[j + 1] - c.y, dz = a[j + 2] - c.z; if (dy < -20) a[j + 1] += 50; if (dy > 30) a[j + 1] -= 50; if (dx > 60) a[j] -= 120; if (dx < -60) a[j] += 120; if (dz > 60) a[j] -= 120; if (dz < -60) a[j] += 120; } snow.pts.geometry.attributes.position.needsUpdate = true; }
  if (rain) stepRain(rain, dt, camera.position, F.t, v);
  sfx.engine(clamp(v / maxV(p), 0, 1.1), inp.thr, true);
  drawHUD();
  fpsAcc += dt; fpsN++;
  if (fpsAcc >= 1.0) { window.__trFps = +(fpsN / fpsAcc).toFixed(1); }
  if (racing && !fpsChecked && S.set.qual === 'auto' && fpsAcc > 3) {
    const fps = fpsN / fpsAcc; fpsChecked = true;
    if (fps < 28 && qName !== 'low') {
      autoQStep = qName === 'high' ? 'med' : 'low';
      pickQuality(); resize();
    } else if (fps < 42 && dynPR > 1) {
      dynPR = Math.max(1, dynPR - .5); renderer.setPixelRatio(dynPR); resize();
    }
  }
  if (p.done) { endT += dt; if (endT > 2.2 && state === 'race') showResults(); }
}
const ordinal = n => n + ({ 1: 'st', 2: 'nd', 3: 'rd' }[n] || 'th');
function finishPlayer() { const p = player(); const pos = p.place || (standings().indexOf(p) + 1); banner(pos === 1 ? '🏆 YOU WIN!' : 'Finished ' + ordinal(pos) + '!', 2200); sfx.beep(pos <= 3 ? 1320 : 660, .5); }
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (state === 'race' || state === 'race-end') { if (state === 'race' && !paused) tickRace(dt); renderer.render(scene, camera); drawFX(); }
  else { if (gBike) gBike.root.rotation.y += dt * (state === 'garage' ? .5 : .3); renderer.render(gscene, gcam); fx.clearRect(0, 0, fxc.width, fxc.height); if (AC) sfx.engine(0, false, false); }
}

/* ---------------- garage scene ---------------- */
const gscene = new THREE.Scene(); const gcam = new THREE.PerspectiveCamera(40, 1, .1, 100);
gscene.background = new THREE.Color(0x14183a); gscene.fog = new THREE.Fog(0x14183a, 8, 22);
gscene.add(new THREE.HemisphereLight(0xc8d8ff, 0x302040, 1.4)); const gl1 = new THREE.DirectionalLight(0xffe8d0, 3); gl1.position.set(3, 6, 4); gl1.castShadow = true; gl1.shadow.mapSize.set(1024, 1024); gscene.add(gl1);
const rim = new THREE.DirectionalLight(0x6aa0ff, 2); rim.position.set(-4, 3, -4); gscene.add(rim);
let garageEnvRT = buildGarageEnv(renderer, 0xff8a3c);
gscene.environment = garageEnvRT.texture;
const floorMat = MStd(0x2a2f5a, { rough: 0.26, metal: 0.38, env: 1.2 });
const floor = new THREE.Mesh(new THREE.CircleGeometry(3.2, 48), floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; gscene.add(floor);
const ringMat = new THREE.MeshBasicMaterial({ color: 0xff8a3c });
const ring = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.35, 64), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = .01; gscene.add(ring);
function applyPit() {
  const p = PITS.find(x => x.id === S.pit) || PITS[0];
  floorMat.color.set(p.floor); ringMat.color.set(p.ring); gscene.background.set(p.bg); gscene.fog.color.set(p.bg);
  if (garageEnvRT) garageEnvRT.dispose();
  garageEnvRT = buildGarageEnv(renderer, p.ring);
  gscene.environment = garageEnvRT.texture;
}
let gBike = null;
function refreshGarageBike() { const ry = gBike ? gBike.root.rotation.y : .8; if (gBike) { gscene.remove(gBike.root); disposeScene(gBike.root); } gBike = makeBike({ model: S.bike, paint: S.paint, decal: S.decal, helmet: S.helmet, jacket: S.jacket }); gBike.root.rotation.y = ry; gscene.add(gBike.root); applyPit(); }
function placeGarageCam() { const garage = state === 'garage'; const w = VW(), h = VH(); gcam.position.set(0, 2.1, garage ? 6.4 : 7.2); gcam.lookAt(0, garage ? .75 : 1.5, 0); if (garage && w > h) gcam.setViewOffset(w, h, w * .22, 0, w, h); else gcam.clearViewOffset(); gcam.updateProjectionMatrix(); }

/* ---------------- menus ---------------- */
function showScreen(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('show', s.id === id)); document.querySelectorAll('.cashv').forEach(e => e.textContent = S.cash.toLocaleString()); }
function goMenu(id) { state = id === 'sGarage' ? 'garage' : 'menu'; paused = false; $('hud').classList.add('hidden'); showScreen(id); placeGarageCam(); if (id === 'sGarage') renderGarage(); if (id === 'sTracks') renderTracks(); if (id === 'sSettings') renderSettings(); }
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => goMenu(b.dataset.go)));
$('bStart').addEventListener('click', async () => {
  ensureAudio(); const ok = await requestTilt(); if (!ok && S.set.steer === 'tilt') { S.set.steer = 'touch'; save(); }
  setTimeout(() => { if (tilt.raw != null && !S.set.calDone) { S.set.cal = tilt.raw; S.set.calDone = true; save(); } }, 700);
  goMenu('sTitle');
  try { if (IS_TOUCH && document.documentElement.requestFullscreen && screen.orientation && screen.orientation.lock) document.documentElement.requestFullscreen().then(() => screen.orientation.lock('landscape')).catch(() => { }); } catch (e) { }
});
$('bRace').onclick = () => goMenu('sTracks'); $('bGarage').onclick = () => goMenu('sGarage'); $('bSettings').onclick = () => goMenu('sSettings');
$('rotGo').onclick = () => { rotDismissed = true; resize(); };
// Gentle curve: same as before up to track 8, then +600 per track, so all stay well under the 24,000 Nova bike
const trackCost = i => i <= 8 ? 1200 * i : Math.min(20000, 9600 + 500 * (i - 8));
function renderTracks() {
  const el = $('trackList'); el.innerHTML = '';
  TRACKS.forEach((t, i) => { const un = S.unlocked.includes(t.id); const cost = trackCost(i); const c = document.createElement('button'); c.className = 'card';
    c.innerHTML = `<div class="art" style="background:${t.art}"></div><div class="inf"><h3>${t.name}</h3><p>${t.desc}</p><div class="meta"><span>${'★'.repeat(t.diff + 1)}${'☆'.repeat(4 - t.diff)}</span><span>${S.best[t.id] ? '⏱ ' + fmt(S.best[t.id]) : t.laps + ' laps'}</span></div></div>` + (un ? '' : `<div class="lock"><b>🔒</b>Finish top 3 on ${TRACKS[i - 1].name}<br>or unlock for 💰${cost.toLocaleString()}</div>`);
    c.onclick = () => { if (un) startRace(i); else if (S.cash >= cost) { S.cash -= cost; S.unlocked.push(t.id); save(); renderTracks(); showScreen('sTracks'); } else banner('Need 💰' + cost.toLocaleString(), 1300); };
    el.appendChild(c); });
}
let gtab = 'bike';
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { gtab = b.dataset.tab; document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b)); renderGarage(); });
function needCash(price, name) { banner('Need 💰' + price.toLocaleString() + (name ? ' for ' + name : '') + '. Win races to earn more!', 1700); }
function spend(price, name) { if (price <= 0) return true; if (S.cash < price) { needCash(price, name); return false; } S.cash -= price; return true; }
function tagFor(list, id, equipped, price) { if (equipped) return '✓ Equipped'; if (list.includes(id)) return 'Owned'; return '💰' + price.toLocaleString(); }
function renderGarage() {
  refreshGarageBike(); const el = $('gTab'); el.innerHTML = ''; const st = bikeStats(S.bike);
  const bk = BIKES.find(b => b.id === S.bike) || BIKES[0];
  $('gStats').innerHTML = `<b>${bk.name}</b>` + [['Speed', st.spd], ['Accel', st.acc], ['Handling', st.hnd]].map(([n, v]) => `<div class="stat"><span>${n}</span><div class="bar"><i style="width:${Math.round(v / STAT_CAP * 100)}%"></i></div></div>`).join('');
  document.querySelectorAll('.cashv').forEach(e => e.textContent = S.cash.toLocaleString());
  const addOpt = (label, sub, priceText, on, click, chip) => {
    const o = document.createElement('button'); o.className = 'opt' + (on ? ' on' : '');
    o.innerHTML = `${chip ? `<i class="chip" style="background:${chip}"></i>` : ''}<div class="grow"><div class="nm">${label}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</div><div class="pr">${priceText}</div>`;
    o.onclick = click; el.appendChild(o); return o;
  };
  const buyEquip = (list, item, equip) => {
    if (!list.includes(item.id)) { if (!spend(item.price, item.name)) return; list.push(item.id); sfx.beep(990, .2); }
    equip(); save(); renderGarage();
  };
  const lbl = (t) => { const d = document.createElement('div'); d.className = 'lbl'; d.textContent = t; el.appendChild(d); };
  if (gtab === 'bike') {
    BIKES.forEach(b => { const own = S.owned.includes(b.id); const on = S.bike === b.id; addOpt(`${b.name} <small>· ${b.type}</small>`, b.desc, own ? (on ? '✓ Riding' : 'Owned') : '💰' + b.price.toLocaleString(), on, () => {
      if (own) S.bike = b.id; else if (spend(b.price, b.name)) { S.owned.push(b.id); S.bike = b.id; sfx.beep(990, .2); } else return;
      save(); renderGarage();
    }); });
    const ownedTop = Math.max(0, ...BIKES.filter(b => S.owned.includes(b.id)).map(b => b.price));
    const stepUp = BIKES.filter(b => !S.owned.includes(b.id) && b.price > ownedTop).sort((a, b) => a.price - b.price)[0];
    const cheapest = BIKES.filter(b => !S.owned.includes(b.id)).sort((a, b) => a.price - b.price)[0];
    const next = stepUp || cheapest;
    const p = document.createElement('p'); p.className = 'hint'; p.textContent = next ? `Next save-up: ${next.name} costs 💰${next.price.toLocaleString()}.` : 'Every bike is in your garage. Champion saver!'; el.appendChild(p);
  }
  if (gtab === 'paint') {
    lbl('Paint packs');
    PAINT_PACKS.forEach(pk => {
      const missing = pk.paints.filter(id => !S.ownedPaints.includes(id));
      const owned = !missing.length;
      const price = owned ? 0 : (missing.length === pk.paints.length ? pk.price : Math.max(200, Math.round(pk.price * missing.length / pk.paints.length)));
      addOpt(pk.name, pk.desc, owned ? 'Owned' : '💰' + price.toLocaleString(), false, () => {
        if (owned) { banner('You already own those colors!', 1200); return; }
        if (!spend(price, pk.name)) return;
        missing.forEach(id => S.ownedPaints.push(id)); sfx.beep(990, .2); save(); renderGarage();
      });
    });
    lbl('Colors');
    PAINTS.forEach(p => addOpt(p.name, p.pack ? 'Special color' : '', tagFor(S.ownedPaints, p.id, S.paint === p.id, p.price), S.paint === p.id, () => buyEquip(S.ownedPaints, p, () => { S.paint = p.id; }), p.id));
  }
  if (gtab === 'decal') DECALS.forEach(dc => addOpt(dc.name, dc.price >= 900 ? 'Special decal' : '', tagFor(S.ownedDecals, dc.id, S.decal === dc.id, dc.price), S.decal === dc.id, () => buyEquip(S.ownedDecals, dc, () => { S.decal = dc.id; })));
  if (gtab === 'rider') {
    lbl('Helmet');
    HELMETS.forEach(h => addOpt(h.name, '', tagFor(S.ownedHelmets, h.id, S.helmet === h.id, h.price), S.helmet === h.id, () => buyEquip(S.ownedHelmets, h, () => { S.helmet = h.id; }), h.id));
    lbl('Jacket');
    JACKETS.forEach(j => addOpt(j.name, '', tagFor(S.ownedJackets, j.id, S.jacket === j.id, j.price), S.jacket === j.id, () => buyEquip(S.ownedJackets, j, () => { S.jacket = j.id; }), j.id));
  }
  if (gtab === 'shop') {
    lbl('Nitro sips');
    const note = document.createElement('p'); note.className = 'shopnote'; note.textContent = `A short zoom when the next race starts. Pocket ${S.nitros}/${NITRO_MAX}.`; el.appendChild(note);
    const room = NITRO_MAX - S.nitros;
    addOpt('Nitro sip', 'One head-start boost', room < 1 ? 'Full' : '💰' + NITRO_PRICE.toLocaleString(), false, () => buyNitro(1, NITRO_PRICE));
    addOpt('Nitro 3-pack', 'Three sips, a little cheaper', room < 3 ? 'Need room for 3' : '💰' + NITRO_PACK.toLocaleString(), false, () => buyNitro(3, NITRO_PACK));
    addOpt(S.nitroArm ? 'Armed for the next race' : 'Arm nitro for the next race', S.nitros ? 'Uses one sip when GO! flashes' : 'Buy a sip first', S.nitroArm ? '✓ Equipped' : (S.nitros ? 'Owned' : 'Buy a sip'), S.nitroArm, () => {
      if (!S.nitros) { banner('Buy a nitro sip first!', 1400); return; }
      S.nitroArm = !S.nitroArm; save(); renderGarage();
    });
    lbl('Garage looks');
    PITS.forEach(p => addOpt(p.name, p.desc, tagFor(S.ownedPits, p.id, S.pit === p.id, p.price), S.pit === p.id, () => buyEquip(S.ownedPits, p, () => { S.pit = p.id; })));
  }
  if (gtab === 'up') { const u = upgOf(S.bike); [['spd', 'Top speed'], ['acc', 'Accel'], ['hnd', 'Handling']].forEach(([k, n]) => { const lv = u[k], cost = UPG_COST[lv]; const d = document.createElement('div'); d.className = 'upg'; d.innerHTML = `<span class="nm">${n}</span><div class="pips">${[0, 1, 2, 3, 4].map(i => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div>`; const b = document.createElement('button'); b.textContent = lv >= 5 ? 'MAX' : '💰' + cost.toLocaleString(); b.disabled = lv >= 5; if (lv < 5 && S.cash < cost) b.classList.add('short'); b.onclick = () => { if (lv >= 5 || !spend(cost, n)) return; u[k]++; save(); sfx.beep(1100, .15); renderGarage(); }; d.appendChild(b); el.appendChild(d); }); const p = document.createElement('p'); p.className = 'hint'; p.textContent = 'Upgrades are saved per bike. Nitro sips and garage looks are in the Shop tab.'; el.appendChild(p); }
}
function buyNitro(n, price) {
  const room = NITRO_MAX - S.nitros;
  if (room < n) { banner(room <= 0 ? 'Nitro pocket is full!' : 'Only room for ' + room + ' more sip' + (room === 1 ? '' : 's') + '.', 1400); return; }
  if (!spend(price, n === 1 ? 'a nitro sip' : 'a nitro 3-pack')) return;
  S.nitros += n; sfx.beep(990, .2); save(); renderGarage();
}
function renderSettings() { const s = S.set; $('oSteer').value = s.steer; $('oSens').value = s.sens; $('oSensV').textContent = s.sens; $('oInv').checked = s.inv; $('oAuto').checked = s.auto; $('oDiff').value = s.diff; $('oQual').value = s.qual; $('oWeather').value = s.weather || 'clear'; $('oBloom').value = s.bloom || 'auto'; $('oMusic').checked = s.music; $('oSound').checked = s.sound; }
$('oSteer').onchange = e => { S.set.steer = e.target.value; save(); if (S.set.steer === 'tilt') requestTilt(); };
$('oSens').oninput = e => { S.set.sens = +e.target.value; $('oSensV').textContent = S.set.sens; save(); };
$('pSens').oninput = e => { S.set.sens = +e.target.value; save(); };
$('oInv').onchange = e => { S.set.inv = e.target.checked; save(); };
$('oAuto').onchange = e => { S.set.auto = e.target.checked; save(); };
$('oDiff').onchange = e => { S.set.diff = e.target.value; save(); };
$('rotLock').onclick = () => { rotDismissed = true; setRot(tilt.g && tilt.g.x > 0 ? -90 : 90); };
$('oQual').onchange = e => { S.set.qual = e.target.value; autoQStep = null; save(); pickQuality(); resize(); };
$('oWeather').onchange = e => { S.set.weather = e.target.value; save(); };
$('oBloom').onchange = e => { S.set.bloom = e.target.value; save(); refreshGarageBike(); };
$('oMusic').onchange = e => { S.set.music = e.target.checked; save(); };
$('oSound').onchange = e => { S.set.sound = e.target.checked; save(); applySound(); };
$('oCal').onclick = recenter; $('pCal').onclick = recenter;
$('oReset').onclick = () => { if (confirm('Reset all cash, bikes and unlocked tracks?')) { const set = S.set; S = structuredClone(DEF); S.set = set; save(); goMenu('sTitle'); } };
$('bMute').onclick = () => { S.set.sound = !S.set.sound; save(); ensureAudio(); applySound(); };
$('bPause').onclick = () => pause();
function pause() { if (state !== 'race') return; paused = true; $('pSens').value = S.set.sens; showScreen('sPause'); sfx.engine(0, false, false); }
function resume() { paused = false; showScreen(null); last = performance.now(); }
$('pResume').onclick = resume;
$('pRestart').onclick = () => startRace(curTrack);
$('pQuit').onclick = () => goMenu('sTitle');
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'race' && !paused) pause(); });
function showResults() {
  const st = standings(); const p = player(); const pos = p.place || (st.indexOf(p) + 1); const prize = [1500, 1000, 700, 400, 300, 200, 150, 100][pos - 1]; const mult = 1 + TRACKS[curTrack].diff * .25; const total = Math.round((prize + p.kos * 50) * mult);
  S.cash += total; const t = TRACKS[curTrack]; if (!S.best[t.id] || raceTime < S.best[t.id]) S.best[t.id] = raceTime; let unl = '';
  const nx = TRACKS[curTrack + 1]; if (pos <= 3 && nx && !S.unlocked.includes(nx.id)) { S.unlocked.push(nx.id); unl = `<br>🔓 Unlocked <b>${nx.name}</b>!`; }
  if (pos === 1) S.wins++; save();
  $('rTitle').textContent = pos === 1 ? '🏆 You won!' : `You finished ${ordinal(pos)}`;
  const pd = i => st[i] ? `<div class="pd p${i + 1} ${st[i].isP ? 'you' : ''}">${st[i].name}<div class="blk">${i + 1}</div></div>` : '';
  $('podium').innerHTML = pd(1) + pd(0) + pd(2);
  $('rTable').innerHTML = `Prize 💰${prize} + ${p.kos} kick${p.kos === 1 ? '' : 's'} × 50${mult > 1 ? ` × ${mult} track bonus` : ''} = <b>💰${total.toLocaleString()}</b> · Time ${fmt(raceTime)}${unl}<br><span style="opacity:.7">${st.map((r, i) => (i + 1) + '. ' + r.name).join(' · ')}</span>`;
  $('rNext').style.display = nx && S.unlocked.includes(nx.id) ? '' : 'none';
  $('hud').classList.add('hidden'); showScreen('sResults'); state = 'race-end';
}
$('rAgain').onclick = () => startRace(curTrack); $('rMenu').onclick = () => goMenu('sTitle'); $('rNext').onclick = () => startRace(curTrack + 1);

resize(); refreshGarageBike(); applySound(); requestAnimationFrame(loop);
preloadCoreModels(p => {
  const b = $('loadBar'); if (b) b.style.width = Math.round(12 + p * 88) + '%';
}).then(() => {
  const w = $('loadWrap'); if (w) w.style.display = 'none';
  refreshGarageBike();
});
window.TR = { camInfo: () => ({ w: VW(), h: VH(), short: Math.min(VW(), VH()), phone: Math.min(VW(), VH()) <= 500, fov: camera.fov }), obstacles: () => obstacles, crossTraffic: () => crossTraffic, ramps: () => ramps, bumps: () => bumps, snapCam: () => { camInit = false; }, get S() { return S; }, get rot() { return ROT; }, get paused() { return paused; }, get softPaused() { return softPaused; }, get RW() { return RW; }, setRot, get state() { return state; }, startRace, tilt, racers: () => racers, player, track: () => track, finish: () => { const p = player(); p.lap = track.def.laps - 1; p.s = track.L - 2; p.v = 40; }, crash: r => crash(r || player()), q: () => qName, setQuality: (q) => { S.set.qual = q; autoQStep = null; save(); pickQuality(); resize(); return qName; }, setWeather: (w) => { S.set.weather = w; save(); return w; }, setBloom: (b) => { S.set.bloom = b; save(); return b; }, fps: () => window.__trFps || 0, landmark: () => lmPlacement, modelsReady, goMenu, steer: () => readInput(0.016).steer, fastStart: () => { countT = 0.01; }, riderRect: () => { const bx = new THREE.Box3().setFromObject(player().b.root); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < 8; i++) { const v = new THREE.Vector3(i & 1 ? bx.max.x : bx.min.x, i & 2 ? bx.max.y : bx.min.y, i & 4 ? bx.max.z : bx.min.z).project(camera); const X = (v.x + 1) / 2 * VW(), Y = (1 - v.y) / 2 * VH(); x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); } return { x0, y0, x1, y1 }; }, forceCross: i => { const c = crossTraffic[i|0]; if (!c) return null; c.mode = 'approach'; c.phase = 0; c.x = c.side * (RW + 22); c.dir = -c.side; c.hitT = 0; c.m.visible = true; placeObj(c.m, c.s, c.x, Math.PI / 2); return { s: c.s, x: c.x, side: c.side, mode: c.mode }; },
  forceJump: () => { const p = player(); const rp = ramps[0]; if (!rp) { p.airY = 2; p.airVy = 10; return null; } p.s = rp.s; p.x = rp.x; p.v = 42; p.airY = rp.h; p.airVy = 9; p.jumpCd = 0; return { s: rp.s, h: rp.h }; },
  driveOntoRamp: (ri = 0) => { const p = player(); const rp = ramps[ri]; if (!rp) return null; p.s = rp.s - rp.len * .55; p.x = rp.x; for (const c of traffic) if (Math.abs(wrapDS(c.s - rp.s)) < 60) c.s = (c.s + 120) % track.L; for (const r of racers) if (!r.isP && Math.abs(wrapDS(r.s - rp.s)) < 30) r.s = (r.s + 60) % track.L; p.v = 38; p.airY = 0; p.airVy = 0; p.jumpCd = 0; p.crashT = 0; p.ghost = 0; window.__jumps = 0; return { s: p.s, x: p.x, rampS: rp.s, len: rp.len, h: rp.h, w: rp.w }; },
  airInfo: () => { const p = player(); const rp = ramps.find(r => { let a = p.s - (r.s - r.len * .5); const L = track.L; if (a > L / 2) a -= L; if (a < -L / 2) a += L; return a >= -0.2 && a <= r.len + 0.3 && Math.abs(p.x - r.x) <= r.w * .55; }); const bx = new THREE.Box3().setFromObject(p.b.root); return { airY: p.airY, airVy: p.airVy, groundY: p.groundY, jumpCd: p.jumpCd, s: p.s, x: p.x, v: p.v, jumps: window.__jumps || 0, onRamp: !!rp, rampH: rp ? rp.h : 0, bikeMinY: bx.min.y, bikeY: p.b.root.position.y, roadY: (() => { frameAt(p.s, F); return F.p.y; })() }; },
  tracks: () => TRACKS.map(t => ({ id: t.id, name: t.name, theme: t.theme, landmark: t.landmark || null })),
  finishPlace: () => { const p = player(); return { place: p.place, done: p.done, ft: p.ft, raceTime }; },
  forceFinishFirst: () => { const p = player(); for (const r of racers) { if (!r.isP) { r.lap = 0; r.s = 100; r.v = 5; r.done = false; r.place = 0; } } finishSeq = 0; p.done = false; p.place = 0; p.lap = track.def.laps - 1; p.s = track.L - 8; p.v = 50; return true; },
  forceKick: (side = 1) => { const p = player(); p.kickCd = 0; p.crashT = 0; p.airY = 0; p.airVy = 0; doKick(p, side > 0 ? 1 : -1); // freeze at full extend for screenshots
    p.kickT = KICK_LEN * (1 - .48); p.kickHit = true; return { kickT: p.kickT, side: p.kickSide, len: KICK_LEN }; } };
