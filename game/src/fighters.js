// fighters.js — the two original fighters and every move's frame data.
// One job: data only. No simulation lives here, so tuning a move means
// editing one table, never hunting through engine code.
//
// KIRI — "the ember dancer". Small, quick, short reach. Jab is very fast,
// heavy is a short spinning kick. Wins by getting in and staying in.
// BORO — "the temple warden". Tall, slow, long reach (iron-shod staff).
// Every hit hurts, but a whiffed heavy leaves him open for a long time.
//
// Frame data fields: startup (frames before the hit lands), active
// (frames the hitbox is live), recovery (frames after, punishable),
// damage, range (px from fighter centre), push (knockback px),
// launch (vertical velocity when it connects), meter cost, kind.
export const FIGHTERS = {
  kiri: {
    id: 'kiri',
    name: 'KIRI',
    title: 'the Ember Dancer',
    color: '#ff7a2f', dark: '#c23a12', accent: '#ffd23f', skin: '#f2c29b',
    height: 118, width: 46, speed: 4.6, jumpVel: -13.5, weight: 1.0,
    hp: 100,
    desc: 'Fast, short reach. Jab chains into everything; heavy is a quick spin kick.',
    moves: {
      jab:     { startup: 4,  active: 3, recovery: 6,  damage: 5,  range: 62,  push: 6,  launch: 0,    meter: 0,  kind: 'punch',  label: 'Ember Jab' },
      mid:     { startup: 8,  active: 4, recovery: 10, damage: 9,  range: 78,  push: 10, launch: 0,    meter: 0,  kind: 'punch',  label: 'Twin Palm' },
      heavy:   { startup: 15, active: 5, recovery: 24, damage: 15, range: 92,  push: 18, launch: 0,    meter: 0,  kind: 'kick',   label: 'Cinder Spin' },
      launcher:{ startup: 12, active: 4, recovery: 16, damage: 10, range: 70,  push: 4,  launch: -11,  meter: 0,  kind: 'upper',  label: 'Rising Ember' },
      special: { startup: 10, active: 6, recovery: 20, damage: 20, range: 110, push: 22, launch: -6,   meter: 50, kind: 'special',label: 'Ember Rush', projectile: true },
    },
  },
  boro: {
    id: 'boro',
    name: 'BORO',
    title: 'the Temple Warden',
    color: '#7b6cff', dark: '#3d2f9e', accent: '#9be8ff', skin: '#d9a06b',
    height: 148, width: 58, speed: 2.9, jumpVel: -12.0, weight: 1.25,
    hp: 100,
    desc: 'Slow, long reach, heavy damage. A whiffed staff sweep is very punishable.',
    moves: {
      jab:     { startup: 6,  active: 3, recovery: 9,  damage: 6,  range: 78,  push: 7,  launch: 0,    meter: 0,  kind: 'punch',  label: 'Staff Tap' },
      mid:     { startup: 11, active: 4, recovery: 13, damage: 11, range: 104, push: 12, launch: 0,    meter: 0,  kind: 'punch',  label: 'Temple Thrust' },
      heavy:   { startup: 19, active: 6, recovery: 34, damage: 19, range: 128, push: 24, launch: 0,    meter: 0,  kind: 'kick',   label: 'Lantern Sweep' },
      launcher:{ startup: 15, active: 4, recovery: 20, damage: 12, range: 96,  push: 5,  launch: -12,  meter: 0,  kind: 'upper',  label: 'Bell Uppercut' },
      special: { startup: 14, active: 6, recovery: 24, damage: 24, range: 140, push: 28, launch: -7,   meter: 50, kind: 'special',label: 'Warden Slam', projectile: false },
    },
  },
};

// Damage scaling for consecutive hits inside one combo: the first hit is
// full, later hits shrink, so long juggles never one-shot a full bar.
export function comboScale(n) {
  if (n <= 1) return 1;
  if (n === 2) return 0.85;
  if (n === 3) return 0.7;
  if (n === 4) return 0.6;
  return 0.5;
}
export const METER_MAX = 100;
export const SPECIAL_COST = 50;
