'use strict';

/* ------------------------------------------------------------------
   DOWNFALL CITY — main game loop
------------------------------------------------------------------- */

const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
const mini = document.getElementById('minimap');
const mctx = mini.getContext('2d');

// game start pe chunne wale players (user ki di hui tasveerein)
const CHARACTERS = [
  { name: 'REMAND DAKAIT', short: 'REMAND', img: 'assets/chars/ch1.webp', shirt: '#e2e0d8', skin: '#c98d5f', hair: '#241d18', cap: null, beard: true },
  { name: 'UZAIR BALOCH', short: 'UZAIR', img: 'assets/chars/ch2.webp', shirt: '#84896b', skin: '#b87a4a', hair: '#201a15', cap: '#20242c', beard: true },
  { name: 'BABA LADLA', short: 'LADLA', img: 'assets/chars/ch3.webp', shirt: '#c0392b', skin: '#b97e52', hair: '#191512', cap: '#b9a888', beard: true },
  { name: 'ASLAM CHAUDHARY', short: 'ASLAM', img: 'assets/chars/ch4.webp', shirt: '#f2f0e8', skin: '#a8683f', hair: '#241d1a', cap: null, beard: true }
];

// panch waqt ki azan (real clock ke hisaab se)
const PRAYERS = [
  { name: 'FAJR', h: 5, m: 0 },      // subah 5:00
  { name: 'ZUHR', h: 14, m: 0 },     // dopahar 2:00
  { name: 'ASR', h: 17, m: 0 },      // sham 5:00
  { name: 'MAGHRIB', h: 18, m: 30 }, // raat 6:30
  { name: 'ISHA', h: 21, m: 30 }     // raat 9:30
];

const Game = {
  state: 'menu',          // menu | play | paused | dead | win
  coop: true,
  control: 1,             // which player the keyboard is driving
  chars: [0, 1],          // character-select picks for P1 / P2
  intro: null,            // gate-opening animation state
  azanDemo: -1,           // game start wali azan
  azanTimer: 0,
  azanLast: '',
  player: null,
  player2: null,
  input2: { up: false, down: false, left: false, right: false, shift: false, shoot: false },
  p2Respawn: 0,
  bankRaid: 0,
  bankCooldown: 0,
  cars: [],
  racers: [],
  cops: [],
  peds: [],
  enemies: [],
  npcs: [],
  bullets: [],
  parts: [],
  input: { up: false, down: false, left: false, right: false, shift: false, shoot: false },
  mouse: { x: 0, y: 0, wx: 0, wy: 0, down: false },
  cam: { x: 0, y: 0, zoom: 1.15 },
  view: { w: 800, h: 600 },
  dpr: 1,
  shake: 0,
  wanted: 0,
  crimeTimer: 0,
  objective: '',
  missionTitle: '',
  marker: null,
  crate: null,
  missionDoneCount: 0,
  nextMissionTimer: 0,
  pendingMission: -1,
  timer: 0,
  failTimer: 0,
  failIdx: -1,
  nearPad: null,
  robProgress: 0,
  won: false,
  time: 0,
  hitFlash: 0,
  toastT: 0,
  lastMoney: -1,
  lastWanted: -1,
  lastHp: -1,
  lastHp2: -1,
  touch: { active: false, aimTouch: false, mag: 0, angle: 0, firing: false },

  /* ---------------- setup ---------------- */

  init() {
    World.generate();
    this.player = new Player(1, CHARACTERS[this.chars[0]]);
    this.player.input = this.input;
    this.player2 = new Player(2, CHARACTERS[this.chars[1]]);
    this.player2.input = this.input2;
    this.spawnTraffic(20);
    this.spawnPeds(24);
    this.spawnParkedCars();
    this.spawnShowroomBikes();
    this.bindInput();
    this.setCoop(true);
    Touch.init();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.centerCam();
    requestAnimationFrame(t => this.loop(t));
  },

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth, h = window.innerHeight;
    cv.width = Math.floor(w * this.dpr);
    cv.height = Math.floor(h * this.dpr);
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
    this.view.w = w;
    this.view.h = h;
    document.body.classList.toggle('compact', w <= 860 || (this.touch.active && Math.min(w, h) <= 1024));
    document.body.classList.toggle('short', h <= 460);
  },

  bindInput() {
    // WASD *and* arrow keys both drive whichever player you picked
    const moveKeys = {
      KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
      ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right'
    };
    const SHOOT = { Space: 1, Slash: 1, Numpad0: 1 };
    const ENTER = { KeyE: 1, Period: 1, NumpadDecimal: 1 };

    window.addEventListener('keydown', e => {
      const inp = this.inputFor();
      if (moveKeys[e.code]) { inp[moveKeys[e.code]] = true; e.preventDefault(); }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') inp.shift = true;
      if (SHOOT[e.code]) { inp.shoot = true; e.preventDefault(); }
      if (ENTER[e.code]) this.toggleCar(this.active());
      if (e.code === 'Digit1') this.setControl(1);
      if (e.code === 'Digit2') this.setControl(2);
      if (e.code === 'KeyP') this.setCoop(!this.coop);
      if (e.code === 'Escape') this.togglePause();
    });
    window.addEventListener('keyup', e => {
      if (moveKeys[e.code]) {
        if (this.input[moveKeys[e.code]] !== undefined) this.input[moveKeys[e.code]] = false;
        if (this.input2[moveKeys[e.code]] !== undefined) this.input2[moveKeys[e.code]] = false;
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { this.input.shift = false; this.input2.shift = false; }
      if (SHOOT[e.code]) { this.input.shoot = false; this.input2.shoot = false; }
    });
    window.addEventListener('blur', () => {
      for (const inp of [this.input, this.input2]) {
        inp.up = inp.down = inp.left = inp.right = false;
        inp.shift = false;
        inp.shoot = false;
      }
      this.mouse.down = false;
    });

    cv.addEventListener('mousemove', e => {
      const r = cv.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
    });
    cv.addEventListener('mousedown', e => {
      if (e.button === 0) { this.mouse.down = true; Sfx.resume(); }
    });
    window.addEventListener('mouseup', e => { if (e.button === 0) this.mouse.down = false; });
    cv.addEventListener('contextmenu', e => e.preventDefault());
  },

  start() {
    Sfx.stopAzan();
    Sfx.resume();
    this.state = 'play';
    document.body.classList.add('playing');
    document.getElementById('menu').classList.add('hidden');
    document.getElementById('dead').classList.add('hidden');
    document.getElementById('win').classList.add('hidden');
    document.getElementById('pause').classList.add('hidden');
    this.player = new Player(1, CHARACTERS[this.chars[0]]);
    this.player.input = this.input;
    this.player2 = new Player(2, CHARACTERS[this.chars[1]]);
    this.player2.input = this.input2;
    this.p2Respawn = 0;
    this.bankRaid = 0;
    this.bankCooldown = 0;
    this.cars.forEach(c => { c.driven = false; c.driver = null; c.ai = c.ai || 'parked'; });
    Missions.active = null;
    Missions.phase = 0;
    this.missionDoneCount = 0;
    this.won = false;
    this.wanted = 0;
    this.crimeTimer = 0;
    this.clearCops();
    this.enemies.length = 0;
    this.npcs.length = 0;
    this.bullets.length = 0;
    this.parts.length = 0;
    this.crate = null;
    this.marker = null;
    this.nextMissionTimer = 0;
    this.pendingMission = -1;
    this.timer = 0;
    this.failTimer = 0;
    this.failIdx = -1;
    this.robProgress = 0;
    this.clearRacers();
    this.cars.length = 0;
    this.cops.length = 0;
    this.spawnTraffic(24);
    this.spawnPeds(24);
    this.spawnParkedCars();
    this.spawnShowroomBikes();
    this.lastMoney = this.lastHp = this.lastWanted = -1;
    // gate ke andar se player bahar nikalta hai, phir mission 1 shuru
    this.intro = { t: 0, open: 0, x: ROAD_CENTERS[3] - 60, y: ROAD_CENTERS[3] };
    this.azanDemo = 4.6;
    this.azanTimer = 0;
    this.player.x = this.intro.x - 40;
    this.player.y = this.intro.y;
    this.intro.p2x = this.intro.x - 82;
    this.intro.p2y = this.intro.y + 46;
    if (this.player2) { this.player2.x = this.intro.p2x; this.player2.y = this.intro.p2y; }
    this.centerCam();
    this.updateHud();
    this.toast('KARACHI THEFT AUTO');
  },

  togglePause() {
    if (this.state === 'play') {
      this.state = 'paused';
      Sfx.stopAzan();
      document.body.classList.remove('playing');
      document.getElementById('pause').classList.remove('hidden');
    } else if (this.state === 'paused') {
      this.state = 'play';
      document.body.classList.add('playing');
      document.getElementById('pause').classList.add('hidden');
    }
  },

  centerCam() {
    const p = this.player;
    this.cam.x = p.x - this.view.w / this.cam.zoom / 2;
    this.cam.y = p.y - this.view.h / this.cam.zoom / 2;
  },

  // where each player actually is (car position when driving)
  posOf(p) {
    return p.inCar ? { x: p.car.x, y: p.car.y } : { x: p.x, y: p.y };
  },

  players() {
    if (!this.coop || !this.player2) return [this.player];
    return [this.player, this.player2];
  },

  // the player the keyboard drives right now
  active() {
    return this.control === 2 && this.coop && this.player2 ? this.player2 : this.player;
  },

  // both players keep their own input object; keys are routed into the active one
  inputFor() {
    const p = this.active();
    return (p && p.input) || this.input;
  },

  setControl(n) {
    if (n === 2 && (!this.coop || !this.player2)) return;
    this.control = n;
    // clear stale key state on both so nothing sticks
    for (const inp of [this.input, this.input2]) {
      inp.up = inp.down = inp.left = inp.right = inp.shift = inp.shoot = false;
    }
    document.body.classList.toggle('ctl2', n === 2);
    this.toast('PLAYER ' + n);
  },

  setCoop(on) {
    this.coop = !!on;
    if (!this.coop && this.control === 2) this.setControl(1);
    document.body.classList.toggle('coop', this.coop);
    if (!this.coop && this.player2 && this.player2.inCar) {
      const car = this.player2.car;
      car.driven = false;
      car.driver = null;
      car.ai = 'parked';
      this.player2.inCar = null;
      this.player2.car = null;
    }
    this.toast(this.coop ? '2 PLAYER MODE' : '1 PLAYER MODE');
    this.updateHud();
  },

  // which player an NPC should go after
  nearestPlayer(x, y) {
    let best = this.player, bd = Infinity;
    for (const pl of this.players()) {
      if (pl.dead) continue;
      const at = this.posOf(pl);
      const d = dist(x, y, at.x, at.y);
      if (d < bd) { bd = d; best = pl; }
    }
    return best;
  },

  // run a mission check for player 1, then player 2 (co-op credits either)
  phaseDone(ph) {
    if (ph.check()) return true;
    const q = this.player2;
    if (!q || q.dead) return false;
    const orig = this.player;
    this.player = q;
    let ok = false;
    try { ok = ph.check(); } catch (e) { ok = false; }
    this.player = orig;
    return ok;
  },

  /* ---------------- spawning ---------------- */

  spawnOneTraffic(minDist) {
    const p = this.player;
    const pt = World.randomRoadPoint(p.x, p.y, minDist || 620);
    const onBike = Math.random() < 0.32;
    const v = onBike
      ? new Vehicle(pt.x, pt.y, pt.angle, {
        ai: 'traffic', type: 'bike',
        color: pick(['#c9a227', '#d94f2b', '#2f6ea8', '#3f4a55', '#8b8f96', '#4a7d5c']),
        maxSpeed: rand(260, 360),
        cruise: rand(120, 210)
      })
      : new Vehicle(pt.x, pt.y, pt.angle, {
        ai: 'traffic',
        color: pick(['#b8433a', '#2f6ea8', '#c9a227', '#4a7d5c', '#8b8f96', '#6b4a8a', '#c96a2e', '#3f4a55']),
        roof: pick(['#e8e2d4', '#cfd8dd', '#2a3038']),
        maxSpeed: rand(200, 300),
        cruise: rand(90, 170)
      });
    this.cars.push(v);
    return v;
  },

  spawnTraffic(n) {
    let guard = 0;
    while (this.cars.filter(c => c.ai === 'traffic' && !c.dead).length < n && guard++ < 300) {
      this.spawnOneTraffic(380);
    }
  },

  spawnParkedCars() {
    const spots = [
      { x: ROAD_CENTERS[3] + 30, y: ROAD_CENTERS[3] - 150, angle: -Math.PI / 2 },
      { x: ROAD_CENTERS[3] - 30, y: ROAD_CENTERS[3] + 150, angle: Math.PI / 2 },
      { x: ROAD_CENTERS[3] + 150, y: ROAD_CENTERS[3] + 30, angle: 0 }
    ];
    for (const s of spots) {
      if (World.solidAt(s.x, s.y)) continue;
      const v = new Vehicle(s.x, s.y, s.angle, {
        ai: 'parked',
        color: pick(['#c9a227', '#2f6ea8', '#b8433a', '#4a7d5c']),
        roof: '#e8e2d4',
        maxSpeed: 340
      });
      this.cars.push(v);
    }
  },

  spawnShowroomBikes() {
    const pad = World.pads[0];
    if (!pad) return;
    const sx = pad.x + pad.w / 2;
    const sy = pad.y + pad.h / 2;
    // two demo bikes on show + one on the buy pad
    const spots = [
      { x: sx, y: sy, col: '#4ad4c9' },
      { x: World.showroom.x + 86, y: World.showroom.y + 250, col: '#e8452c' },
      { x: World.showroom.x + 152, y: World.showroom.y + 250, col: '#ffd447' }
    ];
    for (const s of spots) {
      const v = new Vehicle(s.x, s.y, -Math.PI / 2, {
        ai: 'parked', type: 'bike', color: s.col, maxSpeed: 420
      });
      v.display = true;
      this.cars.push(v);
    }
  },

  spawnCop(behind) {
    const p = this.nearestPlayer(this.player.x, this.player.y);
    const px = p.inCar ? p.car.x : p.x;
    const py = p.inCar ? p.car.y : p.y;

    let pt = null;
    if (behind) {
      // drop the cruiser on the road just behind the player
      const a = p.inCar ? p.car.angle : p.aim + Math.PI;
      const bx = clamp(px - Math.cos(a) * 430, 60, WORLD_W - 60);
      const by = clamp(py - Math.sin(a) * 430, 60, WORLD_H - 60);
      const rp = World.nearestRoadPoint(bx, by);
      if (rp && !World.solidAt(rp.x, rp.y) && dist(rp.x, rp.y, px, py) > 170) {
        pt = { x: rp.x, y: rp.y, angle: angleTo(rp.x, rp.y, px, py) };
      }
    }
    if (!pt) pt = World.randomRoadPoint(px, py, 520);
    const cop = new Vehicle(pt.x, pt.y, pt.angle, {
      ai: 'cop', cop: true, color: '#1d2c4a', roof: '#dfe6ee',
      maxSpeed: 400, hp: 140, w: 68, h: 33
    });
    this.cops.push(cop);
    this.cars.push(cop);
  },

  clearCops() {
    for (const c of this.cops) {
      const i = this.cars.indexOf(c);
      if (i >= 0) this.cars.splice(i, 1);
    }
    this.cops.length = 0;
  },

  spawnPeds(n) {
    const p = this.player;
    let guard = 0;
    while (this.peds.filter(x => !x.dead).length < n && guard++ < 400) {
      const pt = World.randomRoadPoint(p.x, p.y, 180);
      if (World.solidAt(pt.x, pt.y)) continue;
      this.peds.push(new Ped(pt.x, pt.y));
    }
  },

  spawnNpc(x, y) {
    this.npcs.push({ x, y, angle: rand(0, TAU), col: '#c9a227' });
  },

  /* ---------------- actions ---------------- */

  toggleCar(who) {
    if (this.state !== 'play') return;
    const p = who || this.player;
    if (p.dead) return;

    if (p.inCar) {
      const car = p.car;
      car.driven = false;
      car.driver = null;
      car.ai = 'parked';
      car.speed *= 0.2;
      // step out on the left side
      const sx = car.x + Math.cos(car.angle + Math.PI / 2) * 42;
      const sy = car.y + Math.sin(car.angle + Math.PI / 2) * 42;
      let tx = sx, ty = sy;
      if (World.solidAt(tx, ty)) {
        tx = car.x - Math.cos(car.angle + Math.PI / 2) * 42;
        ty = car.y - Math.sin(car.angle + Math.PI / 2) * 42;
      }
      if (World.solidAt(tx, ty)) { tx = car.x; ty = car.y + 44; }
      p.x = clamp(tx, 20, WORLD_W - 20);
      p.y = clamp(ty, 20, WORLD_H - 20);
      p.inCar = null;
      p.car = null;
      Sfx.hit();
      return;
    }

    // find the closest free car
    let best = null, bd = 95;
    for (const c of this.cars) {
      if (c.dead || c.driven) continue;
      const d = dist(p.x, p.y, c.x, c.y);
      if (d < bd) { bd = d; best = c; }
    }
    if (!best) return;

    // showroom bikes are paid for, not hotwired
    if (best.display && !best.owned) {
      this.buyVehicle(best, p);
      return;
    }

    best.driven = true;
    best.driver = p;
    best.ai = null;
    p.inCar = best;
    p.car = best;
    Sfx.pickup();

    // a civilian car is somebody's car — the cops come looking
    if (best.cop) {
      this.toast('POLICE GAADI!');
      this.setWanted(Math.max(this.wanted, 2), true);
      this.spawnPursuit(2);
    } else if (!best.owned && !best.stolen) {
      best.stolen = true;
      // story missions hand you the car — only free-roam theft brings heat
      if (!Missions.active) this.carTheft();
    }
  },

  carTheft() {
    const stars = clamp(this.wanted + 1, 1, 3);
    this.setWanted(stars, true);
    this.toast('GAADI CHORI — POLICE PEECHE!');
    Sfx.siren(true);
    this.spawnPursuit(stars >= 2 ? 2 : 1);
  },

  // put cruisers on the road behind the player, already chasing
  spawnPursuit(n) {
    for (let i = 0; i < n; i++) this.spawnCop(true);
  },

  buyVehicle(v, who) {
    const p = who || this.player;
    const price = 500;
    if (p.money >= price) {
      this.addMoney(-price);
      v.owned = true;
      v.ai = null;
      v.driven = true;
      v.driver = p;
      p.inCar = v;
      p.car = v;
      Sfx.pickup();
      Sfx.missionDone();
      this.toast('BIKE KHARID LI  -$' + price);
    } else {
      this.addMoney(0);
      Sfx.hit();
      this.toast('PAISE NAHI HAIN ($' + price + ')');
    }
  },

  clearRacers() {
    if (!this.racers || !this.racers.length) { this.racers = []; return; }
    for (const r of this.racers) {
      const i = this.cars.indexOf(r);
      if (i >= 0) this.cars.splice(i, 1);
    }
    this.racers.length = 0;
  },

  /* angle the gun should point at (mouse on desktop, auto-aim on touch) */
  aimAngleFor(x, y) {
    if (!this.touch.aimTouch) return angleTo(x, y, this.mouse.wx, this.mouse.wy);

    let best = null, bd = 700;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = dist(x, y, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    }
    for (const c of this.cops) {
      if (c.dead || c === this.player.car) continue;
      const d = dist(x, y, c.x, c.y);
      if (d < bd) { bd = d; best = c; }
    }
    if (best) return angleTo(x, y, best.x, best.y);
    if (this.touch.mag > 0.2) return this.touch.angle;
    return this.player ? this.player.aim : 0;
  },

  playerShoot(who) {
    const p = who || this.player;
    let x, y, a;
    if (p.inCar) {
      const c = p.car;
      const driven = !this.active || this.active() === p;
      a = driven ? this.aimAngleFor(c.x, c.y) : this.autoAim(c.x, c.y, c.angle);
      x = c.x + Math.cos(a) * 30;
      y = c.y + Math.sin(a) * 30;
      p.fireCd = 0.22;
    } else {
      a = p.aim;
      x = p.x + Math.cos(a) * 20;
      y = p.y + Math.sin(a) * 20;
    }
    p.gunShow = 1.1;   // pistol appears while firing, then holsters again
    this.bullets.push(new Bullet(x, y, a + rand(-0.03, 0.03), 900, 'player', 14));
    this.muzzle(x, y, a);
    Sfx.shot();
  },

  /* player 2 has no mouse — lock onto the nearest threat */
  autoAim(x, y, fallback) {
    let best = null, bd = 620;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = dist(x, y, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    }
    for (const c of this.cops) {
      if (c.dead) continue;
      const d = dist(x, y, c.x, c.y);
      if (d < bd) { bd = d; best = c; }
    }
    if (best) return angleTo(x, y, best.x, best.y);
    return fallback != null ? fallback : this.player.aim;
  },

  copShoot(x, y, tx, ty) {
    const a = angleTo(x, y, tx, ty) + rand(-0.14, 0.14);
    this.bullets.push(new Bullet(x + Math.cos(a) * 22, y + Math.sin(a) * 22, a, 680, 'cop', 8));
    this.muzzle(x + Math.cos(a) * 22, y + Math.sin(a) * 22, a);
    Sfx.shot();
  },

  setWanted(n, instant) {
    const was = this.wanted;
    this.wanted = clamp(n, 0, 5);
    this.crimeTimer = 22;
    if (this.wanted > was) this.toast('WANTED ' + '★'.repeat(this.wanted));
    Sfx.siren(this.wanted > 0);
  },

  addMoney(n) {
    this.player.money += n;
  },

  // how fast a hold-to-rob action fills up, per frame step
  robRate() {
    return 0.022;
  },

  toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('on');
    this.toastT = 2.2;
  },

  /* ---------------- particles ---------------- */

  sparks(x, y) {
    for (let i = 0; i < 4; i++) {
      this.parts.push(new Particle(x, y, rand(-90, 90), rand(-90, 90), rand(0.15, 0.35), '#ffd98a', 2));
    }
  },
  muzzle(x, y, a) {
    for (let i = 0; i < 5; i++) {
      const sp = rand(60, 260);
      const ang = a + rand(-0.4, 0.4);
      this.parts.push(new Particle(x, y, Math.cos(ang) * sp, Math.sin(ang) * sp, rand(0.06, 0.16), '#fff3b0', 2.5));
    }
  },
  smoke(x, y, n) {
    for (let i = 0; i < (n || 1); i++) {
      this.parts.push(new Particle(x + rand(-8, 8), y + rand(-8, 8), rand(-16, 16), rand(-34, -10), rand(0.6, 1.2), 'rgba(90,90,90,.75)', rand(5, 11)));
    }
  },
  blood(x, y) {
    for (let i = 0; i < 10; i++) {
      this.parts.push(new Particle(x, y, rand(-120, 120), rand(-120, 120), rand(0.25, 0.6), '#8c1c1c', rand(2, 4)));
    }
  },
  explode(x, y) {
    this.shake = Math.max(this.shake, 16);
    Sfx.crash();
    for (let i = 0; i < 34; i++) {
      const a = rand(0, TAU), sp = rand(40, 320);
      this.parts.push(new Particle(x, y, Math.cos(a) * sp, Math.sin(a) * sp, rand(0.3, 0.9),
        pick(['#ffcf5a', '#ff7a2e', '#ff3b1f', '#6b6b6b']), rand(3, 8)));
    }
    // damage everything nearby
    const p = this.player;
    for (const pl of this.players()) {
      if (!pl.dead && dist(x, y, pl.x, pl.y) < 130) pl.hurt(38);
    }
    for (const c of this.cars) if (!c.dead && dist(x, y, c.x, c.y) < 120) c.damage(70);
    for (const e of this.enemies) if (!e.dead && dist(x, y, e.x, e.y) < 120) e.hurt(70);
    for (const pd of this.peds) if (!pd.dead && dist(x, y, pd.x, pd.y) < 110) pd.dead = true;
  },

  /* ---------------- mission helpers ---------------- */

  ejectFromCar(car) {
    const p = this.players().find(pl => pl.inCar === car);
    if (!p) return;
    car.driver = null;
    p.inCar = null;
    p.car = null;
    let tx = car.x, ty = car.y + 52;
    if (World.solidAt(tx, ty)) { tx = car.x - 52; ty = car.y; }
    p.x = clamp(tx, 20, WORLD_W - 20);
    p.y = clamp(ty, 20, WORLD_H - 20);
    p.hurt(14);
    p.knock(rand(-120, 120), rand(-120, 120));
  },

  /* free-roam bank job: stand at the vault door on foot and hammer it */
  updateBankRaid(dt) {
    if (this.bankCooldown > 0) { this.bankCooldown -= dt; this.bankRaid = 0; return; }
    if (Missions.active && Missions.active.id === 'm5') { this.bankRaid = 0; return; }

    const door = BANK.door;
    let shooter = null;
    for (const pl of this.players()) {
      if (pl.dead || pl.inCar) continue;
      if (dist(pl.x, pl.y, door.x, door.y + 20) > 105) continue;
      const inp = pl.input || this.input;
      const driven = !this.active || this.active() === pl;
      if (inp.shoot || (driven && this.mouse.down)) { shooter = pl; break; }
    }

    if (!shooter) {
      this.bankRaid = Math.max(0, this.bankRaid - dt * 0.6);
      if (this.bankRaid <= 0.02) this.bankRaid = 0;
      return;
    }

    this.bankRaid = Math.min(1, this.bankRaid + dt * 0.16);
    this.robProgress = this.bankRaid;
    if (this.bankRaid >= 1) {
      this.bankRaid = 0;
      this.robProgress = 0;
      this.bankCooldown = 45;
      this.addMoney(2500);
      this.setWanted(3, true);
      this.spawnPursuit(2);
      Sfx.missionDone();
      this.toast('BANK LOOT +$2500');
    }
  },

  playerDied(who) {
    if (this.state !== 'play') return;
    const victim = who || this.player;
    if (victim.id === 2) {
      this.p2Respawn = 4;
      this.toast('P2 DOWN');
      return;
    }
    this.state = 'dead';
    document.body.classList.remove('playing');
    this.input.up = this.input.down = this.input.left = this.input.right = false;
    this.input.shoot = false;
    document.getElementById('dead').classList.remove('hidden');
    Sfx.stopSiren();
    this.shake = 14;
    this.blood(this.player.x, this.player.y);
  },

  respawn() {
    const p = this.player;
    if (p.car) { p.car.driven = false; p.car.ai = 'parked'; p.car = null; }
    p.dead = false;
    p.hp = p.maxHp;
    p.inCar = null;
    p.x = ROAD_CENTERS[0] + 45;
    p.y = ROAD_CENTERS[1] + 40;
    p.money = Math.max(0, p.money - 100);
    this.wanted = 0;
    this.crimeTimer = 0;
    this.clearCops();
    Sfx.siren(false);
    this.enemies.length = 0;
    this.crate = null;
    this.marker = null;
    if (this.player2) {
      this.player2.dead = false;
      this.player2.hp = this.player2.maxHp;
      this.player2.inCar = null;
      this.player2.car = null;
      this.player2.x = ROAD_CENTERS[0] + 95;
      this.player2.y = ROAD_CENTERS[1] + 40;
      this.p2Respawn = 0;
    }
    document.getElementById('dead').classList.add('hidden');
    this.state = 'play';
    document.body.classList.add('playing');
    this.centerCam();
    if (Missions.active) {
      const idx = Missions.index;
      Missions.active = null;
      Missions.start(idx);
    }
    this.toast('HOSPITAL BILL -$100');
  },

  showWin() {
    this.state = 'win';
    document.body.classList.remove('playing');
    document.getElementById('win').classList.remove('hidden');
    Sfx.stopSiren();
  },

  /* ---------------- update ---------------- */

  update(dt) {
    this.time += dt;
    if (this.toastT > 0) {
      this.toastT -= dt;
      if (this.toastT <= 0) document.getElementById('toast').classList.remove('on');
    }

    if (this.state !== 'play') {
      // keep the world alive-ish but frozen
      return;
    }

    const p = this.player;

    // mouse -> world
    this.mouse.wx = this.cam.x + this.mouse.x / this.cam.zoom;
    this.mouse.wy = this.cam.y + this.mouse.y / this.cam.zoom;

    // drive-by shooting (both players)
    for (const pl of this.players()) {
      if (!pl.inCar || pl.dead) continue;
      const inp = pl.input || this.input;
      const driven = !this.active || this.active() === pl;
      if ((inp.shoot || (driven && this.mouse.down)) && pl.fireCd <= 0) this.playerShoot(pl);
    }

    if (this.intro) {
      this.updateIntro(dt);
    } else {
      p.update(dt);
      if (this.player2 && this.coop) this.player2.update(dt);
    }
    // the un-driven partner just coasts to a stop
    if (this.player2 && this.coop && this.control === 2) {
      this.input.up = this.input.down = this.input.left = this.input.right = false;
    }

    // co-op partner respawn
    if (this.player2 && this.coop && this.player2.dead) {
      if (this.p2Respawn <= 0) this.p2Respawn = 4;
      this.p2Respawn -= dt;
      if (this.p2Respawn <= 0) {
        const q = this.player2;
        const at = this.posOf(this.player);
        q.dead = false;
        q.hp = q.maxHp;
        q.x = clamp(at.x + 34, 20, WORLD_W - 20);
        q.y = clamp(at.y + 34, 20, WORLD_H - 20);
        q.inCar = null;
        q.car = null;
        this.toast('P2 WAPAS AA GAYA');
      }
    }

    // free-roam bank robbery (the mission has its own version)
    this.updateBankRaid(dt);

    for (const c of this.cars) c.update(dt);
    for (const pd of this.peds) pd.update(dt);
    for (const e of this.enemies) e.update(dt);

    // vehicle vs vehicle collisions
    this.vehicleCollisions(dt);

    // bullets
    for (const b of this.bullets) {
      b.update(dt);
      if (b.dead) continue;
      if (b.owner === 'player') {
        for (const e of this.enemies) {
          if (!e.dead && dist(b.x, b.y, e.x, e.y) < 18) { e.hurt(b.dmg); b.dead = true; this.blood(b.x, b.y); break; }
        }
        if (b.dead) continue;
        for (const c of this.cops) {
          if (!c.dead && dist(b.x, b.y, c.x, c.y) < 34) {
            c.damage(b.dmg);
            b.dead = true;
            this.sparks(b.x, b.y);
            this.setWanted(Math.max(this.wanted, 3), true);
            break;
          }
        }
        if (b.dead) continue;
        for (const pd of this.peds) {
          if (!pd.dead && dist(b.x, b.y, pd.x, pd.y) < 15) {
            pd.dead = true; b.dead = true; this.blood(b.x, b.y);
            this.setWanted(Math.max(this.wanted, 2), true);
            break;
          }
        }
      } else {
        // cop / gangster bullets hit either player
        let hit = false;
        for (const pl of this.players()) {
          if (pl.dead) continue;
          if (pl.inCar && pl.car && !pl.car.dead) {
            if (dist(b.x, b.y, pl.car.x, pl.car.y) < 30) { pl.car.damage(b.dmg * 0.8); b.dead = true; this.sparks(b.x, b.y); hit = true; break; }
          } else if (dist(b.x, b.y, pl.x, pl.y) < 15) {
            pl.hurt(b.dmg); b.dead = true; hit = true; break;
          }
        }
        if (hit) continue;
      }
    }
    this.bullets = this.bullets.filter(b => !b.dead);

    // particles
    for (const q of this.parts) q.update(dt);
    if (this.parts.length > 500) this.parts.splice(0, this.parts.length - 500);
    this.parts = this.parts.filter(q => q.life > 0);

    // wanted decay
    if (this.wanted > 0) {
      this.crimeTimer -= dt;
      if (this.crimeTimer <= 0) {
        this.wanted--;
        this.crimeTimer = this.wanted > 0 ? 14 : 0;
        if (this.wanted === 0) { Sfx.siren(false); this.toast('HEAT COOL DOWN'); }
        else this.toast('WANTED ' + '★'.repeat(this.wanted));
      }
    }
    Sfx.siren(this.wanted > 0);

    // police spawning
    const wantCops = Math.min(this.wanted, 4);
    if (this.cops.length < wantCops && Math.random() < dt * 1.6) this.spawnCop();
    if (this.wanted === 0 && this.cops.length) {
      for (const c of this.cops) {
        if (dist(c.x, c.y, p.x, p.y) > 1500) c.dead = true;
      }
      this.cops = this.cops.filter(c => !c.dead);
      if (this.cops.length === 0) this.clearCops();
    }

    // mission timer
    if (this.timer > 0) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = 0;
        if (Missions.active) { this.toast('TIME UP'); Missions.fail(); }
      }
    }
    if (this.failTimer > 0) {
      this.failTimer -= dt;
      if (this.failTimer <= 0 && this.failIdx >= 0) {
        const idx = this.failIdx;
        this.failIdx = -1;
        Missions.start(idx);
      }
    }

    // keep traffic near the player
    const px = p.inCar ? p.car.x : p.x;
    const py = p.inCar ? p.car.y : p.y;
    let traffic = 0;
    for (const c of this.cars) {
      if (c.ai === 'traffic' && !c.dead) {
        traffic++;
        if (dist(c.x, c.y, px, py) > 1900) c.dead = true;
      }
    }
    if (traffic < 16 && Math.random() < dt * 2) this.spawnOneTraffic(900);
    this.cars = this.cars.filter(c => !(c.dead && c !== p.car));
    this.cops = this.cops.filter(c => !c.dead);

    // pedestrians
    let alivePeds = this.peds.filter(x => !x.dead).length;
    if (alivePeds < 26 && Math.random() < dt * 3) {
      const pt = World.randomRoadPoint(px, py, 300);
      if (!World.solidAt(pt.x, pt.y)) this.peds.push(new Ped(pt.x, pt.y));
    }
    this.peds = this.peds.filter(x => dist(x.x, x.y, px, py) < 2200);

    // missions
    Missions.update(dt);
    if (this.nextMissionTimer > 0) {
      this.nextMissionTimer -= dt;
      if (this.nextMissionTimer <= 0 && this.pendingMission >= 0) {
        const idx = this.pendingMission;
        this.pendingMission = -1;
        if (idx < Missions.list.length) Missions.start(idx);
        else Missions.allDone();
      }
    }

    // camera — frame both players while they are close, otherwise follow
    // the player you actually picked (so a parked partner never drags the view)
    const act = this.active() || p;
    let fx = act.inCar ? act.car.x : act.x;
    let fy = act.inCar ? act.car.y : act.y;
    let spread = 0;
    const q2 = this.coop ? this.player2 : null;
    if (q2 && !q2.dead) {
      const qx = q2.inCar ? q2.car.x : q2.x;
      const qy = q2.inCar ? q2.car.y : q2.y;
      const d = dist(fx, fy, qx, qy);
      if (d < 820) {
        spread = d;
        fx = (fx + qx) / 2;
        fy = (fy + qy) / 2;
      }
    }
    const baseZoom = act.inCar ? 0.95 : 1.18;
    const zoomTarget = clamp(baseZoom - spread / 2600, 0.72, baseZoom);
    this.cam.zoom = lerp(this.cam.zoom, zoomTarget, dt * 3);
    const cx = fx - this.view.w / this.cam.zoom / 2;
    const cy = fy - this.view.h / this.cam.zoom / 2;
    this.cam.x = lerp(this.cam.x, cx, dt * 7);
    this.cam.y = lerp(this.cam.y, cy, dt * 7);
    this.cam.x = clamp(this.cam.x, 0, Math.max(0, WORLD_W - this.view.w / this.cam.zoom));
    this.cam.y = clamp(this.cam.y, 0, Math.max(0, WORLD_H - this.view.h / this.cam.zoom));

    // shake dies out completely — otherwise the road keeps shivering
    this.shake *= 0.86;
    if (this.shake < 0.3) this.shake = 0;
    this.hitFlash = Math.max(0, this.hitFlash - dt * 2.5);
    if (p.hurtFlash > 0) this.hitFlash = Math.max(this.hitFlash, p.hurtFlash);
    if (this.player2 && this.player2.hurtFlash > 0) this.hitFlash = Math.max(this.hitFlash, this.player2.hurtFlash * 0.8);

    this.updateAzan(dt);
    this.updateHud();
  },

  vehicleCollisions(dt) {
    const pl = this.player;
    for (let i = 0; i < this.cars.length; i++) {
      const a = this.cars[i];
      if (a.dead) continue;
      for (let j = i + 1; j < this.cars.length; j++) {
        const b = this.cars[j];
        if (b.dead) continue;
        const d = dist(a.x, a.y, b.x, b.y);
        const min = 46;
        if (d < min && d > 0.01) {
          const nx = (a.x - b.x) / d, ny = (a.y - b.y) / d;
          const push = (min - d) * 0.5;
          a.x += nx * push; a.y += ny * push;
          b.x -= nx * push; b.y -= ny * push;
          const rel = Math.abs(a.speed - b.speed);
          if (rel > 120) {
            if (a.driven) { a.damage(rel * 0.05); this.shake = Math.max(this.shake, 5); Sfx.crash(); }
            if (b.driven) { b.damage(rel * 0.05); this.shake = Math.max(this.shake, 5); Sfx.crash(); }
          }
          a.speed *= 0.9; b.speed *= 0.9;
        }
      }
    }
    // players on foot pushed by cars
    for (const pl of this.players()) {
      if (pl.inCar || pl.dead) continue;
      for (const c of this.cars) {
        if (c.dead) continue;
        const d = dist(pl.x, pl.y, c.x, c.y);
        if (d < 40 && d > 0.01) {
          const nx = (pl.x - c.x) / d, ny = (pl.y - c.y) / d;
          pl.x += nx * (40 - d); pl.y += ny * (40 - d);
        }
      }
    }
  },

  updateHud() {
    const p = this.player;
    if (p.money !== this.lastMoney) {
      document.getElementById('money').textContent = fmtMoney(p.money);
      this.lastMoney = p.money;
    }
    const q2 = this.coop ? this.player2 : null;
    if (q2) {
      const hp2 = q2.dead ? 0 : Math.round((q2.hp / q2.maxHp) * 100);
      if (hp2 !== this.lastHp2) {
        const el = document.getElementById('hp2-bar');
        if (el) {
          el.style.width = Math.max(0, hp2) + '%';
          el.style.background = hp2 > 50
            ? 'linear-gradient(90deg,#2f8f6a,#4ad4c9)'
            : 'linear-gradient(90deg,#c0392b,#e8452c)';
        }
        this.lastHp2 = hp2;
      }
    }

    const hp = Math.round((p.hp / p.maxHp) * 100);
    if (hp !== this.lastHp) {
      document.getElementById('hp-bar').style.width = Math.max(0, hp) + '%';
      document.getElementById('hp-bar').style.background = hp > 50
        ? 'linear-gradient(90deg,#57d44b,#9df05f)'
        : hp > 25 ? 'linear-gradient(90deg,#e8b52b,#ffd447)' : 'linear-gradient(90deg,#c0392b,#e8452c)';
      this.lastHp = hp;
    }
    if (this.wanted !== this.lastWanted) {
      const el = document.getElementById('stars');
      el.textContent = this.wanted > 0 ? '★'.repeat(this.wanted) + '☆'.repeat(5 - this.wanted) : '';
      this.lastWanted = this.wanted;
    }

    // showroom pad prompt
    this.nearPad = null;
    if (!p.inCar) {
      for (const pad of World.pads) {
        if (p.x > pad.x - 40 && p.x < pad.x + pad.w + 40 && p.y > pad.y - 40 && p.y < pad.y + pad.h + 60) {
          this.nearPad = pad;
          break;
        }
      }
    }

    const title = document.getElementById('obj-title');
    const text = document.getElementById('obj-text');
    const m = Missions.active;
    if (m) {
      title.textContent = (Missions.index + 1) + '/' + Missions.list.length + '  ' + m.name;
      const ph = m.phases[Missions.phase];
      let t = ph ? ph.text : '';
      if (this.touch.active) t = t.replace('(E dabao', '(CAR dabao');
      text.textContent = t;
    } else {
      title.textContent = this.won ? 'CITY IS YOURS' : 'KARACHI THEFT AUTO';
      if (!this.won && this.missionDoneCount > 0) title.textContent = 'KARACHI THEFT AUTO  ' + this.missionDoneCount + '/' + Missions.list.length;
      text.textContent = this.objective || '';
    }

    // contextual hint
    const hint = document.getElementById('hint');
    let near = false;
    if (!p.inCar) {
      for (const c of this.cars) if (!c.dead && dist(p.x, p.y, c.x, c.y) < 95) { near = true; break; }
    }
    const atVault = !p.inCar && !p.dead && dist(p.x, p.y, BANK.door.x, BANK.door.y + 20) < 105;
    let h = '';
    if (atVault && (!Missions.active || Missions.active.id !== 'm5')) h = 'FIRE hold — vault todo (bank loot)';
    else
    if (this.touch.active) {
      const cb = document.getElementById('btn-car');
      if (cb) cb.classList.toggle('near', p.inCar || near || !!this.nearPad);
    } else if (p.inCar) h = 'E — utro';
    else if (this.nearPad) h = 'E — bike kharido ($' + this.nearPad.price + ') / chori karo';
    else if (near) h = 'E — gaadi me chadho';
    if (h && hint.textContent !== h) hint.textContent = h;
    hint.classList.toggle('on', !!h);

    // mission timer readout
    const tl = document.getElementById('obj-timer');
    if (tl) {
      if (this.robProgress > 0.02) {
        tl.textContent = 'VAULT ' + Math.round(this.robProgress * 100) + '%';
      } else if (this.timer > 0) {
        tl.textContent = '00:' + (this.timer < 10 ? '0' : '') + Math.ceil(this.timer);
      } else if (Missions.active && Missions.active.phases[Missions.phase] && Missions.active.phases[Missions.phase].time) {
        tl.textContent = '—';
      } else {
        tl.textContent = '';
      }
    }

    // distance to marker
    const dl = document.getElementById('dist-label');
    if (this.marker) {
      const px = p.inCar ? p.car.x : p.x, py = p.inCar ? p.car.y : p.y;
      const d = Math.round(dist(px, py, this.marker.x, this.marker.y));
      dl.textContent = d > 1000 ? (d / 1000).toFixed(1) + ' km' : d + ' m';
    } else {
      dl.textContent = '';
    }
  },

  /* ---------------- render ---------------- */

  loop(t) {
    const now = t / 1000;
    const dt = Math.min(0.05, now - (this._last || now));
    this._last = now;
    this.update(dt);
    this.render();
    this.drawMinimap();
    requestAnimationFrame(tt => this.loop(tt));
  },

  /* ---------------- azan ---------------- */

  currentPrayerName() {
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    let name = 'ISHA';
    for (const p of PRAYERS) if (mins >= p.h * 60 + p.m) name = p.name;
    return mins < PRAYERS[0].h * 60 ? 'FAJR' : name;
  },

  // agla waqt aur us ka time
  nextPrayer() {
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    for (const p of PRAYERS) {
      const at = p.h * 60 + p.m;
      if (at > mins) return { p: p, at: at, nextDay: false };
    }
    const f = PRAYERS[0];
    return { p: f, at: f.h * 60, nextDay: true };
  },

  // chhota timer: agli azan ka naam, waqt aur countdown
  updateAzanLabel() {
    const el = document.getElementById('azan-timer');
    if (!el) return;
    const np = this.nextPrayer();
    const now = new Date();
    const cur = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    let left = np.at - cur + (np.nextDay ? 1440 : 0);
    if (left < 0) left = 0;
    const total = Math.round(left * 60);
    const hh = Math.floor(total / 3600);
    const mm = Math.floor((total % 3600) / 60);
    const ss = total % 60;
    const pad = n => (n < 10 ? '0' : '') + n;
    const h12 = np.p.h > 12 ? np.p.h - 12 : np.p.h;
    const ampm = np.p.h < 12 ? 'AM' : 'PM';
    el.textContent = 'AZAN ' + np.p.name + ' ' + h12 + ':' + pad(np.p.m) + ' ' + ampm
      + '  —  ' + hh + ':' + pad(mm) + ':' + pad(ss);
  },

  playAzan(name) {
    if (this.state !== 'play' || Sfx.azanMuted) return;
    Sfx.resume();
    Sfx.azan();
    this.toast('AZAN — ' + name);
  },

  // menu ka AZAN ON/OFF button
  paintAzanBtn() {
    const b = document.getElementById('btn-azan');
    if (b) b.textContent = 'AZAN: ' + (Sfx.azanMuted ? 'OFF' : 'ON');
  },

  updateAzan(dt) {
    this.azanLabelT = (this.azanLabelT || 0) + dt;
    if (this.azanLabelT >= 0.25) {
      this.azanLabelT = 0;
      this.updateAzanLabel();
    }
    // game shuru hone par ek azan (awaaz sunne ke liye)
    if (this.azanDemo > 0) {
      this.azanDemo -= dt;
      if (this.azanDemo <= 0) {
        this.azanDemo = -1;
        this.playAzan(this.currentPrayerName());
      }
    }
    // panch waqt: har waqt ke 2 minute andar ek dafa
    this.azanTimer -= dt;
    if (this.azanTimer > 0) return;
    this.azanTimer = 20;
    const now = new Date();
    const day = now.toDateString();
    const mins = now.getHours() * 60 + now.getMinutes();
    for (const p of PRAYERS) {
      const diff = mins - (p.h * 60 + p.m);
      if (diff >= 0 && diff < 2) {
        const key = day + p.name;
        if (this.azanLast !== key) {
          this.azanLast = key;
          this.playAzan(p.name);
        }
      }
    }
  },

  /* ---------------- character select + gate intro ---------------- */

  buildCharPicker() {
    const build = (slot, el) => {
      if (!el) return;
      el.innerHTML = '';
      CHARACTERS.forEach((c, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pick' + (this.chars[slot] === i ? ' on' : '');
        b.innerHTML = '<img src="' + c.img + '" alt="' + c.name + '"><span>' + (c.short || c.name) + '</span>';
        b.addEventListener('click', () => {
          this.chars[slot] = i;
          this.buildCharPicker();
          Sfx.pickup();
        });
        el.appendChild(b);
      });
    };
    build(0, document.getElementById('list1'));
    build(1, document.getElementById('list2'));
  },

  updateIntro(dt) {
    const g = this.intro;
    g.t += dt;
    // gate khulta hai 0.9s ke baad
    g.open = clamp((g.t - 0.9) / 1.1, 0, 1);
    const p = this.player;
    p.angle = 0;
    p.aim = 0;
    if (g.t > 2.1) {
      const k = clamp((g.t - 2.1) / 1.7, 0, 1);
      p.x = g.x - 40 + k * 150;
      p.walkPhase += dt * 9;
      p.moving = true;
      if (this.player2) {
        this.player2.x = p.x - 44;
        this.player2.y = p.y + 46;
        this.player2.angle = 0;
        this.player2.walkPhase += dt * 8;
        this.player2.moving = true;
      }
    } else {
      p.x = g.x - 40;
      p.walkPhase = 0;
      p.moving = false;
    }
    p.y = g.y;
    this.cam.x = lerp(this.cam.x, p.x - this.view.w / this.cam.zoom / 2, dt * 4);
    this.cam.y = lerp(this.cam.y, p.y - this.view.h / this.cam.zoom / 2, dt * 4);
    if (g.t >= 3.9) {
      p.moving = false;
      this.intro = null;
      if (this.state === 'play') Missions.start(0);
    }
  },

  drawGate(ctx) {
    const g = this.intro;
    if (!g) return;
    const open = g.open;
    ctx.save();
    // compound ki deewar
    ctx.fillStyle = '#e3cfc0';
    ctx.fillRect(g.x - 9, g.y - 212, 18, 146);
    ctx.fillRect(g.x - 9, g.y + 66, 18, 146);
    ctx.strokeStyle = 'rgba(150,110,100,.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(g.x - 9, g.y - 212, 18, 146);
    ctx.strokeRect(g.x - 9, g.y + 66, 18, 146);
    // do motte pillars
    ctx.fillStyle = '#b98f7c';
    ctx.fillRect(g.x - 16, g.y - 78, 32, 22);
    ctx.fillRect(g.x - 16, g.y + 56, 32, 22);
    // sliding gate leaves + slats
    const slide = open * 54;
    ctx.fillStyle = '#9aa1a8';
    ctx.fillRect(g.x - 10, g.y - 56 - slide, 20, 56);
    ctx.fillRect(g.x - 10, g.y + slide, 20, 56);
    ctx.strokeStyle = 'rgba(55,60,66,.55)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(g.x - 10, g.y - 56 - slide + i * 11);
      ctx.lineTo(g.x + 10, g.y - 56 - slide + i * 11);
      ctx.moveTo(g.x - 10, g.y + slide + i * 11);
      ctx.lineTo(g.x + 10, g.y + slide + i * 11);
      ctx.stroke();
    }
    // lamps: band = laal, khula = hara
    ctx.fillStyle = open > 0.95 ? '#3fbf63' : '#e8452c';
    ctx.beginPath(); ctx.arc(g.x, g.y - 84, 5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(g.x, g.y + 84, 5, 0, TAU); ctx.fill();
    ctx.restore();
  },

  render() {
    const cam = this.cam, z = cam.zoom, dpr = this.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = '#14181a';
    ctx.fillRect(0, 0, cv.width, cv.height);

    // only shake for real impacts, and snap the camera to whole pixels
    const sh = this.shake > 0.3 ? this.shake : 0;
    const sx = sh ? rand(-sh, sh) : 0;
    const sy = sh ? rand(-sh, sh) : 0;
    // snap the world translation to whole device pixels so the road never shimmers
    const tx = Math.round((-cam.x + sx) * z * dpr);
    const ty = Math.round((-cam.y + sy) * z * dpr);

    ctx.setTransform(dpr * z, 0, 0, dpr * z, tx, ty);

    const view = { w: this.view.w / z, h: this.view.h / z };
    World.draw(ctx, cam, view);
    World.drawLandmarks(ctx, cam, view);
    if (this.intro) this.drawGate(ctx);

    // mission marker on the ground
    if (this.marker) {
      const m = this.marker;
      const pulse = 1 + Math.sin(this.time * 4) * 0.12;
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#ffd447';
      ctx.beginPath();
      ctx.arc(m.x, m.y, 46 * pulse, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#ffd447';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 46 * pulse, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 70, this.time % 2, this.time % 2 + 1.4);
      ctx.stroke();
      ctx.restore();
    }

    // mission crate
    if (this.crate) {
      const c = this.crate;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.fillStyle = 'rgba(0,0,0,.4)';
      ctx.fillRect(-16, -12, 34, 28);
      ctx.fillStyle = '#8a6234';
      ctx.fillRect(-18, -15, 36, 30);
      ctx.strokeStyle = '#5c3f1f';
      ctx.lineWidth = 3;
      ctx.strokeRect(-18, -15, 36, 30);
      ctx.beginPath();
      ctx.moveTo(-18, -15); ctx.lineTo(18, 15);
      ctx.moveTo(18, -15); ctx.lineTo(-18, 15);
      ctx.stroke();
      ctx.restore();
    }

    // static npcs
    for (const n of this.npcs) {
      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.fillStyle = 'rgba(0,0,0,.3)';
      ctx.beginPath(); ctx.ellipse(2, 3, 11, 8, 0, 0, TAU); ctx.fill();
      ctx.rotate(n.angle);
      ctx.fillStyle = n.col;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-7, -6, 14, 12, 4); else ctx.rect(-7, -6, 14, 12);
      ctx.fill();
      ctx.fillStyle = '#d8ab84';
      ctx.beginPath(); ctx.arc(3, 0, 4.5, 0, TAU); ctx.fill();
      ctx.restore();
    }

    // depth-sorted actors
    // showroom pad label
    for (const pad of World.pads) {
      const cx = pad.x + pad.w / 2, cy = pad.y + pad.h / 2;
      ctx.save();
      ctx.fillStyle = 'rgba(74,212,201,.95)';
      ctx.font = 'bold 15px "Arial Narrow", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MOTO CITY', cx, pad.y - 16);
      ctx.font = 'bold 13px "Arial Narrow", Arial, sans-serif';
      ctx.fillStyle = '#ffd447';
      ctx.fillText('$' + pad.price, cx, pad.y - 2);
      ctx.textAlign = 'left';
      ctx.restore();
    }

    const drawables = [];
    for (const c of this.cars) if (!c.dead || c === this.player.car || c === (this.player2 && this.player2.car)) drawables.push(c);
    for (const pd of this.peds) drawables.push(pd);
    for (const e of this.enemies) drawables.push(e);
    for (const pl of this.players()) if (!pl.inCar && !pl.dead) drawables.push(pl);
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw(ctx);

    for (const b of this.bullets) b.draw(ctx);
    for (const q of this.parts) q.draw(ctx);

    // screen-space overlays
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // damage vignette
    if (this.hitFlash > 0 || (this.player.hp < 30 && !this.player.dead)) {
      const a = Math.max(this.hitFlash * 0.55, this.player.hp < 30 ? 0.18 + Math.sin(this.time * 6) * 0.06 : 0);
      const g = ctx.createRadialGradient(this.view.w / 2, this.view.h / 2, Math.min(this.view.w, this.view.h) * 0.25,
        this.view.w / 2, this.view.h / 2, Math.max(this.view.w, this.view.h) * 0.72);
      g.addColorStop(0, 'rgba(160,0,0,0)');
      g.addColorStop(1, 'rgba(160,0,0,' + a.toFixed(3) + ')');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.view.w, this.view.h);
    }

    // crosshair (mouse) / reticle (touch auto-aim)
    const act = this.active() || this.player;
    if (this.state === 'play' && (this.touch.aimTouch || !act.inCar)) {
      let mx = this.mouse.x, my = this.mouse.y;
      if (this.touch.aimTouch) {
        const p = act;
        const wx = p.inCar ? p.car.x : p.x;
        const wy = p.inCar ? p.car.y : p.y;
        const a = p.inCar ? this.aimAngleFor(wx, wy) : p.aim;
        mx = (wx + Math.cos(a) * 120 - this.cam.x) * this.cam.zoom;
        my = (wy + Math.sin(a) * 120 - this.cam.y) * this.cam.zoom;
      }
      ctx.strokeStyle = 'rgba(255,255,255,.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(mx, my, 9, 0, TAU);
      ctx.moveTo(mx - 15, my); ctx.lineTo(mx - 5, my);
      ctx.moveTo(mx + 5, my); ctx.lineTo(mx + 15, my);
      ctx.moveTo(mx, my - 15); ctx.lineTo(mx, my - 5);
      ctx.moveTo(mx, my + 5); ctx.lineTo(mx, my + 15);
      ctx.stroke();
    }

    // off-screen mission arrow
    if (this.marker && this.state === 'play') {
      const m = this.marker;
      const sx2 = (m.x - this.cam.x) * this.cam.zoom;
      const sy2 = (m.y - this.cam.y) * this.cam.zoom;
      const pad = 60;
      if (sx2 < pad || sy2 < pad || sx2 > this.view.w - pad || sy2 > this.view.h - pad) {
        const cx = this.view.w / 2, cy = this.view.h / 2;
        const a = Math.atan2(sy2 - cy, sx2 - cx);
        const rx = Math.min(cx - pad, Math.abs(Math.cos(a)) > 0.001 ? Math.abs((cx - pad) / Math.cos(a)) : Infinity);
        const ry = Math.min(cy - pad, Math.abs(Math.sin(a)) > 0.001 ? Math.abs((cy - pad) / Math.sin(a)) : Infinity);
        const rr = Math.min(rx, ry);
        const ax = cx + Math.cos(a) * rr, ay = cy + Math.sin(a) * rr;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(a);
        ctx.fillStyle = '#ffd447';
        ctx.beginPath();
        ctx.moveTo(16, 0); ctx.lineTo(-10, -11); ctx.lineTo(-4, 0); ctx.lineTo(-10, 11);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  },

  drawMinimap() {
    const w = mini.width, h = mini.height;
    const s = w / WORLD_W;
    mctx.clearRect(0, 0, w, h);
    mctx.fillStyle = '#1b2126';
    mctx.fillRect(0, 0, w, h);

    // roads
    mctx.fillStyle = '#2f353a';
    for (let k = 0; k <= GRID; k++) {
      const c = ROAD_CENTERS[k] * s;
      mctx.fillRect(c - (ROAD / 2) * s, 0, ROAD * s, h);
      mctx.fillRect(0, c - (ROAD / 2) * s, w, ROAD * s);
    }
    // water
    mctx.fillStyle = '#173847';
    mctx.fillRect(DOCK.x * s, DOCK.y * s, DOCK.w * s, DOCK.h * s);

    // buildings
    mctx.fillStyle = '#464e55';
    for (const b of World.buildings) {
      mctx.fillRect(b.x * s, b.y * s, Math.max(1, b.w * s), Math.max(1, b.h * s));
    }
    // parks
    mctx.fillStyle = '#2f4a2c';
    for (const p of World.parks) mctx.fillRect(p.x * s, p.y * s, p.w * s, p.h * s);

    // showroom
    if (World.showroom) {
      mctx.fillStyle = '#1f6f74';
      mctx.fillRect(World.showroom.x * s, World.showroom.y * s, World.showroom.w * s, World.showroom.h * s);
    }

    // race rivals
    mctx.fillStyle = '#4ad4c9';
    for (const r of this.racers) if (!r.dead) mctx.fillRect(r.x * s - 2, r.y * s - 2, 4, 4);

    // enemies
    mctx.fillStyle = '#ff6b4a';
    for (const e of this.enemies) if (!e.dead) mctx.fillRect(e.x * s - 2, e.y * s - 2, 4, 4);
    // cops
    mctx.fillStyle = '#5aa0ff';
    for (const c of this.cops) if (!c.dead) mctx.fillRect(c.x * s - 2, c.y * s - 2, 4, 4);

    // marker
    if (this.marker) {
      mctx.strokeStyle = '#ffd447';
      mctx.lineWidth = 2;
      mctx.beginPath();
      mctx.arc(this.marker.x * s, this.marker.y * s, 5, 0, TAU);
      mctx.stroke();
    }

    // player 2
    const q = this.player2;
    if (q && !q.dead) {
      mctx.fillStyle = '#4ad4c9';
      mctx.beginPath();
      mctx.arc((q.inCar ? q.car.x : q.x) * s, (q.inCar ? q.car.y : q.y) * s, 3, 0, TAU);
      mctx.fill();
    }

    // player
    const p = this.player;
    const px = (p.inCar ? p.car.x : p.x) * s;
    const py = (p.inCar ? p.car.y : p.y) * s;
    mctx.fillStyle = '#8ee36b';
    mctx.beginPath();
    mctx.arc(px, py, 3.5, 0, TAU);
    mctx.fill();
    mctx.strokeStyle = 'rgba(142,227,107,.5)';
    mctx.lineWidth = 1;
    mctx.beginPath();
    mctx.arc(px, py, 7, 0, TAU);
    mctx.stroke();

    // frame
    mctx.strokeStyle = 'rgba(255,255,255,.15)';
    mctx.lineWidth = 1;
    mctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  }
};

/* ---------------- boot ---------------- */

window.addEventListener('load', () => {
  Game.init();
  Game.buildCharPicker();
  document.getElementById('btn-start').addEventListener('click', () => Game.start());
  const coopBtn = document.getElementById('btn-coop');
  if (coopBtn) {
    const paint = () => { coopBtn.textContent = '2 PLAYER: ' + (Game.coop ? 'ON' : 'OFF'); };
    paint();
    coopBtn.addEventListener('click', () => { Game.setCoop(!Game.coop); paint(); });
    setInterval(paint, 400);
  }
  document.getElementById('btn-resume').addEventListener('click', () => Game.togglePause());
  document.getElementById('btn-retry').addEventListener('click', () => Game.respawn());
  document.getElementById('btn-win').addEventListener('click', () => Game.start());

  // azan on/off (menu)
  try { Sfx.azanMuted = localStorage.getItem('azanMuted') === '1'; } catch (e) { /* ignore */ }
  Game.paintAzanBtn();
  const azanBtn = document.getElementById('btn-azan');
  if (azanBtn) {
    azanBtn.addEventListener('click', () => {
      Sfx.azanMuted = !Sfx.azanMuted;
      if (Sfx.azanMuted) Sfx.stopAzan();
      Game.paintAzanBtn();
      try { localStorage.setItem('azanMuted', Sfx.azanMuted ? '1' : '0'); } catch (e) { /* ignore */ }
    });
  }

  // pause / tab chhupne / game band par azan rok do
  document.addEventListener('visibilitychange', () => { if (document.hidden) Sfx.stopAzan(); });
  window.addEventListener('pagehide', () => Sfx.stopAzan());
  window.addEventListener('beforeunload', () => Sfx.stopAzan());

  // PWA: install button + offline cache
  const installBtn = document.getElementById('btn-install');
  let promptEvt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    promptEvt = e;
    installBtn.hidden = false;
  });
  installBtn.addEventListener('click', async () => {
    if (!promptEvt) return;
    promptEvt.prompt();
    await promptEvt.userChoice.catch(() => {});
    promptEvt = null;
    installBtn.hidden = true;
  });
  window.addEventListener('appinstalled', () => { installBtn.hidden = true; });
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
});
