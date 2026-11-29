// engine.js — the fight simulation. One job: fixed-timestep 60 Hz
// fighting logic (movement, attacks, hitboxes, combos, meter, rounds,
// timer). No drawing, no sound, no DOM here: the engine only mutates
// plain state and emits events the renderer/audio consume.
//
// States: idle, walk, crouch, jump, dash, attack, hitstun, blockstun,
// launched (airborne after launcher), ko, win.
import { FIGHTERS, comboScale, METER_MAX, SPECIAL_COST } from './fighters.js';

export const STAGE_W = 1280, STAGE_H = 800, GROUND_Y = 640;
export const ROUND_TIME = 60;
const GRAVITY = 0.8;

function makeFighter(def, x, facing) {
  return {
    def, x, y: GROUND_Y, vx: 0, vy: 0, facing,
    hp: def.hp, displayHp: def.hp, meter: 0,
    state: 'idle', stateT: 0, attack: null, attackT: 0, attackHit: false,
    crouch: false, blocking: false, airborne: false,
    hitstun: 0, combo: 0, comboTimer: 0, roundsWon: 0,
    dashT: 0, dashDir: 0, dashCd: 0,
  };
}

export class Engine {
  constructor(seed, onEvent) {
    this.seed = seed;
    this.onEvent = onEvent || (() => {});
    this.resetMatch();
  }
  resetMatch() {
    this.a = makeFighter(FIGHTERS.kiri, 430, 1);
    this.b = makeFighter(FIGHTERS.boro, 850, -1);
    this.a.roundsWon = 0; this.b.roundsWon = 0;
    this.round = 1; this.phase = 'intro'; // intro | fight | roundEnd | matchEnd
    this.phaseT = 0; this.timer = ROUND_TIME; this.timerAcc = 0;
    this.winner = null; this.matchWinner = null;
    this.slowmo = 0; this.hitstop = 0; this.shake = 0;
    this.sparks = []; this.floaters = []; this.projectiles = [];
    this.startRound();
  }
  startRound() {
    this.a.x = 430; this.b.x = 850; this.a.y = this.b.y = GROUND_Y;
    for (const f of [this.a, this.b]) {
      f.hp = f.def.hp; f.displayHp = f.def.hp; f.meter = 0;
      f.state = 'idle'; f.stateT = 0; f.attack = null; f.vx = 0; f.vy = 0;
      f.combo = 0; f.airborne = false; f.blocking = false;
    }
    this.a.facing = 1; this.b.facing = -1;
    this.phase = 'intro'; this.phaseT = 0; this.timer = ROUND_TIME;
    this.slowmo = 0; this.hitstop = 0;
    this.winner = null; this.projectiles = []; this.sparks = []; this.floaters = [];
    this.onEvent({ type: 'round', round: this.round });
  }
  other(f) { return f === this.a ? this.b : this.a; }

  // One fixed 60 Hz tick. `ia`, `ib` are intent objects (or null).
  tick(ia, ib) {
    this.phaseT++;
    // Delayed (chip) health bar catches up toward real hp.
    for (const f of [this.a, this.b]) {
      if (f.displayHp > f.hp) f.displayHp = Math.max(f.hp, f.displayHp - 0.35);
    }
    if (this.hitstop > 0) { this.hitstop--; return; }
    if (this.slowmo > 0) this.slowmo--;
    if (this.phase === 'intro') {
      if (this.phaseT > 100) { this.phase = 'fight'; this.phaseT = 0; this.onEvent({ type: 'fight' }); }
      return;
    }
    if (this.phase === 'roundEnd') {
      if (this.phaseT > 150) {
        if (this.matchWinner) { this.phase = 'matchEnd'; this.phaseT = 0; }
        else { this.round++; this.startRound(); }
      }
      this._updateFx(); return;
    }
    if (this.phase === 'matchEnd') { this._updateFx(); return; }
    // Timer counts down only during the fight.
    this.timerAcc++;
    if (this.timerAcc >= 60) { this.timerAcc = 0; this.timer--; if (this.timer <= 0) { this._timeUp(); return; } }
    this._stepFighter(this.a, ia, this.b);
    this._stepFighter(this.b, ib, this.a);
    this._separation();
    this._updateProjectiles();
    this._updateFx();
  }

  _stepFighter(f, inp, foe) {
    f.stateT++;
    if (f.dashCd > 0) f.dashCd--;
    if (f.comboTimer > 0) { f.comboTimer--; if (f.comboTimer === 0) f.combo = 0; }
    // Face the opponent while grounded.
    if (!f.airborne && f.state !== 'attack') f.facing = foe.x >= f.x ? 1 : -1;
    if (f.state === 'ko') return;
    if (f.state === 'hitstun' || f.state === 'blockstun') {
      if (f.stateT >= f.hitstun) { f.state = 'idle'; f.stateT = 0; }
      this._physics(f); return;
    }
    if (f.state === 'launched') {
      this._physics(f);
      if (!f.airborne) { f.state = 'idle'; f.stateT = 0; }
      return;
    }
    if (f.state === 'attack') {
      const mv = f.def.moves[f.attack];
      f.attackT++;
      if (f.attackT === mv.startup) this.onEvent({ type: 'whoosh', f });
      if (!f.attackHit && f.attackT >= mv.startup && f.attackT < mv.startup + mv.active) {
        this._tryHit(f, foe, mv);
      }
      const total = mv.startup + mv.active + mv.recovery;
      if (f.attackT >= total) { f.state = 'idle'; f.stateT = 0; f.attack = null; }
      this._physics(f); return;
    }
    if (f.state === 'dash') {
      f.x += f.dashDir * 9;
      if (f.stateT >= 10) { f.state = 'idle'; f.stateT = 0; }
      this._clamp(f); return;
    }
    // Grounded, actionable.
    f.blocking = !!(inp && inp.back && !f.airborne);
    f.crouch = !!(inp && inp.down);
    if (inp && inp.attack) {
      const mv = f.def.moves[inp.attack];
      if (inp.attack === 'special' && f.meter < SPECIAL_COST) {
        this.onEvent({ type: 'denied', f });
      } else {
        if (inp.attack === 'special') f.meter -= SPECIAL_COST;
        f.state = 'attack'; f.stateT = 0; f.attack = inp.attack; f.attackT = 0; f.attackHit = false;
        if (inp.attack === 'special' && mv.projectile) {
          this.projectiles.push({ x: f.x + f.facing * 60, y: f.y - 70, vx: f.facing * 9, owner: f, dmg: mv.damage, life: 90 });
          this.onEvent({ type: 'special', f });
        } else if (inp.attack === 'special') this.onEvent({ type: 'special', f });
        return;
      }
    }
    if (inp && inp.dash && f.dashCd === 0) {
      f.state = 'dash'; f.stateT = 0; f.dashDir = inp.fwd ? f.facing : -f.facing; f.dashCd = 18; return;
    }
    if (inp && inp.up && !f.airborne) {
      f.vy = f.def.jumpVel; f.airborne = true; f.state = 'jump'; f.stateT = 0;
      this.onEvent({ type: 'jump', f }); return;
    }
    if (inp && (inp.left || inp.right)) {
      const dir = inp.left ? -1 : 1;
      f.x += dir * f.def.speed * (f.crouch ? 0 : 1);
      f.state = f.crouch ? 'crouch' : 'walk';
    } else {
      f.state = f.crouch ? 'crouch' : 'idle';
    }
    this._physics(f);
  }

  _physics(f) {
    if (f.airborne) {
      f.vy += GRAVITY; f.y += f.vy;
      if (f.y >= GROUND_Y) { f.y = GROUND_Y; f.vy = 0; f.airborne = false; if (f.state === 'jump') { f.state = 'idle'; f.stateT = 0; } }
    }
    this._clamp(f);
  }
  _clamp(f) { f.x = Math.max(70, Math.min(STAGE_W - 70, f.x)); }

  _separation() {
    const min = 56;
    const d = this.b.x - this.a.x;
    if (Math.abs(d) < min && !this.a.airborne && !this.b.airborne) {
      const push = (min - Math.abs(d)) / 2 * Math.sign(d || 1);
      this.a.x -= push; this.b.x += push; this._clamp(this.a); this._clamp(this.b);
    }
  }

  _tryHit(att, def, mv) {
    const reach = mv.range + def.def.width / 2;
    const dist = Math.abs(def.x - att.x);
    const inFront = Math.sign(def.x - att.x) === att.facing || dist < 20;
    const verticalOk = Math.abs(def.y - att.y) < 150;
    if (!inFront || !verticalOk || dist > reach) return; // whiff: full recovery, punishable
    att.attackHit = true;
    const blocked = def.blocking && !def.airborne && def.state !== 'attack';
    const scale = comboScale(att.combo + 1);
    let dmg = Math.max(1, Math.round(mv.damage * scale));
    const hx = def.x + (att.facing * -8);
    if (blocked) {
      dmg = Math.max(1, Math.round(dmg * 0.2)); // chip damage through block
      def.hp -= dmg; def.state = 'blockstun'; def.stateT = 0; def.hitstun = 8;
      def.meter = Math.min(METER_MAX, def.meter + 6);
      att.meter = Math.min(METER_MAX, att.meter + 3);
      this._spark(hx, def.y - 80, '#9be8ff', 6);
      this.onEvent({ type: 'block', f: def, dmg });
    } else {
      def.hp -= dmg;
      att.combo++; att.comboTimer = 90;
      def.meter = Math.min(METER_MAX, def.meter + 8);
      att.meter = Math.min(METER_MAX, att.meter + 10);
      def.x += att.facing * mv.push;
      this._spark(hx, def.y - 80, '#ffb347', 12);
      this.floaters.push({ x: hx, y: def.y - 110, txt: String(dmg), t: 0, color: att.combo > 1 ? '#ffd23f' : '#ffffff' });
      this.hitstop = mv.kind === 'special' ? 7 : 4;
      this.shake = mv.kind === 'special' ? 9 : 5;
      this.onEvent({ type: 'hit', f: def, dmg, combo: att.combo, heavy: mv.damage >= 15 });
      if (mv.launch) {
        def.state = 'launched'; def.stateT = 0; def.vy = mv.launch; def.airborne = true;
      } else {
        def.state = 'hitstun'; def.stateT = 0; def.hitstun = mv.damage >= 15 ? 20 : 13;
      }
      if (def.hp <= 0) { def.hp = 0; this._ko(att, def); }
    }
    if (def.hp <= 0 && def.state !== 'ko') { def.hp = 0; this._ko(att, def); }
  }

  _updateProjectiles() {
    for (const p of this.projectiles) {
      p.x += p.vx; p.life--;
      const foe = this.other(p.owner);
      if (Math.abs(foe.x - p.x) < 50 && Math.abs(foe.y - p.y) < 140 && foe.state !== 'ko') {
        const blocked = foe.blocking && !foe.airborne;
        const dmg = blocked ? 4 : p.dmg;
        foe.hp -= dmg;
        if (blocked) { foe.state = 'blockstun'; foe.stateT = 0; foe.hitstun = 8; this.onEvent({ type: 'block', f: foe, dmg }); }
        else {
          foe.state = 'hitstun'; foe.stateT = 0; foe.hitstun = 16;
          this._spark(p.x, p.y, '#ff7a2f', 10);
          this.floaters.push({ x: p.x, y: foe.y - 110, txt: String(dmg), t: 0, color: '#ff9a5c' });
          this.hitstop = 5; this.shake = 6;
          this.onEvent({ type: 'hit', f: foe, dmg, combo: 0, heavy: true });
          if (foe.hp <= 0) { foe.hp = 0; this._ko(p.owner, foe); }
        }
        p.life = 0;
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0 && p.x > 0 && p.x < STAGE_W);
  }

  _updateFx() {
    for (const s of this.sparks) { s.t++; s.x += s.vx; s.y += s.vy; s.vy += 0.3; }
    this.sparks = this.sparks.filter((s) => s.t < 18);
    for (const fl of this.floaters) { fl.t++; fl.y -= 1.4; }
    this.floaters = this.floaters.filter((fl) => fl.t < 45);
    if (this.shake > 0) this.shake--;
  }
  _spark(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.4;
      this.sparks.push({ x, y, vx: Math.cos(a) * (2 + (i % 3)), vy: Math.sin(a) * 2 - 1, t: 0, color });
    }
  }

  _ko(att, def) {
    def.state = 'ko'; def.stateT = 0; def.hp = 0;
    att.roundsWon++;
    this.winner = att; this.phase = 'roundEnd'; this.phaseT = 0;
    this.slowmo = 50; this.shake = 14;
    this.onEvent({ type: 'ko', winner: att });
    if (att.roundsWon >= 2) this.matchWinner = att;
  }
  _timeUp() {
    const aw = this.a.hp > this.b.hp ? this.a : this.b.hp > this.a.hp ? this.b : null;
    if (aw) {
      aw.roundsWon++;
      this.winner = aw;
      const loser = this.other(aw); loser.state = 'ko'; loser.stateT = 0;
      if (aw.roundsWon >= 2) this.matchWinner = aw;
    } else { this.winner = null; }
    this.phase = 'roundEnd'; this.phaseT = 0;
    this.onEvent({ type: 'timeup', winner: aw });
  }
}
