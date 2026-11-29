// shots.js — deterministic screenshot poses. One job: given
// ?shot=title|fight|special|end, put the game in that exact state so
// screenshots are real renders of the game code, not mockups.
// The seed is fixed per shot, so the same URL always renders the same
// frame.
export function applyShot(game, shot) {
  const e = game.engine;
  if (shot === 'title') { game.screen = 'title'; return; }
  if (shot === 'fight') {
    game.screen = 'fight'; game.mode = '2p';
    e.phase = 'fight'; e.phaseT = 100; e.timer = 47;
    e.a.hp = 68; e.a.displayHp = 78; e.a.meter = 62; e.a.x = 520;
    e.b.hp = 74; e.b.displayHp = 74; e.b.meter = 40; e.b.x = 700;
    e.a.state = 'attack'; e.a.attack = 'mid'; e.a.attackT = 9; e.a.combo = 2;
    e.b.state = 'hitstun'; e.b.hitstun = 13; e.b.stateT = 2;
    e._spark(700, 560, '#ffb347', 12);
    e.floaters.push({ x: 700, y: 500, txt: '9', t: 10, color: '#ffd23f' });
    return;
  }
  if (shot === 'special') {
    game.screen = 'fight'; game.mode = '2p';
    e.phase = 'fight'; e.phaseT = 100; e.timer = 33;
    e.a.hp = 55; e.a.displayHp = 55; e.a.meter = 0; e.a.x = 480;
    e.b.hp = 38; e.b.displayHp = 52; e.b.meter = 50; e.b.x = 760;
    e.a.state = 'attack'; e.a.attack = 'special'; e.a.attackT = 12;
    e.projectiles.push({ x: 560, y: 570, vx: 9, owner: e.a, dmg: 20, life: 90 });
    e._spark(760, 560, '#ff7a2f', 14);
    e.shake = 6;
    e.floaters.push({ x: 760, y: 490, txt: '20', t: 8, color: '#ff9a5c' });
    return;
  }
  if (shot === 'end') {
    game.screen = 'fight'; game.mode = '2p';
    e.a.roundsWon = 2; e.b.roundsWon = 1;
    e.round = 3; e.timer = 12;
    e.a.hp = 41; e.a.displayHp = 41; e.b.hp = 0; e.b.displayHp = 0;
    e.b.state = 'ko'; e.matchWinner = e.a; e.winner = e.a;
    e.phase = 'matchEnd'; e.phaseT = 10;
    return;
  }
}
