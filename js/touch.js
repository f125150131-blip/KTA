'use strict';

/* ------------------------------------------------------------------
   On-screen controls for phones/tablets:
   - left: floating joystick -> walk / drive
   - right: FIRE (hold) and CAR (get in / get out)
------------------------------------------------------------------- */

const Touch = {
  enabled: false,
  stickId: null,
  ox: 0,
  oy: 0,
  R: 56,

  init() {
    if (!document.getElementById('touch')) return;

    const force = /(^|[?&])touch=1/.test(location.search);
    const hasTouch = (navigator.maxTouchPoints || 0) > 0;
    const finePointer = window.matchMedia && window.matchMedia('(any-pointer: fine)').matches;

    const smallScreen = Math.min(window.innerWidth, window.innerHeight) <= 900;
    if (force || (hasTouch && !finePointer && smallScreen)) { this.enable(); return; }

    // hybrid devices: turn the controls on the first time a real finger touches the screen
    window.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') this.enable();
    }, true);
  },

  enable() {
    if (this.enabled) return;
    this.enabled = true;
    document.body.classList.add('touch-controls');
    Game.touch.active = true;
    Game.touch.aimTouch = true;
    Game.resize();

    // a real mouse move switches aiming back to the cursor
    window.addEventListener('mousemove', e => {
      if (e.movementX || e.movementY) Game.touch.aimTouch = false;
    });

    const zone = document.getElementById('stick-zone');
    const base = document.getElementById('stick-base');
    const knob = document.getElementById('stick-knob');
    const fire = document.getElementById('btn-fire');
    const carBtn = document.getElementById('btn-car');

    const move = (cx, cy) => {
      let dx = cx - this.ox;
      let dy = cy - this.oy;
      const len = Math.hypot(dx, dy);
      if (len > this.R) { dx = dx * this.R / len; dy = dy * this.R / len; }
      knob.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
      this.apply(dx, dy);
    };

    zone.addEventListener('pointerdown', e => {
      if (this.stickId !== null) return;
      this.stickId = e.pointerId;
      try { zone.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      const r = zone.getBoundingClientRect();
      this.ox = e.clientX;
      this.oy = e.clientY;
      base.style.left = (e.clientX - r.left) + 'px';
      base.style.top = (e.clientY - r.top) + 'px';
      knob.style.transform = 'translate(0px,0px)';
      this.apply(0, 0);
      if (e.pointerType === 'touch') Game.touch.aimTouch = true;
      Sfx.resume();
      e.preventDefault();
    });

    zone.addEventListener('pointermove', e => {
      if (e.pointerId !== this.stickId) return;
      move(e.clientX, e.clientY);
      e.preventDefault();
    });

    const stickEnd = e => {
      if (e.pointerId !== this.stickId) return;
      this.stickId = null;
      knob.style.transform = 'translate(0px,0px)';
      this.apply(0, 0);
    };
    zone.addEventListener('pointerup', stickEnd);
    zone.addEventListener('pointercancel', stickEnd);

    fire.addEventListener('pointerdown', e => {
      e.preventDefault();
      try { fire.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      Sfx.resume();
      Game.touch.firing = true;
      (Game.inputFor ? Game.inputFor() : Game.input).shoot = true;
      fire.classList.add('on');
    });
    const fireOff = () => {
      Game.touch.firing = false;
      Game.input.shoot = false;
      if (Game.input2) Game.input2.shoot = false;
      fire.classList.remove('on');
    };
    fire.addEventListener('pointerup', fireOff);
    fire.addEventListener('pointercancel', fireOff);

    carBtn.addEventListener('pointerdown', e => {
      e.preventDefault();
      try { carBtn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      Sfx.resume();
      carBtn.classList.add('on');
      Game.toggleCar();
    });
    const carOff = () => carBtn.classList.remove('on');
    carBtn.addEventListener('pointerup', carOff);
    carBtn.addEventListener('pointercancel', carOff);
  },

  apply(dx, dy) {
    const len = Math.hypot(dx, dy);
    const m = Math.min(1, len / this.R);
    const nx = len > 0.001 ? dx / len : 0;
    const ny = len > 0.001 ? dy / len : 0;
    const on = m > 0.22;
    const inp = Game.inputFor ? Game.inputFor() : Game.input;

    Game.touch.mag = on ? m : 0;
    if (on) Game.touch.angle = Math.atan2(ny, nx);

    inp.left = on && nx < -0.38;
    inp.right = on && nx > 0.38;
    inp.up = on && ny < -0.38;
    inp.down = on && ny > 0.38;
    inp.shift = m > 0.85;
  }
};
