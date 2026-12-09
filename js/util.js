'use strict';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const lerp = (a, b, t) => a + (b - a) * t;

function dist(x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}
function dist2(x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  return dx * dx + dy * dy;
}
// shortest signed angle from a to b
function angDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}
function angleTo(x1, y1, x2, y2) { return Math.atan2(y2 - y1, x2 - x1); }

// Push a circle entity out of a rect. Returns true if it was overlapping.
function resolveCircleRect(e, r, rad) {
  const nx = clamp(e.x, r.x, r.x + r.w);
  const ny = clamp(e.y, r.y, r.y + r.h);
  let dx = e.x - nx, dy = e.y - ny;
  const d2 = dx * dx + dy * dy;
  if (d2 > rad * rad) return false;
  const d = Math.sqrt(d2);
  if (d < 0.0001) {
    // centre is inside: eject through the closest side
    const left = e.x - r.x, right = r.x + r.w - e.x;
    const top = e.y - r.y, bot = r.y + r.h - e.y;
    const m = Math.min(left, right, top, bot);
    if (m === left) e.x = r.x - rad;
    else if (m === right) e.x = r.x + r.w + rad;
    else if (m === top) e.y = r.y - rad;
    else e.y = r.y + r.h + rad;
    return true;
  }
  const push = (rad - d) / d;
  e.x += dx * push;
  e.y += dy * push;
  return true;
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// deterministic pseudo random for stable decoration
function seeded(seed) {
  let s = seed >>> 0 || 1;
  return function () {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

function fmtMoney(n) { return '$' + Math.max(0, Math.round(n)).toLocaleString('en-US'); }
