// render.js — all drawing. One job: turn engine state into a picture
// on the 1280x800 canvas. Fighters are drawn as original vector shapes
// (no images, no fonts from the network); the stage is a dusk temple
// roof with torii silhouette, lanterns and drifting ember particles.
import { STAGE_W, STAGE_H, GROUND_Y, ROUND_TIME } from './engine.js';
import { METER_MAX, SPECIAL_COST } from './fighters.js';

export class Renderer {
  constructor(canvas, rng) {
    this.c = canvas; this.ctx = canvas.getContext('2d');
    this.rng = rng;
    this.embers = [];
    for (let i = 0; i < 70; i++) {
      this.embers.push({ x: rng() * STAGE_W, y: rng() * STAGE_H, s: 0.5 + rng() * 1.8, v: 0.3 + rng() * 0.9, drift: (rng() - 0.5) * 0.5, layer: rng() < 0.5 ? 0 : 1, tw: rng() * 6 });
    }
  }
  draw(game) {
    const { ctx } = this; const e = game.engine;
    ctx.save();
    if (e.shake > 0) ctx.translate((this.rng() - 0.5) * e.shake, (this.rng() - 0.5) * e.shake);
    this._stage(game.frame);
    this._projectiles(e);
    this._fighter(e.a, game.frame);
    this._fighter(e.b, game.frame);
    this._sparks(e);
    this._floaters(e);
    ctx.restore();
    this._hud(game);
    this._overlay(game);
  }
  _stage(frame) {
    const { ctx } = this;
    const g = ctx.createLinearGradient(0, 0, 0, STAGE_H);
    g.addColorStop(0, '#2b1a4e'); g.addColorStop(0.45, '#7a2f4e'); g.addColorStop(0.7, '#e2603a'); g.addColorStop(1, '#3a1c33');
    ctx.fillStyle = g; ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    // Sun low on the horizon, above the roofline so it stays visible.
    ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(640, 400, 64, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,179,71,0.25)'; ctx.beginPath(); ctx.arc(640, 400, 96, 0, Math.PI * 2); ctx.fill();
    // Distant torii silhouette.
    ctx.fillStyle = '#241233';
    ctx.fillRect(880, 420, 14, 150); ctx.fillRect(1020, 420, 14, 150);
    ctx.fillRect(860, 400, 194, 18); ctx.fillRect(880, 448, 154, 12);
    // Temple roof line.
    ctx.fillStyle = '#1c0f2a';
    ctx.beginPath(); ctx.moveTo(0, 470); ctx.lineTo(200, 430); ctx.lineTo(640, 470); ctx.lineTo(1080, 430); ctx.lineTo(1280, 470); ctx.lineTo(1280, 800); ctx.lineTo(0, 800); ctx.closePath(); ctx.fill();
    // Roof tiles hint.
    ctx.fillStyle = '#2c1838';
    for (let x = 0; x < STAGE_W; x += 46) { ctx.fillRect(x, 500 + Math.sin(x * 0.01) * 8, 22, 10); }
    // Ground: stone floor of the roof.
    ctx.fillStyle = '#4a2b3d'; ctx.fillRect(0, GROUND_Y, STAGE_W, STAGE_H - GROUND_Y);
    ctx.fillStyle = '#5d3a4a'; ctx.fillRect(0, GROUND_Y, STAGE_W, 6);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let x = 40; x < STAGE_W; x += 120) ctx.fillRect(x, GROUND_Y + 40, 3, STAGE_H - GROUND_Y - 40);
    // Lanterns hanging left and right, swaying gently.
    for (const lx of [110, 1170]) {
      const sway = Math.sin(frame * 0.02 + lx) * 6;
      ctx.strokeStyle = '#1c0f2a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(lx, 470); ctx.lineTo(lx + sway, 540); ctx.stroke();
      ctx.fillStyle = '#ff5a3c'; ctx.beginPath(); ctx.ellipse(lx + sway, 570, 22, 30, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(lx + sway, 570, 12, 20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,90,60,0.18)'; ctx.beginPath(); ctx.arc(lx + sway, 570, 60, 0, Math.PI * 2); ctx.fill();
    }
    // Drifting embers, two parallax layers, always behind the fighters.
    for (const em of this.embers) {
      em.y -= em.v; em.x += em.drift + Math.sin(frame * 0.01 + em.tw) * 0.3;
      if (em.y < -10) { em.y = STAGE_H + 10; em.x = this.rng() * STAGE_W; }
      const a = 0.35 + 0.4 * Math.abs(Math.sin(frame * 0.03 + em.tw));
      ctx.fillStyle = em.layer ? `rgba(255,150,60,${a})` : `rgba(255,200,110,${a * 0.7})`;
      ctx.beginPath(); ctx.arc(em.x, em.y, em.s, 0, Math.PI * 2); ctx.fill();
    }
  }
  _projectiles(e) {
    const { ctx } = this;
    for (const p of e.projectiles) {
      ctx.fillStyle = '#ff7a2f'; ctx.beginPath(); ctx.arc(p.x, p.y, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, Math.PI * 2); ctx.fill();
    }
  }
  _fighter(f, frame) {
    const { ctx } = this; const d = f.def;
    const x = f.x, feet = f.y;
    const h = d.height * (f.crouch || f.state === 'crouch' ? 0.72 : 1);
    const bob = f.state === 'idle' ? Math.sin(frame * 0.08 + (f === this._lastA ? 0 : 2)) * 2 : 0;
    ctx.save(); ctx.translate(x, feet - bob);
    if (f.state === 'hitstun' || f.state === 'launched') ctx.globalAlpha = 0.9;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(0, 2, 42, 8, 0, 0, Math.PI * 2); ctx.fill();
    const facing = f.facing; ctx.scale(facing * 1.25, 1.25);
    const flash = f.state === 'hitstun' || f.state === 'blockstun';
    const body = flash ? '#ffffff' : d.color;
    const dark = flash ? '#dddddd' : d.dark;
    // Legs.
    ctx.fillStyle = dark;
    if (f.airborne || f.state === 'launched') {
      ctx.fillRect(-16, -46, 12, 40); ctx.fillRect(6, -40, 12, 34);
    } else if (f.state === 'walk') {
      const s = Math.sin(frame * 0.25) * 10;
      ctx.fillRect(-14 + s, -44, 11, 44); ctx.fillRect(4 - s, -44, 11, 44);
    } else if (f.crouch) {
      ctx.fillRect(-20, -30, 40, 12);
    } else {
      ctx.fillRect(-14, -46, 11, 46); ctx.fillRect(4, -46, 11, 46);
    }
    // Torso.
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.moveTo(-20, -46); ctx.lineTo(20, -46); ctx.lineTo(15, -92); ctx.lineTo(-15, -92); ctx.closePath(); ctx.fill();
    ctx.fillStyle = d.accent; ctx.fillRect(-20, -52, 40, 6);
    // Arms / attack pose.
    ctx.fillStyle = d.skin;
    const mv = f.attack ? d.moves[f.attack] : null;
    const attacking = f.state === 'attack' && mv;
    const ext = attacking ? Math.min(1, f.attackT / Math.max(1, mv.startup)) : 0;
    if (attacking && mv.kind === 'kick') {
      ctx.fillStyle = dark;
      ctx.fillRect(10, -70 + ext * 6, 26 + ext * (mv.range - 60) * 0.55, 12);
      ctx.fillStyle = d.skin; ctx.fillRect(-24, -88, 12, 26);
    } else if (attacking && mv.kind === 'upper') {
      ctx.fillRect(8, -118 - ext * 10, 12, 34);
      ctx.fillRect(-24, -88, 12, 26);
    } else if (attacking) {
      // Punch / special: arm reaches forward, longer as startup completes.
      ctx.fillRect(8, -88, 18 + ext * (mv.range - 50) * 0.5, 11);
      ctx.fillRect(-24, -84, 12, 24);
      if (mv.kind === 'special') {
        ctx.fillStyle = '#ffd23f';
        ctx.beginPath(); ctx.arc(26 + ext * (mv.range - 50) * 0.5, -82, 10 + ext * 6, 0, Math.PI * 2); ctx.fill();
      }
    } else if (f.blocking || f.state === 'blockstun') {
      ctx.fillRect(6, -96, 12, 34); ctx.fillRect(-2, -96, 12, 34);
    } else {
      const swing = f.state === 'walk' ? Math.sin(frame * 0.25) * 6 : 0;
      ctx.fillRect(10 + swing, -88, 11, 30); ctx.fillRect(-22 - swing, -88, 11, 30);
    }
    // Head.
    ctx.fillStyle = d.skin; ctx.beginPath(); ctx.arc(0, -104, 15, 0, Math.PI * 2); ctx.fill();
    if (d.id === 'kiri') {
      // Headband + trailing scarf, the fast fighter's silhouette.
      ctx.fillStyle = d.accent; ctx.fillRect(-15, -112, 30, 5);
      ctx.fillStyle = d.color;
      ctx.beginPath(); ctx.moveTo(-14, -108); ctx.lineTo(-34 - Math.sin(frame * 0.15) * 6, -96); ctx.lineTo(-14, -100); ctx.closePath(); ctx.fill();
    } else {
      // Wide warden hat, the slow fighter's silhouette.
      ctx.fillStyle = d.dark; ctx.fillRect(-24, -116, 48, 6);
      ctx.fillRect(-12, -130, 24, 16);
      ctx.fillStyle = d.accent; ctx.fillRect(-12, -118, 24, 3);
    }
    // Eye.
    ctx.fillStyle = '#1c0f2a'; ctx.fillRect(6, -106, 4, 4);
    ctx.restore();
  }
  _sparks(e) {
    const { ctx } = this;
    for (const s of e.sparks) {
      ctx.globalAlpha = Math.max(0, 1 - s.t / 18);
      ctx.fillStyle = s.color; ctx.fillRect(s.x - 3, s.y - 3, 6, 6);
    }
    ctx.globalAlpha = 1;
  }
  _floaters(e) {
    const { ctx } = this;
    for (const fl of e.floaters) {
      ctx.globalAlpha = Math.max(0, 1 - fl.t / 45);
      ctx.fillStyle = fl.color; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(fl.txt, fl.x, fl.y);
    }
    ctx.globalAlpha = 1;
  }
  _bar(x, y, w, h, frac, color, ghost, alignRight) {
    const { ctx } = this;
    ctx.fillStyle = '#160a20'; ctx.fillRect(x, y, w, h);
    const gw = w * Math.max(0, Math.min(1, ghost));
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    if (alignRight) ctx.fillRect(x + w - gw, y, gw, h); else ctx.fillRect(x, y, gw, h);
    ctx.fillStyle = color;
    const fw = w * Math.max(0, Math.min(1, frac));
    if (alignRight) ctx.fillRect(x + w - fw, y, fw, h); else ctx.fillRect(x, y, fw, h);
    ctx.strokeStyle = '#0d0518'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  }
  _hud(game) {
    const { ctx } = this; const e = game.engine;
    if (game.screen === 'title' || game.screen === 'controls') return;
    // Health bars.
    this._bar(40, 28, 500, 26, e.a.hp / 100, '#ff4d4d', e.a.displayHp / 100, false);
    this._bar(740, 28, 500, 26, e.b.hp / 100, '#ff4d4d', e.b.displayHp / 100, true);
    // Meter bars.
    this._bar(40, 60, 500, 12, e.a.meter / METER_MAX, '#ffd23f', e.a.meter / METER_MAX, false);
    this._bar(740, 60, 500, 12, e.b.meter / METER_MAX, '#ffd23f', e.b.meter / METER_MAX, true);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('METER  ' + (e.a.meter >= SPECIAL_COST ? 'SPECIAL READY (K)' : Math.floor(e.a.meter) + '/50'), 40, 92);
    ctx.textAlign = 'right';
    ctx.fillText('METER  ' + (e.b.meter >= SPECIAL_COST ? 'SPECIAL READY' : Math.floor(e.b.meter) + '/50'), 1240, 92);
    // Names, timer, round pips.
    ctx.textAlign = 'left'; ctx.font = 'bold 20px sans-serif';
    ctx.fillStyle = e.a.def.color; ctx.fillText('P1  ' + e.a.def.name, 40, 118);
    ctx.textAlign = 'right'; ctx.fillStyle = e.b.def.color;
    ctx.fillText(e.b.def.name + '  P2' + (game.mode === 'cpu' ? ' (CPU)' : ''), 1240, 118);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = 'bold 44px sans-serif';
    ctx.fillText(String(Math.max(0, e.timer)), 640, 66);
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('ROUND ' + e.round, 640, 92);
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = i < e.a.roundsWon ? '#ffd23f' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(580 - i * 26, 112, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i < e.b.roundsWon ? '#ffd23f' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(700 + i * 26, 112, 9, 0, Math.PI * 2); ctx.fill();
    }
    // Combo counter.
    for (const f of [e.a, e.b]) {
      if (f.combo >= 2) {
        ctx.textAlign = f === e.a ? 'left' : 'right';
        ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 30px sans-serif';
        ctx.fillText(f.combo + ' HITS!', f === e.a ? 40 : 1240, 170);
        ctx.font = '15px sans-serif'; ctx.fillStyle = '#fff';
        ctx.fillText('combo damage scaled', f === e.a ? 40 : 1240, 192);
      }
    }
    if (game.paused) {
      ctx.fillStyle = 'rgba(10,5,20,0.65)'; ctx.fillRect(0, 0, STAGE_W, STAGE_H);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = 'bold 54px sans-serif';
      ctx.fillText('PAUSED', 640, 380);
      ctx.font = '20px sans-serif'; ctx.fillText('Esc / P to resume  -  M mute', 640, 420);
    }
  }
  _overlay(game) {
    const { ctx } = this; const e = game.engine;
    ctx.textAlign = 'center';
    if (game.screen === 'fight') {
      if (e.phase === 'intro') {
        ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 64px sans-serif';
        ctx.fillText('ROUND ' + e.round, 640, 340);
        ctx.fillStyle = '#fff'; ctx.font = '20px sans-serif';
        ctx.fillText(e.a.def.name + '  vs  ' + e.b.def.name, 640, 380);
      } else if (e.phase === 'fight' && e.phaseT < 40) {
        ctx.fillStyle = '#ff5a3c'; ctx.font = 'bold 84px sans-serif';
        ctx.fillText('FIGHT!', 640, 340);
      } else if (e.phase === 'roundEnd') {
        if (e.winner) {
          ctx.fillStyle = '#ff5a3c'; ctx.font = 'bold 84px sans-serif';
          ctx.fillText('K.O.', 640, 330);
          ctx.fillStyle = '#fff'; ctx.font = 'bold 30px sans-serif';
          ctx.fillText(e.winner.def.name + ' takes the round', 640, 380);
        } else {
          ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 72px sans-serif';
          ctx.fillText('TIME UP', 640, 330);
          ctx.fillStyle = '#fff'; ctx.font = '22px sans-serif';
          ctx.fillText('Draw round, no point', 640, 380);
        }
      } else if (e.phase === 'matchEnd') {
        ctx.fillStyle = 'rgba(10,5,20,0.7)'; ctx.fillRect(0, 0, STAGE_W, STAGE_H);
        ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 72px sans-serif';
        ctx.fillText((e.matchWinner ? e.matchWinner.def.name : 'DRAW') + ' WINS', 640, 320);
        ctx.fillStyle = '#fff'; ctx.font = '24px sans-serif';
        ctx.fillText(e.a.roundsWon + ' - ' + e.b.roundsWon + '  |  ' + e.a.def.name + ' vs ' + e.b.def.name, 640, 370);
        ctx.font = '20px sans-serif';
        ctx.fillText('Press R or click REMATCH to fight again, T for title', 640, 430);
        ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 24px sans-serif';
        ctx.fillText('[ REMATCH ]', 640, 500);
      }
    }
  }
  // Title + controls screens are drawn by screens.js through this helper.
  panel(x, y, w, h) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(16,8,28,0.82)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#ff7a2f'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  }
  button(x, y, w, h, label, hot, small) {
    const { ctx } = this;
    ctx.fillStyle = hot ? '#ff7a2f' : 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = hot ? '#1c0f2a' : '#fff';
    ctx.font = 'bold ' + (small ? 18 : 22) + 'px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + (small ? 6 : 8));
    return { x, y, w, h };
  }
}
