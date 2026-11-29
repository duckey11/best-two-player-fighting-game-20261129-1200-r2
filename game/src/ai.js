// ai.js — the CPU opponent. One job: readable state decisions each
// tick, driven by distance, health, meter and the opponent's state.
// States: approach (walk in), poke (attack at max range), punish (heavy
// whiffed: walk in and hit hard), block (hold back), retreat (low HP),
// special (meter full: spend it). Difficulty scales reaction speed,
// aggression and how often it blocks or punishes.
import { makeRng } from './rng.js';

export const DIFFICULTY = {
  easy:   { react: 26, aggro: 0.35, block: 0.12, punish: 0.25, label: 'EASY' },
  normal: { react: 16, aggro: 0.55, block: 0.28, punish: 0.55, label: 'NORMAL' },
  hard:   { react: 8,  aggro: 0.75, block: 0.45, punish: 0.85, label: 'HARD' },
};

export class AI {
  constructor(difficulty, seed) {
    this.cfg = DIFFICULTY[difficulty] || DIFFICULTY.normal;
    this.rng = makeRng(seed ^ 0xA11CE);
    this.cool = 0; this.plan = 'approach'; this.planT = 0;
  }
  // Returns an intent object shaped like input.js intents.
  decide(me, foe) {
    this.cool--; this.planT++;
    const dist = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 1 : -1;
    const intent = { left: false, right: false, up: false, down: false, back: false, fwd: false, dash: false, attack: null };
    if (me.state === 'attack' || me.state === 'hitstun' || me.state === 'blockstun' || me.state === 'launched' || me.state === 'ko') return intent;
    // Re-plan on the reaction clock, or when the situation flips.
    const foeWhiffed = foe.state === 'attack' && foe.attackT > (foe.def.moves[foe.attack].startup + foe.def.moves[foe.attack].active);
    if (this.cool <= 0 || this.planT > 90) {
      this.cool = this.cfg.react + Math.floor(this.rng() * 10);
      this.planT = 0;
      const r = this.rng();
      if (me.meter >= 50 && r < 0.6) this.plan = 'special';
      else if (foeWhiffed && r < this.cfg.punish) this.plan = 'punish';
      else if (me.hp < 25 && r < 0.5) this.plan = 'retreat';
      else if (foe.state === 'attack' && r < this.cfg.block) this.plan = 'block';
      else if (dist > (me.def.moves.mid.range + 30)) this.plan = 'approach';
      else this.plan = 'poke';
    }
    if (this.plan === 'block') { intent.back = true; if (toward === 1) intent.left = true; else intent.right = true; return intent; }
    if (this.plan === 'retreat') {
      if (toward === 1) intent.left = true; else intent.right = true;
      intent.back = true; return intent;
    }
    if (this.plan === 'approach') {
      if (toward === 1) intent.right = true; else intent.left = true;
      intent.fwd = true;
      if (this.rng() < 0.04) intent.dash = true;
      if (dist < 200 && this.rng() < 0.08) intent.up = true;
      return intent;
    }
    if (this.plan === 'punish') {
      if (dist > me.def.moves.heavy.range) { if (toward === 1) intent.right = true; else intent.left = true; intent.fwd = true; }
      else intent.attack = 'heavy';
      return intent;
    }
    if (this.plan === 'special') {
      if (dist > me.def.moves.special.range) { if (toward === 1) intent.right = true; else intent.left = true; intent.fwd = true; }
      else intent.attack = 'special';
      return intent;
    }
    // poke: attack at the edge of a move's range, then back off sometimes.
    const inJab = dist < me.def.moves.jab.range;
    const inMid = dist < me.def.moves.mid.range;
    const inHeavy = dist < me.def.moves.heavy.range * 0.9;
    const r = this.rng();
    if (inJab && r < this.cfg.aggro) intent.attack = this.rng() < 0.7 ? 'jab' : 'mid';
    else if (inMid && r < this.cfg.aggro * 0.8) intent.attack = this.rng() < 0.6 ? 'mid' : 'launcher';
    else if (inHeavy && r < this.cfg.aggro * 0.4) intent.attack = 'heavy';
    else if (dist > me.def.moves.mid.range) { if (toward === 1) intent.right = true; else intent.left = true; intent.fwd = true; }
    else if (this.rng() < 0.2) { if (toward === 1) intent.left = true; else intent.right = true; intent.back = true; }
    return intent;
  }
}
