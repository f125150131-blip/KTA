'use strict';

/* ------------------------------------------------------------------
   Gangsters used as mission targets
------------------------------------------------------------------- */
class Gangster {
  constructor(x, y, boss) {
    this.x = x; this.y = y;
    this.angle = rand(0, TAU);
    this.hp = boss ? 160 : 70;
    this.maxHp = this.hp;
    this.radius = 13;
    this.speed = boss ? 110 : 95;
    this.dead = false;
    this.boss = !!boss;
    this.shootTimer = rand(0.5, 1.8);
    this.flash = 0;
    this.wander = rand(0, TAU);
  }

  hurt(d) {
    this.hp -= d;
    this.flash = 0.12;
    if (this.hp <= 0 && !this.dead) {
      this.dead = true;
      Game.blood(this.x, this.y);
      Game.addMoney(this.boss ? 400 : 60);
      if (this.boss) Game.toast('BOSS DOWN');
    }
  }

  update(dt) {
    if (this.dead) return;
    this.flash = Math.max(0, this.flash - dt);
    const p = Game.nearestPlayer(this.x, this.y);
    const px = p.inCar ? p.car.x : p.x;
    const py = p.inCar ? p.car.y : p.y;
    const d = dist(this.x, this.y, px, py);

    if (d < 460) {
      this.angle = angleTo(this.x, this.y, px, py);
      const keep = this.boss ? 160 : 210;
      const move = d > keep ? 1 : (d < keep - 70 ? -1 : 0);
      this.x += Math.cos(this.angle) * this.speed * move * dt;
      this.y += Math.sin(this.angle) * this.speed * move * dt;

      this.shootTimer -= dt;
      if (this.shootTimer <= 0 && d < 430) {
        this.shootTimer = this.boss ? rand(0.45, 0.9) : rand(0.9, 1.7);
        const a = this.angle + rand(-0.11, 0.11);
        Game.bullets.push(new Bullet(this.x + Math.cos(a) * 16, this.y + Math.sin(a) * 16, a, 620, 'cop', 7));
        Sfx.shot();
      }
    } else {
      this.wander += rand(-1, 1) * dt;
      this.x += Math.cos(this.wander) * 22 * dt;
      this.y += Math.sin(this.wander) * 22 * dt;
    }
    World.collide(this, this.radius);
  }

  draw(ctx) {
    if (this.dead) {
      ctx.fillStyle = 'rgba(110,18,18,.5)';
      ctx.beginPath(); ctx.ellipse(this.x, this.y, 17, 12, this.angle, 0, TAU); ctx.fill();
      return;
    }
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath(); ctx.ellipse(2, 4, 13, 10, 0, 0, TAU); ctx.fill();
    ctx.rotate(this.angle);
    ctx.fillStyle = this.flash > 0 ? '#fff' : (this.boss ? '#7a1f2b' : '#4a2530');
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-7, -8, 15, 16, 5); else ctx.rect(-7, -8, 15, 16);
    ctx.fill();
    ctx.fillStyle = '#d8ab84';
    ctx.beginPath(); ctx.arc(4, 0, 5.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#20262b';
    ctx.fillRect(7, -2, 14, 4);
    if (this.boss) {
      ctx.fillStyle = '#ffd447';
      ctx.beginPath(); ctx.arc(0, -9, 3, 0, TAU); ctx.fill();
    }
    ctx.restore();

    // health bar
    if (this.hp < this.maxHp) {
      const w = 34;
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      ctx.fillRect(this.x - w / 2, this.y - 28, w, 5);
      ctx.fillStyle = this.boss ? '#ff5a3c' : '#ff8a5c';
      ctx.fillRect(this.x - w / 2, this.y - 28, w * (this.hp / this.maxHp), 5);
    }
  }
}

/* ------------------------------------------------------------------
   Street race route (used by mission 6)
------------------------------------------------------------------- */
const RACE_CPS = [
  { x: ROAD_CENTERS[1] + 40, y: ROAD_CENTERS[1] },
  { x: ROAD_CENTERS[5] - 40, y: ROAD_CENTERS[1] },
  { x: ROAD_CENTERS[5], y: ROAD_CENTERS[5] },
  { x: ROAD_CENTERS[2], y: ROAD_CENTERS[5] + 40 }
];

/* ------------------------------------------------------------------
   Mission definitions
   A mission = list of phases. Each phase has text, an optional marker,
   optional `time` limit and a check() that returns true when done.
------------------------------------------------------------------- */
const Missions = {
  list: [
    {
      id: 'm1',
      name: 'PEHLI SAUDI',
      brief: 'Ek gaadi churao aur docks pe pahuncha do. Simple kaam, simple paisa.',
      reward: 300,
      phases: [
        {
          text: 'Koi bhi gaadi churao (E dabao paas jaake)',
          check: () => !!Game.player.inCar
        },
        {
          text: 'Gaadi leke Docks pe pahuncho',
          marker: () => ({ x: PIER.x + 60, y: PIER.y + PIER.h / 2 }),
          check: () => {
            const p = Game.player;
            if (!p.inCar) return false;
            return dist(p.car.x, p.car.y, PIER.x + 60, PIER.y + PIER.h / 2) < 70;
          },
          onStart: () => {
            // a buyer waits at the pier
            Game.spawnNpc(PIER.x + 40, PIER.y + PIER.h / 2 - 50, 'buyer');
          }
        }
      ]
    },

    {
      id: 'm2',
      name: 'DOCKS PE DEAL',
      brief: 'Buyer ne paisa nahi diya. Uske gunde wahan hain — sabko khatam karo aur maal uthao.',
      reward: 750,
      phases: [
        {
          text: 'Docks pe jao aur gunde khatam karo',
          marker: () => ({ x: PIER.x + 70, y: PIER.y + PIER.h / 2 }),
          onStart: () => {
            const bx = PIER.x + 80, by = PIER.y + PIER.h / 2;
            for (let i = 0; i < 4; i++) {
              const a = i / 4 * TAU;
              Game.enemies.push(new Gangster(bx + Math.cos(a) * 90, by + Math.sin(a) * 70, false));
            }
          },
          check: () => Game.enemies.filter(e => !e.dead).length === 0
        },
        {
          text: 'Maal (crate) uthao',
          onStart: () => { Game.crate = { x: PIER.x + 80, y: PIER.y + PIER.h / 2 }; },
          marker: () => Game.crate || { x: PIER.x + 80, y: PIER.y + PIER.h / 2 },
          check: () => {
            const p = Game.player;
            if (!Game.crate) return true;
            const px = p.inCar ? p.car.x : p.x, py = p.inCar ? p.car.y : p.y;
            if (dist(px, py, Game.crate.x, Game.crate.y) < 55) {
              Game.crate = null;
              Game.toast('MAAL MIL GAYA');
              Sfx.pickup();
              return true;
            }
            return false;
          }
        },
        {
          text: 'Maal safe house pahunchao',
          marker: () => ({ x: ROAD_CENTERS[1] + 35, y: ROAD_CENTERS[1] + 35 }),
          check: () => {
            const p = Game.player;
            const px = p.inCar ? p.car.x : p.x, py = p.inCar ? p.car.y : p.y;
            return dist(px, py, ROAD_CENTERS[1] + 35, ROAD_CENTERS[1] + 35) < 80;
          }
        }
      ]
    },

    {
      id: 'm3',
      name: 'POLICE HEAT',
      brief: 'Tumhari gaadi pe police ko report mil gaya. Package chhupa ke nikal jao — ya bhaag ke.',
      reward: 1500,
      phases: [
        {
          text: 'Package pick karo (warehouse)',
          marker: () => ({ x: ROAD_CENTERS[6] + 40, y: ROAD_CENTERS[2] }),
          onStart: () => {
            Game.setWanted(2, true);
          },
          check: () => {
            const p = Game.player;
            const px = p.inCar ? p.car.x : p.x, py = p.inCar ? p.car.y : p.y;
            return dist(px, py, ROAD_CENTERS[6] + 40, ROAD_CENTERS[2]) < 70;
          }
        },
        {
          text: 'Police se bachke garage pahuncho',
          marker: () => ({ x: ROAD_CENTERS[0] + 40, y: ROAD_CENTERS[4] + 30 }),
          check: () => {
            const p = Game.player;
            const px = p.inCar ? p.car.x : p.x, py = p.inCar ? p.car.y : p.y;
            return dist(px, py, ROAD_CENTERS[0] + 40, ROAD_CENTERS[4] + 30) < 80;
          }
        }
      ]
    },

    {
      id: 'm4',
      name: 'BOSS KA DIN',
      brief: 'Boss plaza mein baitha hai apne guards ke saath. Aaj hisaab barabar hoga.',
      reward: 4000,
      phases: [
        {
          text: 'Plaza jao aur boss ke guards girao',
          marker: () => ({ x: PLAZA.x, y: PLAZA.y }),
          onStart: () => {
            const cx = PLAZA.x, cy = PLAZA.y;
            for (let i = 0; i < 6; i++) {
              const a = i / 6 * TAU;
              Game.enemies.push(new Gangster(cx + Math.cos(a) * 118, cy + Math.sin(a) * 118, false));
            }
            Game.enemies.push(new Gangster(cx + 96, cy + 96, true));
            Game.setWanted(1, true);
          },
          check: () => Game.enemies.filter(e => !e.dead).length === 0
        },
        {
          text: 'Paisa leke bhaago (hospital tak)',
          marker: () => ({ x: ROAD_CENTERS[0] + 40, y: ROAD_CENTERS[1] }),
          check: () => {
            const p = Game.player;
            const px = p.inCar ? p.car.x : p.x, py = p.inCar ? p.car.y : p.y;
            return dist(px, py, ROAD_CENTERS[0] + 40, ROAD_CENTERS[1]) < 90;
          }
        }
      ]
    },

    {
      id: 'm5',
      name: 'BANK HEIST',
      brief: 'CITY BANK ka vault khulega — par door todne me waqt lagega aur alarm baj jaayega.',
      reward: 5000,
      phases: [
        {
          text: 'Bank pahuncho aur guard sanbhalo',
          marker: () => ({ x: BANK.door.x, y: BANK.door.y + 40 }),
          onStart: () => {
            Game.enemies.push(new Gangster(BANK.door.x - 60, BANK.door.y + 60, false));
            Game.enemies.push(new Gangster(BANK.door.x + 60, BANK.door.y + 60, false));
            Game.enemies.push(new Gangster(BANK.door.x, BANK.door.y + 90, false));
          },
          check: () => {
            const p = Game.player;
            const px = p.inCar ? p.car.x : p.x, py = p.inCar ? p.car.y : p.y;
            return dist(px, py, BANK.door.x, BANK.door.y + 40) < 110 && Game.enemies.filter(e => !e.dead).length === 0;
          }
        },
        {
          text: 'Vault todo — door pe khade raho (F / FIRE hold)',
          time: 60,
          marker: () => ({ x: BANK.door.x, y: BANK.door.y + 20 }),
          onStart: () => { Game.marker = { x: BANK.door.x, y: BANK.door.y + 20 }; },
          check: () => {
            const p = Game.player;
            const px = p.inCar ? p.car.x : p.x, py = p.inCar ? p.car.y : p.y;
            if (dist(px, py, BANK.door.x, BANK.door.y + 20) > 100 || p.inCar) return false;
            const inp = p.input || Game.input;
            if (inp.shoot || Game.mouse.down) Game.robProgress = Math.min(1, (Game.robProgress || 0) + Game.robRate());
            else Game.robProgress = Math.max(0, (Game.robProgress || 0) - Game.robRate() * 0.4);
            if (Game.robProgress >= 1) {
              Game.robProgress = 0;
              Game.toast('VAULT KHUL GAYA');
              Game.setWanted(3, true);
              return true;
            }
            return false;
          }
        },
        {
          text: 'Loot ke saath nikal jao — 3 stars!',
          time: 75,
          marker: () => ({ x: ROAD_CENTERS[0] + 40, y: ROAD_CENTERS[1] }),
          onStart: () => { Game.robProgress = 0; },
          check: () => {
            const p = Game.player;
            const px = p.inCar ? p.car.x : p.x, py = p.inCar ? p.car.y : p.y;
            return dist(px, py, ROAD_CENTERS[0] + 40, ROAD_CENTERS[1]) < 90;
          }
        }
      ]
    },

    {
      id: 'm6',
      name: 'TAXI DRIVER',
      brief: 'Ek passenger ko 3 jagah ghumao, time pe pahunchao. Driving acchi ho to paisa bhi accha.',
      reward: 1800,
      phases: [
        {
          text: 'Gaadi lo aur passenger ko pick karo',
          marker: () => ({ x: ROAD_CENTERS[3] + 40, y: ROAD_CENTERS[2] }),
          onStart: () => { Game.spawnNpc(ROAD_CENTERS[3] + 40, ROAD_CENTERS[2] - 20, 'passenger'); },
          check: () => {
            const p = Game.player;
            if (!p.inCar) return false;
            return dist(p.car.x, p.car.y, ROAD_CENTERS[3] + 40, ROAD_CENTERS[2]) < 90;
          }
        },
        {
          text: 'Stop 1 — hospital emergency gate',
          time: 40,
          marker: () => ({ x: ROAD_CENTERS[1] + 40, y: ROAD_CENTERS[0] }),
          check: () => {
            const p = Game.player;
            if (!p.inCar) return false;
            return dist(p.car.x, p.car.y, ROAD_CENTERS[1] + 40, ROAD_CENTERS[0]) < 90;
          }
        },
        {
          text: 'Stop 2 — gas station',
          time: 40,
          marker: () => World.gas ? { x: World.gas.x + 240, y: World.gas.y + 210 } : { x: ROAD_CENTERS[1], y: ROAD_CENTERS[4] },
          check: () => {
            const p = Game.player;
            if (!p.inCar) return false;
            const m = World.gas ? { x: World.gas.x + 240, y: World.gas.y + 210 } : { x: ROAD_CENTERS[1], y: ROAD_CENTERS[4] };
            return dist(p.car.x, p.car.y, m.x, m.y) < 95;
          }
        },
        {
          text: 'Stop 3 — downtown plaza drop-off',
          time: 40,
          marker: () => ({ x: PLAZA.x, y: PLAZA.y + BLOCK / 2 - 30 }),
          check: () => {
            const p = Game.player;
            if (!p.inCar) return false;
            return dist(p.car.x, p.car.y, PLAZA.x, PLAZA.y + BLOCK / 2 - 30) < 95;
          }
        }
      ]
    },

    {
      id: 'm7',
      name: 'SHOWROOM SPECIAL',
      brief: 'Moto City showroom se bike lo — paise se ya haath saaf karke. Phir 3 drops, timer chal raha hai.',
      reward: 2200,
      phases: [
        {
          text: 'Showroom jaao aur bike lo ($500 ya chori)',
          marker: () => World.pads.length ? { x: World.pads[0].x + World.pads[0].w / 2, y: World.pads[0].y + World.pads[0].h / 2 } : { x: PLAZA.x, y: PLAZA.y },
          check: () => {
            const p = Game.player;
            return !!p.inCar && p.car.bike;
          }
        },
        {
          text: 'Drop 1 — downtown corner',
          time: 45,
          marker: () => ({ x: ROAD_CENTERS[5] + 30, y: ROAD_CENTERS[1] }),
          check: () => {
            const p = Game.player;
            const px = p.inCar ? p.car.x : p.x, py = p.inCar ? p.car.y : p.y;
            return dist(px, py, ROAD_CENTERS[5] + 30, ROAD_CENTERS[1]) < 85;
          }
        },
        {
          text: 'Drop 2 — construction site',
          time: 45,
          marker: () => World.construction
            ? { x: World.construction.x + World.construction.w / 2, y: World.construction.y + World.construction.h - 40 }
            : { x: ROAD_CENTERS[4], y: ROAD_CENTERS[6] },
          check: () => {
            const p = Game.player;
            const px = p.inCar ? p.car.x : p.x, py = p.inCar ? p.car.y : p.y;
            const m = World.construction
              ? { x: World.construction.x + World.construction.w / 2, y: World.construction.y + World.construction.h - 40 }
              : { x: ROAD_CENTERS[4], y: ROAD_CENTERS[6] };
            return dist(px, py, m.x, m.y) < 90;
          }
        },
        {
          text: 'Drop 3 — docks pier (final delivery)',
          time: 45,
          marker: () => ({ x: PIER.x + 60, y: PIER.y + PIER.h / 2 }),
          check: () => {
            const p = Game.player;
            const px = p.inCar ? p.car.x : p.x, py = p.inCar ? p.car.y : p.y;
            return dist(px, py, PIER.x + 60, PIER.y + PIER.h / 2) < 80;
          }
        }
      ]
    },

    {
      id: 'm8',
      name: 'STREET RACE',
      brief: 'Plaza pe 3 riders ne challenge kiya. 4 checkpoints — jeetne par bonus, haarne par kuch nahi.',
      reward: 3000,
      onUpdate: () => {
        if (Game.racers && Game.racers.some(r => r.finished)) {
          Game.toast('RACE HAAR GAYE');
          Missions.fail();
        }
      },
      phases: [
        {
          text: 'Start line pe pahuncho (gaadi ya bike)',
          marker: () => ({ x: ROAD_CENTERS[3] + 40, y: ROAD_CENTERS[3] }),
          check: () => {
            const p = Game.player;
            const px = p.inCar ? p.car.x : p.x, py = p.inCar ? p.car.y : p.y;
            return !!p.inCar && dist(px, py, ROAD_CENTERS[3] + 40, ROAD_CENTERS[3]) < 90;
          }
        },
        {
          text: 'Checkpoint 1 — north-west',
          time: 50,
          marker: () => RACE_CPS[0],
          onStart: () => Missions.spawnRacers(),
          check: () => Missions.atPoint(RACE_CPS[0], 85)
        },
        {
          text: 'Checkpoint 2 — north-east',
          time: 50,
          marker: () => RACE_CPS[1],
          check: () => Missions.atPoint(RACE_CPS[1], 85)
        },
        {
          text: 'Checkpoint 3 — docks road',
          time: 50,
          marker: () => RACE_CPS[2],
          check: () => Missions.atPoint(RACE_CPS[2], 85)
        },
        {
          text: 'Final checkpoint — plaza south',
          time: 50,
          marker: () => RACE_CPS[3],
          check: () => Missions.atPoint(RACE_CPS[3], 85)
        }
      ]
    },

    {
      id: 'm9',
      name: 'HIT LIST',
      brief: 'Teen naam, teen jagah. Ek-ek karke sabko khatam karo — beech me police bhi aayegi.',
      reward: 3500,
      phases: [
        {
          text: 'Target 1 — plaza ke paas gunda',
          time: 70,
          marker: () => ({ x: PLAZA.x - 90, y: PLAZA.y + 90 }),
          onStart: () => {
            Game.enemies.push(new Gangster(PLAZA.x - 90, PLAZA.y + 90, false));
            Game.enemies.push(new Gangster(PLAZA.x - 120, PLAZA.y + 60, false));
          },
          check: () => Game.enemies.filter(e => !e.dead).length === 0
        },
        {
          text: 'Target 2 — gas station pe guard',
          time: 70,
          marker: () => World.gas
            ? { x: World.gas.x + 238, y: World.gas.y + 210 }
            : { x: ROAD_CENTERS[1], y: ROAD_CENTERS[4] },
          onStart: () => {
            const g = World.gas || { x: ROAD_CENTERS[1], y: ROAD_CENTERS[4] };
            Game.enemies.push(new Gangster(g.x + 238, g.y + 210, false));
            Game.enemies.push(new Gangster(g.x + 260, g.y + 250, false));
            Game.enemies.push(new Gangster(g.x + 200, g.y + 250, false));
          },
          check: () => Game.enemies.filter(e => !e.dead).length === 0
        },
        {
          text: 'Target 3 — bank ke bahar boss',
          time: 70,
          marker: () => ({ x: BANK.door.x, y: BANK.door.y + 40 }),
          onStart: () => {
            Game.enemies.push(new Gangster(BANK.door.x, BANK.door.y + 70, true));
            Game.enemies.push(new Gangster(BANK.door.x - 70, BANK.door.y + 50, false));
            Game.setWanted(2, true);
          },
          check: () => Game.enemies.filter(e => !e.dead).length === 0
        }
      ]
    },

    {
      id: 'm10',
      name: 'FINAL SHOWDOWN',
      brief: 'Construction site pe gang ka adda hai. Sabko girao, paisa uthao aur 3 stars ke saath nikal jao.',
      reward: 6000,
      phases: [
        {
          text: 'Construction site pe gang ko khatam karo',
          marker: () => World.construction
            ? { x: World.construction.x + World.construction.w / 2, y: World.construction.y + World.construction.h / 2 }
            : { x: ROAD_CENTERS[4], y: ROAD_CENTERS[6] },
          onStart: () => {
            const c = World.construction || { x: ROAD_CENTERS[4], y: ROAD_CENTERS[6], w: 340, h: 340 };
            const cx = c.x + c.w / 2, cy = c.y + c.h / 2;
            for (let i = 0; i < 8; i++) {
              const a = i / 8 * TAU;
              Game.enemies.push(new Gangster(cx + Math.cos(a) * 140, cy + Math.sin(a) * 140, false));
            }
            Game.enemies.push(new Gangster(cx + 30, cy + 30, true));
            Game.setWanted(2, true);
          },
          check: () => Game.enemies.filter(e => !e.dead).length === 0
        },
        {
          text: 'Paisa leke niklo — safe house, 3 stars',
          time: 55,
          marker: () => ({ x: ROAD_CENTERS[0] + 40, y: ROAD_CENTERS[1] }),
          onStart: () => { Game.setWanted(3, true); },
          check: () => {
            const p = Game.player;
            const px = p.inCar ? p.car.x : p.x, py = p.inCar ? p.car.y : p.y;
            return dist(px, py, ROAD_CENTERS[0] + 40, ROAD_CENTERS[1]) < 90;
          }
        }
      ]
    }
  ],

  active: null,
  index: 0,
  phase: 0,

  start(i) {
    const def = this.list[i];
    if (!def) { this.allDone(); return; }
    this.index = i;
    this.active = def;
    this.phase = 0;
    Game.enemies.length = 0;
    Game.crate = null;
    Game.timer = 0;
    Game.clearRacers();
    Game.missionTitle = def.name;
    Game.objective = def.brief;
    Game.toast('MISSION: ' + def.name);
    this.enterPhase();
  },

  enterPhase() {
    const ph = this.active.phases[this.phase];
    if (!ph) return;
    Game.timer = ph.time || 0;
    if (ph.onStart) ph.onStart();
    if (ph.marker) {
      const m = ph.marker();
      Game.marker = { x: m.x, y: m.y };
    } else {
      Game.marker = null;
    }
  },

  update(dt) {
    if (!this.active) return;
    const ph = this.active.phases[this.phase];
    if (!ph) return;
    if (ph.marker) {
      const m = ph.marker();
      if (m) Game.marker = { x: m.x, y: m.y };
    }
    if (this.active.onUpdate) {
      this.active.onUpdate(dt);
      if (!this.active) return;
    }
    if (Game.phaseDone(ph)) {
      this.phase++;
      if (this.phase >= this.active.phases.length) this.complete();
      else {
        Sfx.pickup();
        this.enterPhase();
      }
    }
  },

  // helper for checkpoint checks
  atPoint(pt, r) {
    for (const p of Game.players()) {
      if (p.dead) continue;
      const px = p.inCar ? p.car.x : p.x;
      const py = p.inCar ? p.car.y : p.y;
      if (dist(px, py, pt.x, pt.y) < r) return true;
    }
    return false;
  },

  spawnRacers() {
    Game.clearRacers();
    const cols = ['#4ad4c9', '#ffd447', '#b8433a'];
    for (let i = 0; i < 3; i++) {
      const r = new Vehicle(ROAD_CENTERS[3] + 40 - i * 40, ROAD_CENTERS[3] + 64, 0, {
        type: 'bike', ai: 'racer', color: cols[i], maxSpeed: 372
      });
      r.cp = 0;
      r.route = RACE_CPS;
      r.racer = true;
      Game.racers.push(r);
      Game.cars.push(r);
    }
  },

  complete() {
    const def = this.active;
    Game.addMoney(def.reward);
    Game.missionDoneCount++;
    Game.marker = null;
    Game.timer = 0;
    Game.clearRacers();
    this.active = null;
    Sfx.missionDone();
    Game.toast('MISSION PASSED  +$' + def.reward);

    // small breather, then next mission offer
    Game.nextMissionTimer = 6;
    Game.pendingMission = this.index + 1;
    Game.objective = 'MISSION PASSED — +$' + def.reward;
    Game.missionTitle = def.name;
  },

  fail() {
    if (!this.active) return;
    const idx = this.index;
    Game.timer = 0;
    Game.marker = null;
    Game.enemies.length = 0;
    Game.clearRacers();
    this.active = null;
    Game.toast('MISSION FAILED');
    Game.failTimer = 2.4;
    Game.failIdx = idx;
  },

  allDone() {
    Game.won = true;
    Game.showWin();
  }
};
