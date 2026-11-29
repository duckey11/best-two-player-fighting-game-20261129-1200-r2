// screens.js — title, controls and mode select. One job: the menus
// outside a fight. Buttons are hit-tested in game coordinates (the
// canvas is fixed 1280x800, so mouse coords map 1:1), and keyboard
// shortcuts mirror every button so the game is fully playable without
// a mouse.
export const CONTROLS_TEXT = [
  'P1 (KIRI, fast): A/D move, W jump, S crouch, F jab, G mid, H heavy,',
  'J launcher (juggle), K special (50 meter), Shift dash, hold A to block.',
  'P2 (BORO, power): Arrows move/jump/crouch, 1 jab, 2 mid, 3 heavy,',
  '0 launcher, Enter special (50 meter), Shift dash, hold arrow away to block.',
  'Esc/P pause, M mute, R rematch at the end screen.',
  'Block by holding AWAY from your opponent. Chip damage still leaks through.',
  'Heavy whiffs are slow: 24-34 frames of recovery. Punish them.',
];

export class Screens {
  constructor(game) { this.game = game; this.buttons = []; this.diff = 'normal'; }
  click(x, y) {
    for (const b of this.buttons) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.onClick(); return true; }
    }
    return false;
  }
  drawTitle(r) {
    const { ctx } = r; const g = this.game;
    r._stage(g.frame);
    ctx.fillStyle = 'rgba(16,8,28,0.55)'; ctx.fillRect(0, 0, 1280, 800);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff7a2f'; ctx.font = 'bold 96px sans-serif';
    ctx.fillText('EMBER CLASH', 640, 180);
    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 26px sans-serif';
    ctx.fillText('two friends settle it with fists and fire above the old temple', 640, 224);
    ctx.fillStyle = '#fff'; ctx.font = '20px sans-serif';
    ctx.fillText('KIRI, the Ember Dancer (fast, short reach)  vs  BORO, the Temple Warden (slow, long reach)', 640, 268);
    this.buttons = [];
    const mk = (x, y, w, h, label, fn, hot) => { const b = r.button(x, y, w, h, label, hot); b.onClick = fn; this.buttons.push(b); };
    mk(440, 310, 400, 56, '1 PLAYER vs CPU', () => g.startMatch('cpu', this.diff));
    mk(440, 380, 400, 56, '2 PLAYERS (same keyboard)', () => g.startMatch('2p', null));
    mk(440, 450, 400, 56, 'HOW TO PLAY', () => { g.screen = 'controls'; });
    // Difficulty row.
    ctx.fillStyle = '#fff'; ctx.font = 'bold 18px sans-serif';
    ctx.fillText('CPU DIFFICULTY', 640, 548);
    for (const [i, d] of ['easy', 'normal', 'hard'].entries()) {
      mk(430 + i * 150, 565, 130, 44, d.toUpperCase(), () => { this.diff = d; g.audio.select(); }, this.diff === d);
    }
    ctx.fillStyle = '#ccc'; ctx.font = '16px sans-serif';
    ctx.fillText('Best of 3 rounds, 60 seconds each. Special costs 50 meter. M mute.', 640, 650);
    ctx.fillText('Click a button, or press 1 for CPU, 2 for 2 players, C for controls.', 640, 676);
    ctx.fillText('No downloads, no accounts, no network: everything runs in this page.', 640, 702);
  }
  drawControls(r) {
    const { ctx } = r; const g = this.game;
    r._stage(g.frame);
    ctx.fillStyle = 'rgba(16,8,28,0.6)'; ctx.fillRect(0, 0, 1280, 800);
    r.panel(240, 90, 800, 560);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 36px sans-serif';
    ctx.fillText('HOW TO PLAY', 640, 150);
    ctx.fillStyle = '#fff'; ctx.font = '19px sans-serif'; ctx.textAlign = 'left';
    CONTROLS_TEXT.forEach((line, i) => ctx.fillText(line, 280, 200 + i * 34));
    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 19px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('KIRI jab 5 dmg / 4f startup  |  BORO sweep 19 dmg / 19f startup, 34f recovery', 640, 480);
    ctx.fillText('Launcher pops the foe up: juggle them before they land.', 640, 512);
    ctx.fillStyle = '#fff'; ctx.font = '18px sans-serif';
    ctx.fillText('First to 2 rounds wins the match. Press R to rematch after a match ends.', 640, 548);
    this.buttons = [];
    const b = r.button(520, 580, 240, 50, 'BACK TO TITLE', false); b.onClick = () => { g.screen = 'title'; }; this.buttons.push(b);
  }
}
