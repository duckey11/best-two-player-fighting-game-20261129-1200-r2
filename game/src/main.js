// main.js — game shell. One job: own the loop and the screen state
// machine, and wire engine + input + AI + audio + renderer together.
// Simulation runs at a fixed 60 Hz, decoupled from render rate; a
// slow-motion KO just stretches real time, never the simulation step.
import { Engine, ROUND_TIME } from './engine.js';
import { Input, P1_KEYS, P2_KEYS } from './input.js';
import { AI } from './ai.js';
import { AudioSys } from './audio.js';
import { Renderer } from './render.js';
import { Screens } from './screens.js';
import { applyShot } from './shots.js';
import { makeRng } from './rng.js';

const params = new URLSearchParams(location.search);
const SEED = parseInt(params.get('seed') || '1337', 10) || 1337;

export class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.canvas.width = 1280; this.canvas.height = 800;
    this.rng = makeRng(SEED);
    this.audio = new AudioSys();
    this.input = new Input();
    this.engine = new Engine(SEED, (ev) => this._onEvent(ev));
    this.renderer = new Renderer(this.canvas, makeRng(SEED ^ 0xE1B5));
    this.screens = new Screens(this);
    this.screen = 'title'; // title | controls | fight
    this.mode = 'cpu';     // cpu | 2p
    this.ai = new AI('normal', SEED);
    this.paused = false;
    this.frame = 0;
    this.acc = 0; this.last = performance.now();
    this.shot = params.get('shot');
    if (this.shot) applyShot(this, this.shot);
    // Test / automation hook: state only, no cheats beyond starting a match.
    window.__ember = {
      game: this,
      state: () => ({
        screen: this.screen, mode: this.mode, paused: this.paused,
        phase: this.engine.phase, round: this.engine.round,
        timer: this.engine.timer,
        hpA: this.engine.a.hp, hpB: this.engine.b.hp,
        meterA: this.engine.a.meter, meterB: this.engine.b.meter,
        winsA: this.engine.a.roundsWon, winsB: this.engine.b.roundsWon,
        winner: this.engine.matchWinner ? this.engine.matchWinner.def.id : null,
      }),
      start: (mode, diff) => this.startMatch(mode, diff),
    };
    requestAnimationFrame((t) => this._loop(t));
  }
  startMatch(mode, diff) {
    this.mode = mode || 'cpu';
    this.ai = new AI(diff || 'normal', SEED + this.engine.round);
    this.engine.resetMatch();
    this.screen = 'fight'; this.paused = false;
    this.audio.ensure(); this.audio.startMusic();
    this.audio.round();
  }
  _onEvent(ev) {
    const a = this.audio;
    if (ev.type === 'hit') a.hit(ev.heavy ? 1 : 0.4);
    else if (ev.type === 'block') a.block();
    else if (ev.type === 'whoosh') a.whoosh();
    else if (ev.type === 'jump') a.jump();
    else if (ev.type === 'special') a.special();
    else if (ev.type === 'ko') { a.ko(); }
    else if (ev.type === 'round') a.round();
  }
  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));
    let dt = now - this.last; this.last = now;
    if (dt > 250) dt = 250;
    // Slow-motion on KO: stretch real time, keep the 60 Hz step intact.
    const scale = this.engine.slowmo > 0 ? 0.35 : 1;
    this.acc += dt * scale;
    let steps = 0;
    while (this.acc >= 1000 / 60 && steps < 5) {
      this.acc -= 1000 / 60; steps++;
      this._tick();
    }
    if (steps === 5) this.acc = 0;
    this.frame++;
    this._draw();
  }
  _tick() {
    const inp = this.input;
    // Global keys.
    if (inp.anyHit(['KeyM'])) { const m = this.audio.toggleMute(); if (!m) this.audio.ensure(); }
    if (this.screen === 'title') {
      if (inp.anyHit(['Digit1', 'Numpad1'])) this.startMatch('cpu', this.screens.diff);
      else if (inp.anyHit(['Digit2', 'Numpad2'])) this.startMatch('2p', null);
      else if (inp.anyHit(['KeyC'])) this.screen = 'controls';
      if (inp.mouse.clicked) { const { x, y } = inp.mouse; this.screens.click(x, y); this.audio.ensure(); }
    } else if (this.screen === 'controls') {
      if (inp.anyHit(['Escape', 'KeyC', 'Enter'])) this.screen = 'title';
      if (inp.mouse.clicked) this.screens.click(inp.mouse.x, inp.mouse.y);
    } else if (this.screen === 'fight') {
      if (inp.anyHit(['Escape', 'KeyP'])) { this.paused = !this.paused; this.audio.select(); }
      if (this.engine.phase === 'matchEnd') {
        if (inp.anyHit(['KeyR'])) this.startMatch(this.mode, this.screens.diff);
        else if (inp.anyHit(['KeyT'])) this.screen = 'title';
        if (inp.mouse.clicked && inp.mouse.y > 470 && inp.mouse.y < 530) this.startMatch(this.mode, this.screens.diff);
      }
      if (!this.paused) {
        const ia = inp.intent(P1_KEYS, this.engine.a.facing);
        const ib = this.mode === 'cpu'
          ? this.ai.decide(this.engine.b, this.engine.a)
          : inp.intent(P2_KEYS, this.engine.b.facing);
        this.engine.tick(ia, ib);
      }
    }
    inp.endTick();
  }
  _draw() {
    const r = this.renderer;
    if (this.screen === 'title') this.screens.drawTitle(r);
    else if (this.screen === 'controls') this.screens.drawControls(r);
    else r.draw(this);
  }
}

new Game();
