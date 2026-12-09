'use strict';

/* ------------------------------------------------------------------
   DOWNFALL CITY — world generation
   A 7x7 block grid of streets, buildings, parks, a plaza, a bike
   showroom, a construction site, a gas station and the docks.
   Everything is generated from a fixed seed so the city never moves.
------------------------------------------------------------------- */

const ROAD = 120;        // road width
const BLOCK = 340;       // block (sidewalk-to-sidewalk) size
const PITCH = ROAD + BLOCK; // 460
const GRID = 7;
const WORLD_W = GRID * PITCH + ROAD;   // 3340
const WORLD_H = WORLD_W;

const ROAD_CENTERS = [];
for (let k = 0; k <= GRID; k++) ROAD_CENTERS.push(ROAD / 2 + k * PITCH);

// Docks: the bottom-right corner of the map is water.
const DOCK = { x: 5 * PITCH + ROAD, y: 4 * PITCH + ROAD, w: WORLD_W - (5 * PITCH + ROAD), h: WORLD_H - (4 * PITCH + ROAD) };
const PIER = { x: DOCK.x, y: DOCK.y + 340, w: 300, h: 130 };

// Karachi map ke landmarks (illustration wale map jaise labels)
function bcx(bx) { return bx * PITCH + ROAD + BLOCK / 2; }
function bcy(by) { return by * PITCH + ROAD + BLOCK / 2; }
const LANDMARKS = [
  { n: 'SARAFA BAZAAR', k: 'bazaar', x: bcx(1), y: bcy(0) },
  { n: 'KARACHI ZOO', k: 'zoo', x: bcx(1), y: bcy(5) },
  { n: 'SAFARI PARK', k: 'safari', x: bcx(5), y: bcy(1) },
  { n: 'UNIVERSITY OF KARACHI', k: 'uni', x: bcx(6), y: bcy(0) },
  { n: 'EMPRESS MARKET', k: 'empress', x: bcx(1), y: bcy(2) },
  { n: 'QUAID-E-AZAM MAUSOLEUM', k: 'mausoleum', x: bcx(2), y: bcy(3) },
  { n: 'CHAR MINAR CHOWRANGI', k: 'charminar', x: bcx(4), y: bcy(1) },
  { n: 'MASJID-E-TOOBA', k: 'masjid', x: bcx(3), y: bcy(2) },
  { n: 'TEEN TALWAR', k: 'talwar', x: bcx(4), y: bcy(3) },
  { n: 'MOHATTA PALACE', k: 'mohatta', x: bcx(4), y: bcy(4) },
  { n: 'BAGH-IBN-E-QASIM', k: 'bagh', x: bcx(2), y: bcy(6) },
  { n: 'KARACHI PORT', k: 'port', x: DOCK.x - 110, y: DOCK.y + 170 },
  { n: 'CLIFTON BEACH', k: 'beach', x: DOCK.x - 16, y: DOCK.y + 540 },
  { n: 'DO DARYA', k: 'darya', x: DOCK.x + 300, y: DOCK.y + 820, sea: true },
  { n: 'KARACHI', x: 6 * PITCH + 210, y: 980, big: true }
];

// har ilake ki chhoti drawing (map illustration jaisi)
function lmArt(ctx, l) {
  const col = {
    ink: 'rgba(0,0,0,.35)', white: '#f3ece0', sand: '#e7cf9c',
    red: '#b0463a', red2: '#c76050', cream: '#f0d9c8',
    green: '#3f6b45', green2: '#568a56', grey: '#9aa3ad', grey2: '#7d868f',
    blue: '#7f92ad', gold: '#e8a33f', brown: '#9b7a4a'
  };
  ctx.save();
  ctx.translate(l.x, l.y - 24);
  ctx.scale(1.3, 1.3);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.fillStyle = col.ink;
  ctx.beginPath(); ctx.ellipse(0, 6, Math.abs(l.big ? 40 : 46), 10, 0, 0, TAU); ctx.fill();

  if (l.k === 'bazaar') {
    const cols = ['#d79a3c', '#c07a24', '#b3541e', '#e0b45a', '#a5652a'];
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < 4; i++) {
        const bx = -44 + i * 23 + r * 10, by = -r * 15;
        ctx.fillStyle = col.brown;
        ctx.fillRect(bx, by - 16, 19, 16);
        ctx.fillStyle = cols[(i + r) % 5];
        ctx.beginPath();
        ctx.moveTo(bx + 1, by - 15);
        ctx.quadraticCurveTo(bx + 9, by - 31, bx + 18, by - 15);
        ctx.fill();
      }
    }
  } else if (l.k === 'zoo') {
    // orange tower (Karachi Zoo)
    ctx.fillStyle = '#b3541e';
    ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(30, 0); ctx.lineTo(20, -18); ctx.lineTo(-20, -18); ctx.fill();
    ctx.fillStyle = '#d9832f';
    ctx.beginPath(); ctx.moveTo(-18, -18); ctx.lineTo(18, -18); ctx.lineTo(12, -38); ctx.lineTo(-12, -38); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-10, -38); ctx.lineTo(10, -38); ctx.lineTo(7, -52); ctx.lineTo(-7, -52); ctx.fill();
    ctx.fillStyle = '#e8a33f';
    ctx.beginPath(); ctx.arc(0, -58, 10, 0, TAU); ctx.fill();
    ctx.fillStyle = '#a94d1c';
    ctx.fillRect(-2, -72, 4, 8);
    ctx.beginPath(); ctx.arc(0, -74, 3, 0, TAU); ctx.fill();
  } else if (l.k === 'safari') {
    // hatti + darakht
    ctx.fillStyle = col.green;
    ctx.beginPath(); ctx.arc(-58, -34, 16, 0, TAU); ctx.arc(-42, -46, 12, 0, TAU); ctx.fill();
    ctx.fillStyle = '#6b4a2a'; ctx.fillRect(-60, -22, 5, 22);
    ctx.fillStyle = col.grey;
    ctx.beginPath(); ctx.ellipse(8, -26, 30, 19, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-18, -34, 13, 0, TAU); ctx.fill();
    ctx.fillStyle = col.grey2;
    ctx.beginPath(); ctx.ellipse(-21, -34, 7, 11, -0.4, 0, TAU); ctx.fill();
    ctx.fillStyle = col.grey2;
    for (let i = 0; i < 4; i++) ctx.fillRect(-14 + i * 13, -12, 8, 14);
    ctx.strokeStyle = col.grey; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-28, -22); ctx.quadraticCurveTo(-38, -10, -30, 0); ctx.stroke();
    ctx.strokeStyle = col.grey2; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(36, -34); ctx.lineTo(42, -26); ctx.stroke();
  } else if (l.k === 'uni') {
    ctx.fillStyle = col.green2;
    ctx.beginPath(); ctx.arc(0, -38, 24, 0, TAU); ctx.fill();
    ctx.strokeStyle = col.white; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, -38, 15, Math.PI * 0.35, Math.PI * 1.6); ctx.stroke();
    ctx.fillStyle = col.white;
    ctx.beginPath();
    ctx.moveTo(16, -58); ctx.lineTo(19, -52); ctx.lineTo(25, -50); ctx.lineTo(19, -47);
    ctx.lineTo(17, -41); ctx.lineTo(14, -47); ctx.lineTo(8, -49); ctx.lineTo(14, -52);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8fb3a0'; ctx.fillRect(-4, -12, 8, 12);
  } else if (l.k === 'empress') {
    ctx.fillStyle = '#4a6d8c'; ctx.fillRect(-16, -72, 32, 72);
    ctx.fillStyle = '#5d84a6';
    ctx.fillRect(-32, -30, 64, 30);
    ctx.fillStyle = '#3c5a75';
    ctx.beginPath(); ctx.moveTo(-19, -72); ctx.lineTo(0, -96); ctx.lineTo(19, -72); ctx.fill();
    ctx.fillStyle = col.cream;
    ctx.beginPath(); ctx.arc(0, -54, 8, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#33475e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -54); ctx.lineTo(0, -60); ctx.moveTo(0, -54); ctx.lineTo(5, -52); ctx.stroke();
    ctx.fillStyle = 'rgba(20,30,40,.35)';
    ctx.fillRect(-26, -20, 8, 20); ctx.fillRect(20, -20, 8, 20);
  } else if (l.k === 'mausoleum') {
    ctx.fillStyle = '#d99aa8'; ctx.fillRect(-48, -26, 96, 26);
    ctx.fillStyle = '#f2d2d8';
    ctx.beginPath(); ctx.arc(0, -26, 34, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#e7b3bf';
    ctx.beginPath(); ctx.arc(0, -26, 26, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#8e5c68';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(i * 26, -4, 9, Math.PI, 0);
      ctx.rect(i * 26 - 9, -4, 18, 14);
      ctx.fill();
    }
    ctx.fillStyle = '#c9b06a';
    ctx.beginPath(); ctx.arc(0, -60, 4, 0, TAU); ctx.fill();
    ctx.fillRect(-1.5, -70, 3, 10);
  } else if (l.k === 'charminar') {
    ctx.fillStyle = col.red;
    ctx.fillRect(-38, -42, 76, 42);
    ctx.fillStyle = '#c86a58';
    for (const dx of [-38, 28]) {
      ctx.fillRect(dx, -68, 10, 68);
      ctx.beginPath(); ctx.arc(dx + 5, -70, 6, Math.PI, 0); ctx.fill();
    }
    ctx.fillStyle = col.cream;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(i * 20, -14, 8, Math.PI, 0);
      ctx.rect(i * 20 - 8, -14, 16, 14);
      ctx.fill();
    }
    ctx.fillStyle = '#7d2f28';
    ctx.fillRect(-38, -46, 76, 5);
  } else if (l.k === 'masjid') {
    ctx.fillStyle = col.blue; ctx.fillRect(-44, -30, 88, 30);
    ctx.fillStyle = '#93a6c0';
    ctx.beginPath(); ctx.ellipse(0, -30, 46, 30, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(60,80,110,.35)'; ctx.lineWidth = 2;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(i * 12, -30); ctx.lineTo(i * 4, -56); ctx.stroke();
    }
    ctx.fillStyle = '#9db0c8';
    ctx.fillRect(48, -66, 7, 66);
    ctx.beginPath(); ctx.arc(51, -70, 6, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#6f84a0';
    ctx.fillRect(46, -22, 11, 4);
  } else if (l.k === 'talwar') {
    ctx.fillStyle = '#cfc7b4'; ctx.fillRect(-34, -8, 68, 8);
    ctx.fillStyle = '#ece5d6';
    for (const dx of [-17, 0, 17]) {
      ctx.beginPath();
      ctx.moveTo(dx - 5, -8); ctx.lineTo(dx + 5, -8);
      ctx.lineTo(dx + 2, -64); ctx.lineTo(dx - 2, -64);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#7d8b93';
    for (const dx of [-17, 0, 17]) ctx.fillRect(dx - 7, -14, 14, 4);
  } else if (l.k === 'mohatta') {
    ctx.fillStyle = col.red; ctx.fillRect(-48, -38, 96, 38);
    ctx.fillStyle = col.red2;
    for (const dx of [-30, 0, 30]) {
      ctx.beginPath(); ctx.arc(dx, -38, 13, Math.PI, 0); ctx.fill();
    }
    for (const dx of [-44, 38]) {
      ctx.fillRect(dx, -56, 10, 56);
      ctx.fillStyle = '#d98a76';
      ctx.beginPath(); ctx.arc(dx + 5, -58, 5, Math.PI, 0); ctx.fill();
      ctx.fillStyle = col.red2;
    }
    ctx.fillStyle = col.cream;
    for (let i = -1; i <= 1; i++) ctx.fillRect(i * 24 - 5, -22, 10, 18);
  } else if (l.k === 'bagh') {
    ctx.fillStyle = col.sand;
    ctx.beginPath(); ctx.ellipse(0, -6, 70, 22, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = col.green;
    for (const dx of [-46, -28, 34, 50]) {
      ctx.beginPath(); ctx.arc(dx, -30, 15, 0, TAU); ctx.fill();
      ctx.fillStyle = '#6b4a2a'; ctx.fillRect(dx - 2, -18, 4, 16);
      ctx.fillStyle = col.green;
    }
    ctx.fillStyle = col.white;
    ctx.fillRect(-14, -34, 28, 26);
    ctx.fillStyle = '#8fa3a8';
    ctx.beginPath(); ctx.arc(0, -34, 14, Math.PI, 0); ctx.fill();
  } else if (l.k === 'port') {
    const cc = ['#2f6ea8', '#c0392b', '#d79a3c', '#3f7a4a'];
    for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) {
      ctx.fillStyle = cc[(i + r * 2) % 4];
      ctx.fillRect(-52 + i * 26, -14 - r * 12, 23, 11);
    }
    ctx.strokeStyle = '#5a6470'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(40, 0); ctx.lineTo(40, -84); ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(10, -84); ctx.lineTo(74, -84); ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(58, -84); ctx.lineTo(58, -56); ctx.stroke();
    ctx.fillStyle = '#7d868f'; ctx.fillRect(52, -56, 12, 10);
  } else if (l.k === 'beach') {
    // chhatri + oont
    ctx.fillStyle = '#e8a33f';
    ctx.beginPath(); ctx.arc(-42, -46, 22, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#a5652a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-42, -46); ctx.lineTo(-42, 0); ctx.stroke();
    ctx.fillStyle = '#e0b075';
    ctx.beginPath(); ctx.ellipse(12, -24, 26, 13, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(4, -34, 10, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#e0b075'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(32, -26); ctx.quadraticCurveTo(44, -38, 44, -52); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(46, -56, 8, 5, -0.3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#cf9350';
    for (const dx of [-4, 8, 20]) ctx.fillRect(dx, -12, 5, 14);
    ctx.fillStyle = '#c0392b'; ctx.fillRect(6, -38, 16, 8);
    ctx.fillStyle = '#ffd447'; ctx.fillRect(10, -42, 8, 5);
  } else if (l.k === 'darya') {
    ctx.fillStyle = '#a5652a'; ctx.fillRect(-44, -6, 88, 10);
    ctx.fillStyle = '#d9832f'; ctx.fillRect(-34, -24, 68, 18);
    ctx.fillStyle = '#f2d6a0';
    for (let i = -2; i <= 2; i++) ctx.fillRect(i * 14, -32, 3, 8);
    ctx.fillStyle = '#8a3f1d'; ctx.fillRect(-34, -30, 68, 6);
    ctx.fillStyle = 'rgba(255,240,200,.5)';
    ctx.beginPath(); ctx.ellipse(0, 6, 52, 6, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// centre of the downtown plaza block (3,3)
const PLAZA = { x: 3 * PITCH + ROAD + BLOCK / 2, y: 3 * PITCH + ROAD + BLOCK / 2 };

// city bank (block 5,3) — used by the heist mission
const BANK = { x: 5 * PITCH + ROAD, y: 3 * PITCH + ROAD, w: BLOCK, h: BLOCK };
BANK.door = { x: BANK.x + BLOCK / 2, y: BANK.y + BLOCK - 46 };

const BUILDING_COLORS = ['#e7b3c4', '#c9dcee', '#ecd9bd', '#cfe3c9', '#e4d5ea', '#f0dcbe', '#d5dcea'];
const ROOF_COLORS = ['#d390a6', '#a9c3dc', '#d6bb8c', '#b3cfae', '#cbb4d6', '#e0c49a', '#bcc6dc'];
const BILLBOARD_COLORS = ['#e8452c', '#2f6ea8', '#ffd447', '#4ad4c9', '#b8433a', '#6b4a8a', '#4a7d5c'];

const World = {
  solids: [],
  buildings: [],
  parks: [],
  trees: [],
  props: [],
  pads: [],
  vendors: [],
  showroom: null,
  construction: null,
  gas: null,
  grid: null,
  cell: 220,
  cols: 0,
  rows: 0,

  generate() {
    const rnd = seeded(20261206);
    this.solids = [];
    this.buildings = [];
    this.parks = [];
    this.trees = [];
    this.props = [];
    this.pads = [];
    this.vendors = [];
    this.showroom = null;
    this.construction = null;
    this.gas = null;

    const special = {
      '0,0': 'hospital',
      '3,3': 'plaza',
      '1,5': 'park',
      '5,1': 'park',
      '2,6': 'park',
      '2,2': 'showroom',
      '4,5': 'construction',
      '0,4': 'gas',
      '5,3': 'bank'
    };

    for (let by = 0; by < GRID; by++) {
      for (let bx = 0; bx < GRID; bx++) {
        const x = bx * PITCH + ROAD;
        const y = by * PITCH + ROAD;
        // skip blocks that fall inside the water
        if (x + BLOCK > DOCK.x && y + BLOCK > DOCK.y) continue;
        const key = bx + ',' + by;
        const kind = special[key];

        if (kind === 'park') {
          this.parks.push({ x, y, w: BLOCK, h: BLOCK });
          const n = 7;
          for (let i = 0; i < n; i++) {
            this.trees.push({
              x: x + 40 + rnd() * (BLOCK - 80),
              y: y + 40 + rnd() * (BLOCK - 80),
              r: 16 + rnd() * 12,
              tone: rnd()
            });
          }
          continue;
        }
        if (kind === 'plaza') {
          this.parks.push({ x, y, w: BLOCK, h: BLOCK, plaza: true });
          // fountain in the middle of the plaza
          this.addSolid({ x: PLAZA.x - 26, y: PLAZA.y - 26, w: 52, h: 52 });
          continue;
        }
        if (kind === 'hospital') {
          this.makeBlock(x, y, 1, rnd, true);
          continue;
        }
        if (kind === 'bank') { this.makeBank(x, y, rnd); continue; }
        if (kind === 'showroom') { this.makeShowroom(x, y, rnd); continue; }
        if (kind === 'construction') { this.makeConstruction(x, y, rnd); continue; }
        if (kind === 'gas') { this.makeGasStation(x, y, rnd); continue; }
        // normal block: 1 to 4 buildings
        this.makeBlock(x, y, randi(1, 4), rnd, false);
      }
    }

    // --- water + pier -------------------------------------------------
    this.water = { x: DOCK.x, y: DOCK.y, w: DOCK.w, h: DOCK.h };
    this.pier = PIER;
    this.addSolid({ x: DOCK.x, y: DOCK.y, w: DOCK.w, h: PIER.y - DOCK.y });
    this.addSolid({ x: DOCK.x, y: PIER.y + PIER.h, w: DOCK.w, h: DOCK.y + DOCK.h - (PIER.y + PIER.h) });
    this.addSolid({ x: PIER.x + PIER.w, y: PIER.y, w: DOCK.x + DOCK.w - (PIER.x + PIER.w), h: PIER.h });
    // paani wale solids ko mark karo — tairne wala player inko paar kar sakta hai
    for (const s of this.solids) {
      if (s.x >= DOCK.x - 1 && s.y >= DOCK.y - 1 &&
          s.x + s.w <= DOCK.x + DOCK.w + 1 && s.y + s.h <= DOCK.y + DOCK.h + 1) s.water = true;
    }

    // street props: lamp posts + hydrants along the kerbs
    for (let k = 0; k <= GRID; k++) {
      const c = ROAD_CENTERS[k];
      for (let b = 0; b < GRID; b++) {
        const bc = ROAD_CENTERS[b] + (ROAD / 2 + 24);
        if (rnd() > 0.55) this.props.push({ x: c - ROAD / 2 - 8, y: bc, kind: 'lamp' });
        if (rnd() > 0.9) this.props.push({ x: c + ROAD / 2 + 8, y: bc + 60, kind: 'hydrant' });
      }
    }

    // bins + bus shelters along the kerbs
    for (let k = 0; k <= GRID; k++) {
      const c = ROAD_CENTERS[k];
      for (let b = 0; b < GRID; b++) {
        const bc = ROAD_CENTERS[b] + (ROAD / 2 + 40);
        if (rnd() > 0.7) this.props.push({ x: c + ROAD / 2 + 14, y: bc + 120, kind: 'bin' });
        if (rnd() > 0.88) this.props.push({ x: c - ROAD / 2 - 18, y: bc + 30, kind: 'busstop' });
      }
    }

    // traffic lights on the busier corners
    for (let i = 0; i <= GRID; i += 2) {
      for (let j = 0; j <= GRID; j += 2) {
        const cx = ROAD_CENTERS[i], cy = ROAD_CENTERS[j];
        this.props.push({ x: cx + ROAD / 2 + 12, y: cy + ROAD / 2 + 12, kind: 'light' });
        this.props.push({ x: cx - ROAD / 2 - 12, y: cy - ROAD / 2 - 12, kind: 'light' });
      }
    }

    // benches and bins ringing the parks and the plaza
    for (const p of this.parks) {
      const n = p.plaza ? 8 : 4;
      for (let i = 0; i < n; i++) {
        const t = (i / n) * TAU + 0.3;
        this.props.push({
          x: p.x + p.w / 2 + Math.cos(t) * (p.w * 0.34),
          y: p.y + p.h / 2 + Math.sin(t) * (p.h * 0.34),
          kind: i % 2 ? 'bench' : 'bin',
          rot: t
        });
      }
    }

    // street food carts with a vendor standing next to each
    const cartSpots = [
      { x: PLAZA.x - BLOCK / 2 + 34, y: PLAZA.y + 60 },
      { x: PLAZA.x + BLOCK / 2 - 34, y: PLAZA.y - 70 },
      { x: ROAD_CENTERS[3] + ROAD / 2 + 30, y: ROAD_CENTERS[2] + 40 },
      { x: ROAD_CENTERS[2] - ROAD / 2 - 32, y: ROAD_CENTERS[3] - 40 }
    ];
    for (const c of cartSpots) {
      this.props.push({ x: c.x, y: c.y, kind: 'cart' });
      this.vendors.push({ x: c.x + 20, y: c.y + 12 });
    }
    this.props.push({ x: PLAZA.x + 40, y: PLAZA.y + 96, kind: 'atm' });

    this.buildGrid();
  },

  makeBlock(x, y, count, rnd, hospital) {
    const pad = 16;                 // sidewalk margin
    const ix = x + pad, iy = y + pad;
    const iw = BLOCK - pad * 2, ih = BLOCK - pad * 2;

    if (hospital) {
      const b = { x: ix + 10, y: iy + 10, w: iw - 20, h: ih - 20, hospital: true, col: '#c9d4d8', roof: '#8d9aa0', floors: 3, seed: rnd() };
      this.buildings.push(b);
      this.addSolid(b);
      return;
    }

    let rects;
    if (count === 1) {
      rects = [{ x: ix, y: iy, w: iw, h: ih }];
    } else if (count === 2) {
      if (rnd() > 0.5) {
        const split = iw * (0.4 + rnd() * 0.2);
        rects = [
          { x: ix, y: iy, w: split - 8, h: ih },
          { x: ix + split + 8, y: iy, w: iw - split - 8, h: ih }
        ];
      } else {
        const split = ih * (0.4 + rnd() * 0.2);
        rects = [
          { x: ix, y: iy, w: iw, h: split - 8 },
          { x: ix, y: iy + split + 8, w: iw, h: ih - split - 8 }
        ];
      }
    } else {
      // quad-ish layout with a random missing corner
      const gx = 8, gy = 8;
      const cw = (iw - gx) / 2, ch = (ih - gy) / 2;
      rects = [
        { x: ix, y: iy, w: cw - 4, h: ch - 4 },
        { x: ix + cw + 4, y: iy, w: cw - 4, h: ch - 4 },
        { x: ix, y: iy + ch + 4, w: cw - 4, h: ch - 4 },
        { x: ix + cw + 4, y: iy + ch + 4, w: cw - 4, h: ch - 4 }
      ];
      const skip = randi(0, 3);
      if (rnd() > 0.35) rects.splice(skip, 1);
    }

    for (const r of rects) {
      if (r.w < 40 || r.h < 40) continue;
      const ci = Math.floor(rnd() * BUILDING_COLORS.length);
      const b = {
        x: r.x, y: r.y, w: r.w, h: r.h,
        col: BUILDING_COLORS[ci],
        roof: ROOF_COLORS[ci],
        floors: 2 + Math.floor(rnd() * 4),
        seed: rnd(),
        winOff: rnd()
      };
      this.buildings.push(b);
      this.addSolid(b);

      // hoarding on the roof of the bigger blocks
      if (r.w > 96 && r.h > 96 && rnd() > 0.55) {
        this.props.push({
          x: r.x + r.w / 2,
          y: r.y + r.h / 2,
          kind: 'billboard',
          w: Math.min(r.w - 30, 128),
          h: Math.min(r.h - 30, 44),
          col: pick(BILLBOARD_COLORS)
        });
      }
    }
  },

  makeBank(x, y, rnd) {
    this.bank = BANK;

    const b = {
      x: x + 52, y: y + 34, w: BLOCK - 104, h: BLOCK - 150,
      col: '#4c515c', roof: '#353a46', floors: 4, seed: rnd(), winOff: rnd(), bank: true
    };
    this.buildings.push(b);
    this.addSolid(b);

    // steps and columns in front of the entrance
    for (let i = -1; i <= 1; i++) {
      this.props.push({ x: BANK.door.x + i * 56, y: BANK.door.y - 26, kind: 'pillar' });
      this.addSolid({ x: BANK.door.x + i * 56 - 9, y: BANK.door.y - 35, w: 18, h: 18 });
    }
    this.props.push({ x: BANK.door.x, y: BANK.door.y - 2, kind: 'vaultdoor' });
  },

  makeShowroom(x, y, rnd) {
    this.showroom = { x, y, w: BLOCK, h: BLOCK };

    // glass-fronted showroom across the top of the lot
    const b = {
      x: x + 18, y: y + 18, w: BLOCK - 36, h: 186,
      col: '#2b3946', roof: '#1d2a34', floors: 2, seed: rnd(), winOff: rnd(),
      showroom: true
    };
    this.buildings.push(b);
    this.addSolid(b);

    // buy pad in the forecourt
    const pad = { x: x + BLOCK / 2 - 62, y: y + BLOCK - 122, w: 124, h: 84, kind: 'bike', price: 500 };
    this.pads.push(pad);

    // a couple of cones and a street lamp for flavour
    this.props.push({ x: x + 34, y: y + 226, kind: 'cone' });
    this.props.push({ x: x + BLOCK - 34, y: y + 226, kind: 'cone' });
    this.props.push({ x: x + 12, y: y + BLOCK - 30, kind: 'lamp' });
  },

  makeConstruction(x, y, rnd) {
    this.construction = { x, y, w: BLOCK, h: BLOCK };

    // unfinished concrete frame
    const b = {
      x: x + 46, y: y + 40, w: BLOCK - 140, h: BLOCK - 170,
      col: '#6b6157', roof: '#8a7f72', floors: 3, seed: rnd(), winOff: rnd(), bare: true
    };
    this.buildings.push(b);
    this.addSolid(b);

    // cones and barriers around the site
    for (let i = 0; i < 7; i++) {
      this.props.push({ x: x + 26 + i * 46, y: y + BLOCK - 34, kind: 'cone' });
    }
    for (let i = 0; i < 4; i++) {
      this.props.push({ x: x + BLOCK - 26, y: y + 60 + i * 66, kind: 'barrier', rot: Math.PI / 2 });
    }
    this.props.push({ x: x + 150, y: y + 30, kind: 'crane' });
  },

  makeGasStation(x, y, rnd) {
    this.gas = { x, y, w: BLOCK, h: BLOCK };

    const shop = {
      x: x + 22, y: y + 22, w: 150, h: 120,
      col: '#8a8f7a', roof: '#6d7261', floors: 1, seed: rnd(), winOff: rnd()
    };
    this.buildings.push(shop);
    this.addSolid(shop);

    for (let i = 0; i < 3; i++) {
      const px = x + 232, py = y + 100 + i * 74;
      this.props.push({ x: px, y: py, kind: 'pump' });
      this.addSolid({ x: px - 12, y: py - 16, w: 24, h: 32 });
    }
    this.props.push({ x: x + 232, y: y + 174, kind: 'canopy', w: 132, h: 250 });
  },

  addSolid(r) {
    this.solids.push({ x: r.x, y: r.y, w: r.w, h: r.h });
  },

  buildGrid() {
    this.cols = Math.ceil(WORLD_W / this.cell);
    this.rows = Math.ceil(WORLD_H / this.cell);
    this.grid = new Array(this.cols * this.rows);
    for (let i = 0; i < this.grid.length; i++) this.grid[i] = null;
    for (let i = 0; i < this.solids.length; i++) {
      const s = this.solids[i];
      const x0 = Math.max(0, Math.floor(s.x / this.cell));
      const x1 = Math.min(this.cols - 1, Math.floor((s.x + s.w) / this.cell));
      const y0 = Math.max(0, Math.floor(s.y / this.cell));
      const y1 = Math.min(this.rows - 1, Math.floor((s.y + s.h) / this.cell));
      for (let gy = y0; gy <= y1; gy++) {
        for (let gx = x0; gx <= x1; gx++) {
          const idx = gy * this.cols + gx;
          (this.grid[idx] || (this.grid[idx] = [])).push(s);
        }
      }
    }
  },

  nearbySolids(x, y, out) {
    out.length = 0;
    const gx = Math.floor(x / this.cell), gy = Math.floor(y / this.cell);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = gx + dx, cy = gy + dy;
        if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) continue;
        const list = this.grid[cy * this.cols + cx];
        if (list) for (const s of list) if (out.indexOf(s) === -1) out.push(s);
      }
    }
    return out;
  },

  solidAt(x, y) {
    const gx = Math.floor(x / this.cell), gy = Math.floor(y / this.cell);
    if (gx < 0 || gy < 0 || gx >= this.cols || gy >= this.rows) return true;
    const list = this.grid[gy * this.cols + gx];
    if (!list) return false;
    for (const s of list) {
      if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return true;
    }
    return false;
  },

  // Push a circular entity out of every solid it touches.
  collide(e, radius, allowWater) {
    const near = this._tmp || (this._tmp = []);
    this.nearbySolids(e.x, e.y, near);
    let hit = false;
    for (const s of near) {
      if (allowWater && s.water) continue;   // samander me tairna allowed
      if (resolveCircleRect(e, s, radius)) hit = true;
    }
    e.x = clamp(e.x, radius, WORLD_W - radius);
    e.y = clamp(e.y, radius, WORLD_H - radius);
    return hit;
  },

  // kya ye point samander (pier ke ilawa) me hai?
  inWater(x, y) {
    const w = this.water;
    if (!w) return false;
    if (x < w.x || y < w.y || x > w.x + w.w || y > w.y + w.h) return false;
    const p = this.pier;
    if (p && x > p.x - 8 && x < p.x + p.w + 8 && y > p.y - 8 && y < p.y + p.h + 8) return false;
    return true;
  },

  isRoad(x, y) {
    if (x < 0 || y < 0 || x > WORLD_W || y > WORLD_H) return false;
    for (let k = 0; k <= GRID; k++) {
      const c = ROAD_CENTERS[k];
      if (Math.abs(x - c) < ROAD / 2 && y > 0 && y < WORLD_H) return true;
      if (Math.abs(y - c) < ROAD / 2 && x > 0 && x < WORLD_W) return true;
    }
    return false;
  },

  nearestRoadPoint(x, y) {
    let best = null, bd = Infinity;
    for (let k = 0; k <= GRID; k++) {
      const c = ROAD_CENTERS[k];
      // vertical road
      const dx = Math.abs(x - c);
      if (dx < bd) { bd = dx; best = { x: c, y: clamp(y, 20, WORLD_H - 20), vertical: true }; }
      // horizontal road
      const dy = Math.abs(y - c);
      if (dy < bd) { bd = dy; best = { x: clamp(x, 20, WORLD_W - 20), y: c, vertical: false }; }
    }
    return best;
  },

  // random point on the road network, away from the player
  randomRoadPoint(px, py, minDist) {
    for (let i = 0; i < 60; i++) {
      const cx = pick(ROAD_CENTERS), cy = pick(ROAD_CENTERS);
      const vertical = Math.random() > 0.5;
      const p = vertical
        ? { x: cx + (Math.random() > 0.5 ? 30 : -30), y: rand(60, WORLD_H - 60), angle: Math.random() > 0.5 ? Math.PI / 2 : -Math.PI / 2 }
        : { x: rand(60, WORLD_W - 60), y: cy + (Math.random() > 0.5 ? 30 : -30), angle: Math.random() > 0.5 ? 0 : Math.PI };
      if (this.solidAt(p.x, p.y)) continue;
      if (minDist && dist(p.x, p.y, px, py) < minDist) continue;
      return p;
    }
    return { x: ROAD_CENTERS[3] + 30, y: ROAD_CENTERS[3], angle: 0 };
  },

  /* ---------------- rendering ---------------- */

  drawLandmarks(ctx, cam, view) {
    const x0 = cam.x - 80, y0 = cam.y - 80;
    const x1 = cam.x + view.w + 80, y1 = cam.y + view.h + 80;

    // east ka gulaabi Karachi district (sirf zameen par, samander par nahi)
    ctx.fillStyle = 'rgba(243,160,190,.12)';
    ctx.fillRect(6 * PITCH + 40, 0, WORLD_W, DOCK.y - 40);

    // samander ke kinare ret (beach)
    const w = this.water;
    if (w && w.y < y1 && w.y + w.h > y0 && w.x - 46 < x1) {
      ctx.fillStyle = '#e9d7ab';
      ctx.fillRect(w.x - 46, w.y, 46, w.h);
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.fillRect(w.x - 46, w.y, 5, w.h);
      ctx.strokeStyle = 'rgba(180,150,100,.45)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 16; i++) {
        const ty = w.y + 40 + i * 60;
        ctx.beginPath();
        ctx.moveTo(w.x - 40, ty);
        ctx.lineTo(w.x - 12, ty + 12);
        ctx.stroke();
      }
      // samander me safed parinde (illustration jaisa)
      const bt = performance.now() / 700;
      ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const bx = w.x + 90 + i * 150;
        const by = w.y + 250 + (i % 2) * 200 + Math.sin(bt + i) * 10;
        ctx.beginPath();
        ctx.arc(bx - 7, by, 7, Math.PI * 1.15, Math.PI * 1.85);
        ctx.arc(bx + 7, by, 7, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    }

    ctx.save();
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    for (const l of LANDMARKS) {
      if (l.x < x0 || l.x > x1 || l.y < y0 || l.y > y1) continue;
      if (l.k) lmArt(ctx, l);
      const size = l.big ? 46 : 17;
      ctx.font = '700 ' + size + 'px "Arial Narrow", Arial, sans-serif';
      ctx.lineWidth = l.big ? 8 : 5;
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.strokeText(l.n, l.x, l.y);
      ctx.fillStyle = l.sea ? '#2b4f6b' : l.big ? '#e0568f' : '#d94f87';
      ctx.fillText(l.n, l.x, l.y);
      if (!l.big) {
        ctx.beginPath();
        ctx.arc(l.x, l.y - size - 8, 4, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  },

  draw(ctx, cam, view) {
    const x0 = cam.x - 40, y0 = cam.y - 40;
    const x1 = cam.x + view.w + 40, y1 = cam.y + view.h + 40;

    // map ka kaghaz (illustration jaisa halka cream), phir blocks
    ctx.fillStyle = '#f7efe6';
    ctx.fillRect(Math.max(0, x0), Math.max(0, y0), Math.min(WORLD_W, x1) - Math.max(0, x0), Math.min(WORLD_H, y1) - Math.max(0, y0));

    // sarken kaali
    for (let k = 0; k <= GRID; k++) {
      const c = ROAD_CENTERS[k];
      ctx.fillStyle = '#2a2f34';
      if (c + ROAD / 2 > x0 && c - ROAD / 2 < x1) ctx.fillRect(c - ROAD / 2, 0, ROAD, WORLD_H);
      if (c + ROAD / 2 > y0 && c - ROAD / 2 < y1) ctx.fillRect(0, c - ROAD / 2, WORLD_W, ROAD);
    }

    // lane markings
    // The dash phase must be anchored to WORLD coordinates, never to the
    // (moving) edge of the viewport — otherwise the lines crawl along with
    // the camera and the whole road looks like it is sliding under the car.
    ctx.strokeStyle = 'rgba(230,214,140,.4)';
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 26]);
    const vy0 = Math.max(0, Math.floor(y0 / 52) * 52 - 52);
    const vy1 = Math.min(WORLD_H, y1 + 52);
    const vx0 = Math.max(0, Math.floor(x0 / 52) * 52 - 52);
    const vx1 = Math.min(WORLD_W, x1 + 52);
    for (let k = 0; k <= GRID; k++) {
      const c = ROAD_CENTERS[k];
      if (c > x0 - ROAD && c < x1 + ROAD) {
        ctx.lineDashOffset = -vy0;      // vertical lines: phase from world y
        ctx.beginPath();
        ctx.moveTo(c, vy0);
        ctx.lineTo(c, vy1);
        ctx.stroke();
      }
      if (c > y0 - ROAD && c < y1 + ROAD) {
        ctx.lineDashOffset = -vx0;      // horizontal lines: phase from world x
        ctx.beginPath();
        ctx.moveTo(vx0, c);
        ctx.lineTo(vx1, c);
        ctx.stroke();
      }
    }
    ctx.lineDashOffset = 0;
    ctx.setLineDash([]);

    // zebra crossings on every intersection in view
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    for (let i = 0; i <= GRID; i++) {
      for (let j = 0; j <= GRID; j++) {
        const cx = ROAD_CENTERS[i], cy = ROAD_CENTERS[j];
        if (cx < x0 - 140 || cx > x1 + 140 || cy < y0 - 140 || cy > y1 + 140) continue;
        for (let s = -ROAD / 2 + 10; s <= ROAD / 2 - 10; s += 17) {
          ctx.fillRect(cx + s, cy - ROAD / 2 - 20, 9, 15);   // north arm
          ctx.fillRect(cx + s, cy + ROAD / 2 + 5, 9, 15);    // south arm
          ctx.fillRect(cx - ROAD / 2 - 20, cy + s, 15, 9);   // west arm
          ctx.fillRect(cx + ROAD / 2 + 5, cy + s, 15, 9);    // east arm
        }
      }
    }

    // city blocks
    for (let by = 0; by < GRID; by++) {
      for (let bx = 0; bx < GRID; bx++) {
        const x = bx * PITCH + ROAD, y = by * PITCH + ROAD;
        if (x > x1 || y > y1 || x + BLOCK < x0 || y + BLOCK < y0) continue;
        if (x + BLOCK > DOCK.x && y + BLOCK > DOCK.y) continue;
        // sidewalk + gali ka farsh
        ctx.fillStyle = '#f7d7e3';
        ctx.fillRect(x, y, BLOCK, BLOCK);
        ctx.fillStyle = '#f3e9dd';
        ctx.fillRect(x + 5, y + 5, BLOCK - 10, BLOCK - 10);
      }
    }

    // --- special lots -------------------------------------------------
    if (this.showroom && this.showroom.x < x1 && this.showroom.y < y1 &&
        this.showroom.x + this.showroom.w > x0 && this.showroom.y + this.showroom.h > y0) {
      const s = this.showroom;
      ctx.fillStyle = '#efe3d3';
      ctx.fillRect(s.x + 8, s.y + 8, s.w - 16, s.h - 16);
      // parking bays
      ctx.strokeStyle = 'rgba(180,120,150,.35)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        const bx = s.x + 40 + i * 66;
        ctx.beginPath();
        ctx.moveTo(bx, s.y + 230);
        ctx.lineTo(bx, s.y + 292);
        ctx.stroke();
      }
      // buy pad
      const t = performance.now() / 420;
      for (const pad of this.pads) {
        ctx.fillStyle = 'rgba(74,212,201,' + (0.22 + Math.sin(t) * 0.1).toFixed(2) + ')';
        ctx.fillRect(pad.x, pad.y, pad.w, pad.h);
        ctx.strokeStyle = 'rgba(74,212,201,.85)';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 8]);
        ctx.lineDashOffset = -(pad.x + pad.y);
        ctx.strokeRect(pad.x, pad.y, pad.w, pad.h);
        ctx.setLineDash([]);
        ctx.lineDashOffset = 0;
      }
    }

    if (this.construction && this.construction.x < x1 && this.construction.y < y1 &&
        this.construction.x + this.construction.w > x0 && this.construction.y + this.construction.h > y0) {
      const s = this.construction;
      ctx.fillStyle = '#e6d6c0';
      ctx.fillRect(s.x + 8, s.y + 8, s.w - 16, s.h - 16);
      ctx.fillStyle = 'rgba(0,0,0,.14)';
      for (let i = 0; i < 6; i++) ctx.fillRect(s.x + 20 + i * 48, s.y + 20, 26, s.h - 40);
    }

    if (this.gas && this.gas.x < x1 && this.gas.y < y1 &&
        this.gas.x + this.gas.w > x0 && this.gas.y + this.gas.h > y0) {
      const s = this.gas;
      ctx.fillStyle = '#eee6d9';
      ctx.fillRect(s.x + 8, s.y + 8, s.w - 16, s.h - 16);
      ctx.strokeStyle = 'rgba(150,120,140,.22)';
      ctx.lineWidth = 2;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(s.x + 8, s.y + 8 + i * (s.h - 16) / 4);
        ctx.lineTo(s.x + s.w - 8, s.y + 8 + i * (s.h - 16) / 4);
        ctx.stroke();
      }
    }

    // parks
    for (const p of this.parks) {
      if (p.x > x1 || p.y > y1 || p.x + p.w < x0 || p.y + p.h < y0) continue;
      ctx.fillStyle = p.plaza ? '#efe4d4' : '#cfe2be';
      ctx.fillRect(p.x + 8, p.y + 8, p.w - 16, p.h - 16);
      if (p.plaza) {
        ctx.strokeStyle = 'rgba(160,120,140,.16)';
        ctx.lineWidth = 2;
        for (let i = 1; i < 5; i++) {
          ctx.beginPath();
          ctx.moveTo(p.x + 8, p.y + 8 + i * (p.h - 16) / 5);
          ctx.lineTo(p.x + p.w - 8, p.y + 8 + i * (p.h - 16) / 5);
          ctx.stroke();
        }
        // fountain
        const fx = PLAZA.x, fy = PLAZA.y;
        ctx.fillStyle = '#5a6066';
        ctx.beginPath(); ctx.arc(fx, fy, 30, 0, TAU); ctx.fill();
        ctx.fillStyle = '#1d4a5c';
        ctx.beginPath(); ctx.arc(fx, fy, 23, 0, TAU); ctx.fill();
        const ft = performance.now() / 600;
        ctx.strokeStyle = 'rgba(160,220,240,.45)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const r = 6 + ((ft + i * 0.5) % 1) * 17;
          ctx.beginPath(); ctx.arc(fx, fy, r, 0, TAU); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(200,240,255,.7)';
        ctx.beginPath(); ctx.arc(fx, fy, 4, 0, TAU); ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(0,0,0,.12)';
        for (let i = 0; i < 8; i++) {
          const gx = p.x + 20 + ((i * 71) % (p.w - 40));
          const gy = p.y + 20 + ((i * 113) % (p.h - 40));
          ctx.fillRect(gx, gy, 34, 22);
        }
      }
    }

    // water + pier
    if (this.water && DOCK.x < x1 && DOCK.y < y1) {
      const w = this.water;
      ctx.fillStyle = '#a7cbe8';
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.fillRect(w.x, w.y, w.w, 14);
      ctx.strokeStyle = 'rgba(255,255,255,.6)';
      ctx.lineWidth = 3;
      const t = performance.now() / 900;
      for (let i = 0; i < 16; i++) {
        const yy = w.y + 30 + i * 62;
        const off = Math.sin(t + i) * 10;
        ctx.beginPath();
        ctx.moveTo(w.x + 30 + off, yy);
        ctx.lineTo(w.x + 30 + off + 150, yy + 6);
        ctx.stroke();
      }
      // pier
      const p = this.pier;
      ctx.fillStyle = '#5a4732';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.strokeStyle = 'rgba(0,0,0,.28)';
      ctx.lineWidth = 2;
      for (let i = 0; i < p.w; i += 22) {
        ctx.beginPath();
        ctx.moveTo(p.x + i, p.y);
        ctx.lineTo(p.x + i, p.y + p.h);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,.10)';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + 4); ctx.lineTo(p.x + p.w, p.y + 4);
      ctx.moveTo(p.x, p.y + p.h - 4); ctx.lineTo(p.x + p.w, p.y + p.h - 4);
      ctx.stroke();
    }

    // buildings
    for (const b of this.buildings) {
      if (b.x > x1 || b.y > y1 || b.x + b.w < x0 || b.y + b.h < y0) continue;
      this.drawBuilding(ctx, b);
    }

    // trees
    for (const t of this.trees) {
      if (t.x < x0 - 40 || t.x > x1 + 40 || t.y < y0 - 40 || t.y > y1 + 40) continue;
      ctx.fillStyle = 'rgba(0,0,0,.28)';
      ctx.beginPath();
      ctx.ellipse(t.x + 5, t.y + 6, t.r * 0.95, t.r * 0.8, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = t.tone > 0.5 ? '#2f4d2c' : '#37572f';
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = t.tone > 0.5 ? '#3d6238' : '#456b39';
      ctx.beginPath();
      ctx.arc(t.x - t.r * 0.2, t.y - t.r * 0.25, t.r * 0.62, 0, TAU);
      ctx.fill();
    }

    // props
    for (const p of this.props) {
      if (p.x < x0 - 80 || p.x > x1 + 80 || p.y < y0 - 80 || p.y > y1 + 80) continue;
      this.drawProp(ctx, p);
    }

    // world border
    ctx.strokeStyle = 'rgba(0,0,0,.55)';
    ctx.lineWidth = 8;
    ctx.strokeRect(0, 0, WORLD_W, WORLD_H);
  },

  drawProp(ctx, p) {
    switch (p.kind) {
      case 'lamp':
        ctx.fillStyle = '#20262a';
        ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,220,140,.22)';
        ctx.beginPath(); ctx.arc(p.x, p.y, 16, 0, TAU); ctx.fill();
        break;
      case 'hydrant':
        ctx.fillStyle = '#a8352c';
        ctx.fillRect(p.x - 4, p.y - 6, 8, 12);
        ctx.fillStyle = '#c94a3d';
        ctx.fillRect(p.x - 5, p.y - 7, 10, 5);
        break;
      case 'bin':
        ctx.fillStyle = '#2b3338';
        ctx.fillRect(p.x - 7, p.y - 7, 14, 14);
        ctx.fillStyle = '#3f4a51';
        ctx.fillRect(p.x - 8, p.y - 9, 16, 4);
        break;
      case 'bench':
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = '#6b4a2f';
        ctx.fillRect(-16, -6, 32, 12);
        ctx.fillStyle = '#8a6234';
        ctx.fillRect(-16, -8, 32, 4);
        ctx.restore();
        break;
      case 'busstop':
        ctx.fillStyle = 'rgba(18,28,34,.85)';
        ctx.fillRect(p.x - 26, p.y - 14, 52, 28);
        ctx.strokeStyle = 'rgba(150,200,220,.5)';
        ctx.lineWidth = 2;
        ctx.strokeRect(p.x - 26, p.y - 14, 52, 28);
        ctx.fillStyle = '#ffd447';
        ctx.fillRect(p.x - 26, p.y - 20, 52, 5);
        break;
      case 'light': {
        ctx.fillStyle = '#1d2328';
        ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, TAU); ctx.fill();
        const phase = Math.floor(performance.now() / 2600) % 3;
        ctx.fillStyle = phase === 0 ? '#e8452c' : 'rgba(232,69,44,.18)';
        ctx.beginPath(); ctx.arc(p.x, p.y - 5, 3, 0, TAU); ctx.fill();
        ctx.fillStyle = phase === 1 ? '#ffd447' : 'rgba(255,212,71,.18)';
        ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, TAU); ctx.fill();
        ctx.fillStyle = phase === 2 ? '#57d44b' : 'rgba(87,212,75,.18)';
        ctx.beginPath(); ctx.arc(p.x, p.y + 5, 3, 0, TAU); ctx.fill();
        break;
      }
      case 'cart':
        ctx.fillStyle = 'rgba(0,0,0,.3)';
        ctx.fillRect(p.x - 17, p.y - 9, 36, 24);
        ctx.fillStyle = '#b8433a';
        ctx.fillRect(p.x - 18, p.y - 11, 36, 22);
        ctx.fillStyle = '#e8e2d4';
        ctx.fillRect(p.x - 18, p.y - 11, 36, 6);
        ctx.fillStyle = '#ffd447';
        ctx.beginPath(); ctx.arc(p.x, p.y + 3, 6, 0, TAU); ctx.fill();
        break;
      case 'atm':
        ctx.fillStyle = '#26303a';
        ctx.fillRect(p.x - 9, p.y - 12, 18, 24);
        ctx.fillStyle = '#4ad4c9';
        ctx.fillRect(p.x - 6, p.y - 9, 12, 7);
        break;
      case 'cone':
        ctx.fillStyle = '#e8662c';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 9);
        ctx.lineTo(p.x + 7, p.y + 7);
        ctx.lineTo(p.x - 7, p.y + 7);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f5f5f5';
        ctx.fillRect(p.x - 5, p.y - 1, 10, 3);
        break;
      case 'barrier':
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = '#d8d8d8';
        ctx.fillRect(-24, -5, 48, 10);
        ctx.fillStyle = '#e8452c';
        for (let i = -24; i < 24; i += 12) ctx.fillRect(i, -5, 6, 10);
        ctx.restore();
        break;
      case 'pump':
        ctx.fillStyle = '#2b3338';
        ctx.fillRect(p.x - 11, p.y - 16, 22, 32);
        ctx.fillStyle = '#57d44b';
        ctx.fillRect(p.x - 7, p.y - 12, 14, 8);
        break;
      case 'canopy':
        ctx.fillStyle = 'rgba(225,232,238,.13)';
        ctx.fillRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h);
        ctx.strokeStyle = 'rgba(225,232,238,.32)';
        ctx.lineWidth = 3;
        ctx.strokeRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h);
        break;
      case 'billboard':
        ctx.fillStyle = 'rgba(10,12,14,.92)';
        ctx.fillRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h);
        ctx.fillStyle = p.col || '#e8452c';
        ctx.fillRect(p.x - p.w / 2 + 4, p.y - p.h / 2 + 4, p.w - 8, p.h - 8);
        ctx.fillStyle = 'rgba(0,0,0,.4)';
        ctx.fillRect(p.x - p.w / 2 + 10, p.y + p.h / 2 - 11, p.w - 20, 4);
        break;
      case 'pillar':
        ctx.fillStyle = 'rgba(0,0,0,.32)';
        ctx.beginPath(); ctx.arc(p.x + 3, p.y + 4, 10, 0, TAU); ctx.fill();
        ctx.fillStyle = '#8d8f94';
        ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, TAU); ctx.fill();
        ctx.fillStyle = '#b6b8bd';
        ctx.beginPath(); ctx.arc(p.x - 2, p.y - 2, 5, 0, TAU); ctx.fill();
        break;
      case 'vaultdoor':
        ctx.fillStyle = '#2a2d33';
        ctx.fillRect(p.x - 30, p.y - 10, 60, 20);
        ctx.fillStyle = '#e8b52b';
        ctx.fillRect(p.x - 26, p.y - 6, 52, 12);
        ctx.fillStyle = '#8a6a12';
        for (let i = -20; i <= 20; i += 10) ctx.fillRect(p.x + i, p.y - 6, 3, 12);
        break;
      case 'crane':
        ctx.strokeStyle = '#e8b52b';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(p.x - 44, p.y);
        ctx.lineTo(p.x + 44, p.y);
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x, p.y - 26);
        ctx.stroke();
        ctx.fillStyle = '#e8b52b';
        ctx.fillRect(p.x - 5, p.y - 32, 10, 10);
        break;
      default:
        break;
    }
  },

  drawBuilding(ctx, b) {
    // drop shadow
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.fillRect(b.x + 7, b.y + 9, b.w, b.h);
    // body
    ctx.fillStyle = b.col;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    // roof inset
    const ins = Math.min(18, Math.min(b.w, b.h) * 0.12);
    ctx.fillStyle = b.roof;
    ctx.fillRect(b.x + ins, b.y + ins, b.w - ins * 2, b.h - ins * 2);

    if (b.bank) {
      // gold sign band + vault on the roof
      ctx.fillStyle = 'rgba(232,181,43,.85)';
      ctx.fillRect(b.x + b.w * 0.2, b.y + 14, b.w * 0.6, 16);
      ctx.fillStyle = '#2a2208';
      ctx.font = 'bold 11px "Arial Narrow", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CITY BANK', b.x + b.w / 2, b.y + 26);
      ctx.textAlign = 'left';
      const vx = b.x + b.w / 2, vy = b.y + b.h / 2;
      ctx.fillStyle = '#5b6068';
      ctx.beginPath(); ctx.arc(vx, vy, 34, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#9aa0a8';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(vx, vy, 26, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#c9ced6';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        ctx.lineTo(vx + Math.cos(a) * 26, vy + Math.sin(a) * 26);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,.07)';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
      return;
    }

    if (b.showroom) {
      // glass front facing the forecourt
      ctx.fillStyle = 'rgba(120,200,220,.22)';
      ctx.fillRect(b.x + 10, b.y + b.h - 46, b.w - 20, 36);
      ctx.strokeStyle = 'rgba(140,220,240,.45)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= 6; i++) {
        const gx = b.x + 12 + i * (b.w - 24) / 6;
        ctx.beginPath();
        ctx.moveTo(gx, b.y + b.h - 46);
        ctx.lineTo(gx, b.y + b.h - 10);
        ctx.stroke();
      }
      // neon sign
      const t = performance.now() / 500;
      ctx.fillStyle = 'rgba(74,212,201,' + (0.55 + Math.sin(t) * 0.22).toFixed(2) + ')';
      ctx.fillRect(b.x + b.w * 0.26, b.y + 18, b.w * 0.48, 18);
      ctx.fillStyle = '#07181a';
      ctx.font = 'bold 12px "Arial Narrow", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MOTO CITY', b.x + b.w / 2, b.y + 31);
      ctx.textAlign = 'left';
      return;
    }

    if (b.bare) {
      ctx.strokeStyle = 'rgba(25,22,18,.45)';
      ctx.lineWidth = 2;
      for (let i = 1; i < 4; i++) {
        const gy = b.y + (b.h / 4) * i;
        ctx.beginPath();
        ctx.moveTo(b.x, gy);
        ctx.lineTo(b.x + b.w, gy);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(0,0,0,.28)';
      ctx.fillRect(b.x, b.y, b.w, 9);
      return;
    }

    if (b.hospital) {
      ctx.fillStyle = '#d34a3c';
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      ctx.fillRect(cx - 9, cy - 30, 18, 60);
      ctx.fillRect(cx - 30, cy - 9, 60, 18);
      return;
    }

    // windows
    const wc = Math.max(2, Math.floor((b.w - ins * 2) / 42));
    const wr = Math.max(2, Math.floor((b.h - ins * 2) / 42));
    const gw = (b.w - ins * 2) / wc;
    const gh = (b.h - ins * 2) / wr;
    for (let i = 0; i < wc; i++) {
      for (let j = 0; j < wr; j++) {
        const lit = ((i * 7 + j * 13 + Math.floor(b.winOff * 100)) % 5) === 0;
        ctx.fillStyle = lit ? 'rgba(255,215,140,.55)' : 'rgba(150,180,200,.13)';
        ctx.fillRect(b.x + ins + i * gw + gw * 0.28, b.y + ins + j * gh + gh * 0.28, gw * 0.44, gh * 0.44);
      }
    }
    // roof edge highlight
    ctx.strokeStyle = 'rgba(255,255,255,.07)';
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
  }
};
