'use strict';

/* ------------------------------------------------------------------
   Entities: player, vehicles, cops, pedestrians, bullets, particles
------------------------------------------------------------------- */

class Bullet {
  constructor(x, y, angle, speed, owner, dmg) {
    this.x = x; this.y = y;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.owner = owner; // 'player' | 'cop'
    this.dmg = dmg || 12;
    this.life = 1.1;
    this.dead = false;
  }
  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
    if (this.life <= 0) this.dead = true;
    if (World.solidAt(this.x, this.y)) { this.dead = true; Game.sparks(this.x, this.y); }
  }
  draw(ctx) {
    ctx.fillStyle = this.owner === 'player' ? '#ffe27a' : '#ff8a5c';
    ctx.beginPath();
    ctx.arc(this.x, this.y, 3, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = this.owner === 'player' ? 'rgba(255,226,122,.35)' : 'rgba(255,138,92,.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.vx * 0.02, this.y - this.vy * 0.02);
    ctx.stroke();
  }
}

class Particle {
  constructor(x, y, vx, vy, life, col, size) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.life = life; this.max = life; this.col = col; this.size = size || 2;
  }
  update(dt) {
    this.x += this.vx * dt; this.y += this.vy * dt;
    this.vx *= 0.94; this.vy *= 0.94;
    this.life -= dt;
  }
  draw(ctx) {
    const a = Math.max(0, this.life / this.max);
    ctx.globalAlpha = a;
    ctx.fillStyle = this.col;
    ctx.fillRect(this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
    ctx.globalAlpha = 1;
  }
}

class Vehicle {
  constructor(x, y, angle, opts) {
    opts = opts || {};
    this.x = x; this.y = y;
    this.angle = angle;
    this.speed = 0;
    this.type = opts.type || 'car';        // 'car' | 'bike'
    this.bike = this.type === 'bike';
    this.maxSpeed = opts.maxSpeed || (this.bike ? 400 : 330);
    this.accel = this.bike ? 560 : 420;
    this.brake = this.bike ? 700 : 620;
    this.turn = this.bike ? 3.5 : 2.6;
    this.w = opts.w || (this.bike ? 42 : 64);
    this.h = opts.h || (this.bike ? 17 : 32);
    this.radius = this.bike ? 18 : 26;
    this.color = opts.color || '#b8433a';
    this.roof = opts.roof || '#e8e2d4';
    this.hp = opts.hp || 100;
    this.maxHp = this.hp;
    this.ai = opts.ai || null;         // {type:'traffic'|'cop'|'parked'}
    this.driven = false;
    this.cop = opts.cop || false;
    this.dead = false;
    this.cruise = opts.cruise || rand(90, 160);
    this.burnTimer = 0;
    this.stuck = 0;
    this.racer = false;
    this.cp = 0;
    this.route = null;
    this.finished = false;
  }

  get vx() { return Math.cos(this.angle) * this.speed; }
  get vy() { return Math.sin(this.angle) * this.speed; }

  damage(d) {
    this.hp -= d;
    if (this.hp <= 0 && !this.dead) {
      this.dead = true;
      if (this.driven) Game.ejectFromCar(this);
      Game.explode(this.x, this.y);
    }
  }

  update(dt) {
    if (this.dead) return;
    const p = Game.player;

    if (this.driven) {
      // hand over control to whichever player is driving
      const inp = (this.driver && this.driver.input) || Game.input;
      const throttle = inp.up ? 1 : (inp.down ? -1 : 0);
      const steer = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      const speedFactor = clamp(Math.abs(this.speed) / 120, 0, 1);

      if (throttle > 0) this.speed += this.accel * dt;
      else if (throttle < 0) this.speed -= this.brake * dt;
      else this.speed *= 0.985;

      if (Math.abs(this.speed) > 8) {
        this.angle += steer * this.turn * dt * speedFactor * Math.sign(this.speed);
      }
      this.speed = clamp(this.speed, -this.maxSpeed * 0.42, this.maxSpeed);
    } else if (this.ai === 'traffic') {
      this.speed = lerp(this.speed, this.cruise, dt * 1.4);
      // drift back onto the road network
      if (!World.isRoad(this.x, this.y)) {
        const rp = World.nearestRoadPoint(this.x, this.y);
        const want = angleTo(this.x, this.y, rp.x, rp.y);
        this.angle += clamp(angDiff(this.angle, want), -3.2 * dt, 3.2 * dt);
      }
      // avoid the player's car if it's right in front
      const ahead = 60;
      const ax = this.x + Math.cos(this.angle) * ahead;
      const ay = this.y + Math.sin(this.angle) * ahead;
      if (p && p.car && !p.car.dead && dist(ax, ay, p.car.x, p.car.y) < 46) {
        this.speed = Math.min(this.speed, 40);
      }
    } else if (this.ai === 'cop') {
      this.chase(dt);
    } else if (this.ai === 'racer') {
      this.race(dt);
    }

    // integrate
    const nx = this.x + Math.cos(this.angle) * this.speed * dt;
    const ny = this.y + Math.sin(this.angle) * this.speed * dt;
    const probe = { x: nx, y: ny };
    if (World.solidAt(nx + Math.cos(this.angle) * 18, ny + Math.sin(this.angle) * 18) ||
        World.solidAt(nx, ny)) {
      // bounce off buildings / walls
      if (this.driven) {
        if (Math.abs(this.speed) > 180) {
          Sfx.crash();
          this.damage(Math.abs(this.speed) * 0.16);
          Game.shake = Math.max(Game.shake, 8);
        }
        this.speed *= -0.28;
      } else {
        this.speed *= -0.4;
        this.angle += rand(-0.9, 0.9);
      }
    } else {
      this.x = nx; this.y = ny;
    }

    // hit a player on foot
    if (Math.abs(this.speed) > 60) {
      for (const pl of Game.players()) {
        if (pl.inCar || pl.dead) continue;
        if (dist(this.x, this.y, pl.x, pl.y) < 40) {
          pl.hurt(Math.abs(this.speed) * 0.11);
          pl.knock(Math.cos(this.angle) * 60, Math.sin(this.angle) * 60);
          Sfx.crash();
          break;
        }
      }
    }

    // clamp to world
    this.x = clamp(this.x, 30, WORLD_W - 30);
    this.y = clamp(this.y, 30, WORLD_H - 30);

    if (this.hp < this.maxHp * 0.35) {
      this.burnTimer -= dt;
      if (this.burnTimer <= 0) {
        this.burnTimer = 0.09;
        Game.smoke(this.x, this.y, 1);
      }
    }
  }

  race(dt) {
    if (this.finished || !this.route) return;
    const target = this.route[Math.min(this.cp, this.route.length - 1)];
    const d = dist(this.x, this.y, target.x, target.y);
    if (d < 70) {
      this.cp++;
      if (this.cp >= this.route.length) { this.finished = true; return; }
    }
    const want = angleTo(this.x, this.y, target.x, target.y);
    this.angle += clamp(angDiff(this.angle, want), -3.4 * dt, 3.4 * dt);
    const slow = Math.abs(angDiff(this.angle, want)) > 0.9 ? 0.45 : 1;
    this.speed = lerp(this.speed, 350 * slow, dt * 1.6);
  }

  chase(dt) {
    const p = Game.nearestPlayer(this.x, this.y);
    const tx = p.inCar ? p.car.x : p.x;
    const ty = p.inCar ? p.car.y : p.y;
    const want = angleTo(this.x, this.y, tx, ty);
    const d = angDiff(this.angle, want);
    this.angle += clamp(d, -2.4 * dt, 2.4 * dt);
    const target = dist(this.x, this.y, tx, ty) < 120 ? 140 : 300;
    this.speed = lerp(this.speed, target, dt * 1.6);
    // keep police from clipping through walls forever
    if (World.solidAt(this.x + Math.cos(this.angle) * 40, this.y + Math.sin(this.angle) * 40)) {
      this.angle += 1.4 * dt * 6;
    }
    this.shootTimer = (this.shootTimer || rand(0.6, 1.4)) - dt;
    if (this.shootTimer <= 0) {
      this.shootTimer = rand(0.8, 1.6);
      if (dist(this.x, this.y, tx, ty) < 420) {
        Game.copShoot(this.x, this.y, tx, ty);
      }
    }
  }

  draw(ctx) {
    const c = Math.cos(this.angle), s = Math.sin(this.angle);
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    // shadow
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.fillRect(-this.w / 2 + 3, -this.h / 2 + 4, this.w, this.h);

    const col = this.dead ? '#2a2a2a' : this.color;

    if (this.bike) {
      // wheels
      ctx.fillStyle = '#14181b';
      ctx.fillRect(-this.w / 2, -this.h / 2 - 3, 12, this.h + 6);
      ctx.fillRect(this.w / 2 - 12, -this.h / 2 - 3, 12, this.h + 6);
      // frame
      ctx.fillStyle = col;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-this.w / 2 + 6, -this.h / 2 + 2, this.w - 12, this.h - 4, 5);
      else ctx.rect(-this.w / 2 + 6, -this.h / 2 + 2, this.w - 12, this.h - 4);
      ctx.fill();
      // seat + tank
      ctx.fillStyle = this.dead ? '#151515' : '#1b2024';
      ctx.fillRect(-this.w * 0.24, -this.h / 2 + 2, 12, this.h - 4);
      ctx.fillStyle = 'rgba(255,255,255,.22)';
      ctx.fillRect(-2, -this.h / 2 + 3, 10, this.h - 6);
      // handlebars
      ctx.strokeStyle = '#c9ced3';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(this.w * 0.2, -this.h / 2 - 4);
      ctx.lineTo(this.w * 0.2, this.h / 2 + 4);
      ctx.stroke();
      // rider
      ctx.fillStyle = this.dead ? '#333' : '#2b3540';
      ctx.beginPath(); ctx.arc(-2, 0, 7, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e0b48c';
      ctx.beginPath(); ctx.arc(2, 0, 4.5, 0, TAU); ctx.fill();
      // headlight
      ctx.fillStyle = this.driven ? '#fff6c0' : 'rgba(255,246,192,.8)';
      ctx.fillRect(this.w / 2 - 5, -3, 5, 6);
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(-this.w / 2 + 1, -3, 3, 6);
      if (this.hp < this.maxHp * 0.35 && !this.dead) {
        ctx.fillStyle = 'rgba(60,60,60,.35)';
        ctx.beginPath(); ctx.arc(-6, 0, 9, 0, TAU); ctx.fill();
      }
      ctx.restore();
      return;
    }

    // body
    ctx.fillStyle = col;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-this.w / 2, -this.h / 2, this.w, this.h, 7);
    else ctx.rect(-this.w / 2, -this.h / 2, this.w, this.h);
    ctx.fill();

    // cabin
    ctx.fillStyle = this.dead ? '#1a1a1a' : this.roof;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-this.w * 0.16, -this.h * 0.38, this.w * 0.42, this.h * 0.76, 5);
    else ctx.rect(-this.w * 0.16, -this.h * 0.38, this.w * 0.42, this.h * 0.76);
    ctx.fill();

    // windscreen
    ctx.fillStyle = 'rgba(120,190,220,.45)';
    ctx.fillRect(this.w * 0.24, -this.h * 0.33, 7, this.h * 0.66);

    // headlights
    ctx.fillStyle = this.driven || this.cop ? '#fff6c0' : 'rgba(255,246,192,.75)';
    ctx.fillRect(this.w / 2 - 4, -this.h / 2 + 4, 4, 7);
    ctx.fillRect(this.w / 2 - 4, this.h / 2 - 11, 4, 7);
    // tail
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(-this.w / 2, -this.h / 2 + 5, 3, 6);
    ctx.fillRect(-this.w / 2, this.h / 2 - 11, 3, 6);

    if (this.cop && !this.dead) {
      // light bar
      const t = performance.now() / 220;
      const flip = Math.floor(t) % 2 === 0;
      ctx.fillStyle = flip ? '#ff3b30' : '#3b6bff';
      ctx.fillRect(-8, -this.h / 2 + 3, 16, 5);
      ctx.fillStyle = flip ? 'rgba(255,59,48,.35)' : 'rgba(59,107,255,.35)';
      ctx.beginPath(); ctx.arc(0, 0, 46, 0, TAU); ctx.fill();
    }

    // damage smoke colour
    if (this.hp < this.maxHp * 0.35 && !this.dead) {
      ctx.fillStyle = 'rgba(60,60,60,.35)';
      ctx.beginPath(); ctx.arc(-this.w * 0.3, 0, 12, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
}

class Ped {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.angle = rand(0, TAU);
    this.speed = rand(28, 60);
    this.col = pick(['#c9a227', '#7d9bc1', '#b56b8a', '#8fa86a', '#c07c4a', '#9b8ec1', '#d1d1d1']);
    this.skin = pick(['#e8c39e', '#c68642', '#8d5524', '#f1d0b0']);
    this.timer = rand(1, 3);
    this.dead = false;
    this.panic = 0;
    this.radius = 12;
  }
  update(dt) {
    if (this.dead) return;
    const p = Game.nearestPlayer(this.x, this.y);
    const px = p.inCar ? p.car.x : p.x;
    const py = p.inCar ? p.car.y : p.y;
    const d = dist(this.x, this.y, px, py);

    if (Game.wanted > 0 && d < 220) this.panic = 1.4;
    this.panic -= dt;

    if (this.panic > 0) {
      this.angle = angleTo(px, py, this.x, this.y);
      this.speed = 130;
    } else {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = rand(1.5, 4);
        this.angle += rand(-1.6, 1.6);
        this.speed = rand(24, 62);
      }
    }
    const nx = this.x + Math.cos(this.angle) * this.speed * dt;
    const ny = this.y + Math.sin(this.angle) * this.speed * dt;
    if (World.solidAt(nx, ny)) {
      this.angle += Math.PI * rand(0.5, 1.2);
    } else {
      this.x = nx; this.y = ny;
    }
    this.x = clamp(this.x, 20, WORLD_W - 20);
    this.y = clamp(this.y, 20, WORLD_H - 20);
    if (this.panic <= 0) this.panic = 0;
  }
  draw(ctx) {
    if (this.dead) {
      ctx.fillStyle = 'rgba(120,20,20,.5)';
      ctx.beginPath(); ctx.ellipse(this.x, this.y, 16, 11, this.angle, 0, TAU); ctx.fill();
      return;
    }
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.fillStyle = 'rgba(0,0,0,.3)';
    ctx.beginPath(); ctx.ellipse(2, 3, 10, 8, 0, 0, TAU); ctx.fill();
    ctx.rotate(this.angle);
    ctx.fillStyle = this.col;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-7, -6, 14, 12, 4); else ctx.rect(-7, -6, 14, 12);
    ctx.fill();
    ctx.fillStyle = this.skin;
    ctx.beginPath(); ctx.arc(3, 0, 4.5, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

class Player {
  constructor(id, look) {
    this.id = id || 1;
    this.x = ROAD_CENTERS[3] + 28 + (this.id === 2 ? 52 : 0);
    this.y = ROAD_CENTERS[3] + (this.id === 2 ? 38 : 0);
    this.angle = 0;
    this.speed = 0;
    this.radius = 12;
    this.hp = 100;
    this.maxHp = 100;
    this.col = this.id === 2 ? '#2f8f6a' : '#3d6b8c';
    this.skin = '#d8a878';
    this.hair = '#2b211b';
    this.cap = null;
    this.beard = false;
    this.swimming = false;
    this.moving = false;
    this.charName = 'PLAYER ' + this.id;
    if (look) {
      this.look = look;
      this.charName = look.name || this.charName;
      this.col = look.shirt || this.col;
      this.skin = look.skin || this.skin;
      this.hair = look.hair || this.hair;
      this.cap = look.cap || null;
      this.beard = !!look.beard;
    }
    this.input = null;
    this.inCar = null;
    this.car = null;
    this.kx = 0; this.ky = 0;
    this.aim = 0;
    this.fireCd = 0;
    this.walkPhase = 0;
    this.hurtFlash = 0;
    this.invuln = 0;
    this.dead = false;
    this.gunShow = 0;

    if (this.id === 2) {
      // co-op shares one wallet
      Object.defineProperty(this, 'money', {
        get: () => (Game.player ? Game.player.money : 0),
        set: v => { if (Game.player) Game.player.money = v; }
      });
    } else {
      this.money = 0;
    }
  }

  hurt(d) {
    if (this.invuln > 0 || this.dead) return;
    this.hp -= d;
    this.hurtFlash = 0.35;
    this.invuln = 0.25;
    Sfx.hit();
    Game.shake = Math.max(Game.shake, 6);
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      Game.playerDied(this);
    }
  }

  knock(x, y) { this.kx += x; this.ky += y; }

  update(dt) {
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.fireCd = Math.max(0, this.fireCd - dt);
    this.gunShow = Math.max(0, this.gunShow - dt);

    if (this.dead) return;

    if (this.inCar) {
      this.x = this.car.x;
      this.y = this.car.y;
      this.angle = this.car.angle;
      this.aim = this.car.angle;
      return;
    }

    const inp = this.input || Game.input;
    let dx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    let dy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
    const len = Math.hypot(dx, dy);
    this.moving = len > 0;
    let sp = inp.shift ? 250 : 165;
    if (len > 0) { dx /= len; dy /= len; }
    // samander: paani me sprint nahi, tairne ki dheemi speed
    const tx = this.x + dx * sp * dt + this.kx * dt;
    const ty = this.y + dy * sp * dt + this.ky * dt;
    let wet = !!(World.inWater && World.inWater(tx, ty));
    if (!wet && len > 0 && World.inWater) {
      // radius ke aage bhi dekho, warna kinare se paani me ghusa nahi jaata
      wet = World.inWater(tx + dx * (this.radius + 6), ty + dy * (this.radius + 6));
    }
    this.swimming = wet;
    if (wet) sp = 104;
    if (len > 0) this.walkPhase += dt * (wet ? 3.2 : sp * 0.05);
    this.x += dx * sp * dt + this.kx * dt;
    this.y += dy * sp * dt + this.ky * dt;
    this.kx *= 0.86; this.ky *= 0.86;

    if (len > 0) this.angle = angleTo(0, 0, dx, dy);
    // the player you are controlling aims with the mouse, the idle partner auto-aims
    const driven = !Game.active || Game.active() === this;
    this.aim = driven
      ? Game.aimAngleFor(this.x, this.y)
      : Game.autoAim(this.x, this.y, this.angle);

    World.collide(this, this.radius, this.swimming);

    const fire = inp.shoot || (driven && Game.mouse.down);
    if (fire && this.fireCd <= 0) {
      this.fireCd = 0.16;
      Game.playerShoot(this);
    }
  }

  draw(ctx) {
    const swim = this.swimming;
    ctx.save();
    ctx.translate(this.x, this.y);
    if (swim) {
      // pani ke challe (swim ripples)
      const t = performance.now() / 380;
      ctx.strokeStyle = 'rgba(235,250,255,.75)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const k = (t + i * 0.34) % 1;
        ctx.globalAlpha = 1 - k;
        ctx.beginPath(); ctx.arc(0, 0, 13 + k * 22, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else {
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.beginPath(); ctx.ellipse(2, 4, 13, 10, 0, 0, TAU); ctx.fill();
    }

    const bob = Math.sin(this.walkPhase) * 2;
    ctx.rotate(this.angle);

    if (swim) {
      // tairte waqt bahein
      const s = Math.sin(this.walkPhase * 1.6) * 4;
      ctx.strokeStyle = this.skin;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(3, -7); ctx.lineTo(7, -10 - s);
      ctx.moveTo(3, 7); ctx.lineTo(7, 10 + s);
      ctx.stroke();
      ctx.lineCap = 'butt';
    }

    // torso (outline se sprites sadak par saaf dikhte hain)
    ctx.fillStyle = this.hurtFlash > 0 ? '#ff6a5a' : this.col;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-6, -8, 13, 16, 5); else ctx.rect(-6, -8, 13, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    if (!swim) {
      // chalne wale pair: do joote jism se bahar, aage-peeche
      const stride = this.moving ? Math.sin(this.walkPhase) * 4.4 : 0;
      ctx.fillStyle = '#4b5560';
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(-7 + stride, -12.5, 12, 5, 2);
        ctx.roundRect(-7 - stride, 7.5, 12, 5, 2);
      } else {
        ctx.rect(-7 + stride, -12.5, 12, 5);
        ctx.rect(-7 - stride, 7.5, 12, 5);
      }
      ctx.fill();
    }

    // head
    ctx.fillStyle = this.skin;
    ctx.beginPath(); ctx.arc(4, 0, 5.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // baal ya topi
    if (this.cap) {
      ctx.fillStyle = this.cap;
      ctx.beginPath(); ctx.arc(4, 0, 5.7, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.28)';
      ctx.fillRect(8, -4.5, 3, 9);
    } else {
      ctx.fillStyle = this.hair;
      ctx.beginPath(); ctx.arc(3.6, 0, 5.5, Math.PI * 0.52, Math.PI * 1.48); ctx.fill();
    }
    // aankhen (do saaf aankhein)
    if (!swim) {
      ctx.fillStyle = '#f8f4e9';
      ctx.beginPath();
      ctx.arc(6.3, -2.2, 1.6, 0, TAU);
      ctx.arc(6.3, 2.2, 1.6, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#151515';
      ctx.beginPath();
      ctx.arc(7.05, -2.2, 0.8, 0, TAU);
      ctx.arc(7.05, 2.2, 0.8, 0, TAU);
      ctx.fill();
    }
    if (this.beard) {
      ctx.fillStyle = 'rgba(35,26,20,.35)';
      ctx.beginPath(); ctx.arc(7.2, 0, 3, -0.9, 0.9); ctx.fill();
    }
    // pistol: sirf tab dikhta hai jab goli chal rahi ho,
    // warna holster me rehta hai aur agli goli pe wapas aa jata hai
    if (this.gunShow > 0) {
      const rel = angDiff(this.angle, this.aim);
      ctx.save();
      ctx.rotate(rel);
      ctx.fillStyle = '#232a30';
      ctx.fillRect(6, -2, 13, 4);
      ctx.fillStyle = '#3b444c';
      ctx.fillRect(6, -3.5, 5, 7);
      ctx.restore();
    }
    ctx.restore();
  }
}
